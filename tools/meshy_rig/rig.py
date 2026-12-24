"""Stage 2: build a humanoid armature on the prepared mesh, skin it, verify, export a Draco .glb.
   blender --background --threads 4 --python rig.py -- slug...
   Landmarks (metres, height 1.7, character faces -Y, its left is +X) live in overrides.RIG."""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from overrides import RIG, YAW
from mathutils import Matrix, Quaternion
OUT = os.environ.get('HS_OUT', WORK + '/glb')
VOX = 0.018

# ---------- landmarks -> joints ----------
def joints(slug, co):
    """returns {name: (x,y,z)}; RIG entries give (x,z) or (x,y,z) for the left side, optional 'R' dict for asymmetric poses"""
    c = RIG[slug]; out = {}
    def depth(x, z, r=0.035, lim=None):
        for k in (1, 1.6, 2.5, 4, 8):
            m = (abs(co[:, 0] - x) < r * k) & (abs(co[:, 2] - z) < r * k)
            if lim: m &= (co[:, 1] > lim[0]) & (co[:, 1] < lim[1])
            if m.sum() > 5:
                y = co[m, 1]; return float((np.quantile(y, .06) + np.quantile(y, .94)) / 2)
        return 0.0
    def P(v): return (v[0], depth(v[0], v[1]), v[1]) if len(v) == 2 else tuple(v)
    for side, sg in (('L', 1), ('R', -1)):
        d = {k: v for k, v in c.items() if k != 'R'}
        for k in ('sh', 'el', 'wr', 'hd', 'hip', 'kn', 'an'):
            v = c['R'].get(k) if side == 'R' else d[k]
            if v is None: v = (d[k][0] if sg > 0 else 2 * c['cx'] - d[k][0], *d[k][1:])
            out[k + side] = np.array(P(v))
    cx = c.get('cx', 0.0); hz = (out['hipL'][2] + out['hipR'][2]) / 2
    sy = c.get('spine_y'); shz = (out['shL'][2] + out['shR'][2]) / 2
    pel = np.array(P(c['pel'] if 'pel' in c else (cx, hz + .02))); nk = np.array(P(c['nkp'] if 'nkp' in c else (cx, c['nk'])))
    if 'pel' not in c: pel[1] = pel[1] * .5 + (out['hipL'][1] + out['hipR'][1]) * .25
    f = np.clip((shz - pel[2]) / max(nk[2] - pel[2], .05), .3, .95)
    out['pel'] = pel; out['nk'] = nk; out['abd'] = pel + (nk - pel) * f * .32; out['tor'] = pel + (nk - pel) * f * .68
    out['hb'] = nk + (0, 0, .05); out['top'] = np.array((nk[0], nk[1], max(HEIGHT, nk[2] + .2)))
    return out

def bones(J):
    b = [('Hips', J['pel'], J['abd'], None), ('Abdomen', J['abd'], J['tor'], 'Hips'), ('Torso', J['tor'], J['nk'], 'Abdomen'),
         ('Neck', J['nk'], J['hb'], 'Torso'), ('Head', J['hb'], J['top'], 'Neck')]
    for s in 'LR':
        root = J['nk'] * 0.45 + J['tor'] * 0.55; root = root * np.array([1, 1, 0]) + np.array([0, 0, J['sh' + s][2]]); root[0] += (J['sh' + s][0] - root[0]) * 0.25
        b += [('Shoulder.' + s, root, J['sh' + s], 'Torso'), ('UpperArm.' + s, J['sh' + s], J['el' + s], 'Shoulder.' + s),
              ('LowerArm.' + s, J['el' + s], J['wr' + s], 'UpperArm.' + s), ('Fist.' + s, J['wr' + s], J['hd' + s], 'LowerArm.' + s)]
        toe = J['an' + s] + np.array([0, -0.11, -max(0.0, J['an' + s][2] - 0.03)])
        b += [('UpperLeg.' + s, J['hip' + s], J['kn' + s], 'Hips'), ('LowerLeg.' + s, J['kn' + s], J['an' + s], 'UpperLeg.' + s), ('Foot.' + s, J['an' + s], toe, 'LowerLeg.' + s)]
    return b

def build_armature(B):
    ad = bpy.data.armatures.new('CharacterArmature'); ao = bpy.data.objects.new('CharacterArmature', ad)
    bpy.context.scene.collection.objects.link(ao); activate(ao); bpy.ops.object.mode_set(mode='EDIT')
    for n, h, t, p in B:
        e = ad.edit_bones.new(n); e.head = h; e.tail = t
        if (e.tail - e.head).length < 0.012: e.tail = e.head + Vector((0, 0, 0.03))
        if p: e.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return ao

# ---------- voxel-geodesic skinning (works on non-manifold / many-island meshes, no arm-to-body bleeding) ----------
def seg_pts(a, b, step=0.006):
    n = max(2, int(np.linalg.norm(b - a) / step)); t = np.linspace(0, 1, n)[:, None]; return a * (1 - t) + b * t

def voxel_weights(me, B, J, cfg):
    co = co_array(me); me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
    lo = co.min(0) - VOX * 2; dim = np.ceil((co.max(0) - lo) / VOX).astype(int) + 3
    key = lambda p: np.clip(((p - lo) / VOX).astype(int), 0, dim - 1)
    surf = np.zeros(dim, bool); tri = co[T]; el = np.max(np.linalg.norm(tri - np.roll(tri, 1, 1), axis=2), axis=1); n = np.clip(np.ceil(el / (VOX * .5)).astype(int), 1, 60)
    for k in np.unique(n):
        t = tri[n == k]; i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1)); m = i + j <= k; u = i[m] / k; v = j[m] / k
        p = t[:, 0, None] * (1 - u - v)[None, :, None] + t[:, 1, None] * u[None, :, None] + t[:, 2, None] * v[None, :, None]
        q = key(p.reshape(-1, 3)); surf[q[:, 0], q[:, 1], q[:, 2]] = True
    out = np.zeros(dim, bool); out[0] = True
    while True:  # flood the outside
        new = out.copy()
        for ax in range(3):
            for s in (1, -1):
                r = np.roll(out, s, ax); sl = [slice(None)] * 3; sl[ax] = 0 if s == 1 else -1; r[tuple(sl)] = False; new |= r
        new &= ~surf
        if new.sum() == out.sum(): break
        out = new
    solid = ~out; ids = -np.ones(dim, np.int32); cells = np.argwhere(solid); N = len(cells); ids[solid] = np.arange(N)
    ctr = lo + (cells + 0.5) * VOX
    off = np.array([(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) != (0, 0, 0)]); cost = np.linalg.norm(off, axis=1) * VOX
    pad = -np.ones(dim + 2, np.int32); pad[1:-1, 1:-1, 1:-1] = ids
    nb = np.stack([pad[tuple((cells + 1 + o).T)] for o in off], 1); nb[nb < 0] = N
    names = [b[0] for b in B]; D = np.full((N + 1, len(B)), 9.0, np.float32)
    rx = 0.55
    for bi, (nm, a, b, _) in enumerate(B):
        segs = [(a, b, 0)]
        if nm == 'Torso':  # ribcage volume, so the chest does not follow the arms
            for s in 'LR':
                sh = J['sh' + s]; x = J['tor'][0] + (sh[0] - J['tor'][0]) * rx; segs.append((np.array((x, J['tor'][1], sh[2] - 0.03)), np.array((x, J['tor'][1], J['tor'][2])), 0.0))
        if nm == 'Abdomen':
            for s in 'LR': x = J['tor'][0] + (J['sh' + s][0] - J['tor'][0]) * rx; segs.append((np.array((x, a[1], a[2])), np.array((x, b[1], b[2])), 0.0))
        if nm == 'Hips':
            segs += [(J['pel'], J['hipL'] + (0, .02, .03), 0.0), (J['pel'], J['hipR'] + (0, .02, .03), 0.0)]
        if nm.startswith('Fist'): segs.append((b, b + (b - a) * 0.4, 0.0))
        for p0, p1, pen in segs:
            P = seg_pts(np.asarray(p0, float), np.asarray(p1, float)); q = key(P); i = ids[q[:, 0], q[:, 1], q[:, 2]]
            hit = i >= 0; D[i[hit], bi] = np.minimum(D[i[hit], bi], pen)
            if not hit.any():
                dd = np.linalg.norm(ctr - P[len(P) // 2], axis=1); D[dd.argmin(), bi] = min(D[dd.argmin(), bi], pen + 0.0)
    for _ in range(400):
        best = D[:N].copy()
        for k in range(26): np.minimum(best, D[nb[:, k]] + cost[k], out=best)
        ch = np.abs(best - D[:N]).max(); D[:N] = best
        if ch < 1e-5: break
    # cells never reached (floating islands): straight-line distance to the bones
    E = np.stack([np.min(np.linalg.norm(co[:, None] - seg_pts(np.asarray(a, float), np.asarray(b, float), .03)[None], axis=2), 1) for _, a, b, _ in B], 1)
    # vertex distance = smooth average over the surrounding solid cells
    base = key(co); acc = np.zeros((len(co), len(B))); ww = np.zeros(len(co))
    for o in np.vstack([off, [[0, 0, 0]]]):
        c = np.clip(base + o, 0, dim - 1); i = ids[c[:, 0], c[:, 1], c[:, 2]]; ok = i >= 0
        d = np.linalg.norm(lo + (c + .5) * VOX - co, axis=1); w = np.where(ok, np.maximum(0, 1 - d / (VOX * 1.6)), 0) + ok * 1e-6
        acc += D[np.where(ok, i, N)] * w[:, None]; ww += w
    d = acc / np.maximum(ww, 1e-9)[:, None]; lost = d.min(1) > 5; d[lost] = E[lost]
    d = np.where(d > 5, E + 1.0, d)
    if 'limb_r' in cfg:  # touching limbs: a forearm or hand only owns what is within its own thickness
        for n in ('LowerArm.L', 'LowerArm.R', 'Fist.L', 'Fist.R'):
            i = names.index(n); d[:, i] += 4 * np.maximum(0, E[:, i] - cfg['limb_r'])
    sig = np.full(len(B), cfg.get('sigma', 0.028)); w = np.exp(-(d - d.min(1, keepdims=True)) / sig[None])
    return w, names

def pin_weights(w, names, co, J, cfg):
    """tails, capes and coat hems: regions given in overrides.py follow one bone; anything well behind the legs follows the pelvis"""
    w = w / w.sum(1, keepdims=True); legs = [i for i, n in enumerate(names) if 'Leg' in n or 'Foot' in n]; hips = names.index('Hips')
    line = np.max([np.interp(co[:, 2], [J['an' + q][2], J['kn' + q][2], J['hip' + q][2]], [J['an' + q][1], J['kn' + q][1], J['hip' + q][1]]) for q in 'LR'], axis=0)
    f = np.clip((co[:, 1] - (line + cfg.get('back', 0.13))) / 0.05, 0, 1) * (co[:, 2] < J['pel'][2] + 0.05) * (co[:, 2] > max(J['anL'][2], J['anR'][2]) + .08)
    if cfg.get('blob'): f = np.ones(len(co))   # no legs at all: the body rests on the cushion in one piece
    mv = (w[:, legs] * f[:, None]).sum(1); w[:, legs] *= (1 - f)[:, None]; w[:, hips] += mv
    for r in cfg.get('pin', []):
        m = np.ones(len(co), bool)
        for ax in range(3): m &= (co[:, ax] >= r[1 + 2 * ax]) & (co[:, ax] <= r[2 + 2 * ax])
        w[m] = 0; w[m, names.index(r[0])] = 1
    return w

def vert_colours(ob):
    me = ob.data; img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.outputs[0].links and n.outputs[0].links[0].to_socket.name == 'Base Color')
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px); W, H = img.size; px = px.reshape(H, W, -1)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) % 1
    vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); c = px[(uv[:, 1] * (H - 1)).astype(int), (uv[:, 0] * (W - 1)).astype(int), :3]
    out = np.zeros((len(me.vertices), 3)); n = np.zeros(len(me.vertices)); np.add.at(out, vi, c); np.add.at(n, vi, 1); return out / np.maximum(n, 1)[:, None]

def fill_cuts(ob, cutf, grp, sides):
    """close the holes left where a hand was cut from the body, one flat colour per patch"""
    import bmesh
    me = ob.data; a = me.attributes.new('nrm', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', loop_normals(me).ravel())
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); lay = bm.loops.layers.float_vector['nrm']; uvl = bm.loops.layers.uv.active; nf = len(bm.faces); new = []
    edges = {}
    for f in bm.faces:
        if cutf[f.index]: continue
        for e in f.edges:
            if any(cutf[g.index] for g in e.link_faces) and sum(not cutf[g.index] for g in e.link_faces) == 1: edges[e] = f
    adj = {}; lum = vert_colours(ob).sum(1)
    for e in edges:
        for v in e.verts: adj.setdefault(v, []).append(e)
    seen = set()
    for e0 in edges:
        if e0 in seen: continue
        loop = [e0.verts[0], e0.verts[1]]; seen.add(e0)
        while loop[-1] != loop[0]:
            nx = [e for e in adj[loop[-1]] if e not in seen]
            if not nx: break
            seen.add(nx[0]); loop.append(nx[0].other_vert(loop[-1]))
        if loop[-1] != loop[0] or len(set(loop)) != len(loop) - 1 or len(loop) < 4: continue
        loop.pop(); src = edges[e0]
        if grp[loop[0].index] not in sides: continue
        # wind against the neighbouring face
        fl = [l.vert for l in src.loops]; i = fl.index(loop[0])
        if fl[(i + 1) % len(fl)] == loop[1]: loop.reverse()
        try: f = bm.faces.new(loop)
        except ValueError: continue
        f.material_index = src.material_index; f.smooth = True; f.normal_update(); n = f.normal.copy(); ref = sorted(loop, key=lambda v: float(lum[v.index]))[len(loop) // 2]; uv = ref.link_loops[0][uvl].uv.copy()   # the typical colour along the cut
        for l in f.loops: l[uvl].uv = uv; l[lay] = n
        new.append(f)
    if new: bmesh.ops.triangulate(bm, faces=new)
    bm.to_mesh(me); bm.free(); n = np.empty(len(me.loops) * 3, np.float32); me.attributes['nrm'].data.foreach_get('vector', n); me.attributes.remove(me.attributes['nrm'])
    me.normals_split_custom_set(n.reshape(-1, 3).tolist())

def sever(ob, w, names, cfg):
    """source meshes where hands are fused to the lap, dress or each other: cut the contact faces so the arms move freely"""
    me = ob.data; dom = w.argmax(1); grp = np.zeros(len(w), int)
    for i, n in enumerate(names):
        g = {'LowerArm.L': 1, 'Fist.L': 1, 'LowerArm.R': 2, 'Fist.R': 2}.get(n, 0 if n.startswith(('UpperArm', 'Shoulder')) else 3); grp[dom == i] = g
    if 'cloth' in cfg: grp[(grp > 0) & (grp < 3) & cfg['cloth'](*vert_colours(ob).T)] = 3
    cutf = np.array([len({grp[v] for v in p.vertices} - {0}) > 1 for p in me.polygons], bool)
    for g, side in ((1, 'L'), (2, 'R')):
        off = [i for i, n in enumerate(names) if n not in ('Torso', 'Shoulder.' + side, 'UpperArm.' + side, 'LowerArm.' + side, 'Fist.' + side)]; m = grp == g; w[np.ix_(m, off)] = 0
    low = [i for i, n in enumerate(names) if n.startswith(('LowerArm', 'Fist'))]; m = grp == 3; w[np.ix_(m, low)] = 0
    key = lambda c: [tuple(x) for x in np.round(c * 1e5).astype(int).tolist()]
    fill_cuts(ob, cutf, grp, cfg.get('fill', (0, 1, 2, 3)))
    cutf = np.append(cutf, np.zeros(len(ob.data.polygons) - len(cutf), bool)); me = ob.data
    old = {k: i for i, k in enumerate(key(co_array(me)))}; body, junk = split_faces(ob, faces=cutf); bpy.data.objects.remove(junk)
    return body, w[[old[k] for k in key(co_array(body.data))]], int(cutf.sum())

def smooth_limit(me, w, it):
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    deg = np.bincount(e.ravel(), minlength=len(w))[:, None].astype(float); w = w / w.sum(1, keepdims=True)
    for _ in range(it):
        s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]])
        w = np.where(deg > 0, 0.5 * w + 0.5 * s / np.maximum(deg, 1), w)
    # coincident vertices from separate shells must move together
    k = np.round(co_array(me) / 2e-4).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); c = np.bincount(inv)
    w = np.stack([np.bincount(inv, w[:, j]) / c for j in range(w.shape[1])], 1)[inv]
    top = np.argsort(-w, 1)[:, :4]; m = np.zeros(w.shape, bool); np.put_along_axis(m, top, True, 1); w = np.where(m & (w > 0.004), w, 0); return w / w.sum(1, keepdims=True)

def heat_weights(ob, ao, names, gaps=0.05):
    """Blender's automatic (heat) weights; None when the solver fails or leaves gaps"""
    t = ob.copy(); t.data = ob.data.copy(); bpy.context.scene.collection.objects.link(t); w = None
    try:
        bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        g = {v.index: names.index(v.name) for v in t.vertex_groups if v.name in names}; w = np.zeros((len(t.data.vertices), len(names)))
        for v in t.data.vertices:
            for x in v.groups:
                if x.group in g: w[v.index, g[x.group]] = x.weight
    except Exception as e: print('heat failed', e); w = None
    miss = 1.0 if w is None else float((w.sum(1) < 1e-3).mean()); empty = [] if w is None else [n for i, n in enumerate(names) if w[:, i].max() < 0.2]
    bpy.data.objects.remove(t); return (w if miss < gaps and not empty else None), miss, empty

# ---------- the runtime pose, reproduced for checks and for solving the arm directions ----------
def rot_to(a, b): return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
G = lambda x, y, z: np.array((x, -z, y), float)          # glTF axes -> Blender axes
unit = lambda v: v / np.linalg.norm(v)
def pose_mats(B, J, hold):
    M = {}; th = math.radians(85); sh = math.radians(83)
    aim = {'UpperLeg': G(0, -math.cos(th), math.sin(th)), 'LowerLeg': G(0, -math.sin(sh), math.cos(sh) * .35)}
    ho = {n: (np.asarray(h, float), np.asarray(t, float), p) for n, h, t, p in B}
    chain = {'UpperArm': 'LowerArm', 'LowerArm': 'Fist', 'UpperLeg': 'LowerLeg', 'LowerLeg': 'Foot'}
    for n, h, t, p in B:
        P = M[p] if p else np.eye(4); k, _, s = n.partition('.'); m = P.copy()
        dirw = hold[n] if n in hold else aim.get(k)
        if dirw is not None:
            c = ho[chain[k] + '.' + s][0]; d = P[:3, :3] @ (c - ho[n][0]); R = rot_to(d, unit(np.asarray(dirw, float)))
            pv = P[:3, :3] @ ho[n][0] + P[:3, 3]; m = np.eye(4); m[:3, :3] = R @ P[:3, :3]; m[:3, 3] = pv - m[:3, :3] @ ho[n][0]
        M[n] = m
    return M
def deform(co, w, names, M):
    out = np.zeros_like(co, float)
    for i, n in enumerate(names): out += w[:, i, None] * (co @ M[n][:3, :3].T + M[n][:3, 3])
    return out
def stretch(me, a, b):
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    l0 = np.linalg.norm(a[e[:, 0]] - a[e[:, 1]], axis=1); l1 = np.linalg.norm(b[e[:, 0]] - b[e[:, 1]], axis=1)
    return float(np.maximum(l1 - l0 * 1.5, 0).sum() / l0.sum() * 100)

def solve_hold(J, co, w, names, cfg):
    """choose arm directions so both hands meet in front of this body, clear of belly and muzzle"""
    core = [names.index(n) for n in ('Hips', 'Abdomen', 'Torso', 'Neck', 'Head')]; body = co[w[:, core].sum(1) > 0.8]
    def front(x, z, r=0.05):
        m = (abs(body[:, 0] - x) < r) & (abs(body[:, 2] - z) < r); return body[m, 1].min() if m.any() else 0.05
    hold = {}; info = {}; drop = cfg.get('hand_drop', 0.09)
    fr = np.array([[front(x, z) for z in np.arange(0.3, 1.7, .05)] for x in np.arange(-.6, .61, .05)])
    zs = (J['shL'][2] + J['shR'][2]) / 2 - drop; near = min(front(x, z) for x in (-.15, 0, .15) for z in (zs - .08, zs, zs + .1, zs + .2))
    ty = max(near - .1, (J['shL'][1] + J['shR'][1]) / 2 - .42)
    for s, sg in (('L', 1), ('R', -1)):
        S, E, W, H = (J[k + s] for k in ('sh', 'el', 'wr', 'hd')); a = np.linalg.norm(E - S); b = np.linalg.norm(W - E); hl = np.linalg.norm(H - W)
        R = np.radians; fist = co[w[:, names.index('Fist.' + s)] > .6]; tx = cfg.get('hand_x', 0.075)
        if len(fist) > 8 and 'hand_x' not in cfg:  # big fists sit further apart so they never overlap
            d = unit(H - W); q = fist - W; tx = min(.2, .045 + float(np.quantile(np.linalg.norm(q - (q @ d)[:, None] * d, axis=1), .8)))
        az1, el1, az2, el2 = np.meshgrid(R(np.arange(-40, 41, 10)), R(np.arange(-80, 11, 7.5)), R(np.arange(-10, 91, 7.5)), R(np.arange(-30, 61, 7.5)), indexing='ij')
        # az>0 turns inwards; el>0 up; forward is -Y
        dv = lambda az, el: np.stack([-sg * np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el)], -1).reshape(-1, 3)
        u, l = dv(az1, el1), dv(az2, el2); e = S + u * a; wr = e + l * b; h = wr + l * hl
        at = lambda p: fr[np.clip(((p[:, 0] + .6) / .05).round().astype(int), 0, fr.shape[0] - 1), np.clip(((p[:, 2] - .3) / .05).round().astype(int), 0, fr.shape[1] - 1)]
        clr = cfg.get('clear', 0.05); mid = (e + wr) / 2
        c = 6 * abs(h[:, 0] * sg - tx) + 5 * abs(wr[:, 2] - zs) + 2.5 * abs(wr[:, 1] - ty) + 14 * np.maximum(0, wr[:, 1] + clr + 0.03 - at(wr)) + 14 * np.maximum(0, h[:, 1] + clr - at(h)) + 10 * np.maximum(0, mid[:, 1] + clr - at(mid)) * (abs(mid[:, 0]) < abs(S[0]) * .85)
        c += 0.5 * abs(az1.ravel()) + 0.25 * abs(el1.ravel() + R(35)) + 0.25 * abs(el2.ravel() - R(15)) + 0.6 * np.maximum(0, -(l @ np.zeros(3))) + 0.35 * np.maximum(0, abs(az2.ravel()) - R(60))
        c += 0.5 * np.arccos(np.clip((u * l).sum(1), -1, 1)) * 0.3
        c += 1.2 * np.maximum(0, -(wr[:, 1] - S[1]) - 0.42)
        i = c.argmin(); hold['UpperArm.' + s] = u[i]; hold['LowerArm.' + s] = l[i]; info[s] = [round(float(x), 3) for x in (*wr[i], c[i])]
    return hold, info

def tuck_claws(me, J, B, M, w, names, hold, c):
    """huge claws: made a little smaller and bent at the wrist in the rest pose, so that in the seated pose they close around
       the lower edge of the fan instead of standing in front of the face.  c = (size, inwards, forwards, up)"""
    ln = loop_normals(me); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); co = co_array(me).astype(float); new = co.copy()
    for s, sg in (('L', 1), ('R', -1)):
        i = names.index('Fist.' + s); A = M['Fist.' + s][:3, :3]; W = J['wr' + s]; f = w[:, i]; big = co[f > .8]
        tip = big[np.linalg.norm(big - W, axis=1) > np.quantile(np.linalg.norm(big - W, axis=1), .8)].mean(0)   # where the claws point
        R = A.T @ rot_to(unit(A @ (tip - W)), unit(np.array((-sg * c[1], -c[2], c[3])))) @ A; q = Matrix(R.tolist()).to_quaternion()
        for k in np.nonzero(f > .004)[0]:   # turn gradually over the wrist instead of blending two poses, which would pinch it
            t = float(f[k]); Rk = np.array(Quaternion().slerp(q, t).to_matrix()); new[k] = W + (1 + (c[0] - 1) * t) * (Rk @ (co[k] - W))
            m = lv == k; ln[m] = ln[m] @ Rk.T
        J['hd' + s] = W + c[0] * (R @ (J['hd' + s] - W))
    me.vertices.foreach_set('co', new.astype(np.float32).ravel()); me.update(); me.normals_split_custom_set(ln.tolist()); B = bones(J); return B, pose_mats(B, J, hold)

# ---------- source clean-up and rest pose ----------
def inside(co, sel):
    if sel[0] == 'box' : return np.all([(co[:, a] >= sel[1 + 2 * a]) & (co[:, a] <= sel[2 + 2 * a]) for a in range(3)], axis=0)
    a, b = np.array(sel[1]), np.array(sel[2]); t = np.clip(((co - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(co - (a + t[:, None] * (b - a)), axis=1) < sel[3]

def loop_normals(me):
    n = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', n); return n.reshape(-1, 3)

def crumbs(ob, mask):
    """small loose pieces left floating once the weapon is gone belong to the weapon"""
    me = ob.data; par = list(range(len(me.vertices)))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in me.edges:
        a, b = e.vertices
        if not mask[a] and not mask[b]: par[find(a)] = find(b)
    root = np.array([find(i) for i in range(len(par))]); ids, cnt = np.unique(root[~mask], return_counts=True); co = co_array(me); big = ids[cnt.argmax()]
    from mathutils.kdtree import KDTree
    main = np.where(np.isin(root, ids[cnt > 400]) & ~mask)[0]; kd = KDTree(len(main)); [kd.insert(co[i], int(i)) for i in main]; kd.balance(); out = mask.copy()
    for i, c in zip(ids, cnt):
        if c <= 400:
            m = np.where((root == i) & ~mask)[0]
            if min(kd.find(co[v])[2] for v in m) > .012: out[m] = True
    return out

def split_faces(ob, mask=None, faces=None):
    """faces whose vertices are all masked move to a new object (custom normals kept on both)"""
    import bmesh
    if faces is None:
        faces = np.array([all(mask[i] for i in p.vertices) for p in ob.data.polygons], bool)
    parts = []
    for keep in (False, True):
        o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o); me = o.data
        a = me.attributes.new('nrm', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', loop_normals(me).ravel())
        bm = bmesh.new(); bm.from_mesh(me); fs = [f for f in bm.faces if faces[f.index] != keep]
        bmesh.ops.delete(bm, geom=fs, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(me); bm.free()
        n = np.empty(len(me.loops) * 3, np.float32); me.attributes['nrm'].data.foreach_get('vector', n); me.attributes.remove(me.attributes['nrm'])
        if len(me.loops): me.normals_split_custom_set(n.reshape(-1, 3).tolist())
        parts.append(o)
    bpy.data.objects.remove(ob); parts[0].name = 'Body'; parts[1].name = 'Weapon'; return parts

def rest_mats(B, J, cfg):
    ho = {n: (np.asarray(h, float), np.asarray(t, float), p) for n, h, t, p in B}; M = {}; aim = {}
    if cfg.get('stand'):
        for s, sg in (('L', 1), ('R', -1)):
            aim['UpperLeg.' + s] = (.1 * sg, 0, -1); aim['LowerLeg.' + s] = (0, .02, -1); aim['UpperArm.' + s] = (.55 * sg, 0, -.85); aim['LowerArm.' + s] = (.35 * sg, -.15, -.9)
    chain = {'UpperArm': 'LowerArm', 'LowerArm': 'Fist', 'UpperLeg': 'LowerLeg', 'LowerLeg': 'Foot'}
    sp = unit(J['nk'] - J['pel']); f = cfg.get('upright', 0); up = unit(sp * (1 - f) + np.array((0, -.12, 1.)) * f); R = rot_to(sp, up)
    for n, h, t, p in B:
        P = M[p] if p else np.eye(4); k, _, s = n.partition('.'); m = P.copy(); piv = P[:3, :3] @ ho[n][0] + P[:3, 3]; Q = None
        if n in aim: Q = rot_to(P[:3, :3] @ (ho[chain[k] + '.' + s][0] - ho[n][0]), unit(np.array(aim[n])))
        elif k == 'Foot' and cfg.get('stand'): Q = np.linalg.inv(P[:3, :3]) if False else None
        elif f and n == 'Abdomen': Q = R
        elif f and n == 'Neck': Q = np.array((Matrix(R.T.tolist()).to_quaternion().slerp(Quaternion(), .3)).to_matrix())
        if Q is not None: m = np.eye(4); m[:3, :3] = Q @ P[:3, :3]; m[:3, 3] = piv - m[:3, :3] @ ho[n][0]
        M[n] = m
    return M

HEADS = {'pel': 'Hips', 'abd': 'Abdomen', 'tor': 'Torso', 'nk': 'Neck', 'hb': 'Head', 'top': 'Head', 'sh': 'UpperArm', 'el': 'LowerArm', 'wr': 'Fist', 'hd': 'Fist', 'hip': 'UpperLeg', 'kn': 'LowerLeg', 'an': 'Foot'}
def rerest(me, J, B, w, names, M):
    ln = loop_normals(me); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); co = co_array(me).astype(float)
    new = deform(co, w, names, M); nn = np.zeros_like(ln)
    for i, n in enumerate(names): nn += w[lv, i, None] * (ln @ M[n][:3, :3].T)
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); J2 = {}
    for k, v in J.items():
        b = HEADS[k] if k in HEADS else HEADS[k[:-1]] + '.' + k[-1]; J2[k] = M[b][:3, :3] @ v + M[b][:3, 3]
    lo = np.quantile(new[:, 2], 0.0005); s = HEIGHT / (new[:, 2].max() - lo); off = np.array((0, 0, lo))
    me.vertices.foreach_set('co', ((new - off) * s).astype(np.float32).ravel()); me.update(); me.normals_split_custom_set(nn.tolist())
    return {k: (v - off) * s for k, v in J2.items()}

# ---------- export ----------
def assign(ob, ao, w, names):
    ob.vertex_groups.clear()
    for j, n in enumerate(names):
        g = ob.vertex_groups.new(name=n); q = np.round(w[:, j], 4)
        for val in np.unique(q[q > 0]): g.add(np.nonzero(q == val)[0].tolist(), float(val), 'REPLACE')
    ob.parent = ao; m = ob.modifiers.new('Armature', 'ARMATURE'); m.object = ao

def idle(ao):
    s = bpy.context.scene; s.render.fps = 24; act = bpy.data.actions.new('Idle'); ao.animation_data_create(); ao.animation_data.action = act
    for n, amp, ph in (('Abdomen', 0.8, 0), ('Torso', 1.0, 0.5), ('Head', 1.6, 1.1)):
        pb = ao.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
        for f in range(0, 97, 12):
            a = 2 * math.pi * f / 96; pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(amp) * math.sin(a + ph)) @ Quaternion((0, 0, 1), math.radians(amp * .6) * math.sin(a + ph * 2)); pb.keyframe_insert('rotation_quaternion', frame=f)
    s.frame_start, s.frame_end = 0, 96; s.frame_set(0)

def export(path, q=None):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_skins=True, export_def_bones=False, export_influence_nb=4, export_all_influences=False,
        export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=True, export_extras=True, export_normals=True, export_tangents=False, export_cameras=False, export_lights=False,
        export_image_format='WEBP', export_image_quality=q or 82, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_generic_quantization=12)

def rig(slug):
    t0 = time.time(); cfg = RIG[slug]; bpy.ops.wm.open_mainfile(filepath=f'{WORK}/prep/{slug}.blend')
    ob = bpy.data.objects['Body']; turn(ob, YAW.get(slug, 0)) if slug in YAW else None; weapon = None
    if ob.get('lm_scale'):   # repair.py resized the body after the landmarks were measured
        k = ob['lm_scale']; sc = lambda v: tuple(None if x is None else x * k for x in v); keys = ('sh', 'el', 'wr', 'hd', 'hip', 'kn', 'an', 'pel', 'nkp')
        cfg = dict(cfg, cx=cfg['cx'] * k, nk=cfg['nk'] * k, R={a: sc(b) for a, b in cfg['R'].items()}, **{a: sc(cfg[a]) for a in keys if a in cfg}); RIG[slug] = cfg
    co = co_array(ob.data)
    if cfg.get('cut'):
        ob, junk = split_faces(ob, np.any([inside(co, ('box', *c)) for c in cfg['cut']], axis=0)); bpy.data.objects.remove(junk); co = co_array(ob.data)
    if cfg['weapon']:
        ob, weapon = split_faces(ob, crumbs(ob, np.any([inside(co, c) for c in cfg['weapon']], axis=0)))
        if not len(weapon.data.polygons): bpy.data.objects.remove(weapon); weapon = None
    me = ob.data; co = co_array(me).astype(float)
    J = joints(slug, co); B = bones(J); names = [b[0] for b in B]
    raw = pin_weights(voxel_weights(me, B, J, cfg)[0], names, co, J, cfg); cutn = 0
    if 'limb_r' in cfg:
        ob, raw, cutn = sever(ob, raw, names, cfg); me = ob.data; co = co_array(me).astype(float)
    vw = smooth_limit(me, raw, cfg.get('smooth', 5))
    if cfg.get('stand') or cfg.get('upright'):
        J = rerest(me, J, B, vw, names, rest_mats(B, J, cfg)); B = bones(J)
    J0 = J; sh = np.array((J['pel'][0], J['pel'][1] - .04, 0)); J = {k: v - sh for k, v in J.items()}  # pelvis centred on the seat
    for o in filter(None, (ob, weapon)): o.data.vertices.foreach_set('co', (co_array(o.data) - sh).astype(np.float32).ravel()); o.data.update()
    co = co_array(me).astype(float); B = bones(J)
    hold, info = solve_hold(J, co, vw, names, cfg); M = pose_mats(B, J, hold)
    if 'claw' in cfg: B, M = tuck_claws(me, J, B, M, vw, names, hold, cfg['claw']); co = co_array(me).astype(float)
    ao = build_armature(B)
    cand = {'voxel': vw}
    hw, miss, empty = heat_weights(ob, ao, names, .15 if cfg.get('skin') == 'heat' else .05)   # gaps are filled from the distance weights
    if hw is not None:
        gap = hw.sum(1) < 1e-3; hw[gap] = vw[gap]; cand['heat'] = smooth_limit(me, pin_weights(smooth_limit(me, hw, 0), names, co + sh, J0, cfg), 2)
    sc = {k: round(stretch(me, co, deform(co, v, names, M)), 2) for k, v in cand.items()}
    if cfg.get('skin') != 'heat' and ('limb_r' in cfg or cfg.get('stand') or cfg.get('upright')): cand.pop('heat', None)
    pick = cfg.get('skin') if cfg.get('skin') in cand else min(cand, key=sc.get)
    w = cand[pick]; assign(ob, ao, w, names); posed = deform(co, w, names, M)
    assert (w.sum(1) > 0.99).all() and ((w > 0).sum(1) <= 4).all()
    if weapon:
        ww = np.zeros((len(weapon.data.vertices), len(names))); ww[:, names.index('Fist.R')] = 1
        if slug == 'rpg_rogue': ww[co_array(weapon.data)[:, 0] > 0] = np.eye(len(names))[names.index('Fist.L')]
        assign(weapon, ao, ww, names)
    for idb in [*bpy.data.objects, *bpy.data.meshes, *bpy.data.materials, *bpy.data.scenes]:  # drop source metadata
        for k in list(idb.keys()):
            if not k.startswith('cycles'): del idb[k]
    # numbers the table view needs: arm directions (glTF axes) and where this body sits
    toG = lambda v: [round(float(v[0]), 4), round(float(v[2]), 4), round(float(-v[1]), 4)]
    # underside of the seated thighs (ignores capes, tails and skirts hanging behind)
    leg = [names.index(n) for n in ('UpperLeg.L', 'UpperLeg.R')]; hipz = float(J['hipL'][2] + J['hipR'][2]) / 2; kneeY = (M['LowerLeg.L'][:3, :3] @ J['knL'] + M['LowerLeg.L'][:3, 3])[1]
    m = (w[:, leg].sum(1) > .7) & (posed[:, 1] > kneeY * .8) & (abs(posed[:, 0]) < abs(J['hipL'][0]) * 2.2 + .05); under = float(np.quantile(posed[m, 2], .08)) if m.sum() > 20 else hipz - .1
    if cfg.get('blob'): under = 0.64  # grounded: the slime swallows the chair
    else: under = min(max(under, hipz - .2), hipz - .05)
    # how far the closed hands reach past the wrists: the fan is held right in front of them
    fi = [names.index('Fist.L'), names.index('Fist.R')]; wy = float((M['Fist.L'][:3, :3] @ J['wrL'] + M['Fist.L'][:3, 3])[1] + (M['Fist.R'][:3, :3] @ J['wrR'] + M['Fist.R'][:3, 3])[1]) / 2
    hv = posed[w[:, fi].max(1) > .5]; reach = min(.36, max(.07, wy - float(np.quantile(hv[:, 1], .03)))) if len(hv) > 8 else .15
    ao['hs'] = {'uL': toG(hold['UpperArm.L']), 'lL': toG(hold['LowerArm.L']), 'uR': toG(hold['UpperArm.R']), 'lR': toG(hold['LowerArm.R']), 'under': round(under, 4), 'reach': round(reach, 4), 'shoulder': round(float((J['shL'][2] + J['shR'][2]) / 2), 4)}
    idle(ao); os.makedirs(OUT, exist_ok=True); path = f'{OUT}/meshy_{slug}.glb'; export(path, 82)
    for q in (70, 55):
        if os.path.getsize(path) > 650 * 1024: export(path, q)
    if os.path.getsize(path) > 660 * 1024:   # very detailed fur: slightly smaller texture instead of heavier compression
        for im in bpy.data.images:
            if max(im.size) > 896: im.scale(896, 896); im.pack()
        export(path, 60)
    st = dict(slug=slug, tris=len(me.polygons), weapon=len(weapon.data.polygons) if weapon else 0, kb=round(os.path.getsize(path) / 1024), skin=pick, severed=cutn, stretch=sc, heat_missing=round(miss, 4), heat_empty=len(empty), hold=info, under=round(under, 3), sec=round(time.time() - t0, 1))
    print('RIG', json.dumps(st), flush=True); json.dump(st, open(f'{OUT}/{slug}.json', 'w'))
    if weapon: weapon.hide_render = True
    if '--noview' not in argv(): preview(slug, ob, ao, J, B, w, names, posed)

def preview(slug, ob, ao, J, B, w, names, posed):
    """rest view with bones + weight colours, then the seated pose from the front, side and three-quarter"""
    ao.animation_data_clear(); ob.modifiers.clear(); ob.parent = None; me = ob.data; os.makedirs(WORK + '/view', exist_ok=True)
    cam = setup_render(400); red = bpy.data.materials.new('bone'); red.use_nodes = True
    p = next(n for n in red.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Emission Color'].default_value = (1, .05, .05, 1); p.inputs['Emission Strength'].default_value = 2
    # bones drawn as thin sticks in front of the body
    V, F = [], []
    for n, h, t, _ in B:
        h = np.array(h); t = np.array(t); d = unit(t - h); sd = np.cross(d, (0, 1, 0)); sd = unit(sd) * .008 if np.linalg.norm(sd) > 1e-3 else np.array((.008, 0, 0)); i = len(V)
        for q in (h - sd * 1.6, h + sd * 1.6, t + sd * .5, t - sd * .5): V.append((q[0], -1.2, q[2]))
        F.append((i, i + 1, i + 2, i + 3))
    sm = bpy.data.meshes.new('st'); sm.from_pydata(V, [], F); so = bpy.data.objects.new('st', sm); sm.materials.append(red); bpy.context.scene.collection.objects.link(so)
    tmp = f'{WORK}/view/{slug}_t.png'; cells = []
    shoot(cam, tmp, 0, el=0); cells.append(load_px(tmp)); so.hide_render = True
    me.normals_split_custom_set([(0, 0, 0)] * len(me.loops)); me.vertices.foreach_set('co', posed.astype(np.float32).ravel()); me.update()
    for az, el in ((0, 18), (90, 5), (40, 15), (180, 10)): shoot(cam, tmp, az, el=el, center=(0, -.1, .95), scale=1.7); cells.append(load_px(tmp))
    os.remove(tmp); a = np.concatenate(cells, 1); a[..., 3] = 1; save_px(a, f'{WORK}/view/{slug}.png')

if __name__ == '__main__':
    for slug in argv():
        if slug.startswith('--'): continue
        try: rig(slug)
        except Exception as e:
            import traceback; traceback.print_exc(); print('RIGFAIL', slug, e, flush=True)
