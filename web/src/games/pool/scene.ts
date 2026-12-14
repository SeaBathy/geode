// The pool table in 3D: felt, wooden rails with green cushions, leather-lined pockets, and glossy numbered balls that
// roll as they move and drop into the pockets. Drawn under the game's canvas, which keeps the aim line and words.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";
import * as r from "./rules";

const COLS = ["#F4F1EA", "#F2C230", "#1F56C8", "#D52B2B", "#5B2D90", "#F07A1E", "#1E8C4E", "#8A1E2A", "#111111"];
const colourOf = (n: number) => (n === 0 ? COLS[0] : COLS[n > 8 ? n - 8 : n]);
function ballTexture(n: number) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d")!, col = colourOf(n), stripe = n > 8;
  g.fillStyle = stripe || n === 0 ? "#F7F4EC" : col; g.fillRect(0, 0, 256, 128);
  if (stripe) { g.fillStyle = col; g.fillRect(0, 34, 256, 60); }
  if (n > 0) for (const x of [64, 192]) { g.fillStyle = "#F7F4EC"; g.beginPath(); g.ellipse(x, 64, 20, 22, 0, 0, 7); g.fill(); g.fillStyle = "#111"; g.font = "700 26px Figtree, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${n}`, x, 66); }
  else { g.fillStyle = "#D23"; g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class PoolScene {
  private d: Stage3D; private balls = new Map<number, THREE.Mesh>(); private sink = new Map<number, number>(); private key = ""; private was = new Map<number, [number, number]>();
  static make(host: HTMLElement, under: HTMLElement) { const d = Stage3D.make(host, under, r.TW, r.TL); return d ? new PoolScene(d) : null; }
  get canvas() { return this.d.canvas; }
  private constructor(d: Stage3D) {
    this.d = d; const add = (m: THREE.Mesh, x: number, y: number, z: number) => { m.castShadow = true; m.receiveShadow = true; d.place(m, x, y, z); d.scene.add(m); return m; };
    d.sun.position.set(r.TW * 0.3, -r.TL * 0.3, 140); d.sun.target.position.set(r.TW / 2, -r.TL / 2, 0); d.sun.intensity = 0.45;
    // Three warm lamps hang over the table, each with its pool of light and soft shadows; the room around is dark.
    d.scene.traverse((o) => { if (o instanceof THREE.HemisphereLight) o.intensity = 0.28; }); d.scene.environmentIntensity = 0.3;
    for (const y of [r.TL * 0.2, r.TL * 0.5, r.TL * 0.8]) { const lamp = new THREE.SpotLight("#FFE3B5", 9000, 0, Math.PI / 4.2, 0.75, 2); lamp.castShadow = y === r.TL * 0.5; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; d.place(lamp, r.TW / 2, y, 70); lamp.target.position.set(r.TW / 2, -y, 0); d.scene.add(lamp, lamp.target); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: "#1A1009", roughness: 0.9 })); floor.receiveShadow = true; d.place(floor, r.TW / 2, r.TL / 2, -14); d.scene.add(floor);
    // The table's body, a dark wooden apron below the rails, so the table stands in the room.
    const apron = new THREE.Mesh(new THREE.BoxGeometry(r.TW + 14, r.TL + 14, 12), new THREE.MeshStandardMaterial({ color: "#24120A", roughness: 0.6 })); apron.castShadow = true; apron.receiveShadow = true; d.place(apron, r.TW / 2, r.TL / 2, -6.5); d.scene.add(apron);
    Object.assign(d.sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 400 }); d.sun.shadow.camera.updateProjectionMatrix(); d.sun.shadow.mapSize.set(1024, 1024);
    // The cloth, with the head string and the foot spot printed faintly.
    const c = document.createElement("canvas"); c.width = 256; c.height = 512; const g = c.getContext("2d")!, grad = g.createRadialGradient(128, 256, 30, 128, 256, 360); grad.addColorStop(0, "#1F8F5A"); grad.addColorStop(1, "#0F5A38"); g.fillStyle = grad; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(Math.random() * 256, Math.random() * 512, 1, 2); }
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 512 * 0.75); g.lineTo(256, 512 * 0.75); g.stroke(); g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(128, 128, 3, 0, 7); g.fill();
    const ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(r.TW + 4, r.TL + 4), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 })); bed.receiveShadow = true; d.place(bed, r.TW / 2, r.TL / 2, 0); d.scene.add(bed);
    // Wooden rails around the bed, and the cushions just inside them.
    const wood = new THREE.MeshStandardMaterial({ color: "#3E1E0A", roughness: 0.55, envMapIntensity: 0.15 }), cushion = new THREE.MeshStandardMaterial({ color: "#156E45", roughness: 0.8 }), R = 4.2;
    add(new THREE.Mesh(new THREE.BoxGeometry(r.TW + R * 2, R, 2.4), wood), r.TW / 2, -R / 2 - 1, 1.2); add(new THREE.Mesh(new THREE.BoxGeometry(r.TW + R * 2, R, 2.4), wood), r.TW / 2, r.TL + R / 2 + 1, 1.2);
    add(new THREE.Mesh(new THREE.BoxGeometry(R, r.TL + 2, 2.4), wood), -R / 2 - 1, r.TL / 2, 1.2); add(new THREE.Mesh(new THREE.BoxGeometry(R, r.TL + 2, 2.4), wood), r.TW + R / 2 + 1, r.TL / 2, 1.2);
    for (const [ax, ay, bx, by] of r.RAILS) { const len = Math.hypot(bx - ax, by - ay), m = add(new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 1.5), cushion), (ax + bx) / 2 + (ax === bx ? (ax ? 0.8 : -0.8) : 0), (ay + by) / 2 + (ay === by ? (ay ? 0.8 : -0.8) : 0), 0.75); m.rotation.z = -Math.atan2(by - ay, bx - ax); }
    // Diamonds along the rails.
    const pearl = new THREE.MeshStandardMaterial({ color: "#F2EAD3", roughness: 0.3, metalness: 0.2 });
    for (let i = 1; i < 4; i++) for (const x of [-R / 2 - 1, r.TW + R / 2 + 1]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12), pearl), x, (r.TL / 8) * (i * 2 - (i > 1 ? 0 : 0)) * 1, 2.45).rotation.x = Math.PI / 2; }
    // Pockets: a dark hole with a leather lip.
    for (const [px, py, pr] of r.POCKETS) { const hole = new THREE.Mesh(new THREE.CircleGeometry(pr * 1.05, 32), new THREE.MeshBasicMaterial({ color: "#050505" })); d.place(hole, px, py, 0.02); d.scene.add(hole); const lip = add(new THREE.Mesh(new THREE.TorusGeometry(pr * 1.1, 0.45, 8, 32), new THREE.MeshStandardMaterial({ color: "#2A1A10", roughness: 0.5 })), px, py, 0.4); lip.castShadow = false; }
  }
  /** One frame: where the balls are, and the stage's fit. */
  draw(view: { scale: number; left: number; top: number }, W: number, H: number, balls: r.Ball[], dt: number) {
    const key = `${W} ${H} ${view.scale} ${view.left} ${view.top}`; if (key !== this.key) { this.key = key; this.d.fit(view, W, H); }
    for (const b of balls) {
      let m = this.balls.get(b.n);
      if (!m) { m = new THREE.Mesh(new THREE.SphereGeometry(r.BR, 32, 20), new THREE.MeshPhysicalMaterial({ map: ballTexture(b.n), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })); m.castShadow = true; m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); this.d.scene.add(m); this.balls.set(b.n, m); }
      if (b.in) { const t = Math.min(1, (this.sink.get(b.n) ?? 0) + dt * 3); this.sink.set(b.n, t); m.visible = t < 1; m.scale.setScalar(1 - t * 0.5); this.d.place(m, m.userData.x ?? b.x, m.userData.y ?? b.y, r.BR - t * 3); continue; }
      this.sink.delete(b.n); m.visible = true; m.scale.setScalar(1);
      // Roll: turn about the axis across the way the ball moved, by the distance over the radius.
      const [ox, oy] = this.was.get(b.n) ?? [b.x, b.y], dx = b.x - ox, dy = -(b.y - oy), dist = Math.hypot(dx, dy);
      if (dist > 1e-4 && dist < 10) m.rotateOnWorldAxis(new THREE.Vector3(-dy, dx, 0).normalize(), dist / r.BR);
      this.was.set(b.n, [b.x, b.y]); m.userData.x = b.x; m.userData.y = b.y; this.d.place(m, b.x, b.y, r.BR);
    }
    this.d.render();
  }
  destroy() { this.d.destroy(); }
}
export const ballColour = colourOf;
void glossy;
