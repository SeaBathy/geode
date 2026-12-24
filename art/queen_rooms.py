# The five rooms of the Sunwater Palace for Queen Match, each ruined and restored from the same camera.
# blender-headless --python art/queen_rooms.py -- <room 0-4> <0 ruined | 1 restored | id> <scale %> <samples>   -> art/out/queen/rooms
# Before: python art/queen_rooms_post.py tex. After: python art/queen_rooms_post.py finish <rooms>. Helpers are in queen_rooms_kit.py.
import json, os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from queen_rooms_kit import *
import queen_rooms_kit as K, kit
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/out/queen/rooms'; S.tex = f'{OUT}/tex'
CREAM, CREAM2, MORTAR, TEAL, TEAL2, CORAL, CORAL2, GOLD = '#EBCF9E', '#FBE6BE', '#9A7A56', '#0E8C97', '#19B5B4', '#EE4F3A', '#FF7A58', '#F2B135'
NAMES = {0: ('Palace gate', ['Palace and bay', 'West tower', 'East tower', 'Gatehouse', 'Great doors', 'Causeway', 'Marigold garden', 'Jetty and boat']),
         1: ('Fountain court', ['Sky and roofs', 'Back arcade', 'West arcade', 'Shell fountain', 'Lily pool', 'Mosaic floor', 'Orange trees', 'Garden seat']),
         2: ('Tea room', ['Walls and ceiling', 'Sea window', 'Curtains', 'China cabinet', 'Tea table', 'Velvet chairs', 'Floor and rug', 'Palm corner']),
         3: ('Ballroom', ['Palace walls', 'Rose window', 'Grand stairs', 'Chandelier', 'Drapes', 'Dance floor', 'Piano', 'Thrones']),
         4: ('Lighthouse terrace', ['Sea and sky', 'Lighthouse', 'Pergola', 'Balustrade', 'Compass floor', 'Sofa and cushions', 'Telescope', 'Fire bowl and lanterns'])}
def ru(): return S.ru
def stone(a=CREAM, b=CREAM2, **k): return M(a, b, k.pop('rough', .7), **k)
def blocks(L=.62, H=.34, a=CREAM, b=CREAM2, plane='xz', cyl=None, mortar=MORTAR): return M(a, b, .72, blk=(L, H, mortar), plane=plane, cyl=cyl, bump=.16)
def trim(): return M('#FFF3DA', '#F6E2BE', .45, coat=.25, bump=.05, ao=.75)
def grass(): return leafm('#4F9A35', '#9AC84A') if not ru() else M('#6F8A3C', '#A3A747', .6, var=.6, hue=.05, bump=0, age='none', clear=.3)
def weed(): return M('#5E8C3A', '#A6B653', .55, var=.6, hue=.06, bump=0, age='none', clear=.3)
def ivym(): return M('#2F6B38', '#6E9A40', .45, var=.6, hue=.05, bump=0, age='none', clear=.25, coat=.1)
def kelpm(): return M('#2D6A4F', '#5C8A3E', .25, var=.4, hue=.04, coat=.6, bump=.1, age='none', clear=.3)
MARI = ('#FF9A1A', '#FFC93A')
def mari(): return petal(*MARI)
def finial(x, y, z, s=1.0): return lathe([(.16 * s, 0), (.18 * s, .05 * s), (.07 * s, .12 * s)] + spl([(.07 * s, .12 * s), (.17 * s, .28 * s), (.15 * s, .40 * s), (.05 * s, .50 * s), (.045 * s, .58 * s), (.085 * s, .66 * s), (.05 * s, .75 * s), (.02 * s, .95 * s), (.001, 1.15 * s)], 5), gold(), x, y, z, 24)
def onion(r, h): return spl([(r, 0), (r * 1.10, h * .10), (r * 1.13, h * .22), (r * 1.0, h * .40), (r * .72, h * .58), (r * .40, h * .74), (r * .17, h * .88), (r * .06, h)], 10)
def tilea():
    'A scalloped roof tile: top edge at y = 0, round foot at y = -1, domed across.'
    V = []; F = []; n = 6; O = [(-.5, .1), (-.5, -.55), (-.42, -.78), (-.22, -.95), (0, -1.0), (.22, -.95), (.42, -.78), (.5, -.55), (.5, .1)]
    for z in (.0, -.12): V += [(x, y, z + .16 * (1 - (2 * x) ** 2) + (.1 if y < -.3 else 0)) for x, y in O]
    k = len(O); F.append(tuple(range(k))[::-1]); F += [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; return arr(V, F)
def tiled(prof, n, m, x, y, z, rows, drop=0.0, keep=None):
    'Covers a turned shape with rows of scalloped tiles.'
    p = [np.array(q) for q in prof]; L = [0]
    for a, b in zip(p, p[1:]): L.append(L[-1] + float(np.hypot(*(b - a))))
    def at(s): i = min(max(np.searchsorted(L, s) - 1, 0), len(p) - 2); t = (s - L[i]) / (L[i + 1] - L[i]); d = (p[i + 1] - p[i]); return p[i] + d * t, d / np.hypot(*d)
    Ms = []; st = L[-1] / rows
    for j in range(rows):
        (r, h), (dr, dh) = at(min(L[-1] * .999, (j + 1.0) * st)); r0 = at((j + .5) * st)[0][0]
        for i in range(n):
            a = T * (i + .5 * (j % 2)) / n
            if S.R.random() < drop * (1.6 - j / rows) or (keep and not keep(a, j / rows)): continue
            c, s = math.cos(a), math.sin(a); u = Vector((c * dh, s * dh, -dr)); t = Vector((c * dr, s * dr, dh)); jit = S.R.uniform(-.12, .12) if S.ru else 0; Ms.append(frame((x + c * r, y + s * r, z + h), u + t * jit, t + Vector((-s, c, 0)) * jit, (T * r0 / n * 1.02, st * 1.45, st * .5)))
    return many(tilea(), Ms, m, 30)
def window(w, h, lit=True, shutters=True, box_=True, frame_m=None, glass='#2E86A8'):
    'An arched window facing -y, foot of the opening at the origin.'
    fm = frame_m or trim(); zs = h - w / 2; o = door(w, 0, zs); slab(door(w + .3, -.12, zs, n=32), fm, .22, [o], .035, (0, 0, 0)); sweep(up3(arch(w + .34, zs, n=32), -.12), sc_(TORUS, .5), fm, (0, -1, 0)); box(0, -.12, -.14, w + .55, .36, .13, fm, .04)
    g = NT('win'); x, y, z = g.xyz(g.pos()); 
    slab(o, M('#1878A0', '#7FDCE8', .06, sc=2.4, glow=.12, coat=1, bump=0, age='none', ao=0) if not ru() else M('#141C22', '#26343A', .3, age='none', ao=0), .03, (), .004, (0, .05, 0)); wm = M(TEAL, TEAL2, .4, coat=.4); wf = M('#FFF6E4', None, .4, coat=.4, bump=0)
    if not ru(): [box(*q, .02, wm, 0) if False else None for q in ()]; box(0, .0, h * .48, .06, .06, h * .97, wf, .012); [box(0, .0, h * t, w, .05, .05, wf, .01) for t in (.3, .6)]
    else: box(-.02, .0, h * .4, .05, .06, h * .7, wm, .012, (0, .08, 0)); box(-w * .2, 0, h * .33, w * .6, .05, .045, wm, .01, (0, .3, 0))
    if shutters:
        for s in (-1, 1):
            if ru() and s == 1: continue
            with made() as q:
                box(s * w * .27, 0, zs * .5, w * .52, .07, zs, wm, .015); [box(s * w * .27, -.045, zs * (.12 + .088 * i), w * .40, .03, .05, M('#0B7480', TEAL, .4, coat=.4), .01, (.5, 0, 0)) for i in range(10)]
            group(q.o, (s * (w / 2 + .1), -.16, 0), (0, 0, s * -.35) if not ru() else (0, .16, -.7))
    if box_ and not ru():
        box(0, -.34, -.18, w + .3, .3, .22, M('#C8553A', '#E27A4F', .6), .05); bush((-w * .22, -.36, -.02), .2, leafm(), 90, .13, (1.3, .8, .8)); bush((w * .22, -.36, -.02), .2, leafm(), 90, .13, (1.3, .8, .8)); blooms([(S.R.uniform(-w * .55, w * .55), -.40 + S.R.uniform(-.14, .06), .06 + S.R.uniform(-.06, .12)) for _ in range(12)], mari(), .15, up=(0, -.8, 1))
def shell(w, h, m, rim=None, ribs=7):
    'A standing scallop shell, foot at the origin, facing -y.'
    def f(u, v): a = P * (-.10 + 1.20 * u); q = v * (1 + .06 * abs(math.sin(u * ribs * P)) ** .6); return (w / 2 * q * math.cos(a), -.10 * w * math.sin(P * min(1, v * .85 + .12)) - .045 * w * abs(math.sin(u * ribs * P)) ** .7 * v, h * .16 + h * .80 * q * math.sin(a))
    grid(f, ribs * 8, 8, m); grid(lambda u, v: (lambda q: (q[0], .10 * w - q[1] * .5, q[2]))(f(u, v)), ribs * 8, 4, m); grid(lambda u, v: (lambda q: (q[0], q[1] + (.10 * w - q[1] * 1.5) * v, q[2]))(f(u, 1)), ribs * 8, 2, m); box(0, .02, h * .09, w * .62, w * .30, h * .18, m, .03)
    if rim: tube([(lambda q: (q[0], q[1] - .005, q[2]))(f(i / (ribs * 8), 1)) for i in range(ribs * 8 + 1)], .022 * (w / .6), rim, 1, 8); ball(0, -.12 * w, h * .19, .09 * w, rim, seg=14)
def banner(x, y, z, w, h, seed=0):
    'A hanging banner with the palace crest; torn when ruined.'
    m = M('#ffffff', None, .7, sheen=.4, bump=.05, bs=90, age='cloth', img=('banner', 'xz', w, h, x - w / 2, z - h)); f = lambda u, v: (x + (u - .5) * w * (1 - .03 * math.sin(v * 4)), y - .03 * math.sin(v * 7 + seed + u * 2) - .025 * math.sin(u * T * 1.5 + v * 2), z - v * h + (.22 * w * (1 - 2 * abs(u - .5)) * 1.6 if v > .985 else 0)); o = grid(f, 16, 40, m); o.modifiers.new('s', 'SOLIDIFY').thickness = .012; rod((x - w * .62, y, z + .01), (x + w * .62, y, z + .01), .03, gold(), seg=12); [ball(x + s * w * .65, y, z + .01, .055, gold(), seg=14) for s in (-1, 1)]
    if not ru(): [rod((x + (i - 4) * w / 9, y - .02, z - h + .22 * w * (1 - abs(i - 4) / 4.5) * 1.6), (x + (i - 4) * w / 9, y - .02, z - h + .22 * w * (1 - abs(i - 4) / 4.5) * 1.6 - .10), .012, gold(), .018, 6) for i in range(9)]
def on_tower(objs, cx, cy, r, a, z): group(objs, (cx + r * math.cos(a), cy + r * math.sin(a), z), (0, 0, a + P / 2))
def lantern(x, y, z, s=1.0, lit=True):
    'Hangs down from the point.'
    g = gold(.28); lit = lit and not ru(); lathe([(q * s, h * s) for q, h in [(.02, 0), (.03, -.06), (.05, -.08), (.16, -.16), (.18, -.19), (.17, -.21), (.13, -.22)]], g, x, y, z, 6, deg=20); lathe([(q * s, h * s) for q, h in [(.12, -.52), (.15, -.54), (.15, -.57), (.05, -.62), (.03, -.68), (.001, -.70)]], g, x, y, z, 6, deg=20, cap=False)
    [rod((x + .135 * s * math.cos(k * P / 3), y + .135 * s * math.sin(k * P / 3), z - .53 * s), (x + .15 * s * math.cos(k * P / 3), y + .15 * s * math.sin(k * P / 3), z - .2 * s), .012 * s, g, seg=6) for k in range(6)]
    if lit: ball(x, y, z - .38 * s, .10 * s, glowm('#FFD68A', 5), (1, 1, 1.25), 16); lamp(x, y, z - .38 * s, 14 * s, '#FFC877', .12)
    if not ru(): lathe([(.125 * s, -.52 * s), (.142 * s, -.21 * s)], glassm(), x, y, z, 6, cap=False, deg=20)
def lamppost(x, y, z, h=2.1, broken=False):
    m = M('#0B5F6C', '#128592', .35, .3, coat=.6, age='metal')
    with made() as g:
        lathe([(.2, 0), (.2, .08), (.15, .12)] + spl([(.15, .12), (.12, .3), (.06, .42), (.05, .6)], 5) + [(.045, h * .9)], m, 0, 0, 0, 20); ring_ = lathe(spl([(.05, h * .5), (.08, h * .52), (.05, h * .54)], 4), gold(), 0, 0, 0, 20)
        if not broken: tube([(0, 0, h * .85), (0, 0, h), (.12, 0, h + .16), (.32, 0, h + .16), (.4, 0, h)], .035, m, 8, 10); tube([(.02, 0, h * .8), (.16, 0, h * .86), (.2, 0, h), (.12, 0, h * 1.02)], .02, gold(), 8, 8); lantern(.4, 0, h + .02, 1.15)
    group(g.o, (x, y, z), (0, 0, 0) if not broken else (.1, .22, 0))
def urn(x, y, z, s=1.0, m=None, broken=False, sq=True):
    'A stone urn on a square pedestal; returns the height of its rim.'
    m = m or trim()
    if sq: box(x, y, z + .06 * s, .72 * s, .72 * s, .12 * s, m, .03); box(x, y, z + .36 * s, .54 * s, .54 * s, .5 * s, m, .03); box(x, y, z + .64 * s, .68 * s, .68 * s, .1 * s, m, .03); z += .69 * s
    p = [(q * s, h * s) for q, h in [(.2, 0), (.2, .05), (.1, .09), (.08, .16)] + spl([(.08, .16), (.13, .2), (.33, .34), (.40, .52), (.36, .68), (.34, .74)], 6) + [(.42, .80), (.43, .85), (.37, .86), (.33, .80), (.30, .6)]]
    if broken: p = p[:26]
    lathe(p, m, x, y, z, 36, flute=None); 
    if not broken: [ball(x + .39 * s * math.cos(a), y + .39 * s * math.sin(a), z + .56 * s, .035 * s, gold(), seg=10) for a in [T * i / 14 for i in range(14)]]
    return z + .8 * s
def gull(x, y, z, s=1.0, a=0.0):
    w = M('#FFFFFF', '#EEF2F4', .6, bump=0, age='none', sub=.1); gr = M('#9FB4C4', '#7F97AA', .6, bump=0, age='none'); o_ = M('#F59A22', None, .4, bump=0, age='none')
    with made() as g:
        ball(0, 0, .2, .13, w, (1.65, .95, .95), rot=(0, -.25, 0)); ball(.2, 0, .36, .085, w, (1.05, .95, 1)); tube([(.12, 0, .25), (.17, 0, .31), (.2, 0, .36)], .08, w, 4, 12); [ball(-.05, s_ * .1, .23, .13, gr, (1.75, .35, .7), rot=(0, -.2, 0)) for s_ in (-1, 1)]; lathe([(.03, 0), (.022, .06), (.001, .12)], o_, .27, 0, .35, 12, rot=(0, 1.75, 0)); [ball(.25, s_ * .062, .385, .014, M('#111111', None, .1, bump=0, age='none'), seg=10) for s_ in (-1, 1)]; [rod((.0, s_ * .05, .1), (.02, s_ * .05, 0), .01, o_, seg=6) for s_ in (-1, 1)]; [box(.045, s_ * .05, .005, .08, .05, .01, o_, .004) for s_ in (-1, 1)]
    group(g.o, (x, y, z), (0, 0, a), s)
def crab(x, y, z, s=1.0, a=0.0):
    m = M('#E2482E', '#FF7A4A', .35, coat=.6, bump=.15, age='none'); e = M('#111111', None, .1, bump=0, age='none')
    with made() as g:
        ball(0, 0, .14, .16, m, (1.35, 1, .62)); [(rod((q * .06, -.12, .2), (q * .07, -.15, .29), .012, m, seg=8), ball(q * .07, -.15, .3, .028, e, seg=12)) for q in (-1, 1)]
        for q in (-1, 1):
            [tube([(q * .16, .08 - i * .07, .12), (q * .30, .11 - i * .09, .2), (q * .38, .12 - i * .1, .0)], .02, m, 5, 8, taper=lambda t: 1.1 - .7 * t) for i in range(3)]; tube([(q * .16, -.1, .13), (q * .28, -.2, .18), (q * .24, -.3, .22)], .028, m, 5, 8); ball(q * .20, -.34, .24, .085, m, (.75, 1.1, .6), rot=(0, 0, q * .4)); lathe([(.035, 0), (.03, .06), (.004, .13)], m, q * .15, -.42, .25, 10, rot=(1.5, 0, q * -.3))
    group(g.o, (x, y, z), (0, 0, a), s)
def planks(x0, x1, y0, y1, z, m, n, along='x', gap=.02, miss=(), th=.09):
    for i in range(n):
        if i in miss: continue
        w = ((y1 - y0) if along == 'x' else (x1 - x0)) / n; j = S.R.uniform(-.06, .06); tl = S.R.uniform(-.03, .03) if ru() else 0
        if along == 'x': box((x0 + x1) / 2 + j, y0 + w * (i + .5), z, x1 - x0, w - gap, th, m, .018, (tl, tl, tl))
        else: box(x0 + w * (i + .5), (y0 + y1) / 2 + j, z, w - gap, y1 - y0, th, m, .018, (tl, tl, tl))
def starfish(x, y, z, r, m, nrm=(0, 0, 1)):
    V = [(0, 0, .22)]; n = 30
    for k, (q, h) in enumerate(((.55, .17), (1., 0))): V += [(q * (.36 + .64 * abs(math.cos(2.5 * T * i / n)) ** 1.7) * math.cos(T * i / n), q * (.36 + .64 * abs(math.cos(2.5 * T * i / n)) ** 1.7) * math.sin(T * i / n), h) for i in range(n)]
    F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]; o = mesh(V, F, m, 180); o.matrix_basis = frame((x, y, z), nrm, (.3, .2, 1), r)
# ================================================================ room 0: the palace gate
def tower(cx, cy, r, top, dome_h, side):
    st = blocks(cyl=(cx, cy, r)); tr = trim(); R = S.R; broken = ru() and side == 1; nb = 13; rb = .8 * nb / T; wallm = st
    pr = [(r * 1.24, -1.6), (r * 1.22, -.3)] + spl([(r * 1.2, -.3), (r * 1.10, .35), (r * 1.02, 1.1), (r, 1.9)], 6) + [(r, top)]
    if broken:                                                                                       # the top courses have fallen
        lathe(pr[:-1] + [(r, top - 2.6)], st, cx, cy, 0, 64); lathe([(r - .3, top - 2.65), (r - .3, 1)], M('#5B4A3E', '#7A6450', .9), cx, cy, 0, 48, cap=False); n = 17; hb = .36
        for j in range(11):
            for i in range(n):
                a = T * (i + .5 * (j % 2)) / n; edge = top - 2.6 + 3.6 * max(0, .5 + .5 * math.cos(a - 1.1)) ** 1.5 + noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, 3))) * .8
                if top - 2.6 + j * hb < edge: box(cx + (r - .15) * math.cos(a), cy + (r - .15) * math.sin(a), top - 2.6 + (j + .5) * hb, .34, T * r / n - .015, hb - .015, M(CREAM, '#E0C79C', .8, var=.3), .035, (R.uniform(-.02, .02), R.uniform(-.02, .02), a))
        for a, t in ((2.2, .5), (.6, -.35), (4.2, .3)): rod((cx + math.cos(a) * r * .7, cy + math.sin(a) * r * .7, top - 2.4), (cx + math.cos(a) * r * .3, cy + math.sin(a) * r * .3 + t, top + .9), .09, M('#6A4A30', '#8A6644', .8, kind='woodv', age='wood'), .07)
    else: lathe(pr, st, cx, cy, 0, 72)
    zb = top - 2.75 if not broken else top - 3.3
    lathe([(rb, zb), (rb, zb + .8)], M('#ffffff', None, .22, coat=.8, bump=.02, age='tile', cyl=(cx, cy, rb), img=('suntile', 'cyl', .8, .8, 0, zb)), cx, cy, 0, 78, cap=False)
    for h in (zb - .1, zb + .8): sweep(ringp(cx, cy, h, r, 72), [(u * .9, v * .55) for u, v in TORUS], tr, closed=True)
    sweep(ringp(cx, cy, 1.55, r * 1.0, 72), [(u, v * .8) for u, v in TORUS], tr, closed=True)
    if not broken:
        for i in range(20): a = T * (i + .5) / 20; box(cx + (r + .14) * math.cos(a), cy + (r + .14) * math.sin(a), top - .22, .36, .16, .34, tr, .05, (0, .0, a)); 
        sweep(ringp(cx, cy, top - .05, r, 72), [(0, 0), (.36, 0), (.42, .05), (.42, .17), (.36, .22), (0, .22)], tr, closed=True); n = 13
        for i in range(n):
            a = T * (i + .5) / n
            if ru() and i in (8, 9): continue
            with made() as q: shell(.66, .74, M('#FFE9CC', '#FFF6E4', .4, coat=.35, bump=.04, ao=.8), gold())
            on_tower(q.o, cx, cy, r + .27, a, top + .15)
        d = r * .80; lathe([(d, top), (d, top + 1.0)], M('#FBE7C4', '#FFF3DC', .6), cx, cy, 0, 48); sweep(ringp(cx, cy, top + .85, d, 60), sc_(CORN, .55), tr, closed=True)
        for i in range(8):
            a = -P / 2 - .3 + T * i / 8
            with made() as q: slab(door(.42, 0, .42, n=20), M('#FFD98A', '#FFC05A', .3, glow=.8 if not ru() else 0, age='none', ao=0) if not ru() else M('#1A1E20', None, .8, age='none', ao=0), .05, (), .01, (0, .02, 0)); sweep(up3(door(.46, 0, .42, n=20), -.02), sc_(TORUS, .35), gold(), (0, -1, 0))
            on_tower(q.o, cx, cy, d + .01, a, top + .24)
        prf = onion(d * 1.12, dome_h); zz = top + 1.06; lathe([(q * .96, h) for q, h in prf], M('#7A2A20', '#5A2018', .8, ao=0) if not ru() else M('#3B2A24', '#4A372C', .9), cx, cy, zz, 48)
        cm = M(CORAL, CORAL2, .28, coat=.7, var=.34, hue=.03, bump=.04, age='tile'); tiled(prf, 22, cm, cx, cy, zz, 15, .24 if ru() else 0, (lambda a, t: not (-2.3 < a - (T if a > P else 0) < -1.45 and .18 < t < .55)) if ru() else None); sweep(ringp(cx, cy, zz - .02, d * 1.1, 60), sc_(TORUS, .8, .6), gold(), closed=True)
        if not ru():
            [tube([(cx + (q * 1.05 + .03) * math.cos(a), cy + (q * 1.05 + .03) * math.sin(a), zz + h) for q, h in prf[::6]], .035, gold(), 4, 8) for a in [T * (i + .25) / 8 for i in range(8)]]
        finial(cx, cy, zz + dome_h - .12, 1.0)
        if True:                                                                                     # pennant in the breeze
            zf = zz + dome_h + .9; rod((cx, cy, zf - .1), (cx, cy, zf + 1.15), .025, gold(), .015); f = grid(lambda u, v: (cx + u * 1.45, cy - .16 * math.sin(u * 5.2) * u - .05 * v, zf + 1.1 - v * .52 * (1 - u * .82) - .26 * u + .05 * math.sin(u * 6)), 24, 6, M(TEAL2, '#2FD0C8', .7, sheen=.4, clear=.35, age='cloth', bump=0)); f.modifiers.new('s', 'SOLIDIFY').thickness = .012
def urn_of_flowers(x, y, z, s=1.0, col=None):
    if ru(): urn(x, y, z, s, broken=True); tuft(x, y, z + s * 1.05, weed(), 26, .6 * s); return
    t = urn(x, y, z, s); bush((x, y, t + .18 * s), .36 * s, leafm(), 260, .2 * s); blooms([(x + S.R.gauss(0, .24) * s, y + S.R.gauss(0, .24) * s - .05, t + (.42 + S.R.uniform(-.12, .16)) * s) for _ in range(22)], col or mari(), .24 * s)
def gate():
    R = S.R; r_ = ru(); cam = (-3.3, -20.5, 8.4); camera(cam, (.05, 0, 4.55), 40)
    if not r_: skyw([(-1, '#2E8FA0'), (0, '#D6F2F2'), (.06, '#BDE9F5'), (.3, '#4DB6EE'), (1, '#1F7FDC')], .75, 1.0); sun('#FFDDA4', 4.3, (-.66, -.55, .56), 1.6)
    else: skyw([(-1, '#3F5F62'), (0, '#D9DCCB'), (.07, '#A9BFC0'), (.3, '#6E93A6'), (1, '#4A7390')], 1.15, .72); sun('#F6E2C0', 3.4, (-.66, -.55, .56), 4)
    area(14, -14, 6, 9, 420 if not r_ else 260, '#7FE3E6', (0, 0, 3)); area(0, -22, 4, 8, 260 if not r_ else 200, '#FFE9D0', (0, 0, 4))
    part(0)                                                                                          # sky, sea, the palace beyond
    if not r_: sea(-16, 260, -.9, '#2FD3C6', '#0F74B8'); cm = cloudm('#FFFFFF', '#A9D3EE', 1.0)
    else: sea(-16, 260, -.9, '#4E9A90', '#3F6F86', sparkle=.12); cm = cloudm('#D8DDD6', '#7C93A0', .85)
    for x, y, z, w, s in ((-30, 120, 13, 34, 1), (26, 130, 17, 44, 2), (4, 150, 27, 40, 3), (-44, 140, 27, 30, 5), (46, 120, 30, 26, 8)): cloud(x, y, z, w, cm, s)
    if r_: [cloud(x, 110, z, w, cloudm('#A7B4B4', '#5E7684', .8), s) for x, z, w, s in ((-14, 21, 40, 21), (30, 25, 46, 22))]
    pm = M('#EADFD6', '#F8EDE2', .8, age='stone') if not r_ else M('#9FA79C', '#B9BBA8', .9, age='none'); dm = M('#7CCFD0', '#A4E2DC', .4, coat=.3, bump=0) if not r_ else M('#6A8886', '#7F9A92', .8, age='none', bump=0)
    for x, y, r, h, dh in ((0.6, 34, 4.6, 9.6, 6.0), (-5.6, 32, 2.0, 10.6, 3.4), (7.2, 33, 2.1, 9.4, 3.6), (-9.6, 36, 1.6, 8.2, 2.8), (11.6, 37, 1.7, 8.6, 3.0)):
        lathe([(r, -1), (r, h)], pm, x, y, 0, 40); sweep(ringp(x, y, h - .3, r, 48), sc_(CORN, r * .35 if r < 3 else 1.3), pm, closed=True); p_ = onion(r * .96, dh); lathe(p_, dm, x, y, h + .2, 40, flute=(12, .05, .0, dh * .9)); finial(x, y, h + dh, 1.5)
        n = 10 if r > 3 else 6
        for i in range(n): a = P + P * (i + .5) / n; with_ = slab(door(r * .3, 0, r * .55, n=14), M('#5AA5B8', '#8FD3D8', .3, age='none', ao=0) if not r_ else M('#4A5E64', None, .7, age='none', ao=0), .2, (), .02, (0, 0, 0)); on_tower([with_], x, y, r, a, h - r * .95 - .5)
    lathe([(20, -3), (19, 1), (15, 4), (7, 5.6), (.01, 6)], leafm('#4E9A52', '#86C05A', 0) if not r_ else M('#6C8460', '#7E9168', .9, age='none'), 0, 44, 0, 40, wob=.35)
    if not r_:
        for x, y, s in ((-24, 60, 1.6), (29, 70, 1.9), (22, 34, 1.0)):                                # sails on the bay
            box(x, y, -.6, 3.2 * s, 1 * s, .8 * s, M('#B5482E', '#D8653C', .5), .3); grid(lambda u, v, x=x, y=y, s=s: (x + .15 * s + 1.7 * s * u * (1 - v), y - .5 * s * math.sin(P * u) * (1 - v), .2 + 4.3 * s * v), 10, 10, M('#FFFFFF', '#FFF1DC', .8, clear=.4, bump=0)); grid(lambda u, v, x=x, y=y, s=s: (x - .1 * s - 1.2 * s * u * (1 - v), y - .4 * s * math.sin(P * u) * (1 - v), .4 + 3.6 * s * v), 10, 10, M(CORAL, CORAL2, .8, clear=.4, bump=0))
    part(1); tower(-4.75, .4, 1.55, 6.9, 2.7, -1)
    for a, z in ((-P / 2 - .22, 2.3),):
        with made() as g: window(.8, 1.55, not r_)
        on_tower(g.o, -4.75, .4, 1.58, a, z)
    if r_: vine([(-6.1, -.9, -.6), (-5.9, -1.15, 1.5), (-5.6, -1.2, 3.0), (-5.75, -1.1, 4.4), (-5.3, -1.25, 5.8)], ivym(), dens=26, size=.3, spread=.22); vine([(-5.8, -1.2, 1.6), (-5.0, -1.35, 2.0), (-4.4, -1.4, 1.4)], ivym(), dens=24, size=.28, spread=.2)
    else: vine([(-6.0, -.9, -.4), (-5.95, -1.0, .8), (-5.6, -1.25, 1.7)], leafm(), dens=26, size=.24, spread=.16, fl=petal('#F0508A', '#FF86AE'), fbase=TRI, fsize=.2)
    part(2); tower(4.8, .4, 1.6, 7.5, 2.8, 1)
    with made() as g: window(.8, 1.55, not r_)
    on_tower(g.o, 4.8, .4, 1.63, -P / 2 - .30, 2.45)
    if r_: vine([(5.9, -.8, -.6), (6.0, -.8, 1.6), (5.4, -1.2, 3.0), (5.6, -1.1, 4.6), (5.2, -1.2, 5.6)], ivym(), dens=26, size=.3, spread=.22); [kelp(4.0 + i * .35, -1.05 - .12 * i, 5.0 - .2 * (i % 2), 1.0 + .5 * (i % 3), kelpm()) for i in range(4)]
    # gatehouse
    part(3); W = 3.15; zt = 6.15; st = blocks(); tr = trim(); op = door(2.7, .9, 3.45); y0 = -.75
    top = [(-W, zt)] if not r_ else [(-W, zt)]; slab([(-W, .3), (W, .3), (W, zt), (-W, zt)], st, 1.5, [op], .05)
    sweep(up3(arch(4.06, 3.45), y0), sc_(TORUS, .9), tr, (0, -1, 0)); fo = arch(2.72, 3.45, 'foil', lobes=9)
    for i in range(15):                                                                              # striped arch stones
        if r_ and i in (4, 11): continue
        a0, a1 = P - P * i / 15 - .008, P - P * (i + 1) / 15 + .008; slab([(1.46 * math.cos(a0), 3.45 + 1.46 * math.sin(a0))] + [(2.02 * math.cos(a), 3.45 + 2.02 * math.sin(a)) for a in (a0, (a0 + a1) / 2, a1)] + [(1.46 * math.cos(a1), 3.45 + 1.46 * math.sin(a1)), (1.46 * math.cos((a0 + a1) / 2), 3.45 + 1.46 * math.sin((a0 + a1) / 2))], M('#E8654A', '#F58A66', .45, coat=.4) if i % 2 == 0 else tr, .16, (), .03, (0, y0 - .05, 0))
    slab([(-1.42, 3.45)] + arch(2.84, 3.45) + [(1.42, 3.45)] + fo[::-1], tr, .26, (), .03, (0, y0 + .02, 0)); tube(up3(fo, y0 - .11), .04, gold(), 1, 8)
    for s in (-1, 1):                                                                                # jamb columns with shell caps
        x = s * 1.72; box(x, y0 - .18, 1.02, .52, .5, .24, tr, .04); lathe([(.23, 0), (.23, .06)] + spl([(.21, .06), (.235, .11), (.2, .16), (.165, .2)], 4) + [(.165, .24), (.15, 2.0)] + spl([(.17, 2.0), (.19, 2.04), (.17, 2.08)], 3) + spl([(.16, 2.08), (.18, 2.2), (.27, 2.36)], 5) + [(.28, 2.4)], M('#F7B9A0', '#FFD9C4', .3, coat=.6, kind='marble', sc=1.6), x, y0 - .18, 1.14, 40, (12, .07, .26, 1.98)); box(x, y0 - .18, 3.58, .62, .56, .11, tr, .03)
        [ball(x + .2 * math.cos(a), y0 - .18 + .2 * math.sin(a), 3.42, .05, gold(), (1, 1, 1.5), 10) for a in [T * i / 10 for i in range(10)]]
        px = s * (W - .28); box(px, y0 - .10, 3.4, .5, .34, 5.0, tr, .04); banner(px, y0 - .34, 5.55, .62, 2.75, s) if not (r_ and s > 0) else rod((px - .3, y0 - .34, 5.4), (px + .4, y0 - .34, 5.6), .03, gold()); box(px, y0 - .14, 5.98, .66, .46, .16, tr, .04); box(px, y0 - .14, .95, .66, .46, .3, tr, .04)
    slab([(-2.55, 5.12), (2.55, 5.12), (2.55, 5.92), (-2.55, 5.92)], M('#ffffff', None, .2, coat=.9, bump=.02, age='tile', img=('suntile', 'xz', .8, .8, -2.4, 5.12)), .08, (), .02, (0, y0 - .02, 0)); sweep([(-2.55, y0 - .04, 5.12), (2.55, y0 - .04, 5.12)], sc_(TORUS, .5), tr, (0, -1, 0))
    sweep([(-W, y0, zt - .06), (W, y0, zt - .06)], [(u, v) for u, v in sc_(CORN, 1.1)], tr) if False else None
    c = [(y, z) for y, z in sc_(CORN, 1.15)]; V = [(sx * (W + .02), y0 - u, zt - .05 + v) for sx in (-1, 1) for u, v in c]; n = len(c); mesh(V, [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], tr, 35); box(0, .1, zt + .3, 2 * W, 1.9, .2, tr, .04)
    [box(-W + .2 + i * (2 * W - .4) / 21, y0 - .12, zt - .13, .14, .2, .16, tr, .03) for i in range(22)]
    for i in range(9):                                                                               # shell battlements
        x = -2.72 + i * .68
        if abs(x) < 1.1 or (r_ and i in (1, 6, 7)): continue
        
        with made() as q: shell(.62, .74, M('#FFE9CC', '#FFF6E4', .4, coat=.35, bump=.04, ao=.8), gold())
        group(q.o, (x, y0 + .05, zt + .4))
    if not r_:                                                                                       # the sun shell over the gate
        sh = []; nF = 11
        for i in range(nF + 1): a = P * (-.08) + P * 1.16 * i / nF; sh.append(a)
        cz = zt + .55; slab([(1.18 * math.cos(a), max(-.1, 1.18 * math.sin(a))) for a in [P * i / 40 for i in range(41)]], M('#F7CFA8', '#FFE7C8', .5), .3, (), .05, (0, y0 + .1, cz)); sweep([(1.2 * math.cos(P - P * i / 40), y0 - .02, cz + 1.2 * math.sin(P - P * i / 40)) for i in range(41)], sc_(TORUS, 1.0), gold(), (0, -1, 0))
        for i in range(9): a = P * (i + .5) / 9; d = Vector((math.cos(a), 0, math.sin(a))); lathe([(.03, 0)] + spl([(.03, 0), (.10, .5), (.155, .85), (.09, 1.02), (.001, 1.06)], 6), M(CORAL, CORAL2, .3, coat=.7, bump=0) if i % 2 == 0 else M('#FFF3DC', '#FFE3BE', .35, coat=.5, bump=0), seg=16).matrix_basis = Matrix.Translation((0, y0 - .06, cz + .06)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((1, .7, 1, 1))
        ball(0, y0 - .16, cz + .12, .30, gold(.15), (1, .55, 1)); [lathe([(.05, 0), (.001, .30)], gold(), seg=8).__setattr__('matrix_basis', Matrix.Translation((math.cos(a) * .27, y0 - .18, cz + .12 + math.sin(a) * .27)) @ Vector((math.cos(a), 0, math.sin(a))).to_track_quat('Z', 'Y').to_matrix().to_4x4()) for a in [P * i / 8 for i in range(9)]]; finial(0, y0 + .1, cz + 1.26, .7)
        for s in (-1, 1): lantern(s * 2.28, y0 - .5, 4.75, 1.35); tube([(s * 2.28, y0 - .1, 4.55), (s * 2.28, y0 - .3, 4.9), (s * 2.28, y0 - .5, 4.92), (s * 2.28, y0 - .5, 4.75)], .03, gold(), 6, 8)
    else:
        rubble(0, y0 + .1, zt + .4, 7, .35, M(CREAM, '#D9C19A', .8), .6); [kelp(x, y0 - .30, zt + .3, L, kelpm(), .16) for x, L in ((-2.2, 1.7), (-1.85, 1.1), (-.7, .9), (.5, 1.3), (.8, .8), (1.9, 2.0), (2.25, 1.2))]; vine([(-3.0, y0 - .3, .9), (-2.5, y0 - .3, 2.2), (-2.2, y0 - .2, 3.6), (-1.3, y0 - .3, 5.0), (-.2, y0 - .3, 5.35)], ivym(), dens=30, size=.28, spread=.2); vine([(2.95, y0 - .35, 1.0), (2.75, y0 - .3, 2.8), (2.3, y0 - .3, 4.4)], ivym(), dens=26, size=.27, spread=.2); bed(-2.9, y0 - .1, 2.9, .4, zt + .4, weed(), 130, .5)
        tube([(2.28, y0 - .1, 4.55), (2.28, y0 - .3, 4.9), (2.3, y0 - .45, 4.7)], .03, gold(), 6, 8)
    # doors and what lies beyond
    part(4); dm = M('#0A7C88', '#13A3A6', .28, coat=.8, kind='woodv', sc=1.2, bump=.06, age='wood'); dk = M('#0A6370', '#0E8390', .3, coat=.7, age='wood')
    def leaf_door(s, ang, tilt=0.0):
        w = 1.35; a = [(x + w, z) for x, z in arch(2.7, 3.45, n=60) if x <= .001]
        with made() as g:
            o = [(0.02, .93)] + a + [(w - .02, .93)]; slab(o, dm, .16, (), .025); inn = [(.17, 1.12), (.17, 3.35)] + [(max(.17, x + .10 * (1 - x / w)), z - .19) for x, z in a if x > .16] + [(w - .17, 1.12)]
            for z0, z1 in ((1.12, 1.95), (2.1, 3.0)): sweep([(.18, -.085, z0), (w - .18, -.085, z0), (w - .18, -.085, z1), (.18, -.085, z1)][::-1], sc_(TORUS, .35, .3), gold(), (0, -1, 0), True); slab(rect(.26, z0 + .08, w - .26, z1 - .08), dk, .06, (), .02, (0, -.085, 0)); starfish(w / 2, -.12, (z0 + z1) / 2, .2, gold(), (0, -1, 0))
            [ball(.12 + i * (w - .24) / 5, -.09, z, .03, gold(), (1, .6, 1), 10) for i in range(6) for z in (1.02, 2.03, 3.1)]; pz = 3.2; tube([(x, -.09, z) for x, z in [(p[0] * .8 + .16, (p[1] - 3.45) * .78 + 3.42) for p in a[4:]]] , .025, gold(), 1, 6); lathe([(.09, 0), (.09, .02), (.05, .05), (.001, .06)], gold(), w - .16, -.08, 2.55, 20, rot=(P / 2, 0, 0)); o = tube(ringp(0, 0, 0, .11, 24), .018, gold(), 1, 8, True); group([o], (w - .16, -.16, 2.44), (P / 2 + .2, 0, 0))
        bk = dup(g.o)
        for q in bk: q.matrix_basis = Matrix.Diagonal((1, -1, 1, 1)) @ q.matrix_basis
        g.o += bk
        for q in g.o:
            q.matrix_basis = Matrix.Diagonal((s, 1, 1, 1)) @ q.matrix_basis
        group(g.o, (-s * 1.33, y0 + .32 if not tilt else y0 - .15, 0 if not tilt else .05), (tilt, 0, -s * ang))
    if not r_:
        leaf_door(1, 1.28); leaf_door(-1, 1.12)
        fl = M('#F5E2BE', '#FFF1D6', .6, blk=(.6, .6, '#C9A877'), plane='xy'); box(0, 6, .84, 7, 12, .12, fl, 0); 
        for s in (-1, 1): box(s * 1.55, 6, 1.15, .7, 8, .6, leafm('#2F8440', '#5FB04A'), .1); [bush((s * 1.5, 2.6 + i * 1.5, 1.35), .42, leafm(), 260, .22) for i in range(5)]; blooms([(s * (1.25 + R.random() * .5), 2 + R.random() * 6, 1.75 + R.uniform(-.1, .1)) for _ in range(40)], mari(), .22)
        lathe(spl([(1.0, 0), (1.05, .25), (.9, .35)], 4) + [(.8, .3), (.2, .3), (.14, .9)] + spl([(.14, .9), (.2, 1.0), (.55, 1.25), (.6, 1.33)], 5) + [(.5, 1.28), (.1, 1.2), (.06, 1.7), (.001, 1.75)], tr, 0, 5.2, .9, 40); [tube([(0, 5.2, 2.65), (.25 * math.cos(a), 5.2 + .25 * math.sin(a), 2.95), (.5 * math.cos(a), 5.2 + .5 * math.sin(a), 2.3)], .025, M('#DFFBFF', None, .1, glow=.5, age='none', bump=0, ao=0), 6, 8) for a in [T * i / 9 for i in range(9)]]
        slab([(-5, .9), (5, .9), (5, 5.6), (-5, 5.6)], M('#FFE0B0', '#FFEFCF', .7), .5, [door(1.3, 1.5, 2.8, x=x) for x in (-1.9, 0, 1.9)], .04, (0, 10.5, 0)); box(0, 12, 2.6, 10, .1, 5.2, M('#58B7C6', '#8FE0DC', .6, glow=.35, age='none', ao=0), 0); lamp(0, 4, 5.5, 260, '#FFE2AE', .6)
    else:
        leaf_door(1, .42); wd = M('#7A5A3C', '#A8835A', .8, kind='wood', age='wood'); box(0, 3, .84, 7, 6, .12, M('#6B6650', '#857E62', .9), 0); box(0, 7, 2.6, 9, .3, 5.4, M('#3E4F4A', '#5C6B5C', .95, blk=(.6, .34, '#2B332E')), 0); [bush((x, 2.6 + y, 1.2 + z), .7, ivym(), 330, .32) for x, y, z in ((-.9, 1, .2), (1.0, 1.4, .5), (.2, 2.4, .9), (.9, .6, -.2))]; bed(-1.3, .2, 1.3, 2, .9, weed(), 90, .9)
        with made() as g: [box(.0, 0, z, 2.95, .07, .26, wd, .025, (0, t, 0)) for z, t in ((1.55, .10), (2.5, -.13), (3.25, .2))]
        group(g.o, (.45, y0 - .06, 0)); box(1.05, y0 - .35, 1.65, 1.3, .12, 2.1, dm, .03, (-.32, .55, .1)); [ball(x, y0 - .12, z, .03, M('#4A3A30', None, .6), seg=8) for x, z in ((-.85, 1.68), (1.75, 1.42), (-.8, 2.32), (1.75, 2.68))]; lamp(0, 3.5, 4.8, 60, '#BFE3D0', .6)
    # causeway
    part(5); hw = 1.8; pm = M('#ffffff', None, .5 if not r_ else .6, coat=.25, bump=.06, age='tile', img=('path', 'xy', 3.6, 9, -1.8, -12)); sl = [(-hw, -13.5), (hw, -13.5), (hw, -3.1), (-hw, -3.1)]; box(0, -8.3, -.14, 2 * hw, 10.4, .3, pm, .02); bs = M(CREAM, CREAM2, .75, blk=(.8, .3, MORTAR), plane='yz'); [box(s * (hw + .17), -8.3, -.55, .34, 10.4, 1.36, bs, .06) for s in (-1, 1)]; [box(s * (hw + .17), -8.3, .16, .46, 10.4, .12, tr, .04) for s in (-1, 1)]; [box(s * (hw + .17), -8.3, .222, .16, 10.4, .012, M('#E8654A', '#F58A66', .4, coat=.5), .004) for s in (-1, 1)]
    for i in range(5): z = .18 * (i + 1); y = -3.1 + .36 * i; box(0, y + 1.0, z - .3, 4.5 - .22 * i, 2.0, .6, stone(), .035); box(0, y + .02, z - .035, 4.6 - .22 * i, .16, .07, tr, .025); box(0, y + .015, z - .105, 4.3 - .22 * i, .03, .07, M(TEAL, TEAL2, .25, coat=.8), .01)
    box(0, -.7, .75, 5.6, 2.2, .3, stone(), .04)
    for s in (-1, 1):
        for j, y in enumerate((-3.7, -7.2)):
            x = s * (hw + .17); box(x, y, .42, .62, .62, .6, tr, .05); box(x, y, .76, .74, .74, .12, tr, .04)
            if j == 0: urn_of_flowers(x, y, .82, .78) if not (r_ and s == 1) else (lathe([(.16, 0), (.08, .08), (.07, .16), (.2, .24)], tr, x, y, .82, 24, wob=.3), rubble(x - .5, y - .4, .02, 6, .24, stone(), .25))
            else: lamppost(x, y, .82, 1.9, r_ and s == -1) if s == -1 or not r_ else None
    if r_:
        for x, y in ((-1.2, -3.9), (.7, -5.2), (-.5, -6.6), (1.3, -6.9), (-1.5, -5.6), (1.6, -4.0), (.1, -4.3)): tuft(x, y, 0, weed(), 22, .5)
        pass
        for x, y, q in ((.4, -5.9, .95), (-.9, -4.8, .55), (.9, -7.7, .8)): puddle(x, y, q, .012)
        rubble(-1.0, -2.9, .1, 7, .34, stone(), .5); rubble(1.5, -3.3, .02, 6, .3, stone(), .35); starfish(-.7, -7.1, .03, .2, M('#FF8A4A', '#FFB070', .6, age='none')); [kelp(s * (hw + .42), y, .2, L, kelpm(), .13, (s, 0, 0)) for s, y, L in ((-1, -5, .8), (-1, -5.5, 1.0), (1, -5.7, .9), (1, -6.2, .7))]; bed(-2.2, -2.9, 2.2, -1.2, .3, weed(), 40, .5)
    else: gull(-.75, -5.9, 0, 1.45, -1.0); blooms([(R.uniform(-1.4, 1.4), R.uniform(-7.5, -3.6), .02) for _ in range(14)], petal('#FF7FA0', '#FFB0BE'), .1, leafa(.8, .2, 3), tilt=.3)
    # garden to the left
    part(6); gz = .3; box(-4.6, -4.6, -.6, 5.0, 5.6, 1.6, M(CREAM, CREAM2, .75, blk=(.7, .32, MORTAR), plane='xz'), .06) ; box(-4.6, -7.38, .24, 5.1, .34, .14, tr, .04); box(-2.15, -4.6, .24, .3, 5.6, .14, tr, .04); box(-4.75, -4.45, gz - .06, 4.6, 5.0, .16, M('#4F8F35', '#6FAE40', .95) if not r_ else M('#6B6A45', '#7F8250', .95, age='none'), .03)
    if not r_:
        bed(-6.9, -7.0, -2.5, -2.2, gz, leafm('#4C9A38', '#8CCB4C'), 2600, .16, h=(.6, 1.2)); g1 = leafm('#256F38', '#5DB04A')
        for y, n in ((-6.75, 9),): [bush((-6.6 + i * .5, y, gz + .16), .27, g1, 150, .13, (1, .9, .9)) for i in range(n)]
        for i in range(8): [bush((-2.62, -6.3 + i * .5, gz + .14), .25, g1, 130, .13)]
        mp = [(-3.0 - R.random() * 3.6, -6.35 + R.random() * 1.0) for _ in range(120)]; bush((-3.8, -5.9, gz), .5, leafm(), 420, .2, (1.6, 1, .45)); bush((-5.3, -5.9, gz), .5, leafm(), 420, .2, (1.6, 1, .45)); blooms([(x, y, gz + .34 + R.uniform(-.08, .12)) for x, y in mp], mari(), .27); blooms([(-3 - R.random() * 3.4, -5.1 + R.random() * .5, gz + .3 + R.uniform(-.08, .1)) for _ in range(60)], petal('#F2456B', '#FF7A92'), .22); bush((-4.6, -4.85, gz), .42, leafm(), 420, .18, (3.4, .7, .6))
        tx, ty = -3.45, -3.7; urn(tx, ty, gz - .1, .8, M('#C8553A', '#E07A50', .6), sq=False); rod((tx, ty, gz + .4), (tx, ty, gz + 2.3), .06, M('#7A5232', '#9A7048', .8)); [bush((tx, ty, gz + h), r, g1, int(1500 * r * r * 2.2) + 120, .13, core='#1B4526') for h, r in ((.95, .46), (1.68, .36), (2.24, .25))]; blooms([(tx + .42 * math.cos(a), ty + .42 * math.sin(a), gz + .62) for a in [T * i / 11 for i in range(11)]], petal('#FFF3E0', '#FFFFFF'), .16)
        palm(-6.35, -3.4, gz, 2.9, leafm('#2C8B46', '#7CC552'), lean=(-.25, -.2), L=1.9, n=14)
        with made() as g: lathe([(.17, 0), (.2, .3), (.19, .34)], M(TEAL, TEAL2, .3, .4, coat=.6), 0, 0, 0, 24); tube([(.18, 0, .08), (.36, 0, .22), (.42, 0, .36)], .03, M(TEAL, TEAL2, .3, .4, coat=.6), 5, 8); tube([(-.17, 0, .08), (-.36, 0, .2), (-.3, 0, .4), (-.16, 0, .32)], .02, gold(), 6, 8); ball(.44, 0, .38, .055, gold(), (1, 1, .5), 14)
        group(g.o, (-4.75, -4.15, gz), (0, 0, .5), 1.1)
    else:
        bed(-6.9, -7.1, -2.4, -2.2, gz, weed(), 900, .42, h=(.4, 1.4)); [tuft(R.uniform(-6.6, -2.8), R.uniform(-6.9, -3), gz, weed(), 26, R.uniform(.6, 1.1)) for _ in range(12)]; tx, ty = -3.45, -3.7; urn(tx, ty, gz - .1, .8, M('#A85A42', '#B87858', .8), broken=True, sq=False); tube([(tx, ty, gz + .2), (tx + .06, ty, gz + 1.0), (tx - .08, ty, gz + 1.7), (tx + .1, ty, gz + 2.3)], .05, M('#6A5440', '#8A7458', .9, age='none'), 6, 8, taper=lambda t: 1 - .6 * t)
        for h, a, l in ((1.0, .3, .7), (1.3, 2.6, .6), (1.7, .9, .5), (1.9, 3.6, .5), (2.1, 5.2, .35)): tube([(tx, ty, gz + h), (tx + math.cos(a) * l * .5, ty + math.sin(a) * l * .5, gz + h + .22), (tx + math.cos(a) * l, ty + math.sin(a) * l, gz + h + .3)], .022, M('#6A5440', '#8A7458', .9, age='none'), 4, 6, taper=lambda t: 1 - .7 * t)
        tube([(-6.35, -3.4, gz), (-6.45, -3.45, gz + 1.0), (-6.4, -3.5, gz + 1.7)], .15, M('#7A6448', '#94805E', .9, sc=6, bump=.6, bs=14, age='none'), 8, 14); rubble(-4.6, -6.3, gz, 9, .36, stone(), .7); [kelp(x, -7.56, .28, L, kelpm(), .15) for x, L in ((-5.6, .9), (-5.2, .6), (-3.6, 1.0), (-3.2, .7))]; crab(-3.55, -6.85, gz + .02, 1.15, .4)
    if not r_: vine([(-6.6, -7.45, .3), (-5.9, -7.62, .1), (-5.2, -7.62, -.1), (-4.4, -7.62, .1), (-3.6, -7.62, -.1), (-2.9, -7.6, .15)], leafm(), dens=34, size=.2, spread=.13, fl=petal('#F0508A', '#FF86AE'), fbase=TRI, fsize=.22)
    # jetty and boat to the right
    part(7); wd = M('#B07A45', '#D9A468', .65, kind='wood', plane='xy', var=.25, age='wood'); po = M('#8A5A34', '#B07A48', .7, kind='woodv', var=.2, age='wood'); planks(2.3, 4.7, -5.6, -2.6, .05, wd, 9, 'x', miss=(2, 3, 6) if r_ else ()); [box(x, -4.1, -.08, .14, 3.1, .16, po, .02) for x in (2.6, 4.4)]
    for x, y, h in ((2.5, -5.65, .8), (4.65, -5.65, .75), (4.65, -4.1, .7), (4.65, -2.7, .7)):
        t = R.uniform(-.12, .12) if r_ else 0; lathe([(.115, -1.6), (.115, h), (.09, h + .04)], po, x, y, 0, 16, rot=(t, t, 0)); 
        if not r_: lathe([(.13, h + .02), (.13, h + .08), (.001, h + .2)], M(CORAL, CORAL2, .4, coat=.5), x, y, 0, 16)
    rp = M('#E8CFA0', '#CDAA74', .9, bump=.5, bs=60)
    if not r_: tube([(4.65, -5.65, .6), (4.72, -4.85, .3), (4.65, -4.1, .55)], .03, rp, 8, 8); tube([(4.65, -4.1, .55), (4.72, -3.4, .28), (4.65, -2.7, .55)], .03, rp, 8, 8); [tube(ringp(4.65, -5.65, .42 + i * .055, .145, 20), .03, rp, 1, 6, True) for i in range(3)]
    def boat():
        n = 26; L = 3.2; hull = M('#FFF4E0', '#FFFFFF', .35, coat=.6, bump=.03, age='wood'); red = M(CORAL, CORAL2, .35, coat=.6, bump=.03, age='wood'); bw = lambda t: .62 * (math.sin(P * min(1, .06 + t * .86)) ** .6) * (1 if t < .85 else 1); zz = lambda t: .42 + .34 * abs(2 * t - 1) ** 2.2
        def h(u, v):
            a = (v * 2 - 1) * P * .5; b = bw(u) * (1 - (max(0, u - .8) / .2) ** 1.6 * .98); return ((u - .5) * L, math.sin(a) * b, -.12 + (zz(u) + .12) * (1 - math.cos(a) ** 1.0) ** .75 - 0)
        o = grid(h, n, 20, hull, 180); s_ = o.modifiers.new('s', 'SOLIDIFY'); s_.thickness = .05
        for sd in (-1, 1): tube([(h(i / 12, (sd + 1) / 2)[0], h(i / 12, (sd + 1) / 2)[1], zz(i / 12) + .02) for i in range(13)], .045, red, 4, 8)
        w = M('#B07A45', '#D9A468', .6, kind='wood', plane='xy', age='wood'); [box(x, 0, .3, .3, 1.0, .05, w, .015) for x in ((-.95, 0, .8) if not r_ else (-.95,))]; box(-1.52, 0, .42, .05, .8, .5, hull, .02)
        if not r_: cushion(0, 0, .37, .4, .9, .16, velvet(TEAL, TEAL2)); [tube([(-.4, s * .3, .5), (.5, s * .75, .62), (1.0, s * 1.05, .1)], .025, w, 5, 8) for s in (-1, 1)]; bk = lathe([(.16, 0), (.22, .22), (.21, .22), (.15, .03)], M('#C79A5A', '#E2BC7E', .8, bump=.6, bs=40), .82, .0, .33, 20); blooms([(.82 + R.gauss(0, .09), R.gauss(0, .09), .6 + R.uniform(0, .06)) for _ in range(12)], mari(), .2)
        else: [bush((x, y, .15), .2, weed(), 40, .3) for x, y in ((.5, 0), (-.3, .1))]
    with made() as g: boat()
    group(g.o, (3.45, -7.15, -.82) if not r_ else (3.55, -7.0, -1.02), (.03, -.02, .42) if not r_ else (.5, .22, .42), 1.12)
    if not r_: tube([(2.5, -5.65, .45), (2.3, -6.1, .1), (2.35, -6.55, -.2)], .025, rp, 8, 8); tube(ringp(3.0, -4.9, .13, .2, 24), .035, rp, 1, 8, True); tube(ringp(3.0, -4.9, .18, .16, 24), .035, rp, 1, 8, True); urn(4.1, -3.2, .1, .62, M('#2F7FB8', '#4FA6D8', .25, coat=.9), sq=False); bush((4.1, -3.2, .75), .3, leafm(), 220, .18); blooms([(4.1 + R.gauss(0, .2), -3.25 + R.gauss(0, .2), .98 + R.uniform(-.08, .1)) for _ in range(18)], petal('#F2456B', '#FF7A92'), .2); box(3.4, -3.2, .32, .62, .5, .42, M('#C98B4E', '#E2AE70', .7, kind='wood'), .03); blooms([(3.4 + R.uniform(-.2, .2), -3.2 + R.uniform(-.15, .15), .58) for _ in range(9)], M('#FFB02E', '#FF9A1A', .5, bump=0), .17, arr(*(lambda b: ([tuple(v.co) for v in b.data.vertices], [tuple(p.vertices) for p in b.data.polygons]))(ball(0, 0, -50, .5, None, seg=12))) if False else POMP)
    else: rubble(4.9, -3.6, -.9, 7, .5, stone(), .6); [kelp(x, -5.7, .02, L, kelpm(), .12) for x, L in ((2.7, .8), (3.9, .9), (4.4, .7))]; [starfish(x, y, z, .16, M('#FF8A4A', '#FFB070', .6, age='none'), (0, -1, .2)) for x, y, z in ((2.48, -5.78, .1),)]
# ================================================================ shared building pieces for the rooms
def cornice(x0, x1, y, z, s, m, prof=CORN, back=.1):
    'A straight moulding on a wall facing -y.'
    c = sc_(prof, s); V = [(x, y - u, z + v) for x in (x0, x1) for u, v in c]; n = len(c); return mesh(V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], m, 35)
def baluster(h, m, seg=20): return lathe([(.075, 0), (.075, .05 * h), (.045, .09 * h)] + spl([(.045, .09 * h), (.05, .14 * h), (.082, .30 * h), (.07, .46 * h), (.034, .66 * h), (.032, .78 * h), (.05, .84 * h)], 5) + [(.036, .88 * h), (.07, .93 * h), (.07, h)], m, 0, 0, 0, seg)
def railing(a, b, h, m, gap=.26, miss=(), post=True):
    'A stone balustrade from a to b (feet), h high.'
    a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; an = math.atan2(d.y, d.x); n = max(1, round((L - .3) / gap)); c = (a + b) / 2; box(c.x, c.y, c.z + .06, L, .26, .12, m, .025, (0, 0, an)); B = oarr(baluster(h - .24, m)); many(B, [X(a + d * (.15 + (L - .3) * (i + .5) / n) + Vector((0, 0, .12)), (0, 0, 0)) for i in range(n) if i not in miss], m, 42)
    if not miss: box(c.x, c.y, c.z + h - .06, L, .28, .12, m, .035, (0, 0, an))
    else:
        cut = min(miss) / n; q = a + d * (L * cut / 2); box(q.x, q.y, c.z + h - .06, L * cut, .28, .12, m, .035, (0, 0, an))
        if max(miss) < n - 1: cut = (max(miss) + 1) / n; q = a + d * (L * (1 + cut) / 2); box(q.x, q.y, c.z + h - .06, L * (1 - cut), .28, .12, m, .035, (0, 0, an))
    if post:
        for p in (a, b):
            if any(abs(q[0] - p.x) + abs(q[1] - p.y) < .05 for q in S.posts): continue
            S.posts.append((p.x, p.y)); box(p.x, p.y, p.z + h / 2, .36, .36, h, m, .035, (0, 0, an)); box(p.x, p.y, p.z + h + .03, .46, .46, .1, m, .035, (0, 0, an)); ball(p.x, p.y, p.z + h + .2, .13, m if ru() else gold(), seg=20)
def column(x, y, z, h, r=.15, m=None, cap=None, flute=True):
    m = m or M('#F7B9A0', '#FFD9C4', .3, coat=.6, kind='marble', sc=1.6); t = cap or trim(); box(x, y, z + .06, r * 3, r * 3, .12, t, .03); lathe([(r * 1.4, .12), (r * 1.4, .16)] + spl([(r * 1.3, .16), (r * 1.5, .21), (r * 1.2, .27)], 4), t, x, y, z, 32); lathe([(r * 1.1, .27)] + spl([(r * 1.1, .27), (r * 1.05, h * .4), (r * .9, h - .42)], 5), m, x, y, z, 40, (12, .07, .34, h - .5) if flute else None); lathe(spl([(r * .95, h - .44), (r * 1.15, h - .41), (r * .95, h - .38)], 4) + spl([(r * .95, h - .38), (r * 1.1, h - .26), (r * 1.75, h - .11)], 6) + [(r * 1.8, h - .09)], t, x, y, z, 32)
    [ball(x + r * 1.35 * math.cos(a), y + r * 1.35 * math.sin(a), z + h - .2, r * .32, gold(), (1, 1, 1.6), 10) for a in [T * i / 8 for i in range(8)]]; box(x, y, z + h - .05, r * 3.9, r * 3.9, .1, t, .025)
def roof(x0, x1, y, z, depth, rise, m, drop=0.0, w=.26, keep=None):
    'Scalloped tiles sloping up and away from the eaves at y, z.'
    L = math.hypot(depth, rise); t = Vector((0, depth / L, rise / L)); u = Vector((0, -rise / L, depth / L)); rows = round(L / .24); st = L / rows; n = round((x1 - x0) / w); w = (x1 - x0) / n; Ms = []
    for j in range(rows):
        for i in range(n + (j % 2)):
            x = x0 + w * (i + .5 - .5 * (j % 2))
            if S.R.random() < drop or (keep and not keep(x, j / rows)): continue
            jt = S.R.uniform(-.1, .1) if ru() else 0; p = Vector((x, y, z)) + t * (j + 1) * st; Ms.append(frame(p, u + t * jt, t + Vector((jt, 0, 0)), (w * 1.02, st * 1.5, st * .55)))
    many(tilea(), Ms, m, 30); c = Vector(((x0 + x1) / 2, y + depth / 2, z + rise / 2)) - u * .06; bm = M('#6A3A28', '#4A2A20', .9, ao=0); an = (math.atan2(rise, depth), 0, 0)
    if not keep: box(c.x, c.y, c.z, x1 - x0, L, .08, bm, .01, an); return
    k = round((x1 - x0) / .16); q = (x1 - x0) / k; [box(x0 + q * (i + .5), c.y, c.z, q + .002, L * S.R.uniform(.93, 1), .08, bm, 0, an) for i in range(k) if keep(x0 + q * (i + .5), .3)]
def arcade(n, bw, z0, zs, zt, top, plane, wallc, gone=(), flowers=True):
    'A cloister side facing -y with its foot along y = 0: arches on columns, an upper floor with windows and a rail, a tiled roof.'
    W = n * bw; st = M(CREAM, CREAM2, .7, blk=(.5, .28, MORTAR), plane=plane, bump=.15); pl = M(*wallc, .75, bump=.12); tr = trim(); aw = bw - .36; out = [(0, zt), (0, zs)]
    for i in range(n):
        c = i * bw + bw / 2; a = arch(aw, zs, x=c)
        if i in gone: R = S.R; out += [(c - aw / 2, zs)] + [(c - aw / 2 + aw * t, zs + .55 + .5 * math.sin(P * t) + R.uniform(-.12, .16)) for t in (.08, .2, .3, .42, .55, .66, .78, .9)] + [(c + aw / 2, zs)]
        else: out += a
    out += [(W, zs), (W, zt)]; slab(out, st, .46, (), .03, (0, 0, 0))
    for i in range(n + 1): column(i * bw, 0, z0, zs - z0)
    for i in range(n):
        c = i * bw + bw / 2
        if i in gone: continue
        fo = arch(aw + .02, zs, 'foil', lobes=7, x=c); slab(arch(aw + .12, zs, x=c) + fo[::-1], tr, .2, (), .025, (0, 0, 0)); tube(up3(fo, -.12), .026, gold(), 1, 8); sweep(up3(arch(aw + .1, zs, x=c), -.23), sc_(TORUS, .62), tr, (0, -1, 0))
    for i in range(1, n):
        x = i * bw; o = lathe([(.23, 0), (.23, .05), (.19, .07), (.19, .04), (.001, .04)], tr, x, -.23, zs + .66, 32, rot=(P / 2, 0, 0)); lathe([(.185, 0), (.001, .01)], M(TEAL, TEAL2, .2, coat=.9), x, -.27, zs + .66, 32, rot=(P / 2, 0, 0)); starfish(x, -.27, zs + .66, .16, gold(), (0, -1, 0))
    # the walk behind: floor, wall, doors, lanterns
    box(W / 2, .9, z0 - .08, W + .4, 2.5, .16, stone(), .04); box(W / 2, 1.95, (z0 + zt) / 2, W, .2, zt - z0, M('#F2A07C', '#F9C4A0', .8, bump=.15) if not ru() else M('#B98468', '#C9A487', .85, bump=.15), 0); box(W / 2, 1.0, zt - .08, W, 1.9, .1, tr, 0)
    slab([(0, z0), (W, z0), (W, z0 + .8), (0, z0 + .8)], M('#ffffff', None, .22, coat=.8, bump=.02, age='tile', plane=plane, img=('suntile', plane, .8, .8, 0, z0)), .06, (), .01, (0, 1.83, 0)); cornice(0, W, 1.8, z0 + .78, .3, tr)
    for i in range(n):
        c = i * bw + bw / 2
        if i % 2 == 0: slab(door(.95, z0, z0 + 1.3, x=c), M(TEAL, TEAL2, .4, coat=.4, kind='woodv', age='wood') if not ru() or i else M('#20282A', None, .9, age='none'), .08, (), .02, (0, 1.78, 0)); sweep(up3(door(1.0, z0, z0 + 1.3, x=c), 1.78), sc_(TORUS, .6), tr, (0, -1, 0)); ball(c + .3, 1.68, z0 + .85, .045, gold(), seg=12)
        if i not in gone: lantern(c, .55, zs + .62, .95, True)
        if not ru(): lamp(c, 1.0, zs + .1, 26, '#FFC98A', .3)
    cornice(-.05, W + .05, -.2, zt - .04, .62, tr); [box(.12 + j * (W - .24) / (n * 7), -.27, zt - .09, .10, .16, .12, tr, .02) for j in range(n * 7 + 1)]
    # upper floor
    zf = zt + .22; g2 = [i for i in gone]; up = [(0, zf - .3), (0, top)] + [(W, top), (W, zf - .3)]
    if ru() and gone:
        c = gone[0] * bw + bw / 2; q = lambda d, h: (min(W, max(0, c + d)), h); up = [(0, zf - .3), (0, top)] + ([(c - bw * .9, top)] if c - bw * .9 > 0 else []) + [q(-bw * .7, top - .5), q(-bw * .55, top - .55), q(-bw * .4, zf + 1.0), q(-bw * .2, zf + .8), q(0, zf + .3), q(bw * .25, zf + .45), q(bw * .4, zf + 1.1), q(bw * .7, zf + 1.3), q(bw * .8, top - .3), q(bw * 1.0, top)] + ([(W, top)] if c + bw < W else []) + [(W, zf - .3)]; 
    holes = [door(.72, zf + .3, zf + 1.25, x=i * bw + bw / 2, n=30) for i in range(n) if i not in gone]; slab(up, pl, .3, holes, .02, (0, .25, 0))
    for i in range(n):
        if i in gone: continue
        with made() as g: window(.72, 1.31, not ru() and i % 2 == 1, True, False)
        group(g.o, (i * bw + bw / 2, .14, zf + .3))
    ms = [j for i in gone for j in range(int(i * bw / .26) - 1, int((i + 1) * bw / .26) + 1)]; railing((0, -.3, zt + .2), (W, -.3, zt + .2), .72, tr, .26, ms, True); [box(i * bw, -.3, zt + .56, .32, .32, .72, tr, .03) for i in range(1, n) if not gone or abs(i * bw - gone[0] * bw - bw / 2) > bw]
    cornice(-.05, W + .05, .1, top - .06, .7, tr) if not gone else None; kp = None
    if gone: c = gone[0] * bw + bw / 2; kp = lambda x, t: abs(x - c) > bw * (.95 + .25 * math.sin(t * 9))
    roof(-.15, W + .15, -.32, top + .16, 1.9, 1.15, M(CORAL, CORAL2, .3, coat=.6, var=.34, hue=.03, bump=.04, age='tile'), .16 if ru() else 0, .26, kp)
    if not ru():
        for i in range(n):
            if flowers: x = i * bw + bw / 2; box(x, -.62, zt + .62, bw * .72, .26, .22, M('#C8553A', '#E27A4F', .6), .04); [bush((x + d, -.64, zt + .74), .19, leafm(), 90, .15, (1.4, .8, .8)) for d in (-.42, 0, .42)]; blooms([(x + S.R.uniform(-.62, .62), -.76 + S.R.uniform(-.08, .08), zt + .8 + S.R.uniform(-.12, .12)) for _ in range(20)], (petal('#F0508A', '#FF86AE'), mari())[i % 2], .17, up=(0, -.8, 1))
def pot(x, y, z, r, h, m=None, broken=False):
    m = m or M('#1C74B4', '#3E9BD4', .18, coat=1, bump=.05, bs=3, age='tile'); p = [(r * .55, 0), (r * .58, h * .05)] + spl([(r * .58, h * .05), (r * .86, h * .3), (r * 1.0, h * .62), (r * .86, h * .86)], 6) + [(r * .98, h * .9), (r * 1.0, h * .98), (r * .88, h), (r * .8, h * .85)]
    if broken: p = p[:-6]
    lathe(p, m, x, y, z, 40, wob=.0 if not broken else .02); lathe([(r * .82, h * .84), (.001, h * .9)], M('#4A3524', '#6A4E34', .95, bump=.6, bs=16, age='none'), x, y, z, 24, cap=False)
    if not broken: [sweep(ringp(x, y, z + h * t, r * q, 40), sc_(TORUS, .28), gold() if not ru() else trim(), closed=True) for t, q in ((.22, .77), (.76, .94))]; [ball(x + r * .99 * math.cos(a), y + r * .99 * math.sin(a), z + h * .53, r * .12, M('#FFF1D2', None, .3, coat=.5, bump=0), (1, 1, 1.3), 12) for a in [T * i / 12 for i in range(12)]]
def orange_tree(x, y, z, s=1.0):
    pot(x, y, z, .42 * s, .72 * s, broken=ru() and x < 0); b = M('#7A5232', '#A07850', .85, bump=.4, bs=12, age='none'); zt = z + 1.72 * s
    if ru():
        tube([(x, y, z + .5 * s), (x + .05, y, z + 1.1 * s), (x - .04, y, z + 1.6 * s)], .055 * s, b, 6, 10)
        for i in range(9): a = T * i / 9 + .4; l = S.R.uniform(.45, .8) * s; q = (x + math.cos(a) * l, y + math.sin(a) * l, z + (1.7 + S.R.uniform(.1, .6)) * s); tube([(x, y, z + S.R.uniform(1.2, 1.55) * s), (x + math.cos(a) * l * .5, y + math.sin(a) * l * .5, z + 1.75 * s), q], .026 * s, b, 5, 6, taper=lambda t: 1 - .75 * t); bush(q, .12 * s, M('#8A7A34', '#B08A3C', .7, var=.6, hue=.05, bump=0, age='none', clear=.2), 14, .15 * s)
        tuft(x, y, z + .62 * s, weed(), 24, .45 * s); return
    tube([(x, y, z + .5 * s), (x + .03, y, z + 1.0 * s), (x, y, z + 1.4 * s)], .06 * s, b, 6, 10); bush((x, y, zt), .62 * s, leafm('#1F6E36', '#5BAF45'), int(1050 * s), .2 * s, lump=.12); R = S.R; om = M('#FF8A12', '#FFA62A', .35, coat=.4, bump=.25, bs=60, age='none', sub=.1)
    for i in range(20): a, e = R.uniform(0, T), R.uniform(-.5, 1.1); q = .62 * s; ball(x + q * math.cos(a) * math.cos(e), y + q * math.sin(a) * math.cos(e), zt + q * math.sin(e), .092 * s, om, seg=18)
    blooms([(x + .62 * s * math.cos(a) * math.cos(e), y + .62 * s * math.sin(a) * math.cos(e), zt + .62 * s * math.sin(e)) for a, e in [(R.uniform(0, T), R.uniform(-.3, 1.2)) for _ in range(26)]], petal('#FFFFFF', '#FFF6E8'), .11 * s, BLOOM, tilt=1); blooms([(x + R.gauss(0, .2) * s, y + R.gauss(0, .2) * s, z + .72 * s) for _ in range(12)], mari(), .15 * s)
def cat(x, y, z, s=1.0, a=0.0):
    f = M('#F2953C', '#FFC07A', .8, sheen=.6, sc=5, bump=.1, bs=60, age='none'); w = M('#FFF4E4', None, .8, sheen=.5, bump=0, age='none'); d = M('#3A2418', None, .5, bump=0, age='none')
    with made() as g:
        ball(0, 0, .16, .2, f, (1.5, 1, .85)); ball(.2, -.04, .17, .14, f, (1.1, 1.05, 1)); ball(.33, -.08, .25, .125, f, (1, 1.05, .92)); ball(.43, -.11, .215, .05, w, (.8, 1.2, .8), 16); [lathe([(.05, 0), (.035, .05), (.001, .095)], f, .33, -.08 + q * .075, .345, 12, rot=(-q * .3, .1, 0)) for q in (-1, 1)]; ball(.478, -.12, .235, .014, M('#E8707A', None, .4, bump=0, age='none'), seg=10); [tube([(.445, -.11 + q * .055 - .025, .262), (.453, -.11 + q * .055, .252), (.445, -.11 + q * .055 + .025, .262)], .006, d, 3, 6) for q in (-1, 1)]
        tube([(-.27, .02, .1), (-.36, -.12, .06), (-.24, -.26, .05), (.02, -.28, .05), (.16, -.25, .05)], .045, f, 8, 12, taper=lambda t: 1 - .35 * t); [ball(-.12 + i * .11, 0, .30 - .008 * i * i, .05, M('#D9702A', None, .8, bump=0, age='none'), (.35, 2.4, .5), 12) for i in range(3)]
    group(g.o, (x, y, z), (0, 0, a), s)
# ================================================================ room 1: the fountain court
def fountain_court():
    R = S.R; r_ = ru(); cam = (7.4, -14.2, 8.3); camera(cam, (-.38, -.35, 2.62), 44.5); fx, fy = .3, -.9
    if not r_: skyw([(-1, '#3A8C86'), (0, '#D9F5F0'), (.08, '#BFEBF4'), (.3, '#53BDEB'), (1, '#2389DC')], .85, 1.0); sun('#FFEBC4', 4.4, (-.30, -.70, .72), 2)
    else: skyw([(-1, '#42605A'), (0, '#D5DCCB'), (.08, '#A9C0BC'), (.3, '#7196A0'), (1, '#4C7484')], .95, .85); sun('#F1EAD6', 2.6, (-.30, -.70, .72), 5)
    area(13, -8, 7, 8, 420 if not r_ else 240, '#8FF0E0', (0, 0, 1.5))
    part(0); tr = trim(); sea(7, 260, -4, '#2FD3C6', '#0F74B8') if not r_ else sea(7, 260, -4, '#4E9A90', '#3F6F86', sparkle=.1); cm = cloudm('#FFFFFF', '#A9D9EE') if not r_ else cloudm('#C6CEC8', '#768E98', .85)
    for x, y, z, w, s in ((-60, 100, 7, 44, 1), (-18, 120, 9, 50, 2), (12, 110, 6, 30, 4)): cloud(x, y, z, w, cm, s)
    railing((4.05, 4.2, 0), (4.05, 1.2, 0), .85, tr, .26, (4, 5, 6, 7) if r_ else ()); railing((4.05, 1.2, 0), (4.05, -2.6, 0), .85, tr, .26)
    box(4.3, 0, -.5, .9, 14, .98, stone(), .03); tm = M(TEAL2, '#3CCBC4', .28, coat=.7, var=.3, hue=.03, bump=.04, age='tile'); lathe([(1.25, 4), (1.25, 7.1)], M(CREAM, CREAM2, .7, blk=(.5, .28, MORTAR), cyl=(-5.6, 5.0, 1.25)), -5.6, 5.0, 0, 48); sweep(ringp(-5.6, 5.0, 6.9, 1.25, 48), sc_(CORN, .7), tr, closed=True); pf = onion(1.32, 2.2); lathe([(q * .95, h) for q, h in pf], M('#0B4C55', None, .9, ao=0), -5.6, 5, 7.2, 40); tiled(pf, 20, tm, -5.6, 5, 7.2, 13, .22 if r_ else 0); finial(-5.6, 5, 9.3, .9)
    for i in range(4):
        with made() as g: slab(door(.45, 0, .55, n=20), M('#FFD98A', '#FFC05A', .3, glow=.7, age='none', ao=0) if not r_ else M('#1A1E20', None, .8, age='none', ao=0), .05, (), .01, (0, .02, 0)); sweep(up3(door(.5, 0, .55, n=20), -.02), sc_(TORUS, .4), tr, (0, -1, 0))
        on_tower(g.o, -5.6, 5, 1.26, -P / 2 + .45 + (i - 1.5) * .62, 5.9)
    # arcades
    part(1); 
    with made() as g: arcade(4, 1.98, .16, 2.25, 3.55, 5.9, 'xz', ('#F6C7A2', '#FFE0C2'), (2,) if r_ else ())
    group(g.o, (-4.35, 3.7, 0)); part(1); box(-.4, 2.45, .04, 8.0, .5, .12, tr, .03)
    if not r_: vine([(3.3, 3.35, .2), (3.45, 3.3, 1.6), (3.3, 3.3, 3.0), (2.6, 3.25, 3.5), (1.8, 3.2, 3.6)], leafm(), dens=34, size=.22, spread=.18, fl=petal('#E8407E', '#FF86B4'), fbase=TRI, fsize=.24)
    else: rubble(.6, 3.0, .1, 16, .5, M(CREAM, '#D9C19A', .8), .55); vine([(3.4, 3.35, .2), (3.45, 3.3, 1.8), (3.2, 3.3, 3.2), (3.3, 3.2, 4.4), (2.9, 3.4, 5.6)], ivym(), dens=32, size=.27, spread=.2); vine([(-4.3, 3.2, .2), (-3.9, 3.2, 1.8), (-3.4, 3.2, 3.0), (-2.6, 3.2, 3.4), (-1.6, 3.2, 3.3)], ivym(), dens=30, size=.26, spread=.18); [kelp(x, 3.15, 3.5, L, kelpm(), .13) for x, L in ((-1.9, .8), (-1.5, 1.2), (2.2, .9), (2.6, 1.3))]
    part(2)
    with made() as g: arcade(4, 1.98, .16, 2.25, 3.55, 5.9, 'yz', ('#F6C7A2', '#FFE0C2'), (1,) if r_ else (), True)
    group(g.o, (-4.6, -4.55, 0), (0, 0, P / 2)); part(2); box(-3.6, -.6, .04, .5, 8.2, .12, tr, .03)
    if not r_: vine([(-4.2, -4.4, .2), (-4.2, -4.3, 1.6), (-4.2, -4.0, 2.9), (-4.15, -3.2, 3.5), (-4.1, -2.2, 3.7), (-4.1, -1.2, 3.5)], leafm(), dens=40, size=.22, spread=.2, out=(1, 0, 0), fl=petal('#E8407E', '#FF86B4'), fbase=TRI, fsize=.25)
    else: rubble(-3.7, -1.6, .1, 15, .5, M(CREAM, '#D9C19A', .8), .5); vine([(-4.2, -4.4, .2), (-4.2, -4.2, 1.8), (-4.2, -3.8, 3.2), (-4.15, -3.9, 4.6), (-4.2, -3.4, 5.6)], ivym(), dens=34, size=.27, spread=.2, out=(1, 0, 0)); vine([(-4.2, 1.4, .3), (-4.2, 1.2, 2.0), (-4.2, 1.6, 3.4), (-4.1, 2.4, 3.8)], ivym(), dens=32, size=.27, spread=.2, out=(1, 0, 0))
    pc_ = M('#F2A07C', '#F9C4A0', .8, bump=.15) if not r_ else M('#B98468', '#C9A487', .85, bump=.15); part(1); box(-5.6, 5.65, 1.85, 2.6, .2, 3.4, pc_, 0); box(-6.65, 4.4, 1.85, .2, 2.6, 3.4, pc_, 0); box(-5.6, 4.5, .08, 2.6, 2.6, .16, stone(), 0); box(-5.6, 4.5, 3.5, 2.6, 2.6, .1, tr, 0); slab([(-6.6, .16), (-4.3, .16), (-4.3, .96), (-6.6, .96)], M('#ffffff', None, .22, coat=.8, bump=.02, age='tile', plane='xz', img=('suntile', 'xz', .8, .8, 0, .16)), .06, (), .01, (0, 5.52, 0))
    # the fountain
    part(3); sm = M('#FFF0DC', '#F7CDB4', .3, coat=.7, kind='marble', sc=1.4, bump=.06); wz = .52; tl = (.0, 0, 0)
    with made() as g:
        lathe([(.95, .1), (.95, .42), (.88, .5), (.80, .52)] + spl([(.62, .56), (.40, .75), (.33, 1.0), (.36, 1.18), (.62, 1.36)], 6), sm, fx, fy, 0, 48, (8, .12, .55, 1.4))
        bow = lambda r, z, h: [(r * .22, z)] + spl([(r * .22, z), (r * .62, z + h * .30), (r * .92, z + h * .72), (r * 1.0, z + h)], 7) + [(r * 1.04, z + h * 1.02), (r * 1.03, z + h * 1.12), (r * .95, z + h * 1.06), (r * .6, z + h * .8), (.05, z + h * .72)]
        lathe(bow(1.32, 1.34, .46), sm, fx, fy, 0, 128, (16, .10, 1.36, 2.2)); sweep([(p[0], p[1], 1.84) for p in [(fx + 1.34 * (1 - .10 * abs(math.cos(a * 8)) ** 3) * math.cos(a), fy + 1.34 * (1 - .10 * abs(math.cos(a * 8)) ** 3) * math.sin(a)) for a in [T * i / 128 for i in range(128)]]], sc_(TORUS, .3), gold(), closed=True)
        if not r_:
            lathe([(.24, 1.6), (.26, 1.7)] + spl([(.18, 1.76), (.12, 2.0), (.15, 2.2), (.3, 2.4)], 6), sm, fx, fy, 0, 40); lathe(bow(.72, 2.36, .30), sm, fx, fy, 0, 120, (12, .10, 2.4, 3)); sweep([(fx + .73 * (1 - .10 * abs(math.cos(a * 6)) ** 3) * math.cos(a), fy + .73 * (1 - .10 * abs(math.cos(a * 6)) ** 3) * math.sin(a), 2.69) for a in [T * i / 120 for i in range(120)]], sc_(TORUS, .22), gold(), closed=True); lathe([(.13, 2.5)] + spl([(.13, 2.5), (.09, 2.75), (.16, 2.95)], 5), sm, fx, fy, 0, 24)
    if not r_:                                                                                       # an open shell holding a pearl, turned towards the camera
        with made() as g:
            for tilt, cc in ((-.30, 1), (1.25, 0)):
                def f(u, v, tilt=tilt): a = P * (.06 + .88 * u); rr = .50 * v * (1 + .05 * math.cos(u * 14 * T / 2)); x = rr * math.cos(a) * 1.05; y = rr * math.sin(a); z = -.16 * math.sin(P * min(1, v * .9)) + .022 * math.cos(u * 11 * T) * v; q = Matrix.Rotation(-tilt, 3, 'X') @ Vector((x, -y, z if tilt > 0 else z)); return tuple(q) if tilt < 0 else (x, y * math.cos(tilt), y * math.sin(tilt) - z * .0 + .02) if False else (x, .10 + y * .30 - z, y * .92)
                o = grid(f, 77, 14, M('#FF9F8A', '#FFD8C4', .25, coat=.9, bump=0)); o.modifiers.new('s', 'SOLIDIFY').thickness = .03
            ball(0, -.12, .13, .17, M('#FFFFFF', '#FFE6F0', .08, coat=1, sub=.2, bump=0, glow=.12), seg=40)
        group(g.o, (fx, fy, 2.98), (0, 0, .45), 1.45)
        wm = waterm()
        for i in range(12): a = T * (i + .5) / 12; c, s = math.cos(a), math.sin(a); tube([(fx + c * q, fy + s * q, z) for q, z in ((.70, 2.68), (.80, 2.69), (.92, 2.45), (.98, 1.86))], .012, wm, 7, 8, taper=lambda t: 1.0 + .9 * t); ball(fx + c * .98, fy + s * .98, 1.79, .06, wm, (1, 1, .4), 12)
        for i in range(16): a = T * (i + .5) / 16; c, s = math.cos(a), math.sin(a); tube([(fx + c * q, fy + s * q, z) for q, z in ((1.30, 1.80), (1.42, 1.82), (1.60, 1.45), (1.68, .54))], .014, wm, 8, 8, taper=lambda t: 1.0 + 1.1 * t); ball(fx + c * 1.68, fy + s * 1.68, .53, .12, wm, (1, 1, .3), 12)
        for i in range(8): a = T * i / 8; c, s = math.cos(a), math.sin(a); tube([(fx + c * q, fy + s * q, z) for q, z in ((.14, 3.0), (.30, 3.35), (.46, 3.2), (.56, 2.66))], .011, wm, 7, 8, taper=lambda t: 1.0 + .6 * t)
        lathe([(1.24, 1.76), (.001, 1.77)], M('#43D6D0', '#8FF2E6', .04, coat=1, bump=.12, bs=4, age='none', ao=.2), fx, fy, 0, 64, cap=False); lathe([(.67, 2.64), (.001, 2.65)], M('#43D6D0', '#8FF2E6', .04, coat=1, bump=.12, bs=6, age='none', ao=.2), fx, fy, 0, 48, cap=False)
        part(-1); many(oarr(ball(0, 0, 0, 1, None, seg=8)), [X((fx + q * math.cos(a), fy + q * math.sin(a), z), (0, 0, 0), R.uniform(.008, .022)) for q, a, z in [(R.uniform(.3, 1.9), R.uniform(0, T), R.uniform(.7, 3.3)) for _ in range(160)]], wm); part(3)
    else:
        lathe([(.2, 1.62), (.22, 1.8), (.17, 1.9), (.13, 2.05), (.15, 2.12)], sm, fx, fy, 0, 32, wob=.25); tuft(fx - .4, fy - .5, 1.7, weed(), 30, .55); tuft(fx + .5, fy + .1, 1.7, weed(), 26, .5); vine([(fx - .3, fy - .4, .5), (fx - .4, fy - .5, 1.0), (fx - .6, fy - 1.0, 1.7), (fx + .1, fy - 1.1, 1.85)], ivym(), dens=26, size=.22, spread=.13); [kelp(fx + 1.33 * math.cos(a), fy + 1.33 * math.sin(a), 1.84, L, kelpm(), .13, (math.cos(a), math.sin(a), 0)) for a, L in ((-1.9, .8), (-1.6, 1.1), (-.9, 1.0), (-.6, .6))]
    # pool
    part(4); foil = lambda q, z, n=8: [(fx + q * (1 + .085 * abs(math.cos(a * n / 2)) ** .8 - .02) * math.cos(a), fy + q * (1 + .085 * abs(math.cos(a * n / 2)) ** .8 - .02) * math.sin(a), z) for a in [T * i / 192 for i in range(192)]]
    ptile = M('#ffffff', None, .22, coat=.8, bump=.02, age='tile', cyl=(fx, fy, 2.55), img=('suntile', 'cyl', .4, .4, 0, .06)); 
    sweep(foil(2.32, 0), [(-.05, 0), (.22, 0), (.22, .44), (-.05, .44)], ptile, closed=True); sweep(foil(2.32, .44), [(-.12, 0), (.28, 0), (.33, .04), (.33, .12), (.28, .17), (-.08, .17), (-.13, .12)], tr, closed=True); sweep(foil(2.32, 0), [(.2, 0), (.34, 0), (.34, .06), (.22, .1)], tr, closed=True)
    k = NT('pool'); pos = k.pos(); x, y, z = k.xyz(pos); d = k.math('SQRT', k.math('ADD', k.math('POWER', k.math('SUBTRACT', x, fx), 2.), k.math('POWER', k.math('SUBTRACT', y, fy), 2.))); c = k.mix(k.ss(d, .9, 2.4), '#0C93A2', '#3FD8CC') if not r_ else k.mix(k.ss(k.noise(pos, 1.6, 5), .42, .6), '#3E5E4A', '#6F8A3E')
    if not r_: vo = k.n.new('ShaderNodeTexVoronoi'); vo.feature = 'SMOOTH_F1'; vo.inputs['Scale'].default_value = 2.6; k.put(vo.inputs['Vector'], k.warp(pos, 1.6, .5)); c = k.mix(k.math('MULTIPLY', k.ss(vo.outputs[0], .40, .72), .5), c, '#D4FFF4')
    k.put(k.p.inputs['Base Color'], c); k.p.inputs['Roughness'].default_value = .06 if not r_ else .22; k.p.inputs['Coat Weight'].default_value = .5; k.put(k.p.inputs['Normal'], k.bump(k.math('ADD', k.math('MULTIPLY', k.math('SINE', k.math('MULTIPLY', k.math('ABSOLUTE', k.math('SUBTRACT', d, 1.68)), 30.)), .25 if not r_ else 0.), k.noise(pos, 3.5, 3)), .25, .05)); mesh(foil(2.30, .50), [tuple(range(192))], k.m, None)
    pad = arr([(0, 0, 0)] + [(math.cos(a), math.sin(a), .04 * math.sin(a * 5)) for a in [.25 + (T - .5) * i / 28 for i in range(29)]], [(0, i, i + 1) for i in range(1, 29)]); lm = leafm('#2F9A4A', '#7FD060', 0) if not r_ else weed(); ps = [(q * math.cos(a), q * math.sin(a), s) for q, a, s in ((2.0, -2.2, .26), (1.72, -2.45, .19), (2.05, -1.85, .16), (2.02, -.75, .24), (1.78, -.55, .18), (2.0, .5, .22), (2.02, 2.5, .22), (2.05, -3.0, .2), (2.08, -1.2, .15))]; many(pad, [X((fx + x, fy + y, .512), (0, 0, R.uniform(0, 6)), s) for x, y, s in ps], lm)
    if not r_:
        for (x, y, s), c in zip((ps[0], ps[3], ps[5], ps[7]), ('#FF7FB0', '#FFFFFF', '#FF7FB0', '#FFD25E')): lp = petal(c, '#FFFFFF'); [blooms([(fx + x, fy + y, .54 + h)], lp, q, star5(9, .5, .5, cu), tilt=0) for q, cu, h in ((.42, .5, 0), (.32, 1.2, .02), (.2, 2.4, .03))]; ball(fx + x, fy + y, .60, .035, gold(), seg=10)
        km = M('#FF7A1E', '#FFFFFF', .2, coat=1, sc=5, bump=0, age='none', ao=0); 
        for a, q, h in ((-1.55, 1.98, 1.4), (-.25, 1.95, .5), (-2.75, 1.55, 3.6)):
            with made() as g: ball(0, 0, 0, .13, km, (1.9, .55, .3)); mesh([(-.2, 0, .01), (-.38, .09, .01), (-.33, 0, .01), (-.38, -.09, .01)], [(0, 1, 2), (0, 2, 3)], km, None)
            group(g.o, (fx + q * math.cos(a), fy + q * math.sin(a), .505), (0, 0, h))
        for x, y, a in ((-1.55, -2.0, 1.2), (-1.85, -1.62, -1.6)): 
            with made() as g: gull(0, 0, 0, .75, a)
            group(g.o, (fx + x, fy + y, .61))
    else: o = lathe([(.2, 0), (.2, 1.7)], M('#F7B9A0', '#FFD9C4', .3, coat=.6, kind='marble', sc=1.6), fx - 1.2, fy - 1.1, .42, 32, (12, .07, 0, 2), rot=(0, 1.35, -.55)); [tuft(fx + 2.35 * math.cos(a), fy + 2.35 * math.sin(a), .55, weed(), 22, .55) for a in (-2.6, -1.2, -.3, .8, 2.4)]; crab(fx + .7, fy - 2.42, .61, .8, .3)
    # floor
    part(5); fm = M('#ffffff', None, .38 if not r_ else .6, coat=.35, bump=.05, age='tile', img=('court', 'xy', 14, 14, fx - 7, fy - 7)); box(0, -4, -.1, 20, 18, .2, fm, 0)
    if r_:
        pass
        for x, y, q in ((1.6, -4.7, 1.0), (-.9, -4.9, .7), (3.3, -.3, .6), (-2.6, 1.7, .6)): puddle(x, y, q, .004)
        for _ in range(26):
            x, y = R.uniform(-3.4, 3.8), R.uniform(-6.2, 2.2)
            if math.hypot(x - fx, y - fy) > 2.9: tuft(x, y, 0, weed(), 18, R.uniform(.3, .6))
        rubble(2.6, -3.7, 0, 7, .3, stone(), .5); rubble(-1.8, -3.7, 0, 6, .26, stone(), .5); starfish(1.0, -5.3, .02, .2, M('#FF8A4A', '#FFB070', .6, age='none'))
    else:
        blooms([(R.uniform(-3, 3.6), R.uniform(-6.4, -3.6), .01) for _ in range(26)], petal('#F2508A', '#FF9ABF'), .11, leafa(.8, .2, 3), tilt=.25)
    if True:                                                                                         # flower box in the near corner
        for x0, y0, L, an in ((4.1, -5.55, 2.6, .5),):
            with made() as g:
                box(0, 0, .22, L, .5, .44, M('#F3845F', '#F9A27E', .45, coat=.4) if not r_ else M('#C07A60', '#D09A80', .8), .05); box(0, 0, .46, L + .1, .6, .08, tr, .03); [starfish(-L / 2 + .33 + i * .39, -.255, .22, .12, gold(), (0, -1, 0)) for i in range(int(L / .39))]
                if not r_: [bush((-L / 2 + .3 + i * .42, 0, .52), .3, leafm(), 230, .19, (1, .8, .9)) for i in range(int(L / .42))]; blooms([(R.uniform(-L / 2 + .1, L / 2 - .1), R.uniform(-.3, .2), .74 + R.uniform(-.1, .12)) for _ in range(46)], mari(), .24); blooms([(R.uniform(-L / 2 + .1, L / 2 - .1), R.uniform(-.3, .2), .72 + R.uniform(-.1, .12)) for _ in range(24)], petal('#FFFFFF', '#FFF1E0'), .2, BLOOM)
                else: [tuft(-L / 2 + .2 + i * .3, 0, .48, weed(), 20, .6) for i in range(int(L / .3))]
            group(g.o, (x0, y0, 0), (0, 0, an))
    part(6); orange_tree(-3.35, 2.35, .06, 1.15); orange_tree(3.1, 2.3, .0, 1.15); orange_tree(3.3, -2.0, 0, 1.0)
    # seat
    part(7); bx, by, an = -2.55, -3.75, .30; bm = M('#FFF3E2', '#F3D3BE', .35, coat=.5, kind='marble', sc=1.3)
    with made() as g:
        arcp = lambda q, z, a0=-.95, a1=.95, n=30: [(q * math.sin(a0 + (a1 - a0) * i / n), q * math.cos(a0 + (a1 - a0) * i / n) - 1.6, z) for i in range(n + 1)]
        sweep(arcp(1.6, .40), [(-.24, 0), (.26, 0), (.29, .04), (.26, .1), (-.24, .1), (-.28, .05)], bm); 
        for a in (-.75, 0, .75): c = (1.6 * math.sin(a), 1.6 * math.cos(a) - 1.6); lathe([(.17, 0), (.17, .05)] + spl([(.12, .08), (.09, .2), (.14, .34)], 4) + [(.18, .4)], bm, c[0], c[1], 0, 20)
        if not r_: sweep(arcp(1.6 + .27, .5), [(-.04, 0), (.04, 0), (.06, .42), (.09, .5), (.03, .56), (-.05, .52), (-.04, .42)][::-1], bm); 
        else: sweep(arcp(1.6 + .27, .5, -.95, -.1), [(-.04, 0), (.04, 0), (.06, .42), (.09, .5), (.03, .56), (-.05, .52), (-.04, .42)][::-1], bm)
        if not r_:
            cv = velvet(TEAL, TEAL2); 
            for a, c1, c2 in ((-.7, CORAL, CORAL2), (.68, '#F5B21E', '#FFD25E'), (.42, TEAL, TEAL2)): cushion(1.72 * math.sin(a), 1.72 * math.cos(a) - 1.6, .74, .46, .46, .2, velvet(c1, c2), (1.2, 0, -a), gold())
            for i in range(5): a = -.72 + .36 * i; cushion(1.6 * math.sin(a), 1.6 * math.cos(a) - 1.6, .55, .56, .48, .13, velvet('#FFF1D8', '#FFFFFF') if i % 2 else velvet('#36B9BC', '#7ADAD4'), (0, 0, -a))
            cat(-.12, -.06, .60, .95, -.5)
    group(g.o, (bx, by, .0), (0, 0, an))
    if not r_:                                                                                       # little table: lemonade and a book, under a striped parasol
        tx, ty = -1.35, -4.9; lathe([(.3, 0), (.3, .03), (.1, .07)] + spl([(.05, .1), (.045, .3), (.07, .42), (.05, .5)], 5) + [(.42, .53), (.44, .56), (.42, .59)], M('#0E8C97', '#19B5B4', .3, .2, coat=.6), tx, ty, 0, 40); lathe([(.36, .592), (.001, .593)], M('#FFF3E2', '#F3D3BE', .3, coat=.5, kind='marble', sc=3), tx, ty, 0, 40, cap=False)
        jug = lambda x, y, s, c: (lathe([(.08 * s, 0)] + spl([(.10 * s, .01), (.14 * s, .12 * s), (.09 * s, .26 * s), (.11 * s, .33 * s)], 6), glassm('#F4FFF6'), x, y, .6, 28, cap=False), lathe([(.075 * s, .012)] + spl([(.095 * s, .015), (.13 * s, .12 * s), (.10 * s, .2 * s)], 5) + [(.001, .2 * s)], M(c, c, .1, coat=1, bump=0, glow=.15, age='none', ao=0), x, y, .6, 28), tube([(x + .10 * s, y, .6 + .29 * s), (x + .24 * s, y, .6 + .25 * s), (x + .13 * s, y, .6 + .1 * s)], .014 * s, glassm('#F4FFF6'), 7, 8)); jug(tx - .1, ty + .06, 1.0, '#FFD83A'); [lathe([(.04, .6), (.055, .75), (.05, .75), (.036, .62)], M('#FFE36A', '#FFF0A0', .1, coat=1, glow=.1, bump=0, age='none'), tx + x, ty + y, 0, 20) for x, y in ((.14, -.08), (.2, .1))]; box(tx - .16, ty - .2, .62, .24, .17, .045, M(CORAL, CORAL2, .5), .01, (0, 0, .4)); ball(tx + .02, ty - .2, .63, .045, M('#FFD83A', None, .4, bump=.1, bs=60, age='none'), (1.2, 1, 1), 16)
    else: tuft(bx - .3, by - .3, 0, weed(), 34, .8); tuft(bx + 1.0, by, 0, weed(), 30, .7); vine([(bx - 1.5, by - .7, .1), (bx - 1.1, by - .3, .5), (bx - .4, by + .1, .6), (bx + .2, by + .1, .56)], ivym(), dens=26, size=.2, spread=.12, out=(.3, -.4, 1)); rubble(bx + 1.5, by - .1, 0, 7, .3, stone(), .25)
# ================================================================ room 2: the tea room
def teacup(x, y, z, s, m, tea=True, a=0.0, rot=None):
    g_ = gold()
    with made() as g:
        lathe([(.03, .0), (.09, .006), (.155, .03), (.158, .036), (.09, .016), (.001, .012)], m, 0, 0, 0, 32); sweep(ringp(0, 0, .033, .150, 32), [(0, 0), (.009, 0), (.009, .007), (0, .007)], g_, closed=True); lathe([(.035, .014), (.038, .026)] + spl([(.045, .03), (.082, .06), (.095, .105), (.108, .13)], 5) + [(.102, .13), (.085, .08), (.001, .05)], m, 0, 0, 0, 32); tube([(.09, 0, .11), (.145, 0, .115), (.14, 0, .065), (.083, 0, .055)], .009, g_, 6, 8); sweep(ringp(0, 0, .127, .1, 32), [(0, 0), (.01, 0), (.01, .008), (0, .008)], g_, closed=True)
        if tea: lathe([(.094, .112), (.001, .113)], M('#B5571E', '#D67A2E', .05, coat=1, bump=0, age='none', ao=0), 0, 0, 0, 24, cap=False)
    group(g.o, (x, y, z), rot or (0, 0, a), s)
def teapot(x, y, z, s, m, a=0.0):
    with made() as g:
        lathe([(.11, 0), (.12, .015), (.09, .03)] + spl([(.09, .03), (.19, .11), (.205, .2), (.14, .30), (.095, .325)], 7) + [(.105, .335), (.10, .345)], m, 0, 0, 0, 40); lathe(spl([(.10, .345), (.085, .385), (.03, .41)], 5) + [(.02, .42)], m, 0, 0, 0, 32); ball(0, 0, .445, .03, gold(), seg=14); sweep(ringp(0, 0, .335, .098, 32), sc_(TORUS, .08), gold(), closed=True); tube([(.17, 0, .13), (.27, 0, .17), (.30, 0, .27), (.36, 0, .33)], .034, m, 6, 12, taper=lambda t: 1.25 - .6 * t); tube([(-.17, 0, .26), (-.30, 0, .30), (-.32, 0, .17), (-.18, 0, .10)], .019, gold(), 7, 8)
        [starfish(.205 * math.cos(q), .205 * math.sin(q), .175, .05, gold(), (math.cos(q), math.sin(q), .1)) for q in (-P / 2, P / 2)]
    group(g.o, (x, y, z), (0, 0, a), s)
def plate(x, y, z, r, m, rot=(0, 0, 0)): 
    with made() as g: lathe([(r * .5, 0), (r * .55, .008), (r * .95, .03), (r, .042), (r * .94, .04), (r * .55, .018), (.001, .016)], m, 0, 0, 0, 36); sweep(ringp(0, 0, .036, r * .955, 36), [(0, 0), (.011, 0), (.011, .008), (0, .008)], gold(), closed=True)
    group(g.o, (x, y, z), rot)
def sweets(x, y, z, r, k, n=6, s=1.0):
    'Cakes round a plate: 0 macarons, 1 berry tarts, 2 little iced cakes.'
    pc = ('#F58FB0', '#8FD8B8', '#FFD25E', '#B99AE8')
    for i in range(n):
        a = T * i / n + k; X_, Y_ = x + r * math.cos(a), y + r * math.sin(a)
        if k == 0: c = M(pc[i % 4], pc[i % 4], .6, bump=.1, bs=60, age='none', sub=.1); [ball(X_, Y_, z + h, .055 * s, c, (1, 1, .5), 18) for h in (.02 * s, .062 * s)]; lathe([(.05 * s, .032 * s), (.05 * s, .05 * s)], M('#FFF6E6', None, .6, bump=0, age='none'), X_, Y_, z, 18)
        elif k == 1: lathe([(.045 * s, 0), (.065 * s, .04 * s), (.055 * s, .04 * s)], M('#D99A50', '#F0BE78', .7, bump=.2, bs=40, age='none'), X_, Y_, z, 14); ball(X_, Y_, z + .04 * s, .052 * s, M('#FFF6E6', None, .5, bump=0, age='none'), (1, 1, .5), 14); lathe(spl([(.001, 0), (.018, .012), (.030, .04), (.012, .056), (.001, .058)], 4), M('#E8243C', '#FF4A58', .2, coat=1, bump=.25, bs=90, age='none'), X_, Y_, z + .05 * s, 14)
        else: c = M(pc[(i + 1) % 4], '#FFFFFF', .4, coat=.4, bump=0, age='none'); lathe([(.04 * s, 0), (.055 * s, .055 * s)], M('#C8553A', '#E27A4F', .7, bump=0, age='none'), X_, Y_, z, 14); [ball(X_, Y_, z + h * s, q * s, c, (1, 1, .7), 16) for h, q in ((.065, .058), (.095, .042), (.12, .024))]; ball(X_, Y_, z + .142 * s, .014 * s, M('#E8243C', None, .2, coat=1, bump=0, age='none'), seg=10)
def cakestand(x, y, z, s=1.0):
    m = M('#FFFFFF', '#FFF3E8', .15, coat=1, bump=0, age='tile'); g_ = gold(); rod((x, y, z), (x, y, z + .78 * s), .012 * s, g_); tube([(x, y - .0, z + .78 * s)] + [(x + .05 * s * math.sin(a), y, z + .83 * s - .05 * s * math.cos(a)) for a in [T * i / 10 for i in range(1, 10)]] + [(x, y, z + .78 * s)], .009 * s, g_, 2, 8); lathe([(.12 * s, 0), (.12 * s, .015), (.02, .05 * s)], m, x, y, z, 24)
    for h, r, k, n in ((.07, .30, 2, 7), (.34, .23, 1, 6), (.58, .16, 0, 5)): plate(x, y, z + h * s, r * s, m); sweets(x, y, z + h * s + .02, r * s * .70, k, n, s * 1.15)
def armchair(vel, frame_m, stuffing=False):
    'A tub chair with a shell of padded ribs, facing -y, 1.2 wide.'
    N = 13; rx, ry = .56, .48; tops = []; pip_ = gold()
    for i in range(N):
        t = i / (N - 1) * 2 - 1; ph = t * 1.95; h = .30 + .62 * max(0, math.cos(ph * .62)) ** 1.1; x, y = rx * math.sin(ph), ry * math.cos(ph) * .95; w = .128
        if stuffing and i in (4, 5): 
            [ball(x + S.R.gauss(0, .04), y - .04 + S.R.gauss(0, .04), .5 + S.R.uniform(0, .25), .07, M('#E8DFC8', '#FFFBEF', .95, bump=.6, bs=30, age='none'), seg=10) for _ in range(7)]; tops.append((x, y, .42 + h * .7)); continue
        o = lathe(spl([(.001, 0), (w * .55, .02), (w * .60, h * .4), (w * .74, h * .8), (w * .55, h * .97), (.001, h)], 6), vel, seg=20); o.matrix_basis = X((x * .97, y * .97, .42), (-.16 * math.cos(ph), .16 * math.sin(ph), 0)) @ X((0, 0, 0), (0, 0, -ph), (1, .85, 1)); tops.append((x * .97 + .16 * math.sin(ph) * h, y * .97 + .16 * math.cos(ph) * h, .42 + h * .985))
    back = lambda u, v: (lambda ph, h: ((rx + .055 + .16 * h * v) * math.sin(ph), (ry * .95 + .055 + .16 * h * v) * math.cos(ph), .36 + (h + .04) * v))((u * 2 - 1) * 1.98, .30 + .62 * max(0, math.cos((u * 2 - 1) * 1.95 * .62)) ** 1.1); grid(back, 40, 8, vel); tube([(a * 1.03, b * 1.03, c + .01) for a, b, c in tops], .022, pip_, 4, 8)
    seat = [(rx * 1.02 * math.sin(a) * (1.0), (ry * 1.0) * math.cos(a) if math.cos(a) > 0 else -.52 * abs(math.cos(a)) ** .5) for a in [T * i / 48 for i in range(48)]]; b = slab(seat, vel, .22, (), .06, (0, 0, .34), (0, 0, 0)); c = slab([(p * .90, q * .90 - .02) for p, q in seat], vel, .16, (), .075, (0, 0, .50), (0, 0, 0)); tube([(p * 1.0, q * 1.0, .245) for p, q in seat[::2]], .02, pip_, 2, 8, True)
    for x, y in ((-.42, -.36), (.42, -.36), (-.38, .3), (.38, .3)): lathe([(.045, .24), (.06, .22), (.035, .19)] + spl([(.035, .19), (.055, .14), (.03, .06)], 4) + [(.02, .03), (.032, .0)], frame_m, x, y, 0, 16)
def china_cabinet():
    'Faces -y, 2.3 wide, 5.3 tall, foot at z = 0.'
    r_ = ru(); w = M('#0F7F88', '#1BA3A2', .32, coat=.7, kind='woodv', bump=.05, sc=1.2, age='wood'); g_ = gold(); tr = M('#FFF0D8', '#FFE2B8', .4, coat=.4, bump=.03, age='wood'); W = 2.3; box(0, .3, .1, W + .1, .72, .2, w, .04); box(0, .3, .95, W, .62, 1.5, w, .04); box(0, .27, 1.76, W + .16, .78, .12, tr, .035)
    for s in (-1, 1):
        x = s * .56; sweep([(x - .44, -.015, .36), (x + .44, -.015, .36), (x + .44, -.015, 1.58), (x - .44, -.015, 1.58)][::-1], sc_(TORUS, .4, .3), g_, (0, -1, 0), True)
        if r_ and s == 1: continue
        slab(rect(x - .36, .44, x + .36, 1.5), M('#17929B', '#2FB8B4', .3, coat=.7, bump=.03, age='wood'), .05, (), .02, (0, -.01, 0)); starfish(x, -.045, .97, .24, g_, (0, -1, 0)); ball(x - s * .40, -.05, .98, .035, g_, seg=12)
    top = 4.35; pts = [(-W / 2 + .04, 1.82)] + [(-W / 2 + .04, top)] + [((W / 2 - .04) * math.sin(-P / 2 + P * i / 24), top + .62 * math.cos(-P / 2 + P * i / 24) ** .8 if 0 < i < 24 else top) for i in range(1, 24)] + [(W / 2 - .04, top), (W / 2 - .04, 1.82)]; hole = [(-W / 2 + .2, 1.98)] + [(-W / 2 + .2, top - .02)] + [((W / 2 - .2) * math.sin(-P / 2 + P * i / 24), top - .02 + .48 * math.cos(-P / 2 + P * i / 24) ** .8) for i in range(1, 24)] + [(W / 2 - .2, top - .02), (W / 2 - .2, 1.98)]
    slab(pts, w, .12, [hole], .025, (0, .12, 0)); slab(pts, M('#FFC9AE', '#FFDCC6', .7, age='wood'), .06, (), .01, (0, .60, 0)); [box(s * (W / 2 - .06), .36, 3.1, .08, .5, 2.55, w, .015) for s in (-1, 1)]; sweep(up3(pts[1:-1], .05), sc_(CORN, .42), tr, (0, -1, 0)); tube(up3(hole, .045), .02, g_, 1, 8, True); box(-.0, .06, 3.15, .055, .05, 2.4, w, .015)
    with made() as q: shell(.85, .62, M(CORAL, CORAL2, .3, coat=.7, bump=0, age='tile'), g_)
    group(q.o, (0, .12, top + .55)); wh = M('#FFFFFF', '#F2FBFF', .12, coat=1, bump=0, age='tile'); bl = M('#2C7FC4', '#4FA6E0', .12, coat=1, bump=0, age='tile'); pk = M('#F58FB0', '#FFB4C8', .12, coat=1, bump=0, age='tile'); mt_ = M('#3FBFA8', '#7ADBC4', .12, coat=1, bump=0, age='tile'); R = S.R
    for j, z in enumerate((1.98, 2.62, 3.26, 3.9)):
        tilt = (0, .12, 0) if r_ and j == 2 else (0, 0, 0); box(0, .36, z - .02, W - .3, .44, .05, tr, .01, tilt)
        if r_ and j in (2,): continue
        for i in range(4):
            x = -.75 + i * .5
            if r_ and R.random() < .55: continue
            c = (wh, bl, pk, mt_)[(i + j) % 4]
            if j in (1, 3): plate(x, .50, z + .235, .23, c, (P / 2 - .22, 0, 0)); 
            elif j == 0: teapot(x, .34, z + .01, .92, c, .4) if i % 2 == 0 else [teacup(x, .3, z + .01, 1.25, c, False, .5), teacup(x, .3, z + .19, 1.1, c, False, .9)]
            else: (lathe([(.07, 0)] + spl([(.07, 0), (.14, .14), (.12, .28), (.05, .36), (.08, .42)], 6), c, x, .36, z, 28), blooms([(x + R.gauss(0, .06), .32 + R.gauss(0, .05), z + .46 + R.uniform(0, .07)) for _ in range(6)], mari(), .13)) if i % 2 else teacup(x, .3, z + .01, 1.5, c, False, .3)
    if not r_: lamp(0, .1, 4.2, 9, '#FFD9A0', .15); lamp(0, .1, 2.9, 7, '#FFD9A0', .15); teapot(-.55, .2, 1.83, 1.0, M('#F5B21E', '#FFD25E', .15, coat=1, bump=0), .5)
    else: [plate(R.uniform(-.8, .8), -.3 - R.random() * .6, .03, .2, c, (R.uniform(-.1, .5), R.uniform(-.2, .3), 0)) for c in (wh, bl, pk)]; [kelp(x, .02, 5.0 - abs(x) * .4, L, kelpm(), .12) for x, L in ((-.8, 1.3), (-.5, .8), (.7, 1.0))]
def tea_room():
    R = S.R; r_ = ru(); cam = (-6.6, -12.4, 7.9); camera(cam, (.22, .1, 2.62), 46); X0, X1, Y1, H = -4.3, 4.3, 3.3, 10.5
    if not r_: skyw([(-1, '#C98A6A'), (-.02, '#FFF1DC'), (.08, '#D4F0F5'), (.4, '#6CC6EC'), (1, '#FFE9D6')], .85, 1.05); sun('#FFCB88', 9.0, (.30, .62, .47), 1.0); area(-7, -9, 9, 5, 980, '#FFDDB8', (0, 0, 2)); area(9, -9, 6, 6, 200, '#8FE8E0', (0, 0, 2))
    else: skyw([(-1, '#5A6A66'), (-.02, '#DDE2D4'), (.08, '#B4C8C8'), (.4, '#7FA0AC'), (1, '#A9BFC0')], .85, .9); sun('#F3E8CE', 5.5, (.30, .62, .47), 2.0); area(-7, -9, 9, 5, 700, '#E6E6DA', (0, 0, 2)); area(9, -9, 6, 6, 160, '#7FC8C4', (0, 0, 2))
    tr = M('#FFF4E2', '#FFE8CC', .42, coat=.35, bump=.04, ao=.8); g_ = gold(); wal = lambda pl: M('#ffffff', '#FFF4EA', .75, bump=.05, img=('wallp', pl, .9, .9, 0, 0), ao=.6)
    part(0); hole = door(3.7, .95, 4.35, x=-.35, n=60); hx_ = -.35; slab([(X0, 0), (X1, 0), (X1, H), (X0, H)], wal('xz'), .3, [hole], .01, (0, Y1 + .15, 0)); box(X1 + .15, -2.8, H / 2, .3, 12.4, H, wal('yz'), 0)
    if r_:                                                                                           # plaster and brick where the paper has gone, curls of torn paper
        bk = M('#B9775A', '#D29A78', .9, blk=(.42, .16, '#8A7A68'), plane='xz'); bk2 = M('#B9775A', '#D29A78', .9, blk=(.42, .16, '#8A7A68'), plane='yz'); pl = M('#D9C7AE', '#E9DCC8', .9); blob = lambda cx, cz, q, sd, n=40: [(cx + q * (1 + .45 * noise.noise(Vector((math.cos(T * i / n) * 1.3, math.sin(T * i / n) * 1.3, sd)))) * math.cos(T * i / n), cz + q * 1.25 * (1 + .45 * noise.noise(Vector((math.cos(T * i / n) * 1.3, math.sin(T * i / n) * 1.3, sd)))) * math.sin(T * i / n)) for i in range(n)]
        for cx, cz, q, sd in ((-3.5, 5.4, .75, 1), (3.0, 5.9, .8, 2), (2.9, 2.6, .45, 7)): slab(blob(cx, cz, q, sd), pl, .02, (), .004, (0, Y1 - .005, 0)); slab(blob(cx, cz, q * .68, sd), bk, .02, (), .004, (0, Y1 - .02, 0)); grid(lambda u, v, cx=cx, cz=cz, q=q: (cx - q * .6 + u * q * .9, Y1 - .03 - .32 * q * (v ** 1.6) - .05 * math.sin(u * 3), cz + q * 1.1 - v * q * 1.1 + .35 * q * v ** 3), 12, 14, wal('xz'))
        for cy, cz, q, sd in ((-2.0, 5.6, .95, 4), (-4.0, 3.2, .6, 5)): o = slab(blob(cy, cz, q, sd), pl, .02, (), .004, (X1 - .005, 0, 0), (P / 2, 0, P / 2)); o = slab(blob(cy, cz, q * .68, sd), bk2, .02, (), .004, (X1 - .02, 0, 0), (P / 2, 0, P / 2))
    dz = 1.55
    for x0, x1 in ((X0, -2.55), (1.85, X1)):                                                          # white panelling, back
        slab([(x0, 0), (x1, 0), (x1, dz), (x0, dz)], tr, .08, (), .01, (0, Y1 - .03, 0)); n = max(1, round((x1 - x0) / .95)); w = (x1 - x0) / n; [sweep([(x0 + w * i + .13, Y1 - .07, .42), (x0 + w * (i + 1) - .13, Y1 - .07, .42), (x0 + w * (i + 1) - .13, Y1 - .07, 1.35), (x0 + w * i + .13, Y1 - .07, 1.35)][::-1], sc_(TORUS, .4, .28), tr, (0, -1, 0), True) for i in range(n)]
        cornice(x0, x1, Y1 - .05, dz - .04, .42, tr); cornice(x0, x1, Y1 - .05, 0, .5, tr, [(0, 0), (.16, 0), (.16, .34), (.12, .40), (.06, .44), (.04, .5), (0, .5)])
    side = []                                                                                        # the same on the right wall
    with made() as g:
        L = 9.0; slab([(0, 0), (L, 0), (L, dz), (0, dz)], tr, .08, (), .01, (0, -.03, 0)); n = 9; w = L / n; [sweep([(w * i + .13, -.07, .42), (w * (i + 1) - .13, -.07, .42), (w * (i + 1) - .13, -.07, 1.35), (w * i + .13, -.07, 1.35)][::-1], sc_(TORUS, .4, .28), tr, (0, -1, 0), True) for i in range(n)]; cornice(0, L, -.05, dz - .04, .42, tr); cornice(0, L, -.05, 0, .5, tr, [(0, 0), (.16, 0), (.16, .34), (.12, .40), (.06, .44), (.04, .5), (0, .5)])
        cornice(0, L, 0, 7.35, 1.5, tr); [box(.2 + i * .36, -.26, 7.42, .17, .26, .16, tr, .03) for i in range(25)]; cornice(0, L, 0, 6.95, .35, g_, TORUS); box(L / 2, -.02, 7.2, L, .04, .36, M(TEAL, TEAL2, .4, coat=.3), 0); [starfish(.45 + i * .9, -.05, 7.2, .14, g_, (0, -1, 0)) for i in range(10)]
    group(g.o, (X1, Y1, 0), (0, 0, -P / 2))
    cornice(X0, X1, Y1, 7.35, 1.5, tr); [box(X0 + .2 + i * .36, Y1 - .26, 7.42, .17, .26, .16, tr, .03) for i in range(24)]; cornice(X0, X1, Y1, 6.95, .35, g_, TORUS); box(0, Y1 - .02, 7.2, X1 - X0, .04, .36, M(TEAL, TEAL2, .4, coat=.3), 0); [starfish(X0 + .45 + i * .9, Y1 - .05, 7.2, .14, g_, (0, -1, 0)) for i in range(10)]
    # portrait of a ship and a mirror on the right wall, sconces
    with made() as g:
        o_ = [(.62 * math.cos(T * i / 60), .82 * math.sin(T * i / 60)) for i in range(60)]; slab(o_, M('#9FE0E8', '#DDF8F6', .1, bump=0, age='tile') if not r_ else M('#7E9494', '#A6B8B2', .35, bump=0, age='tile'), .04, (), .008, (0, .0, 0)); sweep([(a, 0, b) for a, b in o_][::-1], sc_(CORN, .62), g_, (0, -1, 0), True)
        if not r_:
            with made() as q: shell(.6, .42, M(CORAL, CORAL2, .3, coat=.7, bump=0), g_)
            group(q.o, (0, -.05, .84))
    group(g.o, (X1 - .03, -2.35, 4.1), (0, 0, -P / 2) if not r_ else (0, .22, -P / 2))
    def sconce():
        lathe([(.12, 0), (.10, .03), (.001, .05)], g_, 0, 0, 0, 20, rot=(P / 2, 0, 0)); 
        for s in (-1, 1):
            tube([(0, -.04, 0), (s * .12, -.16, -.08), (s * .24, -.2, .02), (s * .24, -.2, .1)], .016, g_, 7, 8); lathe([(.05, 0), (.07, .03), (.03, .03)], g_, s * .24, -.2, .1, 16); rod((s * .24, -.2, .12), (s * .24, -.2, .28), .02, M('#FFF6E0', None, .5, bump=0, age='none'))
            if not r_: lathe([(.15, .22), (.10, .46)], M('#FFE2B0', '#FFD08A', .7, glow=1.3, bump=0, age='none', ao=0), s * .24, -.2, .1, 24, cap=False)
        if not r_: lamp(0, -.35, .4, 24, '#FFC98A', .15)
    for loc, a in (((3.15, Y1 - .02, 4.3), 0), ((X1 - .02, -4.1, 4.3), -P / 2)):
        with made() as g: sconce()
        group(g.o, loc, (0, 0, a))
    # window, seat and sea
    part(1); sea(6, 260, -5, '#35D6CA', '#1580BE') if not r_ else sea(6, 260, -5, '#5A9E96', '#466F82', sparkle=.1); cm = cloudm('#FFFFFF', '#BFE2F0') if not r_ else cloudm('#CDD4CE', '#8299A0', .9); [cloud(x, y, z, w, cm, s) for x, y, z, w, s in ((14, 90, -1, 34, 2), (50, 110, 2, 40, 3), (30, 120, 11, 36, 6))]; lathe([(9, -6), (8.2, -4), (6, -1.6), (3, .2), (.01, .6)], leafm('#4E9A52', '#86C05A', 0) if not r_ else M('#6C8460', '#7E9168', .9, age='none'), 34, 74, 0, 40, wob=.35)
    lathe([(5, -5.2), (4.2, -4.4), (2.6, -3.7), (.01, -3.2)], leafm('#4E9A52', '#86C05A', 0) if not r_ else M('#6C8460', '#7E9168', .9, age='none'), 11.5, 40, 0, 40, wob=.35); lathe([(5.6, -5.0), (5.2, -4.85), (.01, -4.8)], M('#F1DDA8', '#FFEFC8', .9, age='none'), 11.5, 39.5, 0, 40, wob=.3)
    if not r_:
        lathe([(.75, -3.8), (.5, -.2)], M('#FFFFFF', '#FFF1E0', .5), 12.2, 40, 0, 24); [lathe([(.75 - .069 * h - .0, -3.8 + h), (.75 - .069 * (h + .8), -3.0 + h)], M(CORAL, CORAL2, .5), 12.2, 40, 0, 24, cap=False).__setattr__('scale', (1.03, 1.03, 1)) for h in (.6, 2.2)]; lathe([(.7, -.2), (.7, 0), (.42, 0), (.42, .6), (.62, .62), (.001, 1.2)], M(TEAL, TEAL2, .4), 12.2, 40, 0, 24)
        for x, y, q in ((7.2, 24, .62), (17, 45, 1.0)):
            box(x, y, -4.8, 3.2 * q, 1 * q, .8 * q, M('#B5482E', '#D8653C', .5), .3); grid(lambda u, v, x=x, y=y, s=q: (x + .15 * s + 1.7 * s * u * (1 - v), y - .5 * s * math.sin(P * u) * (1 - v), -4.2 + 4.3 * s * v), 10, 10, M('#FFFFFF', '#FFF1DC', .8, clear=.4, bump=0)); grid(lambda u, v, x=x, y=y, s=q: (x - .1 * s - 1.2 * s * u * (1 - v), y - .4 * s * math.sin(P * u) * (1 - v), -4.1 + 3.6 * s * v), 10, 10, M('#F5B21E', '#FFD25E', .8, clear=.4, bump=0))
    wf = M('#FFF6E6', '#FFEBD0', .38, coat=.5, bump=.03, age='wood'); wx = hx_; inh = door(3.3, 1.12, 4.35, x=wx, n=60); slab(door(3.78, .92, 4.35, x=wx, n=60), wf, .36, [inh], .04, (0, Y1 + .06, 0)); sweep(up3(door(3.86, .95, 4.35, x=wx, n=60), Y1 - .02), sc_(CORN, .5), wf, (0, -1, 0)); y = Y1 + .06
    for i, x in enumerate((-.55, .55)): box(wx + x, y, 2.75, .07, .09, 3.3, wf, .02)
    for z in (2.15, 3.25, 4.35): box(wx, y, z, 3.3, .085, .07 if z < 4.3 else .11, wf, .02)
    if not r_: [rod((wx, y, 4.35), (wx + 1.65 * math.cos(a), y, 4.35 + 1.65 * math.sin(a)), .032, wf, seg=8) for a in [P * i / 6 for i in range(1, 6)]]
    else: [rod((wx, y, 4.35), (wx + 1.65 * math.cos(a), y, 4.35 + 1.65 * math.sin(a)), .032, wf, seg=8) for a in [P * i / 6 for i in (1, 2, 5)]]
    tube([(wx + .62 * math.cos(P * i / 20), y, 4.35 + .62 * math.sin(P * i / 20)) for i in range(21)], .035, wf, 1, 8); lathe([(.30, 0), (.26, .06), (.001, .07)], g_, wx, y - .02, 4.38, 32, rot=(P / 2, 0, 0))
    if r_:                                                                                           # jagged glass
        gm = glassm('#CFE6E4', .05); [slab([(x0, z0), (x0 + a, z0), (x0 + b, z0 + c), (x0, z0 + d)], gm, .01, (), .001, (0, y, 0)) for x0, z0, a, b, c, d in ((wx - 1.62, 1.15, .9, .3, .5, .9), (wx - .5, 1.15, .7, .5, .3, .7), (wx + .62, 2.2, .9, .4, .5, .8), (wx - 1.62, 3.3, .5, .3, .6, .9))]
    sb = .62; box(wx, Y1 - sb / 2 - .05, .48, 3.75, sb + .1, .96, tr, .03); [sweep([(wx - 1.8 + i * .9 + .1, Y1 - sb - .1, .16), (wx - .9 + i * .9 - .1, Y1 - sb - .1, .16), (wx - .9 + i * .9 - .1, Y1 - sb - .1, .82), (wx - 1.8 + i * .9 + .1, Y1 - sb - .1, .82)][::-1], sc_(TORUS, .4, .28), g_, (0, -1, 0), True) for i in range(4)]; box(wx, Y1 - sb / 2 - .08, .98, 3.85, sb + .2, .08, tr, .03)
    if not r_:
        cushion(wx, Y1 - sb / 2 - .06, 1.12, 3.65, sb, .24, velvet(TEAL, TEAL2), pipe=g_, q=9)
        for x, c1, c2, a, z in ((-1.5, '#F5B21E', '#FFD25E', .35, .42), (-1.12, CORAL, CORAL2, .1, .36), (1.5, CORAL, CORAL2, -.35, .42), (1.1, '#FFF1D8', '#FFFFFF', -.05, .36)): cushion(wx + x, Y1 - .26, 1.2 + z * .55, z * 1.35, z * 1.35, .2, velvet(c1, c2), (1.25, 0, a), g_)
        cat(wx + .15, Y1 - .36, 1.21, 1.0, .1); box(wx - .55, Y1 - .42, 1.25, .3, .22, .05, M(CORAL, CORAL2, .5), .01, (0, 0, .3)); box(wx - .55, Y1 - .42, 1.295, .28, .2, .035, M('#FFF6E0', None, .8, bump=0), .005, (0, 0, .5))
    else: bed(wx - 1.8, Y1 - .6, wx + 1.8, Y1 - .1, 1.0, weed(), 40, .4); box(wx - .4, Y1 - sb / 2 - .06, 1.08, 2.6, sb * .9, .12, M('#6A8A84', '#8AA49A', .9, age='cloth'), .05, (0, .03, .05)); rubble(wx + .9, Y1 - .5, 1.02, 5, .2, tr, .25); starfish(wx + .2, Y1 - .62, 1.17, .16, M('#FF8A4A', '#FFB070', .6, age='none'))
    # curtains
    part(2); cv = velvet('#E8452F', '#FF7A56') if not r_ else velvet('#C8503C', '#D9745A'); yc = Y1 - .34; zt = 6.62; ln = M('#FFF3DC', '#FFE0B4', .8, sheen=.4, bump=.03, bs=80, age='cloth'); rod((wx - 2.75, yc + .02, zt), (wx + 2.75, yc + .02, zt), .05, g_); [finial(0, 0, 0, .42).__setattr__('matrix_basis', X((wx + s * 2.72, yc + .02, zt), (0, s * P / 2, 0))) for s in (-1, 1)]
    for s in (-1, 1):
        if r_ and s == 1: drape(wx + 1.0, wx + 2.6, yc, zt, .9, cv, 6, .10, None, 3); continue
        x0, x1 = (wx - 2.62, wx - .80) if s < 0 else (wx + .80, wx + 2.62); drape(x0, x1, yc, zt, .06, cv, 7, .12, (.60, .26), 1 + s, side='l' if s < 0 else 'r'); xx = x0 + .27 if s < 0 else x1 - .27; zt_ = zt - (zt - .06) * .60
        if not r_: tube(ringp(0, 0, 0, .29, 20), .035, g_, 1, 8, True).matrix_basis = X((xx, yc, zt_), (.12, s * .25, 0), (1.05, .62, 1)); lathe([(.05, 0), (.075, .06), (.05, .1), (.09, .16), (.11, .42), (.001, .43)], g_, xx + s * -.18, yc - .24, zt_ - .5, 16)
    if not r_:
        [drape(wx + a, wx + b, Y1 - .16, zt - .1, .98 if False else 1.0, M('#FFFDF6', '#FFFFFF', .8, clear=.75, bump=0, ao=0, age='cloth'), 9, .05, None, 7) for a, b in ((-1.75, -1.2), (1.2, 1.75))]; [swag(wx + a, wx + b, yc - .05, zt + .08, d, cv, 5, .06) for a, b, d in ((-2.62, -.80, .78), (.80, 2.62, .78), (-1.0, 1.0, .95))]
        for a, b, d in ((-2.62, -.80, .78), (.80, 2.62, .78), (-1.0, 1.0, .95)): tube([(wx + a + (b - a) * u, yc - .05 - (.05 + .14 * (1 - abs(2 * u - 1) ** 2.1)) - .02, zt + .08 - .10 * abs(2 * u - 1) ** 2.1 - d * (1 - abs(2 * u - 1) ** 2.1) - .03) for u in [i / 24 for i in range(25)]], .03, g_, 1, 8)
        for x in (-2.62, -.9, .9, 2.62): drape(wx + x - .16, wx + x + .16, yc - .20, zt + .1, zt - 1.25, cv, 3, .05, None, 9)
    else: swag(wx - 2.62, wx - .8, yc - .05, zt + .08, .9, cv, 5, .06); [kelp(wx + x, yc - .06, zt, L, kelpm(), .13) for x, L in ((-.3, 1.1), (.1, .7), (.5, 1.4))]
    box(wx, yc - .06, zt + .22, 5.6, .42, .26, wf, .05); cornice(wx - 2.85, wx + 2.85, yc - .25, zt + .30, .5, g_)
    if not r_:
        with made() as q: shell(1.1, .8, M('#FFE9CC', '#FFF6E4', .35, coat=.5, bump=0), g_, 9)
        group(q.o, (wx, yc - .22, zt + .36))
    part(3)
    with made() as g: china_cabinet()
    group(g.o, (X1 - .65, .75, 0) if not r_ else (X1 - .72, .75, .03), (0, 0, -P / 2) if not r_ else (0, -.045, -P / 2)); part(3)
    # table, cloth and tea
    part(4); tx, ty, tz = -.35, -1.35, 1.12; cl = M('#FFFDF6', '#FFF2E0', .8, sheen=.3, bump=.04, bs=90, age='cloth'); tq = 1.02
    def cloth(q0, L, folds, amp, ph=0): return lambda u, v: (lambda a, t: ((q0 + .02 + (t * .16 + amp * t * math.sin(a * folds + ph))) * math.cos(a), (q0 + .02 + (t * .16 + amp * t * math.sin(a * folds + ph))) * math.sin(a), -L * t))(u * T, v)
    if not r_:
        with made() as g:
            grid(cloth(tq, 1.08, 15, .06), 240, 14, M('#EE6A50', '#FF8A6A', .8, sheen=.4, bump=.04, bs=90, age='cloth')); lathe([(tq + .02, 0), (.001, .0)], cl, 0, 0, .012, 64, cap=False)
            sq = lambda u, v: (lambda a, t: (lambda L: ((tq + .035 + t * .13 + .05 * t * math.sin(a * 15 + .2)) * math.cos(a), (tq + .035 + t * .13 + .05 * t * math.sin(a * 15 + .2)) * math.sin(a), .014 - L * t))(.34 + .22 * abs(math.cos(a * 4)) ** 1.5))(u * T, v); grid(sq, 240, 8, cl); tube([sq(i / 240, 1) for i in range(240)], .016, g_, 1, 6, True)
        group(g.o, (tx, ty, tz)); wh = M('#FFFFFF', '#FFF3EA', .12, coat=1, bump=0); mint = M('#3FBFA8', '#7ADBC4', .12, coat=1, bump=0); pk = M('#F58FB0', '#FFB4C8', .12, coat=1, bump=0); z = tz + .02
        cakestand(tx + .1, ty + .22, z, 1.25); teapot(tx - .42, ty - .05, z, 1.35, mint, 2.6); [teacup(tx + a, ty + b, z, 1.35, m, True, c) for a, b, m, c in ((-.18, -.62, wh, -.6), (.62, -.42, pk, .4), (-.72, -.48, pk, 2.4))]; lathe([(.05, 0)] + spl([(.05, 0), (.09, .08), (.05, .16), (.07, .2)], 5), M(TEAL, TEAL2, .1, coat=1, bump=0), tx + .62, ty + .28, z, 24); blooms([(tx + .62 + R.gauss(0, .07), ty + .26 + R.gauss(0, .06), z + .3 + R.uniform(-.03, .08)) for _ in range(9)], mari(), .2); bush((tx + .62, ty + .28, z + .24), .11, leafm(), 40, .13)
        plate(tx + .22, ty - .62, z, .17, wh); [box(tx + .22 + x, ty - .62 + y, z + .07, .15, .09, .05, M('#E2A860', '#F5CF92', .8, bump=.2, bs=40, age='none'), .02, (0, 0, a)) for x, y, a in ((-.04, 0, .3), (.05, .02, 1.2))]
        # the tea trolley
        qx, qy = 2.35, -3.35
        with made() as g:
            fr = gold(); [box(0, 0, z_, 1.25, .72, .05, M(TEAL, TEAL2, .25, coat=.8), .02) for z_ in (.42, 1.0)]; [tube([(x * .60, y * .34, z_ + .13) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] , .016, fr, 1, 8, True) for z_ in (.42, 1.0)]; [tube([(x * .60, y * .34, .16), (x * .60, y * .34, 1.13)], .022, fr, 1, 10) for x in (-1, 1) for y in (-1, 1)]; [(ring_(x * .60, y * .38, .16, .15, .02, fr), [rod((x * .60, y * .38, .16), (x * .60 + .14 * math.cos(a), y * .38, .16 + .14 * math.sin(a)), .008, fr, seg=6) for a in [T * i / 8 for i in range(8)]]) for x in (-1, 1) for y in (-1, 1)]; tube([(-.60, -.34, 1.1), (-.82, -.34, 1.28), (-.82, .34, 1.28), (-.60, .34, 1.1)], .022, fr, 4, 8)
            lathe([(.28, 0), (.28, .24), (.27, .25)], M('#FFF6E6', '#FFE6D0', .5, bump=.03, age='none', sub=.1), .22, 0, 1.06, 40); sweep(ringp(.22, 0, 1.24, .27, 40), sc_(TORUS, .32), M('#F58FB0', '#FFB4C8', .4, bump=0, age='none'), closed=True); lathe([(.19, 0), (.19, .20), (.18, .21)], M('#F58FB0', '#FFB4C8', .4, bump=0, age='none', sub=.1), .22, 0, 1.31, 40); [ball(.22 + .15 * math.cos(a), .15 * math.sin(a), 1.55, .038, M('#E8243C', '#FF4A58', .15, coat=1, bump=0, age='none'), seg=12) for a in [T * i / 8 for i in range(8)]]; [ball(.22 + .275 * math.cos(a), .275 * math.sin(a), 1.10, .032, M('#FFD25E', None, .4, bump=0, age='none'), seg=10) for a in [T * i / 18 for i in range(18)]]; blooms([(.22, 0, 1.56)], mari(), .3, tilt=.1); plate(.22, 0, 1.03, .36, wh); teapot(-.35, .02, 1.03, .85, pk, 2.4); [teacup(x, y, .45, 1.1, m, False, .4) for x, y, m in ((-.4, -.1, mint), (-.05, -.12, wh), (.32, -.1, pk))]
        group(g.o, (qx, qy, 0), (0, 0, .32), 1.12)
    else:
        with made() as g:
            wd = M('#7A5232', '#A8835A', .7, kind='wood', plane='xy', age='wood'); lathe([(tq, 0), (tq + .03, .03), (tq, .07)], wd, 0, 0, 0, 64); lathe([(.36, -1.08), (.34, -1.02), (.12, -.95)] + spl([(.10, -.9), (.16, -.6), (.08, -.35), (.14, -.06)], 5) + [(.2, 0)], wd, 0, 0, 0, 28)
            grid(lambda u, v: (lambda a, t: ((tq + .03 + t * .13 + .06 * t * math.sin(a * 14)) * math.cos(a), (tq + .03 + t * .13 + .06 * t * math.sin(a * 14)) * math.sin(a), .08 - (.55 + .4 * math.sin(a * 2.2)) * t))(u * 3.3 + 2.2, v), 130, 10, M('#D9CDB4', '#EADFCB', .9, age='cloth')); lathe([(tq * .8, .078), (.001, .079)], M('#D9CDB4', '#EADFCB', .9, age='cloth'), 0, 0, 0, 40, cap=False, wob=.4)
        group(g.o, (tx, ty, 1.10), (.09, -.13, 0)); wh = M('#FFFFFF', '#EDF2F0', .2, coat=.8, bump=0, age='tile'); teacup(tx - .3, ty - .5, tz + .09, 1.45, wh, False, .3, (.05, -.1, .5)); teacup(tx + .45, ty - .45, tz + .12, 1.4, wh, False, 0, (1.35, .3, .4)); crab(tx + .1, ty + .1, tz + .12, 1.05, .3)
        with made() as g: teapot(0, 0, 0, 1.3, M('#3FBFA8', '#7ADBC4', .25, coat=.5, bump=0, age='tile'), 0)
        group(g.o, (tx - .1, ty - 1.95, .22), (0, 1.25, 2.6)); tuft(tx + .3, ty + .3, tz + .1, weed(), 18, .45)
        with made() as g:
            fr = gold(); [box(0, 0, z_, 1.25, .72, .05, M(TEAL, TEAL2, .5, age='wood'), .02, (0, .05, 0)) for z_ in (.42, 1.0)]; [tube([(x * .60, y * .34, .16), (x * .60, y * .34, 1.13)], .022, fr, 1, 10) for x in (-1, 1) for y in (-1, 1)]; [ring_(x * .60, y * .38, .16, .15, .02, fr) for x, y in ((-1, -1), (1, -1), (1, 1))]
        group(g.o, (2.35, -3.35, .05), (.0, .16, .5), 1.12)
    # chairs
    part(5); vt = (velvet('#0F8F96', '#3CCBC4') if not r_ else velvet('#4C8A88', '#74A8A0')); fr = gold() if not r_ else M('#8A6A40', '#A8874E', .6, age='wood')
    for i, (x, y, a) in enumerate(((-2.35, -1.85, -1.12 + .0), (1.72, -1.45, 1.05))):
        with made() as g:
            armchair(vt, fr, r_)
            if not r_: cushion(0, .14, .82, .5, .5, .2, velvet(('#F5B21E', '#FFD25E') [0] if i else CORAL, '#FFD25E' if i else CORAL2), (1.2, 0, 0), gold())
        if r_ and i == 0: group(g.o, (x - .1, y - .5, .62), (1.45, .1, .6), 1.25)
        else: group(g.o, (x, y, 0 if not r_ else -.05), (0, 0, -a if False else a) if not r_ else (.07, .10, a), 1.25)
    if not r_:                                                                                       # a round stool in front
        lathe(spl([(.40, .30), (.47, .36), (.46, .52), (.36, .60), (.001, .62)], 6), velvet('#E8407E', '#FF86AE'), .35, -4.0, 0, 48, (16, .06, .3, .55)); sweep(ringp(.35, -4.0, .28, .40, 48), sc_(TORUS, .3), gold(), closed=True); [lathe([(.05, .28), (.03, .2), (.05, .12), (.02, 0)], gold(), .35 + .3 * math.cos(a), -4.0 + .3 * math.sin(a), 0, 14) for a in (.8, 2.4, 3.9, 5.5)]; ball(.35, -4.0, .625, .035, gold(), seg=12)
        hx, hy = -2.45, -3.72; hb = M('#F7C7D2', '#FFE1E6', .5, coat=.2, bump=.03); lathe([(.46, 0), (.46, .44)], hb, hx, hy, 0, 48); lathe([(.49, .40), (.50, .55), (.47, .57), (.001, .585)], M(TEAL, TEAL2, .4, coat=.4, bump=.03), hx, hy, 0, 48); [box(hx, hy, .29, .945 if q else .09, .09 if q else .945, .60, M('#FFD25E', '#FFE49A', .4, sheen=.5), .02) for q in (0, 1)]        # the queen's hat on its box
        sw = M('#EFCB86', '#FBE3AE', .85, bump=.6, bs=45); o = lathe(spl([(.62, .02), (.50, .0), (.30, .03), (.27, .08), (.25, .24), (.14, .33), (.001, .34)], 6), sw, hx + .03, hy - .02, .60, 64); o.rotation_euler = (.10, -.06, 0); lathe([(.285, .06), (.272, .15)], velvet(CORAL, CORAL2), hx + .03, hy - .02, .61, 48, cap=False); blooms([(hx + .03 + .30 * math.cos(a), hy - .02 + .30 * math.sin(a), .73) for a in (-2.5, -2.05, -1.6)], mari(), .26, up=(0, -.6, 1)); bush((hx - .1, hy - .3, .70), .12, leafm(), 26, .16)
        tube([(hx + .3, hy - .1, .72), (hx + .55, hy - .2, .55), (hx + .56, hy - .3, .25), (hx + .72, hy - .42, .03)], .03, velvet(CORAL, CORAL2), 8, 6)
    # floor and rug
    part(6); fl = M('#ffffff', None, .30 if not r_ else .55, coat=.45, bump=.04, age='wood', img=('herring', 'xy', 2.4, 2.4, 0, 0)); box(0, -3, -.1, 12, 13, .2, fl, 0)
    if not r_: lathe([(2.72, 0), (2.74, .02), (2.70, .045), (.001, .046)], M('#ffffff', None, .95, sheen=.4, bump=.3, bs=70, age='cloth', img=('rugtea', 'xy', 5.7, 5.7, -.3 - 2.85, -1.9 - 2.85)), -.3, -1.9, 0, 96); many(oarr(rod((2.70, 0, .02), (2.86, 0, .012), .012, M('#FFE3B8', None, .9, bump=0), .016, 6)), [X((-.3, -1.9, 0), (0, 0, T * i / 150)) for i in range(150)], M('#FFE3B8', None, .9, bump=0))
    else:
        lathe([(2.6, 0), (2.6, .02), (.001, .022)], M('#ffffff', None, .95, bump=.3, bs=70, age='cloth', img=('rugtea', 'xy', 5.7, 5.7, -.3 - 2.85, -1.9 - 2.85)), -.3, -1.9, .004, 96, wob=.12); pass
        for x, y, q in ((.9, -4.4, 1.0), (-1.9, -4.3, .6), (3.2, -1.6, .5)): puddle(x, y, q, .03)
        for x, y in ((-3.2, -2.9), (2.3, 2.0), (3.6, -.9), (-1.2, -4.9), (1.9, -4.9), (-2.7, .9)): tuft(x, y, 0, weed(), 24, .65)
        sd = M('#D9BE8C', '#EBD6A8', .95, bump=.5, bs=30, age='none'); o = lathe(spl([(2.0, 0), (1.3, .14), (.6, .30), (.001, .36)], 6), sd, wx + .2, 2.4, 0, 60, wob=.35, cap=False); o.scale = (1.15, .62, 1); starfish(-.9, 1.55, .14, .2, M('#FF8A4A', '#FFB070', .6, age='none')); [kelp(0, 0, 0, L, kelpm(), .16).__setattr__('matrix_basis', X((x, y, .06), (-P / 2, 0, a))) for x, y, L, a in ((2.7, -4.6, 1.3, 1.2), (-2.5, -3.4, 1.1, -.6))]; rubble(2.9, 2.2, 0, 7, .3, tr, .4)
    # palm corner
    part(7); px, py = -3.35, 2.05
    if not r_:
        pot(px, py, .05, .55, .95, M('#EE6A50', '#FF8A6A', .18, coat=1, bump=.05, bs=3, age='tile')); palm(px, py, .9, .55, leafm('#1F7A3E', '#69B84A'), L=2.35, n=17, trunk='#7A5232'); palm(px + .1, py - .05, .9, 1.35, leafm('#2C8B46', '#7CC552'), L=1.9, n=13, trunk='#7A5232', lean=(.12, .05)); sx, sy = -3.45, .25
        lathe([(.34, 0), (.34, .04), (.1, .09)] + spl([(.06, .12), (.05, .5), (.09, .62), (.05, .75)], 5) + [(.40, .80), (.42, .84), (.40, .87)], M('#FFF3E2', '#F3D3BE', .3, coat=.6, kind='marble', sc=2), sx, sy, 0, 40); hm = M('#F2B135', '#FFCE5E', .2, 1., bump=0)          # a gramophone with a shell horn
        box(sx, sy, 1.02, .5, .5, .3, M('#7A3E22', '#A8603A', .35, coat=.7, kind='wood', age='wood'), .04); lathe([(.21, 0), (.21, .015), (.001, .016)], M('#15181C', None, .25, coat=.8, bump=0), sx, sy, 1.18, 36); lathe([(.07, 0), (.001, .002)], M(CORAL, None, .5, bump=0), sx, sy, 1.198, 20)
        def horn(u, v): a = u * T; q = .035 + .42 * v ** 2.4; q *= 1 + .06 * v * abs(math.cos(a * 5)); c = Vector((0, .20 - .50 * v ** 1.2, .15 + .62 * math.sin(v * 1.7))); d = Vector((0, -.8, .6 - .2 * v)).normalized(); e = Vector((1, 0, 0)); f_ = d.cross(e); return tuple(c + e * q * math.cos(a) + f_ * q * math.sin(a))
        with made() as g: grid(horn, 80, 24, hm).modifiers.new('s', 'SOLIDIFY').thickness = .012; tube([(0, .2, .15), (0, .24, .06), (0, .15, .02), (0, .05, .03)], .03, hm, 6, 10)
        group(g.o, (sx, sy, 1.18), (0, 0, .55))
    else:
        pot(px, py, .05, .55, .95, M('#C8604C', '#D8806A', .3, coat=.6, age='tile'), True); tube([(px, py, .9), (px + .1, py, 1.6), (px + .3, py - .1, 2.3)], .09, M('#7A6448', '#94805E', .9, sc=6, bump=.6, bs=14, age='none'), 8, 12); dm = M('#9A7A3E', '#C09A54', .7, var=.4, bump=0, age='none', clear=.2)
        for i in range(8): a = T * i / 8; tube([(px + .3, py - .1, 2.3), (px + .3 + math.cos(a) * .5, py - .1 + math.sin(a) * .45, 2.5), (px + .3 + math.cos(a) * .85, py - .1 + math.sin(a) * .7, 1.7), (px + .3 + math.cos(a) * .9, py - .1 + math.sin(a) * .75, 1.0 + .1 * i)], .03, dm, 6, 6, taper=lambda t: 1 - .7 * t); many(LONG, [frame((px + .3 + math.cos(a) * (.5 + .4 * t), py - .1 + math.sin(a) * (.45 + .28 * t), 2.45 - 1.3 * t), (math.cos(a), math.sin(a), .2), (R.uniform(-.5, .5), R.uniform(-.5, .5), -1), .5) for t in [j / 9 for j in range(10)]], dm)
        vine([(X0 + .1, Y1 - .15, .1), (X0 + .35, Y1 - .15, 1.8), (X0 + .2, Y1 - .15, 3.4), (X0 + .7, Y1 - .15, 4.6), (X0 + .5, Y1 - .15, 6.0)], ivym(), dens=30, size=.3, spread=.2); box(-3.4, .3, .42, .75, .75, .06, M('#CDBDA6', '#E0D2BC', .6), .02, (.0, .5, .4)); rubble(-3.3, .2, 0, 5, .3, tr, .3)
    if not r_:
        for i, x in enumerate((-1.2, -.1, 1.0)): a = Vector((wx + x, Y1 - .1, 3.9 + .4 * (i == 1))); d = Vector((-.30, -.62, -.47)).normalized(); card(a, a + d * 7.0, .7, 1.4, '#FFE0A8', 1.0, .26, cam)
    else:
        for i, x in enumerate((-.8, .7)): a = Vector((wx + x, Y1 - .1, 3.9)); d = Vector((-.30, -.62, -.47)).normalized(); card(a, a + d * 7.0, .7, 1.4, '#EAF2E4', .9, .16, cam)
def ring_(x, y, z, q, r, m): return tube([(x + q * math.cos(T * i / 28), y, z + q * math.sin(T * i / 28)) for i in range(28)], r, m, 1, 8, True)
# ================================================================ room 3: the ballroom
def puddlem():
    'Clear water standing on a floor: mostly what is under it, wet, with the room mirrored in it.'
    if 'puddle' not in S.mats:
        k = NT('puddle'); fc = k.math('ADD', k.math('MULTIPLY', k.math('POWER', k.n.new('ShaderNodeLayerWeight').outputs[1], 2.5), .85), .12); t = k.n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = hexc('#C6DCD5'); g = k.n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .02; g.inputs[0].default_value = hexc('#E6F4F0'); k.put(g.inputs['Normal'], k.bump(k.noise(k.pos(), 3., 2), .05, .05)); q = k.n.new('ShaderNodeMixShader'); k.put(q.inputs[0], fc); k.L.new(t.outputs[0], q.inputs[1]); k.L.new(g.outputs[0], q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0]); S.mats['puddle'] = k.m
    return S.mats['puddle']
def puddle(x, y, q, z=.006): o = lathe([(q, 0), (q * .985, .004), (.01, .005)], puddlem(), x, y, z, 72, wob=.6, cap=False); o.scale = (1.4, .75, 1); return o
def octa(): return arr([(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1.0), (0, 0, -1.5)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)])
def crystalm():
    return M('#F4FBFF', '#D8F0FF', .04, coat=1, clear=.45, glow=.22 if not ru() else .03, bump=0, age='none', ao=0) if not ru() else M('#B9C4C0', '#D8DDD4', .25, coat=.5, clear=.3, bump=0, age='none')
def chandelier(x, y, z, s=1.0, top=6.0):
    'z is the height of the lower ring.'
    r_ = ru(); g_ = gold(); R = S.R; cm = crystalm(); dr = []
    with made() as g:
        lathe([(.001, -.62), (.07, -.55), (.11, -.45), (.05, -.36)] + spl([(.05, -.36), (.20, -.18), (.24, -.05), (.10, .12), (.06, .3), (.13, .46), (.10, .6), (.05, .75), (.05, 1.1), (.15, 1.25), (.10, 1.4), (.03, 1.5)], 5), g_, 0, 0, 0, 32); rod((0, 0, 1.45), (0, 0, top), .022, g_)
        for q, h, n in ((1.18, 0, 12), (.66, .78, 8)):
            tube(ringp(0, 0, h, q, 48), .03, g_, 1, 8, True); tube(ringp(0, 0, h - .09, q * .97, 48), .016, g_, 1, 6, True)
            for i in range(n):
                if r_ and i in (1, 5, 6): continue
                a = T * i / n; c, w = math.cos(a), math.sin(a); tube([(c * .08, w * .08, h - .06), (c * q * .45, w * q * .45, h - .22), (c * q * .9, w * q * .9, h - .10), (c * q * 1.10, w * q * 1.10, h + .10)], .02, g_, 7, 8); lathe([(.03, 0), (.085, .05), (.09, .07), (.03, .06)], g_, c * q * 1.10, w * q * 1.10, h + .10, 18); rod((c * q * 1.10, w * q * 1.10, h + .15), (c * q * 1.10, w * q * 1.10, h + .36), .026, M('#FFF6E0', None, .5, bump=0, age='none'))
                if not r_: ball(c * q * 1.10, w * q * 1.10, h + .42, .034, glowm('#FFD58A', 9), (1, 1, 1.9), 12)
                dr += [((c * q * 1.10, w * q * 1.10, h + .02), .036), ((c * q * 1.10, w * q * 1.10, h - .07), .026)]
            m_ = n * 2
            for i in range(m_):
                if r_ and R.random() < .45: continue
                a, b = T * i / m_, T * (i + 1) / m_
                for j in range(1, 8): t = j / 8; an = a + (b - a) * t; dr.append(((q * math.cos(an), q * math.sin(an), h - .09 - .17 * math.sin(P * t)), .022))
            up_, qu = (.70, .60) if h == 0 else (1.40, .10)
            for i in range(m_):
                if r_ and R.random() < .5: continue
                a = T * (i + .5) / m_
                for j in range(14): t = j / 13; qq = qu + (q - qu) * t ** 1.7; dr.append(((qq * math.cos(a), qq * math.sin(a), up_ + (h - up_) * t - .10 * math.sin(P * t)), .022 + .008 * t))
        for i in range(10): a = T * i / 10; dr += [((.30 * math.cos(a), .30 * math.sin(a), -.26 - .05 * j), .028 - .003 * j) for j in range(4)]
        many(octa(), [X(p, (0, 0, R.random() * 3), q) for p, q in dr], cm); ball(0, 0, -.70, .085, cm, seg=16)
        if r_: [kelp(q * math.cos(a), q * math.sin(a), h, L, kelpm(), .11) for q, a, h, L in ((1.15, -1.2, 0, 1.0), (1.15, -2.2, 0, .7), (1.1, .2, 0, 1.2), (.64, -1.6, .78, .8))]
        else: lamp(0, 0, .35, 210, '#FFCB88', .5)
    group(g.o, (x, y, z), (0, 0, 0) if not r_ else (.10, .17, .3), s)
def throne(vel, s=1.0):
    'Faces -y; seat at .62.'
    g_ = gold(.24); r_ = ru(); w, h = 1.05, 2.35
    o = [(-.46, .30)] + spl([(-.46, .5), (-.50, 1.2), (-.56, 1.7), (-.42, 2.05), (-.20, 2.18), (0, 2.42), (.20, 2.18), (.42, 2.05), (.56, 1.7), (.50, 1.2), (.46, .5)], 7) + [(.46, .30)]; i_ = [(a * .76, .78 + (b - .78) * .84) for a, b in o if b > .7]; slab(o, g_, .15, (), .05, (0, .42, 0)); slab([(a, b) for a, b in i_], vel, .16, (), .075, (0, .36, 0)); tube(up3(i_, .285), .022, g_, 1, 8, True)
    [ball(a, .275, b, .024, g_, seg=10) for a, b in ((0, 1.92), (-.17, 1.72), (.17, 1.72), (0, 1.52), (-.17, 1.32), (.17, 1.32), (0, 1.12))]; box(0, -.02, .48, 1.0, .92, .2, g_, .05); 
    if not r_: cushion(0, -.05, .66, .92, .84, .26, vel, pipe=g_, q=5)
    else: box(.05, -.05, .60, .8, .7, .1, vel, .04, (0, .1, 0))
    for q in (-1, 1):
        if r_ and q == 1: continue
        tube([(q * .50, .36, 1.12), (q * .53, .05, 1.10), (q * .53, -.36, 1.06), (q * .53, -.50, .96), (q * .53, -.42, .90)], .055, g_, 7, 12); lathe([(.05, .56), (.07, .62), (.04, .7), (.06, .85), (.045, 1.05)], g_, q * .53, -.34, 0, 16); box(q * .53, -.05, 1.15, .13, .5, .06, vel, .028)
    for x, y in ((-.42, -.40), (.42, -.40), (-.42, .38), (.42, .38)): lathe([(.07, .40), (.085, .34), (.05, .28)] + spl([(.05, .28), (.075, .2), (.04, .1)], 4) + [(.065, .05), (.06, 0)], g_, x, y, 0, 18)
    with made() as q: shell(.62, .46, M(CORAL, CORAL2, .3, coat=.7, bump=0, age='tile') if not r_ else trim(), g_)
    group(q.o, (0, .38, 2.28))
def piano():
    r_ = ru(); iv = M('#FFF6E8', '#FFEBD2', .22, coat=.9, bump=.02, age='wood'); g_ = gold(); O = [(0, 0), (1.62, 0), (1.62, .75)] + spl([(1.62, .75), (1.56, 1.15), (1.30, 1.45), (1.12, 1.85), (.95, 2.35), (.55, 2.55), (.15, 2.45), (0, 2.15)], 8)
    with made() as body:
        slab(O, iv, .34, (), .05, (0, 0, .92), (0, 0, 0)); sweep([(x, y, .80) for x, y in O], sc_(TORUS, .22), g_, closed=True); sweep([(x, y, 1.04) for x, y in O], sc_(TORUS, .2), g_, closed=True); slab([(.10 + a * .88, .42 + b * .80) for a, b in O], M('#E8A93A', '#FFD070', .3, 1, bump=.05, age='metal'), .03, (), .01, (0, 0, 1.10), (0, 0, 0)); [rod((.2 + i * .075, .60, 1.125), (.16 + i * .062, 2.25 - .017 * i * i * .6, 1.125), .004, M('#F6F2E4', None, .2, 1, bump=0, age='none'), seg=5) for i in range(18)]
        box(.81, -.13, .84, 1.62, .34, .10, iv, .03); 
        for i in range(24):
            if r_ and i in (4, 9, 10, 17): continue
            box(.09 + i * .0625, -.16, .905 - (.02 if r_ and i % 5 == 0 else 0), .058, .26, .035, M('#FFFFFF', '#FFFBEF', .2, coat=.8, bump=0, age='wood'), .006)
            if i % 7 not in (2, 6): box(.12 + i * .0625, -.11, .935, .032, .16, .035, M('#1C1A2A', None, .2, coat=.8, bump=0), .006)
        [box(x, -.14, .95, .10, .36, .20, iv, .04) for x in (.0, 1.62)]; box(.81, .06, 1.18, 1.0, .03, .34, iv, .012, (-.25, 0, 0)); [box(.62 + i * .36, .035, 1.20, .30, .012, .30, M('#FFFDF4', None, .8, bump=0), .003, (-.25, 0, .02)) for i in (0, 1)]
        with made() as lid: slab(O, iv, .045, (), .018, (0, 0, 0), (0, 0, 0)); sweep([(x, y, -.01) for x, y in O], sc_(TORUS, .1), g_, closed=True)
        group(lid.o, (.0, 0, 1.12), (0, -.62, 0)) if not r_ else group(lid.o, (.05, .05, 1.14), (.03, -.10, .06))
        if not r_: rod((1.40, .9, 1.1), (1.17, .95, 1.93), .018, g_)
        for x, y in ((.2, .15), (1.42, .15), (.55, 2.2)):
            if r_ and x > 1: continue
            lathe([(.13, .78), (.14, .7), (.09, .64)] + spl([(.09, .64), (.12, .55), (.06, .2)], 5) + [(.09, .16), (.05, .10), (.055, .0)], iv, x, y, 0, 24, (10, .10, .22, .54)); sweep(ringp(x, y, .60, .09, 24), sc_(TORUS, .25), g_, closed=True)
        lathe([(.02, 0), (.02, .7)], g_, .72, .25, .1, 10); lathe([(.02, 0), (.02, .7)], g_, .90, .25, .1, 10); box(.81, .22, .10, .34, .24, .07, iv, .02)
    group(body.o, (0, 0, 0), (0, 0, 0) if not r_ else (0, .16, 0))
def sweepstep(w, y0, d, z, h, m, rnd=.0):
    'One stair tread with a rounded nose; rnd > 0 bows it out at the front.'
    pts = [(-w / 2, y0 + d)] + [(-w / 2 + w * i / 24, y0 - rnd * math.sin(P * i / 24) ** .8) for i in range(25)] + [(w / 2, y0 + d)]; slab(pts, m, h, (), .03, (0, 0, z + h / 2), (0, 0, 0)); return pts
def ballroom():
    R = S.R; r_ = ru(); cam = (5.4, -15.2, 7.7); camera(cam, (-.45, .4, 3.62), 45.5); Y1, X0, X1, H = 5.2, -5.2, 5.6, 12.5
    if not r_: skyw([(-1, '#8A5A8A'), (0, '#FFC79A'), (.1, '#FFB29A'), (.4, '#C48AD0'), (1, '#E8C4F0')], .58, 1.1); sun('#FFAA55', 11.0, (-.72, -.02, .50), 1.0); area(8, -12, 9, 6, 640, '#FFE0C4', (0, 1, 2)); area(-3, -13, 7, 6, 300, '#C9A6FF', (0, 1, 3))
    else: skyw([(-1, '#5A5F6E'), (0, '#D4D2D0'), (.1, '#B4B8C8'), (.4, '#8A93B0'), (1, '#A9A8C4')], .62, .95); sun('#F2E2C8', 6.0, (-.72, -.02, .50), 2.0); area(8, -12, 9, 6, 560, '#DDE4E8', (0, 1, 2)); area(-3, -13, 7, 6, 240, '#93A6D8', (0, 1, 3))
    tr = M('#FFF2E0', '#FFE4CC', .42, coat=.35, bump=.04, ao=.8); g_ = gold(); wal = lambda pl: M('#ffffff', '#F6EEFF', .7, bump=.05, img=('damask', pl, 1.1, 1.1, 0, 0), ao=.6); mb = M('#F7D9E6', '#FFFFFF', .22, coat=.7, kind='marble', sc=.9, bump=.03); pv = velvet('#5B1E8A', '#8E44C8') if not r_ else velvet('#6A4A7E', '#8E70A0'); tv = velvet('#0F8F96', '#3CCBC4') if not r_ else velvet('#4C8A88', '#74A8A0')
    # walls
    part(0); wz, wr = 6.75, 1.85; slab([(X0, 0), (X1, 0), (X1, H), (X0, H)], wal('xz'), .3, [[(wr * math.cos(T * i / 80), wz + wr * math.sin(T * i / 80)) for i in range(80)]], .01, (0, Y1 + .15, 0))
    wins = [(-3.4, 1.7), (-.4, 1.7), (2.6, 1.7)]
    with made() as g:                                                                                # left wall, built facing -y then turned
        L = 12.0; q0 = lambda y: y + 6.8; slab([(0, 0), (L, 0), (L, H), (0, H)], wal('yz'), .3, [door(w, 1.0, 5.2, x=q0(y)) for y, w in wins], .01, (0, .15, 0))
        for y, w in wins:
            x = q0(y); slab(door(w + .36, .82, 5.2, x=x), tr, .34, [door(w - .04, 1.0, 5.2, x=x)], .035, (0, .05, 0)); sweep(up3(door(w + .42, .85, 5.2, x=x), -.12), sc_(CORN, .5), tr, (0, -1, 0)); tube(up3(door(w - .04, 1.0, 5.2, x=x), -.12), .025, g_, 1, 8); [box(x, .05, 3.4, .06, .08, 5.2, tr, .015)] + [box(x, .05, z, w, .07, .06, tr, .015) for z in (2.2, 3.7, 5.2)]
            with made() as q: shell(.7, .5, M('#FFE9CC', '#FFF6E4', .35, coat=.5, bump=0), g_)
            group(q.o, (x, -.18, 6.25))
        for x in [q0(y) for y in (-4.9, -1.9, 1.1)]: slab([(x - .34, 0), (x + .34, 0), (x + .34, 8.7), (x - .34, 8.7)], mb, .24, (), .03, (0, -.1, 0)); [sweep([(x - .22, -.22, z0), (x + .22, -.22, z0), (x + .22, -.22, z1), (x - .22, -.22, z1)][::-1], sc_(TORUS, .35, .25), g_, (0, -1, 0), True) for z0, z1 in ((1.3, 4.6), (4.9, 8.0))]; box(x, -.14, 8.55, .86, .4, .3, g_, .06); box(x, -.14, .3, .86, .4, .6, tr, .05)
        cornice(0, L, 0, 0, .7, tr, [(0, 0), (.16, 0), (.16, .5), (.12, .56), (.06, .6), (.04, .66), (0, .66)]); cornice(0, L, 0, 9.0, 2.2, tr); cornice(0, L, 0, 8.72, .5, g_, TORUS); [box(.25 + i * .5, -.42, 9.10, .22, .36, .22, tr, .04) for i in range(24)]; [starfish(.5 + i * .5, -.03, 8.93, .10, g_, (0, -1, 0)) for i in range(23)]
        [[sweep([(.35 + i * 1.2 - .35 + .12, -.05 - 0, 10.3), (.35 + i * 1.2 + .73, -.05, 10.3), (.35 + i * 1.2 + .73, -.05, 11.6), (.12 + i * 1.2, -.05, 11.6)][::-1], sc_(TORUS, .5, .3), g_, (0, -1, 0), True)] for i in range(10)]
    group(g.o, (X0, -6.8, 0), (0, 0, P / 2)); part(0)
    for i in range(3) if not r_ else (0, 2): pass
    cornice(X0, X1, Y1, 9.0, 2.2, tr); cornice(X0, X1, Y1, 8.72, .5, g_, TORUS); [box(X0 + .25 + i * .5, Y1 - .42, 9.10, .22, .36, .22, tr, .04) for i in range(22)]; [starfish(X0 + .5 + i * .5, Y1 - .03, 8.93, .10, g_, (0, -1, 0)) for i in range(21)]; [sweep([(X0 + .12 + i * 1.2, Y1 - .05, 10.3), (X0 + 1.08 + i * 1.2, Y1 - .05, 10.3), (X0 + 1.08 + i * 1.2, Y1 - .05, 11.6), (X0 + .12 + i * 1.2, Y1 - .05, 11.6)][::-1], sc_(TORUS, .5, .3), g_, (0, -1, 0), True) for i in range(9)]
    for x in (-4.45, 4.45):
        if r_ and x > 0: lathe([(.40, .5), (.40, .56), (.36, .7)] + [(.36, 5.2)], mb, x, Y1 - .55, 0, 48, (16, .07, .8, 9)); lathe([(.36, 5.2), (.30, 5.35), (.12, 5.5), (.001, 5.52)], M('#B9A8A8', '#D8CCC8', .9), x, Y1 - .55, 0, 40, wob=.4); lathe([(.36, 7.9), (.36, 8.1)] + spl([(.36, 8.1), (.42, 8.25), (.62, 8.6)], 5) + [(.62, 8.7)], tr, x, Y1 - .55, 0, 48)
        else: column(x, Y1 - .55, .4, 8.45, .36, mb, g_)
        box(x, Y1 - .55, .22, 1.25, 1.1, .46, tr, .05)
    if not r_:
        for x in (-3.0, 3.4):
            with made() as g:
                lathe([(.12, 0), (.10, .03), (.001, .05)], g_, 0, 0, 0, 20, rot=(P / 2, 0, 0))
                for s in (-1, 0, 1): tube([(0, -.04, 0), (s * .16, -.2, -.10), (s * .30, -.28, .02), (s * .30, -.28, .12)], .02, g_, 7, 8); rod((s * .30, -.28, .12), (s * .30, -.28, .34), .026, M('#FFF6E0', None, .5, bump=0, age='none')); ball(s * .30, -.28, .40, .034, glowm('#FFD58A', 9), (1, 1, 1.9), 12)
                lamp(0, -.5, .5, 26, '#FFC98A', .15)
            group(g.o, (x, Y1 - .05, 3.9), (0, 0, 0), 1.1)
    else: vine([(X0 + .2, 4.9, .2), (X0 + .3, 4.8, 2.5), (X0 + .3, 4.9, 4.5), (X0 + .8, Y1 - .15, 6.5), (X0 + 1.2, Y1 - .15, 8.2)], ivym(), dens=28, size=.32, spread=.24); vine([(4.5, Y1 - 1.0, .4), (4.2, Y1 - 1.0, 2.2), (4.7, Y1 - 1.0, 3.8), (4.4, Y1 - 1.0, 5.2)], ivym(), dens=28, size=.32, spread=.2); rubble(4.4, 3.4, 0, 8, .55, tr, .4)
    # rose window
    part(1); box(0, 22, 6, 60, .2, 40, M('#FFB98A', '#FF9FA8', .8, glow=1.0, age='none', ao=0) if not r_ else M('#B9C2CC', '#D2D6D6', .8, glow=.55, age='none', ao=0), 0) if False else None
    y = Y1 + .08; gl = M('#ffffff', None, .12, coat=1, bump=.12, bs=5, glow=1.25 if not r_ else .22, age='none', ao=0, img=('rose', 'xz', 3.7, 3.7, -1.85, wz - 1.85))
    if not r_: lathe([(1.84, 0), (.001, .0)], gl, 0, y, wz, 80, rot=(P / 2, 0, 0), cap=False)
    else:                                                                                            # panes knocked out
        for i in range(12):
            for j, (q0_, q1) in enumerate(((.42, 1.05), (1.05, 1.5), (1.5, 1.84))):
                if R.random() < .42: continue
                a0, a1 = T * i / 12, T * (i + 1) / 12; n = 6; mesh([(q * math.cos(a0 + (a1 - a0) * k / n), y, wz + q * math.sin(a0 + (a1 - a0) * k / n)) for q in (q0_, q1) for k in range(n + 1)], [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], gl)
    st = tr; circ = lambda q, cx=0, cz=0, n=60: [(cx + q * math.cos(-T * i / n), Y1 + .0, wz + cz + q * math.sin(-T * i / n)) for i in range(n)]; sweep(circ(1.80, n=90), sc_(CORN, 1.1), st, (0, -1, 0), True); tube(circ(1.86, n=90), .05, g_, 1, 8, True); [tube(circ(q, n=72), r2, g_, 1, 8, True) for q, r2 in ((1.5, .035), (.42, .05))]
    for i in range(12):
        a = T * i / 12
        if r_ and i in (3, 8): continue
        rod((.42 * math.cos(a), Y1, wz + .42 * math.sin(a)), (1.5 * math.cos(a), Y1, wz + 1.5 * math.sin(a)), .03, g_, seg=10); b = a + T / 24; tube([(1.08 * math.cos(a), Y1, wz + 1.08 * math.sin(a)), (1.32 * math.cos(b - .1), Y1, wz + 1.32 * math.sin(b - .1)), (1.5 * math.cos(b), Y1, wz + 1.5 * math.sin(b)), (1.32 * math.cos(b + .1), Y1, wz + 1.32 * math.sin(b + .1)), (1.08 * math.cos(a + T / 12), Y1, wz + 1.08 * math.sin(a + T / 12))], .024, g_, 6, 8); tube(circ(.165, 1.67 * math.cos(b), 1.67 * math.sin(b), 20), .02, g_, 1, 6, True)
    starfish(0, Y1 - .04, wz, .36, g_, (0, -1, 0))
    # stairs
    part(2); ld = 1.76; n = 8; y0 = -.05; d = .34; wS = 4.0; step = M('#FFF0E4', '#F6D6DE', .25, coat=.7, kind='marble', sc=1.1, bump=.03)
    for i in range(n):
        if i == 0: sweepstep(wS + 1.5, y0 - .30, 1.2, 0, .22, step, .42)
        elif i == 1: sweepstep(wS + .9, y0 + .14, 1.2, .22, .22, step, .26)
        else: box(0, y0 + d * i + (Y1 - y0 - d * i) / 2, .22 * i + .11, wS, Y1 - y0 - d * i, .22, step, .03)
        zt = .22 * (i + 1); yy = y0 + d * i - (.30 + .42 if i == 0 else (.20 + .26 if i == 1 else 0)); rn = pv if not r_ else velvet('#6A4A7E', '#7E6090')
        if not (r_ and i in (3, 4)):
            yb = y0 + d * (i + 1); box(0, (yy + yb) / 2 + .05, zt + .012, 1.9, yb - yy + .06, .03, rn, .012); box(0, yy - .012, zt - .11, 1.9, .03, .25, rn, .012); [box(s * .98, (yy + yb) / 2 + .05, zt + .014, .07, yb - yy + .06, .034, g_, .01) for s in (-1, 1)]; [box(s * .98, yy - .014, zt - .11, .07, .034, .25, g_, .01) for s in (-1, 1)]
    box(0, 4.0, ld / 2, 7.0, 2.5, ld, step, .04); box(0, 3.9, ld + .012, 1.9, 2.4, .03, pv, .012); box(0, 2.72, ld - .07, 7.1, .1, .12, tr, .03)
    for s in (-1, 1):                                                                                # side panels under the landing, stair rails
        for i in range(1): sweep([(s * 2.75 - .55, 2.73, .3), (s * 2.75 + .55, 2.73, .3), (s * 2.75 + .55, 2.73, 1.4), (s * 2.75 - .55, 2.73, 1.4)][::-1], sc_(TORUS, .5, .3), g_, (0, -1, 0), True); starfish(s * 2.75, 2.72, .85, .3, g_, (0, -1, 0))
        x = s * (wS / 2 - .02); B = oarr(baluster(.74, tr)); k = [X((x, y0 + d * (i + .5) + d * q, .22 * (i + 1) + (.0)), (0, 0, 0)) for i in range(2, n) for q in (-.25, .25)]
        if r_: k = [q for j, q in enumerate(k) if j not in ((3, 4, 5, 6) if s > 0 else (8,))]
        many(B, k, tr, 42); a, b = Vector((x, y0 + d * 1.9, .22 * 2 + .92)), Vector((x, y0 + d * 7.9, .22 * 8 + .90))
        if r_ and s > 0: b = a.lerp(b, .22) if False else b; a = a.lerp(b, .55)
        cn = (a + b) / 2; box(cn.x, cn.y, cn.z, .24, (b - a).length, .13, tr, .04, (math.atan2(b.z - a.z, b.y - a.y), 0, 0)); px, py = s * (wS / 2 + .02), y0 + d * 1.55; box(px, py, .44 + .5, .42, .42, 1.0, tr, .04); box(px, py, 1.50, .54, .54, .12, tr, .035)
        if not r_: lathe([(.16, 0), (.18, .04), (.06, .1), (.05, .5), (.12, .62), (.16, .66)], g_, px, py, 1.56, 24); [group(q_.o, (px, py, 2.15)) for q_ in [made()] if [q_.__enter__(), shell(.62, .55, M('#FFE2B0', '#FFF0D0', .4, glow=.9, bump=0, age='none', ao=0), g_), q_.__exit__()]]; lamp(px, py - .35, 2.6, 22, '#FFC98A', .15)
        else: tuft(px, py, 1.56, weed(), 20, .55)
        x0, x1 = (-3.5, -2.0) if s < 0 else (2.0, 3.5); railing((x0, 2.85, ld), (x1, 2.85, ld), .82, tr, .26, () if not r_ or s < 0 else (1, 2), True)
    if r_: rubble(1.5, .5, .5, 8, .34, tr, .35); [kelp(0, 0, 0, L, kelpm(), .16).__setattr__('matrix_basis', X((x, y, z), (-1.0, 0, a))) for x, y, z, L, a in ((-.5, 1.6, 1.36, 1.7, .15), (.5, 1.2, 1.1, 1.3, -.2))]; [tuft(x, y, z, weed(), 22, .5) for x, y, z in ((-1.5, .9, .68), (-1.2, 2.2, 1.55), (1.3, 1.9, 1.33))]; starfish(-.9, .32, .47, .17, M('#FF8A4A', '#FFB070', .6, age='none'))
    # chandelier
    part(3); chandelier(-1.75, -1.2, 5.6, 1.12, 9.0)
    # drapes
    part(4); yc = Y1 - .30; zt = 8.55
    for s in (-1, 1):
        if r_ and s == 1: drape(2.1, 3.75, yc, zt, 3.0, pv, 6, .12, None, 5); continue
        x0, x1 = (-3.95, -1.55) if s < 0 else (1.55, 3.95); drape(x0, x1, yc, zt, ld + .02, pv, 8, .13, (.62, .24), 3 + s, side='l' if s < 0 else 'r'); xx = x0 + .29 if s < 0 else x1 - .29; z_ = zt - (zt - ld) * .62; tube(ringp(0, 0, 0, .32, 20), .04, g_, 1, 8, True).matrix_basis = X((xx, yc, z_), (.12, s * .25, 0), (1.05, .62, 1)); lathe([(.05, 0), (.085, .06), (.05, .1), (.10, .16), (.13, .5), (.001, .51)], g_, xx - s * .18, yc - .26, z_ - .6, 16)
    for a, b, dd in ((-3.95, -1.9, .95), (1.9, 3.95, .95), (-2.0, 2.0, .62)):
        if r_ and a > 0: continue
        swag(a, b, yc - .06, zt + .05, dd, pv, 5, .07); bb = lambda u: 1 - abs(2 * u - 1) ** 2.1; tube([(a + (b - a) * u, yc - .06 - (.05 + .14 * bb(u)) - .02, zt + .05 - .10 * (1 - bb(u)) - dd * bb(u) - .03) for u in [i / 24 for i in range(25)]], .035, g_, 1, 8)
        [ball(a + (b - a) * u, yc - .27 * bb(u) - .02, zt - dd * bb(u) - .10 * (1 - bb(u)) - .06, .04, g_, (1, 1, 1.5), 8) for u in [(i + .5) / 14 for i in range(14)]] if not r_ else None
    [drape(x - .18, x + .18, yc - .22, zt + .08, zt - 1.6, pv, 3, .05, None, 9) for x in ((-3.95, -1.95, 1.95, 3.95) if not r_ else (-3.95, -1.95))]; rod((-4.1, yc, zt + .1), (4.1, yc, zt + .1), .06, g_)
    if r_: [kelp(x, yc - .1, zt, L, kelpm(), .15) for x, L in ((-.9, 1.4), (-.4, .8), (.9, 1.0), (1.5, 1.8))]
    # thrones
    part(7)
    for x, s, k in ((-.72, 1.0, 0), (.78, .92, 1)):
        with made() as g: throne(tv if k == 0 else velvet(CORAL, CORAL2) if not r_ else velvet('#A85A4C', '#C07C68'))
        if r_ and k == 1: group(g.o, (x + .5, 3.75, ld + .42), (.25, 1.25, -.5), s)
        else: group(g.o, (x, 4.0, ld + .03), (0, 0, .10 if k == 0 else -.06), s)
    if not r_: box(-.02, 3.98, ld + .02, 3.0, 1.7, .06, g_, .02); cushion(-.72, 3.05, ld + .14, .52, .42, .2, velvet('#F5B21E', '#FFD25E'), pipe=g_)
    else: [tuft(x, y, ld, weed(), 22, .5) for x, y in ((-1.6, 3.6), (.1, 3.4), (1.9, 3.5))]
    # floor
    part(5); fm = M('#ffffff', None, .10 if not r_ else .5, coat=.8, bump=.015, age='tile', img=('ball', 'xy', 12, 12, -6.2, -8.6)); box(0, -2.5, -.1, 14, 16, .2, fm, 0)
    if not r_: blooms([(R.uniform(-3.5, 3.5), R.uniform(-5.6, -1.2), .01) for _ in range(40)], petal('#FF8FB0', '#FFC0D0'), .12, leafa(.8, .2, 3), tilt=.25)
    else:
        [puddle(x, y, q) for x, y, q in ((-1.0, -3.0, 1.1), (1.6, -5.0, .8), (-3.4, -.6, .7))]; [tuft(x, y, 0, weed(), 22, .55) for x, y in ((-3.9, -2.2), (-2.6, -4.4), (.4, -4.6), (-4.2, 1.6), (2.6, .7), (-.3, -1.3), (4.6, 1.6))]; rubble(-2.9, .9, 0, 7, .36, tr, .5); rubble(-.2, -5.4, 0, 6, .28, tr, .4); starfish(.4, -3.7, .03, .22, M('#FF8A4A', '#FFB070', .6, age='none')); sd = M('#D9BE8C', '#EBD6A8', .95, bump=.5, bs=30, age='none'); o = lathe(spl([(1.8, 0), (1.2, .12), (.5, .26), (.001, .30)], 6), sd, -4.3, .3, 0, 60, wob=.35, cap=False)
    # piano
    part(6)
    with made() as g: piano()
    group(g.o, (2.25, -3.45, 0) if not r_ else (2.25, -3.45, -.02), (0, 0, -.42), 1.25)
    with made() as g:
        if not r_: cushion(0, 0, .56, .95, .5, .2, tv, pipe=g_, q=6); box(0, 0, .45, .92, .46, .1, M('#FFF6E8', '#FFEBD2', .22, coat=.9, bump=.02, age='wood'), .03)
        else: box(0, 0, .45, .92, .46, .1, M('#FFF6E8', '#FFEBD2', .22, coat=.9, bump=.02, age='wood'), .03)
        [lathe([(.05, .42), (.06, .38), (.03, .3), (.045, .2), (.02, .03), (.03, 0)], g_, x, y, 0, 14) for x, y in ((-.38, -.16), (.38, -.16), (-.38, .16), (.38, .16))]
    group(g.o, (2.75, -4.95, 0) if not r_ else (2.7, -5.0, .24), (0, 0, -.42) if not r_ else (1.4, .1, .3), 1.2)
    if r_: crab(3.25, -3.45, 1.38, 1.1, .4); tuft(2.9, -2.1, 1.35, weed(), 20, .5)
    else:
        with made() as g: lathe([(.18, 0), (.18, .03), (.05, .07), (.035, .3), (.06, .36), (.03, .42), (.03, .62)], g_, 0, 0, 0, 24); [(tube([(0, 0, .42), (s * .14, 0, .38), (s * .24, 0, .50), (s * .24, 0, .60)], .018, g_, 6, 8), lathe([(.03, 0), (.06, .04), (.03, .04)], g_, s * .24, 0, .60, 14), rod((s * .24, 0, .63), (s * .24, 0, .86), .022, M('#FFF6E0', None, .5, bump=0, age='none')), ball(s * .24, 0, .91, .028, glowm('#FFD58A', 9), (1, 1, 1.9), 10)) for s in (-1, 0, 1)]; lamp(0, -.1, 1.0, 12, '#FFC98A', .1)
        group(g.o, (4.15, -4.42, 1.30), (0, 0, -.3), .9) if False else [bpy.data.objects.remove(o) for o in g.o]
        t = urn(4.55, -.2, 0, 1.05, tr); bush((4.55, -.2, t + .25), .46, leafm(), 340, .24); blooms([(4.55 + R.gauss(0, .3), -.3 + R.gauss(0, .3), t + .55 + R.uniform(-.2, .25)) for _ in range(34)], petal('#F2456B', '#FF7A92'), .3); blooms([(4.55 + R.gauss(0, .3), -.3 + R.gauss(0, .3), t + .6 + R.uniform(-.2, .2)) for _ in range(12)], petal('#FFFFFF', '#FFF1E0'), .24, BLOOM)
    for y, w in wins: a = Vector((X0 + .1, y, 4.4)); d = Vector((.72, .02, -.50)).normalized(); card(a, a + d * 7.6, 1.2, 2.0, '#FFC98A' if not r_ else '#E4ECF0', 1.0, .20 if not r_ else .12, cam)
# ================================================================ room 4: the lighthouse terrace
def spiralm(cx, cy):
    'Limewash with a coral band winding up the tower, courses of stone showing through.'
    k = NT('spiral'); pos = k.pos(); x, y, z = k.xyz(pos); a = k.math('DIVIDE', k.math('ARCTAN2', k.math('SUBTRACT', y, cy), k.math('SUBTRACT', x, cx)), T); f = k.math('FRACT', k.math('ADD', k.math('MULTIPLY', a, 1.), k.math('MULTIPLY', z, .30))); r_ = ru()
    m = k.math('MULTIPLY', k.ss(f, .0, .008), k.ss(f, .5, .492)); n1 = k.noise(pos, 1.2, 5); cr = k.mix(k.ss(n1, .3, .7), '#FBE8C8', '#FFF6E2'); co = k.mix(k.ss(n1, .3, .7), '#E9543C', '#FA7A58'); c = k.mix(m, cr, co); br = k.n.new('ShaderNodeTexBrick'); k.put(br.inputs['Vector'], k.vec(k.math('MULTIPLY', a, 9.), z)); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = .5625; br.inputs['Row Height'].default_value = .34; br.inputs['Mortar Size'].default_value = .012; br.inputs['Mortar Smooth'].default_value = .6; c = k.mix(k.math('MULTIPLY', br.outputs[1], .28), c, '#8A5A48'); hs = [(k.math('SUBTRACT', 1., br.outputs[1]), .5, .03)]
    if r_:
        n2 = k.noise(pos, 2.1, 9, .68); c = k.hsv(c, .5, .62, .88); pe = k.ss(n2, .53, .57); c = k.mix(k.math('MULTIPLY', pe, .9), c, k.mix(k.noise(pos, 5, 4), '#8F7A66', '#C4AC8C')); hs.append((k.math('SUBTRACT', 1., pe), .7, .04)); vo = k.n.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .7; k.put(vo.inputs['Vector'], k.warp(k.warp(pos, 1.1, .9), 6., .1)); q = k.math('MULTIPLY', k.math('SUBTRACT', 1., k.ss(vo.outputs[0], .003, .022)), k.ss(k.noise(pos, .5, 3), .46, .54)); c = k.mix(k.math('MULTIPLY', q, .85), c, '#1E1C1A'); c = k.mix(k.math('MULTIPLY', k.ss(k.math('SUBTRACT', z, n2), 1.0, -.6), .6), c, '#3C5A45')
    q = k.n.new('ShaderNodeAmbientOcclusion'); q.samples = 1; q.inputs['Distance'].default_value = .4; c = k.mix(k.math('MULTIPLY', k.math('SUBTRACT', 1., q.outputs[1]), .7), c, k.mix(1., c, '#6A4C58', 'MULTIPLY')); k.put(k.p.inputs['Base Color'], c); k.p.inputs['Roughness'].default_value = .5 if not r_ else .85; k.p.inputs['Coat Weight'].default_value = .2 if not r_ else 0; nr = k.bump(k.noise(pos, 9, 5), .12, .03)
    for h, s, d in hs: nr = k.bump(h, s, d, nr)
    k.put(k.p.inputs['Normal'], nr); return k.m
def krock(x, y, z, r, m, seed=0):
    V, L, s = oarr(ball(0, 0, 0, 1, m, seg=14)); W = np.array([v * (1 + .5 * noise.noise(Vector(v) * 1.3 + Vector((seed * 7.1, seed, 0)))) for v in V]) * r + np.array((x, y, z)); return raw(W, L, s, m, 30)
def telescope():
    r_ = ru(); g_ = gold(.18); te = M(TEAL, TEAL2, .25, coat=.9, bump=.02, age='metal'); wd = M('#8A4A28', '#B87040', .4, coat=.5, kind='woodv', age='wood')
    with made() as tub:
        for a, b, q, m in ((-.95, -.25, .085, te), (-.30, .55, .115, te), (.50, 1.30, .15, te), (-1.02, -.93, .10, g_), (-1.12, -1.0, .055, g_), (-.32, -.22, .13, g_), (.48, .58, .17, g_), (1.22, 1.34, .175, g_), (.05, .13, .13, g_)): rod((0, a, 0), (0, b, 0), q, m, seg=28)
        if not r_: lathe([(.145, 0), (.001, .03)], M('#BFEFFF', '#E8FBFF', .03, coat=1, bump=0, age='none'), 0, 1.33, 0, 24, rot=(-P / 2, 0, 0)); 
        rod((-.17, -.35, .13), (-.17, .15, .13), .028, g_, seg=12); ball(.16, .1, 0, .05, g_, seg=14)
    with made() as legs:
        lathe([(.001, 1.32), (.09, 1.30), (.10, 1.2), (.05, 1.1), (.05, .95), (.11, .92), (.11, .84), (.001, .82)][::-1], g_, 0, 0, 0, 24)
        for i, a in enumerate((-.6, 1.5, 3.6)): 
            if r_ and i == 1: continue
            c, s = math.cos(a), math.sin(a); rod((c * .08, s * .08, .92), (c * .62, s * .62, .03), .04, wd, .028, 12); rod((c * .60, s * .60, .06), (c * .645, s * .645, .0), .038, g_, seg=12); rod((c * .32, s * .32, .52), (0, 0, .46), .014, g_, seg=8)
    if not r_: group(tub.o, (0, 0, 1.44), (.30, 0, 0)); return legs.o + tub.o
    group(tub.o, (.75, .25, .17), (.02, .06, 1.35)); group(legs.o, (0, 0, .1), (.25, .5, 0)); return legs.o + tub.o
def terrace():
    R = S.R; r_ = ru(); cam = (-5.9, -15.6, 6.7); camera(cam, (.22, .3, 3.72), 43); lx, ly = 2.75, 2.9
    if not r_: skyw([(-1, '#A8607A'), (-.01, '#FFB46E'), (.05, '#FFA27E'), (.16, '#F48AA6'), (.34, '#A97FD8'), (1, '#6A6AD0')], .78, 1.0); sun('#FFA85C', 5.2, (-.86, -.06, .40), 1.6); area(-4, -15, 7, 8, 520, '#FFC4B8', (0, 0, 2.5)); area(12, -7, 6, 7, 330, '#8FB8FF', (1, 1, 2.5))
    else: skyw([(-1, '#4E5468'), (-.01, '#E0C8B8'), (.05, '#C9B4BC'), (.16, '#9C98B8'), (.34, '#7480A6'), (1, '#5C688E')], .85, .9); sun('#F4D8BC', 3.4, (-.86, -.06, .40), 3); area(-4, -15, 7, 8, 420, '#D4D8E4', (0, 0, 2.5)); area(12, -7, 6, 7, 240, '#86A8D8', (1, 1, 2.5))
    tr = trim(); g_ = gold(); mb = M('#F7B9A0', '#FFD9C4', .3, coat=.6, kind='marble', sc=1.6)
    # sea and sky
    part(0); sea(5, 320, -5, '#3FB8C4', '#C77A98') if not r_ else sea(5, 320, -5, '#4C8088', '#7E7C98', sparkle=.08); S.sun = Vector((-.5, .2, .5)).normalized(); cm = cloudm('#FFE0B8', '#D987B0') if not r_ else cloudm('#CFC4C8', '#76799A', .9)
    for x, y, z, w, s in ((8, 150, 9, 52, 1), (62, 140, 7, 46, 2), (100, 150, 24, 60, 3), (30, 160, 27, 44, 4)): cloud(x, y, z, w, cm, s)
    if not r_:
        k = NT('disc'); k.L.new(k.node('ShaderNodeEmission', '#FFF0B8', 2.2).outputs[0], k.out.inputs[0]); o = ball(33, 190, 11.5, 6.2, k.m, seg=48); o.visible_shadow = False
        gm = glowm('#FFE2A0', 1.5); many(oarr(ball(0, 0, 0, 1, gm, (1, .5, .1), 8)), [X((33 * t + -5.9 * (1 - t) + R.gauss(0, 2.2 * t), 190 * t + -15.6 * (1 - t), -4.93), (0, 0, 0), (R.uniform(.25, 1.1) * t * 2, .5 * t, .3)) for t in [R.uniform(.22, .92) for _ in range(150)]], gm)
        for x, y, q, c1, c2 in ((43, 147, 3.6, '#FFFFFF', '#FFE6D0'), (62, 92, 2.4, CORAL, CORAL2)):
            box(x, y, -4.7, 3.2 * q, 1 * q, .8 * q, M('#8A3A3A', '#B5583C', .5), .3); grid(lambda u, v, x=x, y=y, s=q: (x + .15 * s + 1.7 * s * u * (1 - v), y - .5 * s * math.sin(P * u) * (1 - v), -4.0 + 4.3 * s * v), 10, 10, M(c1, c2, .8, clear=.4, bump=0)); grid(lambda u, v, x=x, y=y, s=q: (x - .1 * s - 1.2 * s * u * (1 - v), y - .4 * s * math.sin(P * u) * (1 - v), -3.9 + 3.6 * s * v), 10, 10, M('#FFD25E', '#FFE7A0', .8, clear=.4, bump=0))
    for x, y, q, sd in ((78, 150, 30, 1), (-6, 170, 34, 2)): lathe([(q, -7), (q * .92, -2), (q * .6, 3), (q * .25, 6.5), (.01, 8)], M('#8A6AA8', '#B484B4', .95, bump=0, age='none') if not r_ else M('#6E7288', '#888A9C', .95, bump=0, age='none'), x, y, 0, 48, wob=.4)
    # lighthouse
    part(1); R0 = lambda z: 1.72 - .075 * z - .25 * (1 - math.exp(-z * 1.2)) + .0; zg = 7.35 if not r_ else 7.35; sp = spiralm(lx, ly); prof = [(R0(0) + .22, 0), (R0(0) + .22, .3), (R0(0) + .12, .36)] + [(R0(z), z) for z in [.4 + i * .35 for i in range(20)]] + [(R0(zg), zg)]; lathe(prof, sp, lx, ly, 0, 72); sweep(ringp(lx, ly, .30, R0(.3) + .1, 72), sc_(TORUS, .9), tr, closed=True)
    nb = 10; rb = .8 * nb / T; zb = 5.35; sweep(ringp(lx, ly, 6.4, R0(6.4), 60), sc_(TORUS, .7), g_, closed=True)
    q = R0(zg); sweep(ringp(lx, ly, zg - .30, q, 60), sc_(CORN, 1.55), tr, closed=True); [box(lx + (q + .22) * math.cos(a), ly + (q + .22) * math.sin(a), zg - .28, .42, .14, .34, tr, .04, (0, 0, a)) for a in [T * i / 14 for i in range(14)]]; lathe([(q + .56, zg + .28), (q + .56, zg + .36), (.01, zg + .36)], M(TEAL, TEAL2, .3, coat=.6), lx, ly, 0, 60); zf = zg + .36; gq = q + .48; rl = M('#FFF6E4', '#FFE9CC', .3, .2, coat=.6, age='metal'); n = 18
    for i in range(n):
        if r_ and i in (12, 13, 14, 4): continue
        a = T * i / n; rod((lx + gq * math.cos(a), ly + gq * math.sin(a), zf), (lx + gq * math.cos(a), ly + gq * math.sin(a), zf + .62), .022, rl, seg=8); ball(lx + gq * math.cos(a), ly + gq * math.sin(a), zf + .66, .045, g_, seg=10)
    for h in (.32, .60): tube([(lx + gq * math.cos(a), ly + gq * math.sin(a), zf + h - (.10 * math.sin(a * 3) if r_ else 0)) for a in ([T * i / 60 for i in range(60)] if not r_ else [T * (15.2 + 13 * i / 40) / 18 for i in range(41)])], .022, rl, 1, 8, not r_)
    lr = q * .74; lh = 1.25; lathe([(lr + .05, zf), (lr + .05, zf + .22), (lr, zf + .26)], M(CORAL, CORAL2, .35, coat=.6, age='metal'), lx, ly, 0, 48)
    for i in range(10):
        a = T * i / 10; c, s = math.cos(a), math.sin(a)
        if not (r_ and i in (6, 7)): rod((lx + lr * c, ly + lr * s, zf + .24), (lx + lr * c, ly + lr * s, zf + .24 + lh), .03, g_, seg=8)
    [tube(ringp(lx, ly, zf + h, lr, 48), .022, g_, 1, 8, True) for h in (.62, .98)] if not r_ else None
    if not r_: lathe([(lr - .01, zf + .24), (lr - .01, zf + .24 + lh)], glassm('#FFF6DC'), lx, ly, 0, 48, cap=False); lathe(spl([(.10, 0), (.30, .18), (.36, .42), (.30, .66), (.10, .84)], 6), glowm('#FFDF8E', 7), lx, ly, zf + .30, 32); [tube(ringp(lx, ly, zf + .30 + h, w, 32), .02, g_, 1, 8, True) for h, w in ((.18, .31), (.42, .37), (.66, .31))]; lamp(lx, ly, zf + .7, 380, '#FFC874', .35)
    else: lathe([(.2, 0), (.26, .3), (.12, .5)], M('#6A7A7A', '#90A09C', .3, coat=.5), lx, ly, zf + .25, 24, wob=.3)
    zd = zf + .24 + lh; dp = [(a * 1.0, b) for a, b in spl([(lr + .22, 0), (lr + .16, .18), (lr * .82, .55), (lr * .46, .86), (lr * .16, 1.04), (.05, 1.12)], 8)]
    sweep(ringp(lx, ly, zd - .03, lr - .02, 48), sc_(CORN, .62), tr if r_ else g_, closed=True)
    cm_ = M(CORAL, CORAL2, .26, coat=.8, var=.3, hue=.03, bump=.03, age='tile'); lathe([(a * .95, b) for a, b in dp], M('#5A2018', None, .9, ao=0), lx, ly, zd + .16, 40) if not r_ else None; tiled(dp, 18, cm_, lx, ly, zd + .18, 8, .15 if r_ else 0, (lambda a, t: not (-2.6 < a - (T if a > P else 0) < -.9)) if r_ else None)
    if r_: [tube([(lx + p_[0] * math.cos(a), ly + p_[0] * math.sin(a), zd + .16 + p_[1]) for p_ in dp[::5]], .028, g_, 3, 6) for a in (-2.5, -1.9, -1.3, -.8)]
    finial(lx, ly, zd + 1.22, .95)
    fa = -P / 2 - .42                                                                                # door and windows face the camera
    with made() as g:
        slab(door(1.42, 0, 1.75, n=30), tr, .35, [door(1.06, -.1, 1.75, n=30)], .04, (0, .05, 0)); slab(door(1.08, .02, 1.75, n=30), M(TEAL, TEAL2, .3, coat=.7, kind='woodv', age='wood') if not r_ else M('#1C2226', None, .9, age='none'), .08, (), .02, (0, .02, 0)); tube(up3(arch(1.06, 1.75, 'foil', lobes=5), -.14), .03, g_, 1, 8)
        if not r_: [slab(rect(s * .26 - .19, z0, s * .26 + .19, z1), M('#0A6370', '#0E8390', .3, coat=.7, age='wood'), .05, (), .02, (0, -.03, 0)) for s in (-1, 1) for z0, z1 in ((.2, .85), (1.0, 1.65))]; ball(.06, -.08, .95, .045, g_, seg=12); starfish(0, -.06, 2.0, .16, g_, (0, -1, 0)); lantern(.98, -.36, 2.1, .95); tube([(.98, 0, 1.95), (.98, -.2, 2.2), (.98, -.36, 2.22), (.98, -.36, 2.1)], .024, g_, 6, 8)
        else: box(.15, -.1, 1.1, .5, .07, 2.0, M(TEAL, TEAL2, .4, age='wood'), .02, (0, .25, 0)); [box(0, -.14, z, 1.3, .05, .2, M('#7A5A3C', '#A8835A', .8, kind='wood', age='wood'), .02, (0, t, 0)) for z, t in ((.9, .14), (1.6, -.2))]
        slab([(1.0 * math.cos(a), .72 * math.sin(a) - .0) for a in [P + P * i / 24 for i in range(25)]], tr, .16, (), .03, (0, 0, .08), (0, 0, 0)); 
    on_tower(g.o, lx, ly, R0(.8) + .04, fa, .0)
    for a, z in ((fa + .10, 3.55), (fa - .30, 5.55)):
        with made() as g: window(.62, 1.2, True, z < 5, z < 5)
        on_tower(g.o, lx, ly, R0(z + .5) + .03, a, z)
        if not r_: lamp(lx + (R0(z) + .5) * math.cos(a), ly + (R0(z) + .5) * math.sin(a), z + .5, 5, '#FFC98A', .2)
    if r_: vine([(lx - 1.6, ly - .9, .1), (lx - 1.35, ly - 1.05, 1.6), (lx - 1.45, ly - .7, 3.0), (lx - 1.0, ly - 1.0, 4.2), (lx - 1.1, ly - .7, 5.6)], ivym(), dens=34, size=.28, spread=.2, out=(-.6, -.8, 0)); vine([(lx + 1.0, ly - 1.5, .1), (lx + 1.0, ly - 1.25, 1.8), (lx + .6, ly - 1.25, 3.0), (lx + .9, ly - 1.0, 4.4)], ivym(), dens=30, size=.28, spread=.18); [kelp(lx + gq * math.cos(a), ly + gq * math.sin(a), zf, L, kelpm(), .15, (math.cos(a), math.sin(a), 0)) for a, L in ((-2.4, 1.3), (-1.9, .8), (-1.4, 1.6), (-1.0, .9))]
    else: vine([(lx + 1.1, ly - 1.5, .1), (lx + 1.05, ly - 1.25, 1.4), (lx + .85, ly - 1.2, 2.6), (lx + .95, ly - 1.0, 3.6)], leafm(), dens=34, size=.22, spread=.18, fl=petal('#E8407E', '#FF86B4'), fbase=TRI, fsize=.24)
    # pergola
    part(2); px0, px1, py0, py1, ph = -4.35, -.75, .55, 3.35, 3.35; wd = M('#FFF3E0', '#FFE4C4', .45, coat=.35, bump=.05, age='wood'); down = r_
    for x, y in ((px0, py0), (px1, py0), (px0, py1), (px1, py1)):
        if down and (x, y) == (px1, py0): column(x, y, 0, 3.0, .15, mb) if False else (lathe([(.21, 0), (.21, .12), (.16, .2), (.15, 1.1)], mb, x, y, 0, 32, wob=.05), lathe([(.15, 0), (.14, 1.5)], mb, x + .5, y - .9, .16, 32, (12, .07, 0, 2), rot=(P / 2, 0, .5))); continue
        column(x, y, 0, ph, .15, mb)
    for y in (py0, py1):
        if down and y == py0: box((px0 + px1) / 2 - .1, y, ph - .85, 4.6, .16, .24, wd, .03, (0, .38, 0)); continue
        box((px0 + px1) / 2, y, ph + .10, px1 - px0 + 1.0, .17, .26, wd, .04)
    for i in range(8):
        x = px0 + (px1 - px0) * i / 7; t = 0
        if down and i in (3, 5, 6): continue
        z = ph + .33; box(x, (py0 + py1) / 2, z - (.5 * i / 7 + .1 if down else 0), .11, py1 - py0 + 1.1, .20, wd, .03, ((.11 + .05 * i) if down else 0, 0, R.uniform(-.05, .05) if down else 0))
    [box((px0 + px1) / 2, py0 - .3 + i * (py1 - py0 + .6) / 5, ph + .47, px1 - px0 + .8, .07, .07, wd, .015) for i in range(6)] if not down else None
    if not r_:
        lf = leafm('#3B8A3E', '#8CC656'); [vine([(px0 - .3, y, ph + .5), (px0 + 1.0, y + .15, ph + .58), (px0 + 2.2, y - .1, ph + .56), (px1 + .35, y, ph + .5)], lf, dens=34, size=.26, spread=.2, out=(0, -.3, 1)) for y in (py0 - .1, py0 + .9, py0 + 1.9, py1)]; vine([(px0, py0 - .2, .1), (px0 + .15, py0 - .22, 1.4), (px0 - .12, py0 - .2, 2.6), (px0 + .1, py0 - .2, 3.5)], lf, dens=30, size=.24, spread=.14)
        wm_ = [petal(a, b, .4) for a, b in (('#9E78F0', '#D6BEFF'), ('#C77CF0', '#F0C4FF'))]                 # hanging flower clusters
        for i in range(30):
            x = R.uniform(px0 - .3, px1 + .4); y = py0 - .42 + abs(R.gauss(0, .22)) if i < 22 else R.uniform(py0, py1); L = R.uniform(.55, 1.15); pts = []
            for j in range(int(70 * L)): t = R.random() ** .8; q = .15 * (1 - t) ** .7 + .015; a = R.uniform(0, T); pts.append((x + q * math.cos(a), y + q * math.sin(a), ph + .34 - t * L))
            blooms(pts, wm_[i % 2], .14, BLOOM, tilt=1.2)
    else:
        dv = M('#7A6A3E', '#A08C50', .7, var=.4, bump=0, age='none', clear=.2); vine([(px0 - .3, py0 - .1, ph + .3), (px0 + 1.0, py0 - .1, ph - .2), (px0 + 2.2, py0 - .1, ph - .9), (px1 + .1, py0 - .2, 1.6)], dv, dens=20, size=.24, spread=.2); vine([(px0, py0 - .2, .1), (px0 + .15, py0 - .22, 1.4), (px0 - .12, py0 - .2, 2.6), (px0 + .1, py0 - .2, 3.5)], ivym(), dens=34, size=.26, spread=.16); vine([(px0, py1, ph + .4), (px0 + 1.4, py1, ph + .4), (px1, py1, ph + .3)], ivym(), dens=30, size=.26, spread=.18); [kelp(px0 + .4 + i * .55, py0 - .12, ph - .15 - .21 * i, L, kelpm(), .13) for i, L in enumerate((.9, .6, 1.1, .7, .5))]
    if not r_:                                                                                       # strings of little lamps
        def garland(a, b, sag, n=13):
            a, b = Vector(a), Vector(b); pt = lambda t: a.lerp(b, t) - Vector((0, 0, sag * 4 * t * (1 - t))); tube([tuple(pt(i / 24)) for i in range(25)], .012, M('#3A2A30', None, .6, bump=0), 1, 6)
            for i in range(n): q = pt((i + .5) / n); rod(q, q - Vector((0, 0, .06)), .022, g_, seg=8); ball(q.x, q.y, q.z - .115, .06, glowm('#FFC95E', 5), (1, 1, 1.15), 14)
        garland((px1 + .2, py0 - .2, ph + .2), (lx - R0(4.6) * .75, ly - R0(4.6) * .7, 4.7), .55, 9); garland((px0 - .1, py0 - .3, ph + .1), (px1 + .2, py0 - .3, ph + .15), .32, 10)
    # balustrade
    part(3); by = 4.75; bx = 4.75; kr = stone(); railing((-6.2, by, 0), (-2.0, by, 0), .95, tr, .27, () if not r_ else (9, 10, 11)); railing((-2.0, by, 0), (1.35, by, 0), .95, tr, .27, () if not r_ else (3, 4)); railing((bx, 1.6, 0), (bx, -2.2, 0), .95, tr, .27, () if not r_ else (6, 7, 8, 9)); railing((bx, -2.2, 0), (bx, -5.6, 0), .95, tr, .27)
    box(0, by + .1, -.6, 13, .7, 1.18, blocks(), .05); box(bx + .1, -2, -.6, .7, 13, 1.18, blocks(plane='yz'), .05)
    for x, y in ((-2.0, by), (bx, -2.2)):
        if not r_: t = urn(x, y, 1.02, .62, tr, sq=False); bush((x, y, t + .1), .25, leafm(), 170, .15); blooms([(x + R.gauss(0, .16), y + R.gauss(0, .16), t + .28 + R.uniform(-.1, .1)) for _ in range(18)], mari(), .18)
        else: tuft(x, y, 1.05, weed(), 24, .55)
    if not r_: gull(bx, -.35, .98, 1.15, -2.0)
    # floor
    part(4); fm = M('#ffffff', None, .32 if not r_ else .6, coat=.4, bump=.05, age='tile', img=('compass', 'xy', 12, 12, -6 + .35, -6 - 2.0)); box(-.6, -2.6, -.1, 11.4, 15.0, .2, fm, 0)
    if r_: [puddle(x, y, q) for x, y, q in ((.6, -3.6, 1.0), (-2.6, -.9, .6), (2.6, .2, .6))]; [tuft(x, y, 0, weed(), 22, .55) for x, y in ((-3.9, -1.6), (-.4, -4.9), (1.4, -1.0), (3.9, -1.2), (.4, 2.0), (3.6, -4.6), (-1.4, -2.2))]; rubble(3.6, .7, 0, 9, .42, tr, .5); starfish(1.4, -4.7, .03, .2, M('#FF8A4A', '#FFB070', .6, age='none')); rubble(.6, 1.2, 0, 6, .3, tr, .4)
    else: blooms([(R.uniform(-4, 1.6), R.uniform(-3.2, 1.2), .01) for _ in range(46)], petal('#9A62E4', '#D0A8F8'), .10, leafa(.8, .2, 3), tilt=.25)
    # sofa
    part(5); sx, sy = -2.55, 1.05; rat = M('#C98A4E', '#E8B878', .6, bump=.9, bs=34, age='wood', coat=.2); cu = velvet('#FFF0DC', '#FFFFFF') if not r_ else velvet('#A8A08E', '#C4BCA8'); an0, an1 = -1.18, 1.18; q0_ = 1.55
    with made() as g:
        A_ = lambda q, z, a0=an0, a1=an1, n=36: [(q * math.sin(a0 + (a1 - a0) * i / n), q * math.cos(a0 + (a1 - a0) * i / n) - .75, z) for i in range(n + 1)]
        sweep(A_(q0_, .06), [(-.42, 0), (.44, 0), (.44, .32), (-.42, .32)], rat); sweep(A_(q0_ + .40, .06), [(-.10, 0), (.08, 0), (.12, .66), (.10, .74), (.02, .78), (-.06, .74), (-.10, .66)], rat); sweep(A_(q0_ - .42, .34), sc_(TORUS, .3), g_)
        [lathe([(.05, 0), (.06, .06), (.04, .08)], g_, (q0_ + d_) * math.sin(a), (q0_ + d_) * math.cos(a) - .75, 0, 12) for a in (-1.1, -.4, .4, 1.1) for d_ in (-.35, .4)]
        for i in range(5):
            a = an0 + (an1 - an0) * (i + .5) / 5
            if r_ and i in (1, 4): continue
            o = cushion(q0_ * math.sin(a) * .99, q0_ * math.cos(a) * .99 - .75 - .02, .48, .72, .78, .24, cu, (0, 0, -a) if not r_ else (.05, .08 * (i - 2), -a), None if r_ else M(TEAL, TEAL2, .6), 6)
            cushion((q0_ + .27) * math.sin(a), (q0_ + .27) * math.cos(a) - .75, .80, .66, .46, .2, cu, (1.32, 0, -a), None if r_ else M(TEAL, TEAL2, .6), 5)
        if not r_:
            for a, c1, c2, w, tl in ((-.98, CORAL, CORAL2, .44, 0), (-.72, '#F5B21E', '#FFD25E', .36, .2), (.05, TEAL, TEAL2, .42, -.1), (.72, '#8E5BE0', '#C09AF8', .40, .15), (1.0, CORAL, CORAL2, .44, 0)): cushion((q0_ + .06) * math.sin(a), (q0_ + .06) * math.cos(a) - .75, .60 + w * .42, w, w, .17, velvet(c1, c2), (1.18, tl, -a), g_)
            grid(lambda u, v: ((q0_ + .55 - 1.05 * v) * math.sin(.36 + .28 * u), (q0_ + .55 - 1.05 * v) * math.cos(.36 + .28 * u) - .75, (.86 if v < .15 else .86 - .22 * min(1, (v - .15) / .2)) + .015 * math.sin(u * 20) - max(0, v - .92) * 4), 30, 30, M('#19B5B4', '#7ADAD4', .9, sheen=.6, bump=.4, bs=60)).modifiers.new('s', 'SOLIDIFY').thickness = .02
    group(g.o, (sx, sy + .1, 0), (0, 0, .10), 1.12)
    if r_: tuft(sx - .2, sy + .9, .4, weed(), 24, .6); crab(sx + .55, sy + 1.12, .72, .9, .2)
    # telescope
    part(6); tx, ty = 2.75, -2.75
    with made() as g: telescope(); 
    group(g.o, (tx, ty, .12 if not r_ else 0), (0, 0, -.85), 1.28)
    lathe([(.98, 0), (1.0, .04), (1.0, .10), (.96, .12), (.001, .12)], tr, tx, ty, 0, 60, wob=0 if not r_ else .06); sweep(ringp(tx, ty, .02, .995, 60), sc_(TORUS, .25), g_, closed=True) if not r_ else tuft(tx - .5, ty - .4, .1, weed(), 24, .55)
    if not r_:                                                                                       # a crate of charts beside it
        with made() as g: box(0, 0, .28, .7, .5, .56, M('#C98B4E', '#E2AE70', .6, kind='wood', age='wood'), .03); [box(x, 0, .28, .06, .53, .58, g_, .01) for x in (-.28, .28)]; [rod((-.3 + i * .17, -.1 + .06 * (i % 2), .62 + .05 * (i % 2)), (.05 + i * .17, .12, .66 + .05 * (i % 2)), .05, M('#FFF3D8', '#F3DDB0', .8, bump=0), seg=14) for i in range(3)]
        group(g.o, (3.75, -3.6, 0), (0, 0, .5), 1.0)
    # pots in the near corner
    part(7)
    for x, y, q, h, c in ((1.75, -5.0, .46, .62, 0), (2.55, -4.85, .34, .46, 1)):
        pot(x, y, 0, q, h, M('#19A0A6', '#3CCBC4', .18, coat=1, bump=.05, bs=3, age='tile') if c else None, r_ and c == 0)
        if r_: tuft(x, y, h * .9, weed(), 26, .6)
        else: bush((x, y, h + q * .5), q * .95, leafm(), int(700 * q), .19); blooms([(x + R.gauss(0, q * .5), y + R.gauss(0, q * .5) - .05, h + q * 1.15 + R.uniform(-.14, .14)) for _ in range(int(60 * q))], mari() if not c else petal('#E8407E', '#FF86B4'), .27 if not c else .22)
    # fire bowl and lanterns
    part(7); fx, fy = -2.15, -1.95; q = .78
    lathe([(q * .55, 0), (q * .58, .06), (q * .36, .14)] + spl([(q * .36, .14), (q * .40, .24), (q * .86, .42), (q * 1.0, .62)], 6) + [(q * 1.06, .64), (q * 1.06, .72), (q * .92, .72), (q * .82, .60), (.001, .58)], M('#F7C0A4', '#FFDCC4', .4, coat=.5, kind='marble', sc=1.5), fx, fy, 0, 64, (16, .07, .16, .60), wob=0 if not r_ else .03)
    if not r_:
        sweep(ringp(fx, fy, .70, q * .98, 48), sc_(TORUS, .3), g_, closed=True); [krock(fx + R.gauss(0, .26), fy + R.gauss(0, .26), .64, R.uniform(.08, .13), M('#4A2A24', '#8A3A20', .8, glow=.6, age='none'), i) for i in range(16)]
        k = NT('fire'); x, y, z = k.xyz(k.pos()); c = k.mix(k.ss(z, .80, 1.45), '#FFD65A', '#FF5A1A'); e = k.n.new('ShaderNodeEmission'); k.put(e.inputs[0], c); e.inputs[1].default_value = 1.35; k.L.new(e.outputs[0], k.out.inputs[0])
        for i in range(11): a = T * i / 10; qq = 0 if i == 10 else .24; h = 1.0 if i == 10 else R.uniform(.42, .74); w = .14 if i < 10 else .21; ph_ = R.uniform(0, T); X_, Y_ = fx + qq * math.cos(a), fy + qq * math.sin(a); o = grid(lambda u, v, w=w, h=h, ph_=ph_, X_=X_, Y_=Y_: (lambda q: (X_ + q * math.cos(u * T) + .13 * h * math.sin(v * 5 + ph_) * v, Y_ + q * math.sin(u * T) + .06 * math.cos(v * 4 + ph_) * v, .62 + h * v))(w * math.sin(P * min(1, v ** .62)) ** .8 + .001), 16, 22, k.m); o.visible_shadow = False
        lamp(fx, fy, 1.15, 150, '#FF9A44', .25)
        for x, y, s, a in ((-3.45, -2.35, 1.25, 0), (-3.0, -3.0, .95, .4), (-1.05, -2.9, .85, .2), (.05, .15, 1.05, .1)): lantern(x, y, .72 * s, s); lathe([(.19 * s, 0), (.19 * s, .03), (.12 * s, .05)], g_, x, y, 0, 6, deg=20)
        lathe([(.30, 0), (.32, .1), (.30, .42), (.32, .44), (.28, .45), (.001, .45)], velvet(TEAL, TEAL2), -.72, -1.15, 0, 40); [tube(ringp(-.72, -1.15, h, .315, 32), .02, g_, 1, 8, True) for h in (.05, .43)]; plate(-.72, -1.15, .47, .22, M('#FFFFFF', '#FFF3EA', .12, coat=1, bump=0)); teapot(-.74, -1.12, .49, .7, M(CORAL, CORAL2, .12, coat=1, bump=0), .4)
    else:
        tuft(fx, fy, .6, weed(), 34, .7); [krock(fx + R.gauss(0, .26), fy + R.gauss(0, .26), .62, R.uniform(.08, .13), M('#2E2C2A', '#4A4642', .9, age='none'), i) for i in range(8)]; [group(gq_.o, (x, y, z), rt) for x, y, z, rt, gq_ in [((-3.2), -2.5, .2, (1.4, .2, .5), made()), (-1.0, -2.9, .17, (1.5, 0, 2.2), made())] if [gq_.__enter__(), lantern(0, 0, .35, 1.1, False), gq_.__exit__()]]; rubble(-3.6, -3.0, 0, 5, .28, tr, .3)
ROOMS = [gate, fountain_court, tea_room, ballroom, terrace]
def build(k, ruined):
    bpy.ops.wm.read_factory_settings(use_empty=True); S.mats = {}; S.flat = []; S.posts = []; S.ru = ruined; S.part = 0; S.R = random.Random(100 + k); kit._m.clear(); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transparent_max_bounces = 14; c.transmission_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    s.render.threads_mode = 'FIXED'; s.render.threads = 5; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.view_settings.exposure = .42 if ruined else 0; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.render.resolution_x, s.render.resolution_y = 900, 1200; ROOMS[k](); finish()
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; k = int(a[0]); os.makedirs(OUT, exist_ok=True); json.dump({str(i): {'name': n, 'parts': p} for i, (n, p) in NAMES.items()}, open(f'{OUT}/names.json', 'w'))
    if a[1] == 'id': [(build(k, q == 0), idmap(f'{OUT}/id{k}_{q}.npz')) for q in (0, 1)]; print('IDS', flush=True)
    else:
        t = time.time(); build(k, a[1] == '0'); s = bpy.context.scene; s.render.resolution_percentage = int(a[2]); s.cycles.samples = int(a[3]); print('BUILT', round(time.time() - t, 1), len(s.objects), sum(len(o.data.polygons) for o in s.objects if o.type == 'MESH'), flush=True); s.render.filepath = f'{OUT}/' + (a[4] if len(a) > 4 else f'r{k}_{a[1]}') + '.png'; bpy.ops.render.render(write_still=True); print('DONE', round(time.time() - t, 1), flush=True)
