// Darts in 3D: a sisal board with metal wires and a rubber surround in a wooden cabinet, under a spotlight, and darts
// with steel tips, knurled barrels and gem-coloured flights that fly in and stick out of the board at an angle.
// The view is square-on and true to size, so a point on the board is exactly where it was in the flat game.
import { grain } from "../klondike/table";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ramps } from "../../art";
import * as r from "./rules";

/** The board face, painted once at a size fit for the screen. */
/** An old pub wall: worn bricks with pale joints, repeating every 220 pixels. */
function bricks(light: boolean, across: number, down: number) {
  const e = document.createElement("canvas"); e.width = e.height = 512; const c = e.getContext("2d")!; c.fillStyle = light ? "#C9B9A2" : "#3B2D27"; c.fillRect(0, 0, 512, 512); let seed = 21; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), h = 64, w = 128;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const t = Math.floor(rnd() * 4), col = (light ? ["#B8714F", "#C47E58", "#A9623F", "#BC7752"] : ["#6E3323", "#7C3B28", "#5E2A1D", "#74402C"])[t], q = rnd() * 6; for (const o of [0, -512]) { const bx = x * w + (y % 2 ? w / 2 : 0) + o + 4, by = y * h + 4; c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.roundRect(bx + 1, by + 3, w - 8, h - 8, 5); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(bx, by, w - 8, h - 8, 5); c.fill(); c.fillStyle = "rgba(255,220,180,.10)"; c.fillRect(bx + 5, by + 2, w - 18, 3); c.fillStyle = "rgba(0,0,0,.10)"; c.beginPath(); c.ellipse(bx + 40 + q * 6, by + 30, 22 + q, 9, 0.3, 0, 7); c.fill(); } }
  c.fillStyle = c.createPattern(grain(), "repeat")!; c.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(across, down); return t;
}
function boardTexture(px: number) {
  const e = document.createElement("canvas"); e.width = e.height = px; const c = e.getContext("2d")!, R = px / 2 / 1.0, cx = px / 2, cy = px / 2;
  for (let i = 0; i < 20; i++) {
    const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + Math.PI / 10, dark = i % 2 === 0;
    const fill = (r0: number, r1: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r1 * R, a0, a1); c.arc(cx, cy, r0 * R, a1, a0, true); c.closePath(); c.fill(); };
    fill(0.094, 1, dark ? "#1E2128" : "#EDE3C8"); fill(0.582, 0.629, dark ? ramps[2][1] : ramps[1][1]); fill(0.953, 1, dark ? ramps[2][1] : ramps[1][1]);
  }
  c.fillStyle = ramps[1][1]; c.beginPath(); c.arc(cx, cy, R * 0.094, 0, 7); c.fill(); c.fillStyle = ramps[2][1]; c.beginPath(); c.arc(cx, cy, R * 0.037, 0, 7); c.fill();
  // Sisal: fine speckle so the face looks pressed from fibre, not painted.
  c.fillStyle = c.createPattern(grain(), "repeat")!; c.fillRect(0, 0, px, px); c.translate(97, 61); c.fillRect(-97, -61, px, px);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class DartScene {
  private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 5000);
  private board = new THREE.Group(); private darts: THREE.Group[] = []; private flyer: THREE.Group; private R = 100; private cx = 0; private cy = 0;
  readonly canvas: HTMLCanvasElement;
  static make(host: HTMLElement, under: HTMLElement) { try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new DartScene(host, under); } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement) {
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; host.insertBefore(this.canvas, under);
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.32;
    this.scene.add(this.board); this.flyer = this.makeDart(); this.flyer.visible = false; this.scene.add(this.flyer);
  }
  /** Builds the room and the board for this screen: cx, cy and R are the board's middle and radius in pixels. */
  resize(W: number, H: number, cx: number, cy: number, R: number, light: boolean) {
    this.cx = cx; this.cy = cy; this.R = R;
    this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false);
    Object.assign(this.cam, { left: 0, right: W, top: 0, bottom: -H }); this.cam.position.set(0, 0, 1000); this.cam.lookAt(0, 0, 0); this.cam.updateProjectionMatrix();
    this.board.clear(); for (const l of this.scene.children.filter((o) => (o as THREE.Light).isLight)) this.scene.remove(l);
    // A wall with soft light from a spot above the board.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshStandardMaterial({ map: bricks(light, (W * 2) / 220, (H * 2) / 220), roughness: 0.92 })); wall.position.set(W / 2, -H / 2, -60); wall.receiveShadow = true; this.board.add(wall);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.29, R * 1.29, 20, 96), new THREE.MeshStandardMaterial({ color: "#6B3F22", roughness: 0.45 })); cab.rotation.x = Math.PI / 2; cab.position.set(cx, -cy, -45); cab.receiveShadow = true; cab.castShadow = true; this.board.add(cab);
    const surround = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.2, R * 1.2, 14, 96), new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.8 })); surround.rotation.x = Math.PI / 2; surround.position.set(cx, -cy, -22); surround.receiveShadow = true; this.board.add(surround);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 16, 96), [new THREE.MeshStandardMaterial({ color: "#1A1A1A" }), new THREE.MeshStandardMaterial({ map: boardTexture(Math.min(2048, Math.ceil(R * 2 * Math.min(devicePixelRatio || 1, 2)))), roughness: 0.95 }), new THREE.MeshStandardMaterial({ color: "#1A1A1A" })]);
    face.rotation.x = Math.PI / 2; face.position.set(cx, -cy, -16); face.receiveShadow = true; this.board.add(face);
    // The metal spider: rings and twenty wires between the segments.
    const wire = new THREE.MeshStandardMaterial({ color: "#D8DCE4", metalness: 1, roughness: 0.25 }), w = Math.max(0.8, R * 0.006);
    for (const q of [0.037, 0.094, 0.582, 0.629, 0.953, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(q * R, w, 6, 96), wire); ring.position.set(cx, -cy, -7.5); this.board.add(ring); }
    for (let i = 0; i < 20; i++) { const a = ((i * 18 - 9 - 90) * Math.PI) / 180, len = R * (1 - 0.094), m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, len, 5), wire); m.position.set(cx + Math.cos(a) * R * (0.094 + (1 - 0.094) / 2), -cy - Math.sin(a) * R * (0.094 + (1 - 0.094) / 2), -7.5); m.rotation.z = -a + Math.PI / 2; this.board.add(m); }
    // Numbers on the ring, raised in metal.
    const nums = document.createElement("canvas"); nums.width = nums.height = 1024; const nc = nums.getContext("2d")!; nc.fillStyle = "#E9ECF2"; nc.font = "800 64px Figtree, sans-serif"; nc.textAlign = "center"; nc.textBaseline = "middle";
    for (let i = 0; i < 20; i++) { const am = ((i * 18 - 90) * Math.PI) / 180; nc.fillText(`${r.ORDER[i]}`, 512 + Math.cos(am) * 512 * 0.91, 512 + Math.sin(am) * 512 * 0.91); }
    const nt = new THREE.CanvasTexture(nums); nt.colorSpace = THREE.SRGBColorSpace; const numPlane = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.4, R * 2.4), new THREE.MeshStandardMaterial({ map: nt, transparent: true, metalness: 0.6, roughness: 0.3 })); numPlane.position.set(cx, -cy, -14.5); this.board.add(numPlane);
    const spot = new THREE.SpotLight("#ffedd0", 2.5, 0, 0.42, 0.9, 0); spot.position.set(cx - R * 0.2, -cy + R * 2.4, R * 3); spot.target.position.set(cx, -cy, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
    this.scene.add(spot, spot.target, new THREE.HemisphereLight("#ffe9cf", "#3a2a20", 0.5));
    for (const d of this.darts) d.scale.setScalar(R / 100); this.flyer.scale.setScalar(R / 100);
    this.draw();
  }
  /** A dart pointing along +z (out of the board), its tip at the origin. Sized for a board of radius 150. */
  private makeDart() {
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: "#E3E7EE", metalness: 1, roughness: 0.2 }), tung = new THREE.MeshStandardMaterial({ color: "#5A606C", metalness: 0.9, roughness: 0.35 }), shaftMat = new THREE.MeshStandardMaterial({ color: "#1E2430", roughness: 0.4 }), flight = new THREE.MeshStandardMaterial({ color: ramps[0][1], side: THREE.DoubleSide, roughness: 0.5 });
    const add = (m: THREE.Mesh, z: number) => { m.rotation.x = Math.PI / 2; m.position.z = z; m.castShadow = true; g.add(m); };
    add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 14, 10), steel), 7); (g.children[0] as THREE.Mesh).rotation.x = -Math.PI / 2;
    add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.6, 22, 14), tung), 24);
    for (let k = 0; k < 5; k++) add(new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.35, 4, 14), tung), 16 + k * 4);
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 22, 10), shaftMat), 46);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, f = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 18), flight); f.position.set(Math.cos(a) * 6, Math.sin(a) * 6, 52); f.rotation.z = a; f.castShadow = true; g.add(f); }
    g.userData.flight = flight; return g;
  }
  private dart(i: number) { while (this.darts.length <= i) { const d = this.makeDart(); d.scale.setScalar(this.R / 100); this.scene.add(d); this.darts.push(d); } return this.darts[i]; }
  /** Point in the board's units (radius 1) to the world. */
  private at(x: number, y: number) { return new THREE.Vector3(this.cx + x * this.R, -this.cy - y * this.R, -7); }
  /** Darts stuck in the board this round, and maybe one in flight from a screen point to a board point. */
  set(stuck: { x: number; y: number; n: number }[], flying: { from: [number, number]; to: { x: number; y: number }; k: number } | null) {
    this.darts.forEach((d) => (d.visible = false));
    stuck.forEach((s, i) => { const d = this.dart(i), p = this.at(s.x, s.y); d.visible = true; d.position.copy(p); d.rotation.set(-0.62 + ((s.n * 7) % 5) * 0.05, 0.5 + ((s.n * 3) % 5) * 0.06, (s.n * 1.3) % 6.3); (d.userData.flight as THREE.MeshStandardMaterial).color.set(ramps[[0, 2, 1, 4][s.n % 4]][1]); });
    this.flyer.visible = !!flying;
    if (flying) {
      const to = this.at(flying.to.x, flying.to.y), from = new THREE.Vector3(flying.from[0], -flying.from[1], 400), k = flying.k, p = from.clone().lerp(to, k);
      p.y += Math.sin(k * Math.PI) * this.R * 0.35; this.flyer.position.copy(p); this.flyer.rotation.set(-0.35 - (1 - k) * 0.5, 0.3, k * 6); this.flyer.scale.setScalar((this.R / 100) * (1 + (1 - k) * 0.8));
    }
    this.draw();
  }
  private draw() { this.ren.render(this.scene, this.cam); }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
