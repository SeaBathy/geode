// The roulette wheel in 3D: a polished wooden bowl with a ball track, the turning wheel head with its 37 numbered
// pockets and frets, a chrome turret in the middle, and an ivory ball that runs the track and drops into its pocket.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RED, WHEEL } from "./game";

const SEG = (Math.PI * 2) / 37;
export class WheelScene {
  readonly canvas = document.createElement("canvas"); private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private head = new THREE.Group(); private ball: THREE.Mesh; private size = "";
  static make(host: HTMLElement, under: HTMLElement) { try { const t = document.createElement("canvas"), g = t.getContext("webgl2") || t.getContext("webgl"); (g as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); return g ? new WheelScene(host, under) : null; } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement) {
    this.canvas.style.cssText = "position:absolute;left:0;top:0;display:block;pointer-events:none"; host.insertBefore(this.canvas, under); under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.5;
    this.scene.add(new THREE.HemisphereLight("#FFF1DC", "#1A1208", 0.5));
    const lamp = new THREE.SpotLight("#FFE6BF", 40, 0, 0.7, 0.7, 1.4); lamp.position.set(0.6, 7, 1.5); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); this.scene.add(lamp);
    // The bowl: a turned profile of wood, with the sloping ball track inside.
    const wood = new THREE.MeshPhysicalMaterial({ color: "#5A2E12", roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });
    const bowl = new THREE.Mesh(new THREE.LatheGeometry([[1.02, -0.05], [1.32, -0.05], [1.42, 0.12], [1.4, 0.2], [1.3, 0.22], [1.18, 0.1], [1.02, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 96), wood); bowl.receiveShadow = true; this.scene.add(bowl);
    const track = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.2, 96), new THREE.MeshPhysicalMaterial({ color: "#2A1608", roughness: 0.25, clearcoat: 1 })); track.rotation.x = -Math.PI / 2; track.position.y = 0.06; track.receiveShadow = true; this.scene.add(track);
    // The turning head: a number ring, the pockets, frets between them, a cone and the turret.
    const nums = document.createElement("canvas"); nums.width = 2048; nums.height = 2048; const g = nums.getContext("2d")!; g.translate(1024, 1024);
    WHEEL.forEach((n, i) => { const a0 = i * SEG - SEG / 2 - Math.PI / 2, col = n === 0 ? "#1E8C4E" : RED.has(n) ? "#B8202E" : "#16161C"; g.fillStyle = col; g.beginPath(); g.arc(0, 0, 1020, a0, a0 + SEG); g.arc(0, 0, 640, a0 + SEG, a0, true); g.closePath(); g.fill();
      g.save(); g.rotate(i * SEG); g.fillStyle = "#F4ECD8"; g.font = "700 74px Figtree, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.translate(0, -905); g.fillText(`${n}`, 0, 0); g.restore(); });
    g.strokeStyle = "#D9B567"; g.lineWidth = 10; for (const r of [1018, 810, 642]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    const nt = new THREE.CanvasTexture(nums); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshPhysicalMaterial({ map: nt, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 })); face.rotation.x = -Math.PI / 2; face.position.y = 0.0; face.receiveShadow = true; this.head.add(face);
    const brass = new THREE.MeshStandardMaterial({ color: "#D9B567", metalness: 1, roughness: 0.22 }), chrome = new THREE.MeshStandardMaterial({ color: "#E8ECF2", metalness: 1, roughness: 0.1 });
    for (let i = 0; i < 37; i++) { const a = i * SEG - SEG / 2, f = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.2), brass); f.position.set(Math.sin(a) * 0.73, 0.025, -Math.cos(a) * 0.73); f.rotation.y = -a; f.castShadow = true; this.head.add(f); }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.22, 64, 1, true), new THREE.MeshPhysicalMaterial({ color: "#6B3A18", roughness: 0.3, clearcoat: 1 })); cone.position.y = 0.11; cone.castShadow = true; cone.receiveShadow = true; this.head.add(cone);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.36, 24), chrome); post.position.y = 0.36; post.castShadow = true; this.head.add(post);
    for (let k = 0; k < 4; k++) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), chrome); arm.rotation.z = Math.PI / 2; arm.rotation.y = (k * Math.PI) / 4 * 2; arm.position.y = 0.46; arm.castShadow = true; this.head.add(arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), chrome); knob.position.set(Math.cos((k * Math.PI) / 2) * 0.21, 0.46, -Math.sin((k * Math.PI) / 2) * 0.21); this.head.add(knob); }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), chrome); cap.position.y = 0.55; this.head.add(cap);
    this.scene.add(this.head);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), new THREE.MeshPhysicalMaterial({ color: "#F7F3EA", roughness: 0.15, clearcoat: 1 })); this.ball.castShadow = true; this.scene.add(this.ball);
    this.cam.position.set(0, 3.05, 2.35); this.cam.lookAt(0, -0.05, 0.1);
  }
  /** One frame. The box is where on the page the wheel goes; angles in radians as the game keeps them. */
  draw(x: number, y: number, w: number, h: number, wheel: number, ball: { a: number; r: number } | null) {
    const key = `${w} ${h}`; if (key !== this.size) { this.size = key; if (!this.size) {} this.ren.setPixelRatio(Math.min(this.ren.getPixelRatio() < 0.8 ? 0.75 : devicePixelRatio || 1, 2)); this.ren.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    Object.assign(this.canvas.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    // The game turns the wheel clockwise on screen; seen from above, that is a negative turn about the up axis.
    this.head.rotation.y = -wheel;
    this.ball.visible = !!ball; if (ball) { const r = 1.11 - ball.r * 0.4, up = 0.07 + Math.max(0, (ball.r - 0.6) * 0.0) ; this.ball.position.set(Math.sin(ball.a + Math.PI / 2) * r * 1, up + (r > 0.95 ? 0.02 : -0.0), -Math.cos(ball.a + Math.PI / 2) * r); }
    const t0 = performance.now(); this.ren.render(this.scene, this.cam);
    // A phone that can't keep up gets fewer pixels, then no shadows.
    if (performance.now() - t0 > 28 && ++this.slow > 20) { this.slow = 0; if (this.ren.getPixelRatio() > 0.8) { this.ren.setPixelRatio(0.75); this.size = ""; } else if (this.ren.shadowMap.enabled) { this.ren.shadowMap.enabled = false; this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; }); } }
  }
  private slow = 0;
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
