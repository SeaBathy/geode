// Chess in 3D: a wooden board seen from the player's side, with ivory and ebony pieces turned from real profiles,
// a carved knight, soft shadows, and highlights painted on the squares. Squares are found by looking along the
// camera's line, so taps and drags land where they look.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Shown { type: string; white: boolean; x: number; z: number; lift?: number; tip?: number; scale?: number }

function lathe(pts: [number, number][]) { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.LatheGeometry(c.getPoints(48).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 32); }
const BASE: [number, number][] = [[0, 0], [0.36, 0], [0.37, 0.05], [0.33, 0.1], [0.27, 0.13]];
function clean(g: THREE.BufferGeometry) { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute("uv"); if (!x.getAttribute("normal")) x.computeVertexNormals(); return x; }
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return clean(g); };
const geos = new Map<string, THREE.BufferGeometry>();
function shape(type: string) {
  let g = geos.get(type); if (g) return g;
  const parts: THREE.BufferGeometry[] = [];
  if (type === "p") parts.push(clean(lathe([...BASE, [0.2, 0.18], [0.14, 0.38], [0.21, 0.42], [0.21, 0.46], [0.11, 0.49], [0.17, 0.56], [0.18, 0.64], [0.12, 0.72], [0, 0.75]])));
  if (type === "r") { parts.push(clean(lathe([...BASE, [0.24, 0.2], [0.21, 0.62], [0.27, 0.66], [0.28, 0.78], [0, 0.78]]))); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; parts.push(at(new THREE.BoxGeometry(0.11, 0.12, 0.08), Math.cos(a) * 0.22, 0.84, Math.sin(a) * 0.22, 0, -a, 0)); } }
  if (type === "b") { parts.push(clean(lathe([...BASE, [0.2, 0.2], [0.13, 0.52], [0.2, 0.55], [0.2, 0.59], [0.12, 0.62], [0.17, 0.72], [0.17, 0.82], [0.1, 0.94], [0.03, 0.98], [0, 0.98]]))); parts.push(at(new THREE.SphereGeometry(0.055, 12, 8), 0, 1.02, 0)); }
  if (type === "q") { parts.push(clean(lathe([...BASE, [0.22, 0.2], [0.13, 0.6], [0.22, 0.66], [0.22, 0.7], [0.14, 0.74], [0.2, 0.9], [0.23, 1.0], [0.16, 1.02], [0, 1.02]]))); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; parts.push(at(new THREE.SphereGeometry(0.045, 10, 6), Math.cos(a) * 0.2, 1.04, Math.sin(a) * 0.2)); } parts.push(at(new THREE.SphereGeometry(0.07, 12, 8), 0, 1.1, 0)); }
  if (type === "k") { parts.push(clean(lathe([...BASE, [0.23, 0.2], [0.14, 0.64], [0.23, 0.7], [0.23, 0.74], [0.15, 0.78], [0.21, 0.96], [0.2, 1.06], [0, 1.07]]))); parts.push(at(new THREE.BoxGeometry(0.06, 0.24, 0.06), 0, 1.18, 0)); parts.push(at(new THREE.BoxGeometry(0.18, 0.06, 0.06), 0, 1.2, 0)); }
  if (type === "n") {
    parts.push(clean(lathe([...BASE, [0.24, 0.2], [0.22, 0.28], [0, 0.29]])));
    // A horse's head in profile, carved to a thickness: facing -z (toward the far side).
    const s = new THREE.Shape(); const pts = [[0.2, 0.27], [0.24, 0.55], [0.2, 0.78], [0.08, 0.95], [0.02, 1.02], [-0.04, 0.95], [-0.16, 0.86], [-0.3, 0.74], [-0.34, 0.66], [-0.27, 0.6], [-0.12, 0.64], [-0.04, 0.58], [-0.14, 0.42], [-0.2, 0.27]];
    s.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) s.lineTo(x, y); s.closePath();
    const head = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 }); head.translate(0, 0, -0.13); head.rotateY(Math.PI / 2); parts.push(clean(head));
    parts.push(at(new THREE.SphereGeometry(0.03, 8, 6), 0.09, 0.82, -0.12)); parts.push(at(new THREE.SphereGeometry(0.03, 8, 6), -0.09, 0.82, -0.12));
  }
  g = mergeGeometries(parts)!; g.computeVertexNormals(); geos.set(type, g); return g;
}

export class ChessScene {
  private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  private board: THREE.Mesh; private tex: THREE.CanvasTexture; private paint: HTMLCanvasElement; private pieces: THREE.Mesh[] = [];
  private white: THREE.MeshPhysicalMaterial; private black: THREE.MeshPhysicalMaterial; private W = 1; private H = 1; private flip = false; private boardKey = "";
  readonly canvas: HTMLCanvasElement;
  static make(host: HTMLElement, under: HTMLElement) { try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new ChessScene(host, under); } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement) {
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under);
    under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.7;
    this.scene.add(new THREE.HemisphereLight("#fff8ee", "#3a2a1a", 0.6));
    const sun = new THREE.DirectionalLight("#fff1dc", 2.2); sun.position.set(-4, 10, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); sun.shadow.bias = -0.0008; this.scene.add(sun);
    // The board: painted squares in a wooden frame.
    this.paint = document.createElement("canvas"); this.paint.width = this.paint.height = 1024; this.tex = new THREE.CanvasTexture(this.paint); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.board = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 8), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? new THREE.MeshPhysicalMaterial({ map: this.tex, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }) : new THREE.MeshStandardMaterial({ color: "#5A3A20" }))));
    this.board.position.y = -0.1; this.board.receiveShadow = true; this.scene.add(this.board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.3, 8.9), new THREE.MeshPhysicalMaterial({ color: "#6B4022", roughness: 0.4, clearcoat: 0.7 })); frame.position.y = -0.16; frame.receiveShadow = true; this.scene.add(frame);
    this.white = new THREE.MeshPhysicalMaterial({ color: "#F1E7D3", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    this.black = new THREE.MeshPhysicalMaterial({ color: "#2B2D38", roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.1 });
  }
  /** Sizes the view so the board fills the room it has, seen from the player's side. */
  resize(W: number, H: number, flip: boolean) {
    this.W = W; this.H = H; this.flip = flip; this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false); this.cam.aspect = W / H;
    const room = Math.max(0.5, Math.min(W / H, 1.6)); let dist = 12;
    for (let k = 0; k < 8; k++) { this.place(dist); let need = 0; for (const [x, z] of [[-4.45, -4.45], [4.45, -4.45], [-4.45, 4.45], [4.45, 4.45]]) { const v = new THREE.Vector3(x, 0, z).project(this.cam); need = Math.max(need, Math.abs(v.x) / 0.97, Math.abs(v.y) / 0.8); } dist *= need; }
    void room; this.place(dist); this.boardKey = "";
  }
  /** The board's outline on screen: left, top, width and height. */
  outline(): [number, number, number, number] { const pts = [[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([x, z]) => this.screen(x, z)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
  private place(dist: number) { this.cam.position.set(0, dist * 0.82, dist * 0.58); this.cam.lookAt(0, 0, 0.35); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); }
  /** World middle of a square such as "e4". */
  middle(sq: string): [number, number] { const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, x = f - 3.5, z = 3.5 - r; return this.flip ? [-x, -z] : [x, z]; }
  screen(x: number, z: number, y = 0): [number, number] { const v = new THREE.Vector3(x, y, z).project(this.cam); return [(v.x * 0.5 + 0.5) * this.W, (-v.y * 0.5 + 0.5) * this.H]; }
  /** The board point under a screen point. */
  world(px: number, py: number): [number, number] | null { const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((px / this.W) * 2 - 1, -(py / this.H) * 2 + 1), this.cam); const hit = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? [hit.x, hit.z] : null; }
  squareAt(px: number, py: number): string | null { const w = this.world(px, py); if (!w) return null; let [x, z] = w; if (this.flip) { x = -x; z = -z; } const f = Math.floor(x + 4), r = Math.floor(4 - z); return f < 0 || f > 7 || r < 0 || r > 7 ? null : `${"abcdefgh"[f]}${r + 1}`; }
  /** Repaints the squares when what they show changes: tints by square, and dots or rings for moves. */
  squares(key: string, light: string, dark: string, tint: (sq: string) => string | null, marks: [string, boolean][]) {
    if (key === this.boardKey) return; this.boardKey = key; const c = this.paint.getContext("2d")!, s = 128;
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      const sq = `${"abcdefgh"[f]}${r + 1}`, [x, z] = this.middle(sq), px = (x + 3.5) * s, py = (z + 3.5) * s, isDark = (f + r) % 2 === 0, t = tint(sq);
      c.fillStyle = t ?? (isDark ? dark : light); c.fillRect(px, py, s, s);
      const g = c.createLinearGradient(px, py, px + s, py + s); g.addColorStop(0, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(0,0,0,.06)"); c.fillStyle = g; c.fillRect(px, py, s, s);
      c.fillStyle = isDark ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.35)"; c.font = "600 18px Figtree, sans-serif";
      if ((this.flip ? z : -z) === 3.5 || (!this.flip && z === 3.5) || (this.flip && z === -3.5)) { c.textAlign = "right"; c.textBaseline = "bottom"; c.fillText("abcdefgh"[f], px + s - 6, py + s - 4); }
      if ((!this.flip && x === -3.5) || (this.flip && x === 3.5)) { c.textAlign = "left"; c.textBaseline = "top"; c.fillText(`${r + 1}`, px + 6, py + 4); }
    }
    for (const [sq, capture] of marks) { const [x, z] = this.middle(sq), px = (x + 4) * s, py = (z + 4) * s; c.fillStyle = c.strokeStyle = "rgba(23,58,52,.72)"; if (capture) { c.lineWidth = 9; c.beginPath(); c.arc(px, py, s * 0.42, 0, 7); c.stroke(); } else { c.beginPath(); c.arc(px, py, s * 0.15, 0, 7); c.fill(); } }
    this.tex.needsUpdate = true;
  }
  /** Draws the pieces where they are now. */
  draw(list: Shown[]) {
    while (this.pieces.length < list.length) { const m = new THREE.Mesh(shape("p"), this.white); m.castShadow = true; m.receiveShadow = true; this.scene.add(m); this.pieces.push(m); }
    this.pieces.forEach((m, i) => {
      const p = list[i]; m.visible = !!p; if (!p) return;
      m.geometry = shape(p.type); m.material = p.white ? this.white : this.black; m.position.set(p.x, (p.lift ?? 0), p.z);
      // Knights look across the board toward the other side.
      m.rotation.set(p.tip ?? 0, (p.white !== this.flip ? 0 : Math.PI) + (p.type === "n" ? 0 : 0), 0); m.scale.setScalar(p.scale ?? 1);
    });
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
