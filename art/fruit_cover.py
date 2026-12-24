# python art/fruit_cover.py <rendered folder> <web/public>: Gem Scythe's cover, put together from the rendered fruit.
import sys, math
from PIL import Image, ImageDraw, ImageFilter
a, b = sys.argv[1:3]; Z = 900; o = Image.open(f'{b}/worlds/dusk.webp').convert('RGBA'); w = o.width; o = o.crop((0, 380, w, 380 + w)).resize((Z, Z), Image.LANCZOS)
v = Image.new('L', (Z, Z), 0); ImageDraw.Draw(v).ellipse((-90, -90, Z + 90, Z + 90), fill=255); v = v.filter(ImageFilter.GaussianBlur(120)); o = Image.composite(o, Image.blend(o, Image.new('RGBA', (Z, Z), '#1C0F3C'), 0.62), v)
def put(n, cells, k, x, y, size, turn=0):
    e = Image.open(f'{a}/{n}.png'); c = e.width // cells; e = e.crop((k * c, 0, k * c + c, e.height)).rotate(turn, Image.BICUBIC).resize((size, size), Image.LANCZOS); s = Image.new('RGBA', (Z, Z)); s.paste((12, 4, 30, 150), (x - size // 2 + 10, y - size // 2 + 26), e.getchannel('A')); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(16))); t = Image.new('RGBA', (Z, Z)); t.paste(e, (x - size // 2, y - size // 2), e); o.alpha_composite(t)
put('w4', 12, 1, 190, 215, 420, 24); put('w5', 12, 1, 735, 700, 400, -28)
put('u2', 24, 3, 395, 330, 640, 32); put('l2', 24, 4, 560, 640, 640, 32)
q = Image.new('RGBA', (Z * 2, Z * 2)); d = ImageDraw.Draw(q)
def arc(width, col):
    top, low = [], []
    for i in range(61): t = i / 60; x = 40 + t * 1730; y = 1420 - t * 1080 - math.sin(t * math.pi) * 90; k = width * math.sin(math.pi * t) ** 0.7; top.append((x - k * 0.55, y - k)); low.append((x + k * 0.55, y + k))
    d.polygon(top + low[::-1], fill=col)
arc(34, (255, 120, 150, 235)); q1 = q.filter(ImageFilter.GaussianBlur(16)); d = ImageDraw.Draw(q); arc(17, (255, 255, 255, 255))
for e in (q1, q): o.alpha_composite(e.resize((Z, Z), Image.LANCZOS))
o.convert('RGB').resize((300, 300), Image.LANCZOS).save(f'{b}/covers/slash.webp', quality=88, method=6); o.convert('RGB').resize((600, 600)).save(f'{a}/_cover.png')
