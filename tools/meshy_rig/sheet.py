"""sheet.py out.png cols in1.png in2.png ...  (runs in Blender)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = argv(); out, cols, fs = a[0], int(a[1]), a[2:]
ims = [load_px(os.path.abspath(f)) for f in fs]; h = max(i.shape[0] for i in ims); w = max(i.shape[1] for i in ims)
rows_ = -(-len(ims) // cols); S = np.zeros((rows_ * h, cols * w, 4), np.float32); S[..., 3] = 1
for k, im in enumerate(ims):
    r = rows_ - 1 - k // cols; c = k % cols; S[r * h:r * h + im.shape[0], c * w:c * w + im.shape[1]] = im
save_px(S, os.path.abspath(out))
