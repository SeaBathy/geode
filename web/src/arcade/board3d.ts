// A 3D board for grid games (checkers, reversi, five in a row and the like): a wooden board seen from the player's
// side, its squares painted by the game, and solid pieces that cast soft shadows. Squares are found by looking along
// the camera's line, so taps land where they look. Cells count across then down, as the flat games do.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type PieceKind = "checker" | "stone" | "flip";
export interface Piece3 { kind: PieceKind; col: number; row: number; colour: string; rim?: string; back?: string; king?: boolean; lift?: number; turn?: number; scale?: number }

export class Board3D {
  private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  private tex: THREE.CanvasTexture; private paintC: HTMLCanvasElement; private meshes: THREE.Group[] = []; private W = 1; private H = 1; private key = "";
  private mats = new Map<string, THREE.Material>(); readonly canvas: HTMLCanvasElement; readonly px = 96;
  static make(host: HTMLElement, under: HTMLElement, cols: number, rows: number, frame = "#5A3A20") {
    try { const t = document.createElement("canvas"); const gl = t.getContext("webgl2") || t.getContext("webgl"); (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); if (!gl) return null; return new Board3D(host, under, cols, rows, frame); } catch { return null; }
  }
  private constructor(host: HTMLElement, under: HTMLElement, readonly cols: number, readonly rows: number, frame: string) {
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under);
    under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.7;
    this.scene.add(new THREE.HemisphereLight("#fff8ee", "#3a2a1a", 0.45));
    const span = Math.max(cols, rows), sun = new THREE.DirectionalLight("#fff1dc", 1.7); sun.position.set(-span * 0.5, span * 1.3, span * 0.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: span * 4 }); sun.shadow.bias = -0.0008; this.scene.add(sun);
    this.paintC = document.createElement("canvas"); this.paintC.width = cols * this.px; this.paintC.height = rows * this.px; this.tex = new THREE.CanvasTexture(this.paintC); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const top = new THREE.MeshPhysicalMaterial({ map: this.tex, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }), side = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.6 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(cols, 0.2, rows), [side, side, top, side, side, side]); board.position.y = -0.1; board.receiveShadow = true; this.scene.add(board);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(cols + 0.8, 0.3, rows + 0.8), new THREE.MeshPhysicalMaterial({ color: frame, roughness: 0.45, clearcoat: 0.5, envMapIntensity: 0.5 })); rim.position.y = -0.16; rim.receiveShadow = true; this.scene.add(rim);
  }
  /** Fits the board into the screen, leaving `top` and `bottom` pixels free for labels. */
  resize(W: number, H: number, top = 40, bottom = 40) {
    this.W = W; this.H = H; this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false); this.cam.aspect = W / H;
    const hx = this.cols / 2 + 0.45, hz = this.rows / 2 + 0.45, room = 1 - (top + bottom) / H, shift = (top - bottom) / H;
    let dist = Math.max(this.cols, this.rows) * 1.6;
    for (let k = 0; k < 8; k++) { this.place(dist, shift); let need = 0; for (const [x, z] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) { const v = new THREE.Vector3(x, 0, z).project(this.cam); need = Math.max(need, Math.abs(v.x) / 0.97, Math.abs(v.y + shift) / room); } dist *= need; }
    this.place(dist, shift); this.key = "";
  }
  private place(dist: number, shift: number) { this.cam.position.set(0, dist * 0.86, dist * 0.5); this.cam.lookAt(0, 0, 0.25 + shift * dist * 0.4); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); }
  private world(col: number, row: number) { return new THREE.Vector3(col + 0.5 - this.cols / 2, 0, row + 0.5 - this.rows / 2); }
  /** Where a cell's middle (or any point in cell units) shows on screen. */
  screen(col: number, row: number, y = 0): [number, number] { const v = this.world(col, row).setY(y).project(this.cam); return [(v.x * 0.5 + 0.5) * this.W, (-v.y * 0.5 + 0.5) * this.H]; }
  /** The board's outline on screen: left, top, width, height. */
  outline(): [number, number, number, number] { const pts = [[-0.5, -0.5], [this.cols - 0.5, -0.5], [-0.5, this.rows - 0.5], [this.cols - 0.5, this.rows - 0.5]].map(([c, r]) => this.screen(c, r)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
  /** The cell under a screen point, as [col, row], or null off the board. */
  cellAt(px: number, py: number): [number, number] | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((px / this.W) * 2 - 1, -(py / this.H) * 2 + 1), this.cam); const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null; const col = Math.floor(hit.x + this.cols / 2), row = Math.floor(hit.z + this.rows / 2);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? null : [col, row];
  }
  /** Repaints the board face when `key` changes. draw gets a context in pixels, px to a cell. */
  paint(key: string, draw: (c: CanvasRenderingContext2D, px: number) => void) { if (key === this.key) return; this.key = key; const c = this.paintC.getContext("2d")!; c.clearRect(0, 0, this.paintC.width, this.paintC.height); draw(c, this.px); this.tex.needsUpdate = true; }
  private mat(colour: string, glossy = true) { let m = this.mats.get(colour + glossy); if (!m) { m = new THREE.MeshPhysicalMaterial({ color: colour, roughness: glossy ? 0.28 : 0.5, clearcoat: glossy ? 0.8 : 0.3, clearcoatRoughness: 0.15 }); this.mats.set(colour + glossy, m); } return m; }
  private geo = new Map<string, THREE.BufferGeometry>();
  private g(name: string, make: () => THREE.BufferGeometry) { let x = this.geo.get(name); if (!x) { x = make(); this.geo.set(name, x); } return x; }
  /** Draws the pieces where they are now. */
  draw(list: Piece3[]) {
    while (this.meshes.length < list.length) { const grp = new THREE.Group(); this.scene.add(grp); this.meshes.push(grp); }
    this.meshes.forEach((grp, i) => {
      const p = list[i]; grp.visible = !!p; if (!p) return;
      const want = `${p.kind}|${p.colour}|${p.rim}|${p.back}|${p.king}`;
      if (grp.userData.want !== want) {
        grp.userData.want = want; grp.clear();
        const add = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; grp.add(m); return m; };
        if (p.kind === "checker") {
          add(new THREE.Mesh(this.g("ck", () => new THREE.CylinderGeometry(0.4, 0.41, 0.16, 40)), this.mat(p.colour))).position.y = 0.08;
          for (let k = 0; k < 2; k++) { const ring = add(new THREE.Mesh(this.g("ckr", () => new THREE.TorusGeometry(0.3 - 0.1 * 0, 0.025, 8, 40)), this.mat(p.rim ?? p.colour))); ring.rotation.x = Math.PI / 2; ring.position.y = 0.165; ring.scale.setScalar(k ? 0.6 : 1); }
          if (p.king) { const crown = add(new THREE.Mesh(this.g("crown", () => new THREE.CylinderGeometry(0.22, 0.24, 0.14, 20, 1, true)), this.mat("#F2C230"))); crown.position.y = 0.24; (crown.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, s = add(new THREE.Mesh(this.g("pt", () => new THREE.ConeGeometry(0.05, 0.12, 6)), this.mat("#F2C230"))); s.position.set(Math.cos(a) * 0.22, 0.36, Math.sin(a) * 0.22); } }
        } else if (p.kind === "stone") {
          const m = add(new THREE.Mesh(this.g("st", () => { const s = new THREE.SphereGeometry(0.44, 32, 16); s.scale(1, 0.38, 1); return s; }), this.mat(p.colour))); m.position.y = 0.16;
        } else {
          // A disc dark on one side, light on the other; turn is how far it has flipped (0 shows colour, 1 shows back).
          const half = (c: string, up: number) => { const m = add(new THREE.Mesh(this.g("fl", () => new THREE.CylinderGeometry(0.4, 0.4, 0.07, 40)), this.mat(c))); m.position.y = up * 0.036; return m; };
          half(p.colour, 1); half(p.back ?? "#F4F1EA", -1);
        }
      }
      const w = this.world(p.col, p.row), turn = p.turn ?? 0; grp.position.set(w.x, (p.lift ?? 0) + (p.kind === "flip" ? 0.075 + Math.sin(turn * Math.PI) * 0.45 : 0), w.z);
      grp.rotation.set(p.kind === "flip" ? turn * Math.PI : 0, 0, 0); grp.scale.setScalar(p.scale ?? 1);
    });
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
