// The casino in 3D. A table under the cards: deep felt with the house rules printed on it, a padded leather armrest
// with a polished wood edge, lit by a warm lamp over a dark room. It is drawn only when the size or look changes, so it
// costs nothing while you play. Chips are real little 3D models, rendered once per value and reused as pictures.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mix } from "../art";

export interface Cloth { felt: string; text?: string[]; arc?: number; rail?: string; /** An oval table in a room instead of felt to the edges: centre and radii in screen pixels. */ oval?: (W: number, H: number) => { cx: number; cy: number; rx: number; ry: number } }
const gl = () => { try { const t = document.createElement("canvas"), g = t.getContext("webgl2") || t.getContext("webgl"); (g as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } };

export class CasinoRoom {
  readonly canvas = document.createElement("canvas"); private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(28, 1, 1, 6000);
  private group = new THREE.Group(); private key = "";
  static make(host: HTMLElement, under: HTMLElement, cloth: Cloth) { if (!gl()) return null; try { return new CasinoRoom(host, under, cloth); } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement, private cloth: Cloth) {
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under); under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color("#07090C"); this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.25;
    this.scene.add(this.group, new THREE.HemisphereLight("#FFE9C8", "#101018", 0.35));
  }
  /** Builds and draws the table for a screen W x H (CSS pixels). Call on resize; it does nothing if nothing changed. */
  draw(W: number, H: number) {
    const key = `${W} ${H}`; if (key === this.key) return; this.key = key;
    this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false);
    // World units are screen pixels, the camera straight above the middle, so the felt lines up with the cards.
    const fov = (this.cam.fov * Math.PI) / 180, z = H / 2 / Math.tan(fov / 2); this.cam.aspect = W / H; this.cam.position.set(W / 2, -H / 2, z); this.cam.lookAt(W / 2, -H / 2, 0); this.cam.far = z * 3; this.cam.updateProjectionMatrix();
    this.group.clear(); for (const o of [...this.scene.children]) if ((o as THREE.Light).isLight && !(o instanceof THREE.HemisphereLight)) this.scene.remove(o);
    if (this.cloth.oval) { this.ovalTable(W, H, z, this.cloth.oval(W, H)); return; }
    const rail = Math.max(16, Math.min(W, H) * 0.045), x0 = 2, y0 = 2, w = W - 4, h = H - 4;
    // The felt, with a fine weave and the printed rules.
    const fx = document.createElement("canvas"), k = 1.5; fx.width = Math.ceil(W * k); fx.height = Math.ceil(H * k); const g = fx.getContext("2d")!; g.scale(k, k);
    const base = this.cloth.felt, grad = g.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, Math.max(W, H) * 0.7); grad.addColorStop(0, mix(base, "#ffffff", 0.06)); grad.addColorStop(1, mix(base, "#000000", 0.25)); g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H * 0.06; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.05)"; g.fillRect(Math.random() * W, Math.random() * H, 1, 1.6); }
    if (this.cloth.text) { g.fillStyle = "rgba(255,226,160,.33)"; g.textAlign = "center"; g.textBaseline = "middle"; this.cloth.text.forEach((t, i) => { g.font = `${i ? 600 : 800} ${i ? 10 : 13}px Figtree, sans-serif`; g.fillText(t, W / 2, (this.cloth.arc ?? H * 0.3) + i * 16); }); g.strokeStyle = "rgba(255,226,160,.22)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(W / 2, (this.cloth.arc ?? H * 0.3) - 26, W * 0.6, H * 0.16, 0, 0.2, Math.PI - 0.2); g.stroke(); }
    const ft = new THREE.CanvasTexture(fx); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 4;
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 })); felt.position.set(W / 2, -H / 2, 0); felt.receiveShadow = true; this.group.add(felt);
    // The padded armrest: a rounded ring of leather around the felt, and a strip of polished wood under it.
    const ring = (inset: number, r: number) => { const s = new THREE.Shape(); s.moveTo(x0 - 60, -(y0 - 60)); s.lineTo(x0 + w + 60, -(y0 - 60)); s.lineTo(x0 + w + 60, -(y0 + h + 60)); s.lineTo(x0 - 60, -(y0 + h + 60)); s.closePath(); const hole = new THREE.Path(), a = x0 + inset, b = y0 + inset, cw = w - inset * 2, ch = h - inset * 2; hole.moveTo(a + r, -b); hole.lineTo(a + cw - r, -b); hole.quadraticCurveTo(a + cw, -b, a + cw, -(b + r)); hole.lineTo(a + cw, -(b + ch - r)); hole.quadraticCurveTo(a + cw, -(b + ch), a + cw - r, -(b + ch)); hole.lineTo(a + r, -(b + ch)); hole.quadraticCurveTo(a, -(b + ch), a, -(b + ch - r)); hole.lineTo(a, -(b + r)); hole.quadraticCurveTo(a, -b, a + r, -b); s.holes.push(hole); return s; };
    const leather = new THREE.Mesh(new THREE.ExtrudeGeometry(ring(rail * 0.9, rail * 1.8), { depth: rail * 0.3, bevelEnabled: true, bevelSize: rail * 0.55, bevelThickness: rail * 0.6, bevelSegments: 8, curveSegments: 24 }), new THREE.MeshStandardMaterial({ color: this.cloth.rail ?? "#1E0F08", roughness: 0.72, envMapIntensity: 0.15 }));
    leather.position.z = rail * 0.3; leather.castShadow = true; this.group.add(leather);
    const wood = new THREE.Mesh(new THREE.ExtrudeGeometry(ring(rail * 1.55, rail * 2.4), { depth: 2, bevelEnabled: true, bevelSize: 2, bevelThickness: 2, bevelSegments: 3, curveSegments: 24 }), new THREE.MeshPhysicalMaterial({ color: "#4A2810", roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.3 }));
    wood.position.z = 1; wood.receiveShadow = true; this.group.add(wood);
    // A warm lamp over the middle of the table, and a softer fill.
    const lamp = new THREE.SpotLight("#FFE2B0", 2.2, 0, Math.PI / 3.2, 0.85, 0); lamp.position.set(W / 2, -H * 0.42, z * 0.55); lamp.target.position.set(W / 2, -H * 0.45, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); this.scene.add(lamp, lamp.target);
    const fill = new THREE.DirectionalLight("#AFC4FF", 0.35); fill.position.set(-W, H, z); this.scene.add(fill);
    this.ren.render(this.scene, this.cam);
  }
  /** A poker table: an oval of felt with a padded rail and wooden edge, on a dark carpet, under a hanging lamp. */
  private ovalTable(W: number, H: number, z: number, o: { cx: number; cy: number; rx: number; ry: number }) {
    const { cx, cy, rx, ry } = o, rail = Math.max(14, Math.min(rx, ry) * 0.09);
    // Carpet, with a faint pattern.
    const pc = document.createElement("canvas"); pc.width = pc.height = 256; const pg = pc.getContext("2d")!; pg.fillStyle = "#1B0E12"; pg.fillRect(0, 0, 256, 256); pg.strokeStyle = "rgba(200,150,90,.08)"; pg.lineWidth = 3; for (let i = 0; i < 4; i++) { pg.beginPath(); pg.arc(128, 128, 30 + i * 28, 0, 7); pg.stroke(); }
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(W / 180, H / 180);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, H * 1.6), new THREE.MeshStandardMaterial({ map: pt, roughness: 1 })); floor.position.set(W / 2, -H / 2, -rail * 3); floor.receiveShadow = true; this.group.add(floor);
    const ellipse = (a: number, b: number) => { const sh = new THREE.Shape(); sh.absellipse(cx, -cy, a, b, 0, Math.PI * 2, false, 0); return sh; };
    // The felt, with a faint inner line where the cards go.
    const fx = document.createElement("canvas"), k = 1.2; fx.width = Math.ceil(W * k); fx.height = Math.ceil(H * k); const g = fx.getContext("2d")!; g.scale(k, k);
    const grad = g.createRadialGradient(cx, cy, 10, cx, cy, Math.max(rx, ry)); grad.addColorStop(0, mix(this.cloth.felt, "#ffffff", 0.1)); grad.addColorStop(1, mix(this.cloth.felt, "#000000", 0.3)); g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H * 0.05; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.05)"; g.fillRect(Math.random() * W, Math.random() * H, 1, 1.6); }
    g.strokeStyle = "rgba(255,226,160,.25)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx, cy, rx * 0.72, ry * 0.62, 0, 0, 7); g.stroke();
    if (this.cloth.text) { g.fillStyle = "rgba(255,226,160,.3)"; g.font = "800 12px Figtree, sans-serif"; g.textAlign = "center"; g.fillText(this.cloth.text[0], cx, cy + ry * 0.48); }
    const ft = new THREE.CanvasTexture(fx); ft.colorSpace = THREE.SRGBColorSpace;
    const feltGeo = new THREE.ShapeGeometry(ellipse(rx, ry), 64), pos = feltGeo.attributes.position, uv = feltGeo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W, 1 + pos.getY(i) / H);
    const felt = new THREE.Mesh(feltGeo, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 })); felt.receiveShadow = true; this.group.add(felt);
    // The padded rail: a ring of leather, and the table's wooden body under it.
    const ring = ellipse(rx + rail * 1.9, ry + rail * 1.9), hole = new THREE.Path(); hole.absellipse(cx, -cy, rx, ry, 0, Math.PI * 2, true, 0); ring.holes.push(hole);
    const leather = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: rail * 0.4, bevelEnabled: true, bevelSize: rail * 0.55, bevelThickness: rail * 0.55, bevelSegments: 8, curveSegments: 96 }), new THREE.MeshStandardMaterial({ color: this.cloth.rail ?? "#1E0F08", roughness: 0.62, envMapIntensity: 0.2 }));
    leather.position.z = rail * 0.2; leather.castShadow = true; this.group.add(leather);
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(ellipse(rx + rail * 2.4, ry + rail * 2.4), { depth: rail * 2.2, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 3, curveSegments: 96 }), new THREE.MeshPhysicalMaterial({ color: "#4A2810", roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.3 }));
    body.position.z = -rail * 2.6 - 6; body.castShadow = true; body.receiveShadow = true; this.group.add(body);
    const lamp = new THREE.SpotLight("#FFE2B0", 1.15, 0, Math.PI / 2.6, 0.9, 0); lamp.position.set(cx, -cy, z * 0.75); lamp.target.position.set(cx, -cy, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); this.scene.add(lamp, lamp.target);
    const fill = new THREE.DirectionalLight("#AFC4FF", 0.25); fill.position.set(-W, H, z); this.scene.add(fill);
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}

// ---- chips --------------------------------------------------------------------------------
let chipRen: THREE.WebGLRenderer | null = null, chipFail = false, chipEnv: THREE.Texture | null = null;
const chipArt = new Map<string, HTMLCanvasElement>();
/** A picture of a 3D chip seen from a little above, `px` pixels wide, or null where WebGL is missing. */
export function chipPicture(value: number, base: string, spot: string, face: (c: CanvasRenderingContext2D, r: number) => void, px: number): HTMLCanvasElement | null {
  if (chipFail) return null; const size = px <= 48 ? 48 : px <= 96 ? 96 : 160, key = `${value} ${base} ${size}`; const had = chipArt.get(key); if (had) return had;
  try {
    if (!chipRen) { if (!gl()) { chipFail = true; return null; } chipRen = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); chipRen.outputColorSpace = THREE.SRGBColorSpace; chipRen.toneMapping = THREE.ACESFilmicToneMapping; }
    const S = size * 2, ren = chipRen; ren.setPixelRatio(1); ren.setSize(S, S, false);
    chipEnv ??= new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; const scene = new THREE.Scene(); scene.environment = chipEnv; scene.environmentIntensity = 0.6;
    const top = document.createElement("canvas"); top.width = top.height = 256; const tc = top.getContext("2d")!; tc.translate(128, 128); face(tc, 128);
    const edge = document.createElement("canvas"); edge.width = 512; edge.height = 32; const ec = edge.getContext("2d")!; ec.fillStyle = base; ec.fillRect(0, 0, 512, 32); ec.fillStyle = spot; for (let i = 0; i < 8; i++) ec.fillRect(i * 64 + 16, 0, 32, 32);
    const tt = new THREE.CanvasTexture(top), et = new THREE.CanvasTexture(edge); tt.colorSpace = et.colorSpace = THREE.SRGBColorSpace;
    const mat = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const chip = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.24, 64), [mat(et), mat(tt), mat(tt)]); chip.rotation.y = 0.4; scene.add(chip);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 4.4, 1.6); cam.lookAt(0, -0.05, 0);
    scene.add(new THREE.HemisphereLight("#ffffff", "#333", 0.9)); const sun = new THREE.DirectionalLight("#fff3e0", 2.2); sun.position.set(-2, 5, 3); scene.add(sun);
    ren.render(scene, cam);
    const out = document.createElement("canvas"); out.width = out.height = size * 2; out.getContext("2d")!.drawImage(ren.domElement, 0, 0); chipArt.set(key, out);
    for (const m of chip.material as THREE.Material[]) m.dispose(); chip.geometry.dispose(); tt.dispose(); et.dispose();
    return out;
  } catch { chipFail = true; return null; }
}
