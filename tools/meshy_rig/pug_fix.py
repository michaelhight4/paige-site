"""Suited Pug: keeps the original skeleton, Idle clip and suit, rebuilds the blocky head, smooths the body, gives it fur paws.
blender -b --python pug_fix.py -- <source uac_pug.glb> <out.glb>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh
src, dst = argv()[:2]; reset(); import_glb(src)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
ob = bpy.data.objects['Body']; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
FUR = np.array((.72, .47, .235)); DARK = np.array((.028, .017, .013)); EAR = np.array((.04, .023, .017))
def eye_ramp(t):
    w = lambda lo, hi: np.clip((t - lo) / (hi - lo), 0, 1); k = np.array((.75, .68, .6)) * np.ones((len(t), 3))
    k = k * (1 - w(.50, .56)) + np.array((.035, .012, .005)) * w(.50, .56); k = k * (1 - w(.60, .72)) + np.array((.15, .055, .018)) * w(.60, .72); return k * (1 - w(.80, .84)) + np.array((.004, .003, .003)) * w(.80, .84)
u = np.linspace(0, 1, 256)[:, None]; px = np.ones((32, 256, 4), np.float32); px[16:, :, :3] = FUR * (1 - u) + DARK * u; px[:16, :, :3] = eye_ramp(u)
px[..., :3] = np.where(px[..., :3] <= .0031308, px[..., :3] * 12.92, 1.055 * px[..., :3] ** (1 / 2.4) - .055)   # stored as sRGB
ramp = bpy.data.images.new('pug_ramp', 256, 32); ramp.pixels.foreach_set(px.ravel()); ramp.pack()
def mat(name, col, rough, vcol=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    if vcol:
        a = nt.nodes.new('ShaderNodeTexImage'); a.image = ramp; a.extension = 'EXTEND'; nt.links.new(a.outputs[0], b.inputs['Base Color'])   # a texture, because the game self-lights untextured materials
    return m
# ---- body: weld, drop the old head, smooth, fur on the hands ----
me = ob.data; bm = bmesh.new(); bm.from_mesh(me); names = [m.name for m in me.materials]; hd = {names.index(n) for n in ('Beige', 'Brown', 'Face')}
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in hd], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=.7, angle_shape_threshold=.9, cmp_materials=True)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in bm.faces: f.smooth = True
for e in bm.edges: e.smooth = True
bm.to_mesh(me); bm.free()
for a in ('Color', 'Color.001'):
    if a in me.color_attributes: me.color_attributes.remove(me.color_attributes[a])
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
if 'sharp_face' in me.attributes: me.attributes.remove(me.attributes['sharp_face'])
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
s = ob.modifiers.new('s', 'SUBSURF'); s.levels = 1; bpy.ops.object.modifier_move_to_index(modifier='s', index=0); bpy.ops.object.modifier_apply(modifier='s')
for n, col, r in (('Black', (.012, .012, .016), .7), ('Skin', (.02, .012, .009), .35), ('Shirt', (.75, .75, .75), .8), ('Details', (.075, .075, .085), .5), ('Belt', (.015, .012, .01), .45)):
    m = bpy.data.materials[n]; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    for l in list(m.node_tree.links):
        if l.to_socket == b.inputs['Base Color']: m.node_tree.links.remove(l)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = r
me.materials.append(mat('Paw', FUR * .92, .85)); paw = len(me.materials) - 1; sk = [m.name for m in me.materials].index('Skin')
for p in me.polygons:
    if p.material_index == sk and p.center.z > 1: p.material_index = paw
# ---- head ----
parts = []
def ball(c, r, rot=(0, 0, 0), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=c, scale=r, rotation=rot); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def join(objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return bpy.context.object
def finish(o, m, col=None):
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.clear(); o.data.materials.append(m)
    if col is not None:
        k, row = col(co_array(o.data).astype(float)); vi = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', vi)
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
        o.data.uv_layers.active.name = 'UVMap'; o.data.uv_layers.active.data.foreach_set('uv', np.stack([.002 + .996 * k[vi], np.full(len(vi), row)], 1).astype(np.float32).ravel())
    g = o.vertex_groups.new(name='Head'); g.add(range(len(o.data.vertices)), 1, 'REPLACE'); parts.append(o); return o
B = [ball((0, .02, 2.45), (.42, .38, .385)), ball((0, -.02, 2.26), (.385, .33, .25)), ball((0, .02, 2.07), (.2, .17, .16)), ball((0, -.33, 2.215), (.15, .13, .085))]
for q in (-1, 1): B += [ball((q * .115, -.365, 2.285), (.155, .15, .125)), ball((q * .2, -.29, 2.62), (.13, .085, .05), (0, q * .35, 0)), ball((q * .27, -.2, 2.25), (.14, .15, .14))]
B.append(ball((0, -.35, 2.4), (.1, .1, .08)))
h = join(B); r = h.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .014; bpy.ops.object.modifier_apply(modifier='r')
r = h.modifiers.new('m', 'SMOOTH'); r.factor = .5; r.iterations = 14; bpy.ops.object.modifier_apply(modifier='m')
co = co_array(h.data).astype(float); x, y, z = co.T; ax = abs(x)   # forehead wrinkles pressed into the surface
groove = np.zeros(len(co))
for z0, amp, wd in ((2.60, .016, .22), (2.665, .014, .2), (2.725, .010, .16)): groove += amp * np.exp(-((z - (z0 + .16 * ax - .5 * ax ** 2)) / .012) ** 2) * np.exp(-(ax / wd) ** 4) * (y < 0)
seam = .02 * np.exp(-(x / .012) ** 2) * ((z < 2.33) & (z > 2.2) & (y < -.38)); smile = .018 * np.exp(-((z - (2.215 + .5 * (ax - .12) ** 2 + .0)) / .011) ** 2) * (y < -.3) * (ax < .27)
no = np.empty(len(co) * 3, np.float32); h.data.vertices.foreach_get('normal', no); co -= no.reshape(-1, 3) * (groove + seam + smile)[:, None]; h.data.vertices.foreach_set('co', co.astype(np.float32).ravel())
def furcol(c):
    x, y, z = c.T; ax = abs(x); e = lambda cx, cy, cz, rx, ry, rz: np.sqrt(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)
    d = np.minimum(e(.09, -.42, 2.27, .23, .22, .155), e(.2, -.36, 2.455, .15, .16, .125)); d = np.minimum(d, e(0, -.4, 2.42, .11, .16, .11)); k = 1 / (1 + np.exp((d - 1.0) * 16))
    w = np.zeros(len(c))
    for z0, wd in ((2.60, .22), (2.665, .2), (2.725, .16)): w = np.maximum(w, .75 * np.exp(-((z - (z0 + .16 * ax - .5 * ax ** 2)) / .012) ** 2) * np.exp(-(ax / wd) ** 4) * (y < 0))
    return np.maximum(k, w), .75
r = h.modifiers.new('d', 'DECIMATE'); r.ratio = min(1, 9000 / sum(len(p.vertices) - 2 for p in h.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
finish(h, mat('Fur', (1, 1, 1), .85, True), furcol)
eye = mat('Eye', (1, 1, 1), .12, True); shine = mat('Shine', (1, 1, 1), .3); nose = mat('Nose', (.008, .007, .008), .3); ear = mat('Ear', EAR, .85); tongue = mat('Tongue', (.75, .17, .2), .5)
next(n for n in shine.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Color'].default_value = (.7, .7, .7, 1); next(n for n in shine.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = 1
for q in (-1, 1):
    E = np.array((q * .19, -.302, 2.47)); R = .102; d = np.array((q * .16, -1, .02)); d /= np.linalg.norm(d)
    o = ball((0, 0, 0), (1, 1, 1), seg=36); c = co_array(o.data).astype(float); f1 = np.cross((0, 0, 1), d); f1 /= np.linalg.norm(f1); f2 = np.cross(d, f1)
    o.data.vertices.foreach_set('co', (E + R * (c[:, :1] * f1 + c[:, 1:2] * f2 + c[:, 2:3] * d)).astype(np.float32).ravel()); o.data.update()   # pole on the view axis: clean iris rings
    def eyecol(P, E=E, d=d): return np.clip((P - E) @ d / R, 0, 1), .25
    finish(o, eye, eyecol)
    finish(ball(E + d * .088 + np.array((-.024, 0, .034)), (.0165,) * 3, seg=10), shine); finish(ball(E + d * .090 + np.array((.024, 0, -.026)), (.008,) * 3, seg=8), shine)
    # ear: a soft triangular flap folded over the temple
    o = ball((0, 0, 0), (1, 1, 1), seg=24); c = co_array(o.data).astype(float); u, v, t = c[:, 0], c[:, 1], c[:, 2]; k = (1 - t) / 2   # t=1 root .. -1 tip
    wdt = .175 * (1 - .62 * k ** 1.5); ex = q * (.27 + .20 * np.sin(np.clip(k * 1.9, 0, 1.57)) + .0 * k); ez = 2.755 - .36 * k ** 1.25; ey = -.05 - .17 * k
    P = np.stack([ex + q * v * .034 - 0 * u, ey + u * wdt, ez + v * .034 * (1 - k)], 1); o.data.vertices.foreach_set('co', P.astype(np.float32).ravel()); o.data.update()
    b2 = bmesh.new(); b2.from_mesh(o.data); bmesh.ops.recalc_face_normals(b2, faces=b2.faces); b2.to_mesh(o.data); b2.free(); finish(o, ear)
finish(ball((0, -.475, 2.392), (.066, .042, .043), seg=20), nose)
finish(ball((0, -.432, 2.178), (.042, .03, .042), (-.25, 0, 0), seg=16), tongue)
bpy.ops.object.select_all(action='DESELECT'); [p.select_set(True) for p in parts]; ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
bpy.ops.object.material_slot_remove_unused()
nw = [len([g for g in v.groups if g.weight > 0]) for v in ob.data.vertices]; print('PUG tris', sum(len(p.vertices) - 2 for p in ob.data.polygons), 'verts', len(nw), 'unweighted', nw.count(0), 'max infl', max(nw), 'height', ob.dimensions.z)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_vertex_color='NONE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_normals=True, export_yup=True, export_influence_nb=4)
print('SIZE', os.path.getsize(dst))
