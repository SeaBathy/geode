# Queen Match's stage: board frame, cells, plates, buttons, ribbon, chests, stars, logo, backdrops, tide and effect sprites.
# Renders:  python web/shots/low.py blender-headless.cmd --python art/queen_ui.py -- <outdir> <size percent> [names]
# The rest: python web/shots/low.py python art/queen_ui.py glyphs|finish|flat|mock ...      (Pillow, numpy and scipy; see the end)
# Everything is written here. Only the lettering of the logo comes from a font: Abril Fatface (SIL Open Font License, licenses/fonts/fat-OFL.txt).
# Interface pieces are measured in finished pixels, middle at 0, y up, z towards the player. Their light comes from infinitely far away and the
# camera has no perspective, so a straight moulding looks the same along its whole length and can be stretched (nine-slice).
import math, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
P = math.pi; OUT = os.path.join(HERE, 'out', 'queen', 'stage'); SHIP = os.path.join(HERE, '..', 'web', 'public', 'queen')
CORAL, DEEP, CREAM, GOLD, TEAL, SEA, LEAF, PLUM, MARI = '#EC3527', '#A81E2C', '#FFF3DC', '#FFB52E', '#0FA39B', '#0B6C86', '#2E9A4A', '#3A1838', '#FF9A12'
try: import bpy
except ImportError: bpy = None

if bpy:
    from kit import *
    import kit, openvdb
    S = 100.0  # finished pixels in one Blender unit
    def lin(h): return np.array(hexc(h)[:3], np.float32)
    def grad(t, stops): t = np.asarray(t, np.float32); xs = [s[0] for s in stops]; cs = np.stack([lin(s[1]) for s in stops]); return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)
    def mixc(a, b, t): t = np.clip(np.asarray(t, np.float32), 0, 1)[..., None]; return a * (1 - t) + b * t
    # ---- materials
    def cm(col=None, rough=.2, coat=1.0, metal=0, edge=.8, sub=0.0, glow=0, bump=None, trans=0, alpha=1, sheen=0, aniso=0):
        'The colour deepens where the surface turns away, which keeps outlines crisp. No colour: use the painted one.'
        m = bpy.data.materials.new('cm'); m.use_nodes = True; t = m.node_tree; n = t.nodes; L = t.links; p = n['Principled BSDF']
        for k, v in (('Roughness', rough), ('Metallic', metal), ('Coat Weight', coat), ('Coat Roughness', .05), ('Subsurface Weight', sub), ('Transmission Weight', trans), ('Alpha', alpha), ('Sheen Weight', sheen)): p.inputs[k].default_value = v
        p.inputs['Subsurface Radius'].default_value = (.1, .05, .03)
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
    def gold(c='#FFC02E', r=.2): return cm(c, r, .5, .62, .30, 0, .13)
    # ---- meshes
    def mesh(v, q, m, col=None, smooth=True):
        me = bpy.data.meshes.new('m'); v = np.asarray(v, np.float32); q = np.asarray(q, np.int32); k = q.shape[1]
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, k, dtype=np.int32)); me.update(calc_edges=True); me.validate()
        if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); me.materials.append(m)
        if col is not None:
            a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(v), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
        return o
    def solid(d, z, m, step, col=None, smooth=2):
        'Mesh of a distance array d[x, y, z] in pixels; x and y are centred on 0. col(x, y, z) paints it.'
        d = np.clip(d, -4 * step, 4 * step).astype(np.float32)
        for i in range(3):
            for j in (0, -1): e = [slice(None)] * 3; e[i] = j; d[tuple(e)] = 4 * step
        g = openvdb.FloatGrid(4 * step); g.copyFromArray(np.ascontiguousarray(d)); v, q = g.convertToQuads(0.0); lo = np.array([-(d.shape[0] - 1) / 2 * step, -(d.shape[1] - 1) / 2 * step, z[0]]); v = v * step + lo
        c = None if col is None else col(v[:, 0], v[:, 1], v[:, 2]); o = mesh(v / S, q[:, ::-1], m, c)
        if smooth: s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smooth
        return o
    class Sheet:
        'A drawing board of w x h pixels: flat distance fields become bevelled solids on it.'
        def __init__(s, w, h, step=1.0):
            nx, ny = int(w / step) | 1, int(h / step) | 1; s.step = step; s.x = ((np.arange(nx) - (nx - 1) / 2) * step).astype(np.float32); s.y = ((np.arange(ny) - (ny - 1) / 2) * step).astype(np.float32); s.X, s.Y = np.meshgrid(s.x, s.y, indexing='ij')
        def zs(s, a, b): return np.arange(a - 3 * s.step, b + 3.5 * s.step, s.step, dtype=np.float32)
        def crop(s, d, pad=0): return d
        def slab(s, d, z0, z1, r, m, col=None):
            'Straight sides, edges rounded by r.'
            z = s.zs(z0, z1); h = (z1 - z0) / 2; a = d[..., None] + r; b = np.abs(z - (z0 + z1) / 2) - h + r; return solid(np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r, z, m, s.step, col)
        def roll(s, d, z0, r, m, rz=None, col=None):
            'A round moulding that follows the line d = 0.'
            rz = rz or r; z = s.zs(z0 - rz, z0 + rz); k = np.sqrt((d[..., None] / r) ** 2 + ((z - z0) / rz) ** 2); return solid((k - 1) * min(r, rz), z, m, s.step, col)
        def dome(s, d, z0, H, R, m, base=2, col=None, top=None, smooth=2):
            'A cushion: rises by H within R of the edge. top(X, Y): extra height.'
            i = np.clip(-d / R, 0, 1); T = z0 + base + (H - base) * np.sqrt(1 - (1 - i) ** 2)
            if top is not None: T = T + top * np.clip(-d / 6, 0, 1)
            z = s.zs(z0, float(T.max())); a = np.maximum(d[..., None], z0 - z); b = (z - T[..., None]) * .8; k = 1.2; h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return solid(b + (a - b) * h + k * h * (1 - h), z, m, s.step, col, smooth)
    def rbox(X, Y, hx, hy, r): qx = np.abs(X) - hx + r; qy = np.abs(Y) - hy + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    def smax(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
    def smin(a, b, k): return -smax(-a, -b, k)
    def plaque(X, Y, hx, hy, r, k=5): 'A plate whose corners are cut in by a quarter circle.'; return smax(rbox(X, Y, hx, hy, 6), r - np.hypot(np.abs(X) - hx, np.abs(Y) - hy), k)
    def spline(pts, n=12, closed=False):
        p = np.array(pts, float); k = len(p); g = (lambda i: p[i % k]) if closed else (lambda i: 2 * p[0] - p[1] if i < 0 else 2 * p[-1] - p[-2] if i >= k else p[i]); out = []
        for i in range(k if closed else k - 1):
            a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
            for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        if not closed: out.append(p[-1])
        return np.array(out)
    def surf(fn, nu, nv, m, col=None, thick=0):
        'A sheet: fn(u, v) in Blender units, u and v in 0-1.'
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); p = np.stack(np.broadcast_arrays(*fn(u, v)), 2).reshape(-1, 3); i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); f = np.stack([i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1], 2).reshape(-1, 4)
        o = mesh(p, f, m, None if col is None else col(u.ravel(), v.ravel()))
        if thick: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('b', 'BEVEL'); b.width = thick * .45; b.segments = 3; b.limit_method = 'ANGLE'
        return o
    def lathe(prof, m, n=10, seg=128, col=None, raw=False, wob=None):
        'Turned on the y axis: profile of (radius, height).'
        p = np.array(prof, float) if raw else spline(prof, n); p[:, 0] = np.maximum(p[:, 0], .0005); a = np.arange(seg) * 2 * P / seg; k = len(p); R = np.outer(p[:, 0], np.ones(seg))
        if wob: R = R * wob(p[:, 1][:, None], a[None])
        v = np.stack([R * np.cos(a), R * np.sin(a), np.outer(p[:, 1], np.ones(seg))], 2).reshape(-1, 3); i, j = np.meshgrid(np.arange(k - 1), np.arange(seg), indexing='ij'); j2 = (j + 1) % seg; f = np.stack([i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j], 2).reshape(-1, 4)
        return mesh(v, f, m, None if col is None else col(v[:, 0], v[:, 1], v[:, 2]))
    def tube(pts, r, m, n=10, closed=False, r2=None):
        p = spline(pts, n, closed); o = curve([tuple(q) for q in p], r, m, closed)
        if r2 is not None:
            for i, b in enumerate(o.data.splines[0].bezier_points): b.radius = 1 + (r2 / r - 1) * i / (len(p) - 1)
        return o
    def group(fn, at=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
        'Runs fn and moves everything it made.'
        before = set(bpy.data.objects); fn(); e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
        for o in set(bpy.data.objects) - before - {e}:
            if o.parent is None: o.parent = e
        e.location = at; e.rotation_euler = rot; e.scale = (sc,) * 3 if isinstance(sc, (int, float)) else sc; return e
    BALLS = {}
    def ball(x, y, z, r, m, sc=(1, 1, 1)):
        'A sphere; one mesh for each material, so thousands cost nothing.'
        k = m.name
        try: BALLS[k].name
        except (KeyError, ReferenceError):
            u, v = np.meshgrid(np.arange(48) / 48 * 2 * P, np.linspace(0, P, 25)[1:-1], indexing='ij'); V = np.concatenate([np.stack([np.sin(v) * np.cos(u), np.sin(v) * np.sin(u), np.cos(v)], 2).reshape(-1, 3), [[0, 0, 1], [0, 0, -1]]]); q = lambda i, j: (i % 48) * 23 + j
            F = [(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)) for i in range(48) for j in range(22)] + [(1104, q(i, 0), q(i + 1, 0)) for i in range(48)] + [(1105, q(i + 1, 22), q(i, 22)) for i in range(48)]; me = bpy.data.meshes.new('ball'); me.from_pydata([tuple(p) for p in V], [], F); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.materials.append(m); BALLS[k] = me
        o = bpy.data.objects.new('b', BALLS[k]); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.scale = tuple(r * c for c in sc); return o
    # ---- ornaments, one Blender unit wide or so, facing the player (+z)
    def marigold(r=1, seed=0, a='#FF6A00', b='#FFC01F', mt=None):
        'A pompon marigold: ruffled petals, crowded and never quite in rings, brighter at the tips.'
        R = random.Random(seed); V = []; F = []; C = []; nu, nv = 8, 13; c0, c1, c2 = lin('#B82A00'), lin(a), lin(b); base = 0; N = 74; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); ii, jj = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij')
        for i in range(N):
            t = (i / (N - 1)) ** .92; th = i * 2.39996 + R.uniform(-.16, .16); reach = r * (1.0 - .90 * t) * R.uniform(.93, 1.06); L = r * (.60 - .30 * t); e = math.radians(4 + 68 * t ** 1.1 + R.uniform(-7, 7)); lift = r * (.03 + .60 * t ** .85); W0 = r * (.27 - .11 * t) * R.uniform(.88, 1.15); ph, p2 = R.uniform(0, 6), R.uniform(0, 6)
            W = W0 * (.32 + .68 * np.sin(np.clip(u * 1.75, 0, P / 2))); notch = .085 * np.cos(v * 9.5 + ph) * u ** 2 + .05 * np.cos(v * 4 + p2) * u ** 2 + .16 * np.abs(v) ** 3; q = L * u * (1 - notch); ruff = r * u ** 2 * (.050 * np.sin(v * 8 + ph) + .03 * np.sin(v * 3 + p2)); st = max(0, reach - L * math.cos(e))
            rr = st + q * math.cos(e); zz = lift + q * math.sin(e) + ruff - .30 * q * u * math.cos(e) + .10 * r * v ** 2 * u; tt = v * W; x = rr * math.cos(th) - tt * math.sin(th); y = rr * math.sin(th) + tt * math.cos(th)
            V.append(np.stack([x, y, zz], 2).reshape(-1, 3)); F.append(base + np.stack([ii * nv + jj, (ii + 1) * nv + jj, (ii + 1) * nv + jj + 1, ii * nv + jj + 1], 2).reshape(-1, 4)); base += nu * nv
            k = u.ravel() * (1 + .12 * np.cos(v.ravel() * 14)); tone = R.uniform(-.12, .16); C.append(mixc(mixc(c0, c1, k * 1.7 - .1), c2, (k - .50 + tone) * 1.9) * R.uniform(.92, 1.04))
        o = mesh(np.concatenate(V), np.concatenate(F), mt or cm(None, .42, .25, 0, .1, .15, .1), np.concatenate(C)); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .03 * r; s.offset = 0; return o
    def leaf2(L=1, W=.4, curl=.25, a='#1D7A3C', b='#69C64A', m=None):
        'A leaf along +y with a midrib.'
        def f(u, v): s = 2 * v - 1; w = W * np.sin(np.clip(u, 0, 1) ** .75 * P) ** .9 * (1 - .15 * u) + .012; return s * w, u * L, curl * L * np.sin(u * P) * .6 - curl * L * u * .5 + .5 * np.abs(s) * w * .8 + .02 * np.sin(u * 40 - np.abs(s) * 6) * W
        return surf(f, 40, 13, m or cm(None, .32, .7, 0, .5), lambda u, v: mixc(lin(a), lin(b), .25 + .75 * np.abs(2 * v - 1) ** .7 * (.4 + .6 * u) + .5 * np.exp(-((2 * v - 1) / .09) ** 2)), .02 * L)
    def scallop(r=1, ribs=9, a='#FFF3E0', b='#FF6F5C', rim=None, fan=2.05, m=None):
        'A scallop shell, hinge at the origin, opening towards +y.'
        th = lambda v: (2 * v - 1) * fan / 2 * (1 + .12 * (2 * v - 1) ** 2)
        def f(u, v, dz=0, k=1.0):
            t = th(v); c = np.cos((2 * v - 1) * ribs * P); edge = 1 + .055 * c * u ** 3 - .06 * np.abs(2 * v - 1) ** 3; q = r * u * edge * k; dome = np.sin(np.clip(u, 0, 1) ** .7 * P * .86) * .36 * r * (1 - .35 * np.abs(2 * v - 1) ** 2); rib = .05 * r * (np.abs(np.cos((2 * v - 1) * ribs * P / 2)) ** .7 - .5) * np.sin(np.clip(u * 1.15, 0, 1) * P / 2) * (.3 + .7 * u) * 1.7
            return q * np.sin(t), q * np.cos(t), dome + rib + dz + .02 * r
        def col(u, v): c = .5 + .5 * np.cos((2 * v - 1) * ribs * P); band = .5 + .5 * np.sin(u * 19); return mixc(mixc(lin(b), lin(a), np.clip(1.15 * c ** 1.3 - .12 * band * u, 0, 1)), lin(b), np.clip((.35 - u) * 2, 0, 1) * .7 + .25 * np.clip((u - .85) * 6, 0, 1))
        mm = m or cm(None, .18, 1, 0, .6); surf(f, 50, ribs * 16 + 1, mm, col, .05 * r)
        if rim: v = np.linspace(0, 1, ribs * 10 + 1); x, y, z = f(np.ones_like(v), v); tube(np.stack([x, y, z + .0 * r], 1), .042 * r, rim, 1)
        for s in (-1, 1): e = ball(s * .17 * r, .05 * r, .07 * r, .15 * r, mm if False else (rim or mm), (1.15, .72, .6)); e.rotation_euler = (0, 0, s * -.5)
        ball(0, .0, .12 * r, .13 * r, rim or mm, (1, .9, .8))
    def pearlm(): return cm('#FFF4EE', .12, 1, 0, .35, .1)
    def pearl(x, y, z, r, c='#FFF4EE'): return ball(x, y, z, r, cm(c, .12, 1, 0, .35, .1))
    # ---- light
    def heaven(strength=1.0, floor='#8A5A48', top='#F6F1F4', side='#BFE8F2', keyc='#FFF4DC', key=9.0):
        'A photo studio at infinite distance: soft boxes painted on the sky, for reflections and light alike.'
        w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; n = t.nodes; L = t.links; b = n['Background']; tc = n.new('ShaderNodeTexCoord'); d = tc.outputs['Generated']
        def dot(v, lo, hi, a=0., z=1.): v = Vector(v).normalized(); q = n.new('ShaderNodeVectorMath'); q.operation = 'DOT_PRODUCT'; L.new(d, q.inputs[0]); q.inputs[1].default_value = v; r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; r.inputs[3].default_value = a; r.inputs[4].default_value = z; L.new(q.outputs['Value'], r.inputs[0]); return r.outputs[0]
        def add(a, col, f, k=1.0, kind='ADD'): x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = kind; x.inputs[7].default_value = tuple(c * k for c in hexc(col)[:3]) + (1,); L.new(f, x.inputs[0]); L.new(a, x.inputs[6]); return x.outputs[2]
        c = n.new('ShaderNodeRGB'); c.outputs[0].default_value = hexc(floor); c = add(c.outputs[0], top, dot((0, 1, .15), -.55, .85), 1, 'MIX')
        c = add(c, side, dot((1, .05, .35), .55, .95), .9); c = add(c, '#FFFFFF', dot((0, .62, .78), .93, .99), 1.6); c = add(c, keyc, dot((-.5, .62, .6), .86, .95), key); c = add(c, '#FFFFFF', dot((.35, .9, .25), .93, .97), 4); c = add(c, '#9FE4F0', dot((.86, -.25, .42), .93, .97), 2.2); c = add(c, '#FFD9C2', dot((-.6, -.7, .4), .9, .97), 1.0)
        L.new(c, b.inputs[0]); b.inputs[1].default_value = strength
        s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.2; s.angle = .22; s.color = hexc('#FFEFD6')[:3]; o = bpy.data.objects.new('s', s); bpy.context.collection.objects.link(o); o.rotation_euler = Vector((-.42, .62, .66)).to_track_quat('Z', 'Y').to_euler()
    def studio(w, h, samples=80, over=2, exposure=-.38, strength=.66, **k):
        reset(int(w * over * PCT), int(h * over * PCT), samples, 3, True); v = bpy.context.scene.view_settings; v.view_transform = 'Khronos PBR Neutral'; v.look = 'None'; v.exposure = exposure; kit._m.clear(); BALLS.clear(); heaven(strength, **k); cam(0, 0, 30, (0, 0, 0), 50, max(w, h) / S)
    A = {}; PCT = 1.0
    def art(w, h, **k):
        def d(f): A[f.__name__] = lambda: (studio(w, h, **k), f()); return f
        return d

    # ---- the board frame: 384 square, corners 96, opening 52 in from every side
    @art(384, 384, samples=110)
    def frame():
        s = Sheet(384, 384, .8); o = rbox(s.X, s.Y, 174, 174, 44); i = rbox(s.X, s.Y, 140, 140, 15); g = gold(); lac = cm(CORAL, .16, 1, 0, .9); dark = cm('#7A1226', .3, 1, 0, .6)
        s.slab(np.maximum(o + 1.5, -i + 1), 0, 9, 3, dark); s.roll(o + 5.5, 10, 5.5, g); s.dome(np.maximum(o + 10, 8.5 - i), 7, 10, 8, lac); s.roll(i - 4, 9, 4, g); None
        for a in range(4):
            def corner():
                group(lambda: scallop(.37, 7, rim=g), (-.11, -.11, .13), (0, 0, -P / 4))
                for sx in (0, 1):
                    at = (-.42, .085, .15) if sx else (.085, -.42, .15); marigold_at(at, .155, a * 2 + sx); q = (-.58, .085, .12) if sx else (.085, -.58, .12); base = P / 2 if sx else P
                    for da in (-.35, .35): group(lambda: leaf2(.24, .075), (at[0] + (-.06 if sx else 0), at[1] + (0 if sx else -.06), .12), (0, 0, base + da))
            group(corner, tuple(v * 1.575 for v in ((1, 1, 0), (-1, 1, 0), (-1, -1, 0), (1, -1, 0))[a]), (0, 0, a * P / 2))
    def marigold_at(at, r, seed=0, tilt=(0, 0, 0), **k): return group(lambda: marigold(1, seed, **k), at, tilt, r)

    # ---- plates
    @art(720, 208)
    def goalbar():
        s = Sheet(720, 208, .8); Y = s.Y - 2; o = plaque(s.X, Y, 334, 84, 24); g = gold()
        s.slab(o + 1, 0, 9, 3, cm('#7A1226', .3)); s.roll(o + 6, 10, 6, g); s.dome(np.maximum(o + 11, -(o + 24)), 7, 8, 6, cm(CORAL, .16, 1, 0, .9)); s.roll(o + 25, 9, 3.4, g); s.slab(o + 24, 0, 11, 2, cm('#FFF6E2', .25, 1, 0, .2, 0, .08))
        for x in (-1, 1):
            group(lambda: scallop(.42, 7, rim=g), (x * 3.13, .02, .14), (0, 0, -x * P / 2))
            for y in (-1, 1): marigold_at((x * 3.16, y * .43 + .02, .16), .15, 5 + y + x); group(lambda: leaf2(.26, .08), (x * 3.17, y * .52 + .02, .12), (0, 0, 0 if y > 0 else P))
    @art(288, 288)
    def moves():
        s = Sheet(288, 288, .8); Y = s.Y + 8; r = np.hypot(s.X, Y); a = np.arctan2(s.X, Y); o = (r - 120 - 7 * np.abs(np.cos(a * 8)) ** .8) * .93; g = gold()
        s.slab(o + 1, 0, 9, 3, cm('#7A1226', .3)); s.roll(o + 6, 10, 6, g); c = r - 92
        s.dome(np.maximum(o + 12, -c - 1), 6, 10, 12, cm(CORAL, .16, 1, 0, .9), top=1.8 * np.abs(np.cos(a * 8)) ** .6); s.roll(c - 1, 11, 5, g); s.slab(c, 0, 11, 2, cm('#FFF6E2', .25, 1, 0, .2, 0, .08))
        for i in range(16): t = (i + .5) * P / 8; pearl(math.sin(t) * 1.07, math.cos(t) * 1.07 - .08, .16, .042)
        for x, y, q in ((-.36, 1.06, .23), (.36, 1.06, .23), (0, 1.13, .29)): marigold_at((x, y, .2 if x else .28), q, int(x * 9 + 20))
        for x, t in ((-.55, 1.15), (.55, -1.15), (-.5, 1.7), (.5, -1.7)): group(lambda: leaf2(.34, .11), (x, 1.0, .16), (0, 0, t))
    def hump(X, Y, hx, hy, k=58): q = lambda a, h: np.sqrt(np.clip(1 - (1 - np.clip((h - np.abs(a)) / min(k, h), 0, 1)) ** 2, 0, 1)); return (q(X, hx) * q(Y, hy)) ** .8
    def button(body, side, rimc=GOLD):
        s = Sheet(420, 168, .8); X = s.X; o = plaque(X, s.Y - 8, 198, 66, 20, 6); lo = plaque(X, s.Y + 6, 198, 66, 20, 6); u = np.minimum(o, lo); mid = plaque(X, np.clip(np.abs(s.Y - 1) - 7, 0, None), 198, 66, 20, 6); g = gold(rimc)
        s.slab(mid, 0, 8, 4, gold('#B9681A', .28)); s.slab(lo + 7, 0, 10, 4, cm(side, .3)); s.roll(o + 6.5, 14, 6.5, g); s.slab(o + 5, 4, 15, 3, g); 
        def paint(x, y, z): y = (y - 8) / 55; c = mixc(lin(body[1]), lin(body[0]), .5 + .55 * y); g = 1 / (1 + np.exp(-(y - .02 - .16 * (x / 187) ** 2) / .05)); return mixc(c, lin(body[2]), .42 * g * np.clip(.35 + .65 * y, 0, 1))
        s.dome(o + 13, 10, 9, 9, cm(None, .12, 1, 0, .6), col=paint, top=13 * hump(X, s.Y - 8, 187, 55))
        for x in (-1, 1):
            for y in (-1, 1): ball(x * 1.875, .08 + y * .555, .17, .062, pearlm())
    @art(420, 168)
    def btn(): button(('#14B8A6', '#04736F', '#8CF5DC'), '#0A5560')
    @art(420, 168)
    def btn_gold(): button(('#FFBC14', '#F07F00', '#FFF2A0'), '#A34E0C', '#FFC247')

    # ---- the win ribbon: plain satin between the crest and the lower edge
    @art(900, 300)
    def ribbon_win():
        g = gold(); sat = cm(None, .34, .55, 0, .5, 0, 0, None, 0, 1, .4); A0, B0, C0 = lin('#C81428'), lin('#F23A30'), lin('#6E0A20')
        fx = lambda t: 1 - np.abs(t) ** 4
        def main(u, v, dz=0): t = 2 * u - 1; w = v - .5; return 3.18 * t, 1.06 * w * (1 + .05 * t * t) + .26 * (1 - t * t) - .16, .42 * fx(t) + .10 * np.cos(w * 2.6) + .035 * np.sin(t * 9 + w * 1.5) * np.abs(t) ** 2 + dz
        surf(main, 160, 24, sat, lambda u, v: mixc(mixc(A0, B0, .5 + .5 * np.cos((v - .55) * 4.5)), C0, .55 * np.clip((np.abs(2 * u - 1) - .86) * 6, 0, 1)), .03)
        for v in (.085, .915): x, y, z = main(np.linspace(0, 1, 90), v, .02); tube(np.stack([x, y, z], 1), .033, g, 1)
        for v in (.03, .97): x, y, z = main(np.linspace(0, 1, 90), v, .0); tube(np.stack([x, y, z], 1), .028, g, 1)
        for q in (-1, 1):
            def tail(u, v, dz=0): L = 1.72 - .42 * (1 - np.abs(2 * v - 1)); x = 2.62 + L * u; return q * x, 1.0 * (v - .5) - .56 - .10 * u - .10 * np.sin(u * 3.0), -.30 + .16 * np.sin(u * 6.2 + v * .6) + dz
            surf(tail, 70, 25, sat, lambda u, v: mixc(mixc(C0, A0, np.clip(u * 2.2, 0, 1)), B0, .5 * np.clip(np.sin(u * 6.2 + 1), 0, 1)), .03)
            for v in (.09, .91): x, y, z = tail(np.linspace(0, 1, 40), v, .02); tube(np.stack([x, y, z], 1), .03, g, 1)
            v = np.linspace(0, 1, 41); x, y, z = tail(np.ones(41), v, 0); tube(np.stack([x, y, z], 1), .034, g, 1)
            m0, m1 = np.array(main((q + 1) / 2, 0.)), np.array(main((q + 1) / 2, 1.)); t0, t1 = np.array(tail(0., 0.)), np.array(tail(0., 1.))
            surf(lambda u, v: tuple((m0[i] * (1 - v) + m1[i] * v) * (1 - u) + (t0[i] * (1 - v) + t1[i] * v) * u for i in range(3)), 12, 12, cm('#5C0A1C', .5, .2, 0, .4), None, .02)
        group(lambda: scallop(.50, 9, rim=g), (0, .60, .66), (0, 0, 0))
        for x, y, r, t in ((-.50, .72, .24, 1), (.50, .72, .24, 2), (-.88, .64, .17, 3), (.88, .64, .17, 4)): marigold_at((x, y, .62), r, t)
        for q in (-1, 1):
            for x, y, t, L in ((1.0, .62, 1.75, .42), (.95, .72, 1.3, .36), (.55, .86, .75, .32)): group(lambda: leaf2(L, .11), (q * x, y, .52), (0, 0, -q * t))
    # ---- the level star and its empty place
    def starry(X, Y, R, k, rnd):
        a = np.arctan2(X, Y); r = np.hypot(X, Y); b = np.abs((a + P / 5) % (2 * P / 5) - P / 5); x, y = r * np.sin(b), r * np.cos(b); ax, ay = 0., R; bx, by = R * k * math.sin(P / 5), R * k * math.cos(P / 5); ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); d = np.hypot(x - ax - ex * t, y - ay - ey * t); return np.where(ex * (y - ay) - ey * (x - ax) > 0, d, -d) - rnd
    @art(256, 256)
    def star():
        s = Sheet(256, 256, .7); o = starry(s.X, s.Y + 8, 92, .56, 18); s.slab(o, 0, 14, 5, gold('#E07A10', .25)); s.roll(o + 6, 15, 6, gold('#FFC247')); i = o + 13; s.dome(i, 13, 26, 48, cm(None, .13, 1, 0, .5, 0, .16), col=lambda x, y, z: mixc(lin('#FF9400'), lin('#FFD21E'), (y + 95) / 150), smooth=5)
    @art(256, 256)
    def star_empty():
        s = Sheet(256, 256, .7); o = starry(s.X, s.Y + 8, 92, .56, 18); s.slab(np.maximum(o, -(o + 11)), 0, 14, 4, cm('#5A3A78', .25)); s.roll(o + 6, 14, 3.4, gold()); s.dome(o + 9, 0, 9, 4, cm('#2C1B4A', .3, 1, 0, .3), top=-7 * np.clip(-(o + 9) / 40, 0, 1))
    # ---- the treasure chest
    def chest(opened):
        teal = cm('#0E9C96', .16, 1, 0, .8); deep = cm('#0A5F6C', .22, 1, 0, .7); g = gold(); vel = cm('#B3142E', .7, 0, 0, .3, sheen=.6); W, D, H = 2.5, 1.7, 1.15
        def build():
            for z in (-1, 1): box(0, H / 2, z * (D / 2 - .06), W, H, .12, teal, .05)
            for x in (-1, 1): box(x * (W / 2 - .06), H / 2, 0, .12, H, D, teal, .05)
            box(0, .06, 0, W, .12, D, teal, .04); box(0, H * .5, -(D / 2 - .14), W - .2, H, .06, vel, 0); [box(x * (W / 2 - .14), H * .5, 0, .06, H, D - .2, vel, 0) for x in (-1, 1)]
            for y, h in ((.10, .22), (H - .08, .17)):
                for z in (-1, 1): box(0, y, z * (D / 2 + .005), W + .1, h, .11, g, .045)
                for x in (-1, 1): box(x * (W / 2 + .005), y, 0, .11, h, D + .1, g, .045)
            for x in (-.98, .98): box(x, H / 2, D / 2 + .012, .22, H, .1, g, .045); [ball(x, y, D / 2 + .075, .05, pearlm()) for y in (.32, .575, .83)]
            for x in (-1, 1):
                for z in (-1, 1): ball(x * (W / 2 - .06), -.05, z * (D / 2 - .06), .17, g, (1, .8, 1))
            box(0, .575, D / 2 + .01, 1.45, .46, .05, deep, .05)
            for x in (-.52, .52): group(lambda: marigold(1, 3), (x, .575, D / 2 + .05), (0, 0, 0), .17)
            R = D / 2; n = 28
            def lid():
                arc = [(R * math.cos(t), R * .86 * math.sin(t)) for t in np.linspace(0, P, n)]
                def half(r0, r1, w, m, x, b=.04):
                    k = len(arc); C = np.array(arc) / R
                    if not r0: o = poly([tuple(q) for q in C * r1], -w / 2, w, m, b); o.rotation_euler = (0, -P / 2, 0); o.location = (x + w / 2, 0, R); return o
                    V = np.concatenate([np.stack([np.full(k, x + sx * w / 2), C[:, 1] * q, R + C[:, 0] * q], 1) for sx, q in ((-1, r0), (1, r0), (1, r1), (-1, r1))]); f = [((e + 0) * k + i, (e + 0) * k + i + 1, ((e + 1) % 4) * k + i + 1, ((e + 1) % 4) * k + i) for e in range(4) for i in range(k - 1)] + [(0, k, 2 * k, 3 * k), (k - 1, 4 * k - 1, 3 * k - 1, 2 * k - 1)]
                    o = mesh(V, f, m); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return bevel(o, b, 3) if b else o
                half(R - .12, R, W - .02, teal, 0); half(R - .16, R - .12, W - .1, vel, 0, 0)
                for x in (-1, 1): half(0, R - .02, .1, teal, x * (W / 2 - .07)); half(0, R - .17, .02, vel, x * (W / 2 - .13), 0); half(R - .13, R + .05, .2, g, x * (W / 2 - .05)); half(R - .02, R + .05, .2, g, x * .98 * .62)
                for z in (0, 2 * R): box(0, .045, z, W + .1, .15, .13, g, .045)
                for x in (-1, 1):
                    for t in (.35, .75, 1.15, 1.6): ball(x * .98 * .62, math.sin(t) * (R + .05) * .86, R + math.cos(t) * (R + .05), .045, pearlm())
                group(lambda: scallop(.44, 7, rim=g), (0, -.10, 2 * R + .08), (.05, 0, 0))
            group(lid, (0, H + .02, -R), (-1.72 if opened else 0, 0, 0))
            if opened:
                Q = random.Random(4); coin = gold('#FFBE2E', .2)
                hill = lambda x, z: 1.02 + .40 * max(0, 1 - (x / 1.15) ** 2) * max(0, 1 - (z / .95) ** 2) ** .7; ball(0, .80, 0, 1, coin, (1.12, .55, .74))
                for i in range(150):
                    x, z = Q.uniform(-1.06, 1.06), Q.uniform(-.55, .70); e = .16; dx, dz = (hill(x + e, z) - hill(x - e, z)) / e / 2, (hill(x, z + e) - hill(x, z - e)) / e / 2; o = cyl(x, hill(x, z) + Q.uniform(-.05, .05), z, .17, .05, coin, (P / 2 + dz + Q.uniform(-.35, .45), 0, 0), .016, 36); o.rotation_euler.rotate_axis('Y', dx + Q.uniform(-.35, .35))
                for i in range(15): x = Q.uniform(-.95, .95); z = Q.uniform(-.3, .66); pearl(x, hill(x, z) + .10, z, Q.uniform(.08, .13))
                for x, y, z, r, k in ((-.62, 1.40, .42, .23, 2), (.55, 1.42, .40, .24, 0), (.02, 1.60, .30, .27, 3), (-.98, 1.28, .3, .17, 1), (.98, 1.28, .35, .17, 5)): gem(x, y, z, r, k, (.5, .4, .2), 8, .35)
                for x, y, z, r in ((-.32, 1.56, .05, .27), (.36, 1.62, .0, .25)): group(lambda: marigold(1, 8), (x, y, z), (-.3, 0, 0), r)
        group(build, (-.05, -1.10 if not opened else -1.34, 0), (.36, -.40, 0), 1.28 if not opened else 1.08)
    @art(512, 512, samples=90, over=1.6)
    def chest_shut(): chest(False)
    @art(512, 512, samples=90, over=1.6)
    def chest_open(): chest(True)
    # ---- the logo. Letter shapes come from "glyphs" below.
    @art(1000, 680, samples=80, over=1.5)
    def logo():
        z = np.load(os.path.join(OUT, 'glyphs.npz')); a, b = z['a'], z['b']; s = Sheet(1000, 680, 1.0); u = np.minimum(a, b); g = gold('#FFBC2E', .2); red = cm(CORAL, .13, 1, 0, .8)
        s.slab(smin(u - 25, u - 25, 1), 0, 12, 5, cm('#6A0C2A', .2, 1, 0, .5)); None
        lite = cm('#FFE59A', .16, .7, .35, .2, 0, .22); s.slab(a - 13, 8, 34, 8, g); s.roll(u - 27, 9, 3.6, lite); s.dome(a - 3, 30, 17, 20, cm(None, .13, 1, 0, .7), col=lambda x, y, z: mixc(lin('#C90F2C'), lin('#FF5A38'), (y + 150) / 330), smooth=4)
        s.slab(b - 13, 8, 40, 8, red); s.dome(b - 3, 36, 17, 18, cm(None, .14, 1, 0, .35, 0, .22), col=lambda x, y, z: mixc(lin('#FFA800'), lin('#FFF3A8'), (y + 300) / 205), smooth=4)
        def crown():
            t = np.linspace(-1, 1, 40)
            for dy, r in ((0, .055), (.26, .045)): tube([(1.28 * q, dy - .26 * (1 - q * q) + .10, .5 * (1 - q * q)) for q in t], r, g, 1)
            surf(lambda u, v: (1.26 * (2 * u - 1), .10 + .26 * v - .26 * (1 - (2 * u - 1) ** 2), .48 * (1 - (2 * u - 1) ** 2)), 60, 6, red, None, .05)
            for q in np.linspace(-.86, .86, 7): pearl(1.27 * q, .23 - .26 * (1 - q * q), .5 * (1 - q * q) + .05, .062)
            for q, r, k in ((-.86, .24, 1), (-.47, .33, 2), (0, .44, 3), (.47, .33, 4), (.86, .24, 5)): marigold_at((1.27 * q, .43 + .30 * (1 - q * q) - .08, .35 * (1 - q * q) + .1), r, k)
            for q, t, L in ((-1.0, .95, .5), (-.66, .35, .55), (-.24, .22, .72), (.24, -.22, .72), (.66, -.35, .55), (1.0, -.95, .5)): group(lambda: leaf2(L, .15), (1.14 * q, .42 + .22 * (1 - q * q), .05), (0, 0, t))
        group(crown, (-3.33, 1.70, .60), (0, 0, .16), .92)

    # ---- bits that fly off
    @art(96, 96)
    def fx_petal():
        def f(u, v): s = 2 * v - 1; w = .36 * np.sin(np.clip(u * 1.9 + .12, 0, P / 2)) * (1 - .12 * u ** 6); q = .80 * u * (1 - .13 * np.abs(s) ** 3 - .05 * np.cos(s * 9) * u); return s * w, q - .40, .26 * np.sin(u * 2.6) + .22 * s * s * u + .035 * np.sin(s * 9) * u * u
        group(lambda: surf(f, 40, 33, cm(None, .35, .5, 0, .2, .15, .1), lambda u, v: mixc(mixc(lin('#D94A00'), lin('#FF8A00'), u * 1.6), lin('#FFD23C'), (u - .55) * 2 + .10 * np.cos((2 * v - 1) * 16)), .03), (0, 0, 0), (.35, .3, .5))
    @art(96, 96)
    def fx_shard():
        from mathutils import Euler
        E = Euler((.45, .35, .25)); pts = [(-33, -9), (-14, -30), (4, -17), (30, -24), (22, 6), (2, 31), (-13, 14)]; o = poly([(x / S, y / S) for x, y in pts], 0, .12, cm('#FFF3DE', .12, 1, 0, .5), .03, smooth=False); o.rotation_euler = E
        for m, r, k, z in ((cm('#1F63D8', .15), .035, .72, .115), (gold(), .03, .97, .10)):
            q = curve([(x / S * k, y / S * k, z) for x, y in (pts[3], pts[4], pts[5])], r, m); q.rotation_euler = E
            for b in q.data.splines[0].bezier_points: b.handle_left_type = b.handle_right_type = 'VECTOR'
    # ---- the cover's crown, in a far and a near half so that things can stand inside it
    def coronet(near):
        g = gold(); red = cm(CORAL, .13, 1, 0, .7); A0, A1 = (-P / 2, P / 2) if near else (P / 2, 1.5 * P); n = 8; top = lambda a: .62 + .52 * (.5 + .5 * np.cos(a * n)) ** 1.4; rad = lambda y: 1.55 + .20 * y
        def build():
            ang = lambda u: A0 + (A1 - A0) * u; pt = lambda a, y, k=0.: (float((rad(y) + k) * math.sin(a)), float(y), float((rad(y) + k) * math.cos(a)))
            def wall(u, v): a = ang(u); y = v * top(a); return rad(y) * np.sin(a), y, rad(y) * np.cos(a)
            surf(wall, 160, 20, g, None, .07); T_ = np.linspace(A0, A1, 121); tube([pt(a, float(top(a)), .0) for a in T_], .055, g, 1); tube([pt(a, .02, .05) for a in T_], .10, g, 1); tube([pt(a, .46, .05) for a in T_], .06, g, 1)
            def band(u, v): a = ang(u); y = .08 + .32 * v; k = .05 + .05 * np.sin(v * P); return (rad(y) + k) * np.sin(a), y, (rad(y) + k) * np.cos(a)
            surf(band, 160, 10, red, None, .02)
            for i in range(n * 2):
                a = i * P / n
                if (math.cos(a) > -.01) != near: continue
                pearl(*pt(a, .24, .12), .085)
                if i % 2 == 0: t = math.sin(a) if near else -math.sin(a); group(lambda: marigold(1, i), pt(a, float(top(np.array(a))) + .04, .02), (0, a if near else a - P, 0), .33); [group(lambda: leaf2(.34, .12), pt(a, float(top(np.array(a))) - .10, .05), (0, a if near else a - P, q)) for q in (-1.5, 1.5)]
        group(build, (0, -1.15, 0), (.30, 0, 0), 1.18)
    @art(600, 600, samples=90, over=1.2)
    def crown_far(): coronet(False)
    @art(600, 600, samples=90, over=1.2)
    def crown_near(): coronet(True)

    # ---- play backdrops, 900 x 1600: the restored rooms of queen_rooms.py, each seen from a place that keeps the detail above and below the board
    # lens: closer; up, side: how far the picture moves; pots: flowers at the lower edge, as (across, down, size) of the picture
    LOOK = {0: dict(lens=1.0, up=.01, pots=((.49, .985, .8), (.87, .965, .8))), 1: dict(lens=1.02, up=.0, pots=((.07, .97, 1.15), (.93, .985, 1.05))), 2: dict(lens=1.10, up=-.10, pots=((.08, .95, 1.1), (.92, .95, 1.1), (.27, .985, .7))),
        3: dict(lens=1.06, up=-.12, pots=((.08, .95, 1.15), (.93, .96, 1.1), (.74, .99, .7))), 4: dict(lens=1.06, up=-.03, side=.02, pots=((.09, .95, 1.1), (.92, .95, 1.1), (.27, .99, .7)))}
    def backdrop(k):
        import queen_rooms as Q
        Q.build(k, False); s = bpy.context.scene; c = s.camera; q = LOOK[k]; s.render.resolution_x, s.render.resolution_y = 900, 1600; s.render.resolution_percentage = int(100 * PCT); s.cycles.samples = 30 if PCT >= .6 else 16
        c.data.lens *= .75 * q['lens']; c.data.shift_y += q['up']; c.data.shift_x += q.get('side', 0); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); tr, br, bl, tl = [c.matrix_world @ v for v in c.data.view_frame(scene=s)]; o = c.matrix_world.translation
        for n, (u, v, r) in enumerate(q['pots']):
            d = (tl.lerp(tr, u).lerp(bl.lerp(br, u), v) - o).normalized(); hit, at = s.ray_cast(dg, o, d)[:2]
            if not hit: continue
            r *= (at - o).length / 15; x, y, z = at; Q.pot(x, y, z, .50 * r, .62 * r); Q.bush((x, y, z + .80 * r), .60 * r, Q.leafm(), 520, .24 * r); R = Q.S.R
            for m, t in (((Q.mari(), 46), (Q.petal('#F0508A', '#FF9CBC'), 14)) if (n + k) % 2 == 0 else ((Q.petal('#F0508A', '#FF9CBC'), 26), (Q.petal('#FFF6E6', '#FFE2C8'), 22), (Q.mari(), 14))):
                P_ = []
                for _ in range(t): a, e = R.uniform(0, 2 * P), math.asin(R.uniform(.0, .98)); P_.append((x + .64 * r * math.cos(a) * math.cos(e), y + .64 * r * math.sin(a) * math.cos(e), z + (.80 + .62 * math.sin(e)) * r))
                Q.blooms(P_, m, .27 * r)
        Q.K.finish()
    for _k in LOOK: A['backdrop%d' % _k] = lambda k=_k: backdrop(k)

    if __name__ == '__main__':
        a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; PCT = int(a[1]) / 100; os.makedirs(out, exist_ok=True)
        for k in a[2:] or list(A): t = time.time(); A[k](); print('BUILT', k, len(bpy.data.objects), round(time.time() - t), 's', flush=True); render(os.path.join(out, k + '.png')); print('DONE', k, round(time.time() - t), 's', flush=True)

else:
    from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
    def glyphs():
        'Distance to the edge of the logo letters, for the logo render.'
        from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
        F = os.path.join(HERE, '..', 'web', 'public', 'fonts', 'worlds', 'fat.ttf'); W, H, K = 1001, 681, 4; a, b = (Image.new('L', (W * K, H * K)) for _ in range(2))
        def word(m, t, size, x, base, track, dy, rot):
            for i, ch in enumerate(t):
                f = ImageFont.truetype(F, int(size * K)); l = Image.new('L', m.size); ImageDraw.Draw(l).text((x * K, (base + dy[i]) * K), ch, font=f, fill=255, anchor='ls'); w = f.getlength(ch) / K
                m.paste(255, mask=l.rotate(rot[i], Image.BICUBIC, center=((x + w / 2) * K, (base - size * .3) * K))); x += w + track
        word(a, 'Q', 372, 42, 452, 0, (0,), (0,)); word(a, 'ueen', 245, 326, 424, 3, (8, 2, 0, 4), (3, 1, -1, -3)); word(b, 'Match', 222, 322, 632, 4, (0, 3, 4, 3, 0), (4, 2, 0, -2, -4))
        def sd(m): v = np.asarray(m) > 127; d = gaussian_filter((edt(~v) - edt(v)) / K, K * .8); return d[K // 2::K, K // 2::K][::-1].T.astype(np.float32)
        os.makedirs(OUT, exist_ok=True); np.savez_compressed(os.path.join(OUT, 'glyphs.npz'), a=sd(a), b=sd(b))
    # ---- things painted without Blender: cells, light, water
    def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
    def ramp(t, stops): xs = [q[0] for q in stops]; cs = np.stack([rgb(q[1]) for q in stops]); return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)
    def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    def save(name, col, al, w, h, q=92):
        im = Image.fromarray(np.uint8(np.clip(np.dstack([np.broadcast_to(col, al.shape + (3,)), al]), 0, 1) * 255 + .5), 'RGBA'); im = shrink(im, w, h); ship(im, name, q); return im
    def shrink(im, w, h):
        'Smaller without dark fringes: colours are weighted by their alpha.'
        v = np.asarray(im.convert('RGBA'), np.float32) / 255; pm = [Image.fromarray(v[..., i] * v[..., 3]) for i in range(3)] + [Image.fromarray(v[..., 3])]; o = np.dstack([np.asarray(c.resize((w, h), Image.LANCZOS)) for c in pm]); al = np.clip(o[..., 3:], 0, 1); return Image.fromarray(np.uint8(np.clip(np.dstack([o[..., :3] / np.maximum(al, 1e-3), al]), 0, 1) * 255 + .5), 'RGBA')
    def ship(im, name, q=90): os.makedirs(SHIP, exist_ok=True); f = os.path.join(SHIP, name + '.webp'); im.save(f, quality=q, alpha_quality=95, method=6, exact=False); SIZES[name] = im.size; print(name, im.size, os.path.getsize(f) // 1024, 'KB')
    SIZES = {}
    def grid(w, h, k=4): x = (np.arange(w * k) + .5) / k; y = (np.arange(h * k) + .5) / k; return np.meshgrid(x, y)
    def rb(X, Y, hx, hy, r): qx = np.abs(X) - hx + r; qy = np.abs(Y) - hy + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    def noise2(w, h, cells, seed, per=True):
        'Smooth noise that repeats sideways and down.'
        g = np.random.RandomState(seed).rand(cells[1], cells[0]); x = np.arange(w) / w * cells[0]; y = np.arange(h) / h * cells[1]; x0, y0 = x.astype(int), y.astype(int); fx, fy = x - x0, y - y0; fx, fy = fx * fx * (3 - 2 * fx), (fy * fy * (3 - 2 * fy))[:, None]; q = lambda i, j: g[np.ix_((y0 + j) % cells[1], (x0 + i) % cells[0])]
        return (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy
    def web(w, h, n, m, seed, asp=1., bend=.30):
        'Edges between scattered points, like light on the floor of a pool; repeats sideways.'
        r = np.random.RandomState(seed); X, Y = np.meshgrid((np.arange(w) + .5) / w * n, (np.arange(h) + .5) / h * m); X, Y = X + bend * np.sin(Y * 2.3 + 2 * P * X / n * 2 + seed) + bend * .5 * np.sin(Y * 5.1 + 2 * P * X / n * 3), Y + bend * np.sin(2 * P * X / n * 3 + Y * 1.3) + bend * .5 * np.sin(2 * P * X / n * 5 + seed); d1 = np.full(X.shape, 9.); d2 = d1.copy()
        for i in range(n):
            for j in range(-1, m + 1):
                px, py = i + r.rand(), j + r.rand(); dx = (X - px + n / 2) % n - n / 2; d = np.hypot(dx, (Y - py) * asp); c = d < d1; d2 = np.where(c, d1, np.minimum(d2, d)); d1 = np.where(c, d, d1)
        return d2 - d1
    def cells():
        X, Y = grid(128, 128); x, y = X - 64, Y - 64; d = rb(x, y, 62, 62, 15)
        for name, top, bot in (('cell_a', '#294460', '#3A5C7C'), ('cell_b', '#22394F', '#304F6C')):
            c = ramp(Y / 128, [(0, top), (1, bot)]); c = c + (.05 * np.exp(-(((x - 4) / 50) ** 2 + ((y - 14) / 40) ** 2)))[..., None] * rgb('#8FD0F0')
            sh = np.exp(np.minimum(rb(x - 3, y - 6, 62, 62, 15), 0) / 6.5); c = c * (1 - .42 * sh[..., None])                                # shade from the frame's side
            lit = np.exp(-np.abs(d + 2.2) / 1.1) * smooth(-.35, .9, (y * 1.0 + x * .35) / 64); c = c + .30 * lit[..., None] * rgb('#A9DCF5')      # lower lip catches light
            c = c + (.016 * smooth(.5, -.5, np.abs((x + y * .9) + 30) - 17))[..., None]                                                         # one faint pane of glass
            save(name, c, smooth(.6, -.6, d), 128, 128, 94)
    def fx():
        X, Y = grid(256, 256, 2); x, y = (X - 128) / 128, (Y - 128) / 128; r = np.hypot(x, y); a = np.arctan2(y, x); edge = smooth(1, .8, r)
        ray = (np.abs(np.cos(a * 4)) ** 26 * 1.0 + np.abs(np.cos(a * 4 + P / 2 * .98 + .4)) ** 60 * .7); al = np.clip(1.25 * np.exp(-(r / .24) ** 2) + .55 * np.exp(-r / .22) + ray * np.exp(-r / .30) * .75, 0, 1) * edge
        save('fx_flash', ramp(al, [(0, '#FF9A2E'), (.35, '#FFCB52'), (.75, '#FFF3C4'), (1, '#FFFFFF')]), al, 256, 256)
        q = r - .80; al = np.where(q > 0, np.exp(-(q / .045) ** 2), .95 * np.exp(-(q / .05) ** 2) + .38 * np.exp(q / .16)) * smooth(1, .93, r); save('fx_ring', ramp(np.clip(al, 0, 1), [(0, '#FFB43A'), (.5, '#FFE08A'), (1, '#FFFFFF')]), np.clip(al, 0, 1), 256, 256)
        X, Y = grid(128, 128); x, y = np.abs(X - 64) / 64, np.abs(Y - 64) / 64; r = np.hypot(x, y); k = np.maximum(x, .006) ** .5 + np.maximum(y, .006) ** .5; k2 = np.hypot((x + y) / 1.414, 0) ** .5 + np.abs(x - y / 1) ** .5 * 1.1
        al = np.clip(smooth(1.02, .86, k) + .55 * np.exp(-(r / .16) ** 2) + .30 * np.exp(-r / .16), 0, 1) * smooth(1, .9, r); save('fx_spark', ramp(np.clip(al * 1.1 - r * .5, 0, 1), [(0, '#FFC64A'), (.5, '#FFF0B8'), (1, '#FFFFFF')]), al, 128, 128)
        R = np.random.RandomState(5); X, Y = grid(256, 256, 2); dens = np.zeros(X.shape); lit = np.zeros(X.shape)                                # smoke: overlapping round puffs, lit from the upper left
        for i in range(17):
            t = R.rand() * 2 * P; q = 62 * math.sqrt(R.rand()); cx, cy, rad = 128 + q * math.cos(t), 132 + q * .85 * math.sin(t), R.uniform(30, 48); d = np.hypot(X - cx, Y - cy) / rad; b = smooth(1.08, .55, d); s = np.clip(.62 - .5 * ((X - cx) * .5 + (Y - cy) * .8) / rad, 0, 1); lit = lit * (1 - b) + s * b; dens = 1 - (1 - dens) * (1 - b * .9)
        n = noise2(512, 512, (9, 9), 3) * .6 + noise2(512, 512, (21, 21), 4) * .4; al = np.clip(dens * (.78 + .3 * (n - .5)), 0, 1) * smooth(126, 92, np.hypot(X - 128, Y - 130)); save('fx_smoke', ramp(lit + .15 * (n - .5), [(0, '#B9A9C9'), (.45, '#EADFE6'), (.8, '#FFFDF6')]), al * .92, 256, 256, 88)
        X, Y = grid(512, 96, 2); y = np.abs(Y - 48) / 48; e = smooth(0, 70, X) * smooth(512, 442, X); w = .12 + .88 * smooth(0, 150, X) * smooth(512, 362, X); al = np.clip(1.15 * np.exp(-(y / (.17 * w)) ** 2) + .55 * np.exp(-(y / (.42 * w)) ** 2), 0, 1) * e ** .6 * smooth(1, .7, y); save('fx_beam', ramp(np.exp(-(y / (.26 * w)) ** 2), [(0, '#FF7A2E'), (.35, '#FFC23E'), (.7, '#FFF2B8'), (1, '#FFFFFF')]), al, 512, 96)
        X, Y = grid(96, 128); x, y = (X - 48) / 34, (Y - 82) / 34; up = np.clip(-y / 2.15, 0, 1); hw = np.where(y > 0, np.sqrt(np.clip(1 - y * y, 0, 1)), (1 - up) ** 1.15 * (1 + 1.05 * up)); d = np.abs(x) - hw; ins = smooth(.035, -.035, d * np.where(y > 0, np.maximum(hw, .2), .9)); depth = np.clip(-d, 0, 1)
        c = ramp(np.clip((y + 1.6) / 2.7, 0, 1), [(0, '#BFF6FF'), (.45, '#45C8EA'), (1, '#0E86C4')]); c = c * (1 - .42 * np.exp(-depth / .16))[..., None] + (.62 * np.exp(-(((x - .18) / .55) ** 2 + ((y - .62) / .24) ** 2)))[..., None] * rgb('#A8FFF4')
        hl = np.exp(-(((x + .38) * .9 + (y + .15) * .42) / .15) ** 2 - ((y + .08) / .42) ** 2); c = c + (1.1 * hl)[..., None]; ins = ins * smooth(-2.12, -1.98, y) * smooth(1.03, .99, y); save('fx_drop', c, ins * .96, 96, 128)
    TW, TH = 512, 224
    def tide():
        'Side view of the sea: the crest is about 34 px down; the last rows are one flat colour, so the game can fill below.'
        k = 3; X, Y = grid(TW, TH, k); t = X / TW * 2 * P; h, w = X.shape
        crest = lambda ph, a: a * (np.sin(t * 2 + ph) + .45 * np.sin(t * 3 + ph * 2.1 + 1) + .22 * np.sin(t * 5 + ph + 2))
        def over(c, al, c2, a2): o = a2 + al * (1 - a2); return (c2 * a2[..., None] + c * (al * (1 - a2))[..., None]) / np.maximum(o, 1e-4)[..., None], o
        col = np.broadcast_to(rgb('#0B6C92'), X.shape + (3,)); al = np.zeros(X.shape)
        s0 = 24 + crest(2.6, 5); d0 = Y - s0; col, al = over(col, al, ramp(d0 / 60, [(0, '#D8FBF4'), (.07, '#7FE3DC'), (.3, '#2FAFC0'), (1, '#127C9E')]), smooth(-.7, .7, d0) * .80)              # far wave
        s1 = 40 + crest(0, 6.5); d = Y - s1; body = ramp(d / 185, [(0, '#8DF3E2'), (.05, '#3FD3CF'), (.24, '#16A6BC'), (.6, '#0C7BA2'), (.93, '#0B628E'), (1, '#0B628E')])
        ca = web(w, h, 9, 6, 7, .8); ca2 = web(w, h, 7, 5, 11, .8); light = (np.exp(-ca / .09) * .6 + np.exp(-ca2 / .08) * .45) * (.35 + 1.1 * noise2(w, h, (6, 4), 2)); body = body + (light * .34 * np.exp(-np.maximum(d, 0) / 62) * smooth(4, 22, d))[..., None] * rgb('#C8FFF0')
        shine = np.exp(-((d - 13 - 3 * np.sin(t * 2 + 1)) / 3.6) ** 2) * (.5 + .5 * np.sin(t * 2 + .7)) ** 1.5; body = body + (.55 * shine)[..., None]
        col, al = over(col, al, body, smooth(-.7, .7, d) * np.interp(d, [0, 40, 180], [.86, .82, .90]))
        R = np.random.RandomState(9); foam = np.zeros(X.shape); tone = np.zeros(X.shape)                                                       # foam: round bubbles crowded along the crest
        for i in range(150):
            cx = R.rand() * TW; j = int(cx * k) % w; y0 = s1[0, j]; f = R.rand(); rad = R.uniform(2.2, 7.5) * (1 - .45 * f); cy = y0 + 1 + f ** 1.8 * 15 * (.6 + .4 * math.sin(cx / TW * 4 * P)); dx = (X - cx + TW / 2) % TW - TW / 2; q = np.hypot(dx, (Y - cy) * 1.15) / rad; b = smooth(1.05, .88, q); s = np.clip(.78 - .3 * (dx * .4 + (Y - cy) * .9) / rad, 0, 1); tone = tone * (1 - b) + s * b; foam = np.maximum(foam, b)
        lip = smooth(5.2 + 2 * np.sin(t * 7 + 1), 3.2, np.abs(d - 3)); tone = np.where(foam > .5, tone, .85); foam = np.maximum(foam, lip); col, al = over(col, al, ramp(tone, [(0, '#8AD6DE'), (.5, '#DDF8F4'), (.85, '#FFFFFF')]), foam * .97)
        for i in range(26): cx = R.rand() * TW; cy = R.uniform(70, 175); rad = R.uniform(1.2, 4.2); dx = (X - cx + TW / 2) % TW - TW / 2; q = np.hypot(dx, Y - cy) / rad; b = np.exp(-((q - .85) / .16) ** 2) * .5 + np.exp(-(((dx / rad + .35) / .2) ** 2 + (((Y - cy) / rad + .35) / .2) ** 2)) * .8; col, al = over(col, al, np.broadcast_to(rgb('#D8FFFB'), X.shape + (3,)), np.clip(b, 0, 1) * .55)
        f = smooth(TH - 34, TH - 6, Y); col = col * (1 - f[..., None]) + rgb('#0B628E') * f[..., None]; al = al * (1 - f) + .90 * f; save('tide', col, al, TW, TH, 90)
    # ---- from raw renders to shipped files. Each: size, (left, right, top, bottom) corners of a nine-slice, shadow (down, blur, strength)
    N = dict(frame=((384, 384), (96, 96, 96, 96), (4, 7, .5)), goalbar=((720, 208), (120, 120, 74, 74), (4, 5, .38)), moves=((288, 288), None, (4, 5, .38)), btn=((420, 168), (74, 74, 0, 0), (3, 4, .35)), btn_gold=((420, 168), (74, 74, 0, 0), (3, 4, .35)),
        ribbon_win=((900, 300), None, (7, 9, .35)), chest_shut=((512, 512), None, None), chest_open=((512, 512), None, None), star=((256, 256), None, (4, 5, .35)), star_empty=((256, 256), None, None), logo=((1000, 680), None, (8, 10, .4)), fx_petal=((96, 96), None, None), fx_shard=((96, 96), None, None))
    def finish(*names):
        for k, ((w, h), cut, sh) in N.items():
            f = os.path.join(OUT, k + '.png')
            if names and k not in names or not os.path.exists(f): continue
            im = shrink(Image.open(f), w, h)
            if cut:
                v = np.asarray(im, np.float32).copy(); v[..., :3] *= v[..., 3:] / 255; l, r, t, b = cut
                if l: v[:, l:w - r] = v[:, l + 12:w - r - 12].mean(1, keepdims=True)
                if t: v[t:h - b] = v[t + 6:h - b - 6].mean(0, keepdims=True) if k != 'goalbar' else v[t:h - b]
                v[..., :3] /= np.maximum(v[..., 3:] / 255, 1e-3); im = Image.fromarray(np.uint8(np.clip(v + .5, 0, 255)), 'RGBA')
            if sh:
                dy, bl, st = sh; a = im.getchannel('A'); s = Image.new('L', im.size); s.paste(a, (0, dy)); s = s.filter(ImageFilter.GaussianBlur(bl)).point(lambda q: int(q * st)); u = Image.new('RGBA', im.size, (34, 14, 44, 255)); u.putalpha(s); u.alpha_composite(im); im = u
            ship(im, k, 92)
    # ---- where the game may write, and how to stretch: ui.json
    UI = {
        'note': 'Pixels in the finished pictures. slice = left, right, top, bottom parts that must not be stretched. text rectangles are x, y, w, h.',
        'frame': dict(slice=[96, 96, 96, 96], opening=52, scale=.44, minScale=.36, note='Draw over the cells, the pieces and the tide water, so all of them stay inside it. The middle is empty. The board starts 52 px (times scale) inside every edge; the corner shells may hang off a narrow screen.'),
        'cell_a': dict(note='Light squares, cell_b dark squares, side by side with no gap.'), 'bed': dict(color='#13233D', note='Fill behind the cells, for the hairlines between them.'),
        'goalbar': dict(slice=[120, 120, 74, 74], text=[66, 40, 588, 124], scale=.46, ink='#5A1B2C'),
        'moves': dict(number=[74, 92, 140, 84], label=[84, 176, 120, 34], ink='#5A1B2C'),
        'btn': dict(slice=[74, 74, 0, 0], text=[34, 20, 352, 108], ink='#FFFFFF', edge='#06505A', pressY=6, minWidth=168, note='Pressed: move down by pressY and multiply by #D8D8D8.'),
        'btn_gold': dict(slice=[74, 74, 0, 0], text=[34, 20, 352, 108], ink='#6A2408', edge='#FFE7A6', pressY=6, minWidth=168),
        'ribbon_win': dict(text=[160, 112, 580, 84], arc=26, ink='#FFFFFF', edge='#7A0A20', note='The band bends: text at the ends sits arc px lower than in the middle.'),
        'tide': dict(tile=512, crest=40, fill='#0B628E', fillAlpha=.9, note='Tiles sideways. Mean water line is crest px below the top. Fill below with the colour.'),
        'fx_beam': dict(slice=[150, 150, 0, 0]), 'fx': dict(note='fx_flash, fx_ring, fx_spark, fx_beam also work with additive blending.'), 'fx_drop': dict(tip='up'), 'logo': dict(font='Abril Fatface, SIL Open Font License 1.1'),
    }
    def ui():
        import json
        for k in list(UI) + ['chest_shut', 'chest_open', 'star', 'star_empty', 'cell_b', 'fx_flash', 'fx_ring', 'fx_spark', 'fx_petal', 'fx_shard', 'fx_smoke'] + ['backdrop%d' % i for i in range(5)]:
            f = os.path.join(SHIP, k + '.webp')
            if os.path.exists(f): UI.setdefault(k, {}); UI[k] = {'size': list(Image.open(f).size), **UI[k]}
        json.dump(UI, open(os.path.join(SHIP, 'ui.json'), 'w'), indent=1)
    def backdrops(*ks):
        'Soft focus and calm behind the board, clearer at the top and the bottom.'
        for i in range(5):
            f = os.path.join(OUT, 'backdrop%d.png' % i)
            if not os.path.exists(f): continue
            im = Image.open(f).convert('RGB').resize((900, 1600), Image.LANCZOS); y = np.linspace(0, 1, 1600)[:, None, None]; calm = smooth(.31, .42, y) * smooth(.93, .82, y); v = np.asarray(im, np.float32) / 255
            soft = np.asarray(im.filter(ImageFilter.GaussianBlur(2.4)), np.float32) / 255; deep = np.asarray(im.filter(ImageFilter.GaussianBlur(13)), np.float32) / 255; v = v * .4 + soft * .6; v = v * (1 - calm) + deep * calm; glow = np.asarray(im.filter(ImageFilter.GaussianBlur(36)), np.float32) / 255
            v = 1 - (1 - v) * (1 - .10 * glow ** 2); g = v.mean(2, keepdims=True); v = g + (v - g) * 1.14; mid = v[500:1350].mean((0, 1), keepdims=True); v = v * (1 - .08 * calm) + mid * .08 * calm                                       # brighter, richer, quiet behind the board
            v += (np.random.RandomState(1).rand(1600, 900, 1) - .5) / 255 * 1.6; ship(Image.fromarray(np.uint8(np.clip(v, 0, 1) * 255 + .5)), 'backdrop%d' % i, 82)
    def mock():
        'Stand-in screens to judge the pieces together: out/queen/stage/mock_<w>x<h>_<k>.png'
        L = lambda k: Image.open(os.path.join(SHIP, k + '.webp')).convert('RGBA'); has = lambda k: os.path.exists(os.path.join(SHIP, k + '.webp')); D = 2; FB = os.path.join(HERE, '..', 'web', 'public', 'fonts', 'figtree_bold.ttf'); FL = os.path.join(HERE, '..', 'web', 'public', 'fonts', 'worlds', 'lilita.ttf')
        def pic(k):
            if has(k): return L(k)
            for d in ('pieces', '.'):
                f = os.path.join(HERE, 'out', 'queen', d, k + '.png')
                if os.path.exists(f): return Image.open(f).convert('RGBA')
        def nine(im, w, h, cut, sc):
            l, r, t, b = cut; q = [int(round(c * sc)) for c in cut]; o = Image.new('RGBA', (w, h)); xs = ((0, l, 0, q[0]), (l, im.width - r, q[0], w - q[1]), (im.width - r, im.width, w - q[1], w)); ys = ((0, t, 0, q[2]), (t, im.height - b, q[2], h - q[3]), (im.height - b, im.height, h - q[3], h))
            for a0, a1, b0, b1 in xs:
                for c0, c1, d0, d1 in ys:
                    if a1 > a0 and c1 > c0 and b1 > b0 and d1 > d0: o.paste(im.crop((a0, c0, a1, c1)).resize((b1 - b0, d1 - d0), Image.LANCZOS), (b0, d0))
            return o
        def screen(W, H, k, cols, rows, water=0):
            c = Image.new('RGBA', (W * D, H * D), '#5CC4E8')
            if has('backdrop%d' % k): b = L('backdrop%d' % k); s = max(W * D / 900, H * D / 1600); b = b.resize((int(900 * s) + 1, int(1600 * s) + 1)); c.paste(b, ((W * D - b.width) // 2, (H * D - b.height) // 2))
            dr = ImageDraw.Draw(c); small = H < 640
            def put(im, x, y, w=None, h=None): im = im if w is None else im.resize((int(w * D), int((h or w * im.height / im.width) * D)), Image.LANCZOS); c.alpha_composite(im, (int(x * D), int(y * D)))
            def say(t, x, y, size, ink, edge=None, font=FB, wd=0): dr.text((x * D, y * D), t, font=ImageFont.truetype(font, int(size * D)), fill=ink, anchor='mm', stroke_width=int(wd * D), stroke_fill=edge)
            top = 6 if small else 44; mh = 84 if small else 104; gh = 62 if small else 78; gw = W - mh - 14
            gb = nine(L('goalbar'), gw * D, gh * D, (120, 120, 74, 74), gh / 208 * D); put(gb, 6, top + (mh - gh) / 2 + 4); put(L('moves'), W - mh - 5, top, mh); say('24', W - mh / 2 - 5, top + mh * .47, mh * .30, '#5A1B2C', font=FL); say('Moves', W - mh / 2 - 5, top + mh * .67, mh * .115, '#8A4A4E')
            tx, ty, tw, th = 6 + 66 * gh / 208, top + (mh - gh) / 2 + 4 + 40 * gh / 208, gw - 132 * gh / 208, 124 * gh / 208; goals = (('p0', '18'), ('hat2', '9'), ('vase2', '4')); fs = th * .46; fnt = ImageFont.truetype(FL, int(fs * D))
            for i, (g, n) in enumerate(goals): # icon and number together, centred in equal columns; every icon fits the same square
                q = pic(g) or pic('p%d' % (i + 1)); q = q.crop(q.getbbox()); s = th * .86; z = s / max(q.size); iw, ih = q.width * z, q.height * z; nw = fnt.getlength(n) / D; cx = tx + tw * (i + .5) / len(goals); x = cx - (s + 4 + nw) / 2; put(q, x + (s - iw) / 2, ty + (th - ih) / 2, iw, ih); say(n, x + s + 4 + nw / 2, ty + th / 2 + fs * .04, fs, '#5A1B2C', '#FFF3DC', FL, 1.2)
            sc = .36 if small else .44; bot = 66 if small else 100; room = 84 if small else 158; cell = min((W - 2 * 52 * sc + 14 * sc * 2) / cols, (H - bot - top - mh - room - 80 * sc) / rows); bw, bh = cell * cols, cell * rows; x0 = (W - bw) / 2; y0 = H - bot - 44 * sc - bh; bt = y0 - 44 * sc
            m = L('mari_happy') if has('mari_happy') else Image.open(os.path.join(HERE, 'out', 'queen', 'mari', 'shot_happy.png')).convert('RGBA'); m = m.crop(m.getbbox()); q0 = top + (mh + gh) / 2 + 2; qh = (bt - q0) * (1.30 if small else 1.22); put(m, W * .40 - qh * m.width / m.height / 2, q0, qh * m.width / m.height, qh)
            ImageDraw.Draw(c).rectangle((x0 * D, y0 * D, (x0 + bw) * D, (y0 + bh) * D), fill='#13233D'); ca, cb = L('cell_a'), L('cell_b'); R = random.Random(k + 3); pcs = [pic('p%d' % i) for i in range(6)]; pos = lambda i, j: (int(round((x0 + i * cell) * D)), int(round((y0 + j * cell) * D)))
            for j in range(rows):
                for i in range(cols): a, b = pos(i, j), pos(i + 1, j + 1); c.alpha_composite((ca if (i + j) % 2 else cb).resize((b[0] - a[0], b[1] - a[1]), Image.LANCZOS), a)
            for j in range(rows):
                for i in range(cols):
                    q = pcs[R.randrange(6)]; sp = {(2, 3): 'lance', (5, 5): 'box', (1, 6): 'dove', (4, 1): 'orb'}.get((i, j)); q = (sp and pic(sp)) or q
                    if q: s = int(cell * .88 * D); q = q.crop(q.getbbox()); z = min(s / q.width, s / q.height); q = q.resize((max(1, int(q.width * z)), max(1, int(q.height * z))), Image.LANCZOS); a = pos(i, j); c.alpha_composite(q, (int(a[0] + (cell * D - q.width) / 2), int(a[1] + (cell * D - q.height) / 2)))
            if water: t = L('tide').resize((256 * D, 112 * D)); y = int((y0 + bh * (1 - water)) * D); xe, ye = int((x0 + bw) * D), int((y0 + bh) * D); [c.alpha_composite(t.crop((0, 0, min(t.width, xe - x), min(t.height, ye - y))), (x, y)) for x in range(int(x0 * D), xe, t.width)]
            fr = nine(L('frame'), int((bw + 104 * sc) * D), int((bh + 104 * sc) * D), (96,) * 4, sc * D); X, Y = int((x0 - 52 * sc) * D), int((y0 - 52 * sc) * D); lay = Image.new('RGBA', c.size); lay.paste(fr, (X, Y)); c.alpha_composite(lay)
            bs = 56 if small else 74; gap = (W - 4 * bs) / 5
            for i, bn in enumerate(('b_hammer', 'b_row', 'b_col', 'b_shuffle')):
                x = gap + i * (bs + gap); y = H - bs - (6 if small else 16); put(nine(L('btn'), int(bs * 1.0 * D), int(bs * D), (74, 74, 0, 0), bs / 168 * D), x, y); q = pic(bn) or pic(('lance', 'box', 'dove', 'orb')[i]); q and put(q, x + bs * .22, y + bs * .14, bs * .56)
            c.convert('RGB').save(os.path.join(OUT, 'mock_%dx%d_%d.png' % (W, H, k)))
        def win(W, H, k):
            c = Image.new('RGBA', (W * D, H * D), '#5CC4E8')
            if has('backdrop%d' % k): b = L('backdrop%d' % k); s = max(W * D / 900, H * D / 1600); b = b.resize((int(900 * s) + 1, int(1600 * s) + 1)); c.paste(b, ((W * D - b.width) // 2, (H * D - b.height) // 2))
            c.alpha_composite(Image.new('RGBA', c.size, (40, 10, 70, 26))); dr = ImageDraw.Draw(c)
            def put(n, x, y, w, cx=True): im = L(n); im = im.resize((int(w * D), int(w * im.height / im.width * D)), Image.LANCZOS); lay = Image.new('RGBA', c.size); lay.paste(im, (int((x - (w / 2 if cx else 0)) * D), int(y * D))); c.alpha_composite(lay)
            tall = H > 700; put('logo', W / 2, H * (.045 if tall else .005), W * (.74 if tall else .52)); rx, rw = W / 2, W * .98; ry = H * (.445 if tall else .43)
            q = 'mari_cheer'; m = L(q) if has(q) else Image.open(os.path.join(HERE, 'out', 'queen', 'mari', 'shot_cheer.png')).convert('RGBA'); m = m.crop(m.getbbox()); qh = H * (.225 if tall else .215); qy = ry + rw * .115 - qh; m = m.resize((int(qh * m.width / m.height * D), int(qh * D)), Image.LANCZOS); put('fx_flash', W / 2, qy - W * .22, W * 1.0); c.alpha_composite(m, (int(W / 2 * D - m.width / 2), int(qy * D)))
            put('ribbon_win', rx, ry, rw); dr.text((W / 2 * D, (ry + rw * .165) * D), 'Level complete', font=ImageFont.truetype(FL, int(W * .072 * D)), fill='#FFFFFF', anchor='mm', stroke_width=3, stroke_fill='#7A0A20')
            for i, (n, dy) in enumerate((('star', 6), ('star', 0), ('star_empty', 6))): put(n, W / 2 + (i - 1) * W * .21, ry + rw * .265 + dy, W * (.21 if i == 1 else .18))
            cw = W * (.41 if tall else .30); put('chest_open', W / 2, H * .855 - cw * .97, cw)
            for n, x, t, ink in (('btn', W * .27, 'Palace', '#FFFFFF'), ('btn_gold', W * .73, 'Next', '#6A2408')): w = W * .43; put(n, x, H * .86, w); dr.text((x * D, H * .86 * D + w * .4 * D * .44), t, font=ImageFont.truetype(FL, int(w * .15 * D)), fill=ink, anchor='mm')
            c.convert('RGB').save(os.path.join(OUT, 'mock_win_%dx%d_%d.png' % (W, H, k)))
        screen(390, 844, 0, 8, 9); screen(390, 844, 1, 9, 10, .22); screen(320, 568, 2, 7, 8); screen(390, 844, 3, 9, 9); screen(320, 568, 4, 9, 9); win(390, 844, 3); win(320, 568, 4)
    def cover():
        'web/public/covers/queen.webp: the crown with the pieces bursting out of it.'
        N_ = 900; X, Y = np.meshgrid(np.linspace(-1, 1, N_), np.linspace(-1, 1, N_)); d = np.hypot(X, Y + .12); a_ = np.arctan2(X, -(Y - .25)); v = ramp(np.clip(d / 1.25, 0, 1), [(0, '#6FE6E0'), (.45, '#1DBFCB'), (1, '#0A83AE')]); v = v + (.055 * smooth(-.15, .15, np.cos(a_ * 14)) * smooth(.15, .6, d))[..., None]; v = v * (1 - .10 * smooth(.45, .55, Y))[..., None]
        c = Image.fromarray(np.uint8(np.clip(v, 0, 1) * 255)).convert('RGBA')
        def place(im, cx, cy, size, rot=0, sh=.35):
            im = im.crop(im.getbbox()); z = size / max(im.size); im = im.resize((int(im.width * z), int(im.height * z)), Image.LANCZOS).rotate(rot, Image.BICUBIC, expand=True); lay = Image.new('RGBA', c.size); lay.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)))
            q = Image.new('RGBA', c.size, (8, 40, 80, 0)); q.putalpha(ImageChops.offset(lay.getchannel('A'), 6, 16).filter(ImageFilter.GaussianBlur(14)).point(lambda t: int(t * sh))); c.alpha_composite(q); c.alpha_composite(lay)
        P_ = lambda k: Image.open(os.path.join(HERE, 'out', 'queen', 'pieces', k + '.png') if os.path.exists(os.path.join(HERE, 'out', 'queen', 'pieces', k + '.png')) else os.path.join(SHIP, k + '.webp')).convert('RGBA')
        sh = Image.new('L', c.size); ImageDraw.Draw(sh).ellipse((170, 770, 730, 880), fill=130); q = Image.new('RGBA', c.size, (4, 40, 80, 255)); q.putalpha(sh.filter(ImageFilter.GaussianBlur(26))); c.alpha_composite(q)
        far, near = [Image.open(os.path.join(OUT, k + '.png')).convert('RGBA').resize((900, 900), Image.LANCZOS) for k in ('crown_far', 'crown_near')]; c.alpha_composite(far, (0, 60))
        place(P_('orb'), 450, 200, 300, 0); place(P_('p2'), 205, 300, 330, 20); place(P_('p3'), 700, 300, 330, -18); place(P_('p0'), 450, 440, 370, 0); c.alpha_composite(near, (0, 60))
        c = c.convert('RGB').resize((300, 300), Image.LANCZOS); c.save(os.path.join(SHIP, '..', 'covers', 'queen.webp'), quality=90, method=6)
    if __name__ == '__main__':
        for k in sys.argv[1:]: globals()[k]()
