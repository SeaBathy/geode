# Modelling and material helpers for Queen Match's palace rooms (art/queen_rooms.py). Everything is made here in code.
# S.ru says whether the room is being built ruined; most materials age themselves then: grime, cracks, moss, faded cloth, green bronze.
import bpy, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from kit import hexc
P = math.pi; T = 2 * P
class S: posts = []; ru = False; part = 0; R = random.Random(1); wet = 0.6; tex = ''; mats = {}; flat = []; grime = 1.0; sun = Vector((-.5, -.5, .7)); cold = 0
def hx(a, b, t): x, y = hexc(a), hexc(b); return tuple(p + (q - p) * t for p, q in zip(x, y))
def part(k):
    'Everything made since the last call belongs to the last part named; what follows belongs to part k (-1 = air: light shafts, spray).'
    for o in bpy.context.scene.objects:
        if 'part' not in o: o['part'] = S.part
    S.part = k
# ---------------------------------------------------------------- materials
class NT:
    def __init__(s, name): m = bpy.data.materials.new(name); m.use_nodes = True; s.m = m; s.t = m.node_tree; s.n = s.t.nodes; s.L = s.t.links; s.p = s.n['Principled BSDF']; s.out = [x for x in s.n if x.type == 'OUTPUT_MATERIAL'][0]; s._g = None
    def put(s, k, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.L.new(v, k)
        elif isinstance(v, str): k.default_value = hexc(v)
        elif isinstance(v, (int, float)) and hasattr(k.default_value, '__len__'): k.default_value = (v,) * len(k.default_value)
        else: k.default_value = v
    def node(s, t, *ins, **pr):
        n = s.n.new(t)
        for k, v in pr.items(): setattr(n, k, v)
        for i, v in enumerate(ins): s.put(n.inputs[i], v)
        return n
    def math(s, op, a, b=None, c=None, clamp=False): return s.node('ShaderNodeMath', a, b, c, operation=op, use_clamp=clamp).outputs[0]
    def mix(s, f, a, b, mode='MIX'): n = s.n.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def ss(s, x, lo, hi, a=0.0, b=1.0): return s.node('ShaderNodeMapRange', x, lo, hi, a, b, interpolation_type='SMOOTHSTEP').outputs[0]
    def noise(s, vec, scale, detail=4, rough=0.55, dist=0): n = s.n.new('ShaderNodeTexNoise'); s.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; return n.outputs[0]
    def geo(s): s._g = s._g or s.n.new('ShaderNodeNewGeometry'); return s._g
    def pos(s): return s.geo().outputs['Position']
    def xyz(s, v): return s.node('ShaderNodeSeparateXYZ', v).outputs
    def vec(s, x, y, z=0.0): return s.node('ShaderNodeCombineXYZ', x, y, z).outputs[0]
    def vmath(s, op, a, b=None): return s.node('ShaderNodeVectorMath', a, b, operation=op).outputs[0]
    def warp(s, v, scale, amt): n = s.n.new('ShaderNodeTexNoise'); s.put(n.inputs['Vector'], v); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3; d = s.vmath('SUBTRACT', n.outputs[1], (.5, .5, .5)); sc = s.n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; s.put(sc.inputs[0], d); sc.inputs['Scale'].default_value = amt; return s.vmath('ADD', v, sc.outputs[0])
    def hsv(s, c, h=.5, sat=1.0, v=1.0): n = s.n.new('ShaderNodeHueSaturation'); s.put(n.inputs['Color'], c); s.put(n.inputs['Hue'], h); s.put(n.inputs['Saturation'], sat); s.put(n.inputs['Value'], v); return n.outputs[0]
    def bump(s, h, strength, dist, nrm=None): n = s.n.new('ShaderNodeBump'); s.put(n.inputs['Height'], h); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist; s.put(n.inputs['Normal'], nrm); return n.outputs[0]
def uvof(k, plane, cyl=None):
    'Metres along the surface: xz, yz, xy, or wrapped round an upright cylinder (cx, cy, r).'
    x, y, z = k.xyz(k.pos())
    if cyl: a = k.math('ARCTAN2', k.math('SUBTRACT', y, float(cyl[1])), k.math('SUBTRACT', x, float(cyl[0]))); return k.math('MULTIPLY', a, float(cyl[2])), z
    return {'xz': (x, z), 'yz': (y, z), 'xy': (x, y)}[plane]
def M(a, b=None, rough=.5, metal=0., coat=0., sheen=0., sub=0., trans=0., glow=0., sc=1.2, var=0., hue=0., bump=.12, bs=9., kind='', age='stone', ao=.55, img=None, blk=None, plane='xz', cyl=None, clear=0., lift=0.):
    '''A surface with variation. a, b: colours mixed by noise. kind: wood, marble, weave, blocks. img: (file, plane, w, h, ox, oy) picture laid on in metres.
    blk: (block length, height, mortar colour). age: how it ruins (stone, tile, wood, metal, cloth, leaf, none).'''
    key = repr((a, b, rough, metal, coat, sheen, sub, trans, glow, sc, var, hue, bump, bs, kind, age, ao, img, blk, plane, cyl, clear, lift))
    if key in S.mats: return S.mats[key]
    k = NT('m'); p = k.p; pos = k.pos(); I = p.inputs; h = None; hs = []; b = b or a; R = rough; Me = metal
    n1 = k.noise(pos, sc, 5, .6)
    if kind == 'wood':
        u, v = uvof(k, plane, cyl); g = k.noise(k.vec(k.math('MULTIPLY', u, 1.2 if plane != 'v' else 9.), k.math('MULTIPLY', v, 14.), 0.), sc * 1.2, 6, .6, 1.2); c = k.mix(k.ss(g, .3, .7), a, b); h = g
    elif kind == 'woodv':
        x, y, z = k.xyz(pos); g = k.noise(k.vec(k.math('MULTIPLY', x, 14.), k.math('MULTIPLY', y, 14.), k.math('MULTIPLY', z, 1.1)), sc, 6, .6, 1.); c = k.mix(k.ss(g, .3, .7), a, b); h = g
    elif kind == 'marble': g = k.noise(k.warp(pos, sc, 1.3 / sc), sc * 1.3, 7, .62); c = k.mix(k.math('SUBTRACT', 1., k.ss(k.math('ABSOLUTE', k.math('SUBTRACT', g, .5)), 0., .055)), a, b); c = k.mix(k.math('MULTIPLY', k.ss(n1, .35, .7), .25), c, b)
    elif kind == 'weave': c = k.mix(k.ss(n1, .3, .7), a, b); h = k.noise(pos, 160, 1)
    else: c = k.mix(k.ss(n1, .28, .72), a, b)
    if img:
        f, pl, w, hh, ox, oy = img; u, v = uvof(k, pl, cyl); t = k.n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{S.tex}/{f}.png', check_existing=True); t.interpolation = 'Cubic'
        k.put(t.inputs[0], k.vec(k.math('DIVIDE', k.math('SUBTRACT', u, float(ox)), float(w)), k.math('DIVIDE', k.math('SUBTRACT', v, float(oy)), float(hh)))); c = k.mix(k.math('MULTIPLY', k.ss(n1, .35, .75), .16), t.outputs[0], b if b != a else '#ffffff', 'MULTIPLY'); hs.append((t.outputs[1], .5, .03))
    if blk:
        L, H, mc = blk; u, v = uvof(k, plane, cyl); br = k.n.new('ShaderNodeTexBrick'); w = k.warp(k.vec(u, v, 0.), 1.7, .05); k.put(br.inputs['Vector'], w); br.inputs['Scale'].default_value = 1.; br.inputs['Brick Width'].default_value = L; br.inputs['Row Height'].default_value = H; br.inputs['Mortar Size'].default_value = .022 if H > .3 else .012; br.inputs['Mortar Smooth'].default_value = .5
        br.inputs['Color1'].default_value = (.74, .70, .68, 1); br.inputs['Color2'].default_value = (1.14, 1.10, 1.04, 1); br.inputs['Mortar'].default_value = (1, 1, 1, 1); c = k.mix(1., c, br.outputs[0], 'MULTIPLY'); c = k.mix(k.math('MULTIPLY', br.outputs[1], .75), c, mc); hs.append((k.math('SUBTRACT', 1., br.outputs[1]), .7, .04))
    if var or hue: ri = k.geo().outputs['Random Per Island']; c = k.hsv(c, k.math('ADD', .5 - hue / 2, k.math('MULTIPLY', ri, hue)) if hue else .5, 1., k.math('ADD', 1. - var * .6, k.math('MULTIPLY', k.math('FRACT', k.math('MULTIPLY', ri, 17.31)), var)))
    if S.ru and age != 'none':
        g = S.grime; x, y, z = k.xyz(pos); n2 = k.noise(pos, 2.3, 9, .68); n0 = k.noise(pos, .55, 3); up = k.xyz(k.geo().outputs['Normal'])[2]
        dirt = k.ss(k.math('ADD', k.math('MULTIPLY', n2, .65), k.math('MULTIPLY', n0, .35)), .44, .66); low = k.ss(k.math('ADD', z, k.math('MULTIPLY', n2, -1.1)), S.wet, S.wet - 1.2)
        if age in ('stone', 'tile'):
            c = k.hsv(c, .5, .72, .86); c = k.mix(k.math('MULTIPLY', dirt, (.50 if age == 'stone' else .34) * g), c, '#4C5748', 'MIX'); c = k.mix(k.math('MULTIPLY', low, .62 * g), c, '#3C5A45')
            vo = k.n.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .75; k.put(vo.inputs['Vector'], k.warp(k.warp(pos, 1.1, .9), 6., .1)); cr = k.math('MULTIPLY', k.math('SUBTRACT', 1., k.ss(vo.outputs[0], .003, .02)), k.ss(n0, .47, .56)); c = k.mix(k.math('MULTIPLY', cr, .85), c, '#1E1C1A'); hs.append((k.math('SUBTRACT', 1., cr), .8, .05))
            mo = k.math('MULTIPLY', k.ss(up, .45, .9), k.ss(n2, *((.5, .6) if age == 'stone' else (.55, .66)))); c = k.mix(k.math('MULTIPLY', mo, .8 * g), c, k.mix(k.noise(pos, 14, 2), '#3F6A2C', '#83A03E')); R = k.math('MAXIMUM', k.mix(mo, rough, .95), k.math('MULTIPLY', dirt, .75)); hs.append((k.math('MULTIPLY', mo, k.noise(pos, 30, 2)), .6, .05)); I['Coat Weight'].default_value = coat * .4
        elif age == 'wood': c = k.mix(.45, k.hsv(c, .5, .5, .75), '#77786C'); c = k.mix(k.math('MULTIPLY', dirt, .6), c, '#33352B'); c = k.mix(k.math('MULTIPLY', low, .5), c, '#3C5A45'); R = .85; coat *= .1
        elif age == 'metal': c = k.mix(k.ss(n2, .42, .6), k.hsv(c, .5, .75, .6), '#5E9C86'); Me = k.math('MULTIPLY', k.ss(n2, .6, .45), metal * .8); R = k.ss(n2, .4, .6, .4, .85)
        elif age == 'cloth': c = k.mix(k.math('MULTIPLY', dirt, .55), k.hsv(c, .5, .6, .8), '#5B5A48'); c = k.mix(k.math('MULTIPLY', low, .5), c, '#3E523F')
        elif age == 'leaf': c = k.hsv(c, .49, .8, .8)
    if ao and not (S.ru and img and img[1] == 'xy'):                               # not under puddles
        q = k.n.new('ShaderNodeAmbientOcclusion'); q.samples = 1; q.inputs['Distance'].default_value = .35; f = k.math('SUBTRACT', 1., q.outputs[1]); c = k.mix(k.math('MULTIPLY', f, ao), c, k.mix(1., c, '#6A4C58', 'MULTIPLY'))
    k.put(I['Base Color'], c); k.put(I['Roughness'], R); k.put(I['Metallic'], Me)
    for nme, v in (('Coat Weight', coat * (.4 if S.ru else 1)), ('Sheen Weight', sheen), ('Subsurface Weight', sub), ('Transmission Weight', trans)): I[nme].default_value = v
    if sheen: I['Sheen Roughness'].default_value = .35; I['Sheen Tint'].default_value = hexc(b)
    I['Coat Roughness'].default_value = .06
    if sub: I['Subsurface Radius'].default_value = (.12, .06, .04); I['Subsurface Scale'].default_value = .6
    if glow: k.put(I['Emission Color'], c); I['Emission Strength'].default_value = glow
    nr = None
    if bump: nr = k.bump(h or k.noise(pos, bs, 6, .6), bump, .04)
    for hh, st, d in hs: nr = k.bump(hh, st, d, nr)
    if nr: k.put(I['Normal'], nr)
    if clear:
        t = k.n.new('ShaderNodeBsdfTranslucent'); k.put(t.inputs[0], k.hsv(c, .49, 1.15, 1.5)); q = k.n.new('ShaderNodeMixShader'); q.inputs[0].default_value = clear; k.L.new(p.outputs[0], q.inputs[1]); k.L.new(t.outputs[0], q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0])
    if S.ru and age == 'cloth':
        x, y, z = k.xyz(pos); al = k.ss(k.math('ADD', k.noise(pos, 1.7, 5, .7), k.math('MULTIPLY', z, 0.)), .40 - .02, .40); t = k.n.new('ShaderNodeBsdfTransparent'); q = k.n.new('ShaderNodeMixShader'); k.put(q.inputs[0], al); k.L.new(t.outputs[0], q.inputs[1]); k.L.new(k.out.inputs[0].links[0].from_socket, q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0])
    S.mats[key] = k.m; return k.m
def gold(rough=.22): return M('#F2B135', '#FFCE5E', rough, 1., 0, sc=2, bump=.03, age='metal', ao=.75)
def leafm(a='#2E8B3D', b='#7CC04A', clear=.35): return M(a, b, .42, sc=2.2, var=.55, hue=.05, bump=0, age='leaf', ao=.7, clear=clear, coat=.15)
def petal(a, b=None, clear=.3): return M(a, b or a, .5, sc=3, var=.3, hue=.03, bump=0, age='leaf', ao=.5, clear=clear)
def velvet(a, b): return M(a, b, .75, sheen=.8, sc=3, bump=.05, bs=40, age='cloth', ao=.7)
def glowm(c, e=4.):
    key = f'glow{c}{e}'
    if key not in S.mats: k = NT('g'); m = k.n.new('ShaderNodeEmission'); m.inputs[0].default_value = hexc(c); m.inputs[1].default_value = e; k.L.new(m.outputs[0], k.out.inputs[0]); S.mats[key] = k.m
    return S.mats[key]
def glassm(c='#E8FBFF', rough=.02):
    key = f'glass{c}{rough}'
    if key not in S.mats:
        k = NT('gl'); fc = k.math('ADD', k.math('MULTIPLY', k.math('POWER', k.n.new('ShaderNodeLayerWeight').outputs[1], 3.), .8), .08); t = k.n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = hexc(c); g = k.n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = rough; q = k.n.new('ShaderNodeMixShader'); k.put(q.inputs[0], fc); k.L.new(t.outputs[0], q.inputs[1]); k.L.new(g.outputs[0], q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0]); S.mats[key] = k.m
    return S.mats[key]
def waterm():
    'Falling water: mostly clear, with bright streaks.'
    if 'water' not in S.mats:
        k = NT('water'); x, y, z = k.xyz(k.pos()); n = k.noise(k.vec(k.math('MULTIPLY', x, 26.), k.math('MULTIPLY', y, 26.), k.math('MULTIPLY', z, 3.)), 1., 3); t = k.n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = hexc('#D8FBFF'); p = k.p.inputs; k.put(p['Base Color'], '#F2FFFF'); p['Roughness'].default_value = .05; p['Emission Color'].default_value = hexc('#D8FAFF'); p['Emission Strength'].default_value = .35; q = k.n.new('ShaderNodeMixShader'); k.put(q.inputs[0], k.ss(n, .30, .70, .28, .92)); k.L.new(t.outputs[0], q.inputs[1]); k.L.new(k.p.outputs[0], q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0]); S.mats['water'] = k.m
    return S.mats['water']
def fadem(c, e, a, axis_from, axis_to, edge=True):
    'Light you can see: glow that fades along a line, and towards the sides of its card (uses the UVs made by card()).'
    k = NT('fade'); uv = k.n.new('ShaderNodeUVMap').outputs[0]; u, v, _ = k.xyz(uv); f = k.math('MULTIPLY', k.ss(v, 0., .25), k.ss(v, 1., .15)); f = k.math('MULTIPLY', f, k.math('MULTIPLY', k.ss(u, 0., .4), k.ss(u, 1., .6))); f = k.math('MULTIPLY', f, k.ss(k.noise(k.vec(k.math('MULTIPLY', u, 5.), 0., 0.), 1.5, 2), .25, .65)); f = k.math('MULTIPLY', f, a)
    m = k.n.new('ShaderNodeEmission'); m.inputs[0].default_value = hexc(c); m.inputs[1].default_value = e; t = k.n.new('ShaderNodeBsdfTransparent'); q = k.n.new('ShaderNodeMixShader'); lp = k.n.new('ShaderNodeLightPath'); k.put(q.inputs[0], k.math('MULTIPLY', f, lp.outputs[0])); k.L.new(t.outputs[0], q.inputs[1]); k.L.new(m.outputs[0], q.inputs[2]); k.L.new(q.outputs[0], k.out.inputs[0]); return k.m
# ---------------------------------------------------------------- meshes
def link(me, m, deg=38, loc=None, rot=None):
    o = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    if deg is not None:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if deg < 180: me.set_sharp_from_angle(angle=math.radians(deg))
    if loc: o.location = loc
    if rot: o.rotation_euler = rot
    return o
def mesh(V, F, m, deg=38, loc=None, rot=None): me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V], [], F); me.update(); return link(me, m, deg, loc, rot)
def raw(V, loops, start, m, deg=180):
    me = bpy.data.meshes.new('r'); me.vertices.add(len(V)); me.vertices.foreach_set('co', np.asarray(V, 'f').ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', np.asarray(loops, 'i')); me.polygons.add(len(start)); me.polygons.foreach_set('loop_start', np.asarray(start, 'i')); me.update(calc_edges=True); me.validate(); return link(me, m, deg)
def arr(V, F): L = [i for f in F for i in f]; n = [len(f) for f in F]; return np.array(V, 'f'), np.array(L), np.cumsum([0] + n[:-1])
def oarr(o):
    'Arrays of a finished object (modifiers applied); the object is removed.'
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); V = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', V); L = np.zeros(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', L); s = np.zeros(len(me.polygons), 'i'); me.polygons.foreach_get('loop_start', s); V = V.reshape(-1, 3); mw = np.array(o.matrix_basis); V = V @ mw[:3, :3].T + mw[:3, 3]; e.to_mesh_clear(); bpy.data.objects.remove(o); return V, L, s
def many(base, Ms, m, deg=180):
    'One mesh out of many copies of a shape (arrays), each with its own 4x4 matrix.'
    if not len(Ms): return None
    V, L, s = base; A = np.array([np.array(q) for q in Ms], 'f'); W = np.einsum('nij,vj->nvi', A[:, :3, :3], V) + A[:, None, :3, 3]; n = len(A); nv, nl = len(V), len(L)
    return raw(W.reshape(-1, 3), (L[None] + np.arange(n)[:, None] * nv).ravel(), (s[None] + np.arange(n)[:, None] * nl).ravel(), m, deg)
def X(loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0): return Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(sc if hasattr(sc, '__len__') else (sc,) * 3))
def frame(loc, up, fwd, sc=1.0):
    'Matrix whose z is up and whose y is as near fwd as it can be.'
    z = Vector(up).normalized(); y = Vector(fwd) - z * z.dot(Vector(fwd)); y = y.normalized() if y.length > 1e-4 else z.orthogonal().normalized(); x = y.cross(z); m = Matrix((x, y, z)).transposed().to_4x4(); m = m @ Matrix.Diagonal((*((sc,) * 3 if not hasattr(sc, '__len__') else sc), 1)); m.translation = Vector(loc); return m
def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    'Moves finished objects together.'
    m = X(loc, rot, sc)
    for o in objs: o.matrix_basis = m @ o.matrix_basis
    return objs
class made:
    'with made() as g: ... ; g.o = the objects made inside.'
    def __enter__(s): s.b = set(bpy.data.objects); s.o = []; return s
    def __exit__(s, *a): s.o = [o for o in bpy.data.objects if o not in s.b]
def dup(objs, loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    m = X(loc, rot, sc); r = []
    for o in objs:
        c = o.copy(); bpy.context.collection.objects.link(c); c.matrix_basis = m @ o.matrix_basis
        if 'part' in c: del c['part']
        if o in S.flat: S.flat.append(c)
        r.append(c)
    return r
def spl(pts, n=6, closed=False):
    'Smooth line through the points (any dimension).'
    p = [np.array(q, 'f') for q in pts]; r = []; N = len(p); g = (lambda i: p[i % N]) if closed else (lambda i: p[min(max(i, 0), N - 1)])
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in [j / n for j in range(n)]: r.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    if not closed: r.append(tuple(p[-1]))
    return r
def box(x, y, z, sx, sy, sz, m, r=.04, rot=(0, 0, 0), seg=3):
    'Centre and full sizes, rounded edges.'
    V = [(a * sx / 2, b * sy / 2, c * sz / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; o = mesh(V, F, m, 180 if r else 30, (x, y, z), rot)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, sx * .48, sy * .48, sz * .48); b.segments = seg; b.harden_normals = True
    return o
def lathe(prof, m, x=0, y=0, z=0, seg=48, flute=None, rot=None, deg=42, cap=True, wob=0, arc=T, a0=0):
    'Turned on a wheel: (radius, height) points. flute = (count, depth, z0, z1).'
    V = []; F = []; n = len(prof); full = arc >= T - 1e-6; C = seg if full else seg + 1
    if flute: seg = C = max(seg, flute[0] * 8)
    for r, h in prof:
        for i in range(C):
            a = a0 + arc * i / seg; q = r
            if flute and flute[2] <= h <= flute[3]: q = r * (1 - flute[1] * abs(math.cos(a * flute[0] / 2)) ** 3)
            if wob: q *= 1 + wob * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, h * 2)))
            V.append((q * math.cos(a), q * math.sin(a), h))
    for j in range(n - 1):
        for i in range(seg): k = (i + 1) % C; F.append((j * C + i, j * C + k, (j + 1) * C + k, (j + 1) * C + i))
    if cap and full:
        if prof[0][0] > 1e-3: F.append(tuple(range(C))[::-1])
        if prof[-1][0] > 1e-3: F.append(tuple(range((n - 1) * C, n * C)))
    return mesh(V, F, m, deg, (x, y, z), rot)
def ball(x, y, z, r, m, sc=(1, 1, 1), seg=32, rot=None): return_ = lathe([(r * math.sin(P * i / (seg // 2)) + 1e-5, -r * math.cos(P * i / (seg // 2))) for i in range(seg // 2 + 1)], m, x, y, z, seg, deg=180, cap=False); return_.scale = sc; return_.rotation_euler = rot or (0, 0, 0); return return_
def rod(a, b, r, m, r2=None, seg=20):
    a, b = Vector(a), Vector(b); d = b - a; o = lathe([(r, 0), (r2 if r2 is not None else r, d.length)], m, seg=seg); o.matrix_basis = Matrix.Translation(a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); return o
def tube(pts, r, m, n=8, seg=12, closed=False, taper=None):
    'A round bar along a smooth line; taper(t) scales it.'
    q = [Vector(p) for p in (spl(pts, n, closed) if n > 1 else pts)]; N = len(q); V = []; F = []; up = None
    for i in range(N):
        t = (q[(i + 1) % N] - q[i - 1] if closed else q[min(i + 1, N - 1)] - q[max(i - 1, 0)]).normalized(); up = (up - t * up.dot(t)).normalized() if up and (up - t * up.dot(t)).length > 1e-3 else t.orthogonal().normalized(); s = t.cross(up); R = r * (taper(i / (N - 1)) if taper else 1)
        V += [q[i] + (up * math.cos(T * j / seg) + s * math.sin(T * j / seg)) * R for j in range(seg)]
    for i in range(N if closed else N - 1):
        for j in range(seg): k = (j + 1) % seg; a, b = i * seg, (i + 1) % N * seg; F.append((a + j, a + k, b + k, b + j))
    if not closed: F += [tuple(range(seg))[::-1], tuple(range((N - 1) * seg, N * seg))]
    return mesh(V, F, m, 60)
def sweep(path, prof, m, nrm=(0, 0, 1), closed=False, deg=35, caps=True):
    'A moulding: outline (out, up) pushed along a flat path. out is to the right of travel seen with nrm towards you.'
    q = [Vector(p) for p in path]; q = [p for i, p in enumerate(q) if i == 0 or (p - q[i - 1]).length > 1e-5]; N = len(q); n = Vector(nrm).normalized(); V = []; F = []; K = len(prof)
    for i in range(N):
        a = q[i] - q[i - 1] if (i or closed) else q[1] - q[0]; b = q[(i + 1) % N] - q[i] if (i < N - 1 or closed) else q[i] - q[i - 1]; a.normalize(); b.normalize(); t = (a + b); t = t.normalized() if t.length > 1e-4 else a; s = t.cross(n).normalized(); c = max(.35, t.dot(a)); V += [q[i] + s * (u / c) + n * w for u, w in prof]
    for i in range(N if closed else N - 1):
        A, B = i * K, (i + 1) % N * K
        for j in range(K): k = (j + 1) % K; F.append((A + j, B + j, B + k, A + k))
    if caps and not closed: F += [tuple(range(K)), tuple(range((N - 1) * K, N * K))[::-1]]
    o = mesh(V, F, m, deg); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=math.radians(deg)); return o
def ringp(cx, cy, z, r, n=64, a0=0, a1=T): return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + (0 if a1 - a0 >= T - 1e-6 else 1))]
CORN = [(0, 0), (.10, 0), (.12, .05), (.16, .07), (.18, .13), (.26, .17), (.30, .24), (.36, .26), (.36, .34), (.32, .38), (0, .38)]   # a cornice, out and up
TORUS = [(0, 0)] + [(.10 * math.sin(P * i / 8), .10 - .10 * math.cos(P * i / 8)) for i in range(9)] + [(0, .2)]
def sc_(p, a, b=None): return [(u * a, v * (b or a)) for u, v in p]
def slab(outer, m, depth, holes=(), bev=.03, loc=(0, 0, 0), rot=(P / 2, 0, 0), seg=3):
    'A flat outline with holes, given thickness and rounded edges. With the usual rot the outline stands up: (x, z), thickness along y, centred.'
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(depth / 2 - bev, .0005); c.bevel_depth = bev; c.bevel_resolution = seg; c.offset = -bev
    for pts in [outer, *holes]:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, pts): q.co = (p[0], p[1], 0, 1)
    o = bpy.data.objects.new('slab', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.location = loc; o.rotation_euler = rot; S.flat.append(o); return o
def finish():
    'Turns the slabs into meshes with clean shading.'
    part(S.part); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in S.flat:
        try: o.name
        except ReferenceError: continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); q = link(me, None, 32); q.matrix_basis = o.matrix_basis; q['part'] = o['part']; bpy.data.objects.remove(o)
    S.flat = []
def arch(w, zs, kind='round', n=48, tip=.35, lobes=7, x=0, rise=1.0):
    'Arch line from the left spring point over the top to the right one.'
    r = w / 2; out = []
    if kind == 'foil':
        for k in range(lobes):
            a0, a1 = P - P * k / lobes, P - P * (k + 1) / lobes; p0, p1 = np.array((math.cos(a0) * r, math.sin(a0) * r * rise)), np.array((math.cos(a1) * r, math.sin(a1) * r * rise)); c = (p0 + p1) / 2; d = (p1 - p0) / 2; e = np.array((-d[1], d[0]));
            for i in range(9 if k == lobes - 1 else 8): t = P * i / 8; q = c - d * math.cos(t) + e * math.sin(t) * .8; out.append((x + float(q[0]), zs + float(q[1])))
        return out
    for i in range(n + 1): a = P - P * i / n; u = math.cos(a); z = math.sin(a) * r * rise; z += tip * r * max(0, 1 - abs(u) * 1.6) ** 1.6 if kind == 'ogee' else 0; out.append((x + u * r, zs + z))
    return out
def door(w, z0, zs, **k): 'Closed outline of an opening.'; a = arch(w, zs, **k); return [(a[0][0], z0)] + a + [(a[-1][0], z0)]
def up3(pts, y=0): return [(a, y, b) for a, b in pts]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def grid(f, nu, nv, m, deg=180, closed=False):
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; return mesh(V, F, m, deg)
# ---------------------------------------------------------------- cloth
def drape(x0, x1, y, zt, zb, m, folds=7, amp=.09, tie=None, seed=0, thick=.015, side='l'):
    '''A curtain in the x-z plane at depth y. tie = (height 0..1 from the top, width left there): gathered to the side it hangs on.'''
    W = x1 - x0
    def w(v):
        if not tie: return 1.0
        t, k = tie
        if v < t: s = v / t; return 1 - (1 - k) * (s ** 2.2)
        s = (v - t) / (1 - t); return k + (.42 - k) * (1 - (1 - s) ** 2.2)
    def f(u, v):
        s = w(v); bow = 0 if not tie else .10 * math.sin(P * min(1, v / tie[0])) * u; a = u * s; xx = x0 + W * a if side == 'l' else x1 - W * a; ph = u * folds * T + .5 * noise.noise(Vector((u * 3, v * 2, seed))); am = amp * (.55 + .45 * v) * (.6 + .4 * s) * (1 + .4 * noise.noise(Vector((u * folds, v * 1.5, seed + 5)))); zz = zt + (zb - zt) * v
        if tie and v < tie[0]: zz -= .35 * (1 - s) * u * math.sin(P * v / tie[0]) * .4
        return (xx, y - am * math.sin(ph) - .25 * am * math.sin(2 * ph + 1) - (.05 if tie and abs(v - tie[0]) < .02 else 0), zz + .012 * math.sin(ph))
    o = grid(f, folds * 14, 46, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; return o
def swag(x0, x1, y, z, drop, m, folds=5, amp=.07, depth=.35):
    'A scooped valance between two points.'
    def f(u, v): b = 1 - abs(2 * u - 1) ** 2.1; d = drop * v; return (x0 + (x1 - x0) * u, y - (.05 + depth * .4 * b * (.3 + v * .7)) - amp * math.sin(v * folds * T) * (.25 + .75 * b), z - .10 * v * (1 - b) - d * b - .02)
    o = grid(f, 40, folds * 12, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .015; return o
def cushion(x, y, z, w, d, h, m, rot=(0, 0, 0), pipe=None, q=3.2):
    with made() as g:
        n = 26
        def side(sg):
            def f(u, v): a, b = u * 2 - 1, v * 2 - 1; t = max(0, (1 - abs(a) ** q)) ** .55 * max(0, (1 - abs(b) ** q)) ** .55; k = 1 - .07 * (1 - a * a) * abs(b) ** 4 ; l = 1 - .07 * (1 - b * b) * abs(a) ** 4; return (a * w / 2 * l, b * d / 2 * k, sg * h / 2 * t)
            return f
        grid(side(1), n, n, m); grid(side(-1), n, n, m)
        if pipe: e = [(-1, t) for t in np.linspace(-1, 1, 9)] + [(t, 1) for t in np.linspace(-1, 1, 9)[1:]] + [(1, t) for t in np.linspace(1, -1, 9)[1:]] + [(t, -1) for t in np.linspace(1, -1, 9)[1:-1]]; tube([(a * w / 2 * (1 - .07 * (1 - b * b)), b * d / 2 * (1 - .07 * (1 - a * a)), 0) for a, b in e], .014 * max(w, .5) + .004, pipe, 3, 8, True)
    group(g.o, (x, y, z), rot); return g.o
# ---------------------------------------------------------------- plants
def leafa(w=.34, curl=.35, n=5, fold=.25, tip=1.0):
    'A real leaf: length 1 along y, midrib fold, bent down at the tip.'
    V = []; F = []
    for i in range(n + 1): t = i / n; b = w * math.sin(P * min(1, t ** .75 * .97 + .03)) ** tip * .5; z = -curl * t * t; V += [(-b, t, z + fold * b), (0, t, z), (b, t, z + fold * b)]
    for i in range(n): a = i * 3; F += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return arr(V, F)
def lobed(n=5, r=.5, deep=.42):
    'Ivy leaf, pointing along y.'
    V = [(0, .3, 0)]; K = n * 6
    for i in range(K + 1): a = -P / 2 + T * i / K; q = abs(math.sin((a - P / 2) * n / 2 + P / 2 * (n % 2 == 0))); s = r * (1 - deep * (1 - q) ** 1.5) * (1 + .25 * math.sin(a)) * (.55 if abs(a + P / 2) < .25 or abs(a - 1.5 * P) < .25 else 1); V.append((s * math.cos(a), .38 + s * math.sin(a), -.18 * s * s * 4 + .05 * math.cos(a * 5)))
    return arr(V, [(0, i, i + 1) for i in range(1, K + 1)])
LEAF = leafa(); LONG = leafa(.12, .5, 7, .3); BROAD = leafa(.6, .3, 6, .2); IVY = lobed()
def bush(c, r, m, n=900, size=.16, sq=(1, 1, 1), base=LEAF, core='#1E4A2A', lump=.15, low=-.6, R=None):
    'Leaves standing out of a dark heart.'
    R = R or S.R; Ms = []; c = Vector(c); sd = R.random() * 50
    while len(Ms) < n:
        d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
        if d.z < low: continue
        q = r * (1 + lump * noise.noise(d * 2.2 + Vector((sd, 0, 0))) * 2) * R.uniform(.86, 1.03); p = c + Vector((d.x * sq[0], d.y * sq[1], d.z * sq[2])) * q; f = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, .5))) + d * .75; Ms.append(frame(p, d + Vector((R.uniform(-.5, .5), R.uniform(-.5, .5), R.uniform(-.1, .5))), f, size * R.uniform(.7, 1.25)))
    b = ball(*c, r * .84, M(core, core, .9, age='none', bump=0, ao=0), sq, 24); return [b, many(base, Ms, m)]
def pomp():
    'A marigold: rings of ruffled petals.'
    V = []; F = []
    for k, (n, r, z, l, up) in enumerate(((13, .16, .0, .36, .10), (12, .12, .07, .32, .26), (10, .08, .13, .26, .42), (7, .03, .17, .2, .6))):
        for i in range(n):
            a = T * (i + .5 * k) / n; ca, sa = math.cos(a), math.sin(a); b = len(V)
            for t, w, dz in ((0, .05, 0), (.6, .10, .02), (1, .085, -.02 + .03 * (i % 2))): q = r + l * t * math.cos(up); h = z + l * t * math.sin(up) + dz; V += [(ca * q - sa * s * w, sa * q + ca * s * w, h) for s in (-1, 1)]
            F += [(b, b + 1, b + 3, b + 2), (b + 2, b + 3, b + 5, b + 4)]
    return arr(V, F)
def star5(n=5, r=.5, w=.55, cup=.2):
    'An open flower with n round petals.'
    V = [(0, 0, 0)]; F = []
    for i in range(n):
        a = T * i / n; b = len(V)
        for t, q in ((.35, .5), (.7, 1.), (1., .75), (1.1, .2)): V += [(r * (t * math.cos(a) - s * q * w * .5 * math.sin(a)), r * (t * math.sin(a) + s * q * w * .5 * math.cos(a)), cup * r * t * t) for s in (-1, 1)]
        F += [(0, b, b + 1), (b, b + 2, b + 3, b + 1), (b + 2, b + 4, b + 5, b + 3), (b + 4, b + 6, b + 7, b + 5)]
    return arr(V, F)
POMP = pomp(); BLOOM = star5(); TRI = star5(3, .5, .95, .5)
def blooms(pts, m, size=.16, base=POMP, up=(0, 0, 1), tilt=.6, R=None): R = R or S.R; return many(base, [frame(p, Vector(up) + Vector((R.uniform(-tilt, tilt), R.uniform(-tilt, tilt), R.uniform(-.1, .3))), (R.uniform(-1, 1), R.uniform(-1, 1), .1), size * R.uniform(.75, 1.2)) for p in pts], m)
def bed(x0, y0, x1, y1, z, m, n, size=.3, base=LONG, R=None, h=(.5, 1.2), lean=.5):
    'Blades or leaves growing out of a patch.'
    R = R or S.R; return many(base, [frame((R.uniform(x0, x1), R.uniform(y0, y1), z), (R.uniform(-1, 1), R.uniform(-1, 1), .35), (R.uniform(-lean, lean), R.uniform(-lean, lean), 1), size * R.uniform(*h)) for _ in range(n)], m)
def tuft(x, y, z, m, n=16, size=.35, base=LONG, R=None, sp=.08): R = R or S.R; return many(base, [frame((x + R.gauss(0, sp), y + R.gauss(0, sp), z), (math.cos(a), math.sin(a), .5), (math.cos(a) * R.uniform(.1, .8), math.sin(a) * R.uniform(.1, .8), 1), size * R.uniform(.5, 1.2)) for a in [R.uniform(0, T) for _ in range(n)]], m)
def vine(pts, m, stem='#5A4326', r=.025, dens=16, size=.2, spread=.16, out=(0, -1, 0), base=IVY, R=None, fl=None, fsize=.12, fbase=BLOOM):
    'A climbing stem with leaves facing out, and flowers if fl is given.'
    R = R or S.R; q = [Vector(p) for p in spl(pts, 10)]; tube(pts, r, M(stem, stem, .8, age='none', bump=0), 6, 6, taper=lambda t: 1 - .6 * t); Ms = []; Fs = []; o = Vector(out)
    for a, b in zip(q, q[1:]):
        for _ in range(max(1, round((b - a).length * dens + R.random() - .5))):
            p = a.lerp(b, R.random()) + Vector((R.gauss(0, spread), R.gauss(0, spread), R.gauss(0, spread))) * .8 + o * R.uniform(.02, .14); n = o + Vector((R.uniform(-.6, .6), R.uniform(-.6, .6), R.uniform(-.2, .7))); Ms.append(frame(p, n, (R.uniform(-.8, .8), R.uniform(-.3, .3), -1), size * R.uniform(.55, 1.25)))
            if fl and R.random() < .3: Fs.append(p + o * .06)
    many(base, Ms, m)
    if Fs: blooms(Fs, fl, fsize, fbase, tuple(out), .7, R)
def palm(x, y, z, h, m, trunk='#8A6640', n=13, L=1.7, lean=(0, 0), R=None):
    R = R or S.R; t = Vector((x + lean[0], y + lean[1], z + h))
    if h > .3: tube([(x, y, z), (x + lean[0] * .3, y + lean[1] * .3, z + h * .5), tuple(t)], .13, M(trunk, '#B08A5C', .9, sc=6, bump=.6, bs=14, age='wood'), 10, 14, taper=lambda s: 1.25 - .5 * s + .08 * math.sin(s * 60))
    Ms = []
    for k in range(n):
        a = T * k / n + R.uniform(-.2, .2); e = R.uniform(.2, 1.15); d = Vector((math.cos(a), math.sin(a), 0)); l = L * R.uniform(.8, 1.1); pt = [t + d * l * s * math.cos(e * (1 - s * .6)) + Vector((0, 0, l * (math.sin(e) * s - (.55 + .2 * e) * s * s * 1.15))) for s in [i / 14 for i in range(15)]]; tube([tuple(p) for p in pt[::2]], .018, m, 3, 6, taper=lambda s: 1 - .8 * s)
        for i in range(1, 15):
            tg = (pt[i] - pt[i - 1]).normalized(); sd = tg.cross(Vector((0, 0, 1))).normalized(); w = l * .34 * math.sin(P * (i / 15) ** .7) + .05
            for s in (-1, 1): Ms += [frame(pt[i - 1].lerp(pt[i], j), Vector((0, 0, 1)) + sd * s * .3, sd * s + tg * .75 + Vector((0, 0, -.35)), (w * 1.0, w, w)) for j in (.25, .75)]
    many(leafa(.16, .25, 4, .3), Ms, m)
def kelp(x, y, z, L, m, w=.13, out=(0, -1, 0), R=None):
    'A strand of seaweed hanging down from a point.'
    R = R or S.R; s = R.random() * 90; O = Vector(out); sd = O.cross(Vector((0, 0, 1))).normalized()
    def f(u, v): c = noise.noise(Vector((v * 1.6, s, 0))) * .22 * v * L; b = w * (1 - v ** 3 * .85) * (.75 + .25 * math.sin(v * 13 + s)); ru = .05 * math.sin(v * L * 14 + u * 4) * abs(u - .5) * 2; return tuple(Vector((x, y, z)) + sd * (c + (u - .5) * b * 2) + O * (.04 + ru + .05 * math.sin(v * 5 + s)) + Vector((0, 0, -v * L)))
    return grid(f, 6, 34, m)
def rubble(x, y, z, n, r, m, sp=.5, R=None):
    R = R or S.R
    for i in range(n):
        s = r * R.uniform(.35, 1.1); o = box(x + R.gauss(0, sp), y + R.gauss(0, sp * .7), z + s * .32, s * R.uniform(.8, 1.5), s * R.uniform(.7, 1.1), s * R.uniform(.5, .9), m, s * .16, (R.uniform(-.3, .3), R.uniform(-.3, .3), R.uniform(0, 3)))
        for v in o.data.vertices: v.co *= R.uniform(.72, 1.1)
# ---------------------------------------------------------------- set
def sun(col, power, dirn, soft=2.5): l = bpy.data.lights.new('s', 'SUN'); l.energy = power; l.color = hexc(col)[:3]; l.angle = math.radians(soft); o = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(o); o.rotation_euler = (-Vector(dirn)).to_track_quat('-Z', 'Y').to_euler(); S.sun = Vector(dirn).normalized(); return o
def lamp(x, y, z, power, col, r=.1): l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = hexc(col)[:3]; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); bpy.context.collection.objects.link(o); o.location = (x, y, z); return o
def area(x, y, z, size, power, col, at=(0, 0, 0)): l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.visible_camera = False; o.visible_glossy = False; o.location = (x, y, z); o.rotation_euler = (Vector(at) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler(); return o
def skyw(stops, light=1.0, seen=1.0):
    'Sky by direction: colour stops from straight down (-1) through the horizon (0) to overhead (1). light: how strongly it lights, seen: how bright it looks.'
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; b = t.nodes['Background']; g = t.nodes.new('ShaderNodeNewGeometry'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Incoming'], sp.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); t.links.new(sp.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = 1; mr.inputs[2].default_value = -1; r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (d, c) in zip(e, stops): q.position = (d + 1) / 2
    for q, (d, c) in zip(e, stops): q.color = hexc(c)
    t.links.new(r.outputs[0], b.inputs[0]); lp = t.nodes.new('ShaderNodeLightPath'); mx = t.nodes.new('ShaderNodeMapRange'); t.links.new(lp.outputs[0], mx.inputs[0]); mx.inputs[3].default_value = light; mx.inputs[4].default_value = seen; t.links.new(mx.outputs[0], b.inputs[1])
def cloudm(top, bottom, e=1.0):
    k = NT('cloud'); n = k.geo().outputs['Normal']; d = k.node('ShaderNodeVectorMath', n, tuple(Vector((S.sun.x * .6, S.sun.y * .6, .8)).normalized()), operation='DOT_PRODUCT').outputs[1]; g = k.n.new('ShaderNodeTexCoord').outputs['Generated']; gz = k.xyz(g)[2]; c = k.mix(k.ss(k.math('ADD', k.math('ADD', k.math('MULTIPLY', d, .17), k.math('MULTIPLY', gz, 1.15)), k.math('MULTIPLY', k.noise(k.pos(), .16, 4), .35)), .1, 1.05), bottom, top); m = k.n.new('ShaderNodeEmission'); k.put(m.inputs[0], c); m.inputs[1].default_value = e; k.L.new(m.outputs[0], k.out.inputs[0]); return k.m
def cloud(x, y, z, w, m, seed=0, h=.42):
    'A heaped cloud with a flat foot, w wide.'
    R = random.Random(seed); b = ball(0, 0, 0, 1, m, seg=28); B = oarr(b); Ms = []
    for i in range(60): u = R.uniform(-1, 1); t = (1 - u * u) ** .7; r = w * R.uniform(.05, .15) * (.45 + t * .8); Ms.append(X((x + u * w * .5, y + R.uniform(-.08, .08) * w, z + r * .55 + R.random() ** 1.3 * t * w * h * .55), (0, 0, 0), (r, r, r * .92)))
    return many(B, Ms, m)
def sea(y0, y1, z, near, far, foam=.0, deep=None, w=200, rough=.12, sparkle=.35):
    'Water from y0 to the horizon, colour changing with distance.'
    k = NT('sea'); pos = k.pos(); x, y, zz = k.xyz(pos); d = k.ss(y, float(y0), float(y1)); c = k.mix(k.math('POWER', d, .45), near, far); n = k.noise(k.vec(k.math('MULTIPLY', x, .25), y, 0.), .55, 4, .6); c = k.mix(k.math('MULTIPLY', k.ss(n, .5, .75), .35), c, k.hsv(c, .49, .8, 1.7))
    vo = k.n.new('ShaderNodeTexVoronoi'); vo.feature = 'SMOOTH_F1'; vo.inputs['Scale'].default_value = .9; k.put(vo.inputs['Vector'], k.warp(pos, .8, .8)); ca = k.math('MULTIPLY', k.ss(vo.outputs[0], .42, .72), k.math('SUBTRACT', 1., k.ss(y, float(y0), float(y0) + (y1 - y0) * .12))); c = k.mix(k.math('MULTIPLY', ca, sparkle), c, '#D8FFF6')
    k.put(k.p.inputs['Base Color'], c); k.p.inputs['Roughness'].default_value = rough; k.p.inputs['Specular IOR Level'].default_value = .5; h = k.math('ADD', k.noise(k.vec(k.math('MULTIPLY', x, .5), y, 0.), 1.1, 5, .6), k.math('MULTIPLY', k.noise(pos, 5, 3), .25)); k.put(k.p.inputs['Normal'], k.bump(h, .35, .25)); me = mesh([(-w, y0, z), (w, y0, z), (w, y1, z), (-w, y1, z)], [(0, 1, 2, 3)], k.m, None); return me
def card(a, b, wa, wb, c, e, al, cam):
    'A shaft of light from a to b, facing the camera.'
    a, b = Vector(a), Vector(b); s = (b - a).cross(Vector(cam) - a).normalized(); o = mesh([a - s * wa / 2, a + s * wa / 2, b + s * wb / 2, b - s * wb / 2], [(0, 1, 2, 3)], fadem(c, e, al, 0, 0), None); uv = o.data.uv_layers.new()
    for l, q in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = q
    o.visible_shadow = False; o['part'] = -1; return o
def camera(loc, at, lens, shift=(0, 0)): c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.shift_x, c.shift_y = shift; c.clip_end = 900; bpy.context.scene.camera = o; return o
def idmap(path, w=450, h=600):
    'Which part each point of the picture belongs to, and how far away it is, by looking along each ray.'
    from mathutils.bvhtree import BVHTree
    sc = bpy.context.scene; c = sc.camera; sc.render.resolution_x, sc.render.resolution_y = 900, 1200; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); Vs, Fs, own, off = [], [], [], 0
    for ob in sc.objects:
        k = ob.get('part', 0)
        if ob.type not in ('MESH', 'CURVE') or k < 0: continue
        e = ob.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices)
        if not n: e.to_mesh_clear(); continue
        me.calc_loop_triangles(); V = np.zeros(n * 3, 'f'); me.vertices.foreach_get('co', V); t = np.zeros(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('vertices', t); mw = np.array(e.matrix_world); Vs.append(V.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]); Fs.append(t.reshape(-1, 3) + off); own.append(np.full(len(me.loop_triangles), k)); off += n; e.to_mesh_clear()
    own = np.concatenate(own); tree = BVHTree.FromPolygons(np.concatenate(Vs).tolist(), np.concatenate(Fs).tolist(), all_triangles=True); fr = [c.matrix_world @ v for v in c.data.view_frame(scene=sc)]; o = c.matrix_world.translation; tr, br, bl, tl = fr; I = np.full((h, w), -1, 'i2'); D = np.full((h, w), 1e6, 'f4')
    for j in range(h):
        L, Rr = tl.lerp(bl, (j + .5) / h), tr.lerp(br, (j + .5) / h)
        for i in range(w):
            p, n, f, z = tree.ray_cast(o, L.lerp(Rr, (i + .5) / w) - o)
            if p is not None: I[j, i] = own[f]; D[j, i] = (p - o).length
    np.savez(path, i=I, d=D)
