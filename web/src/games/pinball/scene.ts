// Crystal Pinball's moving and standing parts in 3D, built from the same walls and posts the physics uses: chrome
// rails, posts, mushroom bumpers that flash, flippers that swing, and a mirror-chrome ball that climbs onto the ramps.
// The painted playfield stays underneath and catches their shadows.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";
import type { Stage } from "../../arcade/stage";
import { ramps } from "../../art";
import * as r from "./rules";

const X = 0.1; // the stage draws the table 0.1 to the right
export class PinScene {
  private d: Stage3D; private balls: THREE.Mesh[] = []; private flips: THREE.Group[] = []; private bumpers: THREE.Group[] = []; private key = "";
  static make(host: HTMLElement, under: HTMLElement, w: number, h: number) { const d = Stage3D.make(host, under, w, h); return d ? new PinScene(d) : null; }
  private constructor(d: Stage3D) {
    this.d = d; d.sun.position.set(2, -4, 26); d.sun.target.position.set(5, -9, 0); d.sun.intensity = 1.6;
    const chrome = new THREE.MeshStandardMaterial({ color: "#D6DBE4", metalness: 0.95, roughness: 0.18 }), add = (m: THREE.Mesh) => { m.castShadow = true; d.scene.add(m); return m; };
    // Rails along every wall and slingshot.
    for (const s of r.segs) {
      if (s.k !== r.WALL && s.k !== r.SLING) continue;
      const len = Math.hypot(s.bx - s.ax, s.by - s.ay); if (len < 0.02) continue;
      const w = Math.max(0.07, s.r * 2), m = add(new THREE.Mesh(new THREE.BoxGeometry(len, w, 0.34), s.k === r.SLING ? glossy(ramps[2][1]) : chrome));
      d.place(m, (s.ax + s.bx) / 2 + X, (s.ay + s.by) / 2, 0.17); m.rotation.z = -Math.atan2(s.by - s.ay, s.bx - s.ax);
    }
    for (const c of r.discs) {
      if (c.k === r.POST) { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.4, 16), chrome)); m.rotation.x = Math.PI / 2; d.place(m, c.x + X, c.y, 0.2); }
      if (c.k === r.BUMPER) {
        // A mushroom bumper: a skirt, a glowing body and a cap.
        const g = new THREE.Group(), q = ramps[c.id === 2 ? 4 : 2], skirt = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 1.05, c.r * 1.15, 0.12, 32), chrome), body = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.82, c.r * 0.82, 0.32, 32), new THREE.MeshStandardMaterial({ color: q[1], emissive: q[2], emissiveIntensity: 0.15, roughness: 0.3 })), cap = new THREE.Mesh(new THREE.SphereGeometry(c.r * 0.95, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), glossy(q[2]));
        for (const m of [skirt, body]) m.rotation.x = Math.PI / 2; skirt.position.z = 0.06; body.position.z = 0.28; cap.rotation.x = Math.PI / 2; cap.scale.y = 0.45; cap.position.z = 0.44; for (const m of [skirt, body, cap]) { m.castShadow = true; g.add(m); }
        d.place(g, c.x + X, c.y, 0); d.scene.add(g); g.userData.body = body; this.bumpers[c.id] = g;
      }
    }
    // Flippers: a tapered bat from a pivot, in bright plastic with a rubber edge.
    const shape = new THREE.Shape(); const { r0, r1, len } = r.FLIP; shape.absarc(0, 0, r0, Math.PI / 2, -Math.PI / 2, false); shape.lineTo(len, -r1); shape.absarc(len, 0, r1, -Math.PI / 2, Math.PI / 2, false); shape.lineTo(0, r0);
    const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    for (const i of [0, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(fg, glossy(ramps[6][1])); m.material.side = THREE.DoubleSide; m.castShadow = true; m.position.z = 0.03; g.add(m); if (i) g.scale.x = -1; d.place(g, (i ? r.flip(r.FLIP.x) : r.FLIP.x) + X, r.FLIP.y, 0); d.scene.add(g); this.flips.push(g); }
    // Shadows fall on the painted table.
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), new THREE.ShadowMaterial({ opacity: 0.35 })); catcher.receiveShadow = true; d.place(catcher, 5, 9, 0); d.scene.add(catcher);
  }
  /** One frame: flipper angles, how lit each bumper is, and the balls (ones on a rail ride high). */
  draw(st: Stage, W: number, H: number, flipA: number[], bump: number[], balls: r.Ball[]) {
    const key = `${W} ${H} ${st.scale} ${st.left} ${st.top}`; if (key !== this.key) { this.key = key; this.d.fit(st, W, H); }
    flipA.forEach((a, i) => { this.flips[i].rotation.z = i ? r.angle(a) : -r.angle(a); });
    this.bumpers.forEach((g, i) => { if (!g) return; const v = bump[i] ?? 0, m = g.userData.body as THREE.Mesh; (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + v * 1.6; g.scale.setScalar(1 + v * 0.1); });
    while (this.balls.length < balls.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(r.R, 32, 20), new THREE.MeshStandardMaterial({ color: "#F2F4F8", metalness: 1, roughness: 0.06 })); m.castShadow = true; this.d.scene.add(m); this.balls.push(m); }
    this.balls.forEach((m, i) => { const b = balls[i]; m.visible = !!b; if (b) this.d.place(m, b.x + X, b.y, b.rail >= 0 ? 1.0 : r.R); });
    this.d.render();
  }
  destroy() { this.d.destroy(); }
}
