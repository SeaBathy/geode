// Bubble Bastion in 3D. A camera straight above keeps every touch exactly where it lands, while the field has height:
// a meadow with trees, rocks and crystals, a stone-edged road, glossy bubbles floating and bobbing with soft shadows,
// iron ones in metal, armoured shells in ceramic and blimps as real airships, towers built as small models that turn
// to aim and grow rings as they are upgraded, and shots you can see in flight.
import * as THREE from "three";
import { glossy, Stage3D } from "../../arcade/stage3d";
import type { Stage } from "../../arcade/stage";
import { ramps } from "../../art";
import * as r from "./rules";

const TINT = [2, 0, 1, 4, 5, -1, -2, -3, -4, 3, 6];
const MAX = 600;

export class FieldScene {
  private d: Stage3D; private key = ""; private course = -1; private ground = new THREE.Group();
  private balls: THREE.InstancedMesh; private irons: THREE.InstancedMesh; private shells: THREE.InstancedMesh; private shards: THREE.InstancedMesh; private orbs: THREE.InstancedMesh; private blades: THREE.InstancedMesh;
  private blimps: THREE.Group[] = []; private towers = new Map<r.Tower, THREE.Group>(); private ghost: THREE.Group | null = null; private ghostDesign = -1; private goal: THREE.Mesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1); private c = new THREE.Color();
  static make(host: HTMLElement, under: HTMLElement) { const d = Stage3D.make(host, under, r.FW, r.FH); return d ? new FieldScene(d) : null; }
  get canvas() { return this.d.canvas; }
  private constructor(d: Stage3D) {
    // A wide lens from above: the ground still lines up exactly with touches, and things with height show their sides.
    d.cam.fov = 62; d.cam.updateProjectionMatrix();
    this.d = d; d.sun.position.set(-3, 4, 26); d.sun.target.position.set(r.FW / 2, -r.FH / 2, 0); d.sun.intensity = 2.1; d.scene.environmentIntensity = 0.5;
    Object.assign(d.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); d.sun.shadow.camera.updateProjectionMatrix();
    d.scene.add(this.ground);
    const sphere = new THREE.SphereGeometry(1, 28, 18);
    this.balls = this.inst(sphere, new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04 }));
    this.irons = this.inst(sphere, new THREE.MeshStandardMaterial({ color: "#9AA3AD", metalness: 0.95, roughness: 0.28 }));
    this.shells = this.inst(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshPhysicalMaterial({ color: "#C7894E", roughness: 0.45, clearcoat: 0.6, flatShading: true }));
    this.shards = this.inst(new THREE.ConeGeometry(0.06, 0.32, 6).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#EAF6FF", emissive: "#7FD3FF", emissiveIntensity: 0.6, roughness: 0.2 }));
    this.orbs = this.inst(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshStandardMaterial({ color: "#2A2A30", metalness: 0.6, roughness: 0.4 }));
    const blade = new THREE.Shape(); blade.absarc(0, 0, 0.22, -0.2, Math.PI + 0.2, false); blade.absarc(0, -0.05, 0.16, Math.PI + 0.1, -0.1, true);
    this.blades = this.inst(new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: "#D8DEE8", metalness: 0.9, roughness: 0.2, emissive: "#FF7A3A", emissiveIntensity: 0.15 }));
    // The gem at the end of the road.
    this.goal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshPhysicalMaterial({ color: ramps[4][2], emissive: ramps[4][1], emissiveIntensity: 0.4, roughness: 0.1, clearcoat: 1, flatShading: true }));
    this.goal.castShadow = true; d.scene.add(this.goal);
  }
  private inst(g: THREE.BufferGeometry, m: THREE.Material) { const i = new THREE.InstancedMesh(g, m, MAX); i.castShadow = true; i.count = 0; i.frustumCulled = false; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.d.scene.add(i); return i; }

  /** The meadow for a course: grass, the road with its stone edge, and things growing away from it. */
  private build(course: number, light: boolean) {
    this.course = course; this.ground.clear(); const k = r.COURSES[course];
    const tc = document.createElement("canvas"), px = 64; tc.width = r.FW * px; tc.height = r.FH * px; const g = tc.getContext("2d")!; g.scale(px, px);
    const grad = g.createLinearGradient(0, 0, r.FW, r.FH); grad.addColorStop(0, light ? "#8CC46A" : "#3E8A4A"); grad.addColorStop(1, light ? "#6FAE52" : "#2E6E3C"); g.fillStyle = grad; g.fillRect(0, 0, r.FW, r.FH);
    let seed = course * 97 + 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 4000; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(255,255,220,.06)" : "rgba(0,40,0,.08)"; g.fillRect(rnd() * r.FW, rnd() * r.FH, 0.05, 0.12); }
    for (let i = 0; i < 40; i++) { g.fillStyle = ["#F4E26A", "#FFFFFF", "#E88AB0", "#B8A2F2"][i % 4]; g.beginPath(); g.arc(rnd() * r.FW, rnd() * r.FH, 0.05, 0, 7); g.fill(); }
    const road = (w: number, colour: string) => { g.beginPath(); k.pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineWidth = w; g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = colour; g.stroke(); };
    road(1.12, "#6E6252"); road(1.0, "#9A8A70"); road(0.86, "#D9C69A"); road(0.5, "#E6D6AE");
    for (let d = 0; d < k.len; d += 0.22) { const [x, y] = r.at(k, d); g.fillStyle = "rgba(120,100,70,.35)"; g.beginPath(); g.arc(x + (rnd() - 0.5) * 0.5, y + (rnd() - 0.5) * 0.5, 0.03, 0, 7); g.fill(); }
    const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(r.FW, r.FH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); field.receiveShadow = true; this.d.place(field, r.FW / 2, r.FH / 2, 0); this.ground.add(field);
    // Edging stones along both sides of the road.
    const stone = new THREE.MeshStandardMaterial({ color: "#8C8478", roughness: 0.85, flatShading: true }), sg = new THREE.DodecahedronGeometry(0.09, 0);
    const edge = new THREE.InstancedMesh(sg, stone, 1200); let n = 0;
    for (let d = 0.1; d < k.len && n < 1190; d += 0.28) { const [x, y] = r.at(k, d), [x2, y2] = r.at(k, d + 0.05), nx = -(y2 - y), ny = x2 - x, l = Math.hypot(nx, ny) || 1; for (const sd of [-1, 1]) { this.m.compose(this.v.set(x + (nx / l) * 0.5 * sd, -(y + (ny / l) * 0.5 * sd), 0.04), this.q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), new THREE.Vector3(1 + rnd() * 0.6, 1 + rnd() * 0.6, 0.6)); edge.setMatrixAt(n++, this.m); } }
    edge.count = n; edge.castShadow = true; edge.receiveShadow = true; this.ground.add(edge);
    // Trees, rocks and crystal clusters, away from the road.
    const trunk = new THREE.MeshStandardMaterial({ color: "#6A4A2E", roughness: 0.9 }), leaf = new THREE.MeshStandardMaterial({ color: light ? "#4E9A3C" : "#2E7A38", roughness: 0.8, flatShading: true }), rock = new THREE.MeshStandardMaterial({ color: "#7A7870", roughness: 0.9, flatShading: true });
    for (let i = 0; i < 46; i++) {
      const x = 0.3 + rnd() * (r.FW - 0.6), y = 0.3 + rnd() * (r.FH - 0.6); if (r.nearPath(k, x, y) < 1.1) continue; const kind = rnd();
      const grp = new THREE.Group(); this.d.place(grp, x, y, 0);
      if (kind < 0.45) { const h = 0.5 + rnd() * 0.4, t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h * 0.5, 6), trunk); t.rotation.x = Math.PI / 2; t.position.z = h * 0.25; grp.add(t); for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.32 - j * 0.08, 0.36, 7), leaf); c.rotation.x = Math.PI / 2; c.position.z = h * 0.45 + j * 0.2; grp.add(c); } }
      else if (kind < 0.75) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + rnd() * 0.14, 0), rock); b.position.z = 0.08; b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); grp.add(b); }
      else { const q2 = ramps[Math.floor(rnd() * 8)]; for (let j = 0; j < 4; j++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 + rnd() * 0.06, 0), new THREE.MeshPhysicalMaterial({ color: q2[2], emissive: q2[1], emissiveIntensity: 0.25, roughness: 0.1, clearcoat: 1, flatShading: true })); c.scale.set(0.6, 0.6, 1.8); c.position.set((rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25, 0.1); c.rotation.set(rnd() - 0.5, rnd() - 0.5, rnd()); grp.add(c); } }
      grp.traverse((o) => { (o as THREE.Mesh).castShadow = true; }); this.ground.add(grp);
    }
    const [ex, ey] = k.pts[k.pts.length - 1]; this.d.place(this.goal, Math.min(r.FW - 0.6, Math.max(0.6, ex)), Math.min(r.FH - 0.6, Math.max(0.6, ey)), 0.75);
  }

  /** A tower as a little model: a stone base and a top that says what it does. Upgrades add rings and, at the top, a glow. */
  private model(design: number, lv: [number, number]) {
    const d = r.DESIGNS[design], q = ramps[d.gem], g = new THREE.Group(), top = new THREE.Group(), tier = Math.max(...lv);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.2, 6), new THREE.MeshStandardMaterial({ color: "#5E5A66", roughness: 0.7, flatShading: true })); base.rotation.x = Math.PI / 2; base.position.z = 0.1; g.add(base);
    const ringMat = glossy(q[1]), gemMat = new THREE.MeshPhysicalMaterial({ color: q[2], emissive: q[1], emissiveIntensity: 0.3, roughness: 0.1, clearcoat: 1, flatShading: true }), metal = new THREE.MeshStandardMaterial({ color: "#C8CDD6", metalness: 0.9, roughness: 0.25 });
    const add = (m: THREE.Mesh, z: number, parent: THREE.Object3D = top) => { m.position.z = z; parent.add(m); return m; };
    const up = (m: THREE.Mesh) => { m.rotation.x = Math.PI / 2; return m; };
    switch (d.id) {
      case "dart": add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.26, 8), ringMat)), 0.33); { const s = add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 5), gemMat), 0.55); s.rotation.z = -Math.PI / 2; s.position.x = 0.18; } break;
      case "spire": add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.3, 8), ringMat)), 0.35); for (let k = 0; k < 8; k++) { const s = add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 4), gemMat), 0.5); s.rotation.z = (k / 8) * Math.PI * 2 - Math.PI / 2; s.position.x = Math.cos((k / 8) * Math.PI * 2) * 0.2; s.position.y = Math.sin((k / 8) * Math.PI * 2) * 0.2; } break;
      case "mortar": { const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), ringMat), 0.36); b.scale.z = 0.7; const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 14), metal), 0.55); t.rotation.z = Math.PI / 2; t.rotation.y = -0.7; t.position.x = 0.12; } break;
      case "frost": { const o = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshPhysicalMaterial({ color: "#DFF6FF", roughness: 0.05, clearcoat: 1, emissive: "#7FD3FF", emissiveIntensity: 0.35, flatShading: true, transparent: true, opacity: 0.92 })), 0.62); o.scale.z = 1.5; o.userData.float = true; } break;
      case "lance": add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 10), ringMat)), 0.32); { const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 10), metal), 0.5); t.rotation.z = -Math.PI / 2; t.position.x = 0.32; const sc = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), gemMat), 0.6); sc.rotation.z = -Math.PI / 2; } break;
      case "honey": { const p = add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), new THREE.MeshPhysicalMaterial({ color: "#E8A21E", roughness: 0.15, clearcoat: 1, transmission: 0, emissive: "#8A4A00", emissiveIntensity: 0.25 })), 0.42); p.scale.z = 0.9; add(up(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), ringMat)), 0.66); } break;
      case "storm": add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.5, 8), metal)), 0.45); for (let k = 0; k < 3; k++) add(new THREE.Mesh(new THREE.TorusGeometry(0.17 - k * 0.04, 0.025, 8, 24), metal), 0.35 + k * 0.13); { const o = add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshStandardMaterial({ color: "#FFF6C0", emissive: "#FFE27A", emissiveIntensity: 1.2 })), 0.8); o.userData.float = true; } break;
      case "mine": { const h = add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: "#6E6458", roughness: 0.9, flatShading: true })), 0.3); h.scale.z = 0.8; for (let k = 0; k < 4; k++) { const c = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshPhysicalMaterial({ color: "#F2C230", emissive: "#B8860B", emissiveIntensity: 0.5, roughness: 0.1, clearcoat: 1, flatShading: true })), 0.55); c.position.x = Math.cos(k * 1.6) * 0.15; c.position.y = Math.sin(k * 1.6) * 0.15; } } break;
      case "glaive": add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.22, 8), ringMat)), 0.3); { const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), metal), 0.5); arm.position.x = 0.12; const bl = add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 20, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: "#E8ECF2", metalness: 0.9, roughness: 0.2 })), 0.52); bl.position.x = 0.34; } break;
      case "seeker": { const c = add(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 6), new THREE.MeshStandardMaterial({ color: "#2A2440", roughness: 0.5, flatShading: true })), 0.48); c.rotation.x = Math.PI / 2; const st = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), gemMat), 0.62); st.scale.set(1.4, 1.4, 0.4); st.position.x = 0.18; } break;
      case "beacon": { add(up(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.7, 8), new THREE.MeshStandardMaterial({ color: "#EDE6D8", roughness: 0.5 }))), 0.5); const l = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: "#FFFFFF", emissive: q[2], emissiveIntensity: 1.4 })), 0.98); l.scale.z = 1.5; l.userData.float = true; } break;
      case "nova": { const core = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: "#FFF2B0", emissive: "#FFB020", emissiveIntensity: 1.1, flatShading: true })), 0.62); core.userData.float = true; for (let k = 0; k < 2; k++) { const rg = add(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 8, 32), new THREE.MeshStandardMaterial({ color: "#F2C230", metalness: 0.9, roughness: 0.2 })), 0.62); rg.rotation.x = 1.2 + k * 0.7; rg.userData.spin = k ? -1 : 1; } } break;
    }
    // A ring of colour for every upgrade, and a glow at the top tier.
    for (let p = 0; p < 2; p++) for (let k = 0; k < lv[p]; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.44 + k * 0.035, 0.02, 6, 32), new THREE.MeshStandardMaterial({ color: p ? "#7FD3FF" : "#FFD36B", emissive: p ? "#3A8FBF" : "#B8860B", emissiveIntensity: 0.6 })); rg.position.z = 0.2 + p * 0.03; g.add(rg); }
    if (tier >= 4) { const halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.62, 40), new THREE.MeshBasicMaterial({ color: q[3], transparent: true, opacity: 0.55, depthWrite: false })); halo.position.z = 0.02; g.add(halo); }
    const s = 1 + tier * 0.05; top.scale.setScalar(s); g.add(top); g.userData.top = top;
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.userData.key = `${design} ${lv.join()}`; return g;
  }

  draw(st: Pick<Stage, "scale" | "left" | "top">, W: number, H: number, s: r.State, light: boolean, ghost: { design: number; x: number; y: number } | null, time: number) {
    const key = `${W} ${H} ${st.scale} ${st.left} ${st.top}`; if (key !== this.key) { this.key = key; this.d.fit(st, W, H); }
    if (s.course !== this.course) this.build(s.course, light);
    this.goal.rotation.z = time * 0.6; this.goal.position.z = 0.75 + Math.sin(time * 2) * 0.08;
    // Towers: kept, rebuilt when upgraded, turned to aim.
    const seen = new Set<r.Tower>();
    for (const t of s.towers) {
      seen.add(t); let g = this.towers.get(t);
      if (!g || g.userData.key !== `${t.design} ${t.lv.join()}`) { if (g) this.d.scene.remove(g); g = this.model(t.design, t.lv); this.d.scene.add(g); this.towers.set(t, g); }
      this.d.place(g, t.x, t.y, 0); const top = g.userData.top as THREE.Group; top.rotation.z = -t.aim;
      top.traverse((o) => { if (o.userData.float) o.position.z += (0.62 + Math.sin(time * 2.4 + t.x) * 0.05 - o.position.z) * 0.2; if (o.userData.spin) o.rotation.z += 0.04 * o.userData.spin; });
    }
    for (const [t, g] of this.towers) if (!seen.has(t)) { this.d.scene.remove(g); this.towers.delete(t); }
    if (ghost) { if (!this.ghost || this.ghostDesign !== ghost.design) { if (this.ghost) this.d.scene.remove(this.ghost); this.ghost = this.model(ghost.design, [0, 0]); this.ghost.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.transparent = true; m.opacity = 0.6; } }); this.ghostDesign = ghost.design; this.d.scene.add(this.ghost); } this.ghost.visible = true; this.d.place(this.ghost, ghost.x, ghost.y, 0); }
    else if (this.ghost) this.ghost.visible = false;
    // Bubbles, floating and bobbing.
    let nb = 0, ni = 0, ns = 0, nBlimp = 0;
    for (const b of s.bubbles) {
      if (b.hp <= 0) continue; const R = r.RADIUS[b.t], z = 0.55 + Math.sin(time * 3 + b.id) * 0.05;
      if (b.t >= r.BLIMP) {
        let bl = this.blimps[nBlimp]; if (!bl) { bl = this.airship(); this.blimps.push(bl); this.d.scene.add(bl); }
        bl.visible = true; bl.scale.setScalar(b.t === r.GIANT ? 1.4 : 1); const [ax, ay] = r.at(r.COURSES[s.course], b.d + 0.1); this.d.place(bl, b.x, b.y, 0.9); bl.rotation.z = -Math.atan2(ay - b.y, ax - b.x); nBlimp++; continue;
      }
      const scale = R * (b.frozen > 0 ? 1.08 : 1); this.m.compose(this.v.set(b.x, -b.y, z), this.q.identity(), new THREE.Vector3(scale, scale, scale));
      if (b.t === r.IRON) this.irons.setMatrixAt(ni++, this.m);
      else if (b.t === r.SHELL) this.shells.setMatrixAt(ns++, this.m);
      else { const g = TINT[b.t] >= 0 ? TINT[b.t] : b.t === 5 ? 7 : 4; this.c.set(ramps[g][b.t === 7 ? 2 : 1]); if (b.frozen > 0) this.c.lerp(new THREE.Color("#E6F8FF"), 0.6); if (b.camo) this.c.lerp(new THREE.Color("#2E4A2A"), 0.45); this.balls.setMatrixAt(nb, this.m); this.balls.setColorAt(nb, this.c); nb++; }
      if (nb >= MAX - 1 || ni >= MAX - 1 || ns >= MAX - 1) break;
    }
    for (let i = nBlimp; i < this.blimps.length; i++) this.blimps[i].visible = false;
    this.balls.count = nb; this.irons.count = ni; this.shells.count = ns;
    for (const im of [this.balls, this.irons, this.shells]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    // Shots in flight.
    let n1 = 0, n2 = 0, n3 = 0;
    for (const sh of s.shots) {
      if (sh.kind === "blast") { this.m.compose(this.v.set(sh.x, -sh.y, 0.5 + Math.sin(Math.min(1, (sh.age ?? 0) * 1.5) * Math.PI) * 0.4), this.q.identity(), this.one); this.orbs.setMatrixAt(n2++, this.m); }
      else if (sh.kind === "glaive") { this.m.compose(this.v.set(sh.x, -sh.y, 0.5), this.q.setFromEuler(new THREE.Euler(0, 0, time * 18)), this.one); this.blades.setMatrixAt(n3++, this.m); }
      else if (sh.kind !== "honey") { this.m.compose(this.v.set(sh.x, -sh.y, 0.5), this.q.setFromEuler(new THREE.Euler(0, 0, -Math.atan2(sh.vy, sh.vx))), this.one); this.shards.setMatrixAt(n1++, this.m); }
      if (n1 >= MAX - 1 || n2 >= MAX - 1 || n3 >= MAX - 1) break;
    }
    this.shards.count = n1; this.orbs.count = n2; this.blades.count = n3; for (const im of [this.shards, this.orbs, this.blades]) im.instanceMatrix.needsUpdate = true;
    this.d.render();
  }
  private airship() {
    const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 32, 18), new THREE.MeshPhysicalMaterial({ color: "#5A6E9A", roughness: 0.35, clearcoat: 0.6 })); hull.scale.set(1.25, 0.6, 0.6); g.add(hull);
    for (let k = -2; k <= 2; k++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.42 - Math.abs(k) * 0.06, 0.02, 6, 32), new THREE.MeshStandardMaterial({ color: "#2A3450" })); band.rotation.y = Math.PI / 2; band.position.x = k * 0.28; g.add(band); }
    for (const sd of [-1, 1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: "#3A4670" })); fin.position.set(-0.8, sd * 0.25, 0); fin.rotation.x = sd * 0.5; g.add(fin); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshStandardMaterial({ color: "#FFE27A", emissive: "#FFB020", emissiveIntensity: 0.8, flatShading: true })); gem.position.set(0.55, 0, 0.3); g.add(gem);
    g.traverse((o) => { (o as THREE.Mesh).castShadow = true; }); return g;
  }
  destroy() { this.d.destroy(); }
}
