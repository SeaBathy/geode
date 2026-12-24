# The little worlds of Spot Three: ground, buildings, props, people and the things to find, seen from one corner.
# Our own models, made here in code. Run: blender -b -P spot.py -- <full output folder> <set> [names...]   (sets: things icons town fair sand snow west)
import bpy, sys, os, math, random, json
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
A = sys.argv[sys.argv.index("--") + 1:]; OUT, SET, ONLY = A[0], A[1], A[2:]
PX, EL = int(os.environ.get('SPOTPX', 96)), math.radians(30); PI = math.pi
SPEC = {}
def scene(units, zc=0.0, px=PX, samples=20, el=EL, shadow=True, yaw=45):
    s = reset(int(units * px), int(units * px), samples, 8, True); s.view_settings.view_transform = "Standard"; s.view_settings.look = "None"
    world("#BFD8FF", 0.62); d = 40; y = math.radians(yaw)
    cam(d * math.sin(y) * math.cos(el), -d * math.cos(y) * math.cos(el), zc + d * math.sin(el), (0, 0, zc), 50, units)
    l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); bpy.context.collection.objects.link(l); l.data.energy = 3.1; l.data.angle = 0.06; l.data.color = (1, 0.94, 0.82); l.rotation_euler = (Vector((0, 0, 0)) - Vector((-0.55, -1.0, 1.55))).to_track_quat("-Z", "Y").to_euler()
    if shadow: bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.is_shadow_catcher = True
def shoot(name, units, zc, f, perch=(), shadow=True):
    if ONLY and name not in ONLY: return
    scene(units, zc, shadow=shadow); f(); render(f"{OUT}/{SET}/{name}.png")
    SPEC[name] = dict(ax=units * PX / 2, ay=units * PX / 2 + zc * math.cos(EL) * PX, perch=[list(p) for p in perch])

# ---- building blocks ----
W = D = 3.0
def size(w, d):
    global W, D; W, D = w, d
def on(face, t, z, out, w, h, deep, m, r=0.02): return box(W / 2 + out, t, z, deep, w, h, m, r) if face == "x" else box(t, -D / 2 - out, z, w, deep, h, m, r)
GLASS = lambda lit=False: mat("#FFE39A", 0.2, 0, 0, 0.5) if lit else mat("#5FA9D6", 0.12, 0.1, 0, 0, 0.6)
def win(face, t, z, w=0.36, h=0.5, frame="#FFF8EA", lit=False, box_=None):
    on(face, t, z, 0.02, w + 0.12, h + 0.12, 0.06, mat(frame, 0.5)); on(face, t, z, 0.045, w, h, 0.05, GLASS(lit), 0.01); on(face, t, z, 0.07, 0.035, h, 0.03, mat(frame, 0.5), 0); on(face, t, z - h / 2 - 0.08, 0.06, w + 0.2, 0.06, 0.14, mat(frame, 0.5))
    if box_: on(face, t, z - h / 2 - 0.02, 0.12, w + 0.1, 0.12, 0.14, mat("#8A5A34", 0.7)); [ball(*((W / 2 + 0.13, t + k, z - h / 2 + 0.09) if face == "x" else (t + k, -D / 2 - 0.13, z - h / 2 + 0.09)), 0.07, mat(box_, 0.5)) for k in (-0.14, 0, 0.14)]
def wins(face, ts, zs, **k): [win(face, t, z, lit=((i * 3 + j * 5) % 7 == 2), **k) for i, t in enumerate(ts) for j, z in enumerate(zs)]
def door(face, t, col="#7A4526", h=0.95, w=0.5):
    on(face, t, h / 2, 0.02, w + 0.14, h + 0.1, 0.08, mat("#FFF8EA", 0.5)); on(face, t, h / 2, 0.06, w, h, 0.06, mat(col, 0.45)); on(face, t, h * 0.72, 0.085, w * 0.55, h * 0.3, 0.03, GLASS()); on(face, t, 0.05, 0.16, w + 0.3, 0.1, 0.34, mat("#B9B2A6", 0.8))
def awning(face, t, z, l, a, b="#FFFDF4", n=7, deep=0.55):
    for i in range(n):
        q = t - l / 2 + (i + 0.5) * l / n; m = mat(a if i % 2 == 0 else b, 0.6)
        if face == "x": box(W / 2 + deep / 2, q, z, deep, l / n, 0.05, m, 0.01, (0, 0.42, 0)); cyl(W / 2 + deep * 0.95, q, z - 0.16, l / n / 2, 0.05, m, (0, PI / 2, 0), 0, 20)
        else: box(q, -D / 2 - deep / 2, z, l / n, deep, 0.05, m, 0.01, (0.42, 0, 0)); cyl(q, -D / 2 - deep * 0.95, z - 0.16, l / n / 2, 0.05, m, (PI / 2, 0, 0), 0, 20)
def walls(h, col, z=0.0, rough=0.7): box(0, 0, z + h / 2, W, D, h, mat(col, rough), 0.04); z or box(0, 0, 0.09, W + 0.1, D + 0.1, 0.18, mat("#9A938A", 0.85), 0.03)
def slab(z, col, over=0.14, th=0.14): box(0, 0, z + th / 2, W + over * 2, D + over * 2, th, mat(col, 0.6), 0.04)
def flat(z, col="#E8E0D0", top="#9C958C"): box(0, 0, z + 0.12, W + 0.16, D + 0.16, 0.3, mat(col, 0.6), 0.04); box(0, 0, z + 0.2, W - 0.14, D - 0.14, 0.18, mat(top, 0.9), 0.01); box(-W * 0.22, D * 0.2, z + 0.42, 0.6, 0.5, 0.4, mat("#C9C4BA", 0.6), 0.03)
def gable(z, h, col, axis="x", over=0.24, snow=False):
    'A pitched roof with rows of tiles.'
    a, b = (W, D) if axis == "x" else (D, W); L, half = a + over * 2, b / 2 + over; s = math.hypot(half, h); t = math.atan2(h, half); n = 6; rot = 0 if axis == "x" else PI / 2
    me = [(-a / 2, -b / 2, 0), (-a / 2, b / 2, 0), (-a / 2, 0, h * (b / 2) / half), (a / 2, -b / 2, 0), (a / 2, b / 2, 0), (a / 2, 0, h * (b / 2) / half)]; g = bpy.data.meshes.new("g"); g.from_pydata(me, [], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (0, 3, 5, 2), (1, 2, 5, 4)]); o = bpy.data.objects.new("g", g); bpy.context.collection.objects.link(o); o.location = (0, 0, z); o.rotation_euler = (0, 0, rot); put(o, mat("#F4E9D2" if not snow else "#8A5A38", 0.7))
    for side in (-1, 1):
        for i in range(n):
            q = (i + 0.5) / n; y = side * half * (1 - q); zz = h * q + 0.05; c = Vector((0, y, zz)); c.rotate(__import__("mathutils").Euler((0, 0, rot))); dark = i % 2
            box(c.x, c.y, z + c.z, L, s / n + 0.05, 0.09, mat("#F6FBFF" if snow else col, 0.55 if not snow else 0.7, sheen=0.0, key=(col, snow, dark)), 0.03, ((t if side < 0 else -t), 0, rot) if axis == "x" else ((t if side < 0 else -t), 0, rot))
    p = Vector((0, 0, h + 0.08)); box(0, 0, z + p.z, L + 0.04, 0.16, 0.12, mat("#F6FBFF" if snow else dim(col), 0.6), 0.04, (0, 0, rot))
def dim(h, k=0.72): return "#" + "".join("%02X" % int(int(h[i:i+2], 16) * k) for i in (1, 3, 5))
def hip(z, h, col, over=0.24): cyl(0, 0, z + h / 2, (W / 2 + over) * math.sqrt(2), h, mat(col, 0.55), (0, 0, PI / 4), 0.03, 4, 0.05); box(0, 0, z + 0.03, W + over * 2, D + over * 2, 0.1, mat(dim(col), 0.6), 0.03)
def chimney(x, y, z, col="#A5523C"): box(x, y, z, 0.34, 0.34, 0.8, mat(col, 0.8), 0.02); box(x, y, z + 0.42, 0.44, 0.44, 0.1, mat("#D9D2C4", 0.7), 0.02)
def sign(face, t, z, w, h, col, deco="#FFF6DC", n=4): on(face, t, z, 0.07, w, h, 0.1, mat(col, 0.5), 0.05); [on(face, t + (i - (n - 1) / 2) * w * 0.8 / n, z, 0.13, w * 0.5 / n, h * 0.45, 0.04, mat(deco, 0.5), 0.02) for i in range(n)]
def flag(x, y, z, col, h=0.9): cyl(x, y, z + h / 2, 0.03, h, mat("#E8E4DA", 0.4)); poly([(0, 0), (0.55, 0.14), (0, 0.32)], 0, 0.03, mat(col, 0.6), 0, (PI / 2, 0, PI / 4), (x, y, z + h - 0.34))
def tree(x=0, y=0, s=1.0, col="#4FA64A", kind=0):
    cyl(x, y, 0.3 * s, 0.09 * s, 0.6 * s, mat("#7A5233", 0.85), r2=0.07 * s)
    if kind == 0:
        for i, (a, b, c, r) in enumerate(((0, 0, 1.05, 0.52), (0.28, -0.2, 0.86, 0.36), (-0.3, -0.12, 0.9, 0.36), (0.05, 0.28, 0.95, 0.36), (0.1, -0.12, 1.4, 0.34))): rock(x + a * s, y + b * s, c * s, r * s, mat(col if i % 2 else shine(col), 0.8), i + 2, 0.95)
    elif kind == 1: [cyl(x, y, (0.62 + i * 0.4) * s, (0.56 - i * 0.14) * s, 0.62 * s, mat(col if i % 2 else shine(col), 0.8), (0, 0, i), 0.02, 9, 0.03) for i in range(3)]
    else: ball(x, y, 1.15 * s, 0.32 * s, mat(col, 0.8), (1, 1, 2.1))
def shine(h, k=0.18): return "#" + "".join("%02X" % int(int(h[i:i+2], 16) * (1 - k) + 255 * k) for i in (1, 3, 5))
def person(i, x=0.0, y=0.0, hat=None):
    r = random.Random(i * 7 + 3); S = ["#F2C6A0", "#C98A5E", "#8A5636", "#FFDCC0"][i % 4]; C = ["#E2473C", "#2F7FD0", "#F2B233", "#3BA66A", "#9A54C4", "#F07FA6", "#2BB6B0", "#F58A3A"][i % 8]; P = ["#34466E", "#5A4636", "#6E7683", "#2F5B4A"][(i // 2) % 4]; H = ["#3A2418", "#D9A441", "#1E1A1C", "#A8502A"][(i * 3) % 4]
    for s in (-1, 1): cyl(x + s * 0.075, y, 0.14, 0.06, 0.28, mat(P, 0.8), b=0.02, v=20); c = cyl(x + s * 0.185, y - 0.02, 0.43, 0.045, 0.3, mat(C, 0.8), (0.3 * s, 0.25 * s, 0), 0.02, 20)
    cyl(x, y, 0.44, 0.17, 0.36, mat(C, 0.8), b=0.04, v=28, r2=0.12); ball(x, y, 0.77, 0.165, mat(S, 0.6)); ball(x, y + 0.03, 0.82, 0.17, mat(H, 0.7), (1, 1, 0.85))
    for s in (-1, 1): ball(x + s * 0.06, y - 0.15, 0.78, 0.022, mat("#1F1B24", 0.4))
    if hat: cyl(x, y, 0.92, 0.27, 0.03, mat(hat, 0.6)); cyl(x, y, 0.99, 0.15, 0.16, mat(hat, 0.6))
def car(col, kind=0):
    box(0, 0, 0.33, 1.5, 0.76, 0.34, mat(col, 0.22, 0.1, 0, 0, 0.8), 0.12); box(-0.08, 0, 0.62, 0.86 if not kind else 1.15, 0.66, 0.34, mat("#4C86A8" if not kind else shine(col), 0.12, 0.1, 0, 0, 0.8), 0.12); box(-0.08, 0, 0.8, 0.66 if not kind else 1.1, 0.6, 0.06, mat(col, 0.22, 0, 0, 0, 0.8), 0.03)
    if kind == 1: box(-0.08, -0.32, 0.62, 0.9, 0.06, 0.2, GLASS(), 0.02); box(0.5, 0, 0.62, 0.08, 0.5, 0.2, GLASS(), 0.02)
    for sx in (-0.46, 0.46):
        for sy in (-0.36, 0.36): cyl(sx, sy, 0.18, 0.18, 0.12, mat("#23242A", 0.7), (PI / 2, 0, 0)); cyl(sx, sy * 1.18, 0.18, 0.09, 0.03, mat("#D8DCE2", 0.3, 0.6), (PI / 2, 0, 0), 0)
    for sy in (-0.24, 0.24): ball(0.75, sy, 0.36, 0.07, mat("#FFF4C0", 0.2, 0, 0, 0.8))
def turned(f, a):
    def g():
        had = set(bpy.context.scene.objects); f(); e = bpy.data.objects.new("t", None); bpy.context.collection.objects.link(e); [setattr(o, "parent", e) for o in bpy.context.scene.objects if o not in had and o is not e]; e.rotation_euler = (0, 0, a)
    return g
def stall(a, b="#FFFDF4", goods=("#E2473C", "#F2B233", "#5DB04A")):
    size(1.5, 1.0); [cyl(x, y, 0.6, 0.04, 1.2, mat("#8A5A34", 0.7)) for x in (-0.7, 0.7) for y in (-0.45, 0.45)]; box(0, -0.1, 0.32, 1.5, 0.8, 0.55, mat("#B07A48", 0.7), 0.03)
    for i in range(6): box(-0.75 + (i + 0.5) * 0.27, 0, 1.28, 0.27, 1.3, 0.06, mat(a if i % 2 else b, 0.7), 0.02, (0.22, 0, 0))
    r = random.Random(5); [ball(-0.6 + i * 0.133, -0.3 + (i % 3) * 0.12, 0.66, 0.085, mat(goods[i // 4 % len(goods)], 0.4)) for i in range(10)]
def bench(): [box(0, y, 0.26, 1.0, 0.09, 0.05, mat("#B07A48", 0.6), 0.02) for y in (-0.14, -0.02, 0.1)]; [box(0, 0.2, z, 1.0, 0.05, 0.09, mat("#B07A48", 0.6), 0.02) for z in (0.42, 0.55)]; [box(x, 0.02, 0.13, 0.06, 0.4, 0.26, mat("#3A3F48", 0.4), 0.01) for x in (-0.4, 0.4)]
def lamp(): cyl(0, 0, 0.75, 0.035, 1.5, mat("#2F4A44", 0.4)); cyl(0, 0, 0.08, 0.1, 0.16, mat("#2F4A44", 0.4)); ball(0, 0, 1.58, 0.13, mat("#FFF0B8", 0.3, 0, 0, 0.9)); cyl(0, 0, 1.72, 0.14, 0.1, mat("#2F4A44", 0.4), r2=0.03)
def bush(c1="#5BB04E", dots=None): [rock(x, y, 0.2, r, mat(c1 if i % 2 else shine(c1), 0.85), i, 0.85) for i, (x, y, r) in enumerate(((0, 0, 0.32), (0.3, -0.08, 0.24), (-0.3, 0.05, 0.25)))]; dots and [ball(-0.35 + i * 0.1, -0.27 + (i % 3) * 0.08, 0.26 + (i % 4) * 0.07, 0.045, mat(dots, 0.5)) for i in range(8)]
def barrel(col="#9A6238"): cyl(0, 0, 0.32, 0.25, 0.62, mat(col, 0.7), b=0.07); [ring(0, 0, z, 0.25, 0.025, mat("#4A4D55", 0.4, 0.7)) for z in (0.16, 0.48)]
def crate(col="#B98249"): box(0, 0, 0.28, 0.56, 0.56, 0.56, mat(col, 0.75), 0.02); [box(x, y, 0.28, 0.08, 0.08, 0.6, mat(dim(col), 0.75), 0.01) for x in (-0.27, 0.27) for y in (-0.27, 0.27)]; [box(0, -0.285, z, 0.56, 0.04, 0.07, mat(dim(col), 0.75), 0) for z in (0.06, 0.5)]; [box(0.285, 0, z, 0.04, 0.56, 0.07, mat(dim(col), 0.75), 0) for z in (0.06, 0.5)]
def fence(col="#FFFFFF"): [box(x, 0, 0.26, 0.09, 0.05, 0.52, mat(col, 0.6), 0.02) for x in (-0.6, -0.36, -0.12, 0.12, 0.36, 0.6)]; [box(0, 0, z, 1.4, 0.04, 0.07, mat(col, 0.6), 0.01) for z in (0.16, 0.38)]
def snowcap(z): box(0, 0, z, W + 0.2, D + 0.2, 0.16, mat("#F6FBFF", 0.7), 0.07)

# ---- things to find ----
B = "#1F1B24"
def eyes(x, y, z, r=0.05, gap=0.1): [ball(x + s * gap, y, z, r, mat(B, 0.15, 0, 0, 0, 0.8)) for s in (-1, 1)]; [ball(x + s * gap - r * 0.3, y - r * 0.8, z + r * 0.35, r * 0.35, mat("#FFFFFF", 0.3, 0, 0, 0.6)) for s in (-1, 1)]
def g(c, coat=0.7, rough=0.3): return mat(c, rough, 0, 0, 0, coat)
def shape(pts, th, m, z=0.0, b=0.06): return poly(pts, -th / 2, th, m, b, (PI / 2, 0, 0), (0, 0, z))
T = {}
def thing(f): T[f.__name__] = f; return f
@thing
def pumpkin():
    for i in range(9): a = i / 9 * math.tau; ball(math.cos(a) * 0.2, math.sin(a) * 0.2, 0.38, 0.3, g("#F2801E" if i % 2 else "#E56A12"), (1, 1, 1.12))
    curve([(0, 0, 0.6), (0.02, 0, 0.78), (0.13, 0, 0.86)], 0.055, g("#5B8A3A"))
@thing
def duck(): ball(0, 0.05, 0.3, 0.36, g("#FFCB2E"), (1.05, 1.25, 0.82)); ball(0, -0.2, 0.7, 0.25, g("#FFCB2E")); ball(0, -0.47, 0.66, 0.12, g("#F5801F"), (1.2, 1, 0.45)); eyes(0, -0.4, 0.78, 0.045, 0.11); [ball(s * 0.34, 0.08, 0.36, 0.2, g("#FFD95A"), (0.4, 1.1, 0.75)) for s in (-1, 1)]
@thing
def heart(): shape([(0.5 * math.sin(t) ** 3 * 0.95, 0.42 + (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 33) for t in [i / 48 * math.tau for i in range(48)]], 0.26, g("#E62545"), 0.06, 0.11)
@thing
def star(): shape([(math.sin(i / 10 * math.tau) * (0.52 if i % 2 == 0 else 0.25), 0.5 + math.cos(i / 10 * math.tau) * (0.52 if i % 2 == 0 else 0.25)) for i in range(10)], 0.22, g("#FFC21F"), 0, 0.07)
@thing
def cupcake():
    cyl(0, 0, 0.2, 0.24, 0.4, g("#3FB5B0", 0.2, 0.6), r2=0.34, v=18); [ring(0, 0, z, r, 0.1, g("#FFA9C8", 0.4)) for z, r in ((0.44, 0.24), (0.58, 0.17), (0.7, 0.08))]; ball(0, 0, 0.46, 0.26, g("#FFA9C8", 0.4)); ball(0, 0, 0.88, 0.1, g("#D81F36"))
@thing
def icecream(): cyl(0, 0, 0.28, 0.05, 0.56, g("#D9953F", 0.1, 0.7), r2=0.24, v=16); ball(0, 0, 0.62, 0.27, g("#FFF1D0", 0.2, 0.6)); ball(0.02, 0, 0.9, 0.22, g("#8FD9B0", 0.2, 0.6)); ball(0.02, 0, 1.12, 0.07, g("#D81F36"))
@thing
def donut(): ring(0, 0, 0.42, 0.27, 0.16, g("#D9964E", 0.1, 0.6), (PI / 2 - 0.3, 0, 0)); ring(0, -0.045, 0.435, 0.27, 0.152, g("#F06FA5"), (PI / 2 - 0.3, 0, 0)); r = random.Random(2); [cyl(math.cos(a) * 0.27, -0.19, 0.42 + math.sin(a) * 0.27 + 0.05, 0.018, 0.09, g(c), (r.random() * 3, 1.5, r.random() * 3), 0, 10) for a, c in zip([i * 0.7 for i in range(9)], ["#FFFFFF", "#FFD83A", "#4FC3F0"] * 3)]
@thing
def teapot(): ball(0, 0, 0.34, 0.34, g("#3E7FD6"), (1, 1, 0.9)); cyl(0, 0, 0.63, 0.17, 0.06, g("#FFFFFF")); ball(0, 0, 0.72, 0.07, g("#FFC83A")); curve([(0.28, 0, 0.3), (0.45, 0, 0.42), (0.55, 0, 0.62)], 0.065, g("#3E7FD6")); curve([(-0.27, 0, 0.52), (-0.56, 0, 0.5), (-0.5, 0, 0.24), (-0.28, 0, 0.2)], 0.045, g("#FFFFFF")); [ball(math.sin(i * 1.05) * 0.33, -math.cos(i * 1.05) * 0.33, 0.34, 0.06, g("#FFFFFF"), (1, 1, 1)) for i in range(6)]
@thing
def mushroom(): cyl(0, 0, 0.22, 0.17, 0.44, g("#FFF4DE", 0.2, 0.6), r2=0.12); ball(0, 0, 0.42, 0.42, g("#DC2B2B"), (1, 1, 0.78)); cyl(0, 0, 0.28, 0.38, 0.1, g("#FFF4DE", 0, 0.8)); [ball(math.sin(a) * 0.38 * math.cos(e), -math.cos(a) * 0.38 * math.cos(e), 0.43 + math.sin(e) * 0.32, 0.075, g("#FFFFFF")) for a, e in ((0, 0.5), (1, 0.4), (-1, 0.45), (0.4, 1.1), (-0.6, 1.05), (2, 0.6), (-1.9, 0.6))]
@thing
def cactus(): cyl(0, 0, 0.15, 0.2, 0.3, g("#D9693A", 0.1, 0.7), r2=0.27); ball(0, 0, 0.6, 0.22, g("#3FA05A", 0.2, 0.5), (1, 1, 1.75)); curve([(0.18, 0, 0.5), (0.38, 0, 0.52), (0.4, 0, 0.8)], 0.085, g("#3FA05A", 0.2, 0.5)); curve([(-0.18, 0, 0.6), (-0.36, 0, 0.64), (-0.37, 0, 0.86)], 0.075, g("#3FA05A", 0.2, 0.5)); ball(0, 0, 1.0, 0.1, g("#FF6FA8"))
@thing
def ball_(): ball(0, 0, 0.4, 0.4, g("#FFFFFF")); [ball(*(Vector(d).normalized() * 0.31 + Vector((0, 0, 0.4))), 0.155, g(c)) for d, c in (((0, -1, 0.1), "#E2362F"), ((0.9, -0.5, 0.5), "#2F74D0"), ((-0.9, -0.5, 0.5), "#F6C02B"), ((0.2, -0.3, 1), "#35A85B"), ((0.6, -0.7, -0.6), "#F6C02B"), ((-0.6, -0.7, -0.6), "#2F74D0"))]
@thing
def gift(): box(0, 0, 0.32, 0.64, 0.64, 0.6, g("#8E4FD0"), 0.04, (0, 0, 0.5)); box(0, 0, 0.33, 0.16, 0.66, 0.62, g("#FFD23A"), 0.02, (0, 0, 0.5)); box(0, 0, 0.33, 0.66, 0.16, 0.62, g("#FFD23A"), 0.02, (0, 0, 0.5)); [ring(s * 0.15, 0, 0.74, 0.12, 0.05, g("#FFD23A"), (PI / 2, 0, s * 0.3)) for s in (-1, 1)]
@thing
def lantern(): cyl(0, 0, 0.08, 0.24, 0.14, g("#A3312B")); cyl(0, 0, 0.4, 0.2, 0.5, mat("#FFD777", 0.2, 0, 0, 1.2)); [cyl(math.cos(a) * 0.21, math.sin(a) * 0.21, 0.4, 0.025, 0.5, g("#A3312B")) for a in [i * PI / 3 for i in range(6)]]; cyl(0, 0, 0.74, 0.27, 0.2, g("#A3312B"), r2=0.08); ring(0, 0, 0.93, 0.1, 0.025, g("#A3312B"), (PI / 2, 0, 0))
@thing
def umbrella():
    n, m = 8, 6
    for i in range(n):
        vs, fs = [], []
        for j in range(m + 1):
            e = j / m * 1.35; r = 0.56 * math.sin(e); z = 0.52 + 0.5 * math.cos(e)
            for k in range(5): a = (i + k / 4) / n * math.tau; sag = 1 - 0.1 * math.sin(k / 4 * PI) * (j / m) ** 2; vs.append((math.cos(a) * r * sag, math.sin(a) * r * sag, z + 0.07 * math.sin(k / 4 * PI) * (j / m) ** 3))
        for j in range(m):
            for k in range(4): q = j * 5 + k; fs.append((q, q + 5, q + 6, q + 1))
        me = bpy.data.meshes.new("u"); me.from_pydata(vs, [], fs); me.polygons.foreach_set("use_smooth", [True] * len(fs)); o = bpy.data.objects.new("u", me); bpy.context.collection.objects.link(o); put(o, g("#F0453A" if i % 2 else "#FFF6E6", 0.4, 0.4))
    cyl(0, 0, 1.05, 0.03, 0.14, g("#6B4224")); curve([(0, 0, 1.0), (0, 0, 0.5), (0, 0, 0.12), (0.07, -0.02, 0.03), (0.16, -0.04, 0.06), (0.17, -0.04, 0.15)], 0.035, g("#6B4224"))
@thing
def tophat(): cyl(0, 0, 0.05, 0.5, 0.08, g("#262430", 0.3, 0.5)); cyl(0, 0, 0.38, 0.29, 0.62, g("#262430", 0.3, 0.5), r2=0.33); cyl(0, 0, 0.17, 0.305, 0.14, g("#E23B4E"))
@thing
def boot(): cyl(0, 0.1, 0.5, 0.2, 0.66, g("#E8B21E"), r2=0.23); ball(0, -0.14, 0.17, 0.22, g("#E8B21E"), (0.95, 1.55, 0.78)); box(0, -0.1, 0.04, 0.4, 0.74, 0.08, g("#7A4A1E"), 0.04); ring(0, 0.1, 0.82, 0.225, 0.035, g("#C98F0E"))
@thing
def clock(): cyl(0, 0, 0.44, 0.38, 0.2, g("#2BA7B8"), (PI / 2, 0, 0)); cyl(0, -0.1, 0.44, 0.31, 0.04, g("#FFFDF2"), (PI / 2, 0, 0)); box(0, -0.13, 0.53, 0.05, 0.03, 0.2, g(B), 0.01); box(0.07, -0.13, 0.44, 0.18, 0.03, 0.05, g(B), 0.01); [ball(s * 0.24, 0, 0.82, 0.14, g("#FFC83A")) for s in (-1, 1)]; [cyl(s * 0.2, 0, 0.07, 0.04, 0.16, g("#FFC83A"), (0, -s * 0.4, 0)) for s in (-1, 1)]
@thing
def camera_(): box(0, 0, 0.32, 0.84, 0.36, 0.54, g("#4A4F66"), 0.08); box(0, 0, 0.4, 0.86, 0.37, 0.18, g("#D9C7A0", 0.1, 0.6), 0.02); cyl(0, -0.24, 0.32, 0.2, 0.2, g("#23242E"), (PI / 2, 0, 0)); cyl(0, -0.35, 0.32, 0.13, 0.03, g("#66C7F0"), (PI / 2, 0, 0)); box(0.24, 0, 0.63, 0.2, 0.2, 0.1, g("#E23B3B"), 0.03); box(-0.12, 0, 0.64, 0.3, 0.24, 0.12, g("#4A4F66"), 0.04)
@thing
def fish(): ball(0, 0, 0.36, 0.34, g("#F5862A"), (1.25, 0.6, 0.95)); [ball(x, 0, 0.36, r, g("#FFFFFF"), (0.24, 0.635, 0.98)) for x, r in ((-0.12, 0.345), (0.16, 0.33))]; shape([(0.36, 0.36), (0.66, 0.64), (0.6, 0.36), (0.66, 0.08)], 0.1, g("#F5862A"), 0, 0.03); shape([(-0.1, 0.62), (0.12, 0.84), (0.2, 0.6)], 0.08, g("#E06A12"), 0, 0.03); ball(-0.28, -0.17, 0.44, 0.06, g(B))
@thing
def turtle(): ball(0, 0.05, 0.24, 0.4, g("#3C8F4E"), (1, 1.1, 0.75)); [ball(math.sin(a) * 0.26, 0.05 - math.cos(a) * 0.28, 0.43, 0.1, g("#8FD06A"), (1, 1, 0.5)) for a in [i * PI / 3 for i in range(6)]]; ball(0, 0.05, 0.53, 0.11, g("#8FD06A"), (1, 1, 0.4)); ball(0, -0.52, 0.34, 0.18, g("#A9DB7A")); eyes(0, -0.66, 0.4, 0.04, 0.08); [ball(sx * 0.32, sy, 0.09, 0.12, g("#A9DB7A")) for sx in (-1, 1) for sy in (-0.25, 0.32)]
@thing
def pig(): ball(0, 0.06, 0.38, 0.36, g("#FF9DB5"), (1, 1.15, 0.92)); ball(0, -0.32, 0.5, 0.26, g("#FF9DB5")); cyl(0, -0.58, 0.46, 0.11, 0.1, g("#F57A98"), (PI / 2, 0, 0)); [ball(s * 0.04, -0.64, 0.46, 0.025, g("#8A2F48")) for s in (-1, 1)]; eyes(0, -0.53, 0.6, 0.04, 0.12); [cyl(s * 0.17, -0.28, 0.75, 0.09, 0.16, g("#F57A98"), (0.3, s * 0.4, 0), 0.01, 12, 0.02) for s in (-1, 1)]; [cyl(sx * 0.2, sy, 0.08, 0.08, 0.18, g("#F57A98")) for sx in (-1, 1) for sy in (-0.18, 0.3)]
@thing
def snail(): curve([(-0.42, 0, 0.1), (0, 0, 0.08), (0.3, 0, 0.1), (0.42, 0, 0.38)], 0.1, g("#F0D08A")); [ring(-0.06, 0, 0.42, r, 0.1, g(c), (PI / 2, 0, 0)) for r, c in ((0.24, "#C9508A"), (0.09, "#F08AB8"))]; ball(-0.06, 0, 0.42, 0.26, g("#C9508A"), (1, 0.42, 1)); ball(0.42, 0, 0.42, 0.13, g("#F0D08A")); [(cyl(0.42 + s * 0.06, 0, 0.58, 0.018, 0.18, g("#F0D08A"), (0, s * 0.3, 0)), ball(0.42 + s * 0.09, 0, 0.68, 0.035, g(B))) for s in (-1, 1)]
@thing
def ladybird(): ball(0, 0.04, 0.24, 0.4, g("#E02A2A"), (1, 1.1, 0.78)); ball(0, -0.38, 0.24, 0.2, g(B)); box(0, 0.04, 0.4, 0.03, 0.84, 0.31, g(B), 0.01); [ball(sx * a, y, z, 0.075, g(B)) for sx in (-1, 1) for a, y, z in ((0.2, -0.13, 0.46), (0.23, 0.16, 0.45), (0.33, 0.02, 0.33))]; [ball(s * 0.09, -0.52, 0.32, 0.05, g("#FFFFFF")) for s in (-1, 1)]
@thing
def penguin(): ball(0, 0, 0.42, 0.33, g("#2B3350"), (1, 0.95, 1.25)); ball(0, -0.09, 0.38, 0.27, g("#FFFFFF"), (1, 0.98, 1.2)); ball(0, 0, 0.84, 0.25, g("#2B3350")); ball(0, -0.07, 0.8, 0.2, g("#FFFFFF"), (1.05, 1, 0.85)); eyes(0, -0.26, 0.86, 0.04, 0.09); cyl(0, -0.31, 0.77, 0.06, 0.14, g("#F59A23"), (PI / 2, 0, 0), 0, 14, 0.01); [ball(s * 0.13, -0.18, 0.05, 0.11, g("#F59A23"), (0.9, 1.3, 0.5)) for s in (-1, 1)]; [ball(s * 0.34, 0, 0.46, 0.12, g("#2B3350"), (0.45, 0.8, 1.9)) for s in (-1, 1)]
@thing
def whale(): ball(0, 0.05, 0.36, 0.42, g("#3F8FDC"), (1, 1.2, 0.86)); ball(0, -0.02, 0.26, 0.39, g("#DDF0FF"), (0.98, 1.2, 0.68)); eyes(0, -0.4, 0.4, 0.05, 0.22); [ball(s * 0.17, 0.6, 0.62, 0.17, g("#3F8FDC"), (1.2, 0.7, 0.45)) for s in (-1, 1)]; curve([(0, 0.45, 0.4), (0, 0.6, 0.6)], 0.09, g("#3F8FDC")); [curve([(0, 0, 0.72), (s * 0.05, 0, 0.92), (s * 0.18, 0, 0.94)], 0.035, g("#9FE0FF")) for s in (-1, 1)]
@thing
def bee(): ball(0, 0, 0.46, 0.33, g("#FFC823"), (1, 1.15, 0.95)); [ring(0, y, 0.46, r, 0.055, g(B), (PI / 2, 0, 0)) for y, r in ((-0.02, 0.31), (0.2, 0.26))]; eyes(0, -0.36, 0.52, 0.05, 0.12); [ball(s * 0.2, 0.05, 0.86, 0.19, g("#E4F6FF"), (0.75, 1, 0.3)) for s in (-1, 1)]; [curve([(s * 0.06, -0.28, 0.72), (s * 0.12, -0.36, 0.9)], 0.02, g(B)) for s in (-1, 1)]
@thing
def crown(): cyl(0, 0, 0.22, 0.36, 0.34, g("#F6B920")); [cyl(math.sin(a) * 0.32, -math.cos(a) * 0.32, 0.5, 0.13, 0.36, g("#F6B920"), (0, 0, a), 0.01, 4, 0.01) for a in [i * PI / 4 for i in range(8)]]; [ball(math.sin(a) * 0.33, -math.cos(a) * 0.33, 0.7, 0.05, g("#FFFFFF")) for a in [i * PI / 4 for i in range(8)]]; [ball(math.sin(a) * 0.36, -math.cos(a) * 0.36, 0.22, 0.07, g(c)) for a, c in ((0, "#E2263F"), (0.8, "#2F7FE0"), (-0.8, "#2FB56A"))]; ball(0, 0, 0.32, 0.33, g("#B32445", 0.1, 0.8))
@thing
def trophy(): cyl(0, 0, 0.07, 0.24, 0.14, g("#5B3A28")); cyl(0, 0, 0.24, 0.05, 0.24, g("#F6B920")); cyl(0, 0, 0.6, 0.12, 0.5, g("#F6B920"), r2=0.3); [ring(s * 0.3, 0, 0.64, 0.14, 0.035, g("#F6B920"), (PI / 2, 0, 0)) for s in (-1, 1)]; ball(0, -0.24, 0.62, 0.08, g("#E2263F"))
@thing
def bell(): cyl(0, 0, 0.42, 0.37, 0.56, g("#F2AE1C"), b=0.05, r2=0.2); ball(0, 0, 0.7, 0.2, g("#F2AE1C")); ring(0, 0, 0.16, 0.38, 0.05, g("#D98F0A")); ball(0, 0, 0.09, 0.1, g("#8A5A14")); curve([(-0.18, 0, 0.92), (0, 0, 1.0), (0.18, 0, 0.92)], 0.06, g("#D9304A")); ball(0, 0, 0.93, 0.08, g("#D9304A"))
@thing
def drum(): cyl(0, 0, 0.3, 0.37, 0.5, g("#2E63C8")); [cyl(0, 0, z, 0.4, 0.08, g("#FFC83A")) for z in (0.08, 0.53)]; cyl(0, 0, 0.57, 0.35, 0.03, g("#FFF7E6", 0.1, 0.6)); [curve([(math.sin(a) * 0.385, -math.cos(a) * 0.385, 0.5), (math.sin(a + 0.4) * 0.385, -math.cos(a + 0.4) * 0.385, 0.12)], 0.016, g("#FFFFFF")) for a in [i * 0.52 for i in range(12)]]; [curve([(-0.3, -0.1, 0.66 + s * 0.02), (0.36, 0.1 * s, 0.7)], 0.03, g("#D99A55")) for s in (-1, 1)]
@thing
def robot(): box(0, 0, 0.34, 0.5, 0.4, 0.42, g("#4BB8C4"), 0.07); box(0, 0, 0.77, 0.56, 0.44, 0.36, g("#7FD9E0"), 0.09); box(0, -0.21, 0.77, 0.42, 0.05, 0.2, g("#1F2E3E"), 0.04); [ball(s * 0.1, -0.24, 0.77, 0.05, mat("#FFE45A", 0.2, 0, 0, 1.4)) for s in (-1, 1)]; cyl(0, 0, 1.02, 0.02, 0.14, g("#555B68")); ball(0, 0, 1.12, 0.06, g("#F04A3A")); [box(s * 0.33, 0, 0.36, 0.12, 0.16, 0.34, g("#F2A93A"), 0.05) for s in (-1, 1)]; [box(s * 0.13, 0, 0.07, 0.17, 0.26, 0.14, g("#F2A93A"), 0.04) for s in (-1, 1)]; ball(0, -0.21, 0.36, 0.06, g("#F04A3A"))
@thing
def rocket(): ball(0, 0, 0.6, 0.25, g("#F4F6FA"), (1, 1, 1.9)); cyl(0, 0, 1.0, 0.16, 0.24, g("#E5342F"), b=0.0, r2=0.02); cyl(0, -0.22, 0.68, 0.1, 0.06, g("#FFC83A"), (PI / 2, 0, 0)); cyl(0, -0.25, 0.68, 0.07, 0.04, g("#58B8EE"), (PI / 2, 0, 0)); [box(math.sin(a) * 0.27, -math.cos(a) * 0.27, 0.24, 0.07, 0.24, 0.34, g("#E5342F"), 0.03, (0.35, 0, a)) for a in (0.6, 2.7, -1.5)]; cyl(0, 0, 0.1, 0.1, 0.2, mat("#FFB02E", 0.4, 0, 0, 1.5), r2=0.16)
@thing
def cat(): ball(0, 0.05, 0.32, 0.29, g("#F09A3C", 0.2, 0.6), (1, 1, 1.12)); ball(0, -0.1, 0.74, 0.27, g("#F09A3C", 0.2, 0.6), (1.1, 0.95, 0.92)); [cyl(s * 0.18, -0.06, 0.98, 0.1, 0.2, g("#F09A3C", 0.2, 0.6), (0, s * 0.2, 0), 0.01, 4, 0.01) for s in (-1, 1)]; ball(0, -0.32, 0.67, 0.1, g("#FFF3E0"), (1.3, 0.8, 0.8)); eyes(0, -0.34, 0.79, 0.045, 0.11); ball(0, -0.41, 0.71, 0.03, g("#E0607A")); curve([(0.2, 0.25, 0.1), (0.5, 0.2, 0.16), (0.52, 0.1, 0.5)], 0.06, g("#D97F22", 0.2, 0.6)); ball(0, -0.17, 0.28, 0.17, g("#FFF3E0", 0.1, 0.7), (1, 0.8, 1.2))
@thing
def owl(): ball(0, 0, 0.44, 0.36, g("#8A5CC0", 0.2, 0.6), (1, 0.9, 1.2)); ball(0, -0.14, 0.34, 0.25, g("#E4D2F6", 0.1, 0.7), (1, 0.9, 1.05)); [(ball(s * 0.15, -0.25, 0.66, 0.15, g("#FFFFFF"), (1, 0.6, 1)), ball(s * 0.14, -0.34, 0.66, 0.07, g(B))) for s in (-1, 1)]; cyl(0, -0.37, 0.55, 0.06, 0.12, g("#FFB02E"), (PI / 2 + 0.7, 0, 0), 0, 8, 0.01); [cyl(s * 0.2, 0, 0.88, 0.09, 0.2, g("#8A5CC0", 0.2, 0.6), (0, s * 0.35, 0), 0.01, 8, 0.01) for s in (-1, 1)]; [ball(s * 0.12, -0.2, 0.05, 0.08, g("#FFB02E")) for s in (-1, 1)]
@thing
def snowman_toy(): ball(0, 0, 0.26, 0.29, g("#FFFFFF", 0.2, 0.6)); ball(0, 0, 0.66, 0.21, g("#FFFFFF", 0.2, 0.6)); eyes(0, -0.19, 0.72, 0.03, 0.07); cyl(0, -0.25, 0.65, 0.035, 0.16, g("#F5801F"), (PI / 2, 0, 0), 0, 12, 0.005); ring(0, 0, 0.47, 0.17, 0.055, g("#D8303A", 0, 0.8)); cyl(0, 0, 0.84, 0.17, 0.03, g("#2E6E4A")); cyl(0, 0, 0.92, 0.11, 0.16, g("#2E6E4A"))
@thing
def chest(): box(0, 0, 0.22, 0.8, 0.52, 0.4, g("#9A5A2A", 0.3, 0.5), 0.03); c = cyl(0, 0, 0.42, 0.26, 0.8, g("#9A5A2A", 0.3, 0.5), (0, PI / 2, 0), 0.02); [cyl(x, 0, 0.42, 0.275, 0.08, g("#F2B52A"), (0, PI / 2, 0), 0.01) for x in (-0.3, 0.3)]; [box(x, 0, 0.21, 0.09, 0.55, 0.42, g("#F2B52A"), 0.01) for x in (-0.3, 0.3)]; box(0, -0.27, 0.4, 0.16, 0.06, 0.2, g("#F2B52A"), 0.03)
@thing
def anchor(): curve([(-0.42, 0, 0.42), (-0.3, 0, 0.18), (0, 0, 0.09), (0.3, 0, 0.18), (0.42, 0, 0.42)], 0.07, g("#2B5FA8")); cyl(0, 0, 0.48, 0.06, 0.76, g("#2B5FA8")); ring(0, 0, 0.95, 0.12, 0.045, g("#2B5FA8"), (PI / 2, 0, 0)); box(0, 0, 0.74, 0.46, 0.1, 0.09, g("#2B5FA8"), 0.03); [cyl(s * 0.42, 0, 0.47, 0.12, 0.18, g("#2B5FA8"), (0, s * 0.35, 0), 0.01, 4, 0.01) for s in (-1, 1)]; ring(0, 0, 0.36, 0.1, 0.035, g("#E8C48A", 0, 0.8), (0.3, 0, 0))
@thing
def crab(): ball(0, 0, 0.27, 0.32, g("#E8432E"), (1.2, 0.9, 0.72)); [(cyl(s * 0.1, -0.16, 0.54, 0.025, 0.16, g("#E8432E")), ball(s * 0.1, -0.17, 0.64, 0.06, g("#FFFFFF")), ball(s * 0.1, -0.22, 0.65, 0.03, g(B))) for s in (-1, 1)]; [(curve([(s * 0.34, -0.1, 0.3), (s * 0.5, -0.2, 0.4), (s * 0.5, -0.25, 0.56)], 0.05, g("#E8432E")), ball(s * 0.48, -0.26, 0.66, 0.13, g("#F05A40"), (0.8, 0.6, 1.1))) for s in (-1, 1)]; [curve([(s * 0.3, y, 0.2), (s * 0.5, y, 0.22), (s * 0.56, y, 0.03)], 0.035, g("#C93320")) for s in (-1, 1) for y in (0, 0.18)]
@thing
def balloon_toy(): ball(0, 0, 0.72, 0.33, g("#E2408E"), (1, 1, 1.18)); cyl(0, 0, 0.32, 0.07, 0.07, g("#E2408E"), r2=0.02); curve([(0, 0, 0.3), (0.06, 0, 0.18), (-0.04, 0, 0.04)], 0.014, g("#FFFFFF")); ball(-0.13, -0.24, 0.86, 0.07, g("#FFD0E6"), (1, 0.5, 1.4))
@thing
def guitar(): [ball(0, 0, z, r, g("#D9762A"), (1, 0.36, 1)) for z, r in ((0.27, 0.29), (0.56, 0.21))]; cyl(0, -0.1, 0.4, 0.09, 0.03, g("#3A1E10"), (PI / 2, 0, 0)); box(0, -0.06, 0.86, 0.09, 0.07, 0.52, g("#5B3218"), 0.02); box(0, -0.06, 1.17, 0.15, 0.07, 0.17, g("#5B3218"), 0.03); box(0, -0.115, 0.2, 0.18, 0.04, 0.05, g("#3A1E10"), 0.01)

# ---- ground ----
def tile(kind, base, line="#FFFFFF", edge="#C9C0B0", road="#6F747E", alt=False):
    def f():
        S = 4.12; box(0, 0, -0.1, S, S, 0.2, mat(base, 0.95), 0); r = random.Random(kind + ("b" if alt else ""))
        if kind.startswith("ground"): [cyl((r.random() - 0.5) * 3.6, (r.random() - 0.5) * 3.6, -0.004 + i * 0.0007, 0.05 + r.random() * 0.2, 0.02, mat(shine(base, 0.10) if i % 2 else dim(base, 0.93), 0.95), b=0, v=14) for i in range(26)]
        if kind == "plaza":
            for i in range(6):
                for j in range(6): box(-1.72 + i * 0.688, -1.72 + j * 0.688, 0.0, 0.66, 0.66, 0.03, mat(shine(base, 0.12) if (i + j) % 2 else dim(base, 0.95), 0.9), 0.01)
        if kind.startswith("road"):
            u, v = "u" in kind[4:], "v" in kind[4:]
            if u: box(0, 0, 0.004, S, 2.5, 0.01, mat(edge, 0.9), 0); box(0, 0, 0.012, S, 2.0, 0.012, mat(road, 0.95), 0)
            if v: box(0, 0, 0.005, 2.5, S, 0.01, mat(edge, 0.9), 0); box(0, 0, 0.013, 2.0, S, 0.012, mat(road, 0.95), 0)
            if u and v: box(0, 0, 0.014, 2.02, 2.02, 0.012, mat(road, 0.95), 0); [box(a * 1.45, -0.75 + i * 0.3, 0.02, 0.5, 0.15, 0.012, mat(line, 0.8), 0) for a in (-1, 1) for i in range(6)]; [box(-0.75 + i * 0.3, a * 1.45, 0.02, 0.15, 0.5, 0.012, mat(line, 0.8), 0) for a in (-1, 1) for i in range(6)]
            elif u: [box(-1.55 + i * 1.03, 0, 0.02, 0.5, 0.09, 0.01, mat(line, 0.8), 0) for i in range(4)]
            else: [box(0, -1.55 + i * 1.03, 0.02, 0.09, 0.5, 0.01, mat(line, 0.8), 0) for i in range(4)]
        if kind == "water": [curve([(x - 0.3, y, 0.0), (x, y + 0.07, 0.0), (x + 0.3, y, 0.0)], 0.02, mat("#FFFFFF", 0.6)) for x, y in [((r.random() - 0.5) * 3, (r.random() - 0.5) * 3) for _ in range(7)]]
    return f
def even(f):
    def h(): f(); [o.data.polygons.foreach_set("use_smooth", [False] * len(o.data.polygons)) for o in bpy.context.scene.objects if o.type == "MESH" and o.data.shape_keys is None]
    return h
def ground(cols):
    for k, a in cols.items(): shoot(k, 6.2, 0, even(tile(k.split(".")[0], *a, alt="." in k)), (), False)

# ---- worlds ----
TOP = lambda w, d, z: [(w * 0.3, -d * 0.3, z), (-w * 0.25, -d * 0.32, z), (w * 0.32, d * 0.25, z)]
def house(col, roof, axis="x", h=1.7, dcol="#7A4526", flowers="#F05A7A", snow=False):
    def f(): size(2.7, 2.5); walls(h, col); gable(h, 1.05, roof, axis, snow=snow); wins("y", (-0.75, 0.75), (1.0,), box_=flowers); door("y", 0, dcol); wins("x", (-0.6, 0.6), (1.0,), box_=flowers); chimney(-0.7, 0.5, h + 0.95); snow and box(-0.7, 0.5, h + 1.45, 0.46, 0.46, 0.1, mat("#F6FBFF", 0.7), 0.04)
    return f
def block(col, trim, floors=3, shop=None, sg="#2F4A66"):
    def f():
        size(2.9, 2.7); h = 0.95 * floors + 0.35; walls(h, col); zs = [1.75 + 0.95 * i for i in range(floors - 1)]; wins("y", (-0.95, 0, 0.95), zs, frame=trim); wins("x", (-0.85, 0, 0.85), zs, frame=trim); flat(h, trim); [on(f_, 0, 1.25, 0.04, (D if f_ == "x" else W) + 0.1, 0.1, 0.1, mat(trim, 0.6)) for f_ in "xy"]
        if shop: [on(f_, 0, 0.6, 0.02, 2.2, 0.8, 0.06, GLASS(f_ == "y")) for f_ in "xy"]; awning("y", 0, 1.24, 2.6, shop); awning("x", 0, 1.24, 2.4, shop); sign("y", 0, 1.52, 1.5, 0.3, sg)
        else: door("y", -0.9, sg); wins("y", (0.1, 0.95), (0.72,), frame=trim); wins("x", (-0.85, 0, 0.85), (0.72,), frame=trim)
    return f, [(0.9, -0.85, 0.95 * floors + 0.58), (-0.6, -0.9, 0.95 * floors + 0.58), (0.95, 0.7, 0.95 * floors + 0.58)]
def town():
    ground({"ground": ("#7FC05A",), "ground.b": ("#8CC765",), "plaza": ("#D9C9AE",), "roadu": ("#7FC05A",), "roadv": ("#7FC05A",), "roaduv": ("#7FC05A",)})
    shoot("house0", 7, 1.2, house("#FBE3B4", "#D2553C")); shoot("house1", 7, 1.2, house("#CFE6F2", "#3F78B8", "y", dcol="#C8442E", flowers="#FFC93A")); shoot("house2", 7, 1.2, house("#F7C9C0", "#4F8A5B", "x", dcol="#3B5E8C", flowers="#FFFFFF"))
    for i, (c, t, n, s, q) in enumerate((("#E39A6B", "#FFF3DC", 3, "#D8443A", "#7A2E24"), ("#8FB8C9", "#F7FBFF", 4, "#2F9E8F", "#1F5E66"), ("#F0CE6E", "#FFFFFF", 3, None, "#3D6E9E"), ("#C98A9B", "#FFF1EC", 4, "#F2B233", "#6A3350"))): f, p = block(c, t, n, s, q); shoot(f"block{i}", 8.5, 1.9, f, p)
    def school(): size(3.2, 2.6); walls(1.9, "#D9694E"); hip(1.9, 1.0, "#5B6E86"); wins("y", (-1.2, -0.6, 0.6, 1.2), (1.15,)); door("y", 0, "#2F6E9E", 1.05, 0.6); wins("x", (-0.8, 0, 0.8), (1.15,)); box(0, 0, 3.0, 0.8, 0.8, 1.2, mat("#FBF1DC", 0.6), 0.04); cyl(0, -0.41, 3.1, 0.28, 0.06, mat("#FFFFFF", 0.4), (PI / 2, 0, 0)); cyl(0.41, 0, 3.1, 0.28, 0.06, mat("#FFFFFF", 0.4), (0, PI / 2, 0)); box(0, -0.46, 3.16, 0.04, 0.03, 0.2, mat(B, 0.4), 0); box(0.46, 0, 3.16, 0.03, 0.04, 0.2, mat(B, 0.4), 0); cyl(0, 0, 3.85, 0.66, 0.6, mat("#5B6E86", 0.5), (0, 0, PI / 4), 0.02, 4, 0.03)
    shoot("school", 8.5, 1.9, school)
    def fountain(): cyl(0, 0, 0.18, 1.45, 0.36, mat("#E4DCCB", 0.7), b=0.06); cyl(0, 0, 0.33, 1.25, 0.1, mat("#58BDE6", 0.08, 0.1, 0, 0.1, 1)); cyl(0, 0, 0.7, 0.16, 0.8, mat("#E4DCCB", 0.7)); cyl(0, 0, 1.05, 0.2, 0.18, mat("#E4DCCB", 0.7), r2=0.62); cyl(0, 0, 1.13, 0.54, 0.06, mat("#58BDE6", 0.08, 0.1, 0, 0.1, 1)); ball(0, 0, 1.45, 0.16, mat("#F2C24E", 0.2, 0.8)); [curve([(math.cos(a) * 0.5, math.sin(a) * 0.5, 1.15), (math.cos(a) * 0.8, math.sin(a) * 0.8, 1.1), (math.cos(a) * 0.95, math.sin(a) * 0.95, 0.4)], 0.035, mat("#C6EEFF", 0.1, 0, 0, 0.3, 1)) for a in [i * PI / 4 for i in range(8)]]
    shoot("fountain", 6, 0.6, fountain)
    def green(): size(2.8, 2.2); box(0, 0, 0.2, 2.8, 2.2, 0.4, mat("#B0603F", 0.8), 0.03); box(0, 0, 0.95, 2.7, 2.1, 1.1, mat("#A8E0E8", 0.08, 0, 0, 0.12, 1), 0.02); gm = "#F4FBFA"; [on(f_, t, 0.95, 0, 0.06, 1.1, 0.06, mat(gm, 0.4), 0) for f_ in "xy" for t in (-1.0, -0.5, 0, 0.5, 1.0)]; gable(1.5, 0.8, "#BFEBEF", "x", 0.08); [ball(-1 + i * 0.5, -1.35, 0.2, 0.16, mat(("#F05A7A", "#FFC93A", "#FFFFFF")[i % 3], 0.6)) for i in range(5)]
    shoot("greenhouse", 7, 1, green)
    def play(): box(0, 0, 0.03, 3, 3, 0.06, mat("#E8C987", 0.95), 0.05); [cyl(x, y, 0.7, 0.05, 1.4, mat("#E2473C", 0.4)) for x in (-1.2, -0.5) for y in (0.4, 1.1)]; box(-0.85, 0.75, 0.9, 0.8, 0.8, 0.08, mat("#F2B233", 0.5)); cyl(-0.85, 0.75, 1.65, 0.62, 0.5, mat("#2F7FD0", 0.5), (0, 0, PI / 4), 0.02, 4, 0.03); box(-0.85, -0.3, 0.46, 0.5, 1.5, 0.06, mat("#4FC3E8", 0.25, 0, 0, 0, 0.8), 0.02, (0.62, 0, 0)); [cyl(x, y, 0.6, 0.045, 1.3, mat("#3BA66A", 0.4), (0.25 if y > -0.6 else -0.25, 0, 0)) for x in (0.3, 1.4) for y in (-0.35, -0.95)]; cyl(0.85, -0.65, 1.2, 0.045, 1.2, mat("#3BA66A", 0.4), (0, PI / 2, 0)); [(box(x, -0.65, 0.4, 0.3, 0.18, 0.05, mat("#E2473C", 0.5), 0.02), cyl(x - 0.12, -0.65, 0.8, 0.012, 0.8, mat("#777777", 0.4)), cyl(x + 0.12, -0.65, 0.8, 0.012, 0.8, mat("#777777", 0.4))) for x in (0.6, 1.1)]; ring(0.9, 0.9, 0.12, 0.4, 0.1, mat("#9A54C4", 0.5))
    shoot("playground", 7, 0.7, play)
    props({"tree0": (3, .8, lambda: tree()), "tree1": (3, .8, lambda: tree(col="#6DB23C", kind=1)), "tree2": (3.4, 1, lambda: tree(col="#3E8F52", kind=2)), "blossom": (3, .8, lambda: tree(col="#F4A3BE")), "bush": (2, .2, lambda: bush()), "roses": (2, .2, lambda: bush("#4FA24A", "#F0476A")), "lamp": (3, .8, lamp), "bench": (2.4, .3, bench), "benchb": (2.4, .3, turned(bench, PI / 2)), "stall0": (3.4, .7, lambda: stall("#D8443A")), "stall1": (3.4, .7, turned(lambda: stall("#2F9E8F", goods=("#F5862A", "#F0CE3E", "#9A54C4")), PI / 2)), "postbox": (2, .4, lambda: (cyl(0, 0, .4, .17, .8, g("#D8302E")), ball(0, 0, .8, .18, g("#D8302E"), (1, 1, .6)), box(0, -.17, .62, .2, .03, .04, g(B), 0))), "fence": (2.4, .2, lambda: fence()), "fenceb": (2.4, .2, turned(lambda: fence(), PI / 2)), "bin": (2, .2, lambda: (cyl(0, 0, .28, .19, .56, g("#3F8A5C"), r2=.22), cyl(0, 0, .58, .24, .06, g("#2F6A46")))),
        "car0": (3, .3, lambda: car("#E23B3B")), "car1": (3, .3, turned(lambda: car("#F2B233"), PI / 2)), "car2": (3, .3, lambda: car("#3F8FDC", 1)), "car3": (3, .3, turned(lambda: car("#5DB04A", 1), -PI / 2)), "car4": (3, .3, turned(lambda: car("#FFFFFF"), PI))}); folk(8)
def folk(n, hats=(None,)): [shoot(f"folk{i}", 2, 0.4, turned(lambda i=i: person(i, hat=hats[i % len(hats)]), [0.8, 0, 1.6, 0.4, 3.5, 1.1, 0.2, 2.6][i % 8])) for i in range(n)]
def props(d): [shoot(k, u, z, f) for k, (u, z, f) in d.items()]

def fair():
    ground({"ground": ("#A8D468",), "ground.b": ("#B4DB78",), "plaza": ("#F2D9A6",), "roadu": ("#A8D468", "#F2D9A6", "#FFF3D6", "#EBC98E"), "roadv": ("#A8D468", "#F2D9A6", "#FFF3D6", "#EBC98E"), "roaduv": ("#A8D468", "#EBC98E", "#FFF3D6", "#EBC98E")})
    K = ["#E2473C", "#F2B233", "#3BA66A", "#2F7FD0", "#9A54C4", "#F07FA6"]
    def wheel():
        [cyl(s * 0.75, y, 1.15, 0.08, 2.5, mat("#F4F6FA", 0.4), (0, s * -0.55, 0)) for s in (-1, 1) for y in (-0.35, 0.35)]; [ring(0, y, 2.2, 1.55, 0.06, mat("#E2473C", 0.3), (PI / 2, 0, 0)) for y in (-0.25, 0.25)]; cyl(0, 0, 2.2, 0.18, 0.8, mat("#F2B233", 0.3), (PI / 2, 0, 0)); box(0, 0, 0.1, 2.6, 1.4, 0.2, mat("#7B5EA7", 0.6))
        for i in range(10): a = i / 10 * math.tau; [cyl(math.cos(a) * 0.78, y, 2.2 + math.sin(a) * 0.78, 0.025, 1.5, mat("#FFFFFF", 0.4), (0, PI / 2 - a, 0), 0) for y in (-0.25, 0.25)]; x, z = math.cos(a) * 1.55, 2.2 + math.sin(a) * 1.55; box(x, 0, z - 0.24, 0.42, 0.42, 0.22, mat(K[i % 6], 0.35), 0.06); cyl(x, 0, z + 0.06, 0.3, 0.14, mat(K[i % 6], 0.35), b=0.01, r2=0.05)
    shoot("wheel", 9, 2, wheel, [(0.9, -0.6, 0.2), (-0.9, -0.6, 0.2)])
    def carousel():
        cyl(0, 0, 0.12, 1.5, 0.24, mat("#7B5EA7", 0.5)); cyl(0, 0, 0.95, 0.28, 1.5, mat("#FFF1D0", 0.5)); [cyl(math.cos(a) * 1.2, math.sin(a) * 1.2, 0.95, 0.03, 1.5, mat("#F2C24E", 0.2, 0.8)) for a in [i * PI / 4 for i in range(8)]]
        for i in range(8): a = i * PI / 4; x, y = math.cos(a) * 1.2, math.sin(a) * 1.2; ball(x, y, 0.72, 0.17, mat(K[i % 6], 0.35), (1.5, 0.8, 0.9)); ball(x + 0.2, y, 0.95, 0.11, mat(K[i % 6], 0.35))
        n = 16
        for i in range(n): a = i / n * math.tau; b = (i + 1) / n * math.tau; me = bpy.data.meshes.new("c"); me.from_pydata([(0, 0, 2.6), (math.cos(a) * 1.65, math.sin(a) * 1.65, 1.75), (math.cos(b) * 1.65, math.sin(b) * 1.65, 1.75)], [], [(0, 1, 2)]); o = bpy.data.objects.new("c", me); bpy.context.collection.objects.link(o); put(o, mat("#E2473C" if i % 2 else "#FFF7E6", 0.5)); ball(math.cos(a) * 1.65, math.sin(a) * 1.65, 1.72, 0.08, mat("#F2C24E", 0.2, 0.5))
        ball(0, 0, 2.68, 0.14, mat("#F2C24E", 0.2, 0.5)); flag(0, 0, 2.7, "#2F7FD0", 0.7)
    shoot("carousel", 7.5, 1.3, carousel)
    def tent(a, b):
        def f():
            n = 16
            for i in range(n):
                p, q = i / n * math.tau, (i + 1) / n * math.tau; R = 1.6; me = bpy.data.meshes.new("t"); me.from_pydata([(0, 0, 2.9), (math.cos(p) * R, math.sin(p) * R, 1.4), (math.cos(q) * R, math.sin(q) * R, 1.4), (math.cos(q) * R, math.sin(q) * R, 0), (math.cos(p) * R, math.sin(p) * R, 0)], [], [(0, 1, 2), (1, 4, 3, 2)]); o = bpy.data.objects.new("t", me); bpy.context.collection.objects.link(o); put(o, mat(a if i % 2 else b, 0.6))
            ring(0, 0, 1.4, 1.62, 0.07, mat("#F2C24E", 0.3, 0.4)); flag(0, 0, 2.85, a, 0.8); box(1.08, -1.08, 0.5, 0.1, 0.9, 1.0, mat("#4A2A4E", 0.8), 0.05, (0, 0, -PI / 4))
        return f
    shoot("tent0", 8, 1.5, tent("#D8303A", "#FFF7E6")); shoot("tent1", 8, 1.5, tent("#2F6FC8", "#FFE9A8"))
    def coaster():
        P = [(-1.6, 0.9, 0.5), (-0.8, 0.9, 2.2), (0.2, 0.9, 0.7), (1.0, 0.8, 1.7), (1.5, 0, 1.2), (1.0, -0.9, 0.6), (0, -1.0, 1.1), (-1.0, -0.9, 0.5), (-1.7, 0, 0.4)]
        for d in (0, 0.0): curve(P, 0.07, mat("#E2473C", 0.3), True)
        curve([(x * 0.9, y * 0.86, z) for x, y, z in P], 0.07, mat("#E2473C", 0.3), True); [cyl(x * 0.95, y * 0.93, z / 2, 0.05, z, mat("#FFFFFF", 0.5)) for x, y, z in P]; [box(x, y, z, 0.42, 0.34, 0.26, mat(c, 0.3, 0, 0, 0, 0.8), 0.06, (0, r, 0)) for x, y, z, r, c in ((-0.35, -0.95, 1.12, 0.1, "#2F7FD0"), (0.12, -0.96, 1.22, 0.2, "#F2B233"), (0.55, -0.92, 1.02, 0.45, "#3BA66A"))]
    shoot("coaster", 8, 1, coaster)
    def spook(): size(2.8, 2.5); walls(2.0, "#6B5A8E"); gable(2.0, 1.2, "#3B3358", "y"); wins("x", (-0.7, 0.7), (1.25,), frame="#3B3358"); on("y", 0, 0.6, 0.03, 0.9, 1.1, 0.06, mat("#231A33", 0.8), 0.05); win("y", -0.85, 1.3, frame="#3B3358", lit=True); win("y", 0.85, 1.3, frame="#3B3358", lit=True); ball(0, -1.4, 1.65, 0.3, mat("#FFFFFF", 0.4), (1, 0.6, 1)); eyes(0, -1.56, 1.68, 0.07, 0.11)
    shoot("spook", 7.5, 1.4, spook)
    def cups(): cyl(0, 0, 0.1, 1.55, 0.2, mat("#F07FA6", 0.5)); [(cyl(math.cos(a) * r, math.sin(a) * r, 0.42, 0.3, 0.42, mat(K[i], 0.3, 0, 0, 0, 0.8), r2=0.44), cyl(math.cos(a) * r, math.sin(a) * r, 0.62, 0.38, 0.04, mat("#FFF7E6", 0.6)), ring(math.cos(a) * r + 0.46, math.sin(a) * r, 0.45, 0.13, 0.04, mat(K[i], 0.3), (PI / 2, 0, 0))) for i, (a, r) in enumerate([(j * math.tau / 5, 0.95) for j in range(5)])]; ball(0, 0, 0.45, 0.3, mat("#FFF7E6", 0.3)); cyl(0, 0, 0.8, 0.06, 0.4, mat("#F2C24E", 0.3))
    shoot("cups", 6.5, 0.4, cups)
    def gate(): [(box(x, 0, 1.1, 0.6, 0.6, 2.2, mat("#F2B233", 0.5), 0.05), cyl(x, 0, 2.55, 0.52, 0.7, mat("#E2473C", 0.5), b=0.02, r2=0.03), flag(x, 0, 2.8, K[3], 0.6)) for x in (-1.2, 1.2)]; box(0, 0, 1.95, 2.0, 0.35, 0.55, mat("#2F7FD0", 0.5), 0.08); [ball(-0.75 + i * 0.3, -0.2, 1.95, 0.09, mat("#FFF0B8", 0.3, 0, 0, 1.2)) for i in range(6)]
    shoot("gate", 7, 1.4, gate)
    def booth(a): size(1.7, 1.6); walls(1.5, "#FFF1D0"); hip(1.5, 0.9, a); on("y", 0, 0.95, 0.03, 1.1, 0.6, 0.06, mat("#4A3550", 0.7)); on("y", 0, 0.6, 0.14, 1.3, 0.1, 0.32, mat(a, 0.5)); awning("y", 0, 1.42, 1.5, a, deep=0.4); on("x", 0, 0.95, 0.03, 0.9, 0.6, 0.06, mat(a, 0.5)); ball(0, 0, 2.4, 0.14, mat("#F2C24E", 0.3))
    [shoot(f"booth{i}", 5.5, 1.1, lambda c=c: booth(c)) for i, c in enumerate(("#9A54C4", "#3BA66A"))]
    def balloons(): cyl(0, 0, .45, .02, .9, mat("#8A8F98", .4)); box(0, 0, .2, .5, .36, .3, g("#F2B233"), .05); r = random.Random(3); [(ball(x, y, z, .18, g(K[i % 6]), (1, 1, 1.15)), curve([(x, y, z - .2), (0, 0, .8)], .006, mat("#FFFFFF", .5))) for i, (x, y, z) in enumerate(((0, 0, 1.75), (.28, 0, 1.55), (-.28, .05, 1.52), (.05, -.27, 1.42), (.1, .27, 1.5), (-.22, -.2, 1.25), (.27, -.24, 1.22)))]
    def popcorn(): box(0, 0, .55, .7, .5, .6, mat("#FFF3C8", .2, 0, 0, .2, .8), .03); box(0, 0, .2, .74, .54, .24, g("#D8303A"), .03); hipm = cyl(0, 0, 1.0, .56, .3, g("#D8303A"), (0, 0, PI / 4), .02, 4, .1); [ball(-.25 + (i % 5) * .12, -.2 + (i // 5) * .14, .56, .08, mat("#FFF1B0", .7)) for i in range(15)]; [cyl(s * .3, -.3, .14, .14, .05, g("#F2C24E"), (PI / 2, 0, 0)) for s in (-1, 1)]
    props({"balloons": (3.6, 1, balloons), "popcorn": (2.6, .5, popcorn), "tree0": (3, .8, lambda: tree(col="#5BB04E")), "tree1": (3, .8, lambda: tree(col="#F2A0C0")), "bush": (2, .2, lambda: bush("#5BB04E", "#FFD23A")), "lamp": (3, .8, lamp), "bench": (2.4, .3, bench), "benchb": (2.4, .3, turned(bench, PI / 2)), "stall0": (3.4, .7, lambda: stall("#F07FA6", goods=("#FFFFFF", "#F07FA6", "#8FD9F0"))), "stall1": (3.4, .7, turned(lambda: stall("#2F7FD0", goods=("#F2B233", "#E2473C", "#FFFFFF")), PI / 2)), "flag0": (3, .7, lambda: flag(0, 0, 0, "#E2473C", 1.6)), "flag1": (3, .7, lambda: flag(0, 0, 0, "#2F7FD0", 1.4)), "fence": (2.4, .2, lambda: fence("#F2B233")), "fenceb": (2.4, .2, turned(lambda: fence("#F2B233"), PI / 2)), "bumper0": (2.4, .3, lambda: (box(0, 0, .22, 1, .7, .3, g("#9A54C4"), .14), ring(0, 0, .16, .42, .1, mat(B, .7)), box(-.15, 0, .5, .4, .5, .3, g("#FFFFFF"), .08), cyl(-.4, 0, .9, .02, 1.0, mat("#8A8F98", .4)))), "bumper1": (2.4, .3, turned(lambda: (box(0, 0, .22, 1, .7, .3, g("#3BA66A"), .14), box(-.15, 0, .5, .4, .5, .3, g("#FFFFFF"), .08), cyl(-.4, 0, .9, .02, 1.0, mat("#8A8F98", .4))), 2))}); folk(8, (None, "#E2473C", None, "#F2B233"))

def sand():
    ground({"ground": ("#EBCB8B",), "ground.b": ("#F0D398",), "plaza": ("#D9B57C",), "water": ("#39A9C9",), "roadu": ("#EBCB8B", "#DDB877", "#E3C284", "#D2A968"), "roadv": ("#EBCB8B", "#DDB877", "#E3C284", "#D2A968"), "roaduv": ("#EBCB8B", "#D2A968", "#E3C284", "#D2A968")})
    ST = "#E2BD7A"; DK = "#C79A5A"
    def pyramid(): [box(0, 0, 0.16 + i * 0.3, 3.4 - i * 0.36, 3.4 - i * 0.36, 0.32, mat(ST if i % 2 else shine(ST), 0.9), 0.03) for i in range(9)]; box(0, -1.62, 0.4, 0.7, 0.4, 0.8, mat(DK, 0.9), 0.03); box(0, -1.83, 0.33, 0.4, 0.05, 0.62, mat("#5A3A22", 0.9), 0.01); cyl(0, 0, 2.95, 0.4, 0.4, mat("#F2C24E", 0.2, 0.7), (0, 0, PI / 4), 0, 4, 0.01)
    shoot("pyramid", 8, 1.2, pyramid, [(1.35, -1.35, 0.62), (-0.9, -1.2, 0.95), (1.2, 0.6, 0.95)])
    def temple(): [box(0, 0, 0.1 + i * 0.16, 3.3 - i * 0.24, 2.9 - i * 0.24, 0.18, mat(shine(ST), 0.9), 0.02) for i in range(3)]; box(0, 0.2, 1.3, 2.2, 1.7, 1.9, mat(DK, 0.9), 0.03); [(cyl(x, y, 1.25, 0.17, 1.6, mat("#F0D9A8", 0.8)), box(x, y, 2.08, 0.46, 0.46, 0.14, mat("#3E8FA8", 0.7), 0.02), ring(x, y, 1.85, 0.17, 0.03, mat("#C9503A", 0.7))) for x, y in ((-1.2, -1.0), (-0.4, -1.0), (0.4, -1.0), (1.2, -1.0), (1.2, -0.2), (1.2, 0.6))]; box(0, -0.05, 2.32, 3.1, 2.6, 0.34, mat(ST, 0.8), 0.04); [box(-1.1 + i * 0.44, -1.37, 2.32, 0.2, 0.05, 0.2, mat(("#3E8FA8", "#C9503A")[i % 2], 0.6), 0) for i in range(6)]
    shoot("temple", 8, 1.2, temple, TOP(3, 2.6, 2.49))
    def cat_statue(): box(0, 0, 0.2, 1.5, 2.6, 0.4, mat(DK, 0.9), 0.03); box(0, 0.3, 0.72, 1.0, 1.7, 0.7, mat(ST, 0.85), 0.2); [box(s * 0.33, -0.8, 0.52, 0.28, 0.9, 0.26, mat(ST, 0.85), 0.1) for s in (-1, 1)]; ball(0, -0.42, 1.5, 0.46, mat(ST, 0.85), (1, 0.9, 1)); cyl(0, -0.3, 1.45, 0.62, 1.0, mat("#3E8FA8", 0.6), b=0.03, r2=0.4); ball(0, -0.62, 1.46, 0.36, mat(shine(ST), 0.8)); eyes(0, -0.93, 1.55, 0.05, 0.13); [cyl(s * 0.27, -0.35, 2.03, 0.14, 0.3, mat("#F2C24E", 0.4, 0.4), b=0.01, v=8, r2=0.02) for s in (-1, 1)]
    shoot("statue", 7, 1, turned(cat_statue, PI / 5))
    def mud(col, h, dome):
        def f(): size(2.4, 2.3); walls(h, col, 0.0, 0.95); [box(0, 0, h + 0.08, W + 0.06, D + 0.06, 0.24, mat(shine(col), 0.9), 0.04), box(0, 0, h + 0.14, W - 0.25, D - 0.25, 0.16, mat(dim(col, 0.85), 0.9), 0.02)]; wins("y", (-0.7, 0.7), (h - 0.5,), w=0.28, h=0.4, frame="#8A5A34"); door("y", 0, "#2F7F8F", 0.9, 0.5); wins("x", (-0.6, 0.5), (h - 0.5,), w=0.28, h=0.4, frame="#8A5A34"); [cyl(t, -D / 2 - 0.1, h - 0.12, 0.05, 0.3, mat("#8A5A34", 0.8), (PI / 2, 0, 0)) for t in (-0.9, -0.3, 0.3, 0.9)]; dome and ball(0, 0, h + 0.2, 0.85, mat(dome, 0.45), (1, 1, 0.85)); dome and ball(0, 0, h + 1.0, 0.1, mat("#F2C24E", 0.3, 0.6)); dome or awning("x", 0, 1.1, 1.6, "#D8583A", n=5)
        return f
    shoot("mud0", 7, 1.2, mud("#E8C48C", 1.7, None), TOP(2.2, 2.1, 1.88)); shoot("mud1", 7, 1.4, mud("#F2DDB4", 1.8, "#2F9EB0")); shoot("mud2", 7.5, 1.5, mud("#D9A56A", 2.6, None), TOP(2.2, 2.1, 2.78)); shoot("mud3", 7, 1.4, mud("#F7E8CB", 1.5, "#D8583A"))
    def obelisk(): box(0, 0, 0.2, 1.1, 1.1, 0.4, mat(DK, 0.9), 0.03); cyl(0, 0, 1.8, 0.42, 2.9, mat(ST, 0.85), (0, 0, PI / 4), 0.01, 4, 0.28); cyl(0, 0, 3.42, 0.29, 0.36, mat("#F2C24E", 0.2, 0.7), (0, 0, PI / 4), 0, 4, 0.01); [box(0, -0.285 + i * 0.012, 0.8 + i * 0.42, 0.2, 0.05, 0.2, mat(DK, 0.9), 0.02) for i in range(5)]
    shoot("obelisk", 7, 1.6, obelisk)
    def ruin(): box(0, 0, 0.08, 3, 2.6, 0.16, mat(shine(ST), 0.9), 0.03); [cyl(x, y, h / 2, 0.2, h, mat("#F0D9A8", 0.85), v=20) for x, y, h in ((-1.1, 0.9, 1.9), (-0.2, 0.9, 1.4), (0.8, 0.9, 0.7), (-1.1, 0, 1.0), (1.1, -0.1, 1.6))]; cyl(0.2, -0.6, 0.35, 0.2, 1.4, mat("#F0D9A8", 0.85), (0, PI / 2, 0.4), v=20); box(-0.65, 0.9, 1.75, 1.3, 0.4, 0.24, mat(ST, 0.9), 0.04, (0, 0.24, 0)); [rock(x, y, 0.15, 0.2, mat(DK, 0.9), i) for i, (x, y) in enumerate(((-0.6, -0.8), (1.0, -0.9), (0.3, 0.3)))]
    shoot("ruin", 6.5, 0.7, ruin)
    def palm(s=1): curve([(0, 0, 0), (0.08, 0, 0.7), (0.24, 0, 1.4), (0.36, 0, 1.9)], 0.09, mat("#A8743F", 0.85)); [curve([(0.36, 0, 1.92), (0.36 + math.cos(a) * 0.4, math.sin(a) * 0.4, 2.1), (0.36 + math.cos(a) * 0.85, math.sin(a) * 0.85, 1.65)], 0.075, mat("#4FA04A" if i % 2 else "#6BB84F", 0.7)) for i, a in enumerate([j * math.tau / 9 for j in range(9)])]; [ball(0.36 + math.cos(a) * 0.12, math.sin(a) * 0.12, 1.8, 0.09, mat("#8A5A2A", 0.6)) for a in (4, 5.2, 6.2)]
    def camel(): ball(0, 0, .72, .34, mat("#D9A05A", .8), (1.35, .8, .85)); [ball(x, 0, 1.02, .17, mat("#D9A05A", .8)) for x in (-.18, .2)]; [cyl(x, y, .25, .06, .55, mat("#C98F4A", .8)) for x in (-.3, .3) for y in (-.15, .15)]; curve([(.4, 0, .8), (.62, 0, .85), (.68, 0, 1.25)], .09, mat("#D9A05A", .8)); ball(.77, 0, 1.3, .14, mat("#D9A05A", .8), (1.4, .9, .9)); ball(.82, -.12, 1.35, .025, mat(B, .3)); box(0, 0, .93, .24, .62, .34, mat("#D8443A", .7), .06)
    def jars(): [(ball(x, y, z, r, mat(c, .6), (1, 1, 1.15)), cyl(x, y, z + r * 1.2, r * .5, .12, mat(c, .6))) for x, y, z, r, c in ((0, 0, .26, .25, "#C9643A"), (.4, -.1, .2, .18, "#3E8FA8"), (-.3, -.25, .17, .15, "#E8B25A"))]
    def well(): cyl(0, 0, .28, .55, .56, mat(DK, .9)); cyl(0, 0, .55, .42, .04, mat("#2F7F9E", .1, 0, 0, 0, 1)); [cyl(s * .48, 0, .8, .05, 1.2, mat("#8A5A34", .8)) for s in (-1, 1)]; size(.9, .8); gable(1.35, .35, "#D8583A", "x", .12)
    props({"palm": (4.4, 1.1, palm), "palmb": (4.4, 1.1, turned(palm, 2.4)), "camel": (3, .7, camel), "camelb": (3, .7, turned(camel, 2.6)), "jars": (2, .3, jars), "well": (3.2, .7, well), "stall0": (3.4, .7, lambda: stall("#D8583A", "#F7E3B0", ("#F5862A", "#C9302E", "#E8C23A"))), "stall1": (3.4, .7, turned(lambda: stall("#2F8FA0", "#F7E3B0", ("#8A4FB0", "#5DB04A", "#F2B233")), PI / 2)), "tree0": (2.4, .4, lambda: bush("#8FA850")), "bush": (2, .2, lambda: bush("#A8B45A", "#F07F4A")), "cactus": (2.4, .5, lambda: (ball(0, 0, .5, .2, mat("#4F9A58", .7), (1, 1, 2.5)), curve([(.1, 0, .4), (.4, 0, .45), (.42, 0, .85)], .09, mat("#4F9A58", .7)))), "rocks": (2.4, .2, lambda: [rock(x, y, r * .5, r, mat(("#D9B070", "#C99A58")[i % 2], .9), i) for i, (x, y, r) in enumerate(((0, 0, .36), (.42, -.1, .22), (-.3, -.25, .18)))]), "crate": (2, .3, lambda: crate("#C9935A")), "tentb": (4, .7, lambda: (cyl(0, 0, .65, 1.1, 1.3, mat("#F2E3C0", .7), (0, 0, PI / 4), .02, 4, .05), box(.02, -.72, .35, .5, .08, .7, mat("#8A3A2A", .8), .05, (-.55, 0, 0)))), "flag0": (3, .7, lambda: flag(0, 0, 0, "#D8583A", 1.6))}); folk(8, ("#F7E3B0", None, "#D8583A", "#FFFFFF"))

def snow():
    I = "#F2F8FF"; ground({"ground": ("#E6F1FB",), "ground.b": ("#EEF6FD",), "plaza": ("#CFE0EE",), "water": ("#8FD0EE",), "roadu": ("#E6F1FB", "#CFE0EE", "#DCE8F2", "#C3D5E4"), "roadv": ("#E6F1FB", "#CFE0EE", "#DCE8F2", "#C3D5E4"), "roaduv": ("#E6F1FB", "#C3D5E4", "#DCE8F2", "#C3D5E4")})
    shoot("cabin0", 7, 1.2, house("#B5733F", "#FFFFFF", "x", dcol="#2F6E4A", flowers="#D8303A", snow=True)); shoot("cabin1", 7, 1.2, house("#8F4F38", "#FFFFFF", "y", dcol="#E8B23A", flowers="#FFFFFF", snow=True)); shoot("cabin2", 7, 1.2, house("#4F7F9E", "#FFFFFF", "x", dcol="#D8443A", flowers="#FFD23A", snow=True))
    def lodge(): size(3.2, 2.6); walls(2.4, "#A0683C"); gable(2.4, 1.4, "#FFFFFF", "x", 0.34, True); wins("y", (-1.1, 0, 1.1), (1.85,), box_="#D8303A"); wins("y", (-1.1, 1.1), (0.8,)); door("y", 0, "#D8443A", 1.0, 0.6); wins("x", (-0.7, 0.7), (0.8, 1.85)); on("y", 0, 1.32, 0.2, 3.0, 0.08, 0.5, mat("#7A4A28", 0.7)); chimney(-0.9, 0.5, 3.5, "#8A8F98")
    shoot("lodge", 8, 1.6, lodge, [(0.8, -1.55, 1.38), (-0.8, -1.55, 1.38)])
    def igloo(): ball(0, 0, 0, 1.3, mat(I, 0.5, 0, 0, 0, 0.3)); [ring(0, 0, z, math.sqrt(1.69 - z * z), 0.02, mat("#B5D3EA", 0.6)) for z in (0.3, 0.6, 0.9)]; cyl(0.0, -1.2, 0.05, 0.6, 1.0, mat(I, 0.5), (PI / 2, 0, 0)); cyl(0, -1.71, 0.05, 0.42, 0.03, mat("#4A6A8A", 0.8), (PI / 2, 0, 0))
    shoot("igloo", 6.5, 0.4, igloo); shoot("igloob", 6.5, 0.4, turned(igloo, PI / 2))
    def rink(): box(0, 0, 0.05, 3.4, 3.0, 0.1, mat("#FFFFFF", 0.7), 0.05); box(0, 0, 0.1, 3.0, 2.6, 0.06, mat("#A6DDF5", 0.08, 0, 0, 0.05, 1), 0.2); [box(x, y, 0.28, w, d, 0.36, mat("#D8443A", 0.5), 0.04) for x, y, w, d in ((0, 1.45, 3.3, 0.1), (-1.65, 0, 0.1, 2.9))]; [person(i, x, y) for i, (x, y) in enumerate(((-0.7, 0.4), (0.6, -0.4), (0.9, 0.7)))]
    shoot("rink", 7, 0.4, rink)
    def radio(): size(2.2, 2.2); walls(1.1, "#D8443A"); snowcap(1.16); wins("y", (-0.6,), (0.65,)); door("y", 0.35, "#FFFFFF", 0.85); wins("x", (-0.5, 0.5), (0.65,)); cyl(-0.3, 0.3, 1.5, 0.12, 0.7, mat("#C9D2DA", 0.4)); ball(-0.3, 0.3, 2.0, 0.55, mat("#FFFFFF", 0.4)); [ring(-0.3, 0.3, 2.0 + z, math.sqrt(0.3025 - z * z), 0.015, mat("#9FB2C2", 0.5)) for z in (-0.25, 0, 0.25)]; cyl(0.7, -0.6, 1.9, 0.03, 1.5, mat("#8A8F98", 0.4)); ball(0.7, -0.6, 2.7, 0.07, mat("#FF4A3A", 0.3, 0, 0, 1.5))
    shoot("radio", 7, 1.2, radio)
    def light(): [cyl(0, 0, 0.35 + i * 0.62, 0.62 - i * 0.05, 0.63, mat("#D8443A" if i % 2 else "#FFFFFF", 0.5), b=0.01, r2=0.57 - i * 0.05) for i in range(5)]; cyl(0, 0, 3.2, 0.55, 0.1, mat("#3A4658", 0.5)); cyl(0, 0, 3.48, 0.28, 0.46, mat("#FFF0B0", 0.2, 0, 0, 1.4)); cyl(0, 0, 3.88, 0.42, 0.36, mat("#D8443A", 0.5), r2=0.04); [rock(math.cos(a) * 0.8, math.sin(a) * 0.8, 0.12, 0.3, mat(I, 0.8), i) for i, a in enumerate((3.5, 4.6, 5.6, 0.4))]
    shoot("lighthouse", 8, 1.9, light)
    def ship(): poly([(-1.5, -0.5), (0.9, -0.6), (1.7, 0), (0.9, 0.6), (-1.5, 0.5)], 0, 0.7, mat("#2F5F9E", 0.4), 0.08); box(-0.1, 0, 0.72, 2.8, 0.95, 0.08, mat("#C99A62", 0.7), 0.02); box(-0.5, 0, 1.1, 1.1, 0.7, 0.7, mat("#FFFFFF", 0.5), 0.05); cyl(-0.5, 0, 1.7, 0.2, 0.6, mat("#D8443A", 0.5)); [cyl(-0.8 + i * 0.32, -0.36, 1.15, 0.09, 0.04, GLASS(), (PI / 2, 0, 0)) for i in range(3)]; cyl(0.9, 0, 1.3, 0.03, 1.2, mat("#8A8F98", 0.4))
    shoot("ship", 7, 0.8, ship)
    def pine(s=1.0): cyl(0, 0, .2 * s, .09 * s, .4 * s, mat("#6E4A2E", .85)); [(cyl(0, 0, (.62 + i * .42) * s, (.62 - i * .15) * s, .6 * s, mat("#2F7F62", .8), (0, 0, i), .02, 10, .04), cyl(0, 0, (.72 + i * .42) * s, (.5 - i * .13) * s, .46 * s, mat(I, .7), (0, 0, i + .3), .02, 10, .02)) for i in range(3)]
    def snowman(): [ball(0, 0, z, r, mat(I, .7)) for z, r in ((.32, .36), (.82, .26), (1.2, .19))]; eyes(0, -.17, 1.25, .03, .07); cyl(0, -.25, 1.19, .035, .2, g("#F5801F"), (PI / 2, 0, 0), 0, 12, .005); ring(0, 0, 1.03, .18, .06, mat("#3BA66A", .8)); cyl(0, 0, 1.42, .16, .2, mat(B, .6)); cyl(0, 0, 1.34, .26, .03, mat(B, .6))
    def sled(): [curve([(-.5, y, .08), (.4, y, .08), (.56, y, .28)], .03, mat("#D8443A", .4)) for y in (-.2, .2)]; box(-.05, 0, .24, .95, .5, .07, mat("#C98F4A", .6), .02); [ball(-.3 + i * .3, 0, .4, .17, mat(c, .6)) for i, c in enumerate(("#2F7FD0", "#F2B233", "#3BA66A"))]
    def ice(): [crystal(x, y, 0, r, h, 6, (0, t, 0)) for x, y, r, h, t in ((0, 0, .26, 1.0, 0), (.32, -.1, .18, .62, .25), (-.28, -.05, .17, .55, -.25))]
    props({"pine0": (3.4, .9, pine), "pine1": (3, .7, lambda: pine(.75)), "tree0": (3.4, .9, lambda: pine(1.1)), "snowman": (2.6, .6, snowman), "sled": (2.4, .3, sled), "sledb": (2.4, .3, turned(sled, 2)), "ice": (2.6, .4, ice), "lamp": (3, .8, lamp), "bench": (2.4, .3, bench), "bush": (2, .2, lambda: bush("#DCEBF7", "#D8303A")), "barrel": (2, .3, lambda: barrel()), "crate": (2, .3, lambda: crate()), "stall0": (3.4, .7, lambda: stall("#D8443A", goods=("#FFF1C8", "#C98F4A", "#D8303A"))), "stall1": (3.4, .7, turned(lambda: stall("#2F6E9E", goods=("#F2B233", "#FFFFFF", "#D8303A")), PI / 2)), "fence": (2.4, .2, lambda: fence("#A0683C")), "fenceb": (2.4, .2, turned(lambda: fence("#A0683C"), PI / 2)), "drift": (2.6, .1, lambda: [rock(x, 0, .06, r, mat(I, .8), i, .4) for i, (x, r) in enumerate(((0, .5), (.45, .34), (-.45, .32)))]), "flag0": (3, .7, lambda: flag(0, 0, 0, "#D8443A", 1.6))}); folk(8, ("#D8443A", "#2F7FD0", None, "#F2B233"))

def west():
    ground({"ground": ("#DDA868",), "ground.b": ("#E3B277",), "plaza": ("#C98F58",), "roadu": ("#DDA868", "#CE9554", "#D6A263", "#C08748"), "roadv": ("#DDA868", "#CE9554", "#D6A263", "#C08748"), "roaduv": ("#DDA868", "#C08748", "#D6A263", "#C08748")})
    def front(col, trim, h=2.0, two=True, sg="#7A2E24", swing=False):
        def f():
            size(2.8, 2.5); walls(h, col); box(0, 0.1, h + 0.12, W + 0.1, D - 0.1, 0.2, mat("#8A6A4A", 0.8), 0.03); box(0, -D / 2 + 0.05, h + 0.45, W + 0.1, 0.16, 1.0, mat(shine(col), 0.7), 0.03); box(0, -D / 2 + 0.05, h + 0.98, W + 0.3, 0.26, 0.12, mat(trim, 0.6), 0.03); sign("y", 0, h + 0.45, 1.9, 0.45, sg, n=5); [on("x", 0, 0.3 + i * 0.3, 0.01, D, 0.02, 0.02, mat(dim(col), 0.8), 0) for i in range(int(h / 0.3))]
            [cyl(x, -D / 2 - 0.75, 0.62, 0.05, 1.2, mat(trim, 0.6)) for x in (-1.3, -0.45, 0.45, 1.3)]; box(0, -D / 2 - 0.42, 1.28, W + 0.1, 0.95, 0.08, mat("#A5653A", 0.7), 0.02, (0.12, 0, 0)); box(0, -D / 2 - 0.42, 0.07, W + 0.1, 0.95, 0.14, mat("#A87848", 0.8), 0.02)
            wins("y", (-0.95, 0.95), (0.75,), frame=trim); on("y", 0, 0.65, 0.04, 0.6, 0.9, 0.07, mat("#4A2A18" if swing else "#7A4526", 0.7)); swing and [on("y", s * 0.16, 0.62, 0.1, 0.27, 0.45, 0.05, mat("#C98F4A", 0.6)) for s in (-1, 1)]; wins("x", (-0.7, 0.5), (0.8,) + ((h - 0.55,) if h > 2.2 else ()), frame=trim); h > 2.2 and wins("y", (-0.8, 0, 0.8), (h - 0.5,), frame=trim)
        return f
    shoot("saloon", 8, 1.6, front("#C9503A", "#FFF1D0", 2.6, sg="#3A2418", swing=True), [(0.9, 0.5, 2.85), (-0.7, -1.7, 1.35)]); shoot("bank", 7.5, 1.4, front("#D9C08A", "#FFFFFF", 2.0, sg="#2F5F4A"), [(0.9, 0.5, 2.25)]); shoot("store", 7.5, 1.4, front("#6E9A8A", "#FFF1D0", 1.9, sg="#8A4A1E"), [(0.8, 0.4, 2.15)]); shoot("sheriff", 7.5, 1.4, front("#A5794E", "#F2D9A6", 1.8, sg="#2F4A66"), [(0.8, 0.4, 2.05)]); shoot("hotel", 8, 1.6, front("#E8B25A", "#FFFFFF", 2.6, sg="#5A3A7A"), [(0.8, 0.4, 2.85)])
    def barn(): size(2.9, 2.6); walls(1.8, "#B83A2E"); gable(1.8, 1.25, "#6E5A52", "y"); on("y", 0, 0.7, 0.03, 1.2, 1.4, 0.06, mat("#FFF7E6", 0.6)); on("y", 0, 0.68, 0.06, 1.06, 1.26, 0.06, mat("#8F2A20", 0.7)); [box(0, -D / 2 - 0.12, 0.68, 0.07, 0.03, 1.6, mat("#FFF7E6", 0.6), 0, (0, s * 0.7, 0)) for s in (-1, 1)]; win("y", 0, 2.2, 0.4, 0.4); wins("x", (-0.7, 0.7), (1.0,))
    shoot("barn", 7.5, 1.4, barn)
    def tower(): [cyl(sx * 0.6, sy * 0.6, 0.9, 0.06, 1.85, mat("#8A5A34", 0.8), (sy * 0.08, -sx * 0.08, 0)) for sx in (-1, 1) for sy in (-1, 1)]; [box(0, s * 0.6, z, 1.3, 0.05, 0.07, mat("#8A5A34", 0.8), 0) for s in (-1, 1) for z in (0.6, 1.2)]; [box(s * 0.6, 0, z, 0.05, 1.3, 0.07, mat("#8A5A34", 0.8), 0) for s in (-1, 1) for z in (0.6, 1.2)]; cyl(0, 0, 1.84, 0.95, 0.1, mat("#7A4E2C", 0.8)); cyl(0, 0, 2.45, 0.78, 1.15, mat("#B98249", 0.75)); [ring(0, 0, z, 0.78, 0.03, mat("#4A4D55", 0.4, 0.6)) for z in (2.1, 2.45, 2.8)]; cyl(0, 0, 3.25, 0.92, 0.5, mat("#6E5A52", 0.7), r2=0.03)
    shoot("tower", 7.5, 1.6, tower)
    def mill(): cyl(0, 0, 1.3, 0.62, 2.6, mat("#D9C6A5", 0.8), b=0.02, v=8, r2=0.36); cyl(0, 0, 2.75, 0.5, 0.42, mat("#8F3A2A", 0.6), b=0.02, v=8, r2=0.05); [box(math.sin(a) * 0.72, -0.72, 2.45 + math.cos(a) * 0.72, 0.26, 0.04, 1.1, mat("#F7EFDC", 0.6), 0.01, (0, a, 0)) for a in [0.4 + i * PI / 3 for i in range(6)]]; cyl(0, -0.6, 2.45, 0.1, 0.4, mat("#7A4E2C", 0.6), (PI / 2, 0, 0)); box(0, -0.6, 0.45, 0.5, 0.1, 0.9, mat("#6E4224", 0.7), 0.03)
    shoot("mill", 8, 1.7, turned(mill, PI / 4))
    def mine(): [rock(x, y, z, r, mat(("#B5764A", "#C98A58", "#A5653A")[i % 3], 0.95), i, 0.9) for i, (x, y, z, r) in enumerate(((0, 0.6, 0.6, 1.2), (-0.9, 0.2, 0.4, 0.9), (0.95, 0.4, 0.45, 0.95), (0, 1.0, 1.3, 0.8)))]; box(0, -0.62, 0.55, 0.9, 0.3, 1.05, mat("#241812", 0.95), 0.05); [box(s * 0.5, -0.75, 0.55, 0.13, 0.16, 1.15, mat("#8A5A34", 0.8), 0.02) for s in (-1, 1)]; box(0, -0.75, 1.15, 1.35, 0.18, 0.15, mat("#8A5A34", 0.8), 0.02); [box(s * 0.18, -1.3, 0.04, 0.05, 1.1, 0.05, mat("#777C86", 0.4, 0.6), 0) for s in (-1, 1)]; box(0, -1.35, 0.32, 0.56, 0.6, 0.36, mat("#5B6472", 0.5, 0.4), 0.04); [ball(-0.12 + i * 0.12, -1.35, 0.52, 0.12, mat("#F2C24E", 0.2, 0.6)) for i in range(3)]
    shoot("mine", 7.5, 0.9, mine)
    def wagon(): box(0, 0, .5, 1.3, .7, .22, mat("#A5653A", .7), .03); [(cyl(x, y, .3, .3, .07, mat("#7A4526", .7), (PI / 2, 0, 0)), cyl(x, y * 1.08, .3, .2, .05, mat("#E8C48C", .7), (PI / 2, 0, 0))) for x in (-.42, .42) for y in (-.4, .4)]; cyl(0, 0, .72, .42, 1.25, mat("#FFF7E6", .8), (0, PI / 2, 0))
    def horse(): c = mat("#9A5A34", .7); ball(0, 0, .72, .27, c, (1.5, .85, .95)); [cyl(x, y, .26, .055, .56, c) for x in (-.27, .27) for y in (-.12, .12)]; curve([(.32, 0, .8), (.5, 0, 1.0), (.56, 0, 1.2)], .12, c); ball(.68, 0, 1.22, .13, c, (1.5, .8, .85)); curve([(.38, 0, 1.0), (.5, 0, 1.28), (.6, 0, 1.38)], .06, mat("#2E1A12", .8)); curve([(-.38, 0, .82), (-.56, 0, .7), (-.55, 0, .4)], .06, mat("#2E1A12", .8)); box(0, 0, .97, .36, .4, .07, mat("#D8443A", .6), .03)
    def cact(): c = mat("#4F9A58", .7); ball(0, 0, .7, .2, c, (1, 1, 3.4)); curve([(.1, 0, .6), (.45, 0, .65), (.47, 0, 1.1)], .1, c); curve([(-.1, 0, .8), (-.42, 0, .85), (-.43, 0, 1.2)], .09, c)
    props({"wagon": (3, .5, wagon), "wagonb": (3, .5, turned(wagon, PI / 2)), "horse": (2.8, .6, horse), "horseb": (2.8, .6, turned(horse, 2.3)), "tree0": (3, .6, cact), "cactus": (2.4, .4, lambda: (ball(0, 0, .3, .28, mat("#5DA862", .7), (1, 1, 1.1)), ball(.1, -.1, .62, .07, g("#F07FA6")))), "barrel": (2, .3, lambda: barrel()), "barrels": (2.4, .3, lambda: (barrel(), cyl(.5, -.1, .25, .24, .6, mat("#9A6238", .7), (PI / 2, 0, 0)))), "crate": (2, .3, lambda: crate()), "hay": (2, .2, lambda: (box(0, 0, .22, .8, .5, .44, mat("#E8C24E", .95), .05), box(0, 0, .22, .07, .52, .46, mat("#A5743A", .8), 0))), "fence": (2.4, .2, lambda: fence("#A5743A")), "fenceb": (2.4, .2, turned(lambda: fence("#A5743A"), PI / 2)), "rocks": (2.4, .2, lambda: [rock(x, y, r * .5, r, mat(("#C98A58", "#B5764A")[i % 2], .9), i) for i, (x, y, r) in enumerate(((0, 0, .36), (.42, -.1, .22), (-.3, -.25, .18)))]), "bush": (2, .2, lambda: bush("#B5A050")), "trough": (2.4, .2, lambda: (box(0, 0, .2, 1, .4, .36, mat("#8A5A34", .8), .03), box(0, 0, .37, .86, .28, .04, mat("#58BDE6", .1, 0, 0, 0, 1), .01))), "fire": (2, .3, lambda: ([cyl(0, 0, .08, .05, .7, mat("#6E4224", .8), (PI / 2, 0, a)) for a in (0, 1, 2)], [cyl(x, y, .3, r, h, mat(c, .4, 0, 0, 2.2), b=0, v=10, r2=.01) for x, y, r, h, c in ((0, 0, .17, .55, "#FF7A1E"), (.08, -.06, .1, .35, "#FFC93A"))], [rock(math.cos(a) * .34, math.sin(a) * .34, .07, .1, mat("#8A8378", .9), i) for i, a in enumerate([j * .9 for j in range(7)])])), "stall0": (3.4, .7, lambda: stall("#B83A2E", "#F7E3B0"))}); folk(8, ("#8A5A34", "#3A2418", "#E8C48C", None))

TURN = dict(boot=1.0, bee=0.7, whale=0.5, pig=0.45, turtle=0.5, camera_=0.35, ladybird=0.5, chest=0.4, cat=0.25, duck=0.55, rocket=0.3)
os.makedirs(f"{OUT}/{SET}", exist_ok=True)
if SET == "things":
    for k, f in T.items():
        shoot(k.strip("_"), 1.9, 0.42, turned(lambda f=f: f(), PI / 4 + TURN.get(k, 0)))
elif SET == "icons":
    for k, f in T.items():
        if ONLY and k.strip("_") not in ONLY: continue
        scene(1.42, 0.52, 100, 32, math.radians(16), False, 0); turned(f, TURN.get(k, 0))(); render(f"{OUT}/{SET}/{k.strip('_')}.png")
else: globals()[SET]()
p = f"{OUT}/{SET}/spec.json"; old = json.load(open(p)) if os.path.exists(p) else {}; old.update(SPEC); json.dump(old, open(p, "w"))
print("DONE", SET, len(SPEC))
