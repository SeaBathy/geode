# Geode's scenery, one picture a world: blender -b --factory-startup --python art/worlds.py -- <outdir> [names]
# 2:3 upright. Phones see the middle three quarters, so props sit at the top and bottom and the middle stays calm.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
R = random.Random(5)
def table(m, light='#FFE2B8', power=900, fill='#8FA6D8', dim=0.25):
    bpy.ops.mesh.primitive_plane_add(size=40); put(bpy.context.object, m); world(fill, dim); area(-5, 6, 9, 3, power, light); area(6, -7, 8, 5, power * 0.22, fill); cam(0, 0, 20, ortho=15)
# The camera sees x -5..5 (phones about -3.7..3.7), y -7.5..7.5.
def cards_at(x, y, a, m='#F6F1E4'): box(x, y, 0.03, 1.5, 2.1, 0.04, mat(m, 0.4), 0.02, (0, 0, a))
def book(x, y, a, c, w=2.2, h=3): box(x, y, 0.25, w, h, 0.5, textured('leather', c, c, 1, 0.45, 0.25), 0.06, (0, 0, a)); box(x, y, 0.25, w - 0.05, h + 0.02, 0.36, mat('#EADFC4', 0.8), 0.01, (0, 0, a))
def study():
    table(textured('wood', '#2A1408', '#7A4522', 1, 0.42, 0.12, 0.35)); book(-3.4, 7, 0.2, '#6E1F24', 2.6, 3); book(3.2, 7.6, -0.15, '#1D4A46', 2.6, 3)
    curve([(1.6, -6.9, 0.1), (2.6, -6.5, 0.12), (3.9, -5.9, 0.14)], 0.09, mat('#1C2330', 0.25, 0, 0, 0, 1)); cyl(1.45, -6.96, 0.1, 0.07, 0.35, mat('#D9A441', 0.25, 1), (0, math.pi / 2, 0.4), 0.01, 24, 0.01); cyl(-3.4, -6.8, 0.25, 0.85, 0.5, mat('#C89A3C', 0.22, 1)); cyl(-3.4, -6.8, 0.52, 0.7, 0.03, mat('#F2EBD8', 0.3)); [box(-3.4 + math.cos(k * math.pi / 6) * 0.58, -6.8 + math.sin(k * math.pi / 6) * 0.58, 0.545, 0.1, 0.025, 0.02, mat('#2a2018'), 0, (0, 0, k * math.pi / 6)) for k in range(12)]
def paper():
    table(textured('paper', '#D9C39A', '#EAD8B4', 1, 0.8, 0.08), '#FFF2DC', 800, '#C9D6EE', 0.5)
    for x, y, a, c in ((-3.1, 6.9, 0.3, '#F7F3E8'), (-2.2, 7.4, -0.2, '#EFE6CF'), (3.2, -7.2, 0.25, '#F7F3E8')): box(x, y, 0.02, 3, 3.6, 0.02, mat(c, 0.9), 0, (0, 0, a))
    for x, y, a, c in ((2.6, 7, 0.5, '#E2574C'), (3.1, 6.7, 0.62, '#2F7FB8'), (-3, -7, -0.4, '#E9A93A')): d = Vector((math.cos(a), math.sin(a), 0)); cyl(x, y, 0.13, 0.13, 2.8, mat(c, 0.35, 0, 0, 0, 0.6), (0, math.pi / 2, a), 0.01, 6); cyl(x - d.x * 1.6, y - d.y * 1.6, 0.13, 0.02, 0.42, mat('#E8C79A', 0.7), (0, math.pi / 2, a), 0, 24, 0.13)
    box(1.7, -7, 0.18, 1, 0.55, 0.36, mat('#F2A0AE', 0.8), 0.12, (0, 0, -0.3))
def felt(a='#0B3A26', b='#14593A', rim=('#2A1206', '#6E3A1A')):
    table(textured('felt', a, b, 1, 0.95, 0.35, 0, 0.5), '#FFE9C4', 1000, '#7FA6C8', 0.2); w = textured('wood', *rim, 1, 0.3, 0.08, 0.6)
    for y in (7.55, -7.55): cyl(0, y, 0.1, 0.55, 14, w, (0, math.pi / 2, 0)); cyl(0, y - math.copysign(0.6, y), 0.02, 0.05, 14, mat('#D9A441', 0.25, 1), (0, math.pi / 2, 0))
def table_navy(): felt('#0C1C44', '#17326E', ('#1A0D08', '#5A3018'))
def table_plum(): felt('#2E0E44', '#54207A', ('#160905', '#3E1C0E'))
def table_onyx(): felt('#0C0D10', '#23252C', ('#241408', '#8A5A2C'))
def velvet():
    felt('#3A0A18', '#6B1530', ('#160905', '#3E1C0E'))
    for x, y, c in ((-3.3, 6.2, '#C8263F'), (-2.5, 6.45, '#1E8A57'), (3.2, 6.3, '#1D2230'), (3, -6.2, '#D9A441'), (-3.1, -6.3, '#2F62C8')):
        for k in range(4): cyl(x + R.uniform(-.03, .03), y, 0.08 + k * 0.13, 0.42, 0.12, mat(c, 0.35)); [box(x + math.cos(q * 1.047) * 0.37, y + math.sin(q * 1.047) * 0.37, 0.08 + k * 0.13, 0.12, 0.12, 0.122, mat('#F4EFE2', 0.4), 0, (0, 0, q * 1.047)) for q in range(6)]
def crystals(y0, up, n, spread, gs, h=(0.8, 2.6)):
    for i in range(n):
        x = -5.4 + 10.8 * (i + 0.5) / n + R.uniform(-.3, .3); t = abs(x) / 5.4; crystal(x, R.uniform(-1.2, 1.2), y0, R.uniform(.22, .5), R.uniform(*h) * (0.55 + spread * t * t), R.choice(gs), ((0 if up else math.pi) + R.uniform(-.25, .25), (-x * 0.06 if up else x * 0.06) + R.uniform(-.2, .2), 0), 0.35)
def scene3(top, bottom, s=1.0): bpy.context.scene.view_settings.view_transform = 'Standard'; bpy.context.scene.view_settings.look = 'None'; sky(top, bottom, s); cam(0, -20, 0, (0, 0, 0), ortho=15)
def cave():
    scene3('#0A1430', '#1B2C58', 0.7); m = textured('stone', '#141C38', '#2C3A66', 0.6, 0.85, 0.7)
    for i in range(16): x = -6 + i * 0.8; t = (abs(x) / 5) ** 2; rock(x, 2.5, -8.6 + t * 1.6, 1.7, m, i, 1); rock(x, 2.5, 8.8 - t * 1.6, 1.7, m, i + 30, 1)
    for i in range(12): [rock(sx * R.uniform(5.2, 6.2), 3.5, -6 + i * 1.1, 1.3, m, i + 60 + sx, 1.2) for sx in (-1, 1)]
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 8, 0), rotation=(math.pi / 2, 0, 0)); put(bpy.context.object, textured('stone', '#0D1430', '#223266', 0.35, 0.9, 0.9)); crystals(-7.3, True, 15, 1.6, (0, 3, 6, 6)); crystals(7.6, False, 11, 1.2, (0, 3, 6), (0.5, 1.7)); area(0, -6, -7, 4, 700, '#6FD8FF', (0, 2, 3)); area(-5, -8, 8, 4, 600, '#B58CFF', (0, 2, 0))
def reef():
    scene3('#1E9CC4', '#06305A', 0.9); s = textured('sand', '#8FB6B0', '#C9D8B4', 0.5, 0.95, 0.4)
    for i in range(9): ball(-6 + i * 1.5, 1.5 + (i % 3), -8.4, 1.6, s, (1.5, 1, 0.8))
    for i in range(26):
        x = R.choice((-1, 1)) * R.uniform(1.2, 5.2); c = R.choice(('#FF6F61', '#F7A03C', '#E85FA8', '#8C5BE0', '#36C9B0')); k = R.randrange(3); H = R.uniform(.5, 1.6) * (0.5 + abs(x) / 4)
        if k == 0: [curve([(x, 0, -7.3), (x + a * H * 0.4, 0, -7.3 + H * 0.6), (x + a * H * 0.8 + R.uniform(-.1, .1), 0, -7.3 + H * 1.2)], 0.09, mat(c, 0.6, 0, 0, 0.05)) for a in (-.7, -.2, .3, .8)]
        elif k == 1: [ball(x + R.uniform(-.4, .4), R.uniform(-.4, .4), -7.2 + R.uniform(0, H * .6), R.uniform(.18, .4), mat(c, 0.6, 0, 0, 0.05)) for _ in range(6)]
        else: curve([(x, 0.4, -7.4), (x + .25, 0.4, -7.4 + H), (x - .15, 0.4, -7.4 + H * 2), (x + .2, 0.4, -7.4 + H * 2.7)], 0.08, mat('#2FA36B', 0.6))
    for i in range(34): ball(R.uniform(-5, 5), R.uniform(-3, 0), R.uniform(-5, 7.4), R.uniform(.03, .13), mat('#DFFBFF', 0.05, 0, 0.9, 0.12))
    area(-3, -4, 12, 5, 2200, '#D8FBFF', (0, 0, -6)); area(3, -9, 0, 6, 350, '#8FE0FF', (0, 0, -7))
def space():
    scene3('#0B0A2A', '#24104A', 0.6); bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 9, 0), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; m = textured('stone', '#07061C', '#3A1D78', 0.16, 1, 0); p = m.node_tree.nodes['Principled BSDF']; rr = [n for n in m.node_tree.nodes if n.type == 'VALTORGB'][0]; e = rr.color_ramp.elements.new(0.8); e.color = hexc('#1F6FA8'); rr.color_ramp.elements[0].position = 0.35; m.node_tree.links.new(rr.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.8; put(o, m)
    for i in range(170): ball(R.uniform(-5.5, 5.5), 7, R.uniform(-7.6, 7.6), R.choice((.012, .018, .018, .03)), mat(R.choice(('#FFFFFF', '#BFD8FF', '#FFE3B8')), 0.5, 0, 0, 5))
    ball(2.9, 3, 6.6, 1.5, textured('stone', '#C25A3C', '#F2B27A', 0.8, 0.8, 0.5)); ring(2.9, 3, 6.6, 2.2, 0.09, mat('#E8CFA8', 0.5), (1.25, 0.35, 0)); ring(2.9, 3, 6.6, 2.5, 0.05, mat('#B89AD8', 0.5), (1.25, 0.35, 0)); ball(-3.4, 3, -8.3, 3, textured('stone', '#1D3F78', '#4FA6C8', 0.5, 0.8, 0.8)); [rock(R.uniform(-5, 5), 0, R.choice((-1, 1)) * R.uniform(5.8, 7.4), R.uniform(.12, .34), textured('stone', '#4A4668', '#8A84A8', 2, 0.9, 0.6), i, 1) for i in range(9)]; area(-9, -8, 9, 3, 2600, '#FFF0D8', (0, 3, 0))
def hills(cols, base=-7.5, step=0.8, y=0):
    for k, c in enumerate(cols):
        z = base + (len(cols) - 1 - k) * step; pts = [(-8, -6)] + [(x, noise.noise(Vector((x * 0.28, k * 9.3, 2))) * 1.5 + 0.5) for x in [-8 + i * 0.4 for i in range(41)]] + [(8, -6)]; poly(pts, 0, 0.6, mat(c, 0.9), 0.08, (math.pi / 2, 0, 0), (0, y + (len(cols) - k) * 1.2, z))
def cloud(x, z, s, m, y=4): [ball(x + dx * s, y + R.uniform(-.2, .2), z + dz * s, r * s, m) for dx, dz, r in ((0, 0, .6), (.6, -.08, .45), (-.6, -.1, .42), (.25, .3, .42), (-.28, .25, .38), (1, -.2, .26), (-.95, -.22, .25))]
def tree(x, z, s, y=0, c='#2F8F5B'): cyl(x, y, z, 0.09 * s, 0.8 * s, mat('#7A4B2A', 0.9), b=0); [cyl(x, y, z + (0.55 + k * 0.42) * s, (0.62 - k * 0.15) * s, 0.75 * s, mat(c, 0.85), b=0.02, v=9, r2=0.02) for k in range(3)]
def meadow():
    scene3('#3E9BE0', '#BFE9F7', 1.0); hills(('#9CD0B0', '#6DBB7C', '#4AA35A'), -7.6, 0.9); [cloud(x, z, s, mat('#FFFFFF', 1, 0, 0, 0.25)) for x, z, s in ((-2.6, 6.2, 1.1), (2.9, 6.9, 1.3), (3.2, 4.6, 0.6), (-3.8, 4.2, 0.5))]; [tree(x, -6.6 + abs(x) * 0.08, R.uniform(.7, 1.2), -1.5) for x in (-4.4, -3.5, -2.7, 2.6, 3.4, 4.5)]
    [ball(R.uniform(-5, 5), -2.2, -7.1 + R.uniform(-.3, .2), 0.09, mat(R.choice(('#FFD84A', '#FF7FA6', '#FFFFFF')), 0.6)) for _ in range(40)]; area(-7, -9, 10, 4, 2600, '#FFF3D0')
def dusk():
    scene3('#1A1550', '#E8785A', 0.9); hills(('#7A4A86', '#4E3370', '#2A1F50'), -7.5, 0.9); ball(-2.2, 6, 5.7, 0.95, mat('#FFF3D0', 1, 0, 0, 1.6)); [ball(R.uniform(-5.4, 5.4), 7, R.uniform(1, 7.5), R.choice((.015, .025)), mat('#FFFFFF', 0.5, 0, 0, 4)) for _ in range(70)]; [cloud(x, z, s, mat('#C77FA0', 1, 0, 0, 0.15)) for x, z, s in ((2.8, 4.8, 1), (-3.6, 3, .6))]; [tree(x, -6.9, R.uniform(.8, 1.3), -1.5, '#1C2E50') for x in (-4.3, -3.3, 2.9, 3.8, 4.6)]; area(6, -9, 3, 4, 900, '#FFB48A')
def candy():
    scene3('#7FD0F0', '#FFD3E2', 1.0); hills(('#FFC2DA', '#FF9CC2', '#F77FB0'), -7.7, 0.8); [cloud(x, z, s, mat('#FFF4FA', 1, 0, 0, 0.3)) for x, z, s in ((-2.8, 6.7, 1.2), (3, 6.2, 1), (3.8, 3.6, .5))]
    for x, z, s, c in ((-3.5, -5, .8, '#FF5C7A'), (3.6, -4.8, .9, '#6A5CFF'), (-4.6, -5.6, .6, '#25C2A0'), (2.5, -5.8, .55, '#FFB02E')): cyl(x, -1, z - s * 1.4, 0.07, s * 2.4, mat('#FFFFFF', 0.4), b=0); cyl(x, -1, z, s * 0.8, 0.28, mat(c, 0.15, 0, 0, 0.05, 1), (math.pi / 2, 0, 0), 0.1); [ring(x, -1.16, z, s * q, 0.05, mat('#FFFFFF', 0.2), (math.pi / 2, 0, 0)) for q in (.55, .28)]
    [ball(R.uniform(-5, 5), -2, -7.2 + R.uniform(-.3, .3), R.uniform(.15, .3), mat(R.choice(('#FFD84A', '#FF7FA6', '#7FE0D0', '#B79CFF')), 0.12, 0, 0, 0.04, 1)) for _ in range(26)]; area(-7, -9, 9, 5, 2100, '#FFF6E6')
def garden():
    table(textured('sand', '#2F6B34', '#5BA03C', 1.5, 0.95, 0.5), '#FFF4C8', 1000, '#A8D8F0', 0.45)
    for i in range(90): y = R.choice((-1, 1)) * R.uniform(5.7, 8); leaf(R.uniform(-5.4, 5.4), y, R.uniform(.05, .8), R.uniform(.7, 1.5), mat(R.choice(('#2E8B3D', '#4BAF46', '#1F6B38', '#7CC64A')), 0.45, sub=0.1), (R.uniform(-.5, .5), R.uniform(-.4, .4), R.uniform(0, 6.3)))
    for i in range(13): x, y, c = R.uniform(-4.6, 4.6), R.choice((-1, 1)) * R.uniform(6, 7.2), R.choice(('#FF6FA0', '#FFFFFF', '#FFC83A', '#B07CFF')); [ball(x + math.cos(k * 1.257) * 0.24, y + math.sin(k * 1.257) * 0.24, 1, 0.2, mat(c, 0.6), (1, 1, .45)) for k in range(5)]; ball(x, y, 1.06, 0.14, mat('#FFB02E', 0.6))
def workshop():
    table(textured('stone', '#26384A', '#33495E', 0.6, 0.55, 0.12, 0.2), '#FFF0DC', 850, '#7FB4E8', 0.35); st = mat('#B9C4CE', 0.28, 1); br = mat('#D9A441', 0.28, 1)
    for x, y, r, m in ((-3.2, 6.9, 1.2, st), (-1.3, 7.5, .75, br), (3.5, 7.2, 1, br), (3.3, -7.1, 1.25, st), (1.5, -7.6, .7, br), (-3.7, -7.2, .9, st)): cyl(x, y, 0.15, r, 0.3, m, b=0.04); [box(x + math.cos(k * 6.283 / 14) * r, y + math.sin(k * 6.283 / 14) * r, 0.15, r * .26, r * .22, 0.3, m, 0.03, (0, 0, k * 6.283 / 14)) for k in range(14)]; cyl(x, y, 0.2, r * .55, 0.32, mat('#2C3B49', 0.5), b=0.03); cyl(x, y, 0.28, r * .22, 0.36, m)
def city():
    table(textured('stone', '#3B4652', '#4A5663', 1.2, 0.9, 0.25), '#FFF1D6', 1000, '#8FB8E8', 0.4); g = textured('sand', '#4E9A45', '#6DB856', 2, 0.95, 0.3)
    for y in (7.2, -7.2): box(0, y, 0.05, 16, 2.6, 0.24, mat('#C9CED2', 0.8), 0.05); box(0, y, 0.1, 16, 2.2, 0.24, g, 0.03)
    for x in (-4.3, -2.9, 2.2, 3.7): 
        for y in (6.95, -6.95): [ball(x + R.uniform(-.3, .3), y + R.uniform(-.2, .2), .6 + R.uniform(0, .4), R.uniform(.35, .55), mat(R.choice(('#2E8B3D', '#48A84A')), 0.9)) for _ in range(4)]
def ice():
    table(textured('marble', '#8FD0EA', '#DDF4FC', 0.5, 0.12, 0.15, 0.8), '#FFFFFF', 750, '#9FD4F2', 0.6)
    for i in range(34): x, s = R.uniform(-5.4, 5.4), R.choice((-1, 1)); crystal(x, s * R.uniform(6.6, 7.7), -0.2, R.uniform(.3, .65), R.uniform(1, 2.2), R.choice((6, 7, 7)), (R.uniform(.5, 1) * (1 if s < 0 else -1) * -1, R.uniform(-.4, .4), 0), 0.12)
    [ball(R.uniform(-5.5, 5.5), s * R.uniform(7.2, 8), 0, R.uniform(.6, 1), mat('#F6FCFF', 0.9, sub=0.2)) for s in (-1, 1) for _ in range(9)]
def canyon():
    scene3('#2F8FC8', '#FFD9A0', 1.0); hills(('#E8A06A', '#CF7442', '#A84F2C'), -7.6, 0.9); [box(x, 4, -5.8 + h / 2, w, 1, h, textured('stone', '#B5532E', '#E08A54', 0.7, 0.95, 0.6), 0.2) for x, w, h in ((-4.4, 1.6, 4), (-3, 1, 2.4), (4.2, 1.9, 3.4), (2.9, .8, 1.7))]
    for x in (-3.6, 3.3): c = mat('#3E8A4E', 0.8); cyl(x, -2, -6.2, .16, 1.7, c, b=.1); [curve([(x, -2, -6.2), (x + a * .5, -2, -6.2), (x + a * .5, -2, -5.7)], .11, c) for a in (-1, 1)]
    cloud(2.7, 6.5, 1, mat('#FFFFFF', 1, 0, 0, .25)); area(-7, -9, 9, 4, 2400, '#FFE9C0')
def neon():
    scene3('#0A0424', '#2A0A50', 0.5); m = mat('#FF3FC8', .5, 0, 0, 3); n = mat('#33E0FF', .5, 0, 0, 3); bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 9, 0), rotation=(math.pi / 2, 0, 0)); put(bpy.context.object, mat('#0B0628', .6))
    for i in range(13): x = -9 + i * 1.5; curve([(x * .22, 6, -4.7), (x, 0, -7.6)], .022, m)
    [curve([(-9, 5 - k, z), (9, 5 - k, z)], .02, m) for k, z in enumerate((-4.7, -4.95, -5.35, -5.95, -6.8, -7.5))]; cyl(0, 7, 6.1, 1.6, .1, mat('#FF8A4A', .5, 0, 0, 1.6), (math.pi / 2, 0, 0)); [box(0, 6.8, 6.1 - .3 - k * .3, 4, .1, .05 + k * .03, mat('#0B0628', .6), 0) for k in range(4)]
    for x in (-4.6, 4.6): [curve([(x + d, 0, -4.4), (x + d, 0, 7.6)], .025, n) for d in (0, .16 * math.copysign(1, x))]
def library():
    table(textured('leather', '#1C3A34', '#25524A', 1, 0.5, 0.35), '#FFDCA8', 950, '#6F8FC0', 0.2); w = textured('wood', '#2A1408', '#6E3D1C', 1, 0.35, 0.1, 0.5); gold = mat('#D9A441', 0.25, 1)
    for y in (7.4, -7.4): box(0, y, 0.12, 16, 1.5, 0.3, w, 0.08); box(0, y - math.copysign(1.0, y), 0.02, 16, .06, .05, gold, 0.01)
def seachart():
    table(textured('paper', '#0E3A5C', '#1B5A82', 0.6, 0.7, 0.08), '#FFF0D0', 850, '#7FB4E8', 0.35); l = mat('#5FA4C8', .6)
    [curve([(x, -9, .01), (x, 9, .01)], .008, l) for x in (-4, -2, 0, 2, 4)]; [curve([(-6, y, .01), (6, y, .01)], .008, l) for y in range(-8, 9, 2)]; br = mat('#D9A441', .25, 1)
    ring(-3, 6.6, .1, 1, .07, br); [poly([(0, 1.0 if k % 2 == 0 else .55), (.13, 0), (-.13, 0)], 0, .05, br if k % 2 else mat('#E8583C', .4), .01, (0, 0, k * math.pi / 4), (-3, 6.6, .1)) for k in range(8)]; curve([(3.7, -5.6, .1), (3, -6.4, .1), (3.9, -7, .1), (2.6, -7.4, .1)], .1, mat('#C9A26A', .9)); box(3.1, 7.1, .1, 2.8, .5, .12, br, .03, (0, 0, -.2))
def ember():
    scene3('#1A0808', '#5A1A10', .7); m = textured('stone', '#1E0F12', '#4A2420', .6, .9, .8)
    for i in range(16): x = -6 + i * .8; t = (abs(x) / 5) ** 2; rock(x, 2.5, -8.7 + t * 1.6, 1.7, m, i, 1); rock(x, 2.5, 8.8 - t * 1.6, 1.7, m, i + 30, 1)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 8, 0), rotation=(math.pi / 2, 0, 0)); put(bpy.context.object, textured('stone', '#1C0C10', '#5A2A22', .35, .9, .9)); crystals(-7.4, True, 14, 1.4, (2, 4, 4, 5)); area(0, -5, -8, 4, 1100, '#FF8A3C', (0, 3, 2)); area(-5, -8, 8, 4, 300, '#FFB48A')
ALL = {k: v for k, v in list(globals().items()) if callable(v) and k in 'study paper felt velvet cave reef space meadow dusk candy garden workshop city ice canyon neon library seachart ember table_navy table_plum table_onyx'.split()}
a = sys.argv[sys.argv.index('--') + 1:]; out, names = a[0], a[1:] or list(ALL)
import time
for n in names: t = time.time(); R.seed(5); reset(1000, 1500, 40, 7); ALL[n](); render(f'{out}/{n}.png'); print('DONE', n, round(time.time() - t, 1), flush=True)
