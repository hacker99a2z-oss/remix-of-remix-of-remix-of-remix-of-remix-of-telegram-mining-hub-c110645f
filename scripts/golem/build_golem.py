"""Turn the owner's static stone golem figurine GLB into a skinned GLB with a 16-bone skeleton.
The sword is sculpted into the right fist, so the fist and the whole sword ride rigidly on RHand.
Usage: decode the figurine first (meshopt and quantization removed, e.g. gltf-transform dequantize), then
       python3 build_golem.py raw.glb out.glb && bunx @gltf-transform/cli meshopt out.glb final.glb"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, identity, diags
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'orc'))
from build_barbarian import load, acc, image_bytes, seg_dist

# name: (parent, head position) in the normalised space (y up, facing +z, 1 unit tall, centred).
J = {
    'Hips': (None, (0, -0.09, 0.0)), 'Spine': ('Hips', (0, 0.03, -0.01)), 'Chest': ('Spine', (0, 0.16, -0.03)),
    'Head': ('Chest', (0, 0.33, -0.02)),
    'RArm': ('Chest', (-0.22, 0.27, -0.07)), 'RFore': ('RArm', (-0.295, 0.085, -0.09)), 'RHand': ('RFore', (-0.31, -0.06, -0.08)),
    'LArm': ('Chest', (0.2, 0.27, -0.05)), 'LFore': ('LArm', (0.31, 0.085, 0.0)), 'LHand': ('LFore', (0.35, -0.04, 0.07)),
    'RLeg': ('Hips', (-0.11, -0.13, 0.0)), 'RKnee': ('RLeg', (-0.19, -0.275, 0.02)), 'RFoot': ('RKnee', (-0.217, -0.415, 0.0)),
    'LLeg': ('Hips', (0.11, -0.13, 0.0)), 'LKnee': ('LLeg', (0.19, -0.275, 0.02)), 'LFoot': ('LKnee', (0.217, -0.415, 0.0)),
}
TAIL = {'Head': (0, 0.47, -0.01), 'RHand': (-0.3, -0.13, -0.06), 'LHand': (0.35, -0.13, 0.1),
        'RFoot': (-0.217, -0.47, 0.12), 'LFoot': (0.217, -0.47, 0.12)}
CHILD = {'Hips': 'Spine', 'Spine': 'Chest', 'Chest': 'Head', 'RArm': 'RFore', 'RFore': 'RHand', 'LArm': 'LFore', 'LFore': 'LHand',
         'RLeg': 'RKnee', 'RKnee': 'RFoot', 'LLeg': 'LKnee', 'LKnee': 'LFoot'}
NAMES = list(J)
# A foot is weighted by the line of its sole, heel to toes, not by the short ankle-to-toe bone.
SOLE = {'RFoot': ((-0.217, -0.455, -0.08), (-0.217, -0.455, 0.14)), 'LFoot': ((0.217, -0.455, -0.08), (0.217, -0.455, 0.14))}
RADIUS = dict(Hips=.2, Spine=.2, Chest=.24, Head=.12, RArm=.13, RFore=.12, RHand=.1, LArm=.13, LFore=.12, LHand=.1,
              RLeg=.13, RKnee=.12, RFoot=.12, LLeg=.13, LKnee=.12, LFoot=.12)
SMOOTH = 24

def sword_mask(W, cloth):
    """Welded vertices of the right fist and the sword: the fist below the right wrist, and below it the
    flat blade, picked by its own plane because its inner corner is sculpted into the right boot."""
    x, y, z = W.T
    clear = (x < -.39) & (y < -.2)                                   # blade only, well outside the leg
    c = W[clear].mean(0); normal = np.linalg.svd(W[clear] - c)[2][2]
    blade = (abs((W - c) @ normal) < .03) & (x < -.27) & (y < -.16) & ((y > -.37) | (x < -.335))
    fist = (y < -.065) & (y > -.2) & (x < -.25) & ~(cloth & (x > -.33))
    return fist | blade

def cloth_mask(colour):
    """Vertices painted as cloth (blue-grey or red) rather than stone, chain or blade."""
    r, g, b = colour.astype(float).T
    return (b >= r * .95) | (r > 1.5 * g) & (r > 110)

def build(src):
    j, b = load(src); prim = j['meshes'][0]['primitives'][0]
    p = acc(j, b, prim['attributes']['POSITION']).astype(float) * .5; n = acc(j, b, prim['attributes']['NORMAL']).astype(float)
    # The source faces 22.8 degrees off its own +x: turned so it faces +z like the other characters,
    # and moved sideways so the spine, not the sword's reach, is at x = 0.
    turn = np.radians(-22.81); cs, sn = np.cos(turn), np.sin(turn)
    spin = np.array([[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]]) @ np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]])
    pos = p @ spin.T + np.array([-.02, 0, 0]); nor = n @ spin.T
    uv = acc(j, b, prim['attributes']['TEXCOORD_0']); idx = acc(j, b, prim['indices']).reshape(-1, 3).astype(int)
    q = np.round(pos * 1e5).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); W = u / 1e5
    tw = inv[idx]; nW = len(W)
    heads = {n: np.array(J[n][1], float) for n in NAMES}
    tail = {n: np.array(TAIL[n], float) if n in TAIL else heads[CHILD[n]] for n in NAMES}
    x, y, z = W.T
    e = np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    def graph(keep):
        k = e[keep]; A = coo_matrix((np.ones(len(k)), (k[:, 0], k[:, 1])), shape=(nW, nW)).tocsr(); A.data[:] = 1; return A
    A = graph(np.ones(len(e), bool)); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    tex = np.asarray(Image.open(io.BytesIO(image_bytes(j, b, 0))).convert('RGB')); th, tw_ = tex.shape[:2]
    first = np.zeros(nW, int); first[inv] = np.arange(len(inv))
    cloth = cloth_mask(tex[np.clip((uv[first, 1] % 1 * th).astype(int), 0, th - 1), np.clip((uv[first, 0] % 1 * tw_).astype(int), 0, tw_ - 1)])
    for _ in range(3): cloth = (A @ cloth.astype(float) + cloth) / (deg + 1) > .5      # dark cracks in the stone are not cloth
    rigid = sword_mask(W, cloth)
    # Below the belt only stone and chain belong to an arm: the loincloth hangs right beside the fists.
    arms = {s: side & ((abs(x) > .175) & (y > .02) | (abs(x) > .25) & (y > -.2) & ~cloth) for s, side in (('R', x < 0), ('L', x > 0))}
    arms['R'] |= rigid
    def islands(mask):
        """Splits a vertex set into its biggest connected piece and the stray rest."""
        _, lab = connected_components(graph(mask[e[:, 0]] & mask[e[:, 1]]), directed=False)
        main = mask & (lab == np.bincount(lab[mask]).argmax()); return main, mask & ~main
    body, stray = islands(~(arms['R'] | arms['L']))
    arms['R'] |= stray & (x < 0); arms['L'] |= stray & (x > 0)
    for s in 'RL': arms[s], stray = islands(arms[s]); rigid &= ~stray if s == 'R' else True
    # The sculpt fuses the sword and the fists to the loincloth where they touch: below the belt those
    # bridges are cut, or raising an arm would drag a sheet of cloth up with it.
    arm = arms['R'] | arms['L']
    bridge = (arm[e[:, 0]] != arm[e[:, 1]]) & (y[e[:, 0]] < 0) & (y[e[:, 1]] < 0)
    cut = set(map(tuple, e[bridge]))
    print('bridges cut', len(cut) // 2)
    keep = np.array([not ((a, b_) in cut or (b_, c) in cut or (c, a) in cut) for a, b_, c in tw])
    idx = idx[keep]; A = graph(~bridge); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    allow = {n: np.ones(nW, bool) for n in NAMES}
    allow['Head'] = (y > .315) & (abs(x) < .095) & (z > -.13)
    for s, side in (('R', x < 0), ('L', x > 0)):
        for n in ('Arm', 'Fore', 'Hand'): allow[s + n] = arms[s]
        leg = side & (y < -.1) & ~arm & ~((abs(x) < .04) & (y > -.42))
        for n in ('Leg', 'Knee', 'Foot'): allow[s + n] = leg
        allow[s + 'Knee'] = leg & (y > -.4)
    for n in ('Hips', 'Spine', 'Chest'): allow[n] = ((abs(x) < .2) | (y > .2) | ~(allow['RLeg'] | allow['LLeg'])) & ~arm | (y > .2)
    ends = {n: (np.array(SOLE[n][0]), np.array(SOLE[n][1])) if n in SOLE else (heads[n], tail[n]) for n in NAMES}
    cost = np.stack([np.where(allow[n], seg_dist(W, *ends[n]) / RADIUS[n], 1e9) for n in NAMES], 1)
    wts = np.zeros((nW, len(NAMES))); wts[np.arange(nW), cost.argmin(1)] = 1
    hand = NAMES.index('RHand')
    M = (identity(nW) * .5 + diags(.5 / deg) @ A).tocsr()
    for _ in range(SMOOTH):
        wts = M @ wts
        wts[rigid] = 0; wts[rigid, hand] = 1
    # The spiked shoulder plates ride mostly on the chest so a raised arm does not fold them into the hood.
    ci = NAMES.index('Chest')
    for arm, side in (('RArm', x < -.1), ('LArm', x > .1)):
        ai = NAMES.index(arm); f = np.clip((y - .24) / .07, 0, 1) * side * .75
        wts[:, ci] += wts[:, ai] * f; wts[:, ai] *= 1 - f
    order = np.argsort(-wts, 1)[:, :4]
    top = np.take_along_axis(wts, order, 1); top /= top.sum(1, keepdims=True)
    body = dict(pos=pos, uv=uv, nor=nor, idx=idx, joints=order[inv], weights=top[inv])
    return body, heads, [image_bytes(j, b, i) for i in range(3)]

def write(body, heads, images, out):
    """images: base colour, occlusion/roughness/metal, normal map; all webp already."""
    lift = np.array([0, -body['pos'][:, 1].min(), 0])
    chunks, views, accs = [], [], []
    def add(arr, ctype, typ, target=None, minmax=False):
        data = arr.tobytes(); offset = sum(len(c) for c in chunks)
        chunks.append(data + b'\0' * (-len(data) % 4))
        view = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}
        if target: view['target'] = target
        views.append(view)
        a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    def blob(data):
        offset = sum(len(c) for c in chunks); chunks.append(data + b'\0' * (-len(data) % 4))
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}); return {'bufferView': len(views) - 1, 'mimeType': 'image/webp'}
    f32 = lambda a: np.ascontiguousarray(a, '<f4')
    attr = {'POSITION': add(f32(body['pos'] + lift), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(body['nor']), 5126, 'VEC3', 34962),
            'TEXCOORD_0': add(f32(body['uv']), 5126, 'VEC2', 34962),
            'JOINTS_0': add(np.ascontiguousarray(body['joints'], '<u2'), 5123, 'VEC4', 34962), 'WEIGHTS_0': add(f32(body['weights']), 5126, 'VEC4', 34962)}
    indices = add(np.ascontiguousarray(body['idx'].ravel(), '<u4'), 5125, 'SCALAR', 34963)
    ibm = np.tile(np.eye(4, dtype='<f4'), (len(NAMES), 1, 1))
    for i, n in enumerate(NAMES): ibm[i, 3, :3] = -(heads[n] + lift)
    ibm_acc = add(ibm.reshape(-1, 16), 5126, 'MAT4')
    nodes = [{'name': 'Golem', 'children': [1, 2]}, {'name': 'GolemBody', 'mesh': 0, 'skin': 0}]
    first = len(nodes)
    for n in NAMES:
        par = J[n][0]; p = heads[n] + lift - (heads[par] + lift if par else 0)
        nodes.append({'name': n, 'translation': [float(v) for v in p]})
    for i, n in enumerate(NAMES):
        par = J[n][0]
        if par: nodes[first + NAMES.index(par)].setdefault('children', []).append(first + i)
    gltf = {'asset': {'version': '2.0', 'generator': 'build_golem.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes,
            'meshes': [{'name': 'GolemBody', 'primitives': [{'attributes': attr, 'indices': indices, 'material': 0}]}],
            'skins': [{'joints': [first + i for i in range(len(NAMES))], 'inverseBindMatrices': ibm_acc, 'skeleton': first}],
            'materials': [{'name': 'Golem', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}},
                           'normalTexture': {'index': 2}}],
            'textures': [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)],
            'images': [blob(d) for d in images], 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
            'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': sum(len(c) for c in chunks)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    binary = b''.join(chunks)
    with open(out, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binary)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(binary), 0x004E4942)); f.write(binary)

if __name__ == '__main__':
    parts = build(sys.argv[1]); write(*parts, sys.argv[2])
    print('vertices', len(parts[0]['pos']), 'triangles', len(parts[0]['idx']))
