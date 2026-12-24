// Crystal Bowl in 3D: a polished wooden lane with gutters and arrows, real pins that topple the way they were hit, and
// a glossy gem ball that turns as it rolls. The rules still decide where everything goes; this only shows it.
// The lane's x (across, -0.5 to 0.5) is the world's x, its y (along, 0 at the pins) the world's z, and up is y.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { drawGem } from "../../art";
import * as r from "./rules";

/** The outline of a pin, turned to make the solid. */
function pinGeometry() {
  const pts: [number, number][] = [[0, 0], [0.032, 0], [0.05, 0.03], [0.058, 0.09], [0.052, 0.15], [0.034, 0.215], [0.026, 0.25], [0.03, 0.29], [0.034, 0.33], [0.026, 0.365], [0.012, 0.38], [0, 0.382]];
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.LatheGeometry(curve.getPoints(40), 28);
}
function laneTexture() {
  const e = document.createElement("canvas"); e.width = 256; e.height = 2048; const g = e.getContext("2d")!;
  const wood = g.createLinearGradient(0, 0, 256, 0); wood.addColorStop(0, "#C89560"); wood.addColorStop(0.5, "#E2B57C"); wood.addColorStop(1, "#C89560"); g.fillStyle = wood; g.fillRect(0, 0, 256, 2048);
  for (let b = 0; b < 39; b++) { const x = (b / 39) * 256; g.fillStyle = b % 2 ? "rgba(120,70,20,.06)" : "rgba(255,240,210,.05)"; g.fillRect(x, 0, 256 / 39, 2048); g.fillStyle = "rgba(90,50,15,.25)"; g.fillRect(x, 0, 1, 2048); }
  // Aiming arrows and dots, in the right place along the lane.
  const along = (y: number) => 2048 * (1 - (y + 0.2) / (r.LANE + 0.4));
  for (let k = -3; k <= 3; k++) { const x = 128 + k * 30, y = along(3.4 + Math.abs(k) * 0.12); g.fillStyle = "#5B3AA8"; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x - 8, y + 6); g.lineTo(x + 8, y + 6); g.fill(); }
  for (let k = -4; k <= 4; k++) { g.fillStyle = "#5B3AA8"; g.beginPath(); g.arc(128 + k * 24, along(5.2), 4, 0, 7); g.fill(); }
  g.fillStyle = "#2E1E10"; g.fillRect(0, along(r.LANE - 0.02), 256, 6);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Everything behind the pins, on one picture: the lit sign with a night full of crystals behind it. */
function maskTexture() {
  const e = document.createElement("canvas"); e.width = 1024; e.height = 512; const g = e.getContext("2d")!, sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, "#2A0F78"); sky.addColorStop(0.55, "#B0389C"); sky.addColorStop(1, "#FF9A5A"); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(255,255,255,.8)"; for (let k = 0; k < 60; k++) g.fillRect((k * 173) % 1024, (k * 97) % 250, 2 + (k % 3), 2 + (k % 3)); g.fillStyle = "#FFE49A"; g.beginPath(); g.arc(512, 400, 170, Math.PI, 0); g.fill(); g.fillStyle = "rgba(176,56,156,.85)"; for (let k = 0; k < 5; k++) g.fillRect(330, 278 + k * 26, 364, 4 + k * 2);
  const spike = (x: number, h: number, w: number, a: string, b: string, t = 0) => { g.fillStyle = a; g.beginPath(); g.moveTo(x - w, 512); g.lineTo(x + t - w * 0.7, 512 - h * 0.8); g.lineTo(x + t, 512 - h); g.lineTo(x, 512); g.fill(); g.fillStyle = b; g.beginPath(); g.moveTo(x, 512); g.lineTo(x + t, 512 - h); g.lineTo(x + t + w * 0.75, 512 - h * 0.74); g.lineTo(x + w, 512); g.fill(); };
  for (let k = 0; k < 16; k++) { const x = k * 68 + 2, mid = Math.abs(x - 512) / 512, c = [["#7DF3FF", "#1E86C8"], ["#FF9BE0", "#B02A92"], ["#C9A6FF", "#5A2EC0"], ["#8DFFC8", "#128A64"]][k % 4]; spike(x, 90 + mid * 250 + ((k * 37) % 60), 34, c[0], c[1], (k % 3) * 14 - 14); }
  // The name in tubes of light, on a dark plate with bulbs.
  g.fillStyle = "#12052E"; g.beginPath(); g.roundRect(172, 296, 680, 170, 40); g.fill(); g.lineWidth = 9; g.strokeStyle = "#FF5FC4"; g.shadowColor = "#FF5FC4"; g.shadowBlur = 26; g.stroke(); g.shadowBlur = 0; for (let k = 0; k < 24; k++) for (const y of [312, 450]) { g.fillStyle = k % 2 ? "#FFE27A" : "#FFF9DC"; g.beginPath(); g.arc(212 + k * 26, y, 5.5, 0, 7); g.fill(); }
  g.textAlign = "center"; g.textBaseline = "middle"; let z = 86; g.font = `700 ${z}px Figtree`; const wide = g.measureText("CRYSTAL BOWL").width; if (wide > 470) { z = (z * 470) / wide; g.font = `700 ${z}px Figtree`; } g.shadowColor = "#38E0FF"; g.shadowBlur = 30; g.fillStyle = "#9FF4FF"; g.fillText("CRYSTAL BOWL", 512, 384); g.fillText("CRYSTAL BOWL", 512, 384); g.shadowBlur = 0; g.fillStyle = "#FFFFFF"; g.fillText("CRYSTAL BOWL", 512, 384); drawGem(g, 0, 226, 381, 34); drawGem(g, 5, 798, 381, 34);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class BowlScene {
  private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(42, 1, 0.05, 50);
  private pins: THREE.Mesh[] = []; private ball: THREE.Mesh; private fall: { t: number; axis: THREE.Vector3 }[] = [];
  private spinQ = new THREE.Quaternion(); private lastBall = new THREE.Vector3(); private W = 1; private H = 1;
  readonly canvas: HTMLCanvasElement;
  static make(host: HTMLElement, under: HTMLElement) { try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new BowlScene(host, under); } catch { return null; } }
  private constructor(host: HTMLElement, under: HTMLElement) {
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; host.insertBefore(this.canvas, under);
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    const pm = new THREE.PMREMGenerator(ren); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.background = new THREE.Color("#150838"); this.scene.fog = new THREE.Fog("#150838", 7, 14);
    this.scene.add(new THREE.HemisphereLight("#e8dcff", "#4a1a5a", 0.7));
    const key = new THREE.SpotLight("#fff1dc", 18, 6, 0.7, 0.5, 1.5); key.position.set(0, 2.4, 0.4); key.target.position.set(0, 0, -0.3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); this.scene.add(key, key.target);
    const fill = new THREE.DirectionalLight("#ffffff", 1.0); fill.position.set(-1, 3, r.LANE + 2); this.scene.add(fill);
    // Lane, gutters, kickback walls, and the dark pit behind the pins.
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, r.LANE + 0.4), new THREE.MeshPhysicalMaterial({ map: laneTexture(), color: "#E2A86E", roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.12 })); lane.rotation.x = -Math.PI / 2; lane.position.z = (r.LANE + 0.4) / 2 - 0.2; lane.receiveShadow = true; this.scene.add(lane);
    const gutterMat = new THREE.MeshStandardMaterial({ color: "#2A2060", roughness: 0.3, metalness: 0.6 });
    for (const sx of [-1, 1]) { const gut = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, r.LANE + 1.6), gutterMat); gut.position.set(sx * 0.6, -0.05, (r.LANE + 1.6) / 2 - 1.4); gut.receiveShadow = true; this.scene.add(gut);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, r.LANE + 1.6), new THREE.MeshStandardMaterial({ color: "#3A2690", roughness: 0.3, metalness: 0.4 })); cap.position.set(sx * 0.73, 0.04, (r.LANE + 1.6) / 2 - 1.4); cap.receiveShadow = true; this.scene.add(cap);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 1.6), new THREE.MeshStandardMaterial({ color: "#4A2AA8", roughness: 0.35 })); wall.position.set(sx * 0.78, 0.27, -0.6); this.scene.add(wall); }
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.1), new THREE.MeshStandardMaterial({ color: "#E9D4B0", roughness: 0.35 })); deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0.001, -0.45); deck.receiveShadow = true; this.scene.add(deck);
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.56), new THREE.MeshBasicMaterial({ color: "#0A0320" })); pit.position.set(0, 0.24, -1.35); this.scene.add(pit);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: maskTexture(), toneMapped: false, fog: false })); sign.position.set(0, 1.13, -1.3); this.scene.add(sign);
    // Light along the rails and round the pin deck, and the next lanes on both sides with their own pins and lamps.
    const glow = (col: string) => new THREE.MeshBasicMaterial({ color: col, toneMapped: false, fog: false }), pink = glow("#FF4FBE"), blue = glow("#38E0FF"), box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); e.position.set(x, y, z); this.scene.add(e); return e; }, long = r.LANE + 1.6, far = long / 2 - 1.4;
    const board = new THREE.MeshStandardMaterial({ map: lane.material.map, color: "#C98E60", roughness: 0.4 }), trim = new THREE.MeshStandardMaterial({ color: "#3A2690", roughness: 0.3, metalness: 0.4 }), white = new THREE.MeshStandardMaterial({ color: "#F4EEFF", roughness: 0.3 }), pg2 = pinGeometry();
    for (const q of [-1, 1]) { box(0.022, 0.016, long, q * 0.7, 0.108, far, q < 0 ? pink : blue); box(0.03, 0.56, 0.03, q * 0.77, 0.27, 0.2, q < 0 ? pink : blue); box(0.36, 0.05, long, q * 0.94, -0.04, far, trim); box(0.03, 0.02, long, q * 1.12, 0, far, q < 0 ? blue : pink); const l2 = new THREE.Mesh(new THREE.PlaneGeometry(1, r.LANE + 1.4), board); l2.rotation.x = -Math.PI / 2; l2.position.set(q * 1.72, -0.012, (r.LANE + 1.4) / 2 - 1.2); this.scene.add(l2); box(0.05, 0.6, 0.6, q * 1.13, 0.25, -1.02, trim); box(1.2, 0.5, 0.02, q * 1.72, 0.2, -1.36, new THREE.MeshBasicMaterial({ color: "#0A0320" })); box(1.9, 1.3, 0.02, q * 2.26, 1.13, -1.31, new THREE.MeshBasicMaterial({ color: q < 0 ? "#3B1480" : "#2A1C8C", fog: false })); box(1.7, 0.03, 0.03, q * 2.2, 0.5, -1.27, q < 0 ? pink : blue); for (const [x, y] of r.SPOTS) { const p = new THREE.Mesh(pg2, white); p.position.set(q * 1.72 + x, 0, y); this.scene.add(p); } }
    box(1.56, 0.03, 0.03, 0, 0.5, -1.27, glow("#FFD23F"));
    // Pins: white with two red stripes and a gem-blue cap.
    const pg = pinGeometry(), cols = new Float32Array(pg.getAttribute("position").count * 3), pos = pg.getAttribute("position");
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), red = (y > 0.245 && y < 0.262) || (y > 0.272 && y < 0.289), cap = y > 0.355, c = new THREE.Color(red ? "#D02C4B" : cap ? "#2C6BD6" : "#F7F4EC").convertSRGBToLinear(); cols.set([c.r, c.g, c.b], i * 3); }
    pg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const pinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(pg, pinMat); m.castShadow = true; this.scene.add(m); this.pins.push(m); this.fall.push({ t: 0, axis: new THREE.Vector3(1, 0, 0) }); }
    // The ball: a swirl of gem blue under a clear coat, with three finger holes.
    const bt = document.createElement("canvas"); bt.width = 256; bt.height = 128; const bg = bt.getContext("2d")!; const grd = bg.createLinearGradient(0, 0, 256, 128); grd.addColorStop(0, "#1D4FB8"); grd.addColorStop(0.5, "#5AA8FF"); grd.addColorStop(1, "#16357A"); bg.fillStyle = grd; bg.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 40; k++) { bg.strokeStyle = `rgba(255,255,255,${0.05 + (k % 4) * 0.03})`; bg.lineWidth = 3; bg.beginPath(); bg.moveTo(k * 9, 0); bg.bezierCurveTo(k * 9 + 40, 40, k * 9 - 30, 80, k * 9 + 20, 128); bg.stroke(); }
    bg.fillStyle = "#0B1430"; for (const [x, y, rr] of [[118, 40, 7], [140, 40, 7], [129, 66, 8]]) { bg.beginPath(); bg.arc(x, y, rr, 0, 7); bg.fill(); }
    const tex = new THREE.CanvasTexture(bt); tex.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(r.BALL, 40, 28), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 })); this.ball.castShadow = true; this.scene.add(this.ball);
  }
  resize(W: number, H: number) { this.W = W; this.H = H; this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); }
  /** Where the camera stands: behind the foul line before a roll, and following the ball down the lane. */
  private aim(follow: number) {
    // The ball sits about two thirds down the screen and the pins about a third, then the camera glides after the ball.
    const portrait = this.H > this.W, z = r.LANE + (portrait ? 1.6 : 1.2) - follow * 4.2, y = (portrait ? 1.3 : 1.0) - follow * 0.45;
    this.cam.position.set(0, y, z); this.cam.lookAt(0, 0, r.LANE - 2 - follow * 3.6); this.cam.fov = portrait ? 50 : 40; this.cam.updateProjectionMatrix();
  }
  /** Where a point on the lane shows on screen. */
  screen(x: number, y: number): [number, number] { this.aim(0); const v = new THREE.Vector3(x, 0, y).project(this.cam); return [(v.x * 0.5 + 0.5) * this.W, (-v.y * 0.5 + 0.5) * this.H]; }
  /** Screen x to lane x along the foul line, for aiming. */
  laneX(sx: number, sy: number) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1), this.cam);
    const hit = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit.x : 0;
  }
  /** Draws a moment: the pins (standing, falling or down), the ball, and where the camera is. */
  draw(pins: { x: number; y: number; vx: number; vy: number; down: boolean; gone: boolean }[], ball: { x: number; y: number; gone: boolean }, follow: number, dt: number, swept = false) {
    this.aim(follow);
    pins.forEach((p, i) => {
      const m = this.pins[i], f = this.fall[i]; m.visible = !(p.down && swept) && !(p.gone && p.down && f.t >= 1 && (Math.abs(p.x) > r.GUTTER + 0.1 || p.y < -1.2));
      if (p.down) { if (f.t === 0) { const d = Math.hypot(p.vx, p.vy) || 1; f.axis.set(p.vy / d, 0, -p.vx / d); if (f.axis.lengthSq() < 0.01) f.axis.set(1, 0, 0); } f.t = Math.min(1, f.t + dt * 4); } else f.t = 0;
      const tip = (1 - (1 - f.t) ** 2) * (Math.PI / 2 - 0.08);
      m.position.set(p.x, f.t > 0 ? Math.sin(tip) * 0.05 : 0, p.y); m.quaternion.setFromAxisAngle(f.axis, -tip);
    });
    this.ball.visible = !ball.gone;
    const at = new THREE.Vector3(ball.x, r.BALL, ball.y), moved = at.clone().sub(this.lastBall);
    if (moved.length() > 0 && moved.length() < 0.5) { const axis = new THREE.Vector3(moved.z, 0, -moved.x).normalize(); this.spinQ.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, -moved.length() / r.BALL)); }
    this.lastBall.copy(at); this.ball.position.copy(at); this.ball.quaternion.copy(this.spinQ);
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
