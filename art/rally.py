# Canyon Rally's cars, rocks and cactus, seen from straight above. Run: blender -b -P rally.py -- <full output folder>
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
def car(name, paint, dark, kind):
    fresh(1.1, 1.7, 180); P = mat(paint, 0.28, 1); D = mat(dark, 0.4, 0.6); G = mat("#0E1626", 0.08, 1); T = mat("#15151B", 0.8); W = mat("#FFF3C8", 0.2, 0, 0, 2.2); R = mat("#FF2B3C", 0.3, 0, 0, 1.6); C = mat("#C9D2DE", 0.25, 0, 1)
    for sx in (-1, 1):
        for y in (0.42, -0.42): box(sx * 0.365, y, 0.12, 0.13, 0.27, 0.24, T, 0.04)
    if kind == "truck":
        loft([(0.70, 0.30, 0.1, 0.30), (0.62, 0.37, 0.1, 0.40), (0.25, 0.38, 0.1, 0.46), (-0.1, 0.38, 0.1, 0.44), (-0.7, 0.37, 0.1, 0.42), (-0.72, 0.36, 0.1, 0.40)], P)
        box(0, 0.08, 0.52, 0.60, 0.42, 0.22, G, 0.07, 0.84); box(0, 0.05, 0.63, 0.48, 0.26, 0.05, P, 0.03)
        box(0, -0.42, 0.47, 0.56, 0.48, 0.1, mat("#20242E", 0.8), 0.03)
        for k in range(5): box(0, -0.24 - k * 0.09, 0.54, 0.50, 0.025, 0.03, D, 0.01)
        box(-0.16, -0.5, 0.60, 0.2, 0.2, 0.16, mat("#B9803F", 0.7), 0.02); box(0.13, -0.38, 0.58, 0.17, 0.17, 0.13, mat("#9A6430", 0.7), 0.02)
    else:
        loft([(0.71, 0.24, 0.1, 0.24), (0.62, 0.345, 0.08, 0.32), (0.42, 0.39, 0.08, 0.37), (0.1, 0.365, 0.08, 0.40), (-0.2, 0.375, 0.08, 0.41), (-0.46, 0.40, 0.08, 0.41), (-0.64, 0.36, 0.1, 0.38), (-0.70, 0.28, 0.12, 0.30)], P)
        loft([(0.26, 0.24, 0.3, 0.36), (0.12, 0.30, 0.3, 0.50), (-0.05, 0.29, 0.3, 0.60), (-0.28, 0.285, 0.3, 0.59), (-0.44, 0.27, 0.3, 0.48), (-0.55, 0.22, 0.3, 0.38)], G)
        loft([(0.03, 0.18, 0.5, 0.585), (-0.03, 0.235, 0.5, 0.625), (-0.24, 0.23, 0.5, 0.62), (-0.31, 0.17, 0.5, 0.58)], P)
        for sx in (-1, 1): box(sx * 0.41, 0.17, 0.42, 0.09, 0.06, 0.06, P, 0.02); box(sx * 0.2, 0.40, 0.385, 0.035, 0.26, 0.02, D, 0.01)
        if kind == "racer":
            for sx in (-1, 1): box(sx * 0.055, 0.42, 0.40, 0.05, 0.42, 0.03, mat("#FFFFFF", 0.3, 1), 0.01); box(sx * 0.055, -0.14, 0.645, 0.05, 0.22, 0.03, mat("#FFFFFF", 0.3, 1), 0.01)
            box(0, -0.67, 0.56, 0.74, 0.12, 0.035, D, 0.015); [box(sx * 0.26, -0.64, 0.47, 0.035, 0.08, 0.16, D, 0.01) for sx in (-1, 1)]
            for sx in (-1, 1): box(sx * 0.12, -0.72, 0.2, 0.08, 0.05, 0.07, C, 0.02)
    for sx in (-1, 1): box(sx * 0.235, 0.655, 0.30, 0.14, 0.07, 0.07, W, 0.025); box(sx * 0.25, -0.675, 0.36, 0.17, 0.045, 0.07, R, 0.02)
    bpy.context.scene.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
def rock(name, seed):
    fresh(1.6, 1.6, 120); random.seed(seed); m = mat("#C4673A", 0.95); m2 = mat("#8E4224", 0.95)
    for k in range(4 if seed % 2 else 3):
        r = 0.42 if k == 0 else 0.14 + random.random() * 0.14; a = random.random() * 6.3; d = 0 if k == 0 else 0.46
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(math.cos(a) * d, math.sin(a) * d, r * 0.35)); o = bpy.context.object
        for v in o.data.vertices: v.co *= 0.78 + random.random() * 0.4; v.co.z = min(v.co.z * 1.1, r * 0.75)
        o.data.materials.append(m if k % 2 == 0 else m2)
    bpy.context.scene.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
def cactus(name):
    fresh(1.6, 1.6, 120); g = mat("#3F9A52", 0.6, 0.2); s = mat("#F6E9B0", 0.6); f = mat("#FF5FA2", 0.5)
    for (x, y, r, h) in ((0, 0, 0.34, 0.5), (0.36, -0.24, 0.2, 0.3), (-0.34, -0.2, 0.17, 0.25)):
        n = 24; bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=16, radius=r, location=(x, y, h)); o = bpy.context.object
        for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); k = 1 + 0.10 * math.cos(a * 10); v.co.x *= k; v.co.y *= k
        o.data.materials.append(g); bpy.ops.object.shade_smooth()
        for i in range(10):
            a = i / 10 * math.tau
            for q in (0.45, 0.75, 0.98): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.013, location=(x + math.cos(a) * r * q * 1.08, y + math.sin(a) * r * q * 1.08, h + r * math.sqrt(max(0, 1 - q * q)) + 0.01)); bpy.context.object.data.materials.append(s)
        for i in range(5): a = i / 5 * math.tau; bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=r * 0.16, location=(x + math.cos(a) * r * 0.16, y + math.sin(a) * r * 0.16, h + r)); bpy.context.object.data.materials.append(f)
    bpy.context.scene.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
car("me", "#1F6FE8", "#0C2F78", "racer")
for i, (p, d) in enumerate([("#17A565", "#0A4F31"), ("#E0304A", "#7A1024"), ("#8A4FE0", "#3F1E78"), ("#F2A81D", "#8A5505"), ("#F2F4F8", "#7A8496")]): car(f"car{i}", p, d, "truck" if i in (0, 3) else "coupe")
rock("rock0", 3); rock("rock1", 8); cactus("cactus")
