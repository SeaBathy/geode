// Crystal Clash in 3D: a floating crystal platform with a glowing rim that shrinks, and heavy glass marbles with a gem
// inside that roll, bump and drop off the edge. The 2D canvas on top keeps the stars, the stick and the scores.
import * as THREE from "three";
import { Stage3D } from "../../arcade/stage3d";
import { ramps } from "../../art";
import * as r from "./rules";

export class ClashScene {
  private d: Stage3D; private deck: THREE.Mesh; private rim: THREE.Mesh; private marbles: THREE.Group[] = []; private gem: THREE.Mesh; private key = "";
  static make(host: HTMLElement, under: HTMLElement) { const d = Stage3D.make(host, under, r.R0 * 2, r.R0 * 2); return d ? new ClashScene(d) : null; }
  private constructor(d: Stage3D) {
    this.d = d; d.scene.environmentIntensity = 0.3; d.sun.position.set(-6, 8, 30); d.sun.target.position.set(0, 0, 0); d.sun.intensity = 1.1;
    Object.assign(d.sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 80 }); d.sun.shadow.camera.updateProjectionMatrix();
    // A thick disc of blue crystal, lighter at the top face.
    const deck = (this.deck = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.92, 1, 96, 1), [new THREE.MeshPhysicalMaterial({ color: "#2A3B68", roughness: 0.3, clearcoat: 1 }), new THREE.MeshPhysicalMaterial({ color: "#2B3D6E", roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.15 }), new THREE.MeshStandardMaterial({ color: "#1A2440" })]));
    deck.rotation.x = Math.PI / 2; deck.receiveShadow = true; d.scene.add(deck);
    const rim = (this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 12, 120), new THREE.MeshStandardMaterial({ color: "#9CC0FF", emissive: "#5B7BC0", emissiveIntensity: 1 }))); d.scene.add(rim);
    // Faint rings on the deck, like growth lines in quartz.
    for (let k = 1; k < 4; k++) { const ring = new THREE.Mesh(new THREE.RingGeometry(k / 4 - 0.004, k / 4 + 0.004, 96), new THREE.MeshBasicMaterial({ color: "#7FA0E0", transparent: true, opacity: 0.18 })); ring.position.z = 0.002; ring.userData.ring = true; deck.add(ring); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.501, 0); }
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshPhysicalMaterial({ color: ramps[4][2], emissive: ramps[4][1], emissiveIntensity: 0.4, roughness: 0.1, clearcoat: 1, flatShading: true })); this.gem.castShadow = true; d.scene.add(this.gem);
  }
  private marble(gem: number) {
    const g = new THREE.Group(), q = ramps[gem];
    const glass = new THREE.Mesh(new THREE.SphereGeometry(r.DISC, 40, 24), new THREE.MeshPhysicalMaterial({ color: q[1], roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.9 }));
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(r.DISC * 0.5, 0), new THREE.MeshStandardMaterial({ color: q[3], emissive: q[2], emissiveIntensity: 0.5, flatShading: true }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(r.DISC * 1.35, 0.08, 8, 48), new THREE.MeshBasicMaterial({ color: "#FFE27A", transparent: true, opacity: 0.7 }));
    const mine = new THREE.Mesh(new THREE.TorusGeometry(r.DISC * 1.12, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    glass.castShadow = true; g.add(glass, core, halo, mine); g.userData = { core, halo, mine, glass }; this.d.scene.add(g); return g;
  }
  /** One frame. d holds [x, y, on, heavy, fall] per seat, as the view gives it. */
  draw(view: { scale: number; left: number; top: number }, W: number, H: number, edge: number, edgeHot: boolean, t: number, discs: number[][], gems: number[], me: number, gemAt: number[] | null) {
    const key = `${W} ${H} ${view.scale} ${view.left} ${view.top}`; if (key !== this.key) { this.key = key; this.d.fit(view, W, H); }
    this.deck.scale.set(edge, 0.8, edge); this.deck.position.set(0, 0, -0.4); this.rim.scale.set(edge, edge, 1); this.rim.position.z = 0.02;
    const rm = this.rim.material as THREE.MeshStandardMaterial; rm.emissive.set(edgeHot ? "#FF5A78" : "#5B7BC0"); rm.emissiveIntensity = edgeHot ? 1.2 + Math.sin(t * 8) * 0.6 : 1;
    this.gem.visible = !!gemAt; if (gemAt) { this.d.place(this.gem, gemAt[0], gemAt[1], 0.7 + Math.sin(t * 3) * 0.12); this.gem.rotation.set(Math.PI / 2, t * 2, 0); }
    while (this.marbles.length < discs.length) this.marbles.push(this.marble(gems[this.marbles.length]));
    this.marbles.forEach((g, i) => {
      const o = discs[i], k = o[2] ? 1 : Math.max(0, 1 - o[4] / 1.2); g.visible = k > 0.02; if (!g.visible) return;
      // Off the edge, a marble drops and shrinks away.
      this.d.place(g, o[0], o[1], r.DISC - (1 - k) * 6); g.scale.setScalar(Math.max(0.05, k));
      const u = g.userData; u.halo.visible = !!o[3]; u.mine.visible = i === me; u.core.rotation.set(t * 1.3 + i, t * 0.9, 0); u.halo.position.z = -r.DISC * 0.9; u.mine.position.z = -r.DISC * 0.95;
    });
    this.d.render();
  }
  get canvas() { return this.d.canvas; }
  destroy() { this.d.destroy(); }
}
