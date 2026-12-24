"""256x256 store portraits: front-facing bust on navy, same framing for everyone.  portraits.py -- <out dir> <file.glb> ..."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
out, files = argv()[0], argv()[1:]; BG = np.array((27, 31, 53)) / 255
def verts(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); return np.array([e.matrix_world @ v.co for v in e.data.vertices])
for f in files:
    reset(); import_glb(f); slug = os.path.basename(f)[:-4].replace('uac_pug', 'suited_pug')
    for o in list(bpy.data.objects):
        if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    if 'uac_' in f: bpy.context.scene.frame_set(1)   # stock rigs rest in a T-pose: use the first frame of Idle
    for o in [] if 'uac_' in f else bpy.data.objects:
        if o.animation_data: o.animation_data_clear()
        if o.type == 'ARMATURE': o.data.pose_position = 'REST'; o.hide_render = True
    bpy.context.view_layer.update(); ms = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ms:   # the importer can leave the texture on an unnamed UV map
        if o.data.uv_layers: o.data.uv_layers[0].active_render = True
        for m in o.data.materials:
            for n in m.node_tree.nodes:
                if n.type == 'UVMAP': print('UVNODE', repr(n.uv_map)); n.uv_map = o.data.uv_layers[0].name
    P = np.concatenate([verts(o) for o in ms if 'eapon' not in o.name]); k = (P[:, 2].max() - P[:, 2].min()) / 1.7; top = P[:, 2].max()
    size = 1.0 * k; head = P[P[:, 2] > top - .3 * k]; cx = float(np.clip(np.median(head[:, 0]), -.12 * k, .12 * k))
    cam = setup_render(512); s = bpy.context.scene; s.render.film_transparent = True; s.eevee.taa_render_samples = 32; s.render.image_settings.color_mode = 'RGBA'
    t = f'{out}/{slug}_t.png'; shoot(cam, t, 0, el=2, center=(cx, 0, top + .06 * k - size / 2), scale=size); a = load_px(t); os.remove(t)
    rgb = a[..., :3] * a[..., 3:] + BG * (1 - a[..., 3:]); rgb = rgb.reshape(256, 2, 256, 2, 3).mean((1, 3)); px = np.ones((256, 256, 4), np.float32); px[..., :3] = rgb
    im = bpy.data.images.new('p', 256, 256); im.pixels.foreach_set(px.ravel()); im.filepath_raw = f'{out}/portrait_{slug}.webp'; im.file_format = 'WEBP'; im.save(quality=90); print('PORT', slug)
