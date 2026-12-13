// The 24 trinkets of Trinket Heap as real 3D models, made in code from simple solids. Each is one mesh with its
// colours painted on the corners, so a heap of 180 of them is still quick to draw. Each also has a physics shape.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type G = THREE.BufferGeometry;
/** Paints a part one colour, places it, and makes it ready to merge. */
function part(g: G, colour: string, at: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): G {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
  let x = g.index ? g.toNonIndexed() : g; x.applyMatrix4(m); x.deleteAttribute("uv"); if (x.getAttribute("uv1")) x.deleteAttribute("uv1");
  const c = new THREE.Color(colour).convertSRGBToLinear(), n = x.getAttribute("position").count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  x.setAttribute("color", new THREE.BufferAttribute(col, 3)); if (!x.getAttribute("normal")) x.computeVertexNormals(); return x;
}
/** Paints each corner by a function of where it is, for stripes and the like. */
function paintBy(g: G, f: (x: number, y: number, z: number) => string): G {
  const x = part(g, "#ffffff"), p = x.getAttribute("position"), col = x.getAttribute("color") as THREE.BufferAttribute, cache = new Map<string, THREE.Color>();
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); let c = cache.get(k); if (!c) { c = new THREE.Color(k).convertSRGBToLinear(); cache.set(k, c); } col.setXYZ(i, c.r, c.g, c.b); }
  return x;
}
const sphere = (r: number, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const cyl = (rt: number, rb: number, h: number, s = 20) => new THREE.CylinderGeometry(rt, rb, h, s);
/** A turned shape from an outline, smoothed, always facing out. */
function lathe(pts: [number, number][], s = 24) {
  const p = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts;
  const curve = new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))), out = curve.getPoints(Math.max(16, p.length * 5)).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  return new THREE.LatheGeometry(out, s);
}
const torus = (r: number, t: number, a = 24, b = 12) => new THREE.TorusGeometry(r, t, b, a);
const cone = (r: number, h: number, s = 16) => new THREE.ConeGeometry(r, h, s);
function star(points: number, outer: number, inner: number, depth: number) {
  const sh = new THREE.Shape(); for (let i = 0; i < points * 2; i++) { const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : outer; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g;
}
const leaf = (at: [number, number, number], rot: [number, number, number], s = 1, colour = "#3FA66B") => part(sphere(0.25, 10, 6), colour, at, rot, [1.4 * s, 0.25 * s, 0.7 * s]);
const stem = (at: [number, number, number], h = 0.3, rot: [number, number, number] = [0, 0, 0]) => part(cyl(0.035, 0.045, h, 8), "#6B4423", at, rot);

/** Each maker returns the parts and a physics shape: a ball of radius 1, or a box of half sizes. */
type Shape = { ball: number } | { box: [number, number, number] };
const makers: (() => [G[], Shape])[] = [
  // Apple
  () => [[part(lathe([[0, -0.82], [0.45, -0.8], [0.88, -0.4], [0.95, 0.15], [0.72, 0.7], [0.3, 0.78], [0.12, 0.62], [0, 0.6]]), "#D8263D"), stem([0.02, 0.8, 0], 0.4, [0, 0, 0.2]), leaf([0.25, 0.88, 0], [0, 0.3, 0.5])], { ball: 0.95 }],
  // Lemon
  () => [[part(sphere(0.7), "#F6CE2E", [0, 0, 0], [0, 0, Math.PI / 2], [1, 1.35, 1]), part(cone(0.16, 0.25), "#E8B820", [1.0, 0, 0], [0, 0, -Math.PI / 2]), part(cone(0.12, 0.2), "#E8B820", [-1.0, 0, 0], [0, 0, Math.PI / 2])], { box: [1.05, 0.68, 0.68] }],
  // Cherries
  () => [[part(sphere(0.48), "#C81F3D", [-0.42, -0.35, 0]), part(sphere(0.46), "#D42A45", [0.44, -0.3, 0.1]), part(cyl(0.03, 0.03, 0.95, 6), "#3E7B3A", [-0.2, 0.25, 0], [0, 0, -0.45]), part(cyl(0.03, 0.03, 0.9, 6), "#3E7B3A", [0.25, 0.25, 0.05], [0, 0, 0.4]), leaf([0.12, 0.75, 0], [0, 0, 0.6])], { ball: 0.95 }],
  // Doughnut
  () => { const icing = paintBy(torus(0.6, 0.33), () => "#F284B0"); const sprinkles: G[] = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.2, r = 0.45 + (i % 4) * 0.08; sprinkles.push(part(new THREE.BoxGeometry(0.16, 0.04, 0.04), ["#FFFFFF", "#3F7FDB", "#F8C63C", "#3FA66B"][i % 4], [Math.cos(a) * r, 0.34, Math.sin(a) * r], [0, a * 3, 0])); }
    return [[part(torus(0.6, 0.34), "#D79A55", [0, 0, 0], [Math.PI / 2, 0, 0]), part(icing, "#F284B0", [0, 0.1, 0], [Math.PI / 2, 0, 0], [1.02, 1.02, 0.75]), ...sprinkles], { box: [0.95, 0.36, 0.95] }]; },
  // Cupcake
  () => [[part(lathe([[0, -0.7], [0.5, -0.7], [0.62, 0.05], [0, 0.05]], 16), "#45BFCB"), part(torus(0.5, 0.2), "#FBC6DA", [0, 0.15, 0], [Math.PI / 2, 0, 0]), part(torus(0.34, 0.18), "#FCD3E3", [0, 0.38, 0], [Math.PI / 2, 0, 0]), part(sphere(0.25), "#FDE0EC", [0, 0.58, 0]), part(sphere(0.14), "#D42A45", [0, 0.82, 0])], { ball: 0.88 }],
  // Teacup
  () => [[part(lathe([[0, -0.35], [0.4, -0.35], [0.62, -0.05], [0.7, 0.4], [0.64, 0.4], [0.56, 0.0], [0.36, -0.28], [0, -0.28]], 28), "#FBFBF6"), part(torus(0.67, 0.04), "#2E6FC0", [0, 0.25, 0], [Math.PI / 2, 0, 0]), part(torus(0.22, 0.06), "#FBFBF6", [0.72, 0.05, 0], [0, 0, 0]), part(cyl(0.9, 0.85, 0.06, 28), "#E9EEF3", [0, -0.38, 0]), part(cyl(0.6, 0.6, 0.02, 24), "#8A5A30", [0, 0.3, 0])], { box: [0.9, 0.42, 0.9] }],
  // Beach ball
  () => [[paintBy(sphere(0.9, 32, 20), (x, y, z) => { if (Math.abs(y) > 0.82) return "#F6CE2E"; const a = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2); return ["#E0384E", "#FFFFFF", "#3F7FDB", "#FFFFFF", "#F6CE2E", "#FFFFFF"][Math.floor(a * 6) % 6]; })], { ball: 0.9 }],
  // Star biscuit
  () => { const dots: G[] = []; for (const [x, y] of [[0, 0.45], [-0.42, 0.12], [0.42, 0.12], [-0.26, -0.38], [0.26, -0.38], [0, 0]]) dots.push(part(sphere(0.08, 8, 6), "#FFF6E0", [x, y, 0.16], [0, 0, 0], [1, 1, 0.5])); return [[part(star(5, 1, 0.48, 0.22), "#E0A35A", [0, 0, 0]), ...dots].map((g) => g.rotateX(-Math.PI / 2)), { box: [0.95, 0.2, 0.95] }]; },
  // Present
  () => [[part(new RoundedBoxGeometry(1.3, 1.1, 1.3, 3, 0.08), "#8B5CD6"), part(new THREE.BoxGeometry(1.34, 1.14, 0.24), "#F6CE2E"), part(new THREE.BoxGeometry(0.24, 1.14, 1.34), "#F6CE2E"), part(torus(0.2, 0.07), "#F6CE2E", [-0.18, 0.66, 0], [0, 0, 0.6]), part(torus(0.2, 0.07), "#F6CE2E", [0.18, 0.66, 0], [0, 0, -0.6])], { box: [0.66, 0.58, 0.66] }],
  // Toadstool
  () => { const spots: G[] = []; for (let i = 0; i < 7; i++) { const a = i * 2.3, rr = i ? 0.5 : 0; spots.push(part(sphere(0.12, 8, 6), "#FFFFFF", [Math.cos(a) * rr, 0.45 + (i ? 0.0 : 0.12), Math.sin(a) * rr], [0, 0, 0], [1, 0.45, 1])); }
    return [[part(lathe([[0, 0.05], [0.95, 0.05], [0.85, 0.3], [0.55, 0.55], [0, 0.62]], 24), "#E0384E"), part(cyl(0.28, 0.34, 0.75, 14), "#F6E7C8", [0, -0.3, 0]), ...spots], { ball: 0.9 }]; },
  // Carrot
  () => [[part(cone(0.32, 1.6, 14), "#F07A2A", [0, 0, 0], [0, 0, Math.PI], [1, 1, 1]), part(cone(0.06, 0.6, 6), "#3FA66B", [0, 1.05, 0], [0, 0, 0.3]), part(cone(0.06, 0.6, 6), "#4FB873", [0, 1.05, 0], [0, 0, -0.3]), part(cone(0.06, 0.55, 6), "#3FA66B", [0, 1.0, 0], [0.35, 0, 0])].map((g) => g.rotateZ(Math.PI / 2)), { box: [1.15, 0.33, 0.33] }],
  // Melon slice
  () => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.absarc(0, 0, 1, Math.PI, 0, true); s.lineTo(-1, 0); const rind = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false, curveSegments: 20 }); rind.translate(0, 0, -0.18);
    const s2 = new THREE.Shape(); s2.moveTo(-0.82, 0); s2.absarc(0, 0, 0.82, Math.PI, 0, true); s2.lineTo(-0.82, 0); const flesh = new THREE.ExtrudeGeometry(s2, { depth: 0.38, bevelEnabled: false, curveSegments: 20 }); flesh.translate(0, 0, -0.19);
    const seeds: G[] = []; for (const [x, y] of [[-0.4, -0.25], [0, -0.42], [0.4, -0.25], [-0.15, -0.15], [0.2, -0.2]]) seeds.push(part(sphere(0.05, 6, 4), "#2A1A14", [x, y + 0.25, 0.2], [0, 0, 0], [0.7, 1.2, 0.5]));
    return [[part(rind, "#2F8F4E", [0, 0.25, 0]), part(flesh, "#EE4B5D", [0, 0.25, 0]), ...seeds].map((g) => g.rotateX(-Math.PI / 2)), { box: [1, 0.2, 0.6] }]; },
  // Pear
  () => [[part(lathe([[0, -0.85], [0.5, -0.8], [0.75, -0.45], [0.6, 0.0], [0.38, 0.35], [0.3, 0.7], [0, 0.78]]), "#9CCB4A"), stem([0.03, 0.88, 0], 0.3, [0, 0, 0.25]), leaf([0.2, 0.9, 0], [0, 0.4, 0.4], 0.8)], { ball: 0.85 }],
  // Strawberry
  () => { const seeds: G[] = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, y = -0.6 + (i / 26) * 1.0, rr = 0.25 + (y + 0.6) * 0.42; seeds.push(part(sphere(0.04, 6, 4), "#FFE27A", [Math.cos(a) * rr, y, Math.sin(a) * rr])); }
    return [[part(lathe([[0, -0.85], [0.3, -0.6], [0.62, -0.1], [0.66, 0.25], [0.45, 0.42], [0, 0.45]]), "#E23C50"), part(cone(0.55, 0.18, 8), "#3FA66B", [0, 0.48, 0], [Math.PI, 0, 0]), stem([0, 0.65, 0], 0.25), ...seeds], { ball: 0.82 }]; },
  // Duck
  () => [[part(sphere(0.62), "#F8CF33", [0, -0.15, 0], [0, 0, 0], [1.25, 0.85, 1]), part(sphere(0.42), "#F8D33F", [0.42, 0.5, 0]), part(cone(0.14, 0.34, 10), "#F07A2A", [0.85, 0.45, 0], [0, 0, -Math.PI / 2], [1, 1, 0.6]), part(sphere(0.06, 8, 6), "#1E2430", [0.68, 0.62, 0.2]), part(sphere(0.06, 8, 6), "#1E2430", [0.68, 0.62, -0.2]), part(cone(0.25, 0.4, 8), "#F2C21F", [-0.8, 0.05, 0], [0, 0, 1.1])], { ball: 0.85 }],
  // Shell
  () => [[paintBy(lathe([[0, 0], [0.95, 0.02], [0.85, 0.25], [0.5, 0.42], [0, 0.48]], 40), (x, _y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 14) % 2 ? "#F5A3BF" : "#F9C4D6")), part(cone(0.3, 0.3, 4), "#F09AB8", [0, 0.05, -0.95], [Math.PI / 2, 0, 0])], { box: [0.95, 0.25, 0.95] }],
  // Bell
  () => [[part(lathe([[0, 0.85], [0.18, 0.8], [0.3, 0.55], [0.42, 0.0], [0.7, -0.5], [0.78, -0.62], [0.7, -0.66], [0, -0.6]], 28), "#F2C230"), part(sphere(0.16), "#C98F1D", [0, -0.7, 0]), part(torus(0.15, 0.05), "#C98F1D", [0, 0.92, 0])], { ball: 0.85 }],
  // Dice
  () => { const pips: G[] = [], put = (x: number, y: number, z: number) => pips.push(part(sphere(0.12, 10, 8), "#1E2430", [x, y, z], [0, 0, 0], [Math.abs(x) > 0.6 ? 0.35 : 1, Math.abs(y) > 0.6 ? 0.35 : 1, Math.abs(z) > 0.6 ? 0.35 : 1]));
    const f = 0.7; put(0, f, 0); for (const [a, b] of [[-0.35, -0.35], [0.35, 0.35]]) put(a, -f, b); for (const [a, b] of [[-0.35, -0.35], [0, 0], [0.35, 0.35]]) put(f, a, b); for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) put(-f, a, b); for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [0, 0], [-0.35, 0.35], [0.35, 0.35]]) put(a, b, f); for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0], [0.35, 0], [-0.35, 0.35], [0.35, 0.35]]) put(a, b, -f);
    return [[part(new RoundedBoxGeometry(1.4, 1.4, 1.4, 4, 0.22), "#F4F1EA"), ...pips], { box: [0.7, 0.7, 0.7] }]; },
  // Button
  () => [[part(cyl(0.9, 0.9, 0.26, 32), "#2BB3C0"), part(torus(0.68, 0.05, 32, 8), "#1E8E99", [0, 0.13, 0], [Math.PI / 2, 0, 0]), ...[[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].map(([x, z]) => part(cyl(0.1, 0.1, 0.28, 10), "#0E4F56", [x, 0.01, z]))], { box: [0.9, 0.14, 0.9] }],
  // Acorn
  () => [[part(lathe([[0, -0.85], [0.3, -0.7], [0.55, -0.3], [0.58, 0.05], [0, 0.05]]), "#D79A55"), part(lathe([[0, 0.45], [0.35, 0.4], [0.66, 0.15], [0.62, -0.02], [0, 0]]), "#7A4E2A"), stem([0, 0.55, 0], 0.25)], { ball: 0.82 }],
  // Pumpkin
  () => { const ribs: G[] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ribs.push(part(sphere(0.48, 14, 10), i % 2 ? "#EC8A2B" : "#F29A3C", [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], [0, -a, 0], [0.75, 1.1, 1])); } return [[...ribs, part(cyl(0.08, 0.12, 0.35, 8), "#4F7A2E", [0.05, 0.6, 0], [0, 0, 0.3])], { ball: 0.9 }]; },
  // Ice cream
  () => [[paintBy(cone(0.45, 1.2, 16), (x, y, z) => ((Math.floor((y + x * 1.2) * 5) + Math.floor((y - z * 1.2) * 5)) % 2 ? "#E0A35A" : "#C98A45")).rotateX(Math.PI).translate(0, -0.35, 0), part(sphere(0.5), "#F7A8C6", [0, 0.38, 0]), part(torus(0.42, 0.1), "#F7A8C6", [0, 0.22, 0], [Math.PI / 2, 0, 0]), part(sphere(0.13), "#D42A45", [0, 0.92, 0])], { ball: 0.9 }],
  // Grapes
  () => { const berries: G[] = []; const at: [number, number, number][] = [[0, 0.5, 0], [-0.32, 0.38, 0.12], [0.32, 0.38, -0.1], [0.05, 0.3, 0.3], [-0.2, 0.05, -0.2], [0.22, 0.05, 0.2], [-0.25, 0.02, 0.22], [0.25, 0.08, -0.25], [0, -0.25, 0], [-0.15, -0.5, 0.1], [0.15, -0.45, -0.08], [0, -0.75, 0]]; at.forEach((p, i) => berries.push(part(sphere(0.24, 12, 10), i % 3 ? "#7B4BC8" : "#8E5ED8", p)));
    return [[...berries, stem([0, 0.8, 0], 0.3), leaf([0.2, 0.82, 0], [0, 0, 0.4], 1.1, "#4F9A3E")], { ball: 0.85 }]; },
  // Alarm clock
  () => [[part(cyl(0.8, 0.8, 0.5, 28), "#E0384E", [0, 0, 0], [Math.PI / 2, 0, 0]), part(cyl(0.64, 0.64, 0.52, 28), "#FFFBF0", [0, 0, 0.02], [Math.PI / 2, 0, 0]), part(new THREE.BoxGeometry(0.06, 0.45, 0.04), "#1E2430", [0, 0.2, 0.29]), part(new THREE.BoxGeometry(0.3, 0.06, 0.04), "#1E2430", [0.15, 0, 0.29]),
    part(sphere(0.3, 14, 8, ), "#F6CE2E", [-0.55, 0.75, 0], [0, 0, 0.5], [1, 0.6, 1]), part(sphere(0.3, 14, 8), "#F6CE2E", [0.55, 0.75, 0], [0, 0, -0.5], [1, 0.6, 1]), part(cyl(0.05, 0.05, 0.3, 6), "#8D96A6", [-0.4, -0.85, 0], [0, 0, 0.5]), part(cyl(0.05, 0.05, 0.3, 6), "#8D96A6", [0.4, -0.85, 0], [0, 0, -0.5])].map((g) => g.rotateX(-Math.PI / 2)), { box: [0.85, 0.3, 0.95] }],
];
export const KINDS = makers.length;

export interface Model { geo: G; shape: Shape }
const cache = new Map<number, Model>();
/** The model for a kind, scaled so it fits a ball of radius 1. */
export function model(k: number): Model {
  let m = cache.get(k); if (m) return m;
  const [parts, shape] = makers[k](), geo = mergeGeometries(parts, false)!; geo.computeBoundingSphere();
  const c = geo.boundingSphere!.center, s = 1 / geo.boundingSphere!.radius; geo.translate(-c.x, -c.y, -c.z); geo.scale(s, s, s); geo.computeBoundingSphere();
  const fit = s; const sh: Shape = "ball" in shape ? { ball: Math.min(1, shape.ball * fit) } : { box: shape.box.map((v) => Math.min(1, v * fit)) as [number, number, number] };
  m = { geo, shape: sh }; cache.set(k, m); return m;
}
