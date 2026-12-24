# python art/webp.py <from dir> <to dir> <width> <quality>: finished pictures, small enough to ship.
import sys, glob, os
from PIL import Image
a, b, w, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(b, exist_ok=True); n = 0
for f in glob.glob(a + '/*.png'):
    i = Image.open(f); i = i.resize((w, i.height * w // i.width), Image.LANCZOS); o = f'{b}/{os.path.basename(f)[:-4]}.webp'; i.save(o, quality=q, method=6); n += os.path.getsize(o)
print(n // 1024, 'KB')
