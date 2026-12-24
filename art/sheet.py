import sys
from PIL import Image
# python sheet.py out.jpg columns width files...
o, n, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); I = [Image.open(f).convert('RGB') for f in sys.argv[4:]]; h = max(i.height * w // i.width for i in I)
s = Image.new('RGB', (n * w, h * ((len(I) + n - 1) // n)), 'white'); [s.paste(i.resize((w - 6, i.height * (w - 6) // i.width), Image.LANCZOS), (k % n * w, k // n * h)) for k, i in enumerate(I)]; s.save(o, quality=86)
