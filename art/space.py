# Sky Shield's towns, gun and meteors, and Rock Drift's ship and asteroids. Run: blender -b -P space.py -- <full output folder>
import bpy, sys, math, random
from mathutils import Vector
OUT = sys.argv[sys.argv.index("--") + 1]
def fresh(w, h, px):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = 48; s.cycles.use_denoising = True; s.render.film_transparent = True
    s.render.resolution_x = int(w * px); s.render.resolution_y = int(h * px); s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = max(w, h); cam.location = (0, 0, 10)
    wd = bpy.data.worlds.new("w"); s.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 1, 1); wd.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); s.collection.objects.link(sun); sun.data.energy = 3.4; sun.data.angle = 0.12; sun.rotation_euler = (math.radians(-38), math.radians(-34), 0); sun.data.color = (1, 0.93, 0.82)
    # A long soft box overhead gives the paint its streak.
    a = bpy.data.objects.new("soft", bpy.data.lights.new("soft", "AREA")); s.collection.objects.link(a); a.data.energy = 60; a.data.size = 0.5; a.data.size_y = 3; a.data.shape = "RECTANGLE"; a.location = (-1.6, 0.4, 3); a.rotation_euler = (0, math.radians(-28), 0)
def tilt(deg, z=0.0):
    'Turns the camera from straight above to nearly level, looking at height z.'
    c = bpy.context.scene.camera; a = math.radians(deg); c.location = (0, -10 * math.sin(a), z + 10 * math.cos(a)); c.rotation_euler = (a, 0, 0)
def lin(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)
def mat(col, rough=0.35, coat=0.0, metal=0.0, glow=0.0):
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(col); b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Metallic"].default_value = metal
    if glow: b.inputs["Emission Color"].default_value = lin(col); b.inputs["Emission Strength"].default_value = glow
    return m
def box(x, y, z, w, l, h, m, bev=0.05, taper=1.0, seg=5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object
    for v in o.data.vertices:
        k = taper if v.co.z > 0 else 1; v.co.x *= w * k; v.co.y *= l * k; v.co.z *= h
    b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = seg; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def loft(rows, m, sub=3):
    """A body from cross-sections: (y, half width, bottom, top)."""
    vs, fs = [], []
    for y, w, lo, hi in rows: vs += [(-w, y, lo), (-w * 1.0, y, (lo + hi) / 2), (-w * 0.8, y, hi), (w * 0.8, y, hi), (w * 1.0, y, (lo + hi) / 2), (w, y, lo)]
    n = 6
    for i in range(len(rows) - 1):
        for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; fs.append((a, b, b + n, a + n))
    fs.append(tuple(range(n))[::-1]); fs.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
    me = bpy.data.meshes.new("body"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("body", me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = sub
    for p in me.polygons: p.use_smooth = True
    return o
RAMP = {0: ("#1C4FD0", "#5FA0FF"), 1: ("#0E8F58", "#5BE5A2"), 2: ("#D0233F", "#FF7C92"), 3: ("#7A3FD6", "#BE8CFF"), 4: ("#E39A14", "#FFD36B"), 5: ("#E85A94", "#FFB3D1"), 6: ("#18A9C4", "#8BEFFF"), 7: ("#C9DCF2", "#FFFFFF")}
def ball(x, y, z, r, m, seg=48, sx=1, sy=1, sz=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = (sx, sy, sz); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tube(x, y, z, r, h, m, r2=None, seg=40):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z)); o = bpy.context.object; b = o.modifiers.new("b", "BEVEL"); b.width = 0.02; b.segments = 3; b.limit_method = "ANGLE"; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(); return o
def crystal(x, y, z, r, h, m, rot=(0, 0, 0)):
    n = 6; vs = [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, 0) for i in range(n)] + [(math.cos(i / n * math.tau) * r * 1.08, math.sin(i / n * math.tau) * r * 1.08, h * 0.68) for i in range(n)] + [(r * 0.1, 0, h)]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
    me = bpy.data.meshes.new("c"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("c", me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o.location = (x, y, z); o.rotation_euler = rot; return o
def save(name): bpy.context.scene.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
def town(g):
    fresh(1.5, 1.6, 150); tilt(74, 0.62); a, b = RAMP[g]; L = mat("#FFE9A0", 0.4, 0, 0, 3.2); S = mat("#49506B", 0.5, 0.2); C = mat(a, 0.12, 1); D = mat(b, 0.15, 1, 0, 0.12); r = random.Random(g + 5)
    tube(0, 0, 0.06, 0.66, 0.14, S); tube(0, 0, 0.15, 0.58, 0.05, mat("#2B3049", 0.6))
    for (x, y, h, w) in ((-0.30, 0.02, 0.78, 0.17), (0.02, 0.1, 1.12, 0.2), (0.33, 0.0, 0.62, 0.16), (-0.1, -0.22, 0.42, 0.13), (0.2, -0.24, 0.34, 0.12)):
        h *= 0.92 + r.random() * 0.16; crystal(x, y, 0.15, w, h, C if h > 0.5 else D, (0, 0, r.random()))
        for k in range(int(h / 0.16)):
            if r.random() < 0.75: box(x + (r.random() - 0.5) * w * 0.9, y - w * 0.93, 0.26 + k * 0.13, 0.045, 0.03, 0.06, L, 0.005, 1, 1)
    # A thin glass dome's rim, and little lights round the base.
    for i in range(9): t = math.pi + (i + 0.5) / 9 * math.pi; ball(math.cos(t) * 0.62, math.sin(t) * 0.62, 0.13, 0.026, L, 12)
    save(f"town{g}")
def ruin():
    fresh(1.5, 1.6, 150); tilt(74, 0.62); m = mat("#3A3350", 0.9); r = random.Random(4); tube(0, 0, 0.05, 0.66, 0.12, m); [crystal((r.random() - 0.5) * 0.9, (r.random() - 0.5) * 0.5, 0.05, 0.1 + r.random() * 0.08, 0.12 + r.random() * 0.24, mat("#5A4C76", 0.85), (r.random() - 0.5, r.random() - 0.5, r.random())) for _ in range(9)]
    for _ in range(5): ball((r.random() - 0.5) * 0.7, -0.2 + (r.random() - 0.5) * 0.3, 0.13, 0.04, mat("#FF6A3A", 0.5, 0, 0, 3), 12)
    save("ruin")
def gun():
    fresh(1.4, 1.1, 150); tilt(76, 0.35); S = mat("#AEBBD2", 0.28, 0.6, 0.7); D = mat("#46506C", 0.5, 0.3, 0.3); G = mat("#4FE0A0", 0.1, 1, 0, 1.4)
    tube(0, 0, 0.08, 0.58, 0.18, D); tube(0, 0, 0.2, 0.46, 0.1, S); ball(0, 0, 0.26, 0.36, S, 48, 1, 1, 0.9); [ball(math.cos(t) * 0.52, math.sin(t) * 0.52, 0.12, 0.05, G, 16) for t in (3.6, 4.2, 4.72, 5.24, 5.84)]; save("gun")
    fresh(0.5, 1.1, 150); S = mat("#D6DEEC", 0.25, 0.6, 0.7); D = mat("#46506C", 0.5, 0.3, 0.3); G = mat("#4FE0A0", 0.1, 1, 0, 2)
    for y, r2, l, m in ((-0.12, 0.11, 0.5, S), (0.3, 0.085, 0.4, S), (0.42, 0.115, 0.1, D), (0.05, 0.13, 0.08, D)): o = tube(0, y, 0.2, r2, l, m); o.rotation_euler = (math.pi / 2, 0, 0)
    ball(0, 0.47, 0.2, 0.07, G, 24); save("barrel")
def meteor(name, g, seed, big):
    fresh(1.4, 1.4, 130); a, b = RAMP[g]; r = random.Random(seed); K = mat("#5A4A5E" if big else "#6B5148", 0.95)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.44, location=(0, 0, 0)); o = bpy.context.object; bumps = [(Vector((r.random() - 0.5, r.random() - 0.5, r.random() - 0.2)).normalized(), 0.12 + r.random() * 0.2) for _ in range(9)]
    for v in o.data.vertices:
        n = v.co.normalized(); k = 1 + sum(-d * max(0, n.dot(q) - 0.72) * 2.4 for q, d in bumps) + (r.random() - 0.5) * 0.06; v.co = n * 0.47 * k
    o.data.materials.append(K); M = mat(b, 0.12, 1, 0, 0.55); N = mat(a, 0.12, 1, 0, 0.25)
    for i in range(9 if big else 6):
        t = i / (9 if big else 6) * math.tau + r.random() * 0.5; e = 0.5 + r.random() * 0.6; d = Vector((math.cos(t) * math.sin(e), math.sin(t) * math.sin(e), math.cos(e))); c = crystal(*(d * 0.36), 0.07 + r.random() * 0.05, 0.22 + r.random() * 0.14, M if i % 2 else N); c.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    save(name)
def ship():
    fresh(1.4, 1.4, 170); W = mat("#EDF3FC", 0.25, 1); B = mat("#1F6FE8", 0.22, 1); D = mat("#39435E", 0.45, 0.3, 0.4); G = mat("#3FF0B0", 0.08, 1, 0, 0.7); F = mat("#FFB347", 0.4, 0, 0, 4)
    # Nose to +y.
    loft([(0.60, 0.02, 0.1, 0.16), (0.42, 0.10, 0.04, 0.24), (0.1, 0.17, 0, 0.32), (-0.2, 0.18, 0, 0.32), (-0.42, 0.13, 0.04, 0.26), (-0.48, 0.10, 0.06, 0.22)], W)
    for s in (-1, 1):
        me = bpy.data.meshes.new("w"); vs = [(s * 0.1, 0.12), (s * 0.54, -0.34), (s * 0.54, -0.5), (s * 0.38, -0.42), (s * 0.1, -0.36)]; n = len(vs); me.from_pydata([(x, y, 0.08) for x, y in vs] + [(x, y, 0.16) for x, y in vs], [], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); o = bpy.data.objects.new("w", me); bpy.context.scene.collection.objects.link(o); me.materials.append(B); m = o.modifiers.new("b", "BEVEL"); m.width = 0.025; m.segments = 3
        t = tube(s * 0.54, -0.28, 0.14, 0.035, 0.5, D); t.rotation_euler = (math.pi / 2, 0, 0); t = tube(s * 0.15, -0.44, 0.15, 0.075, 0.2, D, 0.09); t.rotation_euler = (math.pi / 2, 0, 0); ball(s * 0.15, -0.55, 0.15, 0.05, F, 16)
    ball(0, 0.14, 0.27, 0.12, G, 40, 0.85, 1.7, 0.7); save("ship")
for g in (0, 1, 2, 3, 4, 5, 6): town(g)
ruin(); gun(); ship()
for k, g in enumerate((4, 2, 5, 6)): meteor(f"rock{k}", g, 3 + k, k == 3)
for g in range(7): meteor(f"drift{g}", g, 11 + g, True)
