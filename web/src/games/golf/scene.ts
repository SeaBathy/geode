// Cavern Links' solid parts in 3D: stone walls, posts, the moving bars and paddles, a dimpled ball that hops, and the
// cup with its flag. The painted course (grass, sand, water) stays underneath and catches their shadows.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";
import { ramps } from "../../art";
import * as r from "./rules";

export class GolfScene {
  private d: Stage3D; private ball: THREE.Mesh; private bars: THREE.Mesh[] = []; private hands: THREE.Mesh[] = []; private flag: THREE.Group; private key = "";
  static make(host: HTMLElement, under: HTMLElement, w: number, h: number, hole: r.Hole) { const d = Stage3D.make(host, under, w, h); return d ? new GolfScene(d, hole) : null; }
  private constructor(d: Stage3D, h: r.Hole) {
    this.d = d; d.sun.intensity = 1.7;
    const stone = new THREE.MeshStandardMaterial({ color: "#8C7A66", roughness: 0.85 }), capMat = new THREE.MeshStandardMaterial({ color: "#B7A58C", roughness: 0.7 }), add = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; d.scene.add(m); return m; };
    for (const w of h.walls) {
      const len = Math.hypot(w.bx - w.ax, w.by - w.ay); if (len < 0.01) continue; const a = -Math.atan2(w.by - w.ay, w.bx - w.ax);
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(len + r.WALL * 2, r.WALL * 2.4, 0.32), stone)); d.place(m, (w.ax + w.bx) / 2, (w.ay + w.by) / 2, 0.16); m.rotation.z = a;
      const cap = add(new THREE.Mesh(new THREE.BoxGeometry(len + r.WALL * 2, r.WALL * 2.8, 0.06), capMat)); d.place(cap, (w.ax + w.bx) / 2, (w.ay + w.by) / 2, 0.34); cap.rotation.z = a;
    }
    for (const p of h.posts) { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.08, 0.4, 20), stone)); m.rotation.x = Math.PI / 2; d.place(m, p.x, p.y, 0.2); }
    for (const b of h.bars) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(b.len * 2, 0.24, 0.3), glossy(ramps[4][1]))); this.bars.push(m); }
    for (const g of h.hands) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(g.len * 2, 0.2, 0.26), glossy(ramps[4][2]))); this.hands.push(m); const hub = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 16), glossy(ramps[4][0]))); hub.rotation.x = Math.PI / 2; d.place(hub, g.x, g.y, 0.2); }
    // The ball: white with dimples.
    const dim = document.createElement("canvas"); dim.width = 256; dim.height = 128; const dc = dim.getContext("2d")!; dc.fillStyle = "#fff"; dc.fillRect(0, 0, 256, 128); dc.fillStyle = "rgba(0,0,0,.09)"; for (let y = 4; y < 128; y += 9) for (let x = (y / 9) % 2 ? 4 : 8.5; x < 256; x += 9) { dc.beginPath(); dc.arc(x, y, 2.6, 0, 7); dc.fill(); }
    const tex = new THREE.CanvasTexture(dim); tex.colorSpace = THREE.SRGBColorSpace;
    this.ball = add(new THREE.Mesh(new THREE.SphereGeometry(r.R, 32, 20), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.5 })));
    // The flag: a pole and a cloth that leans away as the ball comes near.
    const f = (this.flag = new THREE.Group()), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), new THREE.MeshStandardMaterial({ color: "#E9EEF7", metalness: 0.6, roughness: 0.3 })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42, 6, 2), new THREE.MeshStandardMaterial({ color: ramps[2][1], side: THREE.DoubleSide, roughness: 0.6 }));
    pole.rotation.x = Math.PI / 2; pole.position.z = 0.8; cloth.rotation.x = Math.PI / 2; cloth.position.set(0.36, 0, 1.38); pole.castShadow = cloth.castShadow = true; f.add(pole, cloth); d.place(f, h.cup[0], h.cup[1], 0); d.scene.add(f);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.3 })); catcher.receiveShadow = true; d.place(catcher, 5, 8, 0); d.scene.add(catcher);
  }
  draw(view: { scale: number; left: number; top: number }, W: number, H: number, h: r.Hole, t: number, ball: { x: number; y: number; size: number; up: number; seen: number; rolling: boolean; vx: number; vy: number }, lift: number) {
    const key = `${W} ${H} ${view.scale} ${view.left} ${view.top}`; if (key !== this.key) { this.key = key; this.d.fit(view, W, H); }
    h.bars.forEach((g, i) => { const [x, y] = r.barAt(g, t), m = this.bars[i]; this.d.place(m, x, y, 0.15); m.rotation.z = -Math.atan2(g.dy, g.dx); });
    h.hands.forEach((g, i) => { const a = g.v * t + g.p, m = this.hands[i]; this.d.place(m, g.x, g.y, 0.13); m.rotation.z = -a; });
    this.ball.visible = ball.seen > 0.05; this.ball.scale.setScalar(ball.size / r.R); this.d.place(this.ball, ball.x, ball.y, r.R + ball.up * 0.9);
    if (ball.rolling) { this.ball.rotation.x += ball.vy * 0.05; this.ball.rotation.y += ball.vx * 0.05; }
    this.flag.rotation.x = lift * 0.5; this.flag.position.z = lift * 0.3;
    this.d.render();
  }
  destroy() { this.d.destroy(); }
}
