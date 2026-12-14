// Crystal Tower in 3D: glossy crystal slabs seen from a corner, lit from above so each floor shades the one below,
// with the cut-off pieces tumbling away. Drawn under the stage's canvas, which keeps the score, words and rings.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface Box3 { x: number; z: number; w: number; d: number; y: number; h: number; colour: string; alpha?: number; shine?: number; spin?: number }
// World units per stage unit across, and per floor up, so the picture keeps the flat game's size.
const AX = 1.1, UP = 1.16;

export class TowerScene {
  private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400); private pool: THREE.Mesh[] = []; private geo = new THREE.BoxGeometry(1, 1, 1); private sun: THREE.DirectionalLight;
  readonly canvas = document.createElement("canvas");
  static make(host: HTMLElement, under: HTMLElement) { try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new TowerScene(host, under); } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement) {
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under); under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55;
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#334", 0.8));
    const sun = (this.sun = new THREE.DirectionalLight("#fff4e4", 2)); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 80 }); sun.shadow.bias = -0.0006; this.scene.add(sun, sun.target);
  }
  /** One frame. view is the stage's fit; mid is where (0, lift, 0) should sit on the stage; W and H the host size. */
  draw(view: { scale: number; left: number; top: number }, mid: [number, number], W: number, H: number, lift: number, list: Box3[]) {
    this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); const size = this.ren.getSize(new THREE.Vector2()); if (size.x !== W || size.y !== H) this.ren.setSize(W, H, false);
    // A true corner view: every edge keeps its length on screen as the flat picture had it.
    const k = Math.sqrt(2 / 3), px = view.left + mid[0] * view.scale, py = view.top + mid[1] * view.scale, u = view.scale; void k;
    const target = new THREE.Vector3(0, lift * UP, 0); this.cam.position.copy(target).add(new THREE.Vector3(30, 30, 30)); this.cam.lookAt(target);
    Object.assign(this.cam, { left: -px / u, right: (W - px) / u, top: py / u, bottom: -(H - py) / u }); this.cam.updateProjectionMatrix();
    this.sun.position.set(target.x - 6, target.y + 16, target.z + 9); this.sun.target.position.copy(target);
    while (this.pool.length < list.length) { const m = new THREE.Mesh(this.geo, new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.05, sheen: 0.4 })); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.pool.push(m); }
    this.pool.forEach((m, i) => {
      const b = list[i]; m.visible = !!b; if (!b) return; const mat = m.material as THREE.MeshPhysicalMaterial;
      mat.color.set(b.colour); mat.emissive.set(b.colour); mat.emissiveIntensity = 0.08 + (b.shine ?? 0) * 0.7;
      const a = b.alpha ?? 1; mat.transparent = a < 1; mat.opacity = a; mat.depthWrite = a >= 1;
      m.scale.set(b.w * AX, b.h * UP, b.d * AX); m.position.set(b.x * AX, (b.y + b.h / 2) * UP, b.z * AX); m.rotation.set((b.spin ?? 0) * 1.3, 0, (b.spin ?? 0) * 0.9);
      m.castShadow = a >= 1;
    });
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
