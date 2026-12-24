"""Stage 1: import an untouched original, normalise, weld, reduce gently, keep the smooth high-res normals.
   blender --background --threads 8 --python prep.py -- [--force] slug...   (no slugs = all)
   Writes <WORK>/prep/<slug>.blend plus before/after view strips."""
import sys, os, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from overrides import PREP

TARGET, KEEP_BELOW, TEX = 20000, 25000, 1024

def principled(mat): return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def linked_image(sock):
    while sock.is_linked:
        n = sock.links[0].from_node
        if n.type == 'TEX_IMAGE': return n.image
        nxt = [i for i in n.inputs if i.is_linked]
        if not nxt: return None
        sock = nxt[0]
    return None

def prep(slug, row):
    t0 = time.time(); reset(); cfg = PREP.get(slug, {})
    objs = [o for o in import_glb(os.path.join(ORIG, row['original_file'])) if o.type == 'MESH']
    ob = objs[0]
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if len(objs) > 1: bpy.ops.object.join()
    mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
    activate(ob); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in [o for o in bpy.data.objects if o is not ob]: bpy.data.objects.remove(o)
    me = ob.data; ob.name = me.name = 'Body'
    # feet at 0, height 1.7, centred
    co = co_array(me); lo, hi = co.min(0), co.max(0); s = HEIGHT / (hi[2] - lo[2])
    co = (co - np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])) * s
    me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    src_tris = sum(len(p.vertices) - 2 for p in me.polygons) if len(me.polygons) < 40000 else len(me.polygons)
    # material: base colour (+ emissive), matte enough for the table lighting
    mat = me.materials[0]; bs = principled(mat); base = linked_image(bs.inputs['Base Color']); emi = linked_image(bs.inputs['Emission Color'])
    cam = setup_render(); os.makedirs(WORK + '/prep', exist_ok=True)
    simple_material(ob, base, emi)
    strip(cam, f'{WORK}/prep/{slug}_a.png')
    src = ob; low = ob.copy(); low.data = ob.data.copy(); bpy.context.scene.collection.objects.link(low); src.name = 'Source'; low.name = 'Body'
    activate(low); me = low.data
    # weld UV-split vertices so the reducer never tears seams open
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=2e-5)
    bpy.ops.mesh.dissolve_degenerate(threshold=1e-6); bpy.ops.mesh.delete_loose()
    bpy.ops.object.mode_set(mode='OBJECT')
    n = len(me.polygons); target = cfg.get('tris', TARGET)
    if n > KEEP_BELOW:
        # two passes keep very dense scans well-conditioned
        for goal in ([target * 12, target] if n > target * 40 else [target]):
            m = low.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = goal / len(low.data.polygons); m.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier='dec')
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.dissolve_degenerate(threshold=1e-5); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
    me = low.data; removed = drop_debris(low)
    flipped, fallback = transfer_normals(src, low)
    stats = dict(slug=slug, src=src_tris, tris=sum(len(p.vertices) - 2 for p in me.polygons), verts=len(me.vertices), debris=removed, flipped=flipped, own_normals=fallback)
    bpy.data.objects.remove(src); bpy.data.meshes.remove(bpy.data.meshes['Body']) if bpy.data.meshes['Body'].users == 0 else None
    me.name = 'Body'
    strip(cam, f'{WORK}/prep/{slug}_b.png')
    for im in (base, emi):
        if im and max(im.size) > TEX: im.scale(TEX, TEX)
        if im: im.pack()
    stats['emissive'] = bool(emi)
    for o in [o for o in bpy.data.objects if o is not low]: bpy.data.objects.remove(o)
    for _ in range(3): bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{WORK}/prep/{slug}.blend', compress=True)
    stats['sec'] = round(time.time() - t0, 1); print('PREP', json.dumps(stats), flush=True)
    with open(f'{WORK}/prep/{slug}.json', 'w') as f: json.dump(stats, f)

def simple_material(ob, base, emi):
    mat = bpy.data.materials.new('Skin'); mat.use_nodes = True; nt = mat.node_tree; bs = principled(mat)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = base; nt.links.new(t.outputs[0], bs.inputs['Base Color'])
    bs.inputs['Metallic'].default_value = 0; bs.inputs['Roughness'].default_value = 0.8
    if emi:
        e = nt.nodes.new('ShaderNodeTexImage'); e.image = emi; nt.links.new(e.outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = 1
    ob.data.materials.clear(); ob.data.materials.append(mat)

def islands(me):
    """vertex -> island label by iterative min-label propagation"""
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    lab = np.arange(len(me.vertices))
    while True:
        m = np.minimum(lab[e[:, 0]], lab[e[:, 1]]); new = lab.copy()
        np.minimum.at(new, e[:, 0], m); np.minimum.at(new, e[:, 1], m); new = new[new]
        if (new == lab).all(): return lab
        lab = new

def drop_debris(ob):
    """remove specks: tiny islands (a few triangles, < 1.2 cm)"""
    import bmesh
    me = ob.data; lab = islands(me); co = co_array(me); kill = []
    for l in np.unique(lab):
        idx = np.nonzero(lab == l)[0]
        if len(idx) < 40 and np.ptp(co[idx], axis=0).max() < 0.012: kill.extend(idx.tolist())
    if kill:
        bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS'); bm.to_mesh(me); bm.free()
    return len(kill)

def transfer_normals(src, low):
    """copy the original surface normals onto the reduced mesh; orient faces to agree with them"""
    from mathutils.kdtree import KDTree
    sm, me = src.data, low.data
    sc = co_array(sm); sn = np.empty(len(sm.vertices) * 3, np.float32)
    ln = np.empty(len(sm.loops) * 3, np.float32); sm.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3)
    lv = np.empty(len(sm.loops), np.int32); sm.loops.foreach_get('vertex_index', lv)
    sn = np.stack([np.bincount(lv, ln[:, k], len(sc)) for k in range(3)], 1); sn /= np.maximum(np.linalg.norm(sn, axis=1, keepdims=True), 1e-9)
    # grid-sorted nearest lookups through a KD-tree (subsample beyond 1.5M points, spacing stays < 3 mm)
    step = max(1, len(sc) // 700000); ids = np.arange(0, len(sc), step); kd = KDTree(len(ids))
    pts = sc[ids].tolist()
    for i, p in enumerate(pts): kd.insert(p, i)
    kd.balance()
    vc = co_array(me); own = np.empty(len(vc) * 3, np.float32); me.vertex_normals.foreach_get('vector', own); own = own.reshape(-1, 3)
    out = own.copy(); agree = np.zeros(len(vc)); bad = 0
    for i, p in enumerate(vc.tolist()):
        hits = kd.find_n(p, 6); nn = sn[ids[[h[1] for h in hits]]]; w = np.array([1 / (h[2] + 1e-4) for h in hits])
        d = nn @ own[i]; agree[i] = d[0]
        ok = (d > 0.35)
        if ok.any(): v = (nn[ok] * w[ok, None]).sum(0); out[i] = v / np.linalg.norm(v)
        else: bad += 1
    # islands that ended up facing the wrong way
    import bmesh
    lab = islands(me); flip = {l for l in np.unique(lab) if np.median(agree[lab == l]) < -0.2}; nflip = 0
    if flip:
        bm = bmesh.new(); bm.from_mesh(me); fs = [f for f in bm.faces if lab[f.verts[0].index] in flip]; nflip = len(fs)
        bmesh.ops.reverse_faces(bm, faces=fs); bm.to_mesh(me); bm.free()
        out[np.isin(lab, list(flip))] *= -1
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.normals_split_custom_set_from_vertices(out.tolist())
    return nflip, bad

if __name__ == '__main__':
    a = argv(); force = '--force' in a; a = [x for x in a if not x.startswith('--')]; R = rows()
    for slug in a or R:
        if not force and os.path.exists(f'{WORK}/prep/{slug}.blend'): continue
        try: prep(slug, R[slug])
        except Exception as e:
            import traceback; traceback.print_exc(); print('PREPFAIL', slug, e, flush=True)
