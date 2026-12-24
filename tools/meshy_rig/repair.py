"""Stage 1b: mesh repairs for sources that are broken in the original export. Run after prep.py, before rig.py.
   repair.py -- slug...    keeps the untouched prep result as <slug>_raw.blend, so it can be run again."""
import sys, os, shutil; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
from mathutils import Matrix
from common import *
from prep import islands
from rig import vert_colours, loop_normals

def open_raw(slug):
    raw, p = f'{WORK}/prep/{slug}_raw.blend', f'{WORK}/prep/{slug}.blend'
    if not os.path.exists(raw): shutil.copy(p, raw)
    bpy.ops.wm.open_mainfile(filepath=raw); return bpy.data.objects['Body'], p

def cut_and_close(ob, kill, colour_from):
    """delete the marked vertices and close every hole this leaves with a smooth patch in one plain colour.
       colour_from(centre) -> vertex index whose texture colour the patch takes"""
    me = ob.data; a = me.attributes.new('nrm', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', loop_normals(me).ravel())
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); uvl = bm.loops.layers.uv.active; lay = bm.loops.layers.float_vector['nrm']
    uv_of = {i: bm.verts[i].link_loops[0][uvl].uv.copy() for i in range(len(bm.verts)) if bm.verts[i].link_loops}
    old = {e for e in bm.edges if e.is_boundary}
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(kill)[0]], context='VERTS')
    left = set(bm.verts); parts = []   # these bodies are one piece: anything the cut leaves loose is scrap
    while left:
        st = [left.pop()]; part = list(st)
        while st:
            for e in st.pop().link_edges:
                for v in e.verts:
                    if v in left: left.discard(v); st.append(v); part.append(v)
        parts.append(part)
    parts.sort(key=len); bmesh.ops.delete(bm, geom=[v for p in parts[:-1] for v in p], context='VERTS'); old = {e for e in old if e.is_valid}
    rim = [e for e in bm.edges if e.is_boundary and e not in old]; todo = set(rim); n = 0
    while todo:
        e = todo.pop(); ring = [e.verts[0], e.verts[1]]; loop = {e}
        while ring[-1] != ring[0]:
            nx = next((x for x in ring[-1].link_edges if x in todo), None)
            if nx is None: break
            todo.discard(nx); loop.add(nx); v = nx.other_vert(ring[-1])
            if v in ring[1:]:   # figure of eight: close this lobe, keep walking the rest later
                i = ring.index(v); cut = ring[:i + 1]; ring = ring[i:] + [v]
                for p, q in zip(cut, cut[1:]): x = bm.edges.get((p, q)); loop.discard(x); todo.add(x)
                break
            ring.append(v)
        if ring[-1] != ring[0] or len(ring) < 4: print('REPAIR open rim', len(ring)); continue
        ring.pop(); rimv = set(ring); c = sum((v.co for v in ring), Vector()) / len(ring); size = max((v.co - c).length for v in ring); fs = []
        rows = [ring] + [[bm.verts.new(v.co.lerp(c, t)) for v in ring] for t in ((.25, .5, .75) if size > .03 else ())]; mid = bm.verts.new(c); N = len(ring)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(N): j = (i + 1) % N; fs += [bm.faces.new((r0[i], r0[j], r1[j])), bm.faces.new((r0[i], r1[j], r1[i]))]
        for i in range(N): fs.append(bm.faces.new((rows[-1][i], rows[-1][(i + 1) % N], mid)))
        fs = set(fs); iv = [v for r in rows[1:] for v in r] + [mid]
        for _ in range(25): bmesh.ops.smooth_vert(bm, verts=iv, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        uv = uv_of[colour_from(np.array(c))]; bm.normal_update()
        # orient like the surrounding skin
        ref = next((f for e in loop for f in e.link_faces if f not in fs), None); s = 1
        if ref:
            e = next(e for e in ref.edges if e in loop); g = next((f for f in e.link_faces if f in fs), None)
            if g:
                d = lambda f: next(l for l in f.loops if l.edge == e).vert
                if d(ref) == d(g): bmesh.ops.reverse_faces(bm, faces=list(fs)); bm.normal_update()
        for f in fs:
            f.smooth = True
            for l in f.loops: l[uvl].uv = uv; l[lay] = l.vert.normal
        n += len(fs)
    bm.to_mesh(me); bm.free(); q = np.empty(len(me.loops) * 3, np.float32); me.attributes['nrm'].data.foreach_get('vector', q); me.attributes.remove(me.attributes['nrm'])
    me.normals_split_custom_set(q.reshape(-1, 3).tolist()); return n

def grow(me, m, k):
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); m = m.copy()
    for _ in range(k): h = m[e].any(1); m[e[h].ravel()] = True
    return m

def ember_fox_rogue(ob):
    """a third lower leg and foot grows out of the back of the tail"""
    me = ob.data; co = co_array(me); c = vert_colours(ob); x, y, z = co.T
    fur = (c[:, 0] > 1.75 * c[:, 1]) & (c[:, 0] > .55); zone = (x > -.21) & (x < .06) & (y > .13) & (z < .5)
    foot = zone & ~fur & (y > .27 - .25 * np.clip(.2 - z, 0, 1))
    kill = grow(me, foot, 2) & (y > .1); good = np.nonzero(fur & (z > .2) & (z < .6) & (y > .2))[0]; tone = np.median(c[good], 0)
    pick = good[np.argmin(abs(c[good] - tone).sum(1))]
    print('REPAIR fox', int(kill.sum()), 'removed', cut_and_close(ob, kill, lambda p: pick), 'patched')

AZURE_ARMS = {'L': ((.147, -.034, 1.009), (.277, -.044, .874), (.387, -.074, .749), (.422, -.084, .704)), 'R': ((-.056, -.040, .978), (-.186, -.050, .843), (-.296, -.080, .718), (-.331, -.090, .673))}
def azure_whiskers_in_a_white_dress(ob):
    """the source has the tail running through both elbows and the arms fused to dress and tail, so nothing could move without tearing.
       Both arms and the tail are rebuilt in the same simple style: round arm, dark cuff, mitten; striped tail curling up beside the hip,
       along the source's own curl but clear of the arms"""
    me = ob.data; co = co_array(me); c = vert_colours(ob); x, y, z = co.T
    def near(P):
        P = np.array(P); d = np.full(len(co), 9.)
        for a, b in zip(P[:-1], P[1:]): t = np.clip(((co - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(co - (a + t[:, None] * (b - a)), axis=1))
        return d
    kill = near([(.245, .150, .877), (.18, .155, .885), (.06, .168, .883), (-.02, .172, .868), (-.10, .163, .842), (-.18, .155, .828), (-.26, .146, .833), (-.34, .142, .835), (-.45, .14, .852)]) < .042
    # old arms (measured on the source): everything except dress white and necklace, from a little below the shoulder
    white = (c.min(1) > .55) | ((c[:, 2] > .62 * c[:, 0]) & (c.sum(1) > .9)); lum = c.sum(1)
    yellow = np.nonzero((c[:, 0] > .75) & (c[:, 2] < .6) & (c[:, 1] > .55) & (z > .3) & (z < .6))[0]; dark = np.nonzero((lum < .4) & (z < .6))[0]
    skin = yellow[np.argmin(abs(c[yellow] - np.median(c[yellow], 0)).sum(1))]; band = dark[np.argmin(abs(c[dark] - np.median(c[dark], 0)).sum(1))]
    dress = np.nonzero(white & (z < .9) & (z > .6))[0]; cloth = dress[np.argmax(lum[dress])]
    for sh, el, wr, hd in (((.150, .0, .995), (.219, .15, .859), (.24, -.044, .8125), (.275, -.16, .755)), ((-.058, -.005, .965), (-.084, .156, .84), (-.094, .056, .806), (-.11, -.06, .815))):
        kill |= (near((sh, el)) < .058) & ~white | (near((el, wr)) < .062) & ~white | (near((wr, hd)) < .085) & ~white
    kill |= ~white & (z > .70) & (z < .925)      # at waist height only arms and tail are not white
    kill = grow(me, kill, 2) & (z < 1.0)
    tone = {'skin': tuple(uv_at(me, skin)), 'band': tuple(uv_at(me, band))}
    print('REPAIR arms and tail', int(kill.sum()), 'removed', cut_and_close(ob, kill, lambda p: skin if p[2] > .93 else cloth), 'patched')
    tail(ob, tone)
    for s, J in AZURE_ARMS.items(): limb(ob, [np.array(p) for p in J], tone)

def tail(ob, tone):
    P = np.array([(.05, .085, .79), (.09, .14, .755), (.16, .175, .725), (.245, .18, .715), (.32, .175, .745), (.36, .17, .815), (.345, .17, .89), (.28, .175, .925), (.21, .18, .915)]); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); C = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):   # smooth curve through the points
        for t in np.arange(0, 1, .125): C.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    C = np.array(C); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; g = np.arange(0, L[-1], .0115); C = np.stack([np.interp(g, L, C[:, k]) for k in range(3)], 1); n = len(C); N = 14
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(ob.data.uv_layers.active.name); rings = []; u = np.array((0, 1., 0))
    for i, c in enumerate(C):
        t = C[min(i + 1, n - 1)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t); u = u - t * (u @ t); u /= np.linalg.norm(u); v = np.cross(t, u); e = (n - 1 - i) * .0115
        r = .031 * (1 if e > .031 else math.sqrt(max(.02, 1 - (1 - e / .031) ** 2))); rings.append([bm.verts.new(c + r * (math.cos(a) * u + math.sin(a) * v)) for a in np.arange(N) * 2 * math.pi / N])
    def face(vs, k):
        for l in bm.faces.new(vs).loops: l[uvl].uv = tone[k]
    for i in range(n - 1):
        k = 'band' if i % 9 >= 5 or i > n - 8 else 'skin'
        for j in range(N): face((rings[i][j], rings[i][(j + 1) % N], rings[i + 1][(j + 1) % N], rings[i + 1][j]), k)
    face(rings[-1], 'band'); face(rings[0][::-1], 'skin'); attach(ob, bm)

def attach(ob, bm):
    """add a closed smooth part to the body, sharing its material"""
    for f in bm.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces)
    m = bpy.data.meshes.new('part'); bm.to_mesh(m); bm.free(); m.materials.append(ob.data.materials[0]); n = np.empty(len(m.loops) * 3, np.float32); m.corner_normals.foreach_get('vector', n); m.normals_split_custom_set(n.reshape(-1, 3).tolist())
    o = bpy.data.objects.new('part', m); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()

def uv_at(me, v): i = next(l.index for l in me.loops if l.vertex_index == v); return me.uv_layers.active.data[i].uv

def limb(ob, J, tone):
    """round arm with a dark cuff and a mitten hand with thumb"""
    sh, el, wr, hd = J; N = 16; bm = bmesh.new(); uvl = bm.loops.layers.uv.new(ob.data.uv_layers.active.name); K = []
    unit = lambda v: v / np.linalg.norm(v); bend = lambda t: (1 - t) ** 2 * (el + (sh - el) * .35) + 2 * t * (1 - t) * el + t * t * (el + (wr - el) * .35)
    for t in (0, .3, .65): K.append((sh + (el + (sh - el) * .35 - sh) * t, .040, 'skin'))
    for t in np.linspace(0, 1, 6): K.append((bend(t), .040, 'skin'))
    p = lambda t: el + (wr - el) * t
    K += [(p(.50), .041, 'skin'), (p(.52), .042, 'skin'), (p(.53), .046, 'band'), (p(.75), .048, 'band'), (p(.97), .047, 'band'), (p(.99), .043, 'skin')]
    d = unit(hd - wr)
    for t in np.linspace(.12, 1, 9): K.append((wr + d * (.105 * t), .053 * math.sqrt(max(0, 1 - abs(2 * t - .92) ** 2.6 / 1.24)) + .002, 'skin'))
    C = np.array([k[0] for k in K]); up = np.array((0, -1., 0)); rings = []
    for i, (c, r, _) in enumerate(K):
        t = unit(C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]); u = unit(up - t * (up @ t)); v = np.cross(t, u)
        rings.append([bm.verts.new(c + r * (math.cos(a) * u + math.sin(a) * v)) for a in np.arange(N) * 2 * math.pi / N])
    def face(vs, k):
        f = bm.faces.new(vs); f.smooth = True
        for l in f.loops: l[uvl].uv = tone[k]
    for i in range(len(rings) - 1):
        for j in range(N): face((rings[i][j], rings[i][(j + 1) % N], rings[i + 1][(j + 1) % N], rings[i + 1][j]), K[i + 1][2] if K[i][2] == 'band' or K[i + 1][2] == 'band' and i else K[i][2])
    face(rings[-1], 'skin'); face(rings[0][::-1], 'skin')
    sg = math.copysign(1, wr[0]); tc = wr + d * .040 + np.array((-.030 * sg, -.040, .004)); n0 = len(bm.faces)
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=.023, matrix=Matrix.Translation(Vector(tc)) @ Vector(d + np.array((-.5 * sg, -.6, 0))).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, 1.45, 1)))
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n0:]:
        f.smooth = True
        for l in f.loops: l[uvl].uv = tone['skin']
    attach(ob, bm)

def crimson_shadow_rogue_armor(ob):
    """the export has no head: give it the hooded head of another character of the same set (Veiled Sentinel), with the hood
       dyed to match the cape, a gold hem and a black half mask, so the two stay clearly different characters"""
    src = f'{WORK}/prep/veiled_sentinel.blend'
    with bpy.data.libraries.load(src) as (a, b): b.objects = ['Body']
    hd = b.objects[0]; bpy.context.scene.collection.objects.link(hd); hd.name = 'HeadPart'; me = hd.data; co = co_array(me); lab = islands(me)
    keep = (co[:, 2] > 1.428) & (abs(co[:, 0]) < .175); face = lab == lab[np.argmin(np.linalg.norm(co - (0, -.146, 1.51), axis=1))]
    for l in np.unique(lab):   # eyeballs and mouth are loose pieces inside the face
        p = co[lab == l]
        if len(p) < 60 and p[:, 2].min() > 1.50 and abs(p[:, 0]).max() < .05 and -.13 < p[:, 1].min() and p[:, 1].max() < -.08: face |= lab == l
    hood = lab == np.bincount(lab).argmax(); print('REPAIR face verts', int((face & keep).sum()), 'hood', int((hood & keep).sum()))
    # ---- dye the texture in 3D: rasterise every head triangle and colour by where the texel sits on the body
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'); W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4); out = np.zeros_like(px); out[..., :3] = (.2, .03, .035); out[..., 3] = 1
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    e_cnt = {}
    for p in me.polygons:
        if hood[p.vertices[0]]:
            for k in p.edge_keys: e_cnt[k] = e_cnt.get(k, 0) + 1
    hem = np.array([(co[a] + co[b]) / 2 for (a, b), n in e_cnt.items() if n == 1 and co[a][2] > 1.45 and co[a][1] < .0]); print('REPAIR hem edges', len(hem))
    me.calc_loop_triangles()
    for t in me.loop_triangles:
        v = np.array(t.vertices)
        if not keep[v].any(): continue
        q = uv[list(t.loops)] * (W, H) - .5; lo = np.floor(q.min(0) - 2).astype(int); hi = np.ceil(q.max(0) + 2).astype(int)
        if (hi - lo).max() > 700: continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); a, b_, c = q; D = (b_[1] - c[1]) * (a[0] - c[0]) + (c[0] - b_[0]) * (a[1] - c[1])
        if abs(D) < 1e-9: continue
        l0 = ((b_[1] - c[1]) * (X - c[0]) + (c[0] - b_[0]) * (Y - c[1])) / D; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / D; l2 = 1 - l0 - l1
        pad = 2.0 / max(1.0, np.sqrt(abs(D))); m = (l0 > -pad) & (l1 > -pad) & (l2 > -pad); xx, yy = X[m] % W, Y[m] % H; L = np.stack([l0[m], l1[m], l2[m]], 1); L = np.clip(L, 0, 1); pos = (L / L.sum(1, keepdims=True)) @ co[v]; col = px[yy, xx, :3].copy()
        lum = col @ (.3, .59, .11)
        if not face[v[0]]:
            f = np.clip((lum - .12) / .12, 0, 1)[:, None]; col = col * (1 - f) + f * (np.array((.52, .062, .072)) * (np.clip(lum, 0, 1)[:, None] ** 1.6 * 1.45 + .12))
            if hood[v[0]] and len(hem) and pos[:, 1].min() < .02:
                dist = np.min(np.linalg.norm(pos[:, None] - hem[None], axis=2), 1); g = (np.clip((.0105 - dist) / .002, 0, 1) * (pos[:, 2] > 1.45))[:, None]; col = col * (1 - g) + g * np.array((.66, .50, .33)) * (.55 + .6 * lum[:, None])
        else:
            top = 1.523 - 1.6 * pos[:, 0] ** 2; g = np.clip((top - pos[:, 2]) / .0015, 0, 1)[:, None]; seam = np.clip(1 - abs(top - .004 - pos[:, 2]) / .002, 0, 1)[:, None]
            col = col * (1 - g) + g * (np.array((.075, .072, .085)) + .10 * lum[:, None]); col = col * (1 - seam) + seam * np.array((.42, .06, .07))
        out[yy, xx, :3] = col
    im = bpy.data.images.new('RogueHead', W, H); im.pixels.foreach_set(out.ravel()); im.update(); im.scale(768, 768); im.pack()
    mat = me.materials[0]; mat.name = 'HeadSkin'
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE': n.image = im
    # ---- cut it out and seat it in the collar
    a = me.attributes.new('nrm', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', loop_normals(me).ravel())
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(~keep)[0]], context='VERTS')
    S = 1.12
    for v in bm.verts:
        x, y, z = v.co; low = min(1, max(0, (1.56 - z) / .13)); ax = abs(x)
        if ax > .06: x = math.copysign(.06 + (ax - .06) * (1 - .30 * low), x)
        if y > .0: y *= 1 - .1 * low
        z -= .045 * max(0, (1.47 - z) / .04) if z < 1.47 else 0        # hood hem reaches down over the cape
        v.co = (.022 + x * S, .0 + y * S + .012, 1.662 + (z - 1.475) * S)
    bm.to_mesh(me); bm.free(); q = np.empty(len(me.loops) * 3, np.float32); me.attributes['nrm'].data.foreach_get('vector', q); me.attributes.remove(me.attributes['nrm']); me.normals_split_custom_set(q.reshape(-1, 3).tolist())
    ob.data.uv_layers[0].name = me.uv_layers[0].name = 'UVMap'
    bpy.ops.object.select_all(action='DESELECT'); hd.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
    co = co_array(ob.data); k = HEIGHT / co[:, 2].max(); ob.data.vertices.foreach_set('co', (co * k).astype(np.float32).ravel()); ob.data.update(); ob['lm_scale'] = float(k); print('REPAIR rogue scale', k, 'tris', len(ob.data.polygons))

if __name__ == '__main__':
    for slug in argv():
        ob, path = open_raw(slug); globals()[slug](ob)
        cam = setup_render(520); strip(cam, f'{WORK}/view/{slug}_fix.png', views=(0, 45, 90, 180, 215), el=5)
        for o in [o for o in bpy.data.objects if o.name != 'Body']: bpy.data.objects.remove(o)
        bpy.ops.wm.save_as_mainfile(filepath=path, compress=True); print('REPAIRED', slug)
