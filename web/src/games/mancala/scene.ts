// Mancala in 3D: a carved wooden board with real bowls cut into it and glossy gem seeds that pile up inside them.
// Built in screen pixels (the stage's scale is 1), so the bowls sit exactly where the game's taps expect them.
import * as THREE from "three";
import { Stage3D } from "../../arcade/stage3d";
import { ramps } from "../../art";

export interface Pit3 { x: number; y: number; rx: number; ry: number; n: number; store: boolean }

export class MancalaScene {
  private d: Stage3D; private board = new THREE.Group(); private seeds: THREE.Mesh[] = []; private shape = ""; private size = "";
  private geo = new THREE.IcosahedronGeometry(1, 1); private mats = Array.from({ length: 7 }, (_, k) => new THREE.MeshPhysicalMaterial({ color: ramps[k][1], roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true }));
  static make(host: HTMLElement, under: HTMLElement, w: number, h: number) { const d = Stage3D.make(host, under, Math.max(w, h), Math.max(w, h)); return d ? new MancalaScene(d) : null; }
  private constructor(d: Stage3D) { this.d = d; d.scene.add(this.board); }
  /** Rebuilds the board when the layout changes: the outline (left, top, width, height) and the pits. */
  private build(box: [number, number, number, number], pits: Pit3[], wood: string) {
    this.board.clear();
    const [L, T, w, h] = box, rr = Math.min(w, h) * 0.12, shape = new THREE.Shape(), B = -(T + h), Tt = -T, R = L + w;
    shape.moveTo(L + rr, Tt); shape.lineTo(R - rr, Tt); shape.quadraticCurveTo(R, Tt, R, Tt - rr); shape.lineTo(R, B + rr); shape.quadraticCurveTo(R, B, R - rr, B); shape.lineTo(L + rr, B); shape.quadraticCurveTo(L, B, L, B + rr); shape.lineTo(L, Tt - rr); shape.quadraticCurveTo(L, Tt, L + rr, Tt);
    const depth = Math.min(w, h) * 0.1;
    for (const p of pits) { const hole = new THREE.Path(); hole.absellipse(p.x, -p.y, p.rx, p.ry, 0, Math.PI * 2, true, 0); shape.holes.push(hole); }
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: depth * 0.25, bevelThickness: depth * 0.25, bevelSegments: 3, curveSegments: 28 }), new THREE.MeshPhysicalMaterial({ map: grain(wood), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
    top.position.z = -depth; top.castShadow = true; top.receiveShadow = true; this.board.add(top);
    // A bowl under each hole, open to the top: the inside of a squashed half ball.
    const bowl = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), inside = new THREE.MeshStandardMaterial({ color: new THREE.Color(wood).multiplyScalar(0.5), roughness: 0.75, side: THREE.BackSide });
    for (const p of pits) { const m = new THREE.Mesh(bowl, inside); m.scale.set(p.rx, Math.min(p.rx, p.ry) * 0.75, p.ry); m.rotation.x = Math.PI / 2; m.position.set(p.x, -p.y, 0); m.receiveShadow = true; this.board.add(m); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w * 3, h * 3), new THREE.ShadowMaterial({ opacity: 0.3 })); floor.position.set(L + w / 2, -(T + h / 2), -depth * 2.2); floor.receiveShadow = true; this.board.add(floor);
    const s = this.d.sun, span = Math.max(w, h); s.position.set(L + w * 0.2, -(T - h * 0.3), span * 1.6); s.target.position.set(L + w / 2, -(T + h / 2), 0); s.target.updateMatrixWorld();
    Object.assign(s.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: span * 4 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.bias = -0.0004;
  }
  draw(W: number, H: number, box: [number, number, number, number], pits: Pit3[], wood: string) {
    const size = `${W} ${H}`; if (size !== this.size) { this.size = size; this.d.fit({ scale: 1, left: 0, top: 0 }, W, H); }
    const shape = `${box} ${wood} ${pits.map((p) => `${p.x},${p.y},${p.rx},${p.ry}`)}`; if (shape !== this.shape) { this.shape = shape; this.build(box, pits, wood); }
    let n = 0;
    pits.forEach((p, pi) => {
      const count = Math.min(p.n, p.store ? 30 : 16), sr = Math.min(p.rx, p.ry) * (p.store ? 0.2 : 0.22), deep = Math.min(p.rx, p.ry) * 0.75;
      for (let k = 0; k < count; k++) {
        const m = this.seeds[n] ?? this.add(); n++;
        // A loose spiral, each layer higher: the bowl's curve lifts seeds near the rim.
        const layer = Math.floor(k / 7), a = k * 2.4 + pi, d = Math.sqrt((k % 7) / 7) * 0.62 + layer * 0.05, x = Math.cos(a) * d, y = Math.sin(a) * d, edge = Math.min(1, Math.hypot(x, y));
        const z = -deep * Math.sqrt(Math.max(0, 1 - edge * edge)) + sr * (0.85 + layer * 1.1);
        m.material = this.mats[(k + pi * 3) % 7]; m.scale.setScalar(sr); m.rotation.set(k, pi + k * 0.7, k * 1.3); m.position.set(p.x + x * p.rx * (p.store ? 0.9 : 1), -(p.y + y * p.ry * (p.store ? 0.9 : 1)), z); m.visible = true;
      }
    });
    for (let i = n; i < this.seeds.length; i++) this.seeds[i].visible = false;
    this.d.render();
  }
  private add() { const m = new THREE.Mesh(this.geo, this.mats[0]); m.castShadow = true; m.receiveShadow = true; this.d.scene.add(m); this.seeds.push(m); return m; }
  destroy() { this.d.destroy(); }
}

/** Wood with soft streaks of grain, as a texture. */
function grain(base: string) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const y = (i / 90) * 512 + Math.sin(i * 7.1) * 6; g.strokeStyle = i % 3 ? "rgba(0,0,0,.10)" : "rgba(255,230,190,.08)"; g.lineWidth = 1 + (i % 4); g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 5); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.004, 0.004); return t;
}
