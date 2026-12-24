# python art/fruit_pack.py <rendered folder> <web/public/fruit>: cuts the strips to what the game uses and makes them small.
import sys, os
from PIL import Image
a, b = sys.argv[1:3]; os.makedirs(b, exist_ok=True); n = 0
def put(e, name, q=86):
    global n; o = f'{b}/{name}.webp'; e.save(o, quality=q, method=6, alpha_quality=92); n += os.path.getsize(o)
for g in range(8):
    e = Image.open(f'{a}/w{g}.png'); w = e.width // 12; o = Image.new('RGBA', (w * 4, w))
    for i, k in enumerate((0, 1, 2, 11)): o.paste(e.crop((k * w, 0, k * w + w, w)), (i * w, 0))
    put(o, f'w{g}', 90); put(Image.open(f'{a}/u{g}.png'), f'u{g}'); put(Image.open(f'{a}/l{g}.png'), f'l{g}')
for k in ('bomb', 'rock', 'orb', 'rocku', 'rockl'): put(Image.open(f'{a}/{k}.png'), k, 88)
print(n // 1024, 'KB')
