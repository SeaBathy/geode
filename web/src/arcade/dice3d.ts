// Real 3D dice for any game: a see-through layer over the game's own canvas that draws dice with rounded edges,
// pips and soft shadows, and rolls them so they tumble, bounce and land on the values the game chose. Taps go
// through to the game underneath. Draws only while something moves. Null where the phone can't draw 3D.
import { frameNow } from "./clock";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface DieSpot { x: number; y: number; size: number; value: number; held?: boolean; hidden?: boolean; colour?: string; dim?: boolean }
interface Roll { from: THREE.Vector3; to: THREE.Vector3; spinAxis: THREE.Vector3; spins: number; t: number; d: number; end: THREE.Quaternion; hops: number }

/** Which side of the die is up for each value: opposite sides add up to seven. */
const UP: Record<number, THREE.Vector3> = { 1: new THREE.Vector3(0, 1, 0), 6: new THREE.Vector3(0, -1, 0), 2: new THREE.Vector3(1, 0, 0), 5: new THREE.Vector3(-1, 0, 0), 3: new THREE.Vector3(0, 0, 1), 4: new THREE.Vector3(0, 0, -1) };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

let pipGeo: THREE.BufferGeometry | null = null;
/** All 21 pips of a die as one shape, slightly sunk into each face. */
function pips() {
  if (pipGeo) return pipGeo;
  const parts: THREE.BufferGeometry[] = [], s = 0.24, out = 0.508;
  for (const [v, axis] of Object.entries(UP)) for (const [a, b] of PIPS[+v]) {
    const g = new THREE.CylinderGeometry(0.092, 0.092, 0.012, 20);
    const n = axis.clone(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); g.applyQuaternion(q);
    const u = Math.abs(n.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), w = new THREE.Vector3().crossVectors(n, u);
    const p = n.clone().multiplyScalar(out).addScaledVector(u, a * s).addScaledVector(w, b * s); g.translate(p.x, p.y, p.z); parts.push(g);
  }
  return (pipGeo = mergeGeometries(parts)!);
}

export class Dice3D {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(18, 1, 1, 5000);
  private dice: THREE.Group[] = []; private rolls = new Map<number, Roll>(); private spots: DieSpot[] = [];
  private frame = 0; private last = 0; private height = 1000; private dead = false;
  private body: THREE.MeshPhysicalMaterial; private pipMat = new THREE.MeshStandardMaterial({ color: "#1E2430", roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private bodyGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.16);
  readonly canvas: HTMLCanvasElement;

  static make(host: HTMLElement, colour = "#FBF8F1"): Dice3D | null {
    try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new Dice3D(host, colour); } catch { return null; }
  }
  private constructor(host: HTMLElement, colour: string) {
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }); host.append(this.canvas);
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.body = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const hemi = new THREE.HemisphereLight("#ffffff", "#8a7a6a", 1.1), sun = new THREE.DirectionalLight("#fff6e8", 2.2); sun.position.set(-200, 1600, -350); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(hemi, sun, sun.target); this.sun = sun;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.3 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; this.scene.add(catcher); this.catcher = catcher;
  }
  private sun: THREE.DirectionalLight; private catcher: THREE.Mesh;

  /** The layer's size in CSS pixels; the table under it is the plane y = 0, one unit to a pixel. */
  resize(W: number, H: number) {
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(W, H, false);
    this.height = H / 2 / Math.tan((18 * Math.PI) / 360); this.cam.aspect = W / H; this.cam.position.set(W / 2, this.height, H / 2 + this.height * 0.08); this.cam.lookAt(W / 2, 0, H / 2); this.cam.updateProjectionMatrix();
    Object.assign(this.sun.shadow.camera, { left: -W, right: W, top: H, bottom: -H, near: 10, far: 3000 }); this.sun.position.set(W / 2 - 200, 1600, H / 2 - 350); this.sun.target.position.set(W / 2, 0, H / 2); this.sun.shadow.camera.updateProjectionMatrix();
    this.catcher.scale.set(W * 2, H * 2, 1); this.catcher.position.set(W / 2, 0, H / 2); this.wake();
  }
  private die(i: number) {
    while (this.dice.length <= i) { const g = new THREE.Group(), b = new THREE.Mesh(this.bodyGeo, this.body.clone()), p = new THREE.Mesh(pips(), this.pipMat); b.castShadow = true; g.add(b, p); this.scene.add(g); this.dice.push(g); }
    return this.dice[i];
  }
  private rest(value: number, yaw: number) { return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(UP[value] ?? UP[1], new THREE.Vector3(0, 1, 0))); }
  /** Where the dice rest and what they show. Dice that are rolling keep rolling to their new place. */
  set(spots: DieSpot[]) {
    this.spots = spots;
    spots.forEach((s, i) => {
      const g = this.die(i); g.visible = !s.hidden && s.value >= 1 && s.value <= 6; if (!g.visible) return;
      g.scale.setScalar(s.size * 0.92); const mat = (g.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      mat.color.set(s.colour ?? "#FBF8F1"); mat.emissive.set(s.held ? "#C98A14" : "#000000"); mat.emissiveIntensity = s.held ? 0.35 : 0; mat.transparent = !!s.dim; mat.opacity = s.dim ? 0.4 : 1;
      if (!this.rolls.has(i)) { g.position.set(s.x, s.size / 2 + (s.held ? s.size * 0.18 : 0), s.y); g.quaternion.copy(this.rest(s.value, ((i * 37) % 7 - 3) * 0.05)); }
    });
    for (let i = spots.length; i < this.dice.length; i++) this.dice[i].visible = false;
    this.wake();
  }
  /** Rolls some dice from a point on the table to their spots, tumbling and bouncing. Resolves when they land. */
  roll(which: number[], from: [number, number], calm = false, dur?: number): Promise<void> {
    which.forEach((i, k) => {
      const s = this.spots[i]; if (!s) return; const a = Math.random() * Math.PI * 2;
      this.rolls.set(i, { from: new THREE.Vector3(from[0] + Math.cos(a) * s.size * 0.4, s.size * 2.2, from[1] + Math.sin(a) * s.size * 0.4), to: new THREE.Vector3(s.x, s.size / 2, s.y), spinAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spins: 2.2 + Math.random() * 1.6, t: -k * 0.05, d: calm ? 0.2 : (dur ?? 0.75) + Math.random() * 0.25, end: this.rest(s.value, ((i * 37) % 7 - 3) * 0.05), hops: 3 });
    });
    this.wake();
    return new Promise((done) => { const check = () => (this.dead || !which.some((i) => this.rolls.has(i)) ? done() : setTimeout(check, 50)); check(); });
  }
  get rolling() { return this.rolls.size > 0; }
  private key = NaN;
  /** For games that draw their dice every frame: where they are now, and a number that changes with every roll. */
  show(spots: DieSpot[], key: number, from: [number, number], calm = false, dur = 0.5) {
    this.set(spots); if (key === this.key) return; const first = Number.isNaN(this.key); this.key = key;
    if (!first) void this.roll(spots.map((sp, i) => (sp.hidden ? -1 : i)).filter((i) => i >= 0), from, calm, dur);
  }
  private wake() { if (!this.frame && !this.dead) { this.last = frameNow(); this.frame = requestAnimationFrame((t) => this.step(t)); } }
  private step(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.frame = 0;
    for (const [i, k] of this.rolls) {
      k.t += dt; const g = this.dice[i]; if (k.t < 0) continue; const q = Math.min(1, k.t / k.d), e = 1 - (1 - q) ** 2;
      // Along the table with bounces that shrink, turning less and less until it settles on its value.
      const bounce = Math.abs(Math.sin(q * Math.PI * k.hops)) * (1 - q) ** 1.5 * k.from.y * 0.9;
      g.position.lerpVectors(k.from, k.to, e); g.position.y = k.to.y + bounce;
      const left = (1 - e) ** 1.6 * k.spins * Math.PI * 2; g.quaternion.copy(k.end).premultiply(new THREE.Quaternion().setFromAxisAngle(k.spinAxis, left));
      if (q >= 1) { this.rolls.delete(i); const s = this.spots[i]; if (s) g.position.y = s.size / 2 + (s.held ? s.size * 0.18 : 0); }
    }
    this.r.render(this.scene, this.cam);
    if (this.rolls.size && !this.frame) this.frame = requestAnimationFrame((t) => this.step(t));
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.frame); this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove(); }
}
