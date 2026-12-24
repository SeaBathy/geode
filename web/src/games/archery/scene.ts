// Gem Archery in 3D: the sky as a backdrop, a target of banded gem discs on a wooden stand, arrows with steel heads and
// fletching, and a curved bow whose string pulls back. Side-on, so things stand out toward you.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";
import type { Stage } from "../../arcade/stage";
import { scenic } from "../../arcade/worlds";
import { ramps } from "../../art";
import * as r from "./rules";

export class ArcheryScene {
  private d: Stage3D; private sky: THREE.Mesh; private target = new THREE.Group(); private bands: THREE.Mesh[] = []; private stand: THREE.Mesh; private arrows: THREE.Group[] = [];
  private bow = new THREE.Group(); private string: THREE.Mesh[] = []; private key = ""; private skyKey: HTMLCanvasElement | null = null;
  static make(host: HTMLElement, under: HTMLElement) { const d = Stage3D.make(host, under, r.W, r.H); return d ? new ArcheryScene(d) : null; }
  private constructor(d: Stage3D) {
    this.d = d; d.sun.position.set(-6, -8, 30); d.sun.target.position.set(6, -10, 0);
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(r.W, r.H), new THREE.MeshBasicMaterial()); d.place(this.sky, r.W / 2, r.H / 2, -2); d.scene.add(this.sky);
    // Target: five bands from the outside in, each a thin disc a little in front of the last.
    [5, 0, 1, 2, 4].forEach((g, i) => { const k = (5 - i) / 5, m = new THREE.Mesh(new THREE.CylinderGeometry(k, k, 0.08, 48), glossy(ramps[g][i % 2 ? 2 : 1], 0.45)); m.rotation.x = Math.PI / 2; m.position.z = 0.05 + i * 0.03; m.castShadow = true; this.target.add(m); this.bands.push(m); });
    this.target.rotation.y = Math.acos(0.32); d.scene.add(this.target);
    this.stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1, 0.14), new THREE.MeshStandardMaterial({ color: "#6B4E2E", roughness: 0.8 })); this.stand.castShadow = true; d.scene.add(this.stand);
    // The bow: a curved limb, a grip, and a string in two halves that meet where it is drawn back.
    const limb = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 10, 40, 2.3), new THREE.MeshStandardMaterial({ color: "#8A5A35", roughness: 0.5 })); limb.rotation.z = -1.15; limb.position.x = 0.2; limb.castShadow = true;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 12), new THREE.MeshStandardMaterial({ color: "#3A2A1E", roughness: 0.9 })); grip.position.x = 1.2; this.bow.add(limb, grip);
    for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), new THREE.MeshStandardMaterial({ color: "#F1EFE6" })); this.bow.add(m); this.string.push(m); }
    d.scene.add(this.bow);
  }
  private arrow(i: number) {
    while (this.arrows.length <= i) {
      const g = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), new THREE.MeshStandardMaterial({ color: "#E9DCC0", roughness: 0.6 })), tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 10), new THREE.MeshStandardMaterial({ color: "#D8DCE4", metalness: 1, roughness: 0.25 }));
      shaft.rotation.z = Math.PI / 2; shaft.position.x = -0.45; tip.rotation.z = -Math.PI / 2; tip.position.x = 0.08;
      for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.01), new THREE.MeshStandardMaterial({ color: ramps[1][2], roughness: 0.6 })); f.position.x = -0.8; f.rotation.x = (k * Math.PI * 2) / 3; f.position.y = 0; f.translateY(0.06); g.add(f); }
      for (const m of [shaft, tip]) { m.castShadow = true; g.add(m); } this.d.scene.add(g); this.arrows.push(g);
    }
    return this.arrows[i];
  }
  draw(st: Stage, W: number, H: number, sky: HTMLCanvasElement, s: r.State, pullD: number, ang: number) {
    const key = `${W} ${H} ${st.scale} ${st.left} ${st.top}`; if (key !== this.key) { this.key = key; this.d.fit(st, W, H); }
    if (sky !== this.skyKey) { this.skyKey = sky; const t = new THREE.CanvasTexture(sky); t.colorSpace = THREE.SRGBColorSpace; const m = this.sky.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.map = t; m.needsUpdate = true; }
    this.sky.visible = !scenic(); const tx = s.target.x, ty = r.targetY(s), tr = s.target.r;
    this.target.scale.set(tr, tr, 1); this.d.place(this.target, tx, ty, 0.3);
    this.stand.scale.y = r.H - ty; this.d.place(this.stand, tx + 0.11, ty + (r.H - ty) / 2, 0.1);
    s.arrows.forEach((a, i) => { const g = this.arrow(i), an = a.flying ? Math.atan2(a.vy, a.vx) : 0.2; g.visible = true; this.d.place(g, a.x, a.y, 0.6); g.rotation.z = -an; });
    for (let i = s.arrows.length; i < this.arrows.length; i++) this.arrows[i].visible = false;
    const [bx, by] = r.BOW; this.d.place(this.bow, bx, by, 0.5); this.bow.rotation.z = -ang;
    // The string: from each tip of the bow to the nock, drawn back by the pull.
    const tips = [[0.2 + Math.cos(-1.15), Math.sin(-1.15)], [0.2 + Math.cos(1.15), Math.sin(1.15)]], nock = [-pullD * 0.35, 0];
    tips.forEach(([x, y], k) => { const m = this.string[k], dx = nock[0] - x, dy = -(nock[1] - y), len = Math.hypot(dx, dy); m.scale.y = len; m.position.set((x + nock[0]) / 2, -(y + nock[1]) / 2, 0); m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; });
    this.d.render();
  }
  destroy() { this.d.destroy(); }
}
