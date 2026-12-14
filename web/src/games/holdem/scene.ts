// The poker table in real 3D, seen from a player's chair: an oval of felt with a padded rail and a wooden body on a
// carpet, a warm lamp above, players' faces around it, real cards that fly from the dealer and turn over, stacks of
// chips by value, a dealer button and a card shoe. It draws only when the game asks, so a quiet table costs nothing.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface SeatDraw { face: HTMLCanvasElement; folded: boolean; out: boolean; cards: number[]; shown: boolean; bet: number; turn: boolean; win: boolean; hide: boolean }
export interface TableDraw { n: number; me: number; seats: SeatDraw[]; board: number[]; hot: Set<number>; pot: number; button: number; dealAt: number; felt: string; flies: { from: number; to: number; k: number; amount: number }[] }

const RX = 6, RZ = 3.7, CARD_W = 0.98, CARD_H = 1.38;
const CHIP_COLS: [number, string, string][] = [[1000, "#E0A92E", "#5A3A0A"], [500, "#6B3FA0", "#F2D16B"], [100, "#1F2430", "#E8C35A"], [25, "#2E8B57", "#FFFFFF"], [5, "#C8343F", "#FFFFFF"], [1, "#E8E4DA", "#8A8476"]];

export class PokerScene {
  readonly canvas = document.createElement("canvas"); private ren: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  private avatars: THREE.Sprite[] = []; private rings: THREE.Mesh[] = []; private holes: THREE.Mesh[][] = []; private boardCards: THREE.Mesh[] = []; private stacks: THREE.Group[] = []; private pot = new THREE.Group(); private flying = new THREE.Group();
  private button: THREE.Mesh; private cardGeo = new THREE.BoxGeometry(CARD_W, 0.012, CARD_H); private chipGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.075, 28);
  private tex = new Map<number, THREE.Texture>(); private faceTex = new Map<HTMLCanvasElement, THREE.Texture>(); private chipMats = new Map<number, THREE.Material[]>(); private seen = new Map<number, number>(); private boardSeen: number[] = [];
  private W = 1; private H = 1; private n = 0; private me = 0; private table = new THREE.Group(); private tall = false; private rx = RX; private rz = RZ; private shoe!: THREE.Mesh;
  static make(host: HTMLElement, under: HTMLElement, cardArt: (face: number) => HTMLCanvasElement, felt: string) {
    try { const t = document.createElement("canvas"), g = t.getContext("webgl2") || t.getContext("webgl"); (g as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext(); return g ? new PokerScene(host, under, cardArt, felt) : null; } catch { return null; }
  }
  private constructor(host: HTMLElement, under: HTMLElement, private cardArt: (face: number) => HTMLCanvasElement, felt: string) {
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under);
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = this.scene; sc.background = new THREE.Color("#0B0709"); sc.fog = new THREE.Fog("#0B0709", 18, 34); sc.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.3;
    sc.add(new THREE.HemisphereLight("#FFE6C8", "#140A0C", 0.45));
    const lamp = new THREE.SpotLight("#FFE2B4", 260, 0, 0.72, 0.65, 1.6); lamp.position.set(0, 13, 1); lamp.target.position.set(0, 0, 0.3); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; sc.add(lamp, lamp.target);
    // A lamp shade glowing over the table, out of the way above the picture's top.
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.8, 32, 1, true), new THREE.MeshStandardMaterial({ color: "#2A4A30", side: THREE.DoubleSide, roughness: 0.6, emissive: "#3A5A20", emissiveIntensity: 0.2 })); shade.position.set(0, 13.5, 1); void shade;
    // Carpet.
    const pc = document.createElement("canvas"); pc.width = pc.height = 256; const pg = pc.getContext("2d")!; pg.fillStyle = "#2A0F16"; pg.fillRect(0, 0, 256, 256); pg.strokeStyle = "rgba(220,170,90,.12)"; pg.lineWidth = 4; for (let i = 0; i < 5; i++) { pg.beginPath(); pg.moveTo(128, 20 + i * 18); pg.lineTo(236 - i * 18, 128); pg.lineTo(128, 236 - i * 18); pg.lineTo(20 + i * 18, 128); pg.closePath(); pg.stroke(); }
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(8, 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: pt, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; sc.add(floor);
    const ellipse = (a: number, b: number) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, Math.PI * 2, false, 0); return s; };
    const flat = (m: THREE.Object3D, y: number) => { m.rotation.x = -Math.PI / 2; m.position.y = y; this.table.add(m); return m; }; sc.add(this.table);
    // Felt with a printed line, the padded rail, the polished wood under it, and a pedestal.
    const fx = document.createElement("canvas"); fx.width = 1024; fx.height = 640; const fg = fx.getContext("2d")!, grad = fg.createRadialGradient(512, 320, 40, 512, 320, 560); grad.addColorStop(0, shadeOf(felt, 0.12)); grad.addColorStop(1, shadeOf(felt, -0.35)); fg.fillStyle = grad; fg.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 26000; i++) { fg.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.06)"; fg.fillRect(Math.random() * 1024, Math.random() * 640, 1, 2); }
    fg.strokeStyle = "rgba(255,226,160,.35)"; fg.lineWidth = 4; fg.beginPath(); fg.ellipse(512, 320, 360, 205, 0, 0, 7); fg.stroke();
    const ft = new THREE.CanvasTexture(fx); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
    const fgeo = new THREE.ShapeGeometry(ellipse(RX, RZ), 96), pos = fgeo.attributes.position, uv = fgeo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (RX * 2) + 0.5, pos.getY(i) / (RZ * 2) + 0.5);
    flat(new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.92 })), 0).receiveShadow = true;
    const ring = ellipse(RX + 0.75, RZ + 0.75), hole = new THREE.Path(); hole.absellipse(0, 0, RX, RZ, 0, Math.PI * 2, true, 0); ring.holes.push(hole);
    const rail = flat(new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.08, bevelEnabled: true, bevelSize: 0.26, bevelThickness: 0.26, bevelSegments: 10, curveSegments: 120 }), new THREE.MeshPhysicalMaterial({ color: "#1A0B06", roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.4 })), 0.18);
    rail.rotation.x = -Math.PI / 2; rail.castShadow = true; rail.receiveShadow = true;
    const body = flat(new THREE.Mesh(new THREE.ExtrudeGeometry(ellipse(RX + 1.05, RZ + 1.05), { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 120 }), new THREE.MeshPhysicalMaterial({ color: "#5A2E12", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 })), -0.62);
    body.castShadow = true; body.receiveShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 1.1, 48), new THREE.MeshStandardMaterial({ color: "#1A0C06", roughness: 0.5 })); foot.position.y = -1.1; sc.add(foot);
    // The shoe the dealer deals from, at the head of the table.
    const shoe = (this.shoe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 1.2), new THREE.MeshPhysicalMaterial({ color: "#151515", roughness: 0.2, clearcoat: 1 }))); shoe.rotation.y = 0.35; shoe.castShadow = true; sc.add(shoe);
    // The dealer button: a white puck with a D.
    const bc = document.createElement("canvas"); bc.width = bc.height = 128; const bx = bc.getContext("2d")!; bx.fillStyle = "#F7F4EC"; bx.beginPath(); bx.arc(64, 64, 62, 0, 7); bx.fill(); bx.fillStyle = "#1A1A1A"; bx.font = "900 70px Figtree, sans-serif"; bx.textAlign = "center"; bx.textBaseline = "middle"; bx.fillText("D", 64, 70);
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const white = new THREE.MeshPhysicalMaterial({ color: "#F4F1EA", roughness: 0.3, clearcoat: 1 });
    this.button = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 32), [white, new THREE.MeshPhysicalMaterial({ map: bt, roughness: 0.3, clearcoat: 1 }), white]); this.button.castShadow = true; sc.add(this.button);
    sc.add(this.pot, this.flying);
  }
  resize(W: number, H: number) {
    this.W = W; this.H = H; this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); this.ren.setSize(W, H, false); this.cam.aspect = W / H;
    // On a tall screen the table runs lengthwise, as poker apps lay it out on a phone.
    this.tall = H > W * 1.1; this.table.rotation.y = this.tall ? Math.PI / 2 : 0; [this.rx, this.rz] = this.tall ? [RZ, RX] : [RX, RZ];
    this.shoe.position.set(1.1, 0.23, -this.rz + 0.95);
    // From a chair at the foot of the table: move back until the table and every seat fit, with room for the buttons below.
    const pts = [[-1, 0], [1, 0], [0, -1], [0, 1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([a, b]) => new THREE.Vector3(a * this.rx * 1.3, 1.2, b * this.rz * 1.3));
    let dist = 20; const place = () => { this.cam.position.set(0, dist * (this.tall ? 0.95 : 0.8), dist * (this.tall ? 0.3 : 0.6)); this.cam.lookAt(0, 0, this.tall ? 0.6 : 0.3); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); };
    for (let k = 0; k < 10; k++) { place(); let need = 0; for (const p of pts) { const v = p.clone().project(this.cam); need = Math.max(need, Math.abs(v.x) / 0.95, Math.abs(v.y) / (this.tall ? 0.8 : 0.82)); } dist *= need; }
    // Then lift the whole picture, leaving the bottom of the screen for the buttons.
    this.cam.setViewOffset(W, H, 0, H * (this.tall ? 0.07 : 0.06), W, H);
    place(); (this.scene.fog as THREE.Fog).near = dist * 1.1; (this.scene.fog as THREE.Fog).far = dist * 2.6;
  }
  /** Where a seat is: k counts from this phone's seat at the foot of the table, clockwise. */
  spot(i: number, n: number, out = 1.18) { const k = (i - this.me + n) % n, a = Math.PI / 2 + (k * Math.PI * 2) / n; return new THREE.Vector3(Math.cos(a) * this.rx * out, 0, Math.sin(a) * this.rz * out); }
  /** A point on the table as a place on the screen. */
  screen(p: THREE.Vector3): [number, number] { const v = p.clone().project(this.cam); return [(v.x * 0.5 + 0.5) * this.W, (-v.y * 0.5 + 0.5) * this.H]; }
  seatScreen(i: number, n: number, up = 0.9): [number, number] { return this.screen(this.spot(i, n).setY(up)); }
  betScreen(i: number, n: number): [number, number] { return this.screen(this.spot(i, n, 0.7).setY(0.25)); }
  dealerScreen(): [number, number] { return this.screen(new THREE.Vector3(0, 0.3, -this.rz + 1.15)); }
  potScreen(): [number, number] { return this.screen(new THREE.Vector3(0, 0.3, 1.25)); }
  boardScreen(): [number, number] { return this.screen(new THREE.Vector3(0, 0, -0.25)); }

  private cardTex(face: number) { let t = this.tex.get(face); if (!t) { t = new THREE.CanvasTexture(this.cardArt(face)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.tex.set(face, t); } return t; }
  private card(face: number, up: boolean, glow: boolean) {
    const edge = new THREE.MeshStandardMaterial({ color: "#F2EEE4", roughness: 0.5 });
    return new THREE.Mesh(this.cardGeo, [edge, edge, new THREE.MeshPhysicalMaterial({ map: this.cardTex(up ? face : -1), roughness: 0.4, clearcoat: 0.4, emissive: glow ? "#FFD040" : "#000000", emissiveIntensity: glow ? 0.35 : 0 }), new THREE.MeshStandardMaterial({ map: this.cardTex(-1) }), edge, edge]);
  }
  private chipMat(v: number) { let m = this.chipMats.get(v); if (!m) { const [, base, spot] = CHIP_COLS.find(([x]) => x === v)!, side = document.createElement("canvas"); side.width = 128; side.height = 16; const s = side.getContext("2d")!; s.fillStyle = base; s.fillRect(0, 0, 128, 16); s.fillStyle = spot; for (let i = 0; i < 6; i++) s.fillRect(i * 21 + 6, 0, 9, 16); const st = new THREE.CanvasTexture(side); st.colorSpace = THREE.SRGBColorSpace; const top = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.35, clearcoat: 0.6 }); m = [new THREE.MeshPhysicalMaterial({ map: st, roughness: 0.4, clearcoat: 0.5 }), top, top]; this.chipMats.set(v, m); } return m; }
  /** A neat pile of chips for an amount: columns by value, at most eight high. */
  private pile(amount: number, g: THREE.Group) {
    g.clear(); if (amount <= 0) return; let left = Math.round(amount); const cols: number[][] = [];
    for (const [v] of CHIP_COLS) { const n = Math.min(8, Math.floor(left / v)); if (n > 0) { cols.push(Array(n).fill(v)); left -= n * v; } if (cols.length >= 4) break; }
    cols.forEach((col, ci) => col.forEach((v, k) => { const m = new THREE.Mesh(this.chipGeo, this.chipMat(v)); m.position.set((ci - (cols.length - 1) / 2) * 0.54, 0.04 + k * 0.078, (ci % 2) * 0.08); m.rotation.y = k * 0.7; m.castShadow = true; g.add(m); }));
    g.userData.amount = amount;
  }
  draw(d: TableDraw, now: number) {
    if (d.n !== this.n || d.me !== this.me) { this.n = d.n; this.me = d.me; for (const a of this.avatars) this.scene.remove(a); for (const r of this.rings) this.scene.remove(r); for (const s of this.stacks) this.scene.remove(s); for (const h of this.holes) for (const c of h) this.scene.remove(c); this.avatars = []; this.rings = []; this.stacks = []; this.holes = []; }
    const n = d.n, dealer = new THREE.Vector3(1.1, 0.5, -this.rz + 0.9), since = now - d.dealAt;
    d.seats.forEach((s, i) => {
      // A face on a stand, a ring that glows on their turn, and their bet in front of them.
      let av = this.avatars[i]; if (!av) { av = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false })); av.scale.set(1.25, 1.25, 1); this.scene.add(av); this.avatars[i] = av; }
      let ft = this.faceTex.get(s.face); if (!ft) { ft = new THREE.CanvasTexture(s.face); ft.colorSpace = THREE.SRGBColorSpace; this.faceTex.set(s.face, ft); }
      const m = av.material as THREE.SpriteMaterial; if (m.map !== ft) { m.map = ft; m.needsUpdate = true; } m.opacity = s.folded || s.out ? 0.45 : 1; m.transparent = true;
      const at = this.spot(i, n); av.position.copy(at).setY(0.95); av.visible = !s.hide;
      let ring = this.rings[i]; if (!ring) { ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: "#FFD34D" })); ring.rotation.x = -Math.PI / 2; this.scene.add(ring); this.rings[i] = ring; }
      ring.position.copy(at).setY(0.36); ring.visible = (s.turn || s.win) && !s.hide; (ring.material as THREE.MeshBasicMaterial).color.set(s.win ? "#7CF29C" : "#FFD34D");
      let st = this.stacks[i]; if (!st) { st = new THREE.Group(); this.scene.add(st); this.stacks[i] = st; }
      st.position.copy(this.spot(i, n, 0.7)); if (st.userData.amount !== s.bet) this.pile(s.bet, st);
      // Hole cards: face down in front of each player, turned over at showdown. This phone's own are drawn large on top.
      const hs = (this.holes[i] ??= []), want = i === d.me ? 0 : s.cards.length;
      while (hs.length > want) this.scene.remove(hs.pop()!);
      for (let k = 0; k < want; k++) {
        const key = `${s.shown ? s.cards[k] : -1} ${d.hot.has(s.cards[k]) && s.shown}`;
        if (!hs[k] || hs[k].userData.key !== key) { if (hs[k]) this.scene.remove(hs[k]); const c = this.card(s.cards[k], s.shown, d.hot.has(s.cards[k]) && s.shown); c.userData.key = key; c.castShadow = true; this.scene.add(c); hs[k] = c; }
        const c = hs[k], home = this.spot(i, n, 0.86), side = new THREE.Vector3(-home.z, 0, home.x).normalize(), spread = want > 2 ? 0.34 : 0.5;
        const target = home.clone().addScaledVector(side, (k - (want - 1) / 2) * spread).setY(0.03 + k * 0.004);
        // Dealt round the table one at a time, from the shoe.
        const delay = (k * n + ((i - d.me + n) % n)) * 70, p = Math.max(0, Math.min(1, (since - delay) / 260)), e = 1 - (1 - p) ** 3;
        c.position.lerpVectors(dealer, target, e).setY(target.y + Math.sin(e * Math.PI) * 0.6); c.visible = p > 0 && !s.folded;
        c.rotation.set(0, Math.atan2(home.x, home.z) + (k - (want - 1) / 2) * 0.12, 0);
      }
    });
    // The board, each card turning over as it comes.
    const gap = CARD_W * 1.16;
    for (let k = 0; k < 5; k++) {
      const face = d.board[k], key = face === undefined ? "" : `${face} ${d.hot.has(face)}`;
      if (this.boardSeen[k] !== face) { this.boardSeen[k] = face; this.seen.set(k, now); }
      let c = this.boardCards[k]; if (!c || c.userData.key !== key) { if (c) this.scene.remove(c); c = this.card(face ?? -1, face !== undefined, d.hot.has(face)); c.userData.key = key; c.castShadow = true; this.scene.add(c); this.boardCards[k] = c; }
      c.visible = face !== undefined; const t = Math.min(1, (now - (this.seen.get(k) ?? 0)) / 380);
      c.position.set((k - 2) * gap, 0.03 + Math.sin(t * Math.PI) * 0.4, this.tall ? -0.6 : -0.25); c.rotation.set(0, 0, (1 - t) * Math.PI);
    }
    if (this.pot.userData.amount !== d.pot) this.pile(d.pot, this.pot); this.pot.position.set(0, 0, this.tall ? 1.3 : 1.25);
    // Chips on their way to the pot, or from the pot to a winner.
    this.flying.clear();
    for (const f of d.flies) { const a = f.from < 0 ? new THREE.Vector3(0, 0, 1.25) : this.spot(f.from, n, 0.7), b = f.to < 0 ? new THREE.Vector3(0, 0, 1.25) : this.spot(f.to, n, 0.7), g = new THREE.Group(); this.pile(f.amount, g); g.position.lerpVectors(a, b, f.k).setY(Math.sin(f.k * Math.PI) * 0.5); this.flying.add(g); }
    if (d.button >= 0) { const bp = this.spot(d.button, n, 0.78), side = new THREE.Vector3(-bp.z, 0, bp.x).normalize(); this.button.position.copy(bp).addScaledVector(side, 0.75).setY(0.04); this.button.visible = true; } else this.button.visible = false;
    this.ren.render(this.scene, this.cam);
  }
  destroy() { this.ren.dispose(); this.ren.forceContextLoss(); this.canvas.remove(); }
}
function shadeOf(hex: string, k: number) { const c = new THREE.Color(hex); return "#" + (k > 0 ? c.lerp(new THREE.Color("#ffffff"), k) : c.multiplyScalar(1 + k)).getHexString(); }
