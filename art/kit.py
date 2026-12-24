# Shared modelling kit for Geode's scenery and cover art. Everything is made here in code: no outside models or pictures.
import bpy, math, random, sys
from mathutils import Vector, noise
def hexc(h, a=1.0):
    h = h.lstrip('#'); v = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in v) + (a,)
def reset(w, h, samples=48, threads=10, transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = transparent
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    return s
def world(col, strength=0.5):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = hexc(col); b.inputs[1].default_value = strength
def sky(top, bottom, strength=1.0):
    'Up-down gradient seen by the camera and used as light.'
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; b = t.nodes['Background']
    tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(tc.outputs['Window'], sp.inputs[0]); t.links.new(sp.outputs[1], r.inputs[0])
    r.color_ramp.elements[0].color = hexc(bottom); r.color_ramp.elements[1].color = hexc(top); t.links.new(r.outputs[0], b.inputs[0]); b.inputs[1].default_value = strength
_m = {}
def mat(col, rough=0.5, metal=0.0, trans=0.0, glow=0.0, coat=0.0, sheen=0.0, key=None, sub=0.0):
    k = key or (col, rough, metal, trans, glow, coat, sheen, sub)
    if k in _m:
        try: _m[k].name; return _m[k]
        except ReferenceError: pass
    m = bpy.data.materials.new('m'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; c = hexc(col); p.inputs['Base Color'].default_value = c; p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Transmission Weight'].default_value = trans; p.inputs['Coat Weight'].default_value = coat; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Subsurface Weight'].default_value = sub
    if glow: p.inputs['Emission Color'].default_value = c; p.inputs['Emission Strength'].default_value = glow
    _m[k] = m; return m
def textured(kind, a, b, scale=1.0, rough=0.5, bump=0.2, coat=0.0, sheen=0.0):
    'Procedural wood, felt, leather, paper, stone, ice, sand.'
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; n = t.nodes; L = t.links; p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rough; p.inputs['Coat Weight'].default_value = coat; p.inputs['Sheen Weight'].default_value = sheen
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (scale,) * 3; r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = hexc(a); r.color_ramp.elements[1].color = hexc(b)
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Detail'].default_value = 8; h = None
    if kind == 'wood':
        mp.inputs['Scale'].default_value = (scale * 5, scale * 0.35, scale); ns.inputs['Scale'].default_value = 2.2; ns.inputs['Distortion'].default_value = 1.4; r.color_ramp.elements[0].position = 0.32; r.color_ramp.elements[1].position = 0.7
        br = n.new('ShaderNodeTexBrick'); m2 = n.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], m2.inputs[0]); m2.inputs['Rotation'].default_value = (0, 0, math.pi / 2); L.new(m2.outputs[0], br.inputs['Vector'])
        br.inputs['Scale'].default_value = 0.42; br.inputs['Brick Width'].default_value = 3.1; br.inputs['Row Height'].default_value = 0.62; br.inputs['Mortar Size'].default_value = 0.006; br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (0.62, 0.62, 0.62, 1); br.inputs['Mortar'].default_value = (0.08, 0.08, 0.08, 1)
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 0.85; L.new(r.outputs[0], mx.inputs[6]); L.new(br.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], p.inputs['Base Color'])
    elif kind == 'leather':
        v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 26; L.new(mp.outputs[0], v.inputs['Vector']); h = v.outputs[0]; ns.inputs['Scale'].default_value = 1.2
    elif kind == 'felt': ns.inputs['Scale'].default_value = 140
    elif kind == 'stone': ns.inputs['Scale'].default_value = 3; ns.inputs['Distortion'].default_value = 0.8
    elif kind == 'marble': ns.inputs['Scale'].default_value = 1.1; ns.inputs['Distortion'].default_value = 3.2; r.color_ramp.elements[0].position = 0.44; r.color_ramp.elements[1].position = 0.52
    else: ns.inputs['Scale'].default_value = 5
    L.new(mp.outputs[0], ns.inputs['Vector']); L.new(ns.outputs[0], r.inputs[0])
    if kind != 'wood': L.new(r.outputs[0], p.inputs['Base Color'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.05; L.new(h or ns.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], p.inputs['Normal']); return m
def put(o, m, smooth=False):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons: f.use_smooth = True
    return o
def bevel(o, w=0.05, seg=3): b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; return o
def box(x, y, z, sx, sy, sz, m, r=0.05, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); put(o, m, True)
    return bevel(o, r, 4) if r else o
def ball(x, y, z, r, m, sc=(1, 1, 1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = sc; return put(o, m, True)
def cyl(x, y, z, r, h, m, rot=(0, 0, 0), b=0.03, v=64, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=(x, y, z), rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=(x, y, z), rotation=rot)
    o = bpy.context.object; put(o, m, v > 12); return bevel(o, b, 3) if b else o
def ring(x, y, z, R, r, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=20, location=(x, y, z), rotation=rot); return put(bpy.context.object, m, True)
def poly(pts, z, h, m, b=0.04, rot=(0, 0, 0), at=(0, 0, 0), smooth=True):
    'A flat outline given thickness.'
    n = len(pts); me = bpy.data.meshes.new('p'); me.from_pydata([(x, y, 0) for x, y in pts] + [(x, y, h) for x, y in pts], [], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); o.location = (at[0], at[1], at[2] + z); o.rotation_euler = rot; put(o, m, smooth); return bevel(o, b, 4) if b else o
def curve(pts, r, m, closed=False):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1); s.use_cyclic_u = closed
    for q, p in zip(s.bezier_points, pts): q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def text(t, x, y, z, size, m, rot=(0, 0, 0), h=0.03, font='C:/Windows/Fonts/arialbd.ttf'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = size; c.extrude = h; c.bevel_depth = min(0.012, h / 3); c.align_x = c.align_y = 'CENTER'; c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = rot; c.materials.append(m); return o
GEMS = ['#2C6BD6', '#0F9A62', '#D3204A', '#8A3FE0', '#F0A114', '#F0609C', '#1FB8CC', '#DDEBFF']
def gemmat(g, glow=0.3): return mat(GEMS[g % 8], 0.04, 0, 0.25, glow, 1.0, key=('gem', g % 8, glow))
def gem(x, y, z, r, g, rot=(0.35, 0.2, 0.3), sides=8, glow=0.3):
    'A cut stone: table, crown, girdle and pavilion.'
    v = []; f = []; S = sides
    for R, Z, o in ((0.56, 0.42, 0), (0.86, 0.2, 0.5), (1.0, 0.0, 0), (1.0, -0.06, 0)): v += [(R * math.cos((i + o) * 2 * math.pi / S), R * math.sin((i + o) * 2 * math.pi / S), Z) for i in range(S)]
    v.append((0, 0, -0.82)); f.append(tuple(range(S)))
    for i in range(S):
        j = (i + 1) % S; f += [(i, S + i, j), (S + i, S + j, j), (S + i, 2 * S + i, 2 * S + j), (S + i, 2 * S + j, S + j), (2 * S + i, 3 * S + i, 3 * S + j, 2 * S + j), (3 * S + i, 4 * S, 3 * S + j)]
    me = bpy.data.meshes.new('g'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.scale = (r, r, r); o.rotation_euler = rot
    bpy.context.view_layer.objects.active = o; me.materials.append(gemmat(g, glow)); import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return o
def crystal(x, y, z, r, h, g, rot=(0, 0, 0), glow=0.25):
    v = []; S = 6
    for R, Z in ((0.8, 0), (1, 0.12 * h / r), (0.92, 0.72 * h / r)): v += [(R * math.cos(i * math.pi / 3), R * math.sin(i * math.pi / 3), Z) for i in range(S)]
    v.append((0.12, 0.08, h / r)); f = [tuple(range(S))[::-1]]
    for i in range(S): j = (i + 1) % S; f += [(i, j, S + j, S + i), (S + i, S + j, 2 * S + j, 2 * S + i), (2 * S + i, 2 * S + j, 3 * S)]
    me = bpy.data.meshes.new('k'); me.from_pydata(v, [], f); o = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.scale = (r, r, r); o.rotation_euler = rot; me.materials.append(gemmat(g, glow)); return o
def leaf(x, y, z, s, m, rot=(0, 0, 0)):
    P = [(0, 0), (0.22, 0.25), (0.3, 0.55), (0.2, 0.85), (0, 1.15), (-0.2, 0.85), (-0.3, 0.55), (-0.22, 0.25)]; o = poly([(a * s, b * s) for a, b in P], 0, 0.03 * s, m, 0.01 * s, rot, (x, y, z)); return o
def rock(x, y, z, r, m, seed=0, flat=0.7):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(x, y, z)); o = bpy.context.object
    for v in o.data.vertices: d = noise.noise(v.co / r * 1.3 + Vector((seed * 7.1, seed, 0))); v.co *= 1 + d * 0.45; v.co.z *= flat
    return put(o, m)
def area(x, y, z, size, power, col='#ffffff', at=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.visible_camera = False; o.location = (x, y, z); o.rotation_euler = (Vector(at) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler(); return o
def cam(x, y, z, at=(0, 0, 0), lens=50, ortho=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = (x, y, z); d = Vector(at) - Vector((x, y, z)); o.rotation_euler = (0, 0, 0) if ortho and not x and not y else d.to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    bpy.context.scene.camera = o; return o
def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
