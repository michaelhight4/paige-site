"""Shared helpers for the Heapstorm character pipeline (Blender 5.3)."""
import bpy, sys, os, csv, math
import numpy as np
from mathutils import Vector

ORIG = r'C:\cc_heapstorm_swarm\meshy_originals'            # read-only source exports
TSV = r'C:\cc_heapstorm_swarm\meshy_originals_slug_map.tsv'
WORK = os.environ.get('HS_WORK', r'C:\cc_heapstorm_swarm\scratch_lane4\out')
HEIGHT = 1.7

def argv():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def rows():
    with open(TSV, encoding='utf-8') as f:
        return {r['slug']: r for r in csv.DictReader(f, delimiter='\t')}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o

def co_array(me):
    a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)

def setup_render(size=360, bg=(0.16, 0.17, 0.2)):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.eevee.taa_render_samples = 8
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = False
    s.render.image_settings.file_format = 'PNG'
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*bg, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.6
    for name, e, rot in (('key', 2.6, (50, 0, -35)), ('fill', 1.0, (65, 0, 50)), ('back', 1.0, (60, 0, 180))):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = e
        o = bpy.data.objects.new(name, l); o.rotation_euler = [math.radians(a) for a in rot]; s.collection.objects.link(o)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam)
    s.collection.objects.link(co); s.camera = co
    return co

def shoot(cam, path, az, el=6, center=(0, 0, 0.85), scale=2.0):
    """az=0 looks at the character's face (characters face -Y in Blender)."""
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = Vector(center)
    cam.location = c + d * 8; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = scale
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def load_px(path):
    im = bpy.data.images.load(path, check_existing=False); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)

def save_px(a, path):
    h, w = a.shape[:2]
    im = bpy.data.images.new('sheet', w, h, alpha=False); im.pixels.foreach_set(a.astype(np.float32).ravel())
    im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)

def strip(cam, path, views=(0, 90, 180, 35), **kw):
    tmp = path + '.tmp.png'; cells = []
    for az in views:
        shoot(cam, tmp, az, **kw); cells.append(load_px(tmp))
    os.remove(tmp); a = np.concatenate(cells, axis=1); a[..., 3] = 1; save_px(a, path)

def turn(ob, deg):
    """rotate a mesh about Z keeping its custom normals (sources exported facing sideways)"""
    me = ob.data; a = math.radians(deg); R = np.array(((math.cos(a), -math.sin(a), 0), (math.sin(a), math.cos(a), 0), (0, 0, 1)))
    ln = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3) @ R.T
    me.vertices.foreach_set('co', (co_array(me) @ R.T).astype(np.float32).ravel()); me.update(); me.normals_split_custom_set(ln.tolist())
