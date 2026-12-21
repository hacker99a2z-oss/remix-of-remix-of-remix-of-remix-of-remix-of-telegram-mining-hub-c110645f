"""Turn the owner's static orc GLB into a skinned GLB: the axe blade is cut off the back,
given a handle and parented to the right hand, and the body gets a 16-bone skeleton.
Usage: python3 build_orc.py <source.glb> <out.glb>"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, identity, diags
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import uniform_filter
from skel import J, TAIL, NAMES

def load(path):
    f = open(path, 'rb'); f.read(12)
    l, _ = struct.unpack('<II', f.read(8)); j = json.loads(f.read(l))
    bl, _ = struct.unpack('<II', f.read(8)); b = f.read(bl)
    v = lambda i: b[j['bufferViews'][i]['byteOffset']:j['bufferViews'][i]['byteOffset'] + j['bufferViews'][i]['byteLength']]
    return (np.frombuffer(v(0), '<u4').reshape(-1, 3).copy(), np.frombuffer(v(1), '<f4').reshape(-1, 3).copy(),
            np.frombuffer(v(4), '<f4').reshape(-1, 2).copy(), np.frombuffer(v(5), '<f4').reshape(-1, 3).copy(), v(2), v(3))

# Axe blade frame measured on the source: centre, flat normal, spread axis, handle axis.
C0 = np.array([0.0836, 0.3627, -0.0901]); N = np.array([0.0579, 0.4181, 0.9066])
E1 = np.array([0.9714, -0.2332, 0.0455]); E2 = np.array([0.2304, 0.8780, -0.4196])
# Where the axe sits in the rest pose: grip point in the right fist, handle and blade-edge directions.
GRIP = np.array([-0.265, -0.225, 0.065])
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
HANDLE = unit([-0.12, 0.62, 0.78])
EDGE = unit(np.cross(np.cross(HANDLE, [0, -0.6, 1]), HANDLE))   # blade spread, in the swing plane
FLAT = np.cross(EDGE, HANDLE)
DSLAB = .014
GRIP_TO_BLADE = 0.40; BUTT = 0.10; RADIUS = 0.016

def flat_texel(tex, target):
    """uv of a texel whose neighbourhood is evenly close to the target colour."""
    t = tex.astype(float)
    mean = uniform_filter(t, (15, 15, 1)); sq = uniform_filter(t * t, (15, 15, 1))
    score = ((mean - target) ** 2).sum(2) + 3 * (sq - mean * mean).sum(2)
    y, x = np.unravel_index(np.argmin(score), score.shape)
    return np.array([(x + .5) / tex.shape[1], (y + .5) / tex.shape[0]]), mean[y, x]

def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)

def build(src):
    idx, pos, uv, nor, tex_bytes, mr_bytes = load(src)
    tex = np.asarray(Image.open(io.BytesIO(tex_bytes)).convert('RGB'))
    q = np.round(pos * 1e5).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); W = u / 1e5
    tw = inv[idx]; nW = len(W)
    # --- axe blade: triangles inside a thin slab around the blade plane, above the cut
    d = (W - C0) @ N; t2 = (W - C0) @ E2
    vm = (d > -.03) & (d < DSLAB) & (t2 > -.12)
    tm = vm[tw].all(1); tt = tw[tm]
    e = np.concatenate([tt[:, [0, 1]], tt[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nW, nW)), directed=False)
    sel = tm & (lab[tw[:, 0]] == lab[np.argmax(np.where(vm, W[:, 1], -9))])
    # --- body without the blade, holes capped with a fan
    body_idx = idx[~sel]
    count = {}
    for tri, wt in zip(idx[sel], tw[sel]):
        for k in range(3):
            a, b = wt[k], wt[(k + 1) % 3]
            count.setdefault((min(a, b), max(a, b)), []).append((a, b, tri[k], tri[(k + 1) % 3]))
    body_edges = set()
    bt = tw[~sel]
    for k in range(3):
        a, b = bt[:, k], bt[:, (k + 1) % 3]
        body_edges.update(zip(np.minimum(a, b).tolist(), np.maximum(a, b).tolist()))
    border = [v[0] for key, v in count.items() if len(v) == 1 and key in body_edges]
    extra_pos, extra_uv, extra_nor, extra_tri, extra_w = [], [], [], [], []
    if border:
        nxt = {a: b for a, b, _, _ in border}; seen = set(); loops = []
        for a in list(nxt):
            if a in seen: continue
            loop = []
            while a in nxt and a not in seen: seen.add(a); loop.append(a); a = nxt[a]
            if len(loop) > 2: loops.append(loop)
        cap_uv, _ = flat_texel(tex, np.array([70, 48, 34.]))
        base = len(pos)
        for loop in loops:
            pts = W[loop]; c = pts.mean(0)
            nrm = unit(np.cross(pts - c, np.roll(pts, -1, 0) - c).sum(0))
            start = base + len(extra_pos)
            for p in pts: extra_pos.append(p); extra_uv.append(cap_uv); extra_nor.append(nrm); extra_w.append(None)
            extra_pos.append(c); extra_uv.append(cap_uv); extra_nor.append(nrm); extra_w.append(None)
            m = len(loop)
            for k in range(m): extra_tri.append((start + k, start + (k + 1) % m, start + m))
            extra_w[-m - 1:] = [loop[k] for k in range(m)] + [loop[0]]
    # --- skin weights on welded vertices
    heads = {n: np.array(J[n][1], float) for n in NAMES}
    child = {}
    for n in NAMES:
        if J[n][0] and J[n][0] not in child or n in ('Spine', 'Chest', 'Head', 'RFore', 'RHand', 'LFore', 'LHand', 'RKnee', 'RFoot', 'LKnee', 'LFoot'):
            child[J[n][0]] = n
    child['Hips'] = 'Spine'; child['Chest'] = 'Head'
    tail = {n: np.array(TAIL[n], float) if n in TAIL else heads[child[n]] for n in NAMES}
    rad = dict(Hips=.2, Spine=.2, Chest=.22, Head=.12, RArm=.1, RFore=.1, RHand=.09, LArm=.1, LFore=.1, LHand=.09,
               RLeg=.1, RKnee=.1, RFoot=.1, LLeg=.1, LKnee=.1, LFoot=.1)
    x, y, z = W.T
    allow = {n: np.ones(nW, bool) for n in NAMES}
    allow['Head'] = (y > .095) & (abs(x - .01) < .11) & (z > -.12)
    for n in ('RArm', 'RFore', 'RHand'): allow[n] = (x < -.2) & (y > -.34) | (x < -.14) & (y > -.1)
    for n in ('LArm', 'LFore', 'LHand'): allow[n] = (x > .15) & (y > -.14)
    for n in ('RLeg', 'RKnee', 'RFoot'): allow[n] = (x < 0) & (y < -.16) & ((x > -.2) | (y < -.3))
    for n in ('LLeg', 'LKnee', 'LFoot'): allow[n] = (x > 0) & (y < -.16)
    cloth = (abs(x) < .05) & (y < -.19) & (y > -.42)
    for n in NAMES:
        if 'Leg' in n or 'Knee' in n or 'Foot' in n: allow[n] &= ~cloth
    cost = np.stack([np.where(allow[n], seg_dist(W, heads[n], tail[n]) / rad[n], 1e9) for n in NAMES], 1)
    hard = cost.argmin(1)
    wts = np.zeros((nW, len(NAMES))); wts[np.arange(nW), hard] = 1
    bw = tw[~sel]
    e = np.concatenate([bw[:, [0, 1]], bw[:, [1, 2]], bw[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nW, nW)).tocsr(); A.data[:] = 1
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    M = (identity(nW) * .5 + diags(.5 / deg) @ A).tocsr()
    for _ in range(160): wts = M @ wts
    # The big shoulder plate rides mostly on the chest so a raised arm does not fold it over the head.
    ci, ai = NAMES.index('Chest'), NAMES.index('RArm')
    f = np.clip((y - .0) / .1, 0, 1) * (x < -.1) * .65
    wts[:, ci] += wts[:, ai] * f; wts[:, ai] *= 1 - f
    order = np.argsort(-wts, 1)[:, :4]
    top = np.take_along_axis(wts, order, 1); top /= top.sum(1, keepdims=True)
    # --- assemble body arrays
    n_extra = len(extra_pos)
    P = np.concatenate([pos, np.array(extra_pos).reshape(-1, 3)]) if n_extra else pos
    U = np.concatenate([uv, np.array(extra_uv).reshape(-1, 2)]) if n_extra else uv
    Nn = np.concatenate([nor, np.array(extra_nor).reshape(-1, 3)]) if n_extra else nor
    welded = np.concatenate([inv, np.array(extra_w, int)]) if n_extra else inv
    I = np.concatenate([body_idx, np.array(extra_tri, int).reshape(-1, 3)]) if n_extra else body_idx
    used = np.unique(I); remap = -np.ones(len(P), int); remap[used] = np.arange(len(used))
    body = dict(pos=P[used], uv=U[used], nor=Nn[used], idx=remap[I], joints=order[welded[used]], weights=top[welded[used]])
    # --- axe: blade moved from its frame on the back into the grip frame, plus a handle
    R = np.stack([EDGE, HANDLE, FLAT], 1) @ np.stack([E1, E2, N], 0)
    blade_at = GRIP + HANDLE * GRIP_TO_BLADE
    # Hair and pelt fused to the blade's lower middle stay behind; the handle collar covers that spot.
    cen = W[tw].mean(1) - C0
    keep = sel & ~((abs(cen @ E1) < .075) & (cen @ E2 < -.035))
    au = np.unique(idx[keep]); ar = -np.ones(len(pos), int); ar[au] = np.arange(len(au))
    a_pos = (pos[au] - C0) @ R.T + blade_at; a_nor = nor[au] @ R.T; a_uv = uv[au]; a_idx = ar[idx[keep]]
    wood_uv, _ = flat_texel(tex, np.array([96, 62, 40.])); band_uv, _ = flat_texel(tex, np.array([150, 150, 155.]))
    hp, hn, hu, hi = [], [], [], []
    rings = [(-BUTT - .012, RADIUS * .6, band_uv), (-BUTT, RADIUS * 1.25, band_uv), (-BUTT + .02, RADIUS * 1.25, band_uv), (-BUTT + .021, RADIUS, wood_uv),
             (GRIP_TO_BLADE - .07, RADIUS, wood_uv), (GRIP_TO_BLADE - .069, RADIUS * 1.3, band_uv), (GRIP_TO_BLADE + .07, RADIUS * 1.3, band_uv), (GRIP_TO_BLADE + .1, RADIUS * .3, band_uv)]
    S = 10
    for h, r, tuv in rings:
        for k in range(S):
            a = 2 * np.pi * k / S; o = EDGE * np.cos(a) + FLAT * np.sin(a)
            hp.append(GRIP + HANDLE * h + o * r); hn.append(o); hu.append(tuv)
    for ring in range(len(rings) - 1):
        for k in range(S):
            a, b = ring * S + k, ring * S + (k + 1) % S
            hi += [(a, b, a + S), (b, b + S, a + S)]
    off = len(a_pos)
    axe = dict(pos=np.concatenate([a_pos, hp]), nor=np.concatenate([a_nor, hn]), uv=np.concatenate([a_uv, hu]),
               idx=np.concatenate([a_idx, np.array(hi) + off]))
    return body, axe, heads, tex_bytes, mr_bytes

def shrink(data, size):
    im = Image.open(io.BytesIO(data)); im = im.resize((size, size), Image.LANCZOS)
    out = io.BytesIO(); im.save(out, 'WEBP', quality=88); return out.getvalue()

def write(body, axe, heads, tex_bytes, mr_bytes, out):
    ground = body['pos'][:, 1].min()
    lift = np.array([0, -ground, 0])
    hand = heads['RHand'] + lift
    chunks, views, accs = [], [], []
    def add(arr, ctype, typ, target=None, minmax=False):
        data = arr.tobytes(); offset = sum(len(c) for c in chunks)
        chunks.append(data + b'\0' * (-len(data) % 4))
        view = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}
        if target: view['target'] = target
        views.append(view)
        acc = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if minmax: acc['min'] = arr.min(0).tolist(); acc['max'] = arr.max(0).tolist()
        accs.append(acc); return len(accs) - 1
    def blob(data, mime):
        offset = sum(len(c) for c in chunks); chunks.append(data + b'\0' * (-len(data) % 4))
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}); return {'bufferView': len(views) - 1, 'mimeType': mime}
    f32 = lambda a: np.ascontiguousarray(a, '<f4')
    b_attr = {'POSITION': add(f32(body['pos'] + lift), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(body['nor']), 5126, 'VEC3', 34962),
              'TEXCOORD_0': add(f32(body['uv']), 5126, 'VEC2', 34962),
              'JOINTS_0': add(np.ascontiguousarray(body['joints'], '<u2'), 5123, 'VEC4', 34962), 'WEIGHTS_0': add(f32(body['weights']), 5126, 'VEC4', 34962)}
    b_idx = add(np.ascontiguousarray(body['idx'].ravel(), '<u4'), 5125, 'SCALAR', 34963)
    a_attr = {'POSITION': add(f32(axe['pos'] + lift - hand), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(axe['nor']), 5126, 'VEC3', 34962),
              'TEXCOORD_0': add(f32(axe['uv']), 5126, 'VEC2', 34962)}
    a_idx = add(np.ascontiguousarray(axe['idx'].ravel(), '<u4'), 5125, 'SCALAR', 34963)
    ibm = np.tile(np.eye(4, dtype='<f4'), (len(NAMES), 1, 1))
    for i, n in enumerate(NAMES): ibm[i, 3, :3] = -(heads[n] + lift)
    ibm_acc = add(ibm.reshape(-1, 16), 5126, 'MAT4')
    nodes = [{'name': 'Orc', 'children': [1, 2]}, {'name': 'OrcBody', 'mesh': 0, 'skin': 0}]
    first = len(nodes)
    for i, n in enumerate(NAMES):
        par = J[n][0]; p = heads[n] + lift - (heads[par] + lift if par else 0)
        nodes.append({'name': n, 'translation': [float(v) for v in p]})
    for i, n in enumerate(NAMES):
        par = J[n][0]
        if par: nodes[first + NAMES.index(par)].setdefault('children', []).append(first + i)
    nodes.append({'name': 'OrcAxe', 'mesh': 1})
    nodes[first + NAMES.index('RHand')].setdefault('children', []).append(len(nodes) - 1)
    images = [blob(shrink(tex_bytes, 1024), 'image/webp'), blob(shrink(mr_bytes, 512), 'image/webp')]
    gltf = {'asset': {'version': '2.0', 'generator': 'build_orc.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes,
            'meshes': [{'name': 'OrcBody', 'primitives': [{'attributes': b_attr, 'indices': b_idx, 'material': 0}]},
                       {'name': 'OrcAxe', 'primitives': [{'attributes': a_attr, 'indices': a_idx, 'material': 0}]}],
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
    parts = build(sys.argv[1])
    write(*parts, sys.argv[2])
    body, axe = parts[0], parts[1]
    print('body', len(body['pos']), len(body['idx']), 'axe', len(axe['pos']), len(axe['idx']))
