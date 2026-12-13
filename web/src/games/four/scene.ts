// Four in a Line in 3D: an upright frame with round windows, a back plate behind, and thick cut discs that drop
// between them. The face of each disc keeps its painted star or ring, so the sides still differ by more than colour.
// Stage units are cells: x across from the left, y down from the top of the space above the board.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";

export interface Disc3 { k: number; x: number; y: number; ghost?: boolean; front?: boolean }

export class FourScene {
  private d: Stage3D; private pool: THREE.Mesh[] = []; private geo = new THREE.CylinderGeometry(0.385, 0.385, 0.24, 48); private mats: THREE.Material[][] = []; private ghosts: THREE.Material[][] = []; private faces = ""; private key = "";
  static make(host: HTMLElement, under: HTMLElement, cols: number, rows: number, pad: number, face: string) { const d = Stage3D.make(host, under, cols, rows + 1); return d ? new FourScene(d, cols, rows, pad, face) : null; }
  private frame: THREE.Group = new THREE.Group();
  private constructor(d: Stage3D, private cols: number, private rows: number, private pad: number, face: string) {
    this.d = d; d.sun.position.set(-2, 3, 14); d.sun.target.position.set(cols / 2, -rows / 2, 0); d.sun.intensity = 1.8; d.scene.add(this.frame); this.build(face);
  }
  /** The frame in the board's colour: a front face with windows and a darker back plate. */
  build(face: string) {
    this.frame.clear();
    const { cols, rows, pad } = this, top = 1 - pad, shape = new THREE.Shape(), w = cols + pad * 2, h = rows + pad * 2, rr = 0.28;
    // Built in three's own up-is-positive space: the stage's y becomes -y.
    const L = -pad, T = -top, R = L + w, B = T - h;
    shape.moveTo(L + rr, T); shape.lineTo(R - rr, T); shape.quadraticCurveTo(R, T, R, T - rr); shape.lineTo(R, B + rr); shape.quadraticCurveTo(R, B, R - rr, B); shape.lineTo(L + rr, B); shape.quadraticCurveTo(L, B, L, B + rr); shape.lineTo(L, T - rr); shape.quadraticCurveTo(L, T, L + rr, T);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const hole = new THREE.Path(); hole.absarc(c + 0.5, -(r + 1.5), 0.4, 0, Math.PI * 2, true); shape.holes.push(hole); }
    const front = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 24 }), glossy("#" + new THREE.Color(face).multiplyScalar(0.8).getHexString(), 0.35));
    front.position.z = 0.62; front.castShadow = true; front.receiveShadow = true; this.frame.add(front);
    // The back plate is solid, so the windows look into a dark slot rather than out to the room.
    const solid = new THREE.Shape(shape.getPoints(6)), back = new THREE.Mesh(new THREE.ExtrudeGeometry(solid, { depth: 0.12, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: new THREE.Color(face).multiplyScalar(0.3), roughness: 0.7 }));
    back.position.z = 0.02; back.receiveShadow = true; back.castShadow = true; this.frame.add(back);
    // Feet so it stands.
    for (const x of [L + 0.1, R - 0.6]) { const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 1.1), glossy(face, 0.35)); foot.position.set(x + 0.25, B - 0.1, 0.45); foot.castShadow = true; this.frame.add(foot); }
  }
  /** Disc faces from the 2D art, one canvas per side. */
  setFaces(key: string, art: HTMLCanvasElement[], side: string[]) {
    if (key === this.faces) return; this.faces = key;
    this.mats = art.map((a, k) => { const t = new THREE.CanvasTexture(a); t.colorSpace = THREE.SRGBColorSpace; const f = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12 }); return [glossy(side[k], 0.35), f, f]; });
    this.ghosts = this.mats.map((m) => m.map((x) => { const g = x.clone(); g.transparent = true; g.opacity = 0.45; g.depthWrite = false; return g; }));
    this.pool.forEach((m) => (m.userData.k = -1));
  }
  draw(st: { scale: number; left: number; top: number }, W: number, H: number, list: Disc3[]) {
    const key = `${W} ${H} ${st.scale} ${st.left} ${st.top}`; if (key !== this.key) { this.key = key; this.d.fit(st, W, H); }
    while (this.pool.length < list.length) { const m = new THREE.Mesh(this.geo, this.mats[0]); m.rotation.x = Math.PI / 2; m.castShadow = true; m.receiveShadow = true; m.userData.k = -1; this.d.scene.add(m); this.pool.push(m); }
    this.pool.forEach((m, i) => {
      const p = list[i]; m.visible = !!p; if (!p) return;
      const want = p.k * 2 + (p.ghost ? 1 : 0); if (m.userData.k !== want) { m.userData.k = want; m.material = p.ghost ? this.ghosts[p.k] : this.mats[p.k]; }
      // Discs in the board sit between the plates; the one held above sits in front of them.
      this.d.place(m, p.x, p.y, p.front ? 0.6 : 0.37);
    });
    this.d.render();
  }
  destroy() { this.d.destroy(); }
}
