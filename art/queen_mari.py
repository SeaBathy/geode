# Queen Marigold, sculpted in code: python shots/low.py D:/Tools/Blender/blender-headless.cmd --python art/queen_mari.py -- <what> [options]
# The skin (head, neck, arms, hands) is one distance field per part, blended like clay and turned into a dense mesh.
# Head space: x right, -y towards the viewer, z up; the head is about 2 high with its middle at the origin.
import os, sys, math, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out', 'queen', 'mari'); os.makedirs(OUT, exist_ok=True)
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=', 1) for a in ARG if '=' in a); WHAT = [a for a in ARG if '=' not in a]
pi = math.pi; A = lambda *v: np.array(v, dtype=np.float64)

# ---------------------------------------------------------------- distance fields
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def gauss(x, w): return np.exp(-(x / w) ** 2)
def L(P): return np.sqrt((P * P).sum(-1))
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def ell(P, c, r, R=None):
    Q = P - np.asarray(c)
    if R is not None: Q = Q @ R                              # R turns the ellipsoid; points go the other way
    r = np.asarray(r, float); k0 = L(Q / r); k1 = L(Q / (r * r)) + 1e-9; return k0 * (k0 - 1) / k1
def seg(P, a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb; ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return L(P - a - t[:, None] * ab) - (ra + (rb - ra) * t)
def path(P, pts, rad):
    d = np.full(len(P), 9.0)
    for i in range(len(pts) - 1): d = np.minimum(d, seg(P, pts[i], pts[i + 1], rad[i], rad[i + 1]))
    return d
def local(P, c, r, fn, far=9.0):
    'Runs fn only on the points near c.'
    d = np.full(len(P), far); m = (np.abs(P - np.asarray(c)) < r).all(-1)
    if m.any(): d[m] = fn(P[m])
    return d
def mesh_sdf(f, lo, hi, h, B=12):
    'Surface nets on a sparse grid, then two steps onto the exact surface. Returns points, quads, normals.'
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = (np.ceil((hi - lo) / h / B).astype(int)) * B
    b = n // B; bc = np.stack(np.meshgrid(*[np.arange(k) for k in b], indexing='ij'), -1).reshape(-1, 3); ctr = lo + (bc + 0.5) * B * h
    dc = f(ctr); G = np.repeat(np.repeat(np.repeat(dc.reshape(b), B, 0), B, 1), B, 2).astype(np.float32)
    act = bc[np.abs(dc) < B * h * 1.35]; off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for i in range(0, len(act), 160):
        a = act[i:i + 160]; I = (a[:, None] * B + off[None]).reshape(-1, 3); G[I[:, 0], I[:, 1], I[:, 2]] = f(lo + I * h)
    S = G < 0; c = np.zeros(np.array(G.shape) - 1, np.int8)
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1): c += S[x:G.shape[0] - 1 + x, y:G.shape[1] - 1 + y, z:G.shape[2] - 1 + z]
    C = np.argwhere((c > 0) & (c < 8)); ID = np.full(c.shape, -1, np.int64); ID[tuple(C.T)] = np.arange(len(C))
    acc = np.zeros((len(C), 3)); cnt = np.zeros(len(C))
    for ax in range(3):
        u, v = [q for q in range(3) if q != ax]
        for du in (0, 1):
            for dv in (0, 1):
                p = C.copy(); p[:, u] += du; p[:, v] += dv; q = p.copy(); q[:, ax] += 1; g0, g1 = G[tuple(p.T)], G[tuple(q.T)]; m = (g0 < 0) != (g1 < 0); t = np.where(m, g0 / np.where(m, g0 - g1, 1), 0); o = np.zeros((len(C), 3)); o[:, u] = du; o[:, v] = dv; o[:, ax] = t; acc[m] += o[m]; cnt[m] += 1
    V = lo + (C + acc / cnt[:, None]) * h; F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[ax] = slice(0, -1); s1[ax] = slice(1, None); a, b2 = S[tuple(s0)], S[tuple(s1)]
        for flip in (0, 1):
            E = np.argwhere((a & ~b2) if not flip else (~a & b2)); E = E[(E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < c.shape[u]) & (E[:, v] < c.shape[v])]
            def g(du, dv): e = E.copy(); e[:, u] -= du; e[:, v] -= dv; return ID[tuple(e.T)]
            q = np.stack([g(1, 1), g(0, 1), g(0, 0), g(1, 0)], -1); F.append(q[:, ::-1] if flip else q)
    F = np.concatenate(F); F = F[(F >= 0).all(-1)]
    e = h * 0.35; N = None
    for it in range(3):
        g = np.zeros((len(V), 3))
        for ax in range(3): d = np.zeros(3); d[ax] = e; g[:, ax] = (f(V + d) - f(V - d)) / (2 * e)
        gl2 = np.maximum((g * g).sum(-1), 0.05); N = g / np.sqrt(gl2)[:, None]
        if it < 2: V = V - np.clip(f(V) / np.sqrt(gl2), -h * .6, h * .6)[:, None] * N
    return V, F, N
def obj(name, V, F, N=None, col=None, m=None, extra=None, uv=None):
    'Mesh from arrays; col is linear rgb per point, extra is {name: value per point}.'
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
    k = F.shape[1]; me.loops.add(len(F) * k); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype=np.int32) * k); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(calc_edges=True); me.validate()
    if N is not None: me.normals_split_custom_set_from_vertices(np.asarray(N, np.float32))
    if col is not None: a = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(V), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    for q, w in (extra or {}).items(): w = np.asarray(w, np.float32); a = me.attributes.new(q, 'FLOAT' if w.ndim == 1 else 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('value' if w.ndim == 1 else 'vector', w.ravel())
    if uv is not None: l = me.uv_layers.new(name='UV'); l.data.foreach_set('uv', np.asarray(uv, np.float32)[F.ravel()].ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def lin(h): return np.array(hexc(h)[:3])
def mix(a, b, t): t = np.asarray(t); t = t[..., None] if t.ndim else t; return a + (b - a) * t

# ---------------------------------------------------------------- the four moods
#  up/lo: how far the lids open (degrees); tilt: outer corner; brow: (inner lift, middle lift, outer lift) left and right;
#  mouth: half width, corner lift, opening, and so on; look: where the eyes go (x, z in degrees); turn: head (yaw, nod, tilt).
MOOD = dict(
    study=dict(up=(25, 25), lo=(15, 15), brow=((0, 0, 0), (0, 0, 0)), w=.235, lift=.035, open=0, smile=.45, smirk=0, look=(0, 0), turn=(0, 0, 0)),
    happy=dict(up=(26, 27), lo=(11, 11), brow=((.03, .035, .01), (.075, .10, .06)), w=.255, lift=.095, open=0, smile=1.1, look=(0, 0), turn=(-10, 3, -7)),
    talk=dict(up=(27, 28), lo=(15, 15), brow=((.075, .075, .035), (.10, .115, .055)), w=.155, lift=.025, open=.150, ou=.10, round=1, smile=.5, look=(0, 0), turn=(9, -2, 6)),
    cheer=dict(up=(25, 25), lo=(5, 5), brow=((.125, .15, .07), (.125, .15, .07)), w=.265, lift=.085, open=.250, ou=.0, smile=1.4, look=(0, 2), turn=(0, -9, 4)),
    worried=dict(up=(30, 30), lo=(19, 19), brow=((.125, .035, -.06), (.125, .035, -.06)), w=.20, lift=-.055, open=.05, smile=-.3, smirk=0, look=(12, 3), turn=(12, 5, 9)))
ER = 0.315; EC = {-1: A(-.343, -.430, -.02), 1: A(.343, -.430, -.02)}

def face_base(P, E):
    'Skull, brow, cheeks, jaw, chin and nose, without eyes and mouth.'
    sm = E['smile']; ax = np.abs(P[:, 0]); Q = P.copy(); Q[:, 0] = ax; jaw = E['open'] * .55
    d = ell(P, (0, .13, .26), (.80, .90, .80))
    d = smin(d, ell(P, (0, -.18, -.24), (.655, .60, .60)), .28)
    d = smin(d, ell(Q, (.36, -.40, -.27 + .035 * sm), (.29, .28, .25)), .22)         # cheeks
    d = smin(d, seg(Q, (.47, -.02, -.40), (.10, -.55, -.80 - jaw), .16, .12), .24)        # jaw line
    d = smin(d, ell(P, (0, -.655, -.835 - jaw), (.155, .15, .135)), .15)                       # chin
    d = smin(d, ell(P, (0, -.60, -.52), (.30, .22, .24)), .20)                               # muzzle
    d = smin(d, seg(Q, (.0, -.63, .24), (.42, -.50, .24), .13, .13), .22); d = smin(d, seg(Q, (.42, -.47, .22), (.585, -.36, -.06), .12, .12), .18)                    # brow
    d = smax(d, -ell(Q, (.36, -.90, -.02), (.27, .225, .20)), .30)                         # eye sockets
    # Nose: bridge, round tip, wings.
    n = seg(P, (0, -.60, .17), (0, -.83, -.20), .085, .070); n = smin(n, ell(P, (0, -.875, -.245), (.098, .088, .080)), .07)
    n = smin(n, ell(Q, (.090, -.805, -.272), (.060, .085, .055)), .065); d = smin(d, n, .12)
    d = smax(d, -ell(Q, (.050, -.845, -.335), (.032, .044, .034), rot('z', -.35)), .022)
    d += .010 * gauss(P[:, 0], .030) * gauss(P[:, 2] + .40, .06) * step(-.5, -.6, P[:, 1])   # philtrum
    return d
_map = {}
def surf(E, x, z, f=face_base, lo=(-.80, -1.15), hi=(.80, .80), h=.0125):
    'Depth (y) of a front surface at x, z, read from a map made once.'
    k = (f.__name__, repr(E))
    if k not in _map:
        gx, gz = np.arange(lo[0], hi[0] + h, h), np.arange(lo[1], hi[1] + h, h); X, Z = [q.ravel() for q in np.meshgrid(gx, gz, indexing='ij')]; ys = np.linspace(-1.25, .15, 48); D = np.stack([f(np.stack([X, np.full_like(X, y), Z], -1), E) for y in ys]); i = np.maximum(np.argmax(D < 0, 0), 1); r = np.arange(len(X)); a, b = ys[i - 1].copy(), ys[i].copy()
        for _ in range(12): m = (a + b) / 2; q = f(np.stack([X, m, Z], -1), E) < 0; b = np.where(q, m, b); a = np.where(q, a, m)
        _map[k] = np.where((D < 0).any(0), b, .15).reshape(len(gx), len(gz))
    G = _map[k]; x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); u, v = np.clip((x - lo[0]) / h, 0, G.shape[0] - 1.001), np.clip((z - lo[1]) / h, 0, G.shape[1] - 1.001); i, j = u.astype(int), v.astype(int); u, v = u - i, v - j; return (G[i, j] * (1 - u) + G[i + 1, j] * u) * (1 - v) + (G[i, j + 1] * (1 - u) + G[i + 1, j + 1] * u) * v
def lid(E, s, a):
    'Upper and lower lid edge (radians) at eye angle a, measured outwards from the middle of the eye.'
    i = (s + 1) // 2; hw = math.radians(49); t = np.clip((a - math.radians(4)) / hw, -1, 1); up, lo = math.radians(E['up'][i]), math.radians(E['lo'][i]); tilt = .075 * t
    pk = np.clip(1 - np.abs(t + .06 * (1 - t * t)) ** 2.0, 0, 1); return up * pk ** .88 + tilt, -lo * np.clip(1 - np.abs(t - .12 * (1 - t * t)) ** 2.4, 0, 1) ** .85 + tilt
def eye_ang(P, s): Q = P - EC[s]; r = L(Q) + 1e-9; return r, np.arctan2(Q[:, 0] * s, -Q[:, 1]), np.arcsin(np.clip(Q[:, 2] / r, -1, 1))
def mouth_curves(E, n=61):
    'Inner lip lines and lip heights along the mouth, in head space (x, z).'
    t = np.linspace(-1, 1, n); w = E['w']; x = t * w; at = np.abs(t); op = E['open']; ou = E.get('ou', .06); line = -.565 - .15 * E['lift'] + E['lift'] * at ** 2
    b = np.sqrt(np.clip(1 - at ** 2, 0, 1)) if E.get('round') else np.clip(1 - at ** 2.6, 0, 1) ** .60; zu = line + op * ou * b; zl = line - op * (1 - ou) * b - .001; tap = np.clip(1 - at ** 2.4, 0, 1); k = 1 - .18 * min(1, op * 5)
    hu = .050 * tap ** .65 * (1 + .08 * gauss(at - .28, .22) - .06 * gauss(t, .16)) + .008; hl = .070 * tap ** .65 + .008; return x, zu, zl, hu * k, hl * k      # rolls end round, never in a point
def head_sdf(P, E, M):
    'M: mouth curves with depths, worked out once.'
    d = face_base(P, E)
    # Lips: two soft rolls that meet, then the opening between them.
    def lips(Q):
        x, zu, zl, hu, hl, yu, yl = M; q = np.full(len(Q), 9.0); r = q.copy()
        up = np.stack([x, yu + hu * .10, zu + hu * .52], -1); lw = np.stack([x, yl + hl * .10, zl - hl * .50], -1)
        return path(Q, up, hu * .62), path(Q, lw, hl * .60)
    m = (np.abs(P[:, 0]) < .55) & (P[:, 1] < -.3) & (P[:, 2] < -.2) & (P[:, 2] > -1.15)
    if m.any():
        Q = P[m]; u, l = lips(Q); q = d[m]; x, zu, zl, hu, hl, yu, yl = M
        q = smin(q, u, .045); q = smin(q, l, .050); q += .012 * gauss(L((Q[:, [0, 2]] - A(0, (zl - hl).min() - .045)) * A(.6, 1)), .035)
        ZU, ZL = np.interp(Q[:, 0], x, zu), np.interp(Q[:, 0], x, zl)
        if E['open'] > 0: o = np.minimum(ZU - Q[:, 2], Q[:, 2] - ZL); o = smin(o, E['w'] * .97 - np.abs(Q[:, 0]), .05); o = np.minimum(o, Q[:, 1] * 0 + (-.30 - Q[:, 1])); q = smax(q, o, .022)
        else: q += .013 * gauss(Q[:, 2] - ZU, .013) * step(E['w'] * 1.05, E['w'] * .9, np.abs(Q[:, 0]))
        for s in (-1, 1): q += .016 * gauss(L(Q[:, [0, 2]] - A(s * (E['w'] + .018), np.interp(s * E['w'], x, zu) + .004)), .030) * max(0, .5 + E['smile'] * .5)      # corner dimples
        d[m] = q
    for s in (-1, 1):
        m = (np.abs(P - EC[s]) < .5).all(-1) & (P[:, 1] < -.2)
        if not m.any(): continue
        Q = P[m]; r, a, v = eye_ang(Q, s); q = d[m]; U, W = lid(E, s, a)
        shell = np.abs(r - (ER + .014)) - .018 + 1.2 * np.maximum(-a - .78, 0); fold = .013 * gauss(v - (U + math.radians(11)), .055) * step(.9, .5, np.abs(a)) * step(-.80, -.45, a); q = smin(q, shell, .085) + fold
        o = np.minimum(U - v, v - W) * r; o = np.minimum(o, (math.radians(54) - np.abs(a)) * r) - 1.5 * r * np.maximum(np.abs(a - math.radians(4)) - math.radians(45.5), 0) - 3 * np.maximum(r - (ER + .055), 0); o = np.where(r < ER - .03, -1, o); q = smax(q, o, .018); q = np.maximum(q, -(r - ER - .004)); d[m] = q
    # Ears.
    Q = P.copy(); sx = np.sign(P[:, 0]); Q[:, 0] = np.abs(P[:, 0])
    def ear(q):
        R = rot('z', -.42) @ rot('x', -.12); c = A(.76, .13, -.10); p = (q - c) @ R; e = ell(p, (0, 0, 0), (.055, .145, .215)); e = smin(e, ell(p, (0, -.035, -.17), (.05, .07, .08)), .06); e = smax(e, -ell(p, (.075, -.02, .015), (.075, .085, .130)), .03)
        t = np.linspace(-.6, 4.2, 14); rim = np.stack([np.full(14, .035), -np.cos(t) * .125, np.sin(t) * .19], -1); return smin(smin(e, path(p, rim, np.full(14, .026)), .03), ell(p, (.02, -.085, -.02), (.03, .03, .05)), .04)
    return smin(d, local(Q, (.76, .1, -.1), .36, ear), .05)
def neck_sdf(P):
    P = P - A(0, 0, .15) * step(-1.0, -1.35, P[:, 2])[:, None]
    Q = P.copy(); Q[:, 0] = np.abs(P[:, 0])
    d = seg(P, (0, .16, -2.1), (0, .12, -.90), .235, .210); d = smin(d, seg(Q, (.05, .20, -1.70), (.88, .13, -1.98), .20, .22), .32); d = smin(d, ell(P, (0, .10, -2.45), (.82, .47, .70)), .22)
    d = smin(d, seg(Q, (.07, -.215, -1.845), (.70, -.06, -1.76), .040, .045), .10); d = smin(d, seg(Q, (.06, -.19, -1.80), (.25, .18, -.96), .034, .03), .16)
    return d + .025 * gauss(L((P - A(0, -.27, -1.83)) * A(1, .6, 1)), .075)
class Pose:
    'Head turn about the top of the neck.'
    def __init__(s, turn): y, n, t = [math.radians(q) for q in turn]; s.R = rot('y', t) @ rot('z', -y) @ rot('x', n); s.c = A(0, .12, -.72)
    D = A(0, 0, -.25)
    def inv(s, P): return (P - s.D - s.c) @ s.R + s.c
    def go(s, P, w=1.0): Q = (np.asarray(P) - s.c) @ s.R.T + s.c + s.D; return Q if np.isscalar(w) and w == 1 else P + (Q - P) * np.asarray(w)[..., None]
    def vec(s, N): return N @ s.R.T

# ---------------------------------------------------------------- materials
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes, t.links, t.nodes['Principled BSDF']
def attr(n, name): a = n.new('ShaderNodeAttribute'); a.attribute_name = name; return a
def skin_mat(shine=0.0):
    m, t, n, l, p = nodes('skin'); l.new(attr(n, 'Col').outputs['Color'], p.inputs['Base Color']); p.inputs['Subsurface Weight'].default_value = .35; p.inputs['Subsurface Radius'].default_value = (1, .38, .22); p.inputs['Subsurface Scale'].default_value = .075
    a = attr(n, 'Gloss'); mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .56; mr.inputs['To Max'].default_value = .16; l.new(a.outputs['Fac'], mr.inputs[0]); l.new(mr.outputs[0], p.inputs['Roughness']); p.inputs['Specular IOR Level'].default_value = .38
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 55; ns.inputs['Detail'].default_value = 3; b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .05; b.inputs['Distance'].default_value = .02; l.new(ns.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
    p.inputs['Sheen Weight'].default_value = .12; p.inputs['Sheen Roughness'].default_value = .4; p.inputs['Sheen Tint'].default_value = hexc('#FFC49A'); return m
def col_mat(name, rough=.5, metal=0.0, coat=0.0, sheen=0.0, sub=0.0, aniso=0.0):
    m, t, n, l, p = nodes(name); l.new(attr(n, 'Col').outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Subsurface Weight'].default_value = sub; p.inputs['Subsurface Scale'].default_value = .05; p.inputs['Anisotropic'].default_value = aniso; return m
def hair_mat(name='hair', scale=8.5, bump=.7):
    m, t, n, l, p = nodes(name); at = attr(n, 'Strand'); ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = scale; ns.inputs['Detail'].default_value = 3; ns.inputs['Roughness'].default_value = .65; l.new(at.outputs['Vector'], ns.inputs['Vector']); b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .03; l.new(ns.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = .55; mr.inputs['To Max'].default_value = 1.6; l.new(ns.outputs[0], mr.inputs[0]); mx = n.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; l.new(attr(n, 'Col').outputs['Color'], mx.inputs[0]); l.new(mr.outputs[0], mx.inputs['Scale']); l.new(mx.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .47; p.inputs['Specular IOR Level'].default_value = .42; p.inputs['Specular Tint'].default_value = hexc('#FFC79A'); p.inputs['Sheen Weight'].default_value = .25; p.inputs['Sheen Tint'].default_value = hexc('#E08A55'); return m
SKIN = lin('#A9623A'); SKIN_D = lin('#7C3D22'); BLUSH = lin('#CC4430'); LIP = lin('#A8303A'); LINER = lin('#22100C')

def iris_image(n=768):
    'The eye seen from the front, painted: white with a soft pink edge, iris fibres, a dark ring, the pupil.'
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x); ir = .585; q = r / ir; rs = np.random.RandomState(4)
    fib = sum(rs.uniform(.4, 1) * np.sin(a * k + rs.uniform(0, 6) + 2.2 * np.sin(q * 5 + k)) for k in (23, 37, 51, 74, 97)) / 5
    c = mix(lin('#F6B63A'), lin('#8A4A12'), step(.40, .92, q + fib * .10)); c = mix(c, lin('#FFD873'), np.clip(-y / ir * 1.1, 0, 1) * step(.35, .6, q) * step(1, .75, q) * (.55 + .3 * fib)); c = c * (1 + .25 * fib)[..., None]; c = mix(c, lin('#2A1006'), step(.80, .99, q)); c = mix(c, c * .28, step(-.15, .95, y / ir)); c = mix(lin('#080405'), c, step(.47, .53, q))
    w = mix(lin('#F7F1EA'), lin('#E2B7A4'), step(.62, 1.0, r)); im = mix(c, w, step(.985, 1.045, q)) * (1 - .45 * step(.05, .45, y))[..., None]; px = np.ones((n, n, 4), np.float32); px[..., :3] = np.clip(im, 0, 1); I = bpy.data.images.new('iris', n, n, float_buffer=True); I.colorspace_settings.name = 'Non-Color'; I.pixels.foreach_set(px.ravel()); return I
def eyes(E, pose):
    m, t, n, l, p = nodes('eye'); tx = n.new('ShaderNodeTexImage'); tx.image = iris_image(); tx.interpolation = 'Cubic'; l.new(tx.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .22; p.inputs['Coat Weight'].default_value = .5; p.inputs['Coat Roughness'].default_value = .16; l.new(tx.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .12
    glint = mat('#FFFFFF', .3, 0, 0, 5.5)
    for s in (-1, 1):
        nu, nv = 96, 64; u, v = np.meshgrid(np.linspace(0, 2 * pi, nu, endpoint=False), np.linspace(0, 1, nv) * pi * .55); X = np.stack([np.sin(v) * np.cos(u), -np.cos(v), np.sin(v) * np.sin(u)], -1).reshape(-1, 3); uv = X[:, [0, 2]] * .5 + .5; bulge = 1 + .035 * step(.58, .28, np.hypot(X[:, 0], X[:, 2]))
        i = np.arange(nu * (nv - 1)).reshape(nv - 1, nu); F = np.stack([i, i + nu, np.roll(i, -1, 1) + nu, np.roll(i, -1, 1)], -1).reshape(-1, 4)
        d = pose.R.T @ A(0, -1, .064); lx, lz = math.atan2(d[0], -d[1]) + math.radians(E['look'][0]), math.asin(d[2]) + math.radians(E['look'][1]); R = rot('z', lx - s * .035) @ rot('x', -lz); V = pose.go((X * bulge[:, None] * (ER - .004)) @ R.T + EC[s]); obj('eye', V, F[:, ::-1], None, None, m, uv=uv)
        for gx, gz, gr in ((-.20, .19, .036),):
            c = A(gx, -math.sqrt(1 - gx * gx - gz * gz), gz) * (ER * 1.030); c = c @ R.T; q = pose.go((c + EC[s])[None])[0]; b = ball(*q, gr, glint, (1, .35, 1.1)); b.visible_shadow = False; b.visible_diffuse = False
# ---------------------------------------------------------------- tubes: lashes, brows, curls, thread
class Tubes:
    def __init__(s): s.V = []; s.F = []; s.C = []; s.S = []; s.n = 0
    def add(s, pts, rad, col, k=8, prof=None, flat=None, up=None, twist=0.0):
        'pts (n,3), rad (n,), col (3,) or (n,3) or (n,k,3); prof(theta, t) scales the radius; flat squeezes along the frame normal.'
        pts = np.asarray(pts, float); n = len(pts); rad = np.broadcast_to(rad, (n,)); T = np.gradient(pts, axis=0); T /= L(T)[:, None] + 1e-9
        N = np.zeros((n, 3)); a = np.asarray(up, float) if up is not None else (A(0, 0, 1) if abs(T[0, 2]) < .8 else A(1, 0, 0)); N[0] = a - T[0] * (a @ T[0]); N[0] /= np.linalg.norm(N[0]) + 1e-9
        for i in range(1, n): q = (up if up is not None else N[i - 1]); q = q - T[i] * (q @ T[i]); N[i] = q / (np.linalg.norm(q) + 1e-9)
        B = np.cross(T, N); th = np.linspace(0, 2 * pi, k, endpoint=False)[None] + twist * np.linspace(0, 1, n)[:, None]; r = rad[:, None] * (prof(np.linspace(0, 2 * pi, k, endpoint=False)[None], np.linspace(0, 1, n)[:, None]) if prof else 1)
        V = pts[:, None] + (N[:, None] * (np.cos(th) * r * (flat or 1))[..., None] + B[:, None] * (np.sin(th) * r)[..., None]); i = np.arange(n * k).reshape(n, k); F = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
        c = np.asarray(col, float); c = c[None, None] if c.ndim == 1 else c[:, None] if c.ndim == 2 else c; s.V.append(V.reshape(-1, 3)); s.F.append(F + s.n); s.C.append(np.broadcast_to(c, (n, k, 3)).reshape(-1, 3)); sl = np.concatenate([[0], np.cumsum(L(np.diff(pts, axis=0)))]); t0 = np.linspace(0, 2 * pi, k, endpoint=False)[None]; s.S.append(np.stack([np.broadcast_to(np.cos(t0), (n, k)) + len(s.V) * 3.7, np.broadcast_to(np.sin(t0), (n, k)), np.broadcast_to(sl[:, None] * .22, (n, k))], -1).reshape(-1, 3)); s.n += n * k
    def make(s, name, m, warp=None): V = np.concatenate(s.V); return obj(name, warp(V) if warp else V, np.concatenate(s.F), None, np.concatenate(s.C), m, dict(Strand=np.concatenate(s.S)))
def bez(p, n=24):
    'Smooth line through the points (Catmull-Rom).'
    p = np.asarray(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, len(p) - 1 - 1e-6, n); i = t.astype(int); f = (t - i)[:, None]; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)

def head(E, pose, h=.014, body=True):
    x, zu, zl, hu, hl = mouth_curves(E); M = (x, zu, zl, hu, hl, surf(E, x, np.where(E['open'] > 0, zu, zu) + .02), surf(E, x, zl - .02))
    def f(P): a = head_sdf(pose.inv(P), E, M); return smin(a, neck_sdf(P), .12) if body else a
    V, F, N = mesh_sdf(f, (-1.35, -1.25, -2.75 if body else -1.35), (1.35, 1.25, 1.25), h); H = pose.inv(V); X, Y, Z = H.T; ax = np.abs(X); c = np.tile(SKIN, (len(V), 1)); gloss = np.full(len(V), .15); front = step(-.2, -.45, Y) * step(-1.3, -1.0, Z)
    c = mix(c, SKIN * A(1.10, 1.08, 1.02), front * gauss(ax, .35) * gauss(Z - .45, .35)); c = mix(c, BLUSH, front * .42 * gauss(L((np.stack([ax, Z], -1) - A(.43, -.30 + .04 * E['smile'])) * A(.8, 1)), .20)); c = mix(c, BLUSH, front * .30 * gauss(L(np.stack([ax, Z], -1) - A(0, -.25)), .11)); c = mix(c, SKIN_D, .55 * step(.02, -.25, Y) * 0 + .35 * gauss(Z + 1.02, .12) * step(-1.3, -1.0, Z))
    c = mix(c, BLUSH, .35 * step(.72, .82, ax) * gauss(Z + .1, .25))
    hln = Z - (.665 - .62 * step(.34, .74, ax) + .022 * np.sin(X * 34) + .014 * np.sin(X * 71 + 1)); c = mix(c, HAIR0, step(-.05, .07, hln) * (Z > -.1) * step(.95, .6, ax * (Y > -.1)))
    for s in (-1, 1):
        r, a, v = eye_ang(H, s); U, W = lid(E, s, a); near = (r < ER + .12) & (Y < -.3); sh = np.where(near & (v > U), step(.42, .05, v - U) * step(0, .07, v - U) * step(ER + .10, ER + .05, r) * step(-.84, -.45, a) * step(.98, .6, a), 0); c = mix(c, lin('#7A3524'), .62 * sh); g = np.where(near & (v > U - .02), gauss(v - U - .045, .10) * step(-.80, -.5, a) * step(.95, .7, a), 0); gloss = np.maximum(gloss, .55 * g)
        ln = np.where(near & (r < ER + .05), np.maximum(gauss(np.maximum(v - U, 0), .055) * (v > (U + W) / 2), .55 * gauss(np.minimum(v - W, 0), .030) * (v <= (U + W) / 2)) * step(1.0, .86, a) * step(-.84, -.70, a), 0); c = mix(c, LINER, np.clip(ln * 1.1, 0, 1))
    m = (ax < .5) & (Y < -.3) & (np.abs(Z + .58) < .5); ZU, ZL, HU, HL = [np.interp(X, x, q) for q in (zu, zl, hu, hl)]; inside = np.where((Z < ZU + .004) & (Z > ZL - .004) & m & (ax < E['w']), 1, 0)
    lp = np.maximum(step(1.38, .92, (Z - ZU) / (HU + 1e-6)) * (Z >= (ZU + ZL) / 2), step(1.32, .92, (ZL - Z) / (HL + 1e-6)) * (Z < (ZU + ZL) / 2)) * m * step(E['w'] * 1.07, E['w'] * .93, ax); lc = mix(LIP, LIP * .55, gauss(np.minimum(np.abs(Z - ZU), np.abs(Z - ZL)), .014)); lc = mix(lc, lin('#D9605C'), .45 * gauss((ZL - Z) / HL - .5, .3) * gauss(X, .10)); c = mix(c, lc, lp * .92); gloss = np.maximum(gloss, lp * .75)
    sy = np.interp(X, x, M[5]); deep = step(.02, .10, Y - sy) * inside; c = mix(c, lin('#6E1A22'), deep)
    obj('skin', V, F, N, c, skin_mat(), dict(Gloss=gloss)); return M
def lashes(E, pose):
    T = Tubes(); rs = np.random.RandomState(2)
    for s in (-1, 1):
        def at(a, v, r): return EC[s] + A(math.sin(a) * math.cos(v) * s, -math.cos(a) * math.cos(v), math.sin(v)) * r
        aa = np.radians(np.linspace(-41, 50, 30)); U, W = lid(E, s, aa); T.add([at(a, u + .015, ER + .038) for a, u in zip(aa, U)], .008 + .017 * np.linspace(0, 1, 30) ** 1.2 * np.sin(np.linspace(.6, 3.05, 30)) ** .5, LINER, 8, flat=.7)
        for i in range(7):
            q = i / 6; a = math.radians(-2 + 51 * q); u = float(lid(E, s, np.array([a]))[0][0]); ln = (.05 + .105 * q ** 1.4) * rs.uniform(.9, 1.1); out = a + (.10 + .42 * q) ; p0 = at(a, u + .01, ER + .030); d = A(math.sin(out) * s * (.45 + 1.2 * q), -math.cos(out) * .8, .22); d /= np.linalg.norm(d); p1 = p0 + d * ln * .55; p2 = p0 + d * ln * .85 + A(0, 0, ln * .55); T.add(bez([p0, p1, p2], 8), (.012 + .009 * q) * (1 - np.linspace(0, 1, 8) ** 1.5) + .0008, LINER, 6)
        for i in range(3): q = i / 2; a = math.radians(26 + 18 * q); w = float(lid(E, s, np.array([a]))[1][0]); p0 = at(a, w - .01, ER + .024); T.add(bez([p0, p0 + A(s * .012, -.025, -.012), p0 + A(s * .026, -.030, -.030)], 6), .006 * (1 - np.linspace(0, 1, 6)) + .0006, LINER, 5)
    T.make('lashes', col_mat('lash', .35), pose.go)
def brows(E, pose):
    T = Tubes(); rs = np.random.RandomState(5); C0, C1 = lin('#2A120B'), lin('#5E301B')
    for s in (-1, 1):
        b = E['brow'][(s + 1) // 2]; pts = bez([(.120, .268 + b[0]), (.225, .312 + b[1] * .55 + b[0] * .45), (.345, .345 + b[1]), (.48, .335 + b[1] * .55 + b[2] * .45), (.635, .240 + b[2])], 60); th = .034 * np.sin(np.linspace(.55, 3.0, 60)) ** .8
        def skinpt(x, z, o): x = np.asarray(x); z = np.asarray(z); return np.stack([x * s, surf(E, x * s, z) - o, z], -1)
        T.add(skinpt(pts[:, 0], pts[:, 1], -.012), th * .80, C0, 10, up=A(0, -1, 0), flat=.42)
        for i in range(170):
            q = rs.uniform(0, .97); j = int(q * 59); v = rs.uniform(-1, 1); c = pts[j]; t = pts[min(59, j + 1)] - pts[max(0, j - 1)]; t = t / np.linalg.norm(t); nn = A(-t[1], t[0]); ang = (1.15 - 1.0 * min(1, q * 2.2)) - v * .30; d = t * math.cos(ang) + nn * math.sin(ang); ln = .085 * rs.uniform(.7, 1.15); p0 = c + nn * v * th[j] * .72 - d * ln * .3
            w = np.linspace(0, 1, 6)[:, None]; Q = p0 + d * ln * w + t * .02 * w * w; T.add(skinpt(Q[:, 0], Q[:, 1], .012 + .006 * rs.rand()), .0085 * np.sin(np.linspace(.5, 3.05, 6)) + .0008, mix(C0, C1, rs.rand()), 5)
    T.make('brows', col_mat('brow', .5), pose.go)
def teeth(E, pose, M):
    if E['open'] <= 0: return
    x, zu, zl, hu, hl, yu, yl = M; y0 = float(yu[len(x) // 2]); w = E['w']; tw = w * .95; th = E['open'] * .34 + .004
    def f(P): X, Y, Z = P.T; q = np.clip(np.abs(X) / tw, 0, 1); top = np.interp(X, x, zu); return smax(smax(np.abs(Y - (y0 + .070 + 1.1 * X * X)) - .024, np.maximum(Z - top - .05, top - th * (1 - .7 * q ** 4) - Z), .020), np.abs(X) - tw, .03) * .8
    V, F, N = mesh_sdf(f, (-.4, y0 - .05, -.85), (.4, y0 + .35, -.25), .007); up_ = np.interp(V[:, 0], x, zu) - V[:, 2]; obj('teeth', pose.go(V), F, pose.vec(N), mix(lin('#B08C7A'), lin('#FBEFE0'), step(-.005, th * .55, up_)), col_mat('teeth', .28, 0, .25))
    b = float(zl[len(x) // 2]); g = lambda P: smax(ell(P, (0, y0 + .24, b + .012), (w * .60, .20, min(.085, E['open'] * .36))) + .012 * gauss(P[:, 0], .02), -(P[:, 1] - y0 - .065), .04); V, F, N = mesh_sdf(g, (-.4, y0, -1.1), (.4, y0 + .5, -.4), .012); obj('tongue', pose.go(V), F, pose.vec(N), None, mat('#E0606A', .25, 0, 0, .10, .3, sub=.2))

# ---------------------------------------------------------------- hair, flowers, circlet
CC, CR = A(0, .13, .26), A(.80, .90, .80); HAIR0, HAIR1, HAIR2 = lin('#0F0605'), lin('#210C08'), lin('#74381D')
def scalp(d, off=0.0): d = np.asarray(d, float); d = d / L(d)[..., None]; return CC + d * (CR + np.asarray(off)[..., None] if np.ndim(off) else CR + off)
def lock(T, line, rad, rs, tone=0.0, k=34, flat=.62, twist=0.0):
    'One tapered lock: strand grooves across it, darker in the grooves, warmer towards the end.'
    n = len(line); ph = rs.uniform(0, 6.28, 4); am = rs.uniform(.5, 1, 4); fr = (7, 11, 16, 3)
    def g(th): return sum(a * np.cos(f * th + p) for a, f, p in zip(am, fr, ph)) / am.sum()
    th = np.linspace(0, 2 * pi, k, endpoint=False)[None]; t = np.linspace(0, 1, n)[:, None]; w = g(th + .5 * t)
    c = mix(HAIR0, HAIR1, np.clip(.45 + .75 * w + .25 * t, 0, 1)); c = mix(c, HAIR2, np.clip(.55 * np.clip(w, 0, 1) + .30 * t ** 2 + tone, 0, 1) * .8)
    T.add(line, rad, c, k, prof=lambda a, u: 1 + .19 * g(a + .5 * u), flat=flat * rs.uniform(.75, 1.2), twist=twist)
    for j in range(5):                                       # loose fine strands that follow the lock
        m = slice(rs.randint(0, 3), n - rs.randint(0, 4)); q = coil(line[m], np.asarray(rad)[m] * rs.uniform(.80, 1.12) + rs.uniform(0, .012), rs.uniform(.3, 1.1), rs.uniform(0, 6.28), rs.choice((-1, 1))); u = np.linspace(0, 1, len(q)); T.add(q, .0075 * rs.uniform(.6, 1.3) * (1 - .8 * u ** 2), mix(HAIR1, HAIR2, rs.uniform(.2, 1.1)), 4)
def coil(center, amp, turns, ph, hand):
    'Winds a line round its own middle line.'
    n = len(center); T = np.gradient(center, axis=0); T /= L(T)[:, None]; N = np.zeros_like(T); a = A(1, 0, 0) if abs(T[0, 0]) < .8 else A(0, 1, 0); N[0] = np.cross(T[0], a); N[0] /= np.linalg.norm(N[0])
    for i in range(1, n): q = N[i - 1] - T[i] * (N[i - 1] @ T[i]); N[i] = q / np.linalg.norm(q)
    B = np.cross(T, N); f = ph + hand * 2 * pi * turns * np.linspace(0, 1, n); return center + (N * np.cos(f)[:, None] + B * np.sin(f)[:, None]) * np.asarray(amp)[:, None]
def taper(n, r, tip=.12, root=.55): t = np.linspace(0, 1, n); return r * np.minimum(root + (1 - root) * step(0, .18, t), tip + (1 - tip) * (1 - t ** 2.6) ** .8)
PART = .30
def hair(E, pose):
    rs = np.random.RandomState(11); T = Tubes(); fall = lambda V: pose.go(V, step(-1.75, -.9, V[:, 2]))
    # Scalp cap and the dark inside of the mass, so nothing shows through.
    dk = mat('#120706', .8)
    def cap(P): d = ell(P, CC, CR + .035); d = np.maximum(d, -(P[:, 1] * .62 + P[:, 2] * .62 - .02 + .55 * np.abs(P[:, 0]) ** 2.4 * 0 + .0) * 0 - 9); cut = .74 - .66 * step(.30, .74, np.abs(P[:, 0])) ** 1.3; return smax(d, np.where(P[:, 1] < .08, (cut - P[:, 2]) , (cut - P[:, 2]) - (P[:, 1] - .08) * 6), .05)
    V, F, N = mesh_sdf(cap, (-1.1, -1.1, -.9), (1.1, 1.4, 1.3), .03); obj('cap', pose.go(V), F, pose.vec(N), None, mat('#1E0D0A', .55))
    def core(P): d = ell(P, (0, .50, .0), (1.05, .62, 1.05)); d = smin(d, ell(P, (0, .60, -.60), (.95, .42, .62)), .3); return d + .05 * np.sin(P[:, 0] * 9) * np.sin(P[:, 2] * 8 + 1)
    V, F, N = mesh_sdf(core, (-1.5, -.4, -1.8), (1.5, 1.4, 1.5), .05); obj('core', fall(V), F, None, None, dk)
    # Sweeps from the parting over the forehead and back to the sides.
    for side, num in ((-1, 24), (1, 18)):
        for i in range(num):
            q = i / (num - 1); y0 = -.80 + 1.05 * q; st = A(PART * .62 + side * .02, y0, math.sqrt(max(.05, 1 - y0 * y0 * .90))); en = A(side * 1.0, -.38 + .95 * q, -.05 + .35 * q - .25 * (1 - q)); md = (st / np.linalg.norm(st) * .52 + en / np.linalg.norm(en) * .56) + A(0, -.24 * (1 - q) ** 1.5, -.13 * (1 - q) ** 1.5)
            t = np.linspace(0, 1, 44); a, b, c = [v / np.linalg.norm(v) for v in (st, md, en)]; D = ((1 - t) ** 2)[:, None] * a + (2 * t * (1 - t))[:, None] * b * 1.25 + (t * t)[:, None] * c; off = .015 + (.10 + .10 * q) * np.sin(pi * np.clip(t * 1.02, 0, 1)) ** .7 + rs.uniform(-.015, .02) + .05 * t
            line = scalp(D, off); line = line + .022 * np.sin(t * 7 + rs.uniform(0, 6))[:, None] * A(0, .3, 1); lock(T, line, taper(44, rs.uniform(.085, .12), .45, .40), rs, rs.uniform(-.05, .14), flat=.5)
    # Curls. Each one leaves the head, goes out, then falls in a widening spiral.
    G = (1 + 5 ** .5) / 2; made = 0
    for i in range(400):
        z = 1 - 2 * (i + .5) / 400; f = 2 * pi * i / G; d = A(math.cos(f) * math.sqrt(1 - z * z), math.sin(f) * math.sqrt(1 - z * z), z)
        if d[1] < -.10 + .25 * abs(d[0]) * 0 - .15 * step(-.2, .5, z) or z < -.72 or (abs(d[0]) < .35 and d[1] > .55 and i % 3): continue
        if z > .55 and d[1] < .15: continue
        made += 1; side = np.sign(d[0]); S = scalp(d, .02); hz = A(d[0], d[1] * .55, 0); hz /= np.linalg.norm(hz) + 1e-6; out = rs.uniform(.28, .52) * (1 - .25 * max(z, 0)); ln = rs.uniform(.62, 1.05) + .55 * step(.4, -.3, z) * rs.uniform(.6, 1); lift = .30 * max(z + .15, 0) + .05
        M_ = S + d * .20 + A(0, 0, lift * .7); X_ = S + hz * out + A(0, 0, lift * .3 - ln * .30); Y_ = S + hz * (out * .92) + A(0, 0, -ln)
        n = 64; c = bez([S, M_, X_, Y_], n); t = np.linspace(0, 1, n); R0 = .046 + .105 * rs.uniform(0, 1) ** 1.2; amp = (.03 + rs.uniform(.065, .15) * step(.10, .55, t)) * (1 - .45 * t ** 3); lock(T, coil(c, amp, ln * rs.uniform(1.5, 3.0), rs.uniform(0, 6.28), side or 1), taper(n, R0, .22, .7), rs, rs.uniform(-.10, .20), k=34)
    for i in range(22):                                      # hanging behind the neck
        x = -.95 + 1.9 * (i + .5) / 22; n = 56; y = .42 + .16 * (i % 3); ln = rs.uniform(1.05, 1.4); t = np.linspace(0, 1, n); c = bez([A(x * .8, y, -.25), A(x, y + .05, -.7), A(x * 1.04, y, -.25 - ln)], n); lock(T, coil(c, .03 + .08 * step(0, .4, t), ln * 2.1, rs.uniform(0, 6.28), np.sign(x)), taper(n, rs.uniform(.09, .115), .25, .7), rs, -.1)
    # Ringlets that frame the face.
    for side, items in ((-1, ((-.60, .10, .93, 1.45, .078), (-.45, -.05, 1.02, 1.75, .085), (-.25, .1, 1.12, 1.6, .09))), (1, ((-.56, .06, .95, 1.25, .072), (-.40, -.1, 1.04, 1.7, .086), (-.2, .1, 1.14, 1.5, .09)))):
        for y, z, xx, ln, r0 in items:
            S = scalp(A(side * .86, y * .75, .15 + z), .06); n = 84; t = np.linspace(0, 1, n); c = bez([S, A(side * xx, y - .02, S[2] - ln * .30), A(side * (xx + .05), y + .06, S[2] - ln * .66), A(side * (xx - .03), y - .02, S[2] - ln)], n); lock(T, coil(c, .025 + .085 * step(.06, .4, t) * (1 - .4 * t ** 3), ln * 2.25, rs.uniform(0, 6.28), side), taper(n, r0 * 1.12, .20, .6), rs, .08, k=34)
    # Loose wisps.
    for i in range(46):
        f = rs.uniform(-.25, pi + .25); z = rs.uniform(-.3, .9); d = A(math.cos(f) * math.sqrt(1 - z * z), math.sin(f) * math.sqrt(1 - z * z), z); S = scalp(d, .30 if z < .7 else .1); n = 40; ln = rs.uniform(.25, .55); c = bez([S, S + d * .22 + A(0, 0, .08), S + d * .30 + A(0, 0, -ln)], n); T.add(coil(c, .035 + .05 * np.linspace(0, 1, n), 1.6, rs.uniform(0, 6), rs.choice((-1, 1))), .013 * (1 - np.linspace(0, 1, n) ** 2) + .002, mix(HAIR1, HAIR2, rs.rand()), 6)
    print('curls', made); T.make('hair', hair_mat(), fall)
def flower(at, nrm, size, seed=0, warm=0.0, mt=[None]):
    'A marigold, petal by petal: ruffled layers from a flat skirt to a tight middle.'
    rs = np.random.RandomState(seed); Vs, Fs, Cs, n0 = [], [], [], 0; nu, nv = 9, 7; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); ii = np.arange(nu * nv).reshape(nv, nu); f = np.stack([ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]], -1).reshape(-1, 4)
    ca, cb, cc = lin('#C93A04'), lin('#FF7A08') if not warm else lin('#FFAE1C'), lin('#FFAE24') if not warm else lin('#FFE06A')
    for li, (cnt, el, ln, base) in enumerate(((15, 4, 1.0, .12), (15, 17, .95, .12), (14, 31, .86, .12), (13, 45, .76, .11), (11, 58, .66, .09), (8, 70, .56, .06), (5, 82, .48, .03))):
        for j in range(cnt):
            a = 2 * pi * (j + .5 * (li % 2) + rs.uniform(-.16, .16)) / cnt; e = math.radians(el + rs.uniform(-7, 7)); l0 = ln * rs.uniform(.92, 1.08); W = .30 * l0 ** .5 * rs.uniform(.9, 1.12); w = W * (.25 + .75 * v ** .75) * np.sqrt(np.clip(1 - np.clip((v - .80) / .22, 0, 1) ** 2 * .55, 0, 1)); ph = rs.uniform(0, 6.28)
            x = u * w; al = v * l0 - .06 * v * np.cos(u * 2 * pi * 1.5 + ph) - .07 * u * u * v; h = -.10 * u * u * v + .045 * np.sin(u * 8 + ph) * v ** 2 + .16 * v * v * (1 if li < 3 else -.3) - .02
            rr = base + al * math.cos(e) - h * math.sin(e); zz = .10 * li * .55 + al * math.sin(e) + h * math.cos(e); P = np.stack([rr * math.cos(a) - x * math.sin(a), rr * math.sin(a) + x * math.cos(a), zz], -1); Vs.append(P.reshape(-1, 3)); Fs.append(f + n0); n0 += nu * nv
            c = mix(ca, cb, step(.05, .62, v)); c = mix(c, cc, step(.55, 1.0, v) * .9); c = c * (1 - .16 * np.abs(np.sin(u * 7)) * (1 - v * .5))[..., None] * rs.uniform(.92, 1.06); Cs.append(c.reshape(-1, 3))
    V = np.concatenate(Vs) * size; n = np.asarray(nrm, float); n /= np.linalg.norm(n); a = np.cross(n, A(.3, .2, 1)); a /= np.linalg.norm(a); b = np.cross(n, a); V = V[:, :1] * a + V[:, 1:2] * b + V[:, 2:] * n + np.asarray(at)
    return obj('marigold', V, np.concatenate(Fs), None, np.concatenate(Cs), FLOWER())
def petal_mat():
    m, t, n, l, p = nodes('petal'); l.new(attr(n, 'Col').outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5; p.inputs['Sheen Weight'].default_value = .2; l.new(attr(n, 'Col').outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .10
    tr = n.new('ShaderNodeBsdfTranslucent'); l.new(attr(n, 'Col').outputs['Color'], tr.inputs[0]); mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .35; l.new(p.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n['Material Output'].inputs[0]); return m
def FLOWER(c={}):
    try: c['m'].name
    except (KeyError, ReferenceError): c['m'] = petal_mat()
    return c['m']
def leaves(items, col=('#1C5A34', '#5DA84C')):
    Vs, Fs, Cs, n0 = [], [], [], 0; nu, nv = 9, 13; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); ii = np.arange(nu * nv).reshape(nv, nu); f = np.stack([ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]], -1).reshape(-1, 4)
    for at, d, nrm, s_ in items:
        d = np.asarray(d, float); d /= np.linalg.norm(d); n = np.asarray(nrm, float); n = n - d * (n @ d); n /= np.linalg.norm(n); b = np.cross(d, n); w = .26 * np.sin(pi * v ** .8) ** .9 * (1 + .10 * np.abs(np.sin(v * 22))); x = u * w; h = .22 * np.abs(u) * w * 1.6 - .28 * v * v + .02 * np.sin(v * 22) * np.abs(u)
        Vs.append((np.asarray(at) + s_ * (x[..., None] * b + v[..., None] * d + h[..., None] * n)).reshape(-1, 3)); Fs.append(f + n0); n0 += nu * nv; Cs.append(mix(lin(col[0]), lin(col[1]), np.clip(.25 + .5 * np.abs(u) + .35 * gauss(u, .10), 0, 1)).reshape(-1, 3))
    return obj('leaves', np.concatenate(Vs), np.concatenate(Fs), None, np.concatenate(Cs), col_mat('leaf', .4, 0, .2, 0, .15))
def gold(c=[0]): return mat('#FFB440', .22, 1, glow=.05, key='mgold')
def circlet(E, pose):
    G = Tubes(); gc = A(1, 1, 1)
    def at(th, up=0.0, out=0.0):
        th = np.asarray(th, float); z = .735 + .10 * (1 - np.cos(th)) + up; q = np.sqrt(np.clip(1 - ((z - .26) / 1.02) ** 2, .02, 1)); return np.stack([np.sin(th) * (.99 + out) * q, .13 - np.cos(th) * (1.09 + out) * q, z], -1)
    th = np.linspace(-1.9, 1.9, 90); G.add(at(th), .044, gc, 14, up=A(0, 0, 1), flat=1.1); G.add(at(th, .056, .02), .017, gc, 8); G.add(at(th, -.056, .02), .017, gc, 8)
    for i in np.linspace(-1.5, 1.5, 25):
        if abs(i) > .30: G.add(at(np.linspace(i - .05, i + .05, 7)) + A(0, -.036, 0), .024 * np.sin(np.linspace(.2, 2.94, 7)), gc, 8)
    # A small rising sun over two curling waves.
    for s in (-1, 1):
        for a0, r0, sz in ((.20, .085, 1), (.39, .062, .8)):
            q = np.linspace(-.5 * pi, 1.35 * pi, 30); rr = r0 * (1 - .22 * np.linspace(0, 1, 30) * 1.6); G.add(at(s * (a0 + rr * np.cos(q) * .95), .085 * sz + rr * np.sin(q), .01), .018 * (1 - .55 * np.linspace(0, 1, 30)), gc, 8)
    for i, ln in ((-2, .15), (-1, .21), (0, .27), (1, .21), (2, .15)):
        a = i * .40; q = np.linspace(.10, .10 + ln, 14); G.add(at(q * math.sin(a), .055 + q * math.cos(a), .02), .030 * np.sin(np.linspace(.55, 3.0, 14)) ** .8 + .002, gc, 10, flat=.7)
    G.make('circlet', gold(), pose.go); pe = mat('#FFF4E6', .12, 0, 0, .05, 1, .3)
    for i, ln in ((-2, .15), (-1, .21), (0, .27), (1, .21), (2, .15)): a = i * .40; q = .10 + ln + .022; p = pose.go(at(q * math.sin(a), .055 + q * math.cos(a), .02)[None])[0]; ball(*p, .024 + .008 * (i == 0), pe)
    p = pose.go(at(0, .045, .045)[None])[0]; e = ball(*p, .072, mat('#0FA6A0', .06, 0, .15, .25, 1, key='teal gem'), (.80, .45, 1.12)); q = np.linspace(0, 2 * pi, 40); g = Tubes(); g.add(np.stack([.064 * np.sin(q), np.zeros(40), .084 * np.cos(q)], -1) + p, .013, gc, 8); g.make('setting', gold())
def flowers(E, pose):
    pos = [((.80, -.42, .86), (.62, -.62, .48), .235, 0), ((1.10, -.24, .56), (.85, -.50, .15), .185, 1), ((.60, -.12, 1.13), (.42, -.45, .80), .165, 1), ((-1.16, -.22, -.02), (-.80, -.62, .05), .150, 1), ((-1.22, -.02, .27), (-.85, -.40, .30), .115, 0)]
    for i, (p, n, s, w) in enumerate(pos): flower(pose.go(A(*p)[None])[0], pose.vec(A(*n)), s, i, w)
    L_ = [((.66, -.50, .72), (-.75, -.35, -.25), (.2, -1, .4), .24), ((1.00, -.40, .84), (.8, -.1, .55), (.2, -.8, .4), .22), ((.92, -.40, .56), (.1, -.35, -1), (.5, -1, 0), .22), ((-1.10, -.32, -.13), (.25, -.3, -1), (-.4, -1, 0), .18), ((-1.24, -.14, .06), (-1, -.1, .1), (0, -1, .5), .18)]
    leaves([(pose.go(A(*p)[None])[0], pose.vec(A(*d)), pose.vec(A(*n)), s) for p, d, n, s in L_])

# ---------------------------------------------------------------- arms and hands
#  Hand space: +Y along the fingers, +X to the thumb, -Z the way the palm faces. Curls are degrees at the three joints.
FING = [((.108, .325, 0), (.135, .088, .066), .047, 7), ((.036, .350, .006), (.150, .098, .070), .048, 1), ((-.036, .338, .002), (.140, .090, .066), .046, -5), ((-.103, .300, -.006), (.108, .068, .056), .040, -13)]
def finger(i, curl, spread):
    b, ls, r0, a0 = FING[i]; a = math.radians(a0 * (.35 + spread)); p = [np.array(b)]; c = 0; dirs = []
    for l, q in zip(ls, curl): c += math.radians(q); d = A(math.sin(a) * math.cos(c), math.cos(a) * math.cos(c), -math.sin(c)); p.append(p[-1] + d * l); dirs.append((d, A(-math.sin(a) * -math.sin(c), math.cos(a) * math.sin(c), math.cos(c))))
    return p, r0, dirs
def thumb(th):
    out, opp, bend = [math.radians(q) for q in th]; p = [A(.085, .075, -.025)]; dirs = []
    for l, q in zip((.150, .125, .092), (0, bend, bend * 1.3)):
        o = out - q * .9; d = A(math.sin(o) * math.cos(opp), math.cos(o) * math.cos(opp), -math.sin(opp)); p.append(p[-1] + d * l); n = A(math.cos(o), -math.sin(o), .7); n -= d * (n @ d); dirs.append((d, n / np.linalg.norm(n)))
    return p, .060, dirs
def hand_sdf(P, H):
    d = smin(ell(P, (.0, .185, .0), (.150, .195, .068)), ell(P, (.075, .13, -.035), (.075, .115, .055)), .05); d = smin(d, ell(P, (-.085, .15, -.03), (.055, .13, .045)), .04); d = smin(d, seg(P, (0, -.12, .0), (0, .08, 0), .082, .078), .08); f = np.full(len(P), 9.0)
    for i in range(4):
        p, r0, _ = finger(i, H['c'][i], H['s']); k = np.full(len(P), 9.0); rr = (r0 * 1.02, r0 * .98, r0 * .90, r0 * .74)
        for j in range(3): k = smin(k, seg(P, p[j], p[j + 1], rr[j], rr[j + 1]), .012)
        k = smin(k, seg(P, p[0] - A(0, .11, -.004), p[0], r0 * .7, r0 * .95), .04); f = smin(f, k, .010)
    d = smin(d, f, .045); p, r0, _ = thumb(H['t']); k = np.full(len(P), 9.0)
    for j, (a, b) in enumerate(((1.12, .92), (.88, .86), (.86, .66))): k = smin(k, seg(P, p[j], p[j + 1], r0 * a, r0 * b), .015)
    return smin(d, k, .042)
def frame(y, palm, s):
    y = np.asarray(y, float); y /= np.linalg.norm(y); z = -np.asarray(palm, float); z -= y * (z @ y); z /= np.linalg.norm(z); x = np.cross(y, z) if s > 0 else np.cross(z, y); return np.stack([x, y, z], 1)
def arm(s, a, skin):
    el, wr = A(*a['el']), A(*a['wr']); R = frame(a['y'], a['palm'], s); HS = 1.08; H = a['hand']; sh = A(s * .80, .12, -1.70)
    top = wr + R @ A(0, .3, 0) * HS; fa = (wr - el) / np.linalg.norm(wr - el)
    def f(P):
        Q = (P - wr) @ R / HS; d = local(Q, (0, .25, 0), .75, lambda q: hand_sdf(q, H)) * HS; k = seg(P, el, wr, .128, .080); k = smin(k, ell(P, el + fa * .26 + A(0, 0, -.0), (.135, .135, .135)), .16); k = smin(k, seg(P, sh, el, .165, .130), .06); return smin(d, k, .05)
    P0 = np.stack([sh, el, wr, wr + R @ A(.3, .8, .1), wr + R @ A(-.2, .8, -.2), wr + R @ A(.4, .2, -.3), wr + R @ A(-.2, .2, -.4)]); V, F, N = mesh_sdf(f, P0.min(0) - .24, P0.max(0) + .24, a.get('h', .013)); Q = (V - wr) @ R / HS
    c = np.tile(SKIN, (len(V), 1)); hnd = step(-.02, .12, Q[:, 1]); c = mix(c, mix(SKIN, lin('#C98560'), .75), hnd * step(.2, -.5, (N @ R)[:, 2]) * .8); tips = [finger(i, H['c'][i], H['s'])[0] for i in range(4)] + [thumb(H['t'])[0]]
    for p in tips: c = mix(c, BLUSH, .34 * gauss(L(Q - p[-1]), .075)); c = mix(c, mix(SKIN_D, BLUSH, .4), .34 * gauss(L(Q - p[1] - A(0, 0, .035)), .045) + .24 * gauss(L(Q - p[0] - A(0, 0, .04)), .05))
    obj('arm', V, F, N, c, skin, dict(Gloss=np.full(len(V), .18)))
    # Nails, a bangle.
    nail = mat('#F0604E', .12, 0, 0, .05, 1, key='nail')
    for i in range(5):
        p, r0, dr = finger(i, H['c'][i], H['s']) if i < 4 else thumb(H['t']); d, n = dr[2]; c0 = p[2] * .22 + p[3] * .78 + d * .014 + n * r0 * .50; x = np.cross(d, n); M = np.stack([x, d, n], 1); u, v = np.meshgrid(np.linspace(-1, 1, 11), np.linspace(-1, 1, 13)); w = np.sqrt(np.clip(1 - np.abs(v) ** 3.2, 0, 1)); X = u * w * r0 * .62; Yy = v * r0 * .92; Z = r0 * .40 - .42 * r0 * (u * w) ** 2 - r0 * .16 * v ** 2; q = np.stack([X, Yy, Z], -1).reshape(-1, 3) @ M.T + c0
        ii = np.arange(143).reshape(13, 11); F2 = np.stack([ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]], -1).reshape(-1, 4); o = obj('nail', q @ R.T * HS + wr, F2, None, None, nail); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012; so.offset = 0
    T = Tubes(); q = np.linspace(0, 2 * pi, 60); e1 = np.cross(fa, A(0, 0, 1)); e1 /= np.linalg.norm(e1); e2 = np.cross(fa, e1); c1 = wr - fa * .13
    for o, rr in ((0, .024), (.05, .013), (-.05, .013)): T.add(c1 + fa * o + (np.cos(q)[:, None] * e1 + np.sin(q)[:, None] * e2) * .112, rr, A(1, 1, 1), 10)
    T.make('bangle', gold())
    return dict(R=R, wr=wr, HS=HS, el=el)
def trowel(grip, up, face):
    'Her sceptre: a gilded garden trowel. grip is the middle of the handle.'
    z = np.asarray(up, float); z /= np.linalg.norm(z); y = np.asarray(face, float); y -= z * (y @ z); y /= np.linalg.norm(y); M = np.stack([np.cross(z, -y), -y, z], 1); g = lambda P: np.asarray(P) @ M.T + np.asarray(grip); T = Tubes(); G = Tubes(); w1 = A(1, 1, 1)
    q = np.linspace(-.26, .24, 40); u = (q + .26) / .5; T.add(g(np.stack([q * 0, q * 0, q], -1)), .048 + .016 * np.sin(u * pi) - .010 * np.cos(u * 6 * pi) * (u < .35), w1, 20); T.make('handle', mat('#E4503F', .18, 0, 0, 0, 1, key='lacquer'))
    for z0, r0, r1 in ((-.27, .062, .026), (.245, .058, .024), (.29, .044, .018)): a = np.linspace(0, 2 * pi, 40); G.add(g(np.stack([np.cos(a) * r0 * .75, np.sin(a) * r0 * .75, a * 0 + z0], -1)), r1, w1, 10)
    G.add(g(bez([(0, 0, .22), (0, .02, .36), (0, .075, .45), (0, .015, .56)], 24)), .027, w1, 12); ball(*g(A(0, 0, -.315)), .055, mat('#FFF4E6', .12, 0, 0, .05, 1, .3))
    nu, nv = 21, 34; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); w = .215 * np.minimum(1, (v / .14) ** .55) * np.clip(1 - np.clip((v - .22) / .78, 0, 1) ** 1.9, 0, 1) ** .85; X = u * w; Y = -.09 * (1 - (u ** 2) * (w / .205) ** 2) + .05 - .012 * gauss(u, .12) * step(1, .5, v) - .010 * gauss(np.abs(u) - .80, .10); Z = .50 + v * .62; ii = np.arange(nu * nv).reshape(nv, nu); F = np.stack([ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]], -1).reshape(-1, 4)
    o = obj('blade', g(np.stack([X, Y, Z], -1).reshape(-1, 3)), F, None, None, gold()); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .026; so.offset = 0; sb = o.modifiers.new('b', 'SUBSURF'); sb.levels = sb.render_levels = 1
    for i in range(8): a = i * pi / 4; b = np.linspace(.03, .085, 8); G.add(g(np.stack([b * np.sin(a), b * 0 - .062, .74 + b * np.cos(a)], -1)), .017 * np.sin(np.linspace(.4, 2.9, 8)), w1, 8, flat=.6)
    G.make('ferrule', gold()); e = ball(*g(A(0, -.066, .74)), .034, mat('#0FA6A0', .06, 0, .15, .25, 1, key='teal gem'))
def grip(a): 'Middle of a fist, and the way the handle points.'; return a['wr'] + a['R'] @ A(.0, .285, -.098) * a['HS']
OPEN = dict(c=((8, 12, 8), (6, 10, 8), (10, 14, 10), (14, 18, 12)), s=1.6, t=(52, 12, 8)); FIST = dict(c=((62, 92, 48), (66, 94, 50), (68, 94, 50), (70, 92, 50)), s=.2, t=(18, 58, 34)); HIP = dict(c=((14, 22, 14), (18, 26, 16), (24, 28, 18), (30, 30, 20)), s=.7, t=(56, 8, 10)); POINT = dict(c=((3, 6, 5), (74, 98, 50), (78, 98, 52), (82, 96, 52)), s=.3, t=(14, 58, 40))
def mir(d): return {k: ((-v[0],) + tuple(v[1:]) if k != 'hand' else v) for k, v in d.items()}
HIPARM = dict(el=(1.60, .32, -2.52), wr=(1.00, -.16, -3.02), y=(-.80, -.42, -.30), palm=(-.45, .75, -.25), hand=HIP)
ARMS = dict(
    happy={-1: dict(el=(-1.40, .02, -2.62), wr=(-1.36, -.70, -2.18), y=(.30, -.80, .35), palm=(.9, .30, 0), hand=FIST, tool=(-.16, -.06, 1)), 1: HIPARM},
    talk={-1: mir(HIPARM), 1: dict(el=(1.46, .02, -2.58), wr=(1.52, -.55, -1.92), y=(-.05, -.10, 1), palm=(-.62, -.75, 0), hand=POINT)},
    cheer={-1: dict(el=(-1.62, .0, -1.42), wr=(-1.72, -.34, -.62), y=(.25, -.75, .55), palm=(.9, .30, .05), hand=FIST, tool=(-.18, -.05, 1)), 1: dict(el=(1.62, .0, -1.42), wr=(1.74, -.30, -.60), y=(.16, -.08, 1), palm=(-.18, -1, 0), hand=OPEN)},
    worried={-1: dict(el=(-1.22, -.16, -2.66), wr=(-.40, -.86, -2.44), y=(.75, -.62, .12), palm=(.62, .75, 0), hand=FIST, tool=(.06, -.10, 1)), 1: dict(el=(1.22, -.16, -2.60), wr=(.44, -.88, -2.10), y=(-.75, -.62, .12), palm=(-.62, .75, 0), hand=FIST)})
ARMS['study'] = ARMS['happy']

# ---------------------------------------------------------------- the dress
TEAL, TEAL_D, CORAL, CORAL_D, CREAM = lin('#0E93A0'), lin('#06535F'), lin('#F4694F'), lin('#B8382F'), lin('#FFF1DC')
def cloth_mat(name, rough=.6, sheen=.5, coat=0.0, weave=.12, tint='#FFFFFF'):
    m, t, n, l, p = nodes(name); l.new(attr(n, 'Col').outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Sheen Roughness'].default_value = .35; p.inputs['Sheen Tint'].default_value = hexc(tint); p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .3
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 90; ns.inputs['Detail'].default_value = 2; n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 4; ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 2.0; l.new(n2.outputs[0], ad.inputs[0]); l.new(ns.outputs[0], ad.inputs[2]); b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = weave; b.inputs['Distance'].default_value = .03; l.new(ad.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal']); return m
def waist(z): return np.interp(z, (-6.6, -3.75, -3.45, -3.12, -2.85, -2.55, -2.2), (.9, .80, .62, .54, .57, .65, .70))
def torso(P):
    Q = P.copy(); Q[:, 0] = np.abs(P[:, 0]); d = ell(P, (0, .10, -2.24), (.77, .45, .58)); d = smin(d, ell(Q, (.29, -.20, -2.33), (.26, .235, .24)), .20); c = np.sqrt(P[:, 0] ** 2 + ((P[:, 1] - .10) * 1.32) ** 2) - waist(P[:, 2]); c = np.maximum(c * .82, P[:, 2] + 2.30); d = smin(d, c, .16); d = np.maximum(d, -3.55 - P[:, 2])
    return smin(d, neck_sdf(P) - .035, .04)
def torso_(P, E): return torso(P)
def zneck(x, y=-1.0): return np.where(np.asarray(y) < .1, -1.985 + .95 * np.maximum(np.abs(x) - .20, 0) ** 1.35, -1.62)
def onbody(x, z, off=0.0, _c={}): x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); return np.stack([x, surf(None, x, z, torso_, (-1.05, -3.6), (1.05, -1.5)) - off, z], -1)
def ribbon(pts, out, width, waves, amp, col, m, name='frill', rows=7, seed=0):
    'A gathered strip: pts along the seam, out(n,3) the way it stands.'
    pts = np.asarray(pts); n = len(pts); T = np.gradient(pts, axis=0); T /= L(T)[:, None]; out = out / L(out)[:, None]; side = np.cross(T, out); t = np.linspace(0, 1, n); v = np.linspace(0, 1, rows); rs = np.random.RandomState(seed); ph = np.interp(t * waves, np.arange(int(waves) + 2), np.cumsum(rs.uniform(.7, 1.3, int(waves) + 2))) * 2 * pi
    V = pts[:, None] + out[:, None] * (width * v)[None, :, None] + side[:, None] * (np.sin(ph)[:, None] * amp * v ** 1.2)[..., None] + T[:, None] * (np.cos(ph)[:, None] * amp * .55 * v)[..., None]; i = np.arange(n * rows).reshape(n, rows); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); c = np.asarray(col) * (.72 + .28 * v)[None, :, None] * (1 + .06 * np.sin(ph))[:, None, None]
    o = obj(name, V.reshape(-1, 3), F, None, np.broadcast_to(c, V.shape).reshape(-1, 3), m); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .010; return o
def dress(full=False):
    velvet = cloth_mat('velvet', .55, .7, 0, .16, '#7FE6EA'); satin = cloth_mat('satin', .33, .3, .25, .08, '#FFC2A8'); lace = cloth_mat('lace', .6, .3, 0, .10); G = Tubes(); w1 = A(1, 1, 1); pearl = mat('#FFF4E6', .12, 0, 0, .05, 1, .3)
    def f(P):
        d = torso(P); d = d - .012 * np.sin(P[:, 0] * 26 + P[:, 2] * 9) * gauss(P[:, 2] + 2.92, .16) * step(.18, .45, np.abs(P[:, 0])); return smax(d, P[:, 2] - zneck(P[:, 0], P[:, 1]), .02)
    V, F, N = mesh_sdf(f, (-1.15, -.75, -3.62), (1.15, .85, -1.45), .016); X, Y, Z = V.T; vee = lambda z: np.interp(z, (-3.35, -2.0), (.06, .30)); c = mix(TEAL, TEAL_D, .45 * step(-2.5, -3.2, Z)); inn = step(.008, -.008, np.abs(X) - vee(Z)) * (Y < 0); lat = np.abs(np.sin((X * 1.5 + Z) * 17)) * np.abs(np.sin((X * 1.5 - Z) * 17)); c = mix(c, mix(CORAL, CORAL_D, .35 * lat), inn)
    obj('bodice', V, F, N, c, velvet)
    zz = np.linspace(-1.995, -3.30, 50)
    for s in (-1, 1): p = onbody(s * vee(zz), zz, .008); G.add(p, .019, w1, 10); G.add(onbody(s * (vee(zz) + .042), zz, .004), .008, w1, 8)
    xs = np.linspace(-.80, .80, 90); e = onbody(xs, zneck(xs) - .012, .010); G.add(e, .020, w1, 10); up = np.stack([xs * .35, np.full(90, -.55), np.full(90, .8)], -1); ribbon(e + A(0, .012, 0), up, .115, 15, .034, CREAM, lace)
    for k in range(6): z = -2.16 - k * .19; ball(*onbody(0, z, .012), .030, pearl, (1, .7, 1)); [ball(*onbody(s * (float(vee(z - .09)) * .55), z - .09, .008), .017, pearl, (1, .7, 1)) for s in (-1, 1) if k < 5]
    # Gold thread: a climbing vine with little marigolds on each side.
    for s in (-1, 1):
        def on(P2, o=.004): P2 = np.asarray(P2, float); return onbody(s * P2[:, 0], P2[:, 1], o)
        stem = bez([(.20, -3.22), (.30, -3.0), (.27, -2.78), (.42, -2.60), (.40, -2.38), (.55, -2.22), (.58, -2.02)], 60); G.add(on(stem), .0095, w1, 8)
        for j, (i, dd, sz) in enumerate(((8, 1, .10), (17, -1, .085), (26, 1, .11), (35, -1, .09), (45, 1, .10), (53, -1, .08))):
            a = np.linspace(0, 1.55 * pi, 22); rr = sz * (1 - .55 * a / a[-1]); t = stem[i + 1] - stem[i]; t /= np.linalg.norm(t); nn = A(t[1], -t[0]) * dd; c0 = stem[i] + nn * sz; G.add(on(c0[None] - nn * (rr * np.cos(a))[:, None] + t * (rr * np.sin(a))[:, None]), .008 * (1 - .4 * a / a[-1]), w1, 7)
            for q in (-.5, .5): b = np.linspace(0, .085, 8)[:, None]; G.add(on(stem[i - 3] + (t * math.cos(q) - nn * math.sin(abs(q)) * 1.2) * b), .017 * np.sin(np.linspace(.15, 2.99, 8)), w1, 8, flat=.6)
        for (x, z, sz) in ((.50, -2.40, .066), (.40, -2.86, .055)):
            for i in range(9): a = i * 2 * pi / 9; b = np.linspace(.3, 1, 7)[:, None] * sz; G.add(on(A(x, z)[None] + b * A(math.cos(a), math.sin(a)), .010), .016 * np.sin(np.linspace(.4, 2.9, 7)), w1, 8, flat=.7)
            ball(*on(A(x, z)[None], .014)[0], .017, mat('#FF8A1E', .3, 0, 0, .1, .5))
    G.make('thread', gold())
    # Sash: a wrapped satin band with soft folds.
    nu, nv = 200, 26; u, v = np.meshgrid(np.linspace(0, 2 * pi, nu, endpoint=False), np.linspace(0, 1, nv)); z = -3.02 - .40 * v - .03 * np.sin(u); fold = .030 * np.sin(v * 15 + 1.3 * np.sin(u + .5) + .5 * np.sin(u * 3)) + .014 * np.sin(v * 31 + 2 * np.cos(u * 2)); rr = waist(z) + .050 + .03 * np.sin(v * pi) + fold; V = np.stack([rr * np.sin(u), .10 - rr * np.cos(u) / 1.32, z], -1).reshape(-1, 3); i = np.arange(nu * nv).reshape(nv, nu); F = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4); obj('sash', V, F[:, ::-1], None, mix(CORAL_D, CORAL, np.clip(.6 + 16 * fold, 0, 1)).reshape(-1, 3), satin)
    # A marigold brooch where the sash is tied, with two tails.
    bx, bz = -.33, -3.16; p = A(bx, .10 - (waist(bz) + .16) * math.sqrt(1 - (bx / (waist(bz) + .1)) ** 2) / 1.32, bz); flower(p + A(-.02, -.02, 0), (-.35, -1, .15), .135, 21); leaves([(p + A(.05, .0, .02), (1, -.3, .5), (0, -1, .3), .15), (p + A(-.08, .02, -.03), (-1, -.1, -.4), (0, -1, .3), .14)])
    for j, (dx, ln) in enumerate(((-.16, 1.25 if full else .5), (.05, 1.0 if full else .45))):
        n = 60; v = np.linspace(0, 1, n); w = np.linspace(-1, 1, 11); cx = bx + dx * v + .035 * np.sin(v * 6 + j); cz = bz - .03 - ln * v; cy = p[1] + .05 - (.52 * (ln / 1.25) if full else .06) * v ** .8 - .03 * np.sin(v * 7 + j * 2); ww = (.055 + .085 * step(0, .35, v))
        V = np.stack([cx[:, None] + w[None] * ww[:, None], cy[:, None] + .028 * np.cos(w * 7 + v[:, None] * 4) + .02 * w[None] ** 2, cz[:, None] + .10 * np.abs(w)[None] * (v[:, None] > .985) * -1], -1); i = np.arange(n * 11).reshape(n, 11); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); o = obj('tail', V.reshape(-1, 3), F, None, np.broadcast_to(mix(CORAL_D, CORAL, .55 + .45 * np.cos(w * 7 + v[:, None] * 4)), V.shape).reshape(-1, 3), satin); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012
    if full: skirt(velvet, satin, lace)
    return velvet, satin, lace
def skirt(velvet, satin, lace):
    'A long bell with deep folds: teal, looped up in front over a coral petticoat, and boots for the garden.'
    G = Tubes(); w1 = A(1, 1, 1); z0 = -3.36
    def fold(u, v, n, p): f = n * u + .9 * np.sin(2 * u + 1 + p) + .6 * np.sin(3 * u + 2 * p) + .5 * np.sin(1.7 * v + u); return np.abs(np.cos(f / 2)) ** .75 * 2 - 1.1
    def radius(v): return .60 + 1.02 * v ** .62 + .28 * v ** 2.2
    def at(u, v, zh, k=1.0, n=13, p=0.0, amp=.13, lift=0.0):
        z = z0 + (zh - z0) * v; w = (z0 - z) / 3.05; r_ = radius(np.clip(w, 0, 1.1)) * k + amp * np.clip(w, 0, 1) ** .7 * fold(u, v, n, p) + lift; return np.stack([r_ * np.sin(u), .10 - r_ * np.cos(u) * .84, z], -1)
    def surface(name, u, v, zh, m, ca, cb, **q):
        nv, nu = v.shape; V = at(u, v, zh, **q); f = fold(u, v, q.get('n', 13), q.get('p', 0.0)); c = mix(cb, ca, np.clip(.45 + .5 * f, 0, 1)); i = np.arange(nu * nv).reshape(nv, nu); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); return obj(name, V.reshape(-1, 3), F, None, c.reshape(-1, 3), m)
    # Petticoat.
    pk = dict(k=.93, n=21, p=.7, amp=.065); hem = lambda u: -6.22 + .20 * np.exp(-(((u + pi) % (2 * pi) - pi) / .55) ** 2); u, v = np.meshgrid(np.linspace(-pi, pi, 420), np.linspace(0, 1, 90)); surface('petticoat', u, v, hem(u), satin, CORAL, CORAL_D, **pk); uu = np.linspace(-1.5, 1.5, 420)
    for vv, rr in ((.985, .022), (.945, .012), (.86, .012)): G.add(at(uu, np.full(420, vv), hem(uu), lift=.012, **pk), rr, w1, 8)
    for i in range(27): q = -1.3 + i * .1; b = np.linspace(-.026, .026, 8); G.add(at(q + b, np.full(8, .903) + .8 * np.abs(b) - .01, hem(q + b), lift=.02, **pk), .012, w1, 6)
    e = at(uu, np.full(420, .995), hem(uu), **pk); ribbon(e, np.stack([np.sin(uu) * .35, -np.cos(uu) * .35, np.full(420, -1.0)], -1), .13, 34, .035, CREAM, lace)
    # Overskirt, open in front and looped up on both sides.
    def edge(v): return .10 + .60 * v ** 1.1
    def zh(q): return -6.05 + .95 * np.exp(-(q / .42) ** 2)                    # q: angle past the opening
    nv, nu = 100, 460; v = np.linspace(0, 1, nv)[:, None]; s_ = np.linspace(0, 1, nu)[None]; g = edge(v); u = g + (2 * pi - 2 * g) * s_; q = np.minimum(u - g, 2 * pi - g - u); surface('overskirt', u, np.broadcast_to(v, u.shape), zh(q), velvet, TEAL, TEAL_D, k=1.03, amp=.125)
    vv = np.linspace(0, 1, 90)
    for sd in (0, 1):
        u1 = edge(vv) if sd == 0 else 2 * pi - edge(vv); G.add(at(u1, vv, zh(0 * vv), k=1.03, amp=.125, lift=.012), .026, w1, 10); d = (1 if sd == 0 else -1); G.add(at(u1 + d * .06, vv, zh(0 * vv + .06), k=1.03, amp=.125, lift=.010), .010, w1, 8)
        hq = np.linspace(0, 1.75, 260); uh = (edge(1.0) + hq) if sd == 0 else (2 * pi - edge(1.0) - hq)
        for vh, rr in ((.995, .026), (.955, .011), (.80, .011)): G.add(at(uh, np.full(260, vh), zh(hq), k=1.03, amp=.125, lift=.012), rr, w1, 9)
        for i in range(15):                                                # stitched marigolds and leaves in the border
            hc = .10 + i * .115; uc = (edge(1.0) + hc) if sd == 0 else (2 * pi - edge(1.0) - hc)
            for j in range(8):
                a = j * pi / 4; b = np.linspace(.25, 1, 6); du = b * math.cos(a) * .034; dv = b * math.sin(a) * .022; G.add(at(uc + du, .878 + dv, zh(np.maximum(hc + du * d, 0)), k=1.03, amp=.125, lift=.016), .013 * np.sin(np.linspace(.4, 2.9, 6)), w1, 7)
        lo = at(np.array([u1[-1]]), np.array([1.0]), zh(np.array([0.0])), k=1.03, amp=.125, lift=.05)[0]; flower(lo + A(0, -.03, .05), (.2 * d, -1, .1), .17, 31 + sd, sd)
    G.make('hems', gold())
    # Garden boots.
    rub = mat('#0B7480', .16, 0, 0, 0, .9, key='boot'); sole = mat('#F7E3BE', .5)
    for sd in (-1, 1):
        R = rot('z', sd * .34); o = A(sd * .30, -.86, 0); f = lambda P: smin(smin(seg(P, (0, .05, -5.6), (0, .02, -6.36), .235, .20), ell(P, (0, -.30, -6.47), (.205, .36, .165)), .16), ell(P, (0, .02, -6.45), (.19, .22, .18)), .06); fz = lambda P: np.maximum(f((P - o) @ R), -6.56 - P[:, 2]); V, F, N = mesh_sdf(fz, o + A(-.8, -1.0, -6.75), o + A(.8, .6, -5.4), .018); obj('boot', V, F, N, None, rub)
        fs = lambda P: smax(L(np.stack([P[:, 0] / .215, (P[:, 1] + .17) / .52], -1)) * .3 - .3, np.abs(P[:, 2] + 6.58) - .045, .02); V, F, N = mesh_sdf(lambda P: fs((P - o) @ R), o + A(-.8, -1.0, -6.8), o + A(.8, .8, -6.4), .018); obj('sole', V, F, N, None, sole); q = np.linspace(0, 2 * pi, 60); B = Tubes(); B.add((np.stack([np.sin(q) * .218, -.30 - np.cos(q) * .375, 0 * q - 6.50], -1)) @ R.T + o, .016, w1, 8); B.make('welt', gold())
def sleeve(s, a, mats):
    velvet, satin, lace = mats; el = A(*a['el']); S0 = A(s * .70, .11, -1.66); u = el - S0; ln = np.linalg.norm(u); u /= ln; e1 = np.cross(u, A(0, 1, 0)) * s; e1 /= np.linalg.norm(e1); e2 = np.cross(u, e1); LN = .74 * ln; nu, nv = 280, 60; np_ = 9
    def at(th, t, puff=0.0):
        r_ = .175 + .255 * np.sin(pi * np.clip(t, 0, 1) ** .82) ** .72; pl = np.cos(th * np_); w = .030 * np.sin(pi * np.clip(t, 0, 1)) ** .5; r_ = r_ + w * step(-.35, .05, pl) + .016 * np.cos(th * 27 + 3 * t) * (1 - np.sin(pi * np.clip(t, 0, 1))) + .010 * np.sin(th * 5 + t * 7) + puff
        return S0 + u * (LN * t)[..., None] + (e1 * np.cos(th)[..., None] + e2 * np.sin(th)[..., None]) * r_[..., None] + A(0, 0, .07) * np.sin(pi * np.clip(t, 0, 1))[..., None]
    th, t = np.meshgrid(np.linspace(0, 2 * pi, nu, endpoint=False), np.linspace(0, 1, nv)); V = at(th, t).reshape(-1, 3); i = np.arange(nu * nv).reshape(nv, nu); F = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4); pane = step(-.32, -.10, np.cos(th * np_)); shade = (1 - .35 * step(.25, 0, t) - .35 * step(.75, 1, t))[..., None]
    if s < 0: F = F[:, ::-1]
    sel = pane.reshape(-1)[F].mean(1) > .5; C = (mix(CORAL, TEAL, pane) * shade).reshape(-1, 3); obj('sleeve', V, F[sel], None, C, velvet); obj('panes', V, F[~sel], None, C, satin); G = Tubes(); tt = np.linspace(.02, .98, 40)
    for k in range(np_):
        for d in (-1, 1): G.add(at(np.full(40, (2 * pi * k + d * 1.79) / np_), tt, .004), .0125, A(1, 1, 1), 8)
    q = np.linspace(0, 2 * pi, 90); cc = S0 + u * LN; ringp = lambda r_, o: cc + u * o + (e1 * np.cos(q)[:, None] + e2 * np.sin(q)[:, None]) * r_; G.add(ringp(.188, .0), .028, A(1, 1, 1), 12); G.add(ringp(.178, .052), .012, A(1, 1, 1), 8); G.make('piping', gold())
    ribbon(ringp(.17, .03), (ringp(1.0, 0) - cc) * .55 + u * .85, .13, 13, .030, CREAM, lace, 'cuff'); pearl = mat('#FFF4E6', .12, 0, 0, .05, 1, .3)
    for k in range(14): ball(*ringp(.214, 0)[int(k * 89 / 14)], .017, pearl)

def lights():
    world('#8FB7C9', .34); t = bpy.context.scene.world.node_tree; lp = t.nodes.new('ShaderNodeLightPath'); mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = hexc('#8FB7C9'); mx.inputs[7].default_value = tuple(q * 1.7 for q in hexc('#FFDDB0')[:3]) + (1,); t.links.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); t.links.new(mx.outputs[2], t.nodes['Background'].inputs[0])      # warm reflections keep the gold golden
    c = A(0, 0, -.9); area(-3.8, -6.2, 4.0, 4.2, 900, '#FFE0B8', c); area(5.5, -4.5, .4, 3.6, 190, '#B4E6EE', c); q = area(.6, -8, -1.2, 5, 260, '#FFD3B0', c); q.visible_glossy = False; area(-3.2, 4.2, 3.2, 1.4, 760, '#FFE2B0', A(0, 0, -.4)); area(3.4, 5.2, 2.6, 1.4, 900, '#A8F0FF', A(0, 0, -.4))
def person(E, name, full=False):
    pose = Pose(E['turn']); h = float(OPT.get('h', .016)); M = head(E, pose, h); eyes(E, pose); lashes(E, pose); brows(E, pose); teeth(E, pose, M); skin = [m for m in bpy.data.materials if m.name.startswith('skin')][0]
    if 'nohair' not in OPT: hair(E, pose); circlet(E, pose); flowers(E, pose)
    mats = dress(full); ar = ARMS[name]
    for s in (-1, 1):
        a = dict(ar[s], h=float(OPT.get('hh', .014))); sleeve(s, a, mats); q = arm(s, a, skin)
        if 'tool' in a: trowel(grip(q), a['tool'], (.25, -1, 0))
def crop(s):
    if 'crop' in OPT: s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = [float(q) for q in OPT['crop'].split(',')]
def full():
    'The whole figure.'
    w = int(OPT.get('w', 350)); s = reset(w, round(w * 11 / 7), int(OPT.get('s', 32)), 5, True); s.view_settings.exposure = float(OPT.get('ev', .30)); lights(); area(-4, -8, -3, 4, 190, '#FFE6C6', (0, 0, -5)); area(4, 4, -3, 2, 400, '#A8F0FF', (0, 0, -5)); area(-4, 4, -3, 2, 300, '#FFE2B0', (0, 0, -5))
    person(MOOD['happy'], 'happy', True); z = -2.72; H = 8.85; c = cam(0, -20, z + 1.7, (0, 0, z), 50); c.data.lens = 36 / H * 20; t = time.time(); render(os.path.join(OUT, f"{OPT.get('tag', 'shot')}_full.png")); print('drawn', round(time.time() - t, 1))
def shot():
    'Waist up, the same framing for every mood.'
    for name in OPT.get('mood', 'happy').split(','):
        w = int(OPT.get('w', 350)); s = reset(w, round(w * 8 / 7), int(OPT.get('s', 32)), 5, True); s.view_settings.exposure = float(OPT.get('ev', .30)); crop(s); t = time.time(); lights(); person(MOOD[name], name); a = math.radians(float(OPT.get('az', 0))); z = -.95; c = cam(math.sin(a) * 14, -math.cos(a) * 14, z + .9, (0, 0, z), 50); c.data.lens = 36 / 4.55 * 14 * 7 / 8; print('built', name, round(time.time() - t, 1)); t = time.time(); render(os.path.join(OUT, f"{OPT.get('tag', 'shot')}_{name}.png")); print('drawn', round(time.time() - t, 1))
def study():
    E = dict(MOOD[OPT.get('mood', 'study')]); w = int(OPT.get('w', 420)); views = OPT.get('views', 'front,three').split(',')
    s = reset(w, int(w * 1.15), int(OPT.get('s', 32)), 5, False); lights(); pose = Pose(E['turn']); t = time.time(); M = head(E, pose, float(OPT.get('h', .018))); eyes(E, pose); lashes(E, pose); brows(E, pose); teeth(E, pose, M)
    if 'bald' not in OPT: hair(E, pose); circlet(E, pose); flowers(E, pose)
    print('built', round(time.time() - t, 1)); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .4
    for v in views:
        s.view_settings.exposure = .3; a = dict(front=0, three=.62, side=1.5, left=-.62)[v]; d = 9; z = float(OPT.get('z', -.18)); cam(math.sin(a) * d, -math.cos(a) * d, z + .5, (0, 0, z), float(OPT.get('lens', 92))); t = time.time(); render(os.path.join(OUT, f"{OPT.get('tag', 'study')}_{v}.png")); print(v, round(time.time() - t, 1))
if __name__ == '__main__':
    for w in WHAT: globals()[w]()
