# Queen Match's art: python web/shots/low.py blender-headless.cmd --python art/queen.py -- <outdir> <size percent> [names]
# Pieces, blockers, boosters, Queen Marigold and the palace rooms. Every shape is written here; nothing is loaded from outside.
# Rounded shapes are distance fields (numpy) turned into meshes, with their colours painted by position.
import os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BIG = {'p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'lance', 'box', 'dove', 'orb', 'b_hammer', 'b_row', 'b_col', 'b_shuffle'} # shown larger, so made at 256
def finish(src, dst, names, q=90):
    """python art/queen.py finish <from> <to> [names]: crops, fits the tile, adds a thin deep edge so pale things hold on a cream board."""
    from PIL import Image, ImageFilter
    import numpy as np, glob
    os.makedirs(dst, exist_ok=True); tot = 0
    for f in sorted(glob.glob(src + '/*.png')):
        n = os.path.basename(f)[:-4]
        if names and n not in names: continue
        im = Image.open(f).convert('RGBA'); a = np.asarray(im, np.float32) / 255; a[..., :3] *= a[..., 3:]; size = 256 if n in BIG else 192; S = size * 4; z_ = size / 192; full = n == 'ribbon'
        bb = (0, 0) + im.size if full else im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox(); m = 0 if full else (4 if n == 'vine' else round(12 * z_))
        ch = [Image.fromarray(a[..., k]).crop(bb) for k in range(4)]; w, h = ch[0].size; k = (S - 2 * m) / max(w, h); w, h = round(w * k), round(h * k); o = np.zeros((S, S, 4), np.float32); x, y = (S - w) // 2, (S - h) // 2
        for i in range(4): o[y:y + h, x:x + w, i] = np.clip(np.asarray(ch[i].resize((w, h), Image.LANCZOS)), 0, 1)
        def blur(z, r): return np.asarray(Image.fromarray(np.uint8(np.clip(z, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
        A = o[..., 3]; r = 0 if full else round(5 * z_); al = Image.fromarray(np.uint8(A * 255)); D = np.asarray(al.filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.GaussianBlur(1.6 * z_)), np.float32) / 255 if r else A
        ba = blur(A, 14 * z_) + 1e-3; c = np.stack([blur(o[..., i], 14 * z_) / ba for i in range(3)], -1); g = c.mean(-1, keepdims=True); c = np.clip(g + (c - g) * 1.5, 0, 1) * .42; e = D * .8 * (1 - A)
        O = np.concatenate([o[..., :3] + c * e[..., None], (A + e)[..., None]], -1); T = np.stack([np.asarray(Image.fromarray(O[..., i]).resize((size, size), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(T[..., 3:], 0, 1); rgb = np.clip(T[..., :3] / np.maximum(al, 1e-3), 0, 1)
        g = (rgb * (.3, .59, .11)).sum(-1, keepdims=True); rgb = np.clip(g + (rgb - g) * 1.08, 0, 1); im = Image.fromarray(np.uint8(np.concatenate([rgb, al], -1) * 255 + .5), 'RGBA'); sh = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.0, 45, 2)); sh.putalpha(im.getchannel('A')); p = f'{dst}/{n}.webp'; sh.save(p, quality=q, method=6, alpha_quality=95); tot += os.path.getsize(p)
    print(tot // 1024, 'KB')
if len(sys.argv) > 1 and sys.argv[1] == 'finish': finish(sys.argv[2], sys.argv[3], sys.argv[4:]); sys.exit()
from kit import *
import kit, numpy as np, openvdb
P = math.pi
def lin(h): return np.array(hexc(h)[:3], np.float32)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)

# ---- materials
def cm(col=None, rough=.22, coat=1.0, metal=0, edge=1.0, sub=0.0, glow=0, bump=None, trans=0, alpha=1, sheen=0):
    'Candy: the colour grows deeper and richer where the surface turns away, which keeps outlines crisp. No colour: use the painted one.'
    m = bpy.data.materials.new('cm'); m.use_nodes = True; t = m.node_tree; n = t.nodes; L = t.links; p = n['Principled BSDF']
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .04; p.inputs['Subsurface Weight'].default_value = sub; p.inputs['Subsurface Radius'].default_value = (.12, .05, .03); p.inputs['Transmission Weight'].default_value = trans; p.inputs['Alpha'].default_value = alpha; p.inputs['Sheen Weight'].default_value = sheen
    if col: c = n.new('ShaderNodeRGB'); c.outputs[0].default_value = hexc(col)
    else: c = n.new('ShaderNodeVertexColor'); c.layer_name = 'Col'
    out = c.outputs[0]
    if edge:
        lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; mp = n.new('ShaderNodeMapRange'); mp.inputs[1].default_value = .15; mp.inputs[2].default_value = .95; mp.inputs[3].default_value = 1; mp.inputs[4].default_value = 1 + 1.1 * edge; L.new(lw.outputs[1], mp.inputs[0])
        g = n.new('ShaderNodeGamma'); L.new(out, g.inputs[0]); L.new(mp.outputs[0], g.inputs[1]); mv = n.new('ShaderNodeMapRange'); mv.inputs[1].default_value = .3; mv.inputs[2].default_value = 1; mv.inputs[3].default_value = 1; mv.inputs[4].default_value = 1 - .45 * edge; L.new(lw.outputs[1], mv.inputs[0])
        h = n.new('ShaderNodeHueSaturation'); L.new(g.outputs[0], h.inputs['Color']); L.new(mv.outputs[0], h.inputs['Value']); out = h.outputs[0]
    L.new(out, p.inputs['Base Color'])
    if glow: L.new(out, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
    if bump:
        ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = bump[0]; ns.inputs['Detail'].default_value = 4; tc = n.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], ns.inputs['Vector']); b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump[1]; b.inputs['Distance'].default_value = .03; L.new(ns.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    return m
def gold(c='#FFC02E', r=.12): return cm(c, r, .6, 1, .4, 0, .13)

# ---- shapes from distance fields
def mesh(name, v, f, m, col=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], [tuple(int(i) for i in q) for q in f]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(me.vertices), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    return o
def sdf(f, lo, hi, step, m, col=None, at=(0, 0, 0), rot=(0, 0, 0), smooth=1):
    'Mesh of the places where f(x, y, z) < 0. col(x, y, z) paints it.'
    lo = np.array(lo, float); hi = np.array(hi, float); N = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [np.float32(lo[i] + np.arange(N[i]) * step) for i in range(3)]; X, Y, Z = np.meshgrid(*ax, indexing='ij', sparse=True)
    d = np.broadcast_to(f(X, Y, Z), tuple(N)).astype(np.float32); d = np.clip(d, -4 * step, 4 * step).copy()
    for i in range(3): e = [slice(None)] * 3; e[i] = 0; d[tuple(e)] = 4 * step; e[i] = -1; d[tuple(e)] = 4 * step
    g = openvdb.FloatGrid(4 * step); g.copyFromArray(d); v, q = g.convertToQuads(0.0); v = np.float32(v * step + lo); q = q[:, ::-1]
    c = None
    if col is not None:
        c = col(v[:, 0], v[:, 1], v[:, 2]); c = np.stack([np.broadcast_to(k, len(v)) for k in c], 1) if isinstance(c, (tuple, list)) else c
    o = mesh('sdf', v, q, m, c); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if smooth: s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 2 * smooth
    o.location = at; o.rotation_euler = rot; return o
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(X, Y, Z, c, r): # near-true distance to an ellipsoid
    x, y, z = (X - c[0]), (Y - c[1]), (Z - c[2]); k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-6; return k0 * (k0 - 1) / k1
def cap(X, Y, Z, a, b, r1, r2=None):
    'A rounded stick from a to b.'
    r2 = r1 if r2 is None else r2; a = np.array(a, np.float32); d = np.array(b, np.float32) - a; h = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1); return np.sqrt((X - a[0] - h * d[0]) ** 2 + (Y - a[1] - h * d[1]) ** 2 + (Z - a[2] - h * d[2]) ** 2) - (r1 + (r2 - r1) * h)
def spline(pts, n=12, closed=False):
    'Smooth line through points of any dimension.'
    p = np.array(pts, float); k = len(p); g = (lambda i: p[i % k]) if closed else (lambda i: 2 * p[0] - p[1] if i < 0 else 2 * p[-1] - p[-2] if i >= k else p[i]); out = []
    for i in range(k if closed else k - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out)
def poly2(X, Z, pts):
    'Signed distance to a flat outline; negative inside.'
    X, Z = np.broadcast_arrays(X, Z); d = np.full(X.shape, 1e9, np.float32); s = np.ones(X.shape, np.float32); n = len(pts); pts = np.asarray(pts, float) + [1.37e-5, 2.11e-5]
    for i in range(n):
        a, b = pts[i], pts[i - 1]; ex, ez = b[0] - a[0], b[1] - a[1]; wx, wz = X - a[0], Z - a[1]; h = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez + 1e-12), 0, 1); d = np.minimum(d, (wx - ex * h) ** 2 + (wz - ez * h) ** 2)
        c1, c2, c3 = Z >= a[1], Z < b[1], ex * wz > ez * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def pillow(pts, H, R, m, col=None, step=.014, at=(0, 0, 0), rot=(0, 0, 0), warp=None, base=.02):
    'A flat outline (x, z) blown up like a cushion: H thick, R how soon it reaches that.'
    pts = np.array(pts); lo = pts.min(0) - .06; hi = pts.max(0) + .06; Hm = H * 1.6 + .08; c = {}
    def f(X, Y, Z):
        d = poly2(X[:, 0, :], Z[:, 0, :] if Z.shape[0] > 1 else np.broadcast_to(Z[0, 0, :], (X.shape[0], Z.shape[2])), pts)[:, None, :]; i = np.clip(-d / R, 0, 1); h = base + (H - base) * np.sqrt(1 - (1 - i) ** 2)
        if warp: h = h + warp(X, Z, -d) * np.clip(-d / .06, 0, 1)
        return smax(np.abs(Y) - h, np.broadcast_to(d, (d.shape[0], 1, d.shape[2])), .015)
    k = (lambda x, y, z: col(x, y, z, -poly2(x, z, pts))) if col else None
    return sdf(f, (lo[0], -Hm, lo[1]), (hi[0], Hm, hi[1]), step, m, k, at, rot)
def lathe(prof, m, at=(0, 0, 0), rot=(0, 0, 0), n=10, seg=128, col=None, sc=(1, 1, 1), raw=False):
    p = np.array(prof, float) if raw else spline(prof, n); p[:, 0] = np.maximum(p[:, 0], .0005); a = np.arange(seg) * 2 * P / seg; k = len(p); v = np.stack([np.outer(p[:, 0], np.cos(a)), np.outer(p[:, 0], np.sin(a)), np.outer(p[:, 1], np.ones(seg))], 2).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(k - 1), np.arange(seg), indexing='ij'); j2 = (j + 1) % seg; f = np.stack([i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j], 2).reshape(-1, 4)
    c = None if col is None else col(v[:, 0], v[:, 1], v[:, 2]); o = mesh('lathe', v, f, m, c); o.location = at; o.rotation_euler = rot; o.scale = sc; return o
def surf(fn, nu, nv, m, col=None, thick=0, at=(0, 0, 0), rot=(0, 0, 0)):
    'A sheet: fn(u, v) with u, v in 0-1.'
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); p = np.stack(np.broadcast_arrays(*fn(u, v)), 2).reshape(-1, 3); i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); f = np.stack([i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1], 2).reshape(-1, 4)
    o = mesh('surf', p, f, m, None if col is None else col(u.ravel(), v.ravel()))
    if thick: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('b', 'BEVEL'); b.width = thick * .45; b.segments = 3; b.limit_method = 'ANGLE'
    o.location = at; o.rotation_euler = rot; return o
def tube(pts, r, m, n=10, closed=False, r2=None):
    'A smooth pipe, tapering to r2.'
    p = spline(pts, n, closed); o = curve([tuple(q) for q in p], r, m, closed)
    if r2 is not None:
        k = len(p) - 1
        for i, b in enumerate(o.data.splines[0].bezier_points): b.radius = 1 + (r2 / r - 1) * i / k
    return o
def grad(t, stops):
    'Colour ramp in linear light.'
    t = np.asarray(t, np.float32); xs = [s[0] for s in stops]; cs = np.stack([lin(s[1]) for s in stops]); return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)
def mixc(a, b, t): t = np.clip(t, 0, 1)[..., None]; return a * (1 - t) + b * t
def group(fn, at=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    'Runs fn and moves everything it made.'
    before = set(bpy.data.objects); fn(); e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if o.parent is None: o.parent = e
    e.location = at; e.rotation_euler = rot; e.scale = (sc,) * 3; return e

# ---- the studio for small things
def look(exposure=0, view='Khronos PBR Neutral'):
    v = bpy.context.scene.view_settings; v.view_transform = view; v.look = 'None'; v.exposure = exposure
def mirror():
    t = bpy.context.scene.world.node_tree; n = t.nodes; L = t.links; a = n['Background']; b = n.new('ShaderNodeBackground'); mx = n.new('ShaderNodeMixShader'); lp = n.new('ShaderNodeLightPath'); tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange'); cr = n.new('ShaderNodeValToRGB'); mr.inputs[1].default_value = -1
    L.new(tc.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs[2], mr.inputs[0]); L.new(mr.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], b.inputs[0]); b.inputs[1].default_value = 1.0
    e = cr.color_ramp.elements; e[0].color = hexc('#E8C49A'); e[1].color = hexc('#FFFFFF')
    for p, c in ((.32, '#D09A66'), (.42, '#5A3418'), (.47, '#3A200E'), (.53, '#8A5A34'), (.59, '#F0E8DE'), (.72, '#D4DEEA'), (.86, '#FFFFFF')): e.new(p).color = hexc(c)
    L.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); L.new(a.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], n['World Output'].inputs[0])
def studio(res, ortho=2.5, samples=96, tilt=14, at=(0, 0, 0), exposure=0.0):
    reset(res, res, int(os.environ.get('SAMPLES', samples)), 3, True); look(exposure); kit._m.clear(); world('#EEF2FF', .62); mirror(); t = math.radians(tilt); o = cam(at[0], at[1] - 12 * math.cos(t), at[2] + 12 * math.sin(t), at, 50, ortho)
    for x, y, z, r_, e, c in ((-2.7, -4.4, 5.0, 2.0, 290, '#FFF1DC'), (-1.7, -5.2, 4.4, .55, 90, '#FFFFFF'), (3.8, -4.6, .8, 2.8, 90, '#CFEBFF'), (3.2, 3.4, 3.0, 1.8, 560, '#EAF8FF'), (-3.8, 2.8, 1.0, 1.8, 330, '#FFF0E0'), (0, -3.5, -4.4, 3, 50, '#FFD9CC')): area(x + at[0], y + at[1], z + at[2], r_, e, c, at).data.shape = 'DISK'
    for o_ in bpy.data.objects:
        if o_.type == 'LIGHT' and (o_.location.z < at[2] - 2 or o_.data.energy == 90): o_.visible_glossy = False
    return o

A = {}
def art(res=520, ortho=2.5, **k):
    def d(f): A[f.__name__] = lambda: (studio(res, ortho, **k), f()); return f
    return d
def leafp(L=1, W=.4, n=9): return spline([(0, 0), (W * .7, L * .22), (W, L * .5), (W * .55, L * .82), (0, L), (-W * .55, L * .82), (-W, L * .5), (-W * .7, L * .22)], n, True)[:-0 or None]
def leaf3(at, L, W, rot, c=('#0C7A35', '#3FC24E'), H=.09, m=None):
    def col(x, y, z, d): v = np.abs(np.abs(x) * .9 + (z % (L * .24)) - L * .12); return mixc(grad(z / L, [(0, c[0]), (.6, c[1]), (1, c[1])]), lin(c[0]), np.maximum(1 - np.abs(x) / (L * .022), .55 - v / (L * .035)))
    return pillow(leafp(L, W), H, W * .8, m or cm(None, .25, .9), col, max(.01, L * .016), at, rot, lambda X, Z, d: -.35 * H * np.exp(-(X / (.06 * L)) ** 2))

# ---- 0 rose
@art()
def p0():
    rim, mid, deep = lin('#FF6673'), lin('#EE0029'), lin('#5A0014')
    def petal(a, r0, r1, h0, h1, w, curl, tw=0.0, mm=[None]):
        def f(u, v):
            s = u * 2 - 1; top = 1 - .22 * np.abs(s) ** 2.6; q = v * top; r = r0 + (r1 - r0) * q ** .8 + curl * np.clip(q - .72, 0, 1) ** 2 * 6 + .05 * s + tw * s; ang = a + s * w * (.45 + .55 * np.sin(np.minimum(q, .8) / .8 * P / 2)); h = h0 + (h1 - h0) * q ** 1.15 - curl * np.clip(q - .8, 0, 1) ** 2 * 9
            return r * np.cos(ang), -h, r * np.sin(ang)
        surf(f, 40, 30, M, lambda u, v: mixc(mixc(np.tile(deep, (len(u), 1)), mid, (v - .32) * 2.2), rim, (v - .9) * 10), .09)
    M = cm(None, .12, .6, 0, .75, .03)
    for k in range(5): petal(k * 2 * P / 5 + P / 2, .2, 1.02, -.2, .16, .86, .3)
    for k in range(4): petal(k * P / 2 + P / 4 + .2, .18, .76, -.02, .5, 1.0, .26)
    for k in range(3): petal(k * 2 * P / 3 + .5, .12, .46, .15, .74, 1.3, .16)
    def swirl(u, v): t = u * 2.5 * P + .6; r = .05 + .17 * u + .05 * v ** 2 * u; return r * np.cos(t), -(.35 + v * (.56 - .1 * u)), r * np.sin(t)
    surf(swirl, 120, 14, M, lambda u, v: mixc(mixc(np.tile(deep, (len(u), 1)), mid, v * 1.3), rim, (v - .8) * 6), .07)
    ball(0, .02, 0, .35, cm('#7A0220', .5, 0), (1, .5, 1))
    for a in (-.95, .95): leaf3((a * .42, .25, -.42), .98, .36, (-.15, a * 2.35, 0))

# ---- 1 teacup
@art(tilt=22)
def p1():
    group(cup, (-.1, 0, -.02), (0, 0, 0), .94)
def cup():
    B = cm('#1465F0', .16); W = cm('#FFFFFF', .2, 1, 0, .5); g = gold()
    prof = [(0, -.62), (.34, -.62), (.4, -.58), (.37, -.52), (.6, -.4), (.79, -.06), (.85, .34), (.9, .6)]
    k = (.9, .9, 1.32); lathe(prof, B, n=12, sc=k); lathe([(.9, .6), (.88, .63), (.84, .6), (.8, .36), (.72, 0), (.45, -.3), (0, -.36)], W, n=12, sc=k); lathe([(0, .44), (.4, .44), (.815, .44)], cm('#C2601A', .06, 1, 0, .4), sc=k); lathe([(.905, .55), (.945, .585), (.915, .635), (.87, .655), (.825, .63), (.835, .57)], g, n=8, sc=(.9, .9, 1.2), at=(0, 0, .07))
    tube([(.7, -.02, .56), (.92, -.02, .72), (1.16, -.02, .58), (1.13, -.02, .12), (.92, -.02, -.18), (.58, -.02, -.28)], .115, B, 8); ball(.99, -.02, .8, .115, g)
    lathe([(0, -.76), (.42, -.76), (.7, -.72), (.94, -.61), (1.0, -.57), (.99, -.53), (.92, -.55), (.68, -.65), (.4, -.67), (0, -.67)], sc=(1, 1, 1), at=(0, 0, -.1), m=cm('#2B7BFF', .16), n=8); lathe([(.985, -.585), (1.035, -.555), (.99, -.515), (.955, -.54)], g, at=(0, 0, -.1))
    # a white daisy on the front
    for k in range(6): a = k * P / 3; r = .25; x, z = r * math.cos(a), .16 + r * math.sin(a); o = ball(x, -math.sqrt(max(0, .725 ** 2 - x * x)) + (z - .16) * -.1, z, .165, W, (1, .35, 1))
    ball(0, -.75, .16, .14, cm('#FFC928', .14), (1, .6, 1))
    for x in (-.56, .56): ball(x, -.48, .2, .075, W, (1, .8, 1))

# ---- 2 pear
@art()
def p2():
    def f(X, Y, Z): d = smin(ell(X, Y, Z, (0, 0, -.32), (.92, .76, .70)), ell(X, Y, Z, (.05, 0, .36), (.47, .44, .42)), .42); return smax(d, -(np.sqrt((X - .07) ** 2 + Y ** 2 + (Z - .92) ** 2) - .16), .1)
    def col(x, y, z): c = grad((z + 1) / 1.9, [(0, '#0E8F2A'), (.35, '#35BE1C'), (.8, '#7FDC22'), (1, '#A8E838')]); b = np.exp(-(((x + .45) / .5) ** 2 + ((z + .3) / .55) ** 2)); return mixc(c, lin('#C8F04A'), b * .5)
    sdf(f, (-1.1, -.95, -1.15), (1.1, .95, 1.05), .02, cm(None, .16, .5, 0, .9, .05), col)
    tube([(.07, 0, .68), (.08, 0, .84), (.0, -.02, 1.0), (-.14, -.02, 1.1)], .075, cm('#7A4316', .4, .5), 6, r2=.11); leaf3((.1, -.03, .8), .86, .32, (0, 1.15, 0), ('#0B7A3A', '#1FAE4E'))
    for x, z in ((.25, -.45), (.4, -.2), (.1, -.62), (.45, -.55), (.22, -.12)): ball(x, -math.sqrt(max(.01, 1 - (x / .92) ** 2 - ((z + .32) / .70) ** 2)) * .76 - .002, z, .022, cm('#2C9A1C', .4, .3), (1, .4, 1))

# ---- 3 bell
@art()
def p3():
    g = cm('#FFCE1F', .12, .8, .85, .45, 0, .2); d = cm('#FFA216', .1, .6, 1, .45, 0, .12)
    lathe([(0, .74), (.2, .73), (.38, .62), (.48, .36), (.54, .02), (.66, -.3), (.9, -.52), (.98, -.6), (.96, -.7), (.86, -.72), (.7, -.62), (0, -.5)], g, n=12)
    lathe([(.935, -.545), (1.0, -.56), (1.03, -.63), (.99, -.7), (.94, -.7)], d); lathe([(.525, .1), (.585, .07), (.60, -.0), (.555, -.03)], d); lathe([(.60, -.13), (.645, -.16), (.665, -.21), (.62, -.23)], d)
    ball(0, -.1, -.8, .27, cm('#F08A10', .1, .8, 1, .5, 0, .05)); ring(0, 0, .86, .18, .085, g, (P / 2, 0, 0)); 
    # a sea-green stone in a raised collar
    lathe([(0, 0), (.2, 0), (.235, .04), (.2, .09), (0, .1)], d, (0, -.44, .33), (P / 2 - .22, 0, 0), 6); ball(0, -.53, .35, .165, cm('#00BFB2', .05), (1, .7, 1))

# ---- 4 butterfly
@art()
def p4():
    up = spline([(.04, .06), (.18, .5), (.5, .88), (.92, 1.0), (1.12, .8), (1.1, .42), (.85, .1), (.45, -.04)], 9, True); dn = spline([(.04, .02), (.4, .02), (.86, -.06), (1.03, -.34), (.95, -.72), (.66, -.98), (.34, -.8), (.12, -.38)], 9, True); M = cm(None, .12, 1, 0, .9)
    for s in (-1, 1):
        def cu(x, y, z, d, s=s):
            ax = np.abs(x); c = grad(np.hypot(x, z), [(0, '#5A12C8'), (.45, '#9A2DFA'), (1.1, '#8420F0')]); an = np.arctan2(z - .02, ax); rr = np.hypot(ax, z - .02)
            for a0, a1, r1, col_ in ((.93, .17, 1.02, '#D9A0FF'), (.55, .15, 1.0, '#C77BFF')): w = np.abs(an - a0) / a1; e = np.maximum(w * w + ((rr - .68) / (r1 - .68)) ** 2 - 1, -1); c = mixc(c, lin('#5A0FD0'), .5 - (e - .22) / .16); c = mixc(c, lin(col_), .5 - e / .16)
            return mixc(c, lin('#3D0AA0'), (.085 - d) / .02)
        def cd(x, y, z, d, s=s):
            ax = np.abs(x); c = grad(np.hypot(x, z), [(0, '#5A12C8'), (.4, '#A43CFF'), (1, '#8A24F0')]); e = ((ax - .62 + (z + .42) * .25) / .2) ** 2 + ((z + .44) / .27) ** 2 - 1; c = mixc(c, lin('#5A0FD0'), .5 - (e - .4) / .2); c = mixc(c, lin('#FF8FE6'), .5 - e / .2); c = mixc(c, lin('#FFD6F6'), .5 - (e + .72) / .2); return mixc(c, lin('#3D0AA0'), (.08 - d) / .02)
        q = lambda p: [(s * a, b) for a, b in p][::s]
        pillow(q(up), .15, .2, M, cu, at=(0, .06, 0), rot=(0, 0, -s * .16)); pillow(q(dn), .14, .18, M, cd, at=(0, -.04, 0), rot=(0, 0, -s * .1))
        for x, z in ((.98, .78), (.99, .56)): ball(s * x * .985, -.1 - .15, z, .05, cm('#FFFFFF', .2), (1, .5, 1))
        tube([(s * .04, -.1, .55), (s * .1, -.14, .85), (s * .28, -.16, 1.06)], .032, cm('#2E0A78', .3), 6); ball(s * .3, -.16, 1.07, .075, gold())
    def b(X, Y, Z): return smin(smin(cap(X, Y, Z, (0, -.12, .1), (0, -.12, -.62), .15, .07), ell(X, Y, Z, (0, -.14, .28), (.17, .17, .2)), .06), ell(X, Y, Z, (0, -.16, .55), (.17, .17, .16)), .04)
    sdf(b, (-.4, -.5, -.9), (.4, .3, .9), .014, cm(None, .25, .9), lambda x, y, z: mixc(np.tile(lin('#4A14B4'), (len(x), 1)), lin('#FFC23A'), (np.sin(z * 30) > .35) * (z < .1) * 1.))

# ---- 5 seashell
@art()
def p5():
    N = 7; hz = -.78; sp = 1.0
    def edge():
        o = []
        for t in np.linspace(-1, 1, 163): a = t * sp; k = abs(math.cos(t * N * P / 2 )); r = 1.68 * (1 - .22 * t * t) + .13 * math.sqrt(k); o.append((r * math.sin(a), hz + r * math.cos(a) - .05))
        return o + [(.4, hz + .0), (.5, hz - .16), (.36, hz - .3), (-.36, hz - .3), (-.5, hz - .16), (-.4, hz + .0)]
    def th(x, z): return np.arctan2(x, z - hz + .1) / sp, np.hypot(x, z - hz)
    def rib(X, Z, d): t, r = th(X, Z); return ((np.cos(t * N * P / 2) ** 2 + .015) ** .38 * .21 - .14) * np.clip((r - .15) / .5, 0, 1) * np.clip(1.15 - np.abs(t), 0, 1) ** .3
    def col(x, y, z, d):
        t, r = th(x, z); c = grad(r / 1.7, [(0, '#FF2F86'), (.35, '#FF6FAE'), (.68, '#FFB0D0'), (.95, '#FFF4F8')]); k = np.abs(np.cos(t * N * P / 2)); c = mixc(c, lin('#E82C7E'), np.clip(1 - k / .5, 0, 1) * .95 * (r > .2)); return mixc(c, lin('#FF7FB2'), np.exp(-((r - 1.02) / .06) ** 2) * .75 + np.exp(-((r - 1.36) / .045) ** 2) * .55)
    pillow(np.array(edge()) * .84 + [0, -.02], .34, .6, cm(None, .16, 1, 0, .55, .04), lambda x, y, z, d: col(x / .84, y, (z + .02) / .84, d), .0105, warp=lambda X, Z, d: rib(X / .84, (Z + .02) / .84, d))
    ball(0, -.3, -.72, .16, cm('#FFF6EE', .08, 1, 0, .5))

# ---- specials
@art(tilt=8, ortho=2.75)
def lance():
    'Points right along a row; the game turns it for a column.'
    n = 15
    def col(x, y, z): a = np.arctan2(y, x); s = np.sin(a + z * 8.5); return mixc(np.tile(lin('#FFF7E6'), (len(x), 1)), lin('#FF4256'), s * 9 + .5)
    def go():
        lathe([(0, 1.12), (.05, 1.1), (.24, .62), (.45, -.02), (.47, -.1), (0, -.1)], cm(None, .16), n=90, seg=200, col=col); lathe([(0, 1.24), (.06, 1.2), (.1, 1.1), (.13, .96), (.0, .94)], gold())
        lathe([(0, -.02), (.46, -.02), (.52, -.06), (.76, -.26), (.8, -.34), (.75, -.39), (.5, -.3), (0, -.24)], gold(), n=8); lathe([(.43, .06), (.52, .03), (.53, -.05), (.4, -.06)], cm('#0DB4B0', .12))
        for k in range(8): q = k * P / 4 + .2; ball(.64 * math.cos(q), .64 * math.sin(q), -.12, .055, cm('#0DB4B0', .1))
        lathe([(0, -.26), (.17, -.28), (.15, -.44), (.19, -.6), (.16, -.74), (0, -.74)], cm('#0B9FA2', .2)); lathe([(0, -.7), (.2, -.72), (.26, -.84), (.18, -.96), (0, -1.0)], gold()); lathe([(.15, -.47), (.21, -.5), (.15, -.53)], gold())
    group(go, (0, 0, 0), (0, P / 2, 0)).scale = (1.34, 1.34, 1)
    for s, k in ((1, 0), (-1, 1)): pillow([(-x, s * z) for x, z in spline([(.42, .1), (.56, .4), (.84, .5), (1.12, .74), (1.06, .5), (1.2, .4), (.9, .24), (.66, .05)], 6, True)][::s], .08, .14, cm('#FF4256' if k else '#FFF1DC', .28), at=(0, .16, 0))
@art(tilt=20)
def box_():
    T = cm('#08A9AC', .16); W = cm('#FFF6E4', .2); C = cm('#FF3E50', .18); g = gold(); D = cm('#063F52', .5, .2)
    kit.box(0, 0, -.44, 1.56, 1.2, .92, T, .14); kit.box(0, 0, .0, 1.72, 1.36, .2, C, .09); kit.box(0, 0, .09, 1.44, 1.08, .06, D, .03); kit.box(0, 0, -.88, 1.64, 1.28, .13, C, .06)
    for x in (-.56, 0, .56): kit.box(x, -.02, -.45, .16, 1.21, .74, W, .04)
    def star(x, z, y, s, m, h=.09): pillow([(x_ * s, z_ * s) for x_, z_ in [(math.sin(i * P / 5) * (1 if i % 2 == 0 else .52), math.cos(i * P / 5) * (1 if i % 2 == 0 else .52)) for i in range(10)]], h, s * .5, m, at=(x, y, z), step=.012)
    star(0, -.42, -.66, .36, g, .12)
    for x, y, a, c, n, h in ((-.44, .06, -.4, '#8A2BF0', C, .74), (.44, .06, .4, '#176BF5', C, .74), (0, -.1, 0, '#FFC300', C, .98)):
        def go(c=c, n=n, h=h):
            b = lin(c); lathe([(0, 0), (.225, 0), (.23, .04), (.23, h - .3), (.22, h - .26)], cm(None, .14), n=50, col=lambda x, y, z: mixc(np.tile(b, (len(x), 1)), lin('#FFFFFF'), np.sin(np.arctan2(y, x) * 2 + z * 13) * 6 - 1.5)); lathe([(.24, h - .3), (.3, h - .3), (.29, h - .25), (.13, h - .02), (0, h + .1)], n, n=6)
        group(go, (x, y, .02), (0, a, 0))
    tube([(.7, -.3, .06), (.86, -.42, .26), (.98, -.44, .1), (1.04, -.44, .3)], .035, cm('#5A3A20', .6, .1), 6)
    for k in range(7): q = k * 2 * P / 7; tube([(1.04, -.46, .36), (1.04 + .16 * math.cos(q), -.46, .36 + .16 * math.sin(q))], .03, cm('#FFD23A', .3, 0, 0, 0, 0, 3), 2, r2=.006)
    ball(1.04, -.46, .36, .07, cm('#FFF6C8', .3, 0, 0, 0, 0, 5))
A['box'] = A.pop('box_')
@art(tilt=6, ortho=2.9, at=(-.05, 0, .15))
def dove(): group(bird, (0, 0, 0), (0, -.5, 0))
def bird():
    W = cm(None, .24, .8, 0, .55, .05); white, sh = lin('#FFFFFF'), lin('#A9C6F2')
    def b(X, Y, Z): d = smin(ell(X, Y, Z, (.05, 0, -.2), (.62, .42, .42)), ell(X, Y, Z, (.58, 0, .34), (.3, .28, .29)), .3); d = smin(d, cap(X, Y, Z, (-.3, 0, -.2), (-.75, 0, -.12), .22, .1), .2); return d
    sdf(b, (-1.1, -.6, -.8), (1.1, .6, .8), .018, W, lambda x, y, z: mixc(np.tile(white, (len(x), 1)), sh, (-z - .25) * 1.8))
    for k, a in enumerate((-.35, -.05, .25)): pillow(spline([(-.0, -.1), (-.3, -.15), (-.52, -.1), (-.56, .02), (-.5, .12), (-.28, .13), (0, .08)], 6, True), .07, .1, W, lambda x, y, z, d: mixc(np.tile(white, (len(x), 1)), sh, (-x - .3) * 1.6), at=(-.62, -.02 * k, -.1 + k * .03), rot=(0, a, 0))
    def wing(y, rot, s=1.0, dark=0, ta=0, ls=1):
        for k, (L, a) in enumerate(((1.02 * ls, .0 + ta), (.98 * ls, -.32 + ta), (.86 * ls, -.62 + ta), (.7 * ls, -.94 + ta), (.52 * ls, -1.25 + ta))): pillow(spline([(-.1, 0), (-.15 * s, L * .4), (-.13 * s, L * .8), (0, L), (.13 * s, L * .82), (.15 * s, L * .4), (.1, 0)], 6, True), .075, .1, W, lambda x, y, z, d, L=L: mixc(mixc(np.tile(white, (len(x), 1)), sh, z / L * .75 + dark), lin('#6F9BE8'), (.022 - d) / .012 * .7), at=(-.02, y + .035 * k, -.12), rot=(rot, a, 0))
        pillow(spline([(-.34, -.05), (-.3, .28), (-.05, .5), (.16, .4), (.2, .05), (.05, -.16), (-.15, -.16)], 7, True), .1, .16, W, lambda x, y, z, d: np.tile(white, (len(x), 1)), at=(-.02, y - .06, -.1))
    wing(-.36, .12, 1.3, 0, .1, 1.15); wing(.4, -.15, 1.25, .35, .3, 1.15)
    ball(.72, -.24, .4, .062, cm('#1B1B2A', .05)); ball(.74, -.29, .425, .02, cm('#FFFFFF', .1, 1, 0, 0, 0, 2)); ball(.62, -.235, .27, .07, cm('#FFB3BE', .5, .2, 0, 0), (1, .3, .7)); lathe([(.085, 0), (.07, .1), (.0, .22)], cm('#FF9A1F', .2), at=(.85, -.02, .32), rot=(0, 1.75, 0), n=5)
    def crown_(): lathe([(.13, 0), (.15, .0), (.155, .07), (.13, .07)], gold(), n=4); [lathe([(.05, .04), (.035, .12), (0, .2)], gold(), at=(.125 * math.cos(q), .125 * math.sin(q), 0), n=4) for q in np.arange(6) * P / 3 - P / 2]; ball(0, -.15, .035, .035, cm('#FF3B5C', .1))
    group(crown_, (.5, -.02, .58), (0, -.2, 0), 1.25)
@art(tilt=10)
def orb():
    pal = ['#FF2E63', '#FF9A12', '#FFE233', '#2FD36B', '#19AFFF', '#8E3BFF']
    def col(x, y, z):
        r = np.hypot(x, z) / .92; a = np.arctan2(z, x) / (2 * P) + .55 * r ** 1.2 + .06 * np.sin(r * 9); t = (a * 6) % 6; k = np.floor(t).astype(int) % 6; f = t - np.floor(t); C = np.stack([lin(p) for p in pal]); c = C[k]; n = C[(k + 1) % 6]; c = mixc(c, n, (f - .86) / .14); return mixc(c, lin('#FFFFFF'), np.exp(-((f - .1) / .07) ** 2) * .75 * np.clip(r * 2 - .3, 0, 1) + np.exp(-(r / .16) ** 2))
    sdf(lambda X, Y, Z: ell(X, Y, Z, (0, 0, 0), (.92, .92, .92)), (-1.,) * 3, (1.,) * 3, .016, cm(None, .05, .45, 0, .8, 0, .1), col); g = gold()
    ring(0, 0, 0, 1.0, .085, g, (P / 2, 0, 0))
    for q in range(8): a = q * P / 4 + P / 8; ball(math.cos(a), -.05, math.sin(a), .125, cm('#FFFFFF' if q % 2 else '#0DB4B0', .08), (1, .8, 1))
    for x, z, s in ((-.36, .42, .24), (.42, -.4, .15)): poly([(math.sin(i * P / 4) * s * (1 if i % 2 == 0 else .2), math.cos(i * P / 4) * s * (1 if i % 2 == 0 else .2)) for i in range(8)], 0, .015, cm('#FFFFFF', .3, 0, 0, 0, 0, 3), 0, (P / 2, 0, 0), (x, -1.15, z)).visible_glossy = False

# ---- hat boxes: one, two and three layers
def bow(m, at, s=1.0, rot=(0, 0, 0), knot=None, tails=True):
    def go():
        for d in (-1, 1):
            pillow([(d * x, z) for x, z in spline([(0, .06), (.2, .26), (.48, .36), (.66, .2), (.62, -.06), (.4, -.14), (.18, -.1), (0, -.06)], 7, True)][::d], .15, .2, m, at=(0, 0, 0), rot=(0, 0, d * .25), warp=lambda X, Z, e: -.05 * np.exp(-((Z - .3 * np.abs(X)) / .035) ** 2) * (np.abs(X) < .42))
            if tails: pillow([(d * x, z) for x, z in spline([(.02, 0), (.16, -.05), (.34, -.3), (.52, -.5), (.36, -.5), (.28, -.62), (.12, -.34), (.0, -.1)], 6, True)][::d], .07, .1, m, at=(0, .04, 0))
        sdf(lambda X, Y, Z: ell(X, Y, Z, (0, 0, 0), (.13, .15, .15)), (-.2,) * 3, (.2,) * 3, .012, knot or m, at=(0, -.12, .02))
    return group(go, at, rot, s)
HAT = (('#FF8A3D', '#FFF3DF'), ('#FF6F91', '#FFF0F2'), ('#12B3AE', '#E9FFFB'))
def hatbox(z, h, R, k, turn=0):
    a, b = lin(HAT[k][0]), lin(HAT[k][1]); lid = cm(HAT[k][0], .16); g = gold(); L = .26 * min(1, h + .25)
    lathe([(0, 0), (R - .08, 0), (R - .04, .03), (R - .04, h), (0, h)], cm(None, .2), (0, 0, z), n=1, raw=True, seg=240, col=lambda x, y, zz: mixc(np.tile(b, (len(x), 1)), a, np.sin(np.arctan2(y, x) * 14 + turn) * 6 + .5))
    lathe([(R - .06, .0), (R - .01, .0), (R + .0, .03), (R - .01, .06), (R - .06, .06)], g, (0, 0, z), n=4)
    lathe([(R - .02, h - L), (R + .04, h - L), (R + .055, h - L + .04), (R + .055, h - .05), (R + .02, h), (R - .06, h + .015), (0, h + .02)], lid, (0, 0, z), n=6); lathe([(R + .04, h - L), (R + .075, h - L + .025), (R + .04, h - L + .055)], g, (0, 0, z), n=5)
def hats(n):
    h = {1: 1.35, 2: .84, 3: .62}[n]; R = .98; base = -1.0
    for k in range(n): hatbox(base + k * (h + .02), h, R - k * .07, k, k)
    top = base + n * (h + .02); Rr = R - (n - 1) * .07; w = cm('#FFF3DC' if n > 1 else '#12B3AE', .22, .9)
    kit.box(0, 0, top + .01, .26, 2 * Rr + .1, .035, w, .012); kit.box(0, -Rr - .035, top - .5 * h, .26, .05, h, w, .02); bow(w, (0, -Rr + .02, top + .04), 1.15 if n == 1 else .95, (-.12, 0, 0), gold())
for n_ in (1, 2, 3): A[f'hat{n_}'] = (lambda n=n_: (studio(400, 2.7, tilt=20), hats(n)))

# ---- vase, whole and cracked
def vase(cr):
    V = [(.0, -1.0), (.42, -1.0), (.46, -.95), (.38, -.86), (.5, -.72), (.74, -.42), (.84, -.05), (.76, .3), (.5, .55), (.36, .68), (.36, .8), (.5, .96)]; p = spline(V, 46); st = lambda d, w=.012: np.clip(.5 - d / w, 0, 1); teal, wh = lin('#0B8FB8'), lin('#FFFFFF')
    def cracks(x, z):
        d = np.full(x.shape, 9., np.float32)
        for pts in ([(.55, .52), (.3, .28), (.36, .1), (.08, -.08), (.14, -.3), (-.1, -.55), (-.05, -.8)], [(.08, -.08), (-.22, -.02), (-.34, .16), (-.6, .12)], [(.14, -.3), (.42, -.36), (.5, -.58)], [(-.22, -.02), (-.34, -.2), (-.55, -.26)], [(.36, .1), (.62, .0)]):
            for (a, b), (c, e) in zip(pts, pts[1:]): t = np.clip(((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2), 0, 1); d = np.minimum(d, np.hypot(x - a - t * (c - a), z - b - t * (e - b)))
        return d
    def col(x, y, z):
        c = np.tile(wh, (len(x), 1)); a = np.arctan2(y, x); c = mixc(c, teal, st(z + .62)); c = mixc(c, teal, st(np.abs(z - .47) - .055))
        w = z + .36 + .085 * np.sin(a * 9); c = mixc(c, teal, st(np.abs(w) - .055)); c = mixc(c, lin('#3CC7D9'), st(np.abs(w + .15) - .035))
        X = np.arctan2(x, -y) * .82; zz = z - .1; fr = np.hypot(X, zz); fa = np.arctan2(zz, X); pet = .25 + .055 * np.cos(fa * 5 - P / 2 * 5); c = mixc(c, lin('#D92A3A'), st(fr - pet - .02)); c = mixc(c, lin('#FF5F57'), st(fr - pet + .012)); c = mixc(c, lin('#D92A3A'), st(np.abs(np.sin(fa * 2.5 - P / 4 * 5)) * fr - .008) * st(fr - .2, .05)); c = mixc(c, lin('#FFC533'), st(fr - .1))
        for d in (-1, 1): lx, lz = X - d * .44, zz + .02 - .12 * np.sin((np.abs(X) - .3) * 5); c = mixc(c, lin('#18A06A'), st((lx / .15) ** 2 + (lz / .06) ** 2 - 1, .3))
        if cr: d = np.where(y < 0, cracks(x, z), 9); c = mixc(c, lin('#3A2A3C'), (.026 - d) / .012)
        return c
    o = lathe(p, cm(None, .1, 1, 0, .5), seg=720, raw=True, col=col)
    g = gold()
    if cr:
        import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); jag = lambda x: .50 + .13 * abs(((x * 5.3) % 1) * 2 - 1) - .42 * max(0, .32 - abs(x - .34)); kill = [q for q in bm.faces if q.calc_center_median().z > jag(q.calc_center_median().x) and q.calc_center_median().x > -.02 and q.calc_center_median().y < .2]; bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(o.data); bm.free()
        for x, y, z, r_, q in ((.86, -.3, -.92, .2, .3), (.62, -.62, -.98, .13, 1.2), (-.72, -.5, -.97, .14, .8)): poly([(-r_, -r_ * .6), (r_ * .7, -r_ * .8), (r_, r_ * .3), (-.1 * r_, r_)], 0, .07, cm('#FFFFFF', .12, 1, 0, .5), .015, (1.15, q, 0), (x, y, z))
    sd = o.modifiers.new('t', 'SOLIDIFY'); sd.thickness = .055; sd.offset = -1
    if not cr: lathe([(.47, .93), (.55, .95), (.56, 1.0), (.5, 1.02), (.44, .98)], g, n=6)
    lathe([(.36, -.9), (.44, -.88), (.44, -.83), (.38, -.81)], g, n=6)
    for d in ((-1, 1) if not cr else (-1,)): tube([(d * .36, 0, .7), (d * .62, 0, .84), (d * .84, 0, .66), (d * .84, 0, .4), (d * .66, 0, .3)], .062, g, 8); ball(d * .68, -.0, .3, .1, g)
    lathe([(0, .55), (.3, .56)], cm('#27303F', .7, 0))
@art(tilt=12, ortho=2.6)
def vase2(): vase(False)
@art(tilt=12, ortho=2.6)
def vase1(): vase(True)

# ---- clam
def valve(up, m, mi, pal=('#004A60', '#05A9B4', '#7DF2DE'), inner=('#5A1496', '#A63FE0', '#E9B8FF'), n=10, zig=.075, H=.76, lip='#FFF0D2'):
    'Half a shell: ribs fan out from a hinge at the back to a wavy front lip.'
    hy, A, B = .68, 1.1, .92; H = H if up else .58
    def f(u, v, inn=0.):
        t = (u - .5) * 2 * P; dx, dy = np.sin(t), -np.cos(t); a = (dx / A) ** 2 + (dy / B) ** 2; b = hy * dy / B ** 2; re = (-b + np.sqrt(b * b - a * (hy * hy / B ** 2 - 1))) / a
        k = 1 - 2 * np.abs(np.sin(t * n / 2)) ** 1.0 * .92 - .08; q = v ** .8; fr = np.clip(.75 + np.cos(t), 0, 1); rr = q * re * (1 + .05 * k * q ** 2 * fr) * (1 - inn); dome = (1 - np.clip((q - .16) / .84, 0, 1) ** 2.3) ** .62
        return rr * dx, hy + rr * dy - inn * .5 * (hy - .1), (1 if up else -1) * (H - inn) * dome * (1 + .085 * k * np.clip(q * 3, 0, 1)) + zig * k * q ** 6 * fr
    c0, c1, c2 = (lin(q) for q in pal)
    def col(u, v): k = np.cos((u - .5) * 2 * P * n) * .5 + .5; c = mixc(np.tile(c0, (len(u), 1)), c1, (k - .1) * 2.4); c = mixc(c, c2, (k - .8) * 3.0 * np.clip(v * 2, 0, 1)); return mixc(c, c0, np.exp(-((v - .56) / .035) ** 2) * .55 + np.exp(-((v - .78) / .03) ** 2) * .55)
    surf(f, 361, 60, m, col); surf(lambda u, v: f(u, v, .1), 361, 40, mi, lambda u, v: grad(v, [(0, inner[0]), (.6, inner[1]), (1, inner[2])]))
    e = [np.array(q) for q in zip(*f(np.linspace(0, 1, 145)[:-1], np.ones(144), .035))]; tube(e, .075, cm(lip, .16, 1, 0, .7), 1, True)
    ball(0, hy + .1, (1 if up else -1) * H * .55, .2, cm(pal[1], .16), (1.3, .8, 1))
def clam(a):
    M, I = cm(None, .13, 1, 0, .8), cm(None, .16); valve(False, M, I); group(lambda: group(lambda: valve(True, M, I), (0, -.7, 0)), (0, .7, .08), (a, 0, 0))
    def f(X, Y, Z): t = np.arctan2(Y / .8, X); r = np.hypot(X, Y / .8); return np.maximum(np.abs(Z + .12 * (1 - r)) - .1 - .035 * np.cos(t * 9), r - .84 - .04 * np.cos(t * 9)) * .7
    sdf(f, (-1.05, -.85, -.4), (1.05, .85, .4), .02, cm('#D04BE8', .2, 1, 0, .9), at=(0, 0, -.1), smooth=2)
@art(tilt=18, ortho=2.8)
def clam_shut():
    def go(): clam(-.2); pearlball(0, -.58, .12, .2)
    group(go, (0, 0, -.05))
@art(tilt=16, ortho=3.1, at=(0, 0, .35))
def clam_open(): clam(-1.3); pearlball(0, -.2, .4, .46)
def pearlball(x, y, z, r_):
    def col(X, Y, Z): t = (Z / r_ * .5 + .5) + .12 * np.sin(X / r_ * 3 + 1); return grad(t, [(0, '#D7A8E8'), (.25, '#F6C9DC'), (.5, '#FFF3EA'), (.8, '#FFFFFF'), (1, '#E4F6FF')])
    return sdf(lambda X, Y, Z: ell(X, Y, Z, (0, 0, 0), (r_,) * 3), (-r_ - .05,) * 3, (r_ + .05,) * 3, r_ / 28, cm(None, .1, 1, 0, .35), col, (x, y, z))
@art(tilt=14)
def pearl():
    pearlball(0, -.05, .16, .74); g = gold(); M, I = cm(None, .13, 1, 0, .8), cm(None, .16)
    group(lambda: valve(False, M, I), (0, 0, -.3))
    poly([(math.sin(i * P / 4) * .2 * (1 if i % 2 == 0 else .2), math.cos(i * P / 4) * .2 * (1 if i % 2 == 0 else .2)) for i in range(8)], 0, .015, cm('#FFFFFF', .3, 0, 0, 0, 0, 3), 0, (P / 2, 0, 0), (.36, -1, .62))

# ---- vine: fills its cell
def ivy(at, s, a, c=('#04543A', '#12A05A'), tip=0):
    p = spline([(0, -.1), (.3, -.34), (.5, -.12), (.86, .02), (.6, .34), (.5, .5), (.2, .62), (0, 1.02), (-.2, .62), (-.5, .5), (-.6, .34), (-.86, .02), (-.5, -.12), (-.3, -.34)], 6, True) * s
    def vein(x, z): x = np.abs(x) / s; z = z / s; return np.minimum(np.minimum(x, np.abs(z - x * .15 + .0) + (x > .7) * 9), np.abs(z - .1 - x * 1.0) + (x > .45) * 9)
    def col(x, y, z, d): b = grad(d / (.34 * s), [(0, c[0]), (.5, c[1]), (1, '#3CCB6B')]); return mixc(b, lin('#B6F09A'), (.045 - vein(x, z)) / .02 * .8)
    return pillow(p, .1 * s, .3 * s, cm(None, .2, 1, 0, .8), col, .016 * max(s, .6), at, (tip, a, 0), lambda X, Z, d: -.03 * s * np.exp(-(vein(X, Z) / .05) ** 2))
@art(ortho=2.4, tilt=6)
def vine():
    pillow(spline([(-.98, -.7), (-.7, -.98), (0, -.93), (.7, -.98), (.98, -.7), (.93, 0), (.98, .7), (.7, .98), (0, .93), (-.7, .98), (-.98, .7), (-.93, 0)], 8, True), .16, .3, cm('#04402F', .35, .7), at=(0, .3, 0), step=.02)
    t = np.arange(120) * 2 * P / 120; sq = .85 / (np.abs(np.cos(t)) ** 5 + np.abs(np.sin(t)) ** 5) ** .2 # two stems wound round each other
    for h, c in ((0, '#0B8A50'), (P, '#3FAE4A')): e = sq + .075 * np.cos(t * 7 + h); q = np.stack([e * np.cos(t), -.08 - .1 * np.sin(t * 7 + h), e * np.sin(t)], 1); tube(q, .088, cm(c, .18, .8), 1, True)
    for i in range(6, len(q), 15): c = Vector((q[i][0], 0, q[i][2])).normalized(); o = cyl(q[i][0] + c.x * .13, q[i][1] - .06, q[i][2] + c.z * .13, .075, .2, cm('#E6F59A', .25), b=0, v=20, r2=.006); o.rotation_euler = (c + Vector((0, -.35, 0))).to_track_quat('Z', 'Y').to_euler()
    bigleaf((-.05, -.3, -.42), 1.12, -.1, ('#07703F', '#2ACB6A'))
    x, z, w = .56, -.56, cm('#FF7A2A', .14, 1, 0, .9)
    for k in range(5): a = k * 2 * P / 5 + .3; ball(x + .17 * math.cos(a), -.5, z + .17 * math.sin(a), .16, w, (1, .5, 1))
    ball(x, -.6, z, .11, cm('#FFD23A', .12, 1, 0, .7), (1, .7, 1))
def bigleaf(at, s, a, c):
    p = spline([(0, -.08), (.26, -.32), (.46, -.12), (.82, .04), (.72, .3), (.68, .58), (.38, .72), (0, 1.06), (-.38, .72), (-.68, .58), (-.72, .3), (-.82, .04), (-.46, -.12), (-.26, -.32)], 7, True) * s
    def seg(x, z, a, b): t = np.clip((x * a + z * b) / (a * a + b * b), 0, 1); return np.hypot(x - a * t, z - b * t) + .022 * t
    def vein(x, z): x = np.abs(x) / s; z = z / s; return np.minimum(np.minimum(seg(x, z, 0, .85), seg(x, z, .62, .08)), seg(x, z, .46, .52))
    return pillow(p, .16 * s, .42 * s, cm(None, .14, 1, 0, .9), lambda x, y, z, d: mixc(mixc(np.tile(lin(c[0]), (len(x), 1)), lin(c[1]), d / (.16 * s)), lin('#D2F7A0'), (.046 - vein(x, z)) / .014), .016, at, (0, a, 0), lambda X, Z, d: -.05 * s * np.exp(-(vein(X, Z) / .06) ** 2))

# ---- ribbon: tied over a piece, with the middle left clear
@art(ortho=2.0, tilt=0)
def ribbon():
    M = cm('#0CB2AE', .22, .8, 0, 1); g = gold(); 
    def band(vert, off):
        def fn(u, v):
            t = u * 2 - 1; w = (v - .5) * .27; y = -.16 + .3 * np.clip(np.abs(t) - .86, 0, 1) ** 1.2 * 2 - .015 * np.cos((v - .5) * P) - .012 * np.sin(t * 7); return (off + w, y, t * .985) if vert else (t * .985, y, off + w)
        surf(fn, 60, 12, M, thick=.03)
        for e in (-1, 1): tube([((off + e * .125, -.2 + .3 * max(0, abs(t) - .86) * 1.6, t * .985) if vert else (t * .985, -.2 + .3 * max(0, abs(t) - .86) * 1.6, off + e * .125)) for t in np.linspace(-1, 1, 9)], .021, g, 4)
    band(True, -.58); band(False, .56); bow(cm('#12C6C0', .2, .9, 0, 1), (-.52, -.36, .56), .66, (0, -.25, 0), g)

# ---- tea trolley
@art(tilt=12, ortho=2.9)
def trolley():
    g = gold(); T = cm('#0AA5A8', .12); W = cm('#FFF9EE', .12, 1, 0, .5); C = cm('#FF4A58', .13)
    kit.box(0, 0, -.38, 2.0, 1.0, .3, T, .12); kit.box(0, 0, -.22, 2.12, 1.12, .12, g, .055); kit.box(0, 0, -.55, 1.8, .9, .1, g, .045)
    for x in (-.6, .6):
        def wh(): ring(0, 0, 0, .33, .105, cm('#2B3266', .2, 1), (P / 2, 0, 0)); ring(0, -.04, 0, .25, .045, g, (P / 2, 0, 0)); [tube([(0, 0, 0), (.25 * math.cos(q), 0, .25 * math.sin(q))], .045, g, 2) for q in np.arange(5) * 2 * P / 5 + P / 2]; ball(0, -.08, 0, .115, C, (1, .7, 1))
        group(wh, (x, -.52, -.82))
    tube([(.95, 0, -.3), (1.2, 0, .0), (1.3, 0, .32)], .09, g, 6); ball(1.31, 0, .4, .15, C)
    def pot():
        lathe([(0, 0), (.34, 0), (.4, .03), (.6, .22), (.68, .5), (.55, .78), (.34, .88), (0, .88)], W, n=10); lathe([(.33, .85), (.4, .88), (.35, .98), (.16, 1.1), (0, 1.12)], C, n=8); ball(0, 0, 1.2, .125, g); lathe([(.35, -.03), (.43, .02), (.37, .08)], g)
        tube([(-.55, 0, .3), (-.82, 0, .42), (-.88, 0, .72), (-1.08, 0, .88)], .15, W, 8, r2=.085); lathe([(.07, -.03), (.115, 0), (.07, .03)], g, (-1.09, 0, .89), (0, -.9, 0)); tube([(.52, 0, .72), (.9, 0, .82), (.98, 0, .46), (.78, 0, .2), (.55, 0, .2)], .09, C, 8)
        for k in range(5): q = k * 2 * P / 5 + P / 2; ball(.17 * math.cos(q), -.66 + .02 * abs(math.sin(q)), .45 + .17 * math.sin(q), .125, C, (1, .4, 1))
        ball(0, -.7, .45, .09, cm('#FFC928', .14))
    group(pot, (-.04, -.05, -.16), (0, 0, 0), 1.02)

# ---- boosters
def ornarrow(at, L, rot=0, s=1.0, m=None):
    p = [(-L, 0), (-L + .3, .27), (-L + .3, .1), (L - .3, .1), (L - .3, .27), (L, 0), (L - .3, -.27), (L - .3, -.1), (-L + .3, -.1), (-L + .3, -.27)]; return pillow(p, .13, .12, m or gold(), at=at, rot=(0, rot, 0), step=.014)
@art(tilt=8)
def b_hammer():
    'A croquet mallet, swung.'
    g = gold(); w = textured('wood', '#8A3E12', '#D9822F', 1.1, .3, .05, .9); C = cm('#FF4256', .14); T = cm('#0CB2AE', .14); cream = cm('#FFF6E4', .16)
    def go():
        lathe([(0, -1.5), (.13, -1.48), (.17, -1.38), (.12, -1.28), (.1, -1.24), (.115, -.7), (.1, -.62), (.095, .1), (0, .1)], T, n=8); [lathe([(.1, z - .04), (.155, z), (.1, z + .04)], g, n=5) for z in (-1.22, -.66, -.2)]; lathe([(0, -1.62), (.12, -1.58), (.16, -1.48), (.12, -1.4), (0, -1.38)], g)
        def head(): lathe([(0, -.82), (.34, -.82), (.42, -.76), (.42, -.6), (.38, -.55), (.4, 0), (.38, .55), (.42, .6), (.42, .76), (.34, .82), (0, .82)], C, n=8); [lathe([(.38, z - .07), (.45, z - .05), (.45, z + .05), (.38, z + .07)], g, n=5) for z in (-.52, .52)]; [lathe([(.37, z - .1), (.425, z - .08), (.425, z + .08), (.37, z + .1)], cream, n=5) for z in (-.2, .2)]; [lathe([(0, z), (.2, z), (.24, z * 1.0), (.2, z * 1.03), (0, z * 1.045)], g, n=4) for z in (-.82, .82)]
        group(head, (0, 0, .42), (0, P / 2, 0)); lathe([(0, .8), (.13, .82), (.15, .88), (.08, .95), (0, 1.0)], g); pillow([(math.sin(i * P / 5) * (.27 if i % 2 == 0 else .13), math.cos(i * P / 5) * (.27 if i % 2 == 0 else .13)) for i in range(10)], .09, .13, g, at=(0, -.44, .42), step=.012)
    group(go, (-.12, 0, .16), (0, .62, 0), .92)
@art(tilt=8)
def b_row():
    'A little sailing boat that sweeps along a row.'
    g = gold(); T = cm('#0CA7A6', .13); W = cm('#FFFFFF', .2, .9, 0, .5); a, b = lin('#FF4256'), lin('#FFF8EC')
    def hull(X, Y, Z): t = np.clip((Z + .5) / .5, 0, 1.2); hx = .62 + .3 * t; q = np.abs(X) / hx; hy = .42 * np.sqrt(np.clip(1 - q ** 2.4, 0, 1)) * (.55 + .45 * t); return smax(smax(np.abs(Y) - hy, (q - 1) * .5, .03), smax(Z - .02 - .13 * X ** 2, -.52 - Z, .04), .04) * .7
    sdf(hull, (-1.1, -.5, -.6), (1.1, .5, .3), .018, cm(None, .13), lambda x, y, z: mixc(np.tile(lin('#0CA7A6'), (len(x), 1)), b, (z > -.12 + .13 * x * x) * 1.), at=(0, 0, -.12), smooth=2)
    tube([(0, 0, -.2), (0, 0, 1.1)], .05, g, 3); ball(0, 0, 1.14, .08, g)
    def sail(pts, y): pillow(spline(pts, 6, True), .13, .4, cm(None, .24, .8, 0, .7), lambda x, y, z, d: mixc(np.tile(b, (len(x), 1)), a, np.sin((z + x * .25) * 13) * 8 + .5), at=(0, y, 0))
    sail([(.09, .02), (.09, .55), (.12, 1.04), (.5, .75), (.86, .2), (.9, .02), (.5, -.02)], -.02); sail([(-.09, .06), (-.09, .5), (-.11, .9), (-.42, .55), (-.68, .12), (-.4, .04)], -.02)
    pillow(spline([(0, 0), (-.18, .05), (-.36, -.02), (-.34, .1), (-.38, .2), (-.18, .16), (0, .2)], 5, True), .05, .08, cm('#FFC300', .2), at=(0, 0, .98))
    def sea(X, Y, Z): return (Z - (-.52 + .07 * np.sin(X * 7.5 + 1)) ) 
    sdf(lambda X, Y, Z: smax(smax(sea(X, Y, Z), -.72 - Z, .05), smax(np.abs(X) - 1.0, np.abs(Y + .1) - .5, .1), .08), (-1.15, -.75, -.85), (1.15, .6, -.3), .02, cm(None, .07, 1, 0, .8), lambda x, y, z: grad((z + .72) / .26, [(0, '#0B5FD0'), (.7, '#1E9BF2'), (1, '#D8F8FF')])); ornarrow((0, -.55, -.93), 1.08)
@art(tilt=8)
def b_col():
    'A parasol that shoots up a column.'
    g = gold(); n = 8; a, b = lin('#8A2BF0'), lin('#FFF3DC')
    def f(u, v): t = u * 2 * P; q = v * P / 2; sc = 1 - .1 * np.abs(np.sin(t * n / 2)) ** .6 * 0; k = np.abs(np.cos(t * n / 2 + P / 2)); r = .98 * np.sin(q) ** .9 * (1 - .05 * k * v); return r * np.cos(t), r * np.sin(t), .74 * np.cos(q) ** .85 + .1 * k * v ** 4 + .06 * k * np.sin(q * 2)
    def go():
        surf(f, 321, 40, cm(None, .16, 1, 0, .8), lambda u, v: mixc(mixc(np.tile(b, (len(u), 1)), lin('#FF6A2A'), ((u * n).astype(int) % 2 == 0) * 1.), lin('#FFC54A'), (v - .92) * 30), .04)
        for k in range(n): t = k * 2 * P / n; x, y, z = f(np.array([k / n]), np.array([1.])); ball(x[0], y[0], z[0], .06, g)
        lathe([(0, 1.02), (.05, .96), (.09, .82), (.13, .74), (0, .7)], g); lathe([(0, .7), (.055, .7), (.055, -.75), (0, -.75)], cm('#FFF3DC', .15), n=4); tube([(0, 0, -.7), (0, 0, -.95), (.12, 0, -1.1), (.28, 0, -1.02), (.3, 0, -.88)], .075, cm('#0CB2AE', .14), 8); lathe([(.05, -.72), (.11, -.68), (.05, -.64)], g)
    group(go, (0, 0, .12), (0, 0, .2)); [ornarrow((x, -.2, -.5), .56, P / 2) for x in (-.62, .62)]
@art(tilt=6, ortho=3.1)
def b_shuffle():
    'A folding fan: one flick and the pieces change places.'
    g = gold(); N = 9; sp = .98; z0 = -.78
    for k in range(N):
        t = (k - (N - 1) / 2) / ((N - 1) / 2) * sp; w = sp / (N - 1) * 1.0; c0, c1 = (lin('#0AA3A8'), lin('#19CFC4')) if k % 2 else (lin('#0786A0'), lin('#0FB9BE'))
        ps = [(r_ * math.sin(q), r_ * math.cos(q)) for r_, q in [(.62, -w)] + [(1.62 + .07 * math.cos((q / w) * P / 2), q) for q in np.linspace(-w, w, 9)] + [(.62, w)]]
        pillow(ps[::-1], .055, .1, cm(None, .18, 1, 0, .7), lambda x, y, z, d, c0=c0, c1=c1: mixc(mixc(mixc(np.tile(c0, (len(x), 1)), c1, (np.hypot(x, z) - .7)), lin('#FFF3DC'), (np.hypot(x, z) > 1.44) * 1.), lin('#FFB52E'), ((np.hypot(x, z) > 1.41) & (np.hypot(x, z) < 1.47)) * 1.), .014, at=(0, -.02 * (k % 2), z0), rot=(0, t, 0))
        q = [(-.045, -.12), (.045, -.12), (.06, .7), (.03, 1.38), (-.03, 1.38), (-.06, .7)]; pillow(q, .07, .06, g, at=(0, -.05 - .02 * (k % 2), z0), rot=(0, t, 0), step=.012)
    for r_, q, s in ((1.08, -.5, 1), (1.14, .06, 1.15), (1.05, .6, .95)):
        x, z = r_ * math.sin(q), z0 + r_ * math.cos(q); [ball(x + .13 * s * math.cos(k * 2 * P / 5 + q), -.17, z + .13 * s * math.sin(k * 2 * P / 5 + q), .115 * s, cm('#FF5B6E', .18), (1, .45, 1)) for k in range(5)]; ball(x, -.23, z, .075 * s, g)
    ball(0, -.16, z0, .13, cm('#FF4256', .1)); tube([(0, -.1, z0 - .1), (.04, -.1, z0 - .22)], .03, g, 3); lathe([(0, 0), (.05, -.01), (.07, -.06), (.05, -.1), (.1, -.3), (0, -.3)], cm('#FF4256', .3), (.05, -.1, z0 - .16), n=5)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; pct = int(a[1]); W = a[2:] or list(A); os.makedirs(a[0], exist_ok=True)
    for w in W:
        t = time.time(); A[w](); s = bpy.context.scene; s.render.resolution_percentage = pct; render(f'{a[0]}/{w}.png'); print('DONE', w, round(time.time() - t, 1), flush=True)
