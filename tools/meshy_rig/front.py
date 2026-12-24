"""Front views with a measuring grid (0.1 m lines, bright every 0.5 m; x -1..1, z -0.15..1.85) for landmark placement."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from overrides import YAW
N = 640
def grid(a, zc=0.85):
    h, w = a.shape[:2]
    for k in range(-10, 11):
        x = k / 10; c = int((x / 2.0 + 0.5) * w); s = 0.75 if k == 0 else 0.4 if k % 5 == 0 else 0.16
        if 0 <= c < w: a[:, c, :3] = a[:, c, :3] * (1 - s) + s * np.array([1, 1, 0] if k == 0 else [1, 1, 1])
    for k in range(0, 19):
        z = k / 10; r = int(((z - zc) / 2.0 + 0.5) * h); s = 0.55 if k % 5 == 0 else 0.16
        if 0 <= r < h: a[r, :, :3] = a[r, :, :3] * (1 - s) + s * np.array([0, 1, 1] if k % 5 == 0 else [1, 1, 1])
    return a
os.makedirs(WORK + '/front', exist_ok=True)
for slug in argv():
    if slug.startswith('--'): continue
    bpy.ops.wm.open_mainfile(filepath=f'{WORK}/prep/{slug}.blend'); turn(bpy.data.objects['Body'], YAW.get(slug, 0)); cam = setup_render(N); cells = []
    for az in (0, 90):
        shoot(cam, WORK + f'/front/{slug}_t.png', az, el=0); cells.append(grid(load_px(WORK + f'/front/{slug}_t.png')))
    os.remove(WORK + f'/front/{slug}_t.png')
    a = np.concatenate([cells[0], cells[1][:, 120:520]], 1); a[..., 3] = 1; save_px(a, f'{WORK}/front/{slug}.png')
