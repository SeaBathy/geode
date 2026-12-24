# Packs the renders of spot.py into one picture and one small table per world.
# Run: python spot_pack.py <render folder> <web/public/spot> [px per unit]
import glob, json, math, os, sys
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]; PX = int(sys.argv[3]) if len(sys.argv) > 3 else 96
WORLD = 32          # map pixels per unit
CELL = 4            # map pixels per bit of the outline used to see what covers what
K = PX / WORLD
def split(im):
    'The thing itself, and the shadow it throws on the ground.'
    a = np.asarray(im.convert("RGBA")).astype(np.float32) / 255; rgb, al = a[..., :3], a[..., 3]; dark = (rgb.max(-1) < 0.06) & (al < 0.93)
    body = a.copy(); body[dark] = 0; body[..., 3][al < 0.02] = 0; sh = np.where(dark, al, 0.0)
    near = al * 0; near[~dark & (al > 0.02)] = 1
    return Image.fromarray((body * 255).round().astype(np.uint8)), Image.fromarray((sh * 255).round().astype(np.uint8), "L")
def pack(rects, width):
    'Shelves, tallest first.'
    pos, x, y, row = {}, 0, 0, 0
    for k, (w, h) in sorted(rects.items(), key=lambda t: (-t[1][1], -t[1][0])):
        if x + w > width: x, y, row = 0, y + row + 2, 0
        pos[k] = (x, y); x += w + 2; row = max(row, h)
    return pos, y + row
def outline(im, ox, oy):
    'Bits of what is solid, on a grid of CELL map pixels fixed to the foot of the thing.'
    al = np.asarray(im)[..., 3] > 130; h, w = al.shape; s = CELL * K; c0, r0 = math.floor(ox / s), math.floor(oy / s); c1, r1 = math.ceil((ox + w) / s), math.ceil((oy + h) / s); rows = []
    for r in range(r0, r1):
        n = 0
        for c in range(c0, c1):
            y, x = int((r + 0.5) * s - oy), int((c + 0.5) * s - ox); n = n * 2 + (1 if 0 <= y < h and 0 <= x < w and al[y, x] else 0)
        rows.append(format(n, "x"))
    return [c0, r0, c1 - c0, ".".join(rows)]
def world(name):
    spec = json.load(open(f"{SRC}/{name}/spec.json")); pics, info = {}, {}
    for f in sorted(glob.glob(f"{SRC}/{name}/*.png")):
        k = os.path.basename(f)[:-4]; sp = spec[k]; im = Image.open(f); body, sh = split(im); tile = k.startswith(("ground", "road", "plaza", "water")); box = body.getbbox(); e = dict(b=None, s=None)
        if tile: body = im.convert("RGBA"); box = body.getbbox()
        b = body.crop(box); pics[k] = b; e["b"] = [box[0] - sp["ax"], box[1] - sp["ay"], b.width, b.height]
        if not tile:
            m = sh.point(lambda v: v if v > 12 else 0).getbbox()
            if m and name != "things" or m:
                q = sh.crop(m); q = q.resize((max(1, q.width // 2), max(1, q.height // 2)), Image.LANCZOS); z = Image.new("RGBA", q.size, (22, 26, 44, 0)); z.putalpha(q.point(lambda v: int(v * 0.62))); pics[k + "~"] = z; e["s"] = [m[0] - sp["ax"], m[1] - sp["ay"], m[2] - m[0], m[3] - m[1], q.width, q.height]
            e["m"] = outline(b, e["b"][0], e["b"][1])
        if sp["perch"]: e["p"] = [[round((x + y) * 0.70711 * WORLD, 1), round(((x - y) * 0.35355 - z * 0.86603) * WORLD, 1)] for x, y, z in sp["perch"]]
        info[k] = e
    area = sum(p.width * p.height for p in pics.values()); width = max(int(math.sqrt(area * 1.15)), max(p.width for p in pics.values())); pos, H = pack({k: p.size for k, p in pics.items()}, width); sheet = Image.new("RGBA", (width, H)); [sheet.paste(p, pos[k]) for k, p in pics.items()]
    out = {}
    for k, e in info.items():
        r = lambda v: round(v / K, 2); b = e["b"]; o = dict(b=[*pos[k], b[2], b[3], r(b[0]), r(b[1]), r(b[2]), r(b[3])])
        if e["s"]: s = e["s"]; o["s"] = [*pos[k + "~"], s[4], s[5], r(s[0]), r(s[1]), r(s[2]), r(s[3])]
        for q in ("m", "p"):
            if q in e: o[q] = e[q]
        out[k] = o
    os.makedirs(OUT, exist_ok=True); sheet.save(f"{OUT}/{name}.webp", quality=86, alpha_quality=90, method=6); json.dump(out, open(f"{OUT}/{name}.json", "w"), separators=(",", ":")); print(name, sheet.size, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB", os.path.getsize(f"{OUT}/{name}.json") // 1024, "KB json")
def icons():
    f = sorted(glob.glob(f"{SRC}/icons/*.png")); z, n = 128, 8; o = Image.new("RGBA", (n * z, math.ceil(len(f) / n) * z)); names = []
    for i, p in enumerate(f):
        im = Image.open(p).convert("RGBA"); im = im.crop(im.getbbox()); im.thumbnail((z - 8, z - 8), Image.LANCZOS); o.paste(im, (i % n * z + (z - im.width) // 2, i // n * z + (z - im.height) // 2)); names.append(os.path.basename(p)[:-4])
    o.save(f"{OUT}/icons.webp", quality=88, alpha_quality=92, method=6); print("icons", len(f), os.path.getsize(f"{OUT}/icons.webp") // 1024, "KB"); print(json.dumps(names))
os.makedirs(OUT, exist_ok=True)
for k in ("things", "town", "fair", "sand", "snow", "west"):
    if os.path.exists(f"{SRC}/{k}/spec.json"): world(k)
if os.path.isdir(f"{SRC}/icons"): icons()
