"""Turn the owner's static barbarian orc GLB into a skinned GLB with a 16-bone skeleton.
The cleaver is sculpted into the right fist, so the fist and the whole weapon ride rigidly on RHand.
Usage: bunx @gltf-transform/cli weld src.glb w.glb && bunx @gltf-transform/cli simplify w.glb s.glb --ratio 0.3 --error 0.002
       python3 build_barbarian.py s.glb out.glb && bunx @gltf-transform/cli meshopt out.glb final.glb"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, identity, diags
from scipy.sparse.csgraph import connected_components

# name: (parent, head position) in the source model's space (y up, facing +z, 1 unit tall, centred).
J = {
    'Hips': (None, (0, 0.0, -0.04)), 'Spine': ('Hips', (0, 0.08, -0.04)), 'Chest': ('Spine', (0, 0.17, -0.045)),
    'Head': ('Chest', (0, 0.30, -0.03)),
    'RArm': ('Chest', (-0.155, 0.25, -0.045)), 'RFore': ('RArm', (-0.205, 0.09, -0.07)), 'RHand': ('RFore', (-0.235, -0.09, -0.07)),
    'LArm': ('Chest', (0.155, 0.25, -0.045)), 'LFore': ('LArm', (0.205, 0.09, -0.07)), 'LHand': ('LFore', (0.235, -0.085, -0.06)),
    'RLeg': ('Hips', (-0.07, -0.03, -0.04)), 'RKnee': ('RLeg', (-0.11, -0.23, -0.035)), 'RFoot': ('RKnee', (-0.15, -0.42, -0.05)),
    'LLeg': ('Hips', (0.07, -0.03, -0.04)), 'LKnee': ('LLeg', (0.115, -0.23, -0.035)), 'LFoot': ('LKnee', (0.15, -0.42, -0.05)),
}
TAIL = {'Head': (0, 0.44, -0.01), 'RHand': (-0.24, -0.15, -0.05), 'LHand': (0.24, -0.15, -0.04),
        'RFoot': (-0.16, -0.48, 0.08), 'LFoot': (0.16, -0.48, 0.08)}
CHILD = {'Hips': 'Spine', 'Spine': 'Chest', 'Chest': 'Head', 'RArm': 'RFore', 'RFore': 'RHand', 'LArm': 'LFore', 'LFore': 'LHand',
         'RLeg': 'RKnee', 'RKnee': 'RFoot', 'LLeg': 'LKnee', 'LKnee': 'LFoot'}
NAMES = list(J)
RADIUS = dict(Hips=.15, Spine=.17, Chest=.2, Head=.12, RArm=.1, RFore=.09, RHand=.08, LArm=.1, LFore=.09, LHand=.08,
              RLeg=.1, RKnee=.09, RFoot=.09, LLeg=.1, LKnee=.09, LFoot=.09)

def load(path):
    f = open(path, 'rb'); f.read(12)
    l, _ = struct.unpack('<II', f.read(8)); j = json.loads(f.read(l))
    bl, _ = struct.unpack('<II', f.read(8)); return j, f.read(bl)

def acc(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * n
    raw = np.frombuffer(b, 'u1', (a['count'] - 1) * st + dt.itemsize * n, o)
    rows = np.lib.stride_tricks.as_strided(raw, (a['count'], dt.itemsize * n), (st, 1))
    return np.frombuffer(np.ascontiguousarray(rows).tobytes(), dt).reshape(-1, n).copy()

def image_bytes(j, b, i):
    v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0)
    return b[o:o + v['byteLength']]

def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)

def weapon_mask(W, tw):
    """Welded vertices of the right fist and the cleaver: everything below the right wrist that is
    not the leg (the blade is made of loose pieces, so connectivity cannot pick it)."""
    x, y, z = W.T
    box = (x < -.175) & (y < -.095) & (y > -.39) | (x < -.17) & (z < -.115) & (y < 0) & (y > -.12)
    box &= ~((z < .03) & (y < -.235) & (x > -.215))          # the fur top of the right boot
    return box

def build(src):
    j, b = load(src); prim = j['meshes'][0]['primitives'][0]
    pos = acc(j, b, prim['attributes']['POSITION']).astype(float); nor = acc(j, b, prim['attributes']['NORMAL'])
    uv = acc(j, b, prim['attributes']['TEXCOORD_0']); idx = acc(j, b, prim['indices']).reshape(-1, 3).astype(int)
    q = np.round(pos * 1e5).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); W = u / 1e5
    tw = inv[idx]; nW = len(W)
    heads = {n: np.array(J[n][1], float) for n in NAMES}
    tail = {n: np.array(TAIL[n], float) if n in TAIL else heads[CHILD[n]] for n in NAMES}
    x, y, z = W.T
    allow = {n: np.ones(nW, bool) for n in NAMES}
    allow['Head'] = (y > .285) & (abs(x) < .1)
    for s, side in (('R', x < 0), ('L', x > 0)):
        arm = side & ((abs(x) > .13) & (y > .1) | (abs(x) > .165) & (y > -.2))
        for n in ('Arm', 'Fore', 'Hand'): allow[s + n] = arm
        leg = side & (y < -.02) & ~arm & ~((abs(x) < .035) & (y > -.3))
        for n in ('Leg', 'Knee', 'Foot'): allow[s + n] = leg
    for n in ('Hips', 'Spine', 'Chest'): allow[n] = (abs(x) < .17) | (y > .1)
    cost = np.stack([np.where(allow[n], seg_dist(W, heads[n], tail[n]) / RADIUS[n], 1e9) for n in NAMES], 1)
    wts = np.zeros((nW, len(NAMES))); wts[np.arange(nW), cost.argmin(1)] = 1
    rigid = weapon_mask(W, tw)
    hand = NAMES.index('RHand')
    e = np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nW, nW)).tocsr(); A.data[:] = 1
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    M = (identity(nW) * .5 + diags(.5 / deg) @ A).tocsr()
    for _ in range(SMOOTH):
        wts = M @ wts
        wts[rigid] = 0; wts[rigid, hand] = 1
    # The spiked shoulder plate rides mostly on the chest so a raised arm does not fold it into the head.
    ci = NAMES.index('Chest')
    for arm, side in (('RArm', x < -.09), ('LArm', x > .09)):
        ai = NAMES.index(arm); f = np.clip((y - .2) / .08, 0, 1) * side * .7
        wts[:, ci] += wts[:, ai] * f; wts[:, ai] *= 1 - f
    order = np.argsort(-wts, 1)[:, :4]
    top = np.take_along_axis(wts, order, 1); top /= top.sum(1, keepdims=True)
    body = dict(pos=pos, uv=uv, nor=nor, idx=idx, joints=order[inv], weights=top[inv])
    return body, heads, image_bytes(j, b, 0), image_bytes(j, b, 1)
SMOOTH = 30

def shrink(data, size):
    im = Image.open(io.BytesIO(data)); im = im.resize((size, size), Image.LANCZOS)
    out = io.BytesIO(); im.save(out, 'WEBP', quality=88); return out.getvalue()

def write(body, heads, tex_bytes, mr_bytes, out):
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
    def blob(data, mime):
        offset = sum(len(c) for c in chunks); chunks.append(data + b'\0' * (-len(data) % 4))
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}); return {'bufferView': len(views) - 1, 'mimeType': mime}
    f32 = lambda a: np.ascontiguousarray(a, '<f4')
    attr = {'POSITION': add(f32(body['pos'] + lift), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(body['nor']), 5126, 'VEC3', 34962),
            'TEXCOORD_0': add(f32(body['uv']), 5126, 'VEC2', 34962),
            'JOINTS_0': add(np.ascontiguousarray(body['joints'], '<u2'), 5123, 'VEC4', 34962), 'WEIGHTS_0': add(f32(body['weights']), 5126, 'VEC4', 34962)}
    indices = add(np.ascontiguousarray(body['idx'].ravel(), '<u4'), 5125, 'SCALAR', 34963)
    ibm = np.tile(np.eye(4, dtype='<f4'), (len(NAMES), 1, 1))
    for i, n in enumerate(NAMES): ibm[i, 3, :3] = -(heads[n] + lift)
    ibm_acc = add(ibm.reshape(-1, 16), 5126, 'MAT4')
    nodes = [{'name': 'Orc', 'children': [1, 2]}, {'name': 'OrcBody', 'mesh': 0, 'skin': 0}]
    first = len(nodes)
    for n in NAMES:
        par = J[n][0]; p = heads[n] + lift - (heads[par] + lift if par else 0)
        nodes.append({'name': n, 'translation': [float(v) for v in p]})
    for i, n in enumerate(NAMES):
        par = J[n][0]
        if par: nodes[first + NAMES.index(par)].setdefault('children', []).append(first + i)
    images = [blob(shrink(tex_bytes, 1024), 'image/webp'), blob(shrink(mr_bytes, 512), 'image/webp')]
    gltf = {'asset': {'version': '2.0', 'generator': 'build_barbarian.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes,
            'meshes': [{'name': 'OrcBody', 'primitives': [{'attributes': attr, 'indices': indices, 'material': 0}]}],
            'skins': [{'joints': [first + i for i in range(len(NAMES))], 'inverseBindMatrices': ibm_acc, 'skeleton': first}],
            'materials': [{'name': 'Orc', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}, 'roughnessFactor': 1, 'metallicFactor': 1}}],
            'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}, {'extensions': {'EXT_texture_webp': {'source': 1}}}],
            'images': images, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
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
