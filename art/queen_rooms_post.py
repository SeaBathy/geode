# Queen Match rooms, the half that runs in ordinary Python: python art/queen_rooms_post.py tex | finish <room...> | sheet
# tex draws the tile, cloth and carpet patterns; finish grades the renders, cuts the eight parts and writes web/public/queen.
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
A = os.path.dirname(os.path.abspath(__file__)); OUT = f'{A}/out/queen/rooms'; TEX = f'{OUT}/tex'; WEB = f'{A}/../web/public/queen'
P = math.pi; T = 2 * P
def hx(c): c = c.lstrip('#'); return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)], 'f4')
class Tex:
    'A pattern in metres: colour plus height (1 = face, 0 = joint).'
    def __init__(s, w, h, ppm, c): s.s = 2; W, H = round(w * ppm * s.s), round(h * ppm * s.s); s.x, s.y = np.meshgrid((np.arange(W) + .5) / ppm / s.s, (H - .5 - np.arange(H)) / ppm / s.s); s.c = np.ones((H, W, 3), 'f4') * hx(c); s.h = np.ones((H, W), 'f4'); s.w = w; s.hh = h; s.px = 1 / ppm
    def paint(s, m, c, k=1.0):
        c = hx(c) if isinstance(c, str) else c; m = np.asarray(m, 'f4') * k; s.c = s.c * (1 - m[..., None]) + c * m[..., None]
    def joint(s, m, c='#7D6A58'): s.paint(m, c); s.h = np.where(m, 0, s.h)
    def shade(s, ids, amt, seed=0): r = np.random.default_rng(seed).random(4096); s.c = s.c * (1 - amt / 2 + amt * r[(ids.astype(int) * 7 + seed) % 4096])[..., None]
    def save(s, n): a = np.dstack([np.clip(s.c, 0, 1), s.h]); a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]; a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; Image.fromarray((a * 255).astype('u1'), 'RGBA').save(f'{TEX}/{n}.png')
def scales(t, r, cols, x0, x1, seed=1, joint='#8C7A66'):
    'Fish scales, each with two inner arcs.'
    rs = np.random.default_rng(seed); band = (t.x >= x0) & (t.x <= x1); ny = int(t.hh / (r / 2)) + 4
    for j in range(ny, -3, -1):
        cy = j * r / 2; cx = np.round((t.x - x0 - (r if j % 2 else 0)) / (2 * r)) * 2 * r + x0 + (r if j % 2 else 0); d = np.hypot(t.x - cx, t.y - cy); m = band & (d < r) & (t.y >= cy - r * .02); id_ = (np.round(cx / r) + j * 31 + 500).astype(int); pick = rs.random(5000)[id_ % 5000]; pal = np.array([hx(c) for c in cols]); col = pal[(pick * len(cols)).astype(int) % len(cols)]
        t.c = np.where(m[..., None], col, t.c); q = m & (d < r * .62); t.c = np.where(q[..., None], t.c * .4 + hx('#FFF6E2') * .6, t.c); q = m & (d < r * .34); t.c = np.where(q[..., None], col * .92, t.c); t.h = np.where(m, 1, t.h); t.joint(m & (d > r * .955), joint)
def wave(x, y, L, a, w): return np.abs(y - a * np.sin(x * T / L)) < w
def tex():
    os.makedirs(TEX, exist_ok=True)
    t = Tex(3.6, 9, 190, '#E9D9BC'); scales(t, .4167, ['#F3DDB0', '#E9C68C', '#F8EACB', '#6CC4BD', '#F3DDB0', '#F2AE86'], .55, 3.05)
    for s in (0, 1):
        x = t.x if s == 0 else 3.6 - t.x; b = x < .55; t.paint(b, '#17929B'); t.h[b] = 1; t.shade(np.where(b, np.floor(t.y / .3) + 90 * s, 0) * 1.0, .0); t.paint(b & wave(t.y, x - .3, .6, .10, .035), '#FFD25E'); t.paint(b & (np.hypot((t.y % .6) - .15, x - .16) < .045), '#FFF3D6'); t.paint(b & (np.hypot((t.y % .6) - .45, x - .44) < .045), '#FFF3D6'); t.joint(b & ((t.y % .3) < .01), '#0E5F6A'); t.joint(np.abs(x - .55) < .02, '#C99A45'); t.joint(x < .05, '#C9B595')
    t.save('path')
    t = Tex(.8, .8, 640, '#1496A0'); x, y = t.x - .4, t.y - .4; r = np.hypot(x, y); a = np.arctan2(y, x)            # wall tile: a sun in a wave ring, a quarter shell in each corner
    t.paint(r < .33 + .02 * np.cos(a * 12), '#FFF2D8'); t.paint(r < .28 + .015 * np.cos(a * 12), '#F58A6B'); t.paint(r < .13 + .10 * np.abs(np.cos(a * 4)) ** 1.5, '#FFD25E'); t.paint(r < .09, '#FFF2D8'); t.paint(r < .055, '#17929B')
    for cx in (0, .8):
        for cy in (0, .8): q = np.hypot(t.x - cx, t.y - cy); b = np.arctan2(t.y - cy, t.x - cx); t.paint((q < .2), '#FFD25E'); t.paint((q < .175) & (np.abs(np.sin(b * 6)) > .3), '#0C6E7C'); t.paint(q < .05, '#FFF2D8')
    t.joint((np.minimum(np.minimum(t.x, .8 - t.x), np.minimum(t.y, .8 - t.y)) < .006), '#0B4C58'); t.save('suntile')
    t = Tex(1.0, 3.2, 300, '#F0573F'); x, y = t.x - .5, t.y                                                            # banner
    t.paint(np.abs(x) > .43, '#FFCB4F'); t.paint(np.abs(np.abs(x) - .40) < .008, '#FFCB4F'); cy = 1.9; r = np.hypot(x, y - cy); a = np.arctan2(y - cy, x); t.paint(r < .21 + .10 * (np.abs((a * 8 / P) % 1 - .5) * 2) ** 1.2, '#FFCB4F'); t.paint(r < .20, '#F0573F'); t.paint(r < .175, '#FFF2D8')
    q = np.hypot(x, y - cy + .11); b = np.arctan2(y - cy + .11, x); sh = (q < .235 * (1 - .10 * np.abs(np.sin(b * 6)))) & (b > .28) & (b < P - .28); t.paint(sh, '#17929B'); t.paint(sh & (np.abs(np.sin((b - P / 2) * 4.2 + P / 2)) < .22), '#FFF2D8')
    for k in range(3): t.paint(wave(x, y - .95 + k * .13, .25, .03, .018) & (np.abs(x) < .33), '#FFCB4F')
    for cy in (2.55, 2.78): t.paint(np.abs(x) + np.abs(y - cy) < .07, '#FFCB4F')
    t.save('banner')
    court(); tearoom(); ballroom(); compass()
def tiles(t, s, cols, x, y, joint, seed=3, jw=.012):
    i, j = np.floor(x / s), np.floor(y / s); pal = np.array([hx(c) for c in cols]); n = len(cols); return i, j, pal[((i + j) % n).astype(int)], (np.minimum(x % s, s - x % s) < jw) | (np.minimum(y % s, s - y % s) < jw)
def court():
    'Fountain court floor, 14 m square, the pool in the middle.'
    t = Tex(14, 14, 130, '#F2DDB8'); x, y = t.x - 7, t.y - 7; r = np.hypot(x, y); a = np.arctan2(y, x); u, v = (x + y) / 2 ** .5, (x - y) / 2 ** .5
    i, j, c, g = tiles(t, .72, ['#F6E6C6', '#EDBE96'], u, v, ''); t.c = c.astype('f4'); t.shade(np.abs(i * 37 + j * 91), .10); t.joint(g, '#A98764'); du, dv = np.abs((u + .36) % .72 - .36), np.abs((v + .36) % .72 - .36); d = du + dv; t.joint(d < .150, '#A98764'); t.paint(d < .135, '#159AA2'); t.h[d < .135] = 1
    m = r < 5.0; t.paint(m, '#0F8792'); t.h[m] = 1; w = np.abs(r - 4.8 - .06 * np.sin(a * 40)) < .035; t.paint(w, '#FFD25E'); t.joint(np.abs(r - 5.0) < .02, '#6E5B45'); m = r < 4.6; t.paint(m, '#FBEBCB'); t.joint(np.abs(r - 4.6) < .015, '#8C7A66')
    n = 24; k = (a / T * n) % 1; q = (r - 3.0) / 1.55; tri = (np.abs(k - .5) * 2 < 1 - q) & m; t.paint(tri, '#F3845F'); t.paint((np.abs(k - .5) * 2 < .62 - q * .9) & m, '#FFD25E'); k2 = (a / T * n + .5) % 1; t.paint((np.abs(k2 - .5) * 2 < .8 * (q - .42)) & m, '#22A7AB'); ids = np.floor(a / T * n * 2) * m; t.shade(np.abs(ids), .06)
    for R in (3.35, 3.75, 4.15): t.joint((np.abs(r - R) < .008) & m, '#B08E68')
    t.joint((np.abs(np.sin(a * n / 2)) * r < .018) & m & (r > 3), '#B08E68'); m = r < 3.0; t.paint(m, '#159AA2'); t.joint(np.abs(r - 3.0) < .015, '#6E5B45'); t.save('court')
def tearoom():
    t = Tex(1.2, 1.2, 420, '#F7BAA6'); X, Y = t.x, t.y                                              # wallpaper: shells and marigolds between waving stems
    s2 = np.abs(((X / 1.2) % 1) - .5) < .25; t.paint(s2, '#F9C4B2')
    for x0, y0 in ((.3, .3), (.9, .9), (.3, 1.5), (.9, -.3)):
        x, y = X - x0, Y - y0; r = np.hypot(x, y); a = np.arctan2(y, x); t.paint((r < .15 * (1 - .12 * np.abs(np.sin(a * 6.5)))) & (r > .02), '#FFE0CE'); t.paint(r < .10 * (1 - .15 * np.abs(np.sin(a * 5.5))), '#F6C48C'); t.paint(r < .045, '#FFE0AE')
        for sg in (-1, 1): xx = x * sg - .02; e = ((xx - .16) ** 2 / .010 + (y + .16 - xx * .4) ** 2 / .0018) < 1; t.paint(e, '#A9C9B4'); e = ((xx - .13) ** 2 / .007 + (y + .25 - xx * .5) ** 2 / .0013) < 1; t.paint(e, '#BBD3BE')
        t.paint((np.abs(x - .02 * np.sin(y * 14)) < .008) & (y < -.12) & (y > -.46), '#A9C9B4')
    for x0, y0 in ((.9, .3), (.3, .9)):
        x, y = X - x0, Y - y0 + .10; r = np.hypot(x, y); a = np.arctan2(y, x); m = (r < .20 * (1 - .06 * np.abs(np.sin(a * 8)))) & (a > .3) & (a < P - .3); t.paint(m, '#FBD2BE'); t.paint(m & (np.abs(np.sin((a - P / 2) * 4.5)) < .2) & (r > .05), '#F7BAA6')
    t.save('wallp')
    t = Tex(2.4, 2.4, 260, '#C98C52'); s = .4; W = .1                                                 # herringbone parquet
    x, y = (t.x + t.y) / 2 ** .5, (t.y - t.x) / 2 ** .5; L = 2.4 / 2 ** .5 / 4; w = L / 4; x, y = x % (8 * w), y % (8 * w); i, j = np.floor(x / w), np.floor(y / w); q = (i - j) % 8; h = q < 4; idh = np.where(h, j * 11 + np.floor((i - j) / 8) * 5 + 3, i * 7 + np.floor((i - j - 4) / 8) * 13 + 400); rs = np.random.default_rng(4).random((997, 3)); k = (np.abs(idh).astype(int) * 17) % 997
    t.c = (hx('#B97B42') * (1 - rs[k, 0:1].reshape(*x.shape, 1)) + hx('#E0AC6E') * rs[k, 0:1].reshape(*x.shape, 1)).astype('f4'); fx, fy = x / w - i, y / w - j; along = np.where(h, x, y); across = np.where(h, y, x); t.c *= (1 + .06 * np.sin(across * 260 + 9 * rs[k, 1] + 1.2 * np.sin(along * 9 + rs[k, 2] * 9)))[..., None]
    e = .035; g = np.where(h, (np.minimum(fy, 1 - fy) < e) | ((q == 0) & (fx < e)) | ((q == 3) & (fx > 1 - e)), (np.minimum(fx, 1 - fx) < e) | ((q == 4) & (fy > 1 - e)) | ((q == 7) & (fy < e))); t.joint(g, '#7A4A28'); t.save('herring')
    t = Tex(6, 6, 240, '#17868F'); x, y = t.x - 3, t.y - 3; r = np.hypot(x, y); a = np.arctan2(y, x)     # round rug
    def ringof(n, r0, f): k = T / n; b = (a + k / 2) % k - k / 2; f(r * np.cos(b) - r0, r * np.sin(b))
    t.paint(r < 2.88, '#FFE3B8'); t.paint(r < 2.80, '#17868F'); ringof(36, 2.62, lambda u, v: (t.paint(np.hypot(u, v) < .17, '#FFE3B8'), t.paint(np.hypot(u, v) < .12, '#EE6A50'), t.paint(np.hypot(u, v) < .05, '#FFD25E'))); t.paint(r < 2.40, '#FFE3B8'); t.paint(r < 2.33, '#EE6A50')
    ringof(16, 1.98, lambda u, v: (t.paint(((u / .27) ** 2 + (v / .27) ** 2 < 1 + .18 * np.cos(np.arctan2(v, u) * 8)), '#FFE3B8'), t.paint(((u / .19) ** 2 + (v / .19) ** 2 < 1 + .2 * np.cos(np.arctan2(v, u) * 8)), '#F5A92E'), t.paint(np.hypot(u, v) < .07, '#EE6A50'))); k = T / 16
    ringof(16, 0, lambda u, v: None); b = (a) % k - k / 2; t.paint((((r * np.cos(b) - 1.98) / .20) ** 2 + (r * np.sin(b) / .06) ** 2 < 1), '#17868F'); t.paint(r < 1.60, '#FFE3B8'); t.paint(r < 1.53, '#FFF3DA'); sh = 1.42 * (1 - .07 * np.abs(np.sin(a * 12))); t.paint(r < sh, '#5CC0B4'); t.paint((r < sh) & (np.abs(np.sin(a * 12)) < .16) & (r > .5), '#FFF3DA'); t.paint(r < .62, '#FFF3DA'); t.paint(r < .52 * (1 - .15 * np.abs(np.sin(a * 6))), '#F5A92E'); t.paint(r < .22, '#EE6A50')
    n = np.random.default_rng(2).random(t.x.shape).astype('f4'); t.c *= (1 - .05 + .10 * nd.gaussian_filter(n, 1.2)[..., None] * 1.0); t.save('rugtea')
def ballroom():
    t = Tex(1.1, 1.1, 420, '#8C6CC0'); X, Y = t.x, t.y                                               # damask, violet on violet
    for x0, y0 in ((.275, .55), (.825, 0), (.825, 1.1)):
        x, y = X - x0, Y - y0; r = np.hypot(x, y); a = np.arctan2(y, x); og = np.abs(x) < .24 * np.cos(np.clip(y / .50, -1, 1) * P / 2) ** .7; t.paint(og, '#9C7CCF'); t.paint((np.abs(np.abs(x) - .24 * np.cos(np.clip(y / .50, -1, 1) * P / 2) ** .7) < .010) & (np.abs(y) < .5), '#D9B676')
        q = np.hypot(x, y + .06); b = np.arctan2(y + .06, x); m = (q < .17 * (1 - .07 * np.abs(np.sin(b * 8)))) & (b > .25) & (b < P - .25); t.paint(m, '#B79ADF'); t.paint(m & (np.abs(np.sin((b - P / 2) * 4.5)) < .2) & (q > .04), '#9C7CCF'); r2 = np.hypot(x, y - .24); t.paint(r2 < .055 * (1 + .2 * np.cos(np.arctan2(y - .24, x) * 8)), '#D9B676'); r3 = np.hypot(x, y + .20); t.paint(r3 < .045 * (1 + .2 * np.cos(np.arctan2(y + .20, x) * 8)), '#D9B676')
    t.save('damask')
    t = Tex(3.7, 3.7, 340, '#1A1230'); x, y = t.x - 1.85, t.y - 1.85; r = np.hypot(x, y); a = np.arctan2(y, x) % T; k = T / 12; i = np.floor(a / k); b = a % k - k / 2; C = [hx(c) for c in ('#FF6A4A', '#FFB52E', '#2FC4BE', '#B45CF0')]
    def pane(m, cols, sh=.25): c = np.array([hx(q) for q in cols], 'f4')[(i % len(cols)).astype(int)]; f = 1 + sh * np.sin(x * 23 + 3 * np.sin(y * 17)) * np.sin(y * 19 + i); t.c = np.where(m[..., None], np.clip(c * f[..., None], 0, 1), t.c).astype('f4')
    ed = np.abs(b) * r < (k / 2 * r - .022); pane((r > .44) & (r < .74) & ed, ('#FFD25E', '#FFF0B0')); lim = 1.08 + .42 * np.cos(np.clip(b / (k / 2), -1, 1) * P / 2) ** .8; pane((r > .765) & (r < lim - .02) & ed, ('#FF5A48', '#F08AE0', '#FF9A3C', '#FF6FA0')); pane((r > lim + .01) & (r < 1.485) & ed, ('#22B8B8', '#3A8CF0')); pane((r > 1.515) & (r < 1.84) & ed, ('#6A45D8', '#2F6FD8')); q = np.hypot(r * np.cos(b) - 1.67, r * np.sin(b)); pane(q < .15, ('#FFD25E', '#FF8A5A')); pane(q < .06, ('#FFFFFF', '#FFF0B0')); t.paint(r < .42, '#FFC23C'); t.paint((r < .40) & (np.abs(np.sin(a * 6)) > .12), '#FFE28A'); t.save('rose')
    t = Tex(12, 12, 150, '#F6E9E0'); cx, cy = 6.2, 6.6; x, y = t.x - cx, t.y - cy; r = np.hypot(x, y); a = np.arctan2(y, x); u, v = (x + y) / 2 ** .5, (x - y) / 2 ** .5   # dance floor
    i, j, c, g = tiles(t, .9, ['#FBF0E4', '#B79AD6'], u, v, ''); t.c = c.astype('f4'); t.shade(np.abs(i * 37 + j * 91), .07); du, dv = np.abs((u + .45) % .9 - .45), np.abs((v + .45) % .9 - .45); t.paint(du + dv < .15, '#F2B94A'); t.joint(g & (du + dv > .15), '#8D76A0')
    m = r < 3.05; t.paint(m, '#5B2E92'); t.h[m] = 1; t.paint(np.abs(r - 2.98) < .035, '#F2B94A'); t.paint(np.abs(r - 2.52) < .03, '#F2B94A'); n = 32; k = T / n; b = a % k - k / 2; q = np.hypot(r * np.cos(b) - 2.75, r * np.sin(b)); t.paint(q < .13, '#F2B94A'); t.paint(q < .09, '#FBF0E4'); t.paint(r < 2.49, '#FBF0E4')
    for n, R0, R1, off, c1, c2 in ((16, 1.0, 2.42, .5, '#2FB4B4', '#1A8A96'), (8, .7, 2.42, .5, '#F0705A', '#D9503E'), (8, .55, 2.42, 0, '#F2B94A', '#D9962E')):
        k = T / n; b = (a + off * k) % k - k / 2; w = (R1 - r * np.cos(b)) / (R1 - R0) * R0 * np.tan(k / 2); s = (np.abs(r * np.sin(b)) < w) & (r > .1); t.paint(s, '#FBF0E4'); s = (np.abs(r * np.sin(b)) < w - .025) & (r > .1); t.paint(s, c1); t.paint(s & (b > 0), c2)
    t.paint(r < .62, '#FBF0E4'); t.paint(r < .57, '#5B2E92'); t.paint(r < .36 + .12 * np.abs(np.cos(a * 4)) ** 1.5, '#F2B94A'); t.paint(r < .24, '#FBF0E4'); t.paint(r < .17, '#F0705A'); t.save('ball')
def compass():
    t = Tex(12, 12, 150, '#F2C79A'); x, y = t.x - 6, t.y - 6; s = .40                                  # hexagon tiles round a compass rose
    qx, qy = t.x / (s * 3 ** .5), t.y / (s * 3); A1 = (np.round(qx), np.round(qy)); A2 = (np.floor(qx) + .5, np.floor(qy) + .5); d = lambda A: np.hypot((qx - A[0]) * s * 3 ** .5, (qy - A[1]) * s * 3); w = d(A1) < d(A2); ax, ay = np.where(w, A1[0], A2[0]), np.where(w, A1[1], A2[1]); dx, dy = np.abs(qx - ax) * s * 3 ** .5, np.abs(qy - ay) * s * 3; e = s * 3 ** .5 / 2 - np.maximum(dx, dx / 2 + dy * 3 ** .5 / 2)
    ids = (ax * 2 + ay * 137 + 900).astype(int); pal = np.array([hx(c) for c in ('#E08A58', '#F2B384', '#D67748', '#F8CFA6', '#EAA070')]); t.c = pal[(ids * 7919 % 101) % 5].astype('f4'); t.shade(ids, .16); t.joint(e < .016, '#8A4E38')
    r = np.hypot(x, y); a = np.arctan2(y, x); m = r < 2.95; t.paint(m, '#12808A'); t.h[m] = 1; t.joint(np.abs(r - 2.95) < .015, '#6E4A3A'); t.paint(np.abs(r - 2.70 - .055 * np.sin(a * 36)) < .03, '#FFD25E'); t.paint(r < 2.46, '#FFD25E'); t.paint(r < 2.41, '#FFF0D6'); n = 72; k = T / n; b = a % k - k / 2; t.paint((np.abs(b) * r < .012) & (r > 2.16) & (r < 2.41), '#B5603E'); t.paint(np.abs(r - 2.14) < .012, '#B5603E')
    for n, R0, R1, off, c1, c2 in ((8, .62, 1.75, .5, '#8FD3CC', '#5CB4B0'), (4, .62, 2.05, .5, '#22A7AB', '#0C6E7C'), (4, .62, 2.38, 0, '#FA7A58', '#D8452E')):
        k = T / n; b = (a + off * k) % k - k / 2; ka = T / 8; w = (R1 - r * np.cos(b)) / (R1 - R0 * np.cos(ka / 1.0) * .7) * R0 * np.sin(ka) * .72; q = (np.abs(r * np.sin(b)) < w) & (np.cos(b) * r < R1); t.paint(q, '#FFF0D6'); q = (np.abs(r * np.sin(b)) < w - .02); t.paint(q, c1); t.paint(q & (b > 0), c2)
    t.paint(r < .42, '#FFF0D6'); t.paint(r < .38, '#12808A'); t.paint(r < .20 + .13 * np.abs(np.cos(a * 4)) ** 1.5, '#FFD25E'); t.paint(r < .13, '#FA7A58'); t.save('compass')
# ---------------------------------------------------------------- finishing
def grade(p, ru, mood):
    'A light hand: glow round the brightest places, a little more colour, a soft dark edge.'
    a = np.asarray(Image.open(p).convert('RGB'), 'f4') / 255; H, W, _ = a.shape; s = W / 900; L = a.max(2, keepdims=True); hi = a * np.clip((L - .84) / .16, 0, 1); gl = sum(nd.gaussian_filter(hi, (q * s, q * s, 0)) * w for q, w in ((4, .16), (18, .12), (55, .10))); a = 1 - (1 - a) * (1 - gl * (.55 if ru else mood.get('bloom', 1.0))); g = a.mean(2, keepdims=True); sat = 1.14 if ru else mood.get('sat', 1.14); a = np.clip(g + (a - g) * sat, 0, 1); a = a + (a * a * (3 - 2 * a) - a) * (.20 if ru else .42); y, x = np.mgrid[0:H, 0:W]; v = ((x / W - .5) ** 2 * 1.1 + (y / H - .5) ** 2) * 2; a *= (1 - .20 * np.clip(v, 0, 1)[..., None] ** 1.5); b = nd.gaussian_filter(a, (1.1 * s, 1.1 * s, 0)); return Image.fromarray((np.clip(a + (a - b) * .35, 0, 1) * 255 + .5).astype('u1'))
def clean(I, small=110):
    'Joins stray islets to the part around them, so each part is a few solid pieces.'
    I = I.copy()
    for _ in range(4):
        n = 0
        for k in range(8):
            lab, c = nd.label(I == k)
            if c < 2: continue
            sz = nd.sum(I == k, lab, range(1, c + 1)); big = max(sz)
            for i, s in enumerate(sz):
                if s < min(small, big):
                    m = lab == i + 1; e = nd.binary_dilation(m, iterations=1) & ~m; v = I[e]; v = v[v >= 0]
                    if len(v): I[m] = np.bincount(v).argmax(); n += 1
        if not n: break
    return I
def split(k):
    'Eight areas from both states: where they differ, the nearer thing owns the point. Then softened outlines.'
    a, b = np.load(f'{OUT}/id{k}_1.npz'), np.load(f'{OUT}/id{k}_0.npz'); I = np.where(b['d'] < a['d'] - .02, b['i'], a['i']).astype(int); I = np.where(I < 0, a['i'], I); I[I < 0] = 0
    disc = lambda q: (lambda g: g[0] ** 2 + g[1] ** 2 <= q * q)(np.mgrid[-q:q + 1, -q:q + 1])
    if k == 1: I = np.where(nd.binary_closing(I == 3, disc(20)) & (I == 4), 3, I)                    # falling water belongs to the fountain
    if k == 4: I = np.where(nd.binary_closing(I == 3, disc(8)) & (I == 0), 3, I)                     # and the sea between balusters to the balustrade
    J = I.copy()
    for q in range(1, 8): J = np.where(nd.binary_dilation(I == q, disc(2)) & (J == 0), q, J)          # chains, flags and strings of lamps keep some width
    I = J
    best = np.stack([nd.gaussian_filter((I == q).astype('f4'), 2.2) for q in range(8)]); I = clean(best.argmax(0)); best = np.stack([nd.gaussian_filter((I == q).astype('f4'), 1.5) for q in range(8)]); return clean(best.argmax(0))
def outlines(I, tol=1.1):
    'Polygons with shared, simplified borders, one closed line a part (holes and islands joined by hair lines).'
    import shapely, shapely.geometry as G, shapely.ops as O
    H, W = I.shape; J = np.pad(I, 1, constant_values=-1); seg = []
    for y in range(H + 1):
        d = J[y, 1:-1] != J[y + 1, 1:-1]; x = 0
        for x in np.nonzero(d)[0]: seg.append(((x, y), (x + 1, y)))
    for x in range(W + 1):
        for y in np.nonzero(J[1:-1, x] != J[1:-1, x + 1])[0]: seg.append(((x, y), (x, y + 1)))
    E = O.linemerge(seg); L = list(E.geoms) if hasattr(E, 'geoms') else [E]; box = {0, W}, {0, H}
    def simp(l):
        c = np.array(l.coords); 
        if len(c) > 8 and not (np.isin(c[:, 0], (0, W)).all() or np.isin(c[:, 1], (0, H)).all()):
            s = c.astype(float); 
            for _ in range(2): s[1:-1] = (s[:-2] + 2 * s[1:-1] + s[2:]) / 4
            for q, M in ((0, W), (1, H)): e = (c[:, q] == 0) | (c[:, q] == M); s[e, q] = c[e, q]
            return G.LineString(s).simplify(tol)
        return G.LineString(c).simplify(.01)
    F = list(O.polygonize(O.unary_union([simp(l) for l in L]))); out = [[] for _ in range(8)]
    for f in F: p = f.representative_point(); out[I[min(H - 1, int(p.y)), min(W - 1, int(p.x))]].append(f)
    res = []
    for fs in out:
        u = O.unary_union(fs); gs = sorted(u.geoms if hasattr(u, 'geoms') else [u], key=lambda g: -g.area); rings = [np.array(r.coords)[:-1] for g in gs for r in (g.exterior, *g.interiors)]; r = rings.pop(0)
        while rings:
            j = min(range(len(rings)), key=lambda j: ((r[:, None] - rings[j][None]) ** 2).sum(2).min()); q = rings.pop(j); d = ((r[:, None] - q[None]) ** 2).sum(2); a, b = np.unravel_index(d.argmin(), d.shape); r = np.concatenate([r[:a + 1], q[b:], q[:b + 1], r[a:]])
        res.append([[round(float(x / W), 4), round(float(y / H), 4)] for x, y in r])
    return res
ORDER = {0: (5, 6, 7, 4, 3, 1, 2, 0), 1: (7, 6, 3, 4, 5, 2, 1, 0), 2: (5, 4, 7, 3, 6, 2, 1, 0), 3: (6, 7, 3, 2, 5, 4, 1, 0), 4: (7, 6, 5, 2, 1, 4, 3, 0)}   # near things first, what lies behind them last: no ghosts of missing things
MOOD = {0: dict(), 1: dict(), 2: dict(), 3: dict(), 4: dict()}
def finish(k, names, title, q=86):
    from importlib import import_module
    os.makedirs(WEB, exist_ok=True); im = [grade(f'{OUT}/r{k}_{s}.png', s == 0, MOOD[k]) for s in (0, 1)]; I = split(k); polys = outlines(I); im = [i.resize((900, 1200), Image.LANCZOS) for i in im]
    for s, i in enumerate(im):
        z = q
        while True:
            i.save(f'{WEB}/room{k}_{s}.webp', quality=z, method=6)
            if os.path.getsize(f'{WEB}/room{k}_{s}.webp') < 350e3 or z < 60: break
            z -= 3
        print(k, s, os.path.getsize(f'{WEB}/room{k}_{s}.webp') // 1024, 'KB q', z)
    json.dump({'name': title, 'parts': [{'name': names[i], 'poly': polys[i]} for i in ORDER[k]]}, open(f'{WEB}/room{k}.json', 'w'), separators=(',', ':')); print('json', os.path.getsize(f'{WEB}/room{k}.json') // 1024, 'KB', [len(p) for p in polys]); steps(k)
def steps(k):
    'Nine pictures from ruined to restored, made only from the shipped files, and a check for gaps.'
    a, b = [Image.open(f'{WEB}/room{k}_{s}.webp').convert('RGB') for s in (0, 1)]; j = json.load(open(f'{WEB}/room{k}.json')); cur = a.copy(); fr = [cur.copy()]; cov = np.zeros((1200, 900), int)
    for p in j['parts']: m = Image.new('L', (900, 1200), 0); ImageDraw.Draw(m).polygon([(x * 900, y * 1200) for x, y in p['poly']], fill=255); cov += np.asarray(m) > 0; cur.paste(b, (0, 0), m); fr.append(cur.copy())
    print('gaps', int((cov == 0).sum()), 'doubled', int((cov > 1).sum())); s = Image.new('RGB', (450 * 5, 600 * 2))
    for i, f in enumerate(fr + [b]): s.paste(f.resize((450, 600), Image.LANCZOS), (i % 5 * 450, i // 5 * 600))
    s.save(f'{OUT}/steps{k}.jpg', quality=90)
def sheet():
    s = Image.new('RGB', (450 * 5, 1200))
    for k in range(5):
        for t in (0, 1): s.paste(Image.open(f'{WEB}/room{k}_{t}.webp').convert('RGB').resize((450, 600), Image.LANCZOS), (k * 450, t * 600))
    s.save(f'{OUT}/sheet.jpg', quality=91)
if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'tex': os.makedirs(TEX, exist_ok=True); [globals()[n]() for n in (sys.argv[2:] or ('tex',))]
    elif c == 'sheet': sheet()
    elif c == 'grade': grade(sys.argv[2], sys.argv[4] == '0', MOOD[int(sys.argv[5])]).save(sys.argv[3])
    else:
        N = json.load(open(f'{OUT}/names.json'))
        for k in sys.argv[2:]: finish(int(k), N[k]['parts'], N[k]['name'])
