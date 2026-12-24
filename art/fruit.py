# Gem Scythe's crystal fruit: each whole and in two halves, tumbling, with a geode inside. Our own shapes, made here in code.
# Run: blender -b -P fruit.py -- <full output folder> [names...]
import bpy, sys, math, random
from mathutils import Vector
A = sys.argv[sys.argv.index("--") + 1:]; OUT, ONLY = A[0], A[1:]
N, CELL, PX = 12, 2.7, 200
def lin(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)
def dark(h): return '#' + ''.join('%02X' % int(int(h[i:i+2], 16) * 0.42) for i in (1, 3, 5))
def fresh(cells, px=PX, samples=40):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.render.film_transparent = True
    s.render.threads_mode = "FIXED"; s.render.threads = 8; s.render.resolution_x = px * cells; s.render.resolution_y = px; s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = CELL * cells; cam.location = ((cells - 1) * CELL / 2, 0, 12)
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (0.74, 0.8, 1, 1); b.inputs[1].default_value = 0.62
    for e, rot, col, soft in ((2.7, (-34, -30, 0), (1, 0.95, 0.86), 0.2), (1.1, (50, 38, 0), (0.72, 0.8, 1), 0.5)):
        l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); s.collection.objects.link(l); l.data.energy = e; l.data.angle = soft; l.data.color = col; l.rotation_euler = [math.radians(v) for v in rot]
def mat(col, rough=0.35, coat=0.0, metal=0.0, glow=0.0, sub=0.0, painted=False):
    m = bpy.data.materials.new("m"); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Metallic"].default_value = metal; b.inputs["Subsurface Weight"].default_value = sub
    if painted: n = t.nodes.new("ShaderNodeVertexColor"); n.layer_name = "col"; t.links.new(n.outputs[0], b.inputs["Base Color"])
    else: b.inputs["Base Color"].default_value = lin(col)
    if glow: b.inputs["Emission Color"].default_value = lin(col); b.inputs["Emission Strength"].default_value = glow
    return m
def mesh(vs, fs, m, cols=None, smooth=True):
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    if cols:
        c = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
        for i, v in enumerate(cols): c.data[i].color = v
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new("o", me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); return o
def blend(a, b, t): t = max(0, min(1, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))
def skin(form, paint, m, lo, hi, rings=72, seg=128):
    'The outside, turned round the y axis: form(u, a) gives radius and height for u from -1 (bottom) to 1 (top).'
    vs, cols, fs = [], [], []
    for i in range(rings + 1):
        u = lo + (hi - lo) * i / rings
        for k in range(seg): a = k / seg * math.tau; r, y = form(u, a); vs.append((math.cos(a) * r, y, math.sin(a) * r)); cols.append(paint(u, a))
    for i in range(rings):
        for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; fs.append((a, a + seg, b + seg, b))
    return mesh(vs, fs, m, cols)
def crystal(p, d, r, h, m):
    'A six-sided crystal standing at p, pointing along d.'
    d = Vector(d).normalized(); q = Vector((0, 0, 1)).rotation_difference(d); n = 6; vs = []
    for z, k in ((0, 1), (h * 0.66, 1.06)): vs += [q @ Vector((math.cos(i / n * math.tau) * r * k, math.sin(i / n * math.tau) * r * k, z)) + Vector(p) for i in range(n)]
    vs.append(q @ Vector((r * 0.12, 0, h)) + Vector(p)); return mesh([tuple(v) for v in vs], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)], m, None, False)
def leaf(p, d, up, l, w, m, bend=0.25):
    'A pointed leaf from p along d, curling towards up.'
    d, up = Vector(d).normalized(), Vector(up).normalized(); s = d.cross(up).normalized(); vs, fs, n = [], [], 8
    for i in range(n + 1): t = i / n; c = Vector(p) + d * l * t + up * bend * l * t * t; k = w * math.sin(math.pi * min(1, t * 0.86 + 0.14)) ** 0.8 * (1 if t < 1 else 0); vs += [tuple(c - s * k), tuple(c + up * w * 0.18), tuple(c + s * k)]
    for i in range(n): a = i * 3; fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    o = mesh(vs, fs, m); b = o.modifiers.new("t", "SOLIDIFY"); b.thickness = 0.03; return o
def geode(R, side, a, b, rind, m2=None, seed=1, wide=0.84):
    'The open face at y = 0. side 1 is the upper half, which looks down.'
    r = random.Random(seed); seg = 96; W = mat(rind, 0.45, 0.4); deep = 0.46 * R; vs, fs = [], []
    rows = [(1.0, 0), (wide + 0.03, 0.0), (wide, 0.03), (wide * 0.8, 0.5), (wide * 0.5, 0.85), (0.02, 1)]
    for q, y in rows: vs += [(math.cos(k / seg * math.tau) * R * q, side * deep * y, math.sin(k / seg * math.tau) * R * q) for k in range(seg)]
    band = lambda i, j: [(i * seg + k, i * seg + (k + 1) % seg, j * seg + (k + 1) % seg, j * seg + k) for k in range(seg)]
    mesh(vs, band(0, 1) + band(1, 2), W); mesh(vs, band(2, 3) + band(3, 4) + band(4, 5), mat(dark(a), 0.3, 0.5, 0, 0.25), None, True)
    # A bright line where the rind meets the stones, as in a real agate.
    bpy.ops.mesh.primitive_torus_add(major_radius=R * wide, minor_radius=0.028, major_segments=96, minor_segments=8, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(mat(b, 0.2, 1, 0, 0.7))
    ms = [mat(a, 0.1, 1, 0, 0.3), mat(a, 0.08, 1, 0, 0.12), mat(b, 0.08, 1, 0, 0.12), mat(dark(a), 0.08, 1, 0, 0.3), mat(b, 0.06, 1, 0, 0.45)]
    for ring, (q, n, l) in enumerate(((0.76, 14, 0.36), (0.52, 9, 0.46), (0.24, 5, 0.52), (0.02, 1, 0.6))):
        for k in range(n):
            t = (k + r.random() * 0.6 + ring * 0.4) / n * math.tau; e = q + (r.random() - 0.5) * 0.08; y = deep * (1 - (e / wide) ** 2) * 0.95; h = l * R * (0.75 + r.random() * 0.5)
            crystal((math.cos(t) * R * e * wide / 0.84, side * (y + 0.06), math.sin(t) * R * e * wide / 0.84), (-math.cos(t) * e * 0.75 + (r.random() - 0.5) * 0.3, -side * 1.0, -math.sin(t) * e * 0.75 + (r.random() - 0.5) * 0.3), R * (0.1 + r.random() * 0.07), h, r.choice(ms))
def strip(name, build, spin, cells=N, px=PX, samples=40):
    'Builds once, joins it, and lays copies in a row, each turned a step further round the x axis.'
    if ONLY and not any(name.startswith(q) for q in ONLY): return
    fresh(cells, px, samples); s = bpy.context.scene; had = set(s.objects); build(); parts = [o for o in s.objects if o not in had]
    e = bpy.data.objects.new("pivot", None); s.collection.objects.link(e)
    for k in range(cells):
        p = e if k == 0 else bpy.data.objects.new("pivot", None)
        if k: s.collection.objects.link(p)
        for o in parts:
            q = o if k == 0 else o.copy()
            if k: s.collection.objects.link(q)
            q.parent = p
        p.location = (k * CELL, 0, 0); p.rotation_euler = (spin * k / cells * math.tau, 0, 0)
    s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
def cap(m, y, n=6, l=0.5, w=0.15, lift=0.25, bend=0.2, r0=0.05):
    for k in range(n): t = k / n * math.tau; d = Vector((math.cos(t), lift, math.sin(t))); leaf((math.cos(t) * r0, y, math.sin(t) * r0), d, (0, 1, 0), l, w, m, bend)
def stem(y, h, r, m, lean=0.12):
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r, radius2=r * 0.75, depth=h, location=(lean * h / 2, y + h / 2, 0), rotation=(-math.pi / 2, 0, -lean)); bpy.context.object.data.materials.append(m); bpy.ops.object.shade_smooth()
round_ = lambda u, a, w=1.0, h=1.0: (w * math.cos(u * math.pi / 2), h * math.sin(u * math.pi / 2))
P = lambda rough, coat, sub=0.0: mat("#FFFFFF", rough, coat, 0, 0, sub, True)

def blueberry():
    c, d, e = lin("#2F62D8"), lin("#17348F"), lin("#8FB4FF")
    def form(u, a):
        r, y = round_(u, a, 0.98, 0.9)
        if u > 0.62: k = (u - 0.62) / 0.38; r = max(0.001, 0.98 * math.cos(0.62 * math.pi / 2) * (1 - k * k)); y = 0.9 * math.sin(0.62 * math.pi / 2) - 0.02 + 0.10 * math.sin(k * math.pi) - 0.3 * k * k
        return max(0.001, r), y
    paint = lambda u, a: blend(blend(d, c, 0.5 + u * 0.7), e, 0.16 + 0.12 * math.sin(a * 3 + u * 5) + (0.25 if 0.5 < u < 0.64 else 0))
    def top():
        m = mat("#2B4FB8", 0.5, 0.3)
        for k in range(5): t = k / 5 * math.tau; leaf((math.cos(t) * 0.34, 0.76, math.sin(t) * 0.34), (math.cos(t), 0.9, math.sin(t)), (math.cos(t), 0, math.sin(t)), 0.34, 0.2, m, 0.3)
    return form, paint, (0.38, 0.55), top, ("#1F56DC", "#8CC0FF", "#DCE8FF")
def melon():
    a1, a2, c3 = lin("#1E8F3E"), lin("#0B4A22"), lin("#7FE08A")
    form = lambda u, a: (max(0.001, round_(u, a)[0] * (1 + 0.012 * math.sin(a * 10))), round_(u, a, 1, 0.98)[1])
    def paint(u, a): w = math.sin(a * 5 + 0.35 * math.sin(u * 9 + a * 3) + 0.2 * math.sin(u * 23)); return blend(blend(c3, a1, 0.55), a2, (w - 0.05) * 5) if w > 0.05 else blend(a1, c3, 0.55 + 0.35 * math.sin(u * 13 + a * 7) * 0.4)
    return form, paint, (0.3, 0.7), lambda: stem(0.94, 0.26, 0.06, mat("#7A8F3A", 0.7), 0.7), ("#10A35E", "#7BF0B4", "#E6FFD8")
def strawberry():
    c, d = lin("#E8213F"), lin("#FF6A5A")
    def form(u, a):
        k = (u + 1) / 2; r = 1.0 * math.sin(math.pi * k ** 1.32) ** 0.6 if 0 < k < 1 else 0.001; return max(0.001, r), -1.05 + 1.95 * k
    def top():
        g = mat("#2FA84A", 0.45, 0.5); cap(g, 0.86, 7, 0.72, 0.17, 0.12, -0.1); stem(0.86, 0.28, 0.055, g, 0.4); y0 = mat("#FFD873", 0.35, 0.5, 0, 0.15); return y0
    def seeds(lo, hi):
        m = mat("#FFDC82", 0.35, 0.5, 0, 0.2)
        for i in range(8):
            u = -0.78 + i * 0.2; n = max(5, int(15 * form(u, 0)[0]))
            if not lo < u < hi: continue
            for k in range(n):
                t = (k + (i % 2) / 2) / n * math.tau; r, y = form(u, t); r2, y2 = form(u + 0.02, t); slope = (r2 - r) / max(1e-4, y2 - y); nrm = Vector((math.cos(t), -slope, math.sin(t))).normalized()
                bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.05, location=(math.cos(t) * r, y, math.sin(t) * r)); o = bpy.context.object; o.scale = (0.75, 1.35, 0.5); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(nrm); o.data.materials.append(m); bpy.ops.object.shade_smooth()
    return form, lambda u, a: blend(c, d, u * 0.5 - 0.1), (0.22, 0.9), top, ("#E01F45", "#FF93A4", "#FFE2DC"), seeds
def fig():
    c, d, e = lin("#5B2A9E"), lin("#2E1260"), lin("#B884F0")
    def form(u, a): k = (u + 1) / 2; r, y = round_(u, a, 0.98, 0.95); n = max(0, k - 0.62) / 0.38; return max(0.001, r * (1 - 0.35 * n) + 0.10 * n * (1 - n ** 6)), y + 0.32 * n * n
    return form, lambda u, a: blend(blend(d, c, 0.6 + u * 0.4), e, max(0, math.sin(a * 9 + u * 2) - 0.45) * 0.7), (0.34, 0.6), lambda: (stem(1.2, 0.2, 0.08, mat("#8FB05A", 0.6), 0.3), leaf((0, 1.2, 0), (0.9, 0.25, 0.25), (0, 1, 0), 0.62, 0.2, mat("#4FAE5C", 0.45, 0.4), -0.2)), ("#8A3FE6", "#D3A6FF", "#F1DEFF")
def pineapple():
    c, d, e = lin("#F2A516"), lin("#A85F08"), lin("#FFDB66")
    q = lambda u, a: (math.sin(a * 6 + u * 11), math.sin(a * 6 - u * 11)); bump = lambda u, a: abs(q(u, a)[0]) ** 0.5 * abs(q(u, a)[1]) ** 0.5
    def form(u, a): r, y = round_(u, a, 0.86, 1.0); r = 0.8 * max(0, 1 - abs(u) ** 3.4) ** 0.5; return max(0.001, r * (0.93 + 0.09 * bump(u, a))), 0.88 * u - 0.1
    def top():
        for n, l, lift, w in ((8, 0.62, 0.7, 0.12), (7, 0.66, 1.5, 0.12), (5, 0.62, 3.2, 0.1)): cap(mat("#2E9E55" if n > 7 else "#49BE6A", 0.4, 0.5), 0.66, n, l * 0.92, w, lift, 0.12, 0.08)
    return form, lambda u, a: blend(d, blend(c, e, bump(u, a) ** 2), 0.12 + bump(u, a) * 1.1), (0.4, 0.5), top, ("#F09A0C", "#FFDA70", "#FFF3C4")
def dragon():
    c, d = lin("#F0428C"), lin("#C41E68"); form = lambda u, a: (max(0.001, round_(u, a, 0.86)[0]), round_(u, a, 1, 0.88)[1] - 0.1)
    def flaps(lo, hi):
        ms = [mat("#FF77AE", 0.35, 0.6), mat("#B9E06A", 0.4, 0.5)]
        for i in range(6):
            u = -0.72 + i * 0.27; n = max(4, round(8 * math.cos(u * 1.3)))
            if not lo < u < hi: continue
            for k in range(n): t = (k + (i % 2) / 2) / n * math.tau; r, y = form(u, t); o = (math.cos(t), math.sin(t)); leaf((o[0] * r * 0.95, y - 0.02, o[1] * r * 0.95), (o[0] * 0.62, 1.0, o[1] * 0.62), (o[0], 0, o[1]), 0.36, 0.16, ms[0] if i < 4 else ms[(k + i) % 2], 0.35)
    return form, lambda u, a: blend(d, c, 0.6 + u * 0.4), (0.26, 0.9), lambda: cap(mat("#A7D85C", 0.4, 0.5), 0.72, 6, 0.44, 0.12, 1.6, 0.25), ("#F0508E", "#FFC0DA", "#FFEAF3"), flaps
def pear():
    c, d, e = lin("#25B4CC"), lin("#0C6E8A"), lin("#A8F6FF")
    ks, rs = (0, 0.03, 0.1, 0.22, 0.36, 0.5, 0.62, 0.74, 0.86, 0.95, 1), (0, 0.38, 0.7, 0.92, 0.97, 0.86, 0.66, 0.5, 0.43, 0.3, 0)
    def form(u, a):
        k = max(0, min(1, (u + 1) / 2)); i = max(0, min(9, sum(k >= v for v in ks) - 1)); g = lambda n: rs[max(0, min(10, n))]; t = (k - ks[i]) / (ks[i + 1] - ks[i]); p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        return max(0.001, 0.5 * (2 * p1 + (p2 - p0) * t * 0.8 + (2 * p1 * 1 - 2 * p1) * t + (3 * (p2 - p1) * 2 - 1.6 * (p2 - p0) - 0.8 * (p3 - p1)) * t * t + (0.8 * (p2 - p0) + 0.8 * (p3 - p1) - 4 * (p2 - p1)) * t ** 3)), -0.95 + 1.95 * k
    return form, lambda u, a: blend(blend(d, c, 0.75 + u * 0.4), e, 0.12 + (0.3 if math.sin(a * 23 + u * 41) * math.sin(u * 37 - a * 11) > 0.72 else 0) + max(0, u) * 0.3), (0.14, 1.0), lambda: (stem(0.97, 0.26, 0.05, mat("#6E5536", 0.7), 0.35), leaf((0.03, 1.02, 0), (0.85, 0.4, 0.3), (0, 1, 0), 0.6, 0.19, mat("#35B98C", 0.4, 0.5), -0.15)), ("#1AA9C4", "#9FF4FF", "#E0FDFF")
def lychee():
    c, d, e = lin("#EEF4FF"), lin("#A9BEDC"), lin("#FFFFFF")
    pts = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - z * z), z, math.sin(i * 2.39996) * math.sqrt(1 - z * z))) for i in range(150) for z in [1 - 2 * (i + 0.5) / 150]]
    memo = {}
    def bump(u, a):
        key = (round(u, 4), round(a, 4))
        if key not in memo: v = Vector((math.cos(a) * math.cos(u * math.pi / 2), math.sin(u * math.pi / 2), math.sin(a) * math.cos(u * math.pi / 2))); memo[key] = max(0, 1 - (1 - max(v.dot(q) for q in pts)) * 95)
        return memo[key]
    form = lambda u, a: (max(0.001, round_(u, a, 0.93 + 0.09 * bump(u, a) ** 0.7)[0]), round_(u, a, 1, 0.93 + 0.09 * bump(u, a) ** 0.7)[1])
    return form, lambda u, a: blend(d, e, 0.1 + bump(u, a) * 0.95), (0.18, 1.0), lambda: (stem(0.94, 0.24, 0.05, mat("#7B6240", 0.7), 0.3), leaf((0, 1.0, 0), (0.9, 0.2, 0.3), (0, 1, 0), 0.62, 0.19, mat("#E9B93F", 0.35, 0.6, 0.4), -0.2), leaf((0, 1.0, 0), (-0.8, 0.3, 0.4), (0, 1, 0), 0.5, 0.16, mat("#E9B93F", 0.35, 0.6, 0.4), -0.2)), ("#8FB4DC", "#FFFFFF", "#F6FAFF")

for g, f in enumerate((blueberry, melon, strawberry, fig, pineapple, dragon, pear, lychee)):
    q = f(); form, paint, (rough, coat), top, (a, b, rind) = q[:5]; extra = q[5] if len(q) > 5 else None
    # The height where it is cut is y = 0.
    lo, hi = -1.0, 1.0
    for _ in range(40): mid = (lo + hi) / 2; lo, hi = (mid, hi) if form(mid, 0)[1] < 0 else (lo, mid)
    z = (lo + hi) / 2; R = form(z, 0.13)[0]
    def whole(): skin(form, paint, P(rough, coat), -1, 1); top(); extra and extra(-2, 2)
    def upper(): skin(form, paint, P(rough, coat), z, 1, 40); top(); extra and extra(z + 0.05, 2); geode(R, 1, a, b, rind, None, g + 3)
    def lower(): skin(form, paint, P(rough, coat), -1, z, 40); extra and extra(-2, z - 0.05); geode(R, -1, a, b, rind, None, g + 30)
    strip(f"w{g}", whole, 1); strip(f"u{g}", upper, -1, 24, 160, 32); strip(f"l{g}", lower, 1, 24, 160, 32)

def rock(half):
    r = random.Random(7); bumps = [(Vector((r.random() - 0.5, r.random() - 0.5, r.random() - 0.5)).normalized(), 0.05 + r.random() * 0.1) for _ in range(26)]; c, d, e = lin("#6B5A78"), lin("#3A2F4C"), lin("#A896B8")
    def form(u, a):
        v = Vector((math.cos(a) * math.cos(u * math.pi / 2), math.sin(u * math.pi / 2), math.sin(a) * math.cos(u * math.pi / 2))); k = 1 - sum(s * max(0, v.dot(q) - 0.8) * 4 for q, s in bumps) + 0.02 * math.sin(a * 17 + u * 9) * math.cos(u * 21); return max(0.001, k * math.cos(u * math.pi / 2)), k * math.sin(u * math.pi / 2)
    paint = lambda u, a: blend(blend(d, c, 0.6 + 0.4 * math.sin(a * 5 + u * 7)), e, 0.5 * max(0, math.sin(a * 13 - u * 17) * math.sin(u * 29 + a * 5)))
    skin(form, paint, P(0.85, 0.05), 0 if half > 0 else -1, 1 if half >= 0 else 0, 90, 160)
    if half: geode(form(0, 0.4)[0], half, "#7A3FE0", "#FFC9F2", "#F3E4FF", None, 77, 0.88)
    else:
        for k in range(16): t = k * 2.4; y = -0.8 + k * 0.107; q = math.sqrt(1 - y * y); crystal((math.cos(t) * q * 0.9, y * 0.9, math.sin(t) * q * 0.9), (math.cos(t) * q, y, math.sin(t) * q), 0.08, 0.26, mat(("#FF8AD8", "#8FD0FF", "#FFE08A")[k % 3], 0.08, 1, 0, 0.8))
strip("rock", lambda: rock(0), 1, 1, 420, 64); strip("rocku", lambda: rock(1), -1, 24, 220, 32); strip("rockl", lambda: rock(-1), 1, 24, 220, 32)
def bomb():
    'A dark cut stone with long thorns, and fire showing along its edges.'
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.72); core = bpy.context.object; core.data.materials.append(mat("#191322", 0.1, 1, 0.2))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.79); o = bpy.context.object; tips = [v.co.copy() for v in o.data.vertices]; w = o.modifiers.new("w", "WIREFRAME"); w.thickness = 0.1; o.data.materials.append(mat("#FF3010", 0.3, 0, 0, 2.2))
    for v in tips: d = v.normalized(); crystal(d * 0.55, d, 0.17, 0.76, mat("#241B33", 0.12, 1, 0.3))
strip("bomb", bomb, 1, 1, 260, 64)
def orb_row():
    if ONLY and "orb" not in ONLY: return
    fresh(8, 220, 64); RAMP = (("#1C4FD0", "#8CC0FF"), ("#0E8F58", "#7BF0B4"), ("#D0233F", "#FF93A4"), ("#7A3FD6", "#D3A6FF"), ("#E39A14", "#FFDA70"), ("#E85A94", "#FFC0DA"), ("#18A9C4", "#9FF4FF"), ("#5E7FA8", "#FFFFFF"))
    for g, (a, b) in enumerate(RAMP):
        x = g * CELL; bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.9, location=(x, 0, -0.1)); bpy.context.object.data.materials.append(mat(a, 0.12, 1, 0, 0.25)); bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_torus_add(major_radius=0.98, minor_radius=0.1, major_segments=96, minor_segments=20, location=(x, 0, 0.1)); bpy.context.object.data.materials.append(mat("#F2C24E", 0.2, 0.6, 0.9)); bpy.ops.object.shade_smooth()
        for k in range(8): t = k / 8 * math.tau + 0.39; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.1, location=(x + math.cos(t) * 0.98, math.sin(t) * 0.98, 0.2)); bpy.context.object.data.materials.append(mat(b, 0.08, 1, 0, 0.6))
    bpy.context.scene.render.filepath = f"{OUT}/orb.png"; bpy.ops.render.render(write_still=True)
orb_row()
