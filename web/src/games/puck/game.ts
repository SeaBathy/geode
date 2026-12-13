// Air Puck: air hockey against the computer. Your mallet follows your finger in your half. Rules are in rules.ts.
import * as THREE from "three";
import { stage } from "../../arcade/stage";
import { glossy, Stage3D } from "../../arcade/stage3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const LIFT = 0.9;

export function start(api: Api): Handle {
  /** Two people, one at each end of the phone. */
  const friend = api.variant === "friend";
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as r.Skill;
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(), finger: [number, number] | null = null, other: [number, number] | null = null, ready = true, over = false, timer = 0, flash = 0, flashMine = true, glow = 0;
  let trail: [number, number][] = [], bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];

  const st = stage(api, {
    width: r.W, height: r.H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 1.5); glow = Math.max(0, glow - dt * 3);
      if (over || ready) return;
      const ev: r.Event[] = []; r.step(s, dt, finger, skill, ev, friend ? other : undefined);
      trail.push([s.puck.x, s.puck.y]); if (trail.length > 12) trail.shift();
      for (const e of ev) {
        if (e.type === "hit") { api.tone("hit", e.who > 0 ? 1.3 : 0.9, Math.min(1, 0.25 + e.speed / 25)); if (e.who > 0) { api.buzz(Math.min(16, 4 + e.speed / 2)); glow = Math.min(1, e.speed / 18); } if (e.speed > 18) st.shake(0.25); }
        else if (e.type === "wall") { if (e.speed > 3) api.tone("bounce", 1.4, Math.min(0.5, e.speed / 40)); }
        else if (e.type === "goal") goal(e.mine);
        else if (e.type === "over") finish(e.won);
      }
    },
    draw,
    sleep: () => ready && !bits.length && flash === 0,
    paused() { finger = null; ready = true; api.save(s); },
  });
  // The table in real 3D where the phone can draw it: ice with air holes, aluminium rails, mallets with knobs and a puck.
  const d3 = Stage3D.make(api.host, st.canvas, r.W, r.H);
  let me3: THREE.Object3D | null = null, it3: THREE.Object3D | null = null, puck3: THREE.Object3D | null = null, fitKey = "", markKey = "";
  if (d3) {
    const rail = new THREE.MeshStandardMaterial({ color: "#B8C2D0", metalness: 0.9, roughness: 0.3 }), add = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; d3.scene.add(m); return m; };
    const t = r.W, h = r.H, gw = r.GOAL;
    for (const sx of [-0.25, t + 0.25]) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, h + 1, 0.7), rail)); d3.place(m, sx, h / 2, 0.35); }
    for (const sy of [-0.25, h + 0.25]) for (const half of [-1, 1]) { const len = (t - gw) / 2 + 0.5, m = add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.7), rail)); d3.place(m, t / 2 + half * (gw / 2 + len / 2 - 0.25), sy, 0.35); }
    for (const sy of [-0.5, h + 0.5]) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(gw, 0.6, 0.3), new THREE.MeshStandardMaterial({ color: "#05070B" }))); d3.place(m, t / 2, sy, 0.05); }
    const mallet = (g: number) => { const grp = new THREE.Group(), q = ramps[g], base = new THREE.Mesh(new THREE.CylinderGeometry(r.MALLET, r.MALLET * 1.02, 0.35, 40), glossy(q[1])), ring = new THREE.Mesh(new THREE.TorusGeometry(r.MALLET * 0.62, 0.09, 12, 40), glossy(q[0])), knob = new THREE.Mesh(new THREE.CylinderGeometry(r.MALLET * 0.32, r.MALLET * 0.42, 0.75, 28), glossy(q[2])), top = new THREE.Mesh(new THREE.SphereGeometry(r.MALLET * 0.34, 24, 12), glossy(q[2]));
      base.rotation.x = knob.rotation.x = Math.PI / 2; base.position.z = 0.18; ring.position.z = 0.36; knob.position.z = 0.72; top.position.z = 1.1; top.scale.z = 0.6; for (const m of [base, ring, knob, top]) { m.castShadow = true; grp.add(m); } d3.scene.add(grp); return grp; };
    me3 = mallet(0); it3 = mallet(2);
    const pk = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(r.PUCK, r.PUCK, 0.16, 36), glossy("#1B1F2A", 0.4)), rim = new THREE.Mesh(new THREE.TorusGeometry(r.PUCK - 0.04, 0.04, 8, 36), new THREE.MeshStandardMaterial({ color: "#E3C27A", metalness: 1, roughness: 0.25 }));
    body.rotation.x = Math.PI / 2; body.position.z = 0.08; rim.position.z = 0.16; body.castShadow = true; pk.add(body, rim); d3.scene.add(pk); puck3 = pk;
  }
  /** The ice: markings and air holes painted on a glossy table, redone when the colours change. */
  let ice3: THREE.Mesh | null = null;
  function paintIce() {
    if (!d3) return; const S = api.look.scheme, key = `${S.light}`; if (key === markKey && ice3) return; markKey = key;
    const px = 64, e = document.createElement("canvas"); e.width = r.W * px; e.height = r.H * px; const g = e.getContext("2d")!; g.scale(px, px);
    g.fillStyle = S.light ? "#E9F3F7" : "#123A4A"; g.fillRect(0, 0, r.W, r.H);
    g.fillStyle = S.light ? "rgba(40,90,120,.18)" : "rgba(160,220,245,.16)"; for (let x = 0.5; x < r.W; x += 0.6) for (let y = 0.5; y < r.H; y += 0.6) { g.beginPath(); g.arc(x, y, 0.045, 0, 7); g.fill(); }
    g.strokeStyle = S.light ? "rgba(30,90,120,.45)" : "rgba(170,225,245,.38)"; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, r.H / 2); g.lineTo(r.W, r.H / 2); g.stroke(); g.beginPath(); g.arc(r.W / 2, r.H / 2, 1.8, 0, 7); g.stroke();
    for (const topSide of [true, false]) { const y = topSide ? 0 : r.H; g.strokeStyle = topSide ? "rgba(224,68,90,.55)" : "rgba(44,107,214,.55)"; g.beginPath(); g.arc(r.W / 2, y, r.GOAL / 2 + 0.4, topSide ? 0 : Math.PI, topSide ? Math.PI : 0); g.stroke(); }
    const tex = new THREE.CanvasTexture(e); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    if (ice3) d3.scene.remove(ice3);
    ice3 = new THREE.Mesh(new THREE.BoxGeometry(r.W, r.H, 0.4), [new THREE.MeshStandardMaterial({ color: "#2D6378" }), new THREE.MeshStandardMaterial({ color: "#2D6378" }), new THREE.MeshStandardMaterial({ color: "#2D6378" }), new THREE.MeshStandardMaterial({ color: "#2D6378" }), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35 }), new THREE.MeshStandardMaterial({ color: "#2D6378" })]);
    ice3.receiveShadow = true; d3.place(ice3, r.W / 2, r.H / 2, -0.2); d3.scene.add(ice3);
  }
  function goal(mine: boolean) {
    flash = 1; flashMine = mine; trail = [];
    const [x, y] = st.toHost(r.W / 2, mine ? 1.2 : r.H - 1.2);
    for (let k = 0; k < 30; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 6; bits.push({ x: r.W / 2, y: mine ? 0.3 : r.H - 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, g: mine ? 0 : 2 }); }
    if (friend) { api.chime(6 + s.mine + s.theirs); api.burst(x, y, mine ? 0 : 2, 1.6); api.say(mine ? "Blue scores!" : "Red scores!", x, y + (mine ? 50 : -50), mine ? 0 : 2); api.buzz(30); }
    else if (mine) { api.chime(6 + s.mine); api.burst(x, y, 0, 1.6); api.reward(0, 2, x, y); api.say("Goal!", x, y + 50, 0); api.sound("surge", 0.7); api.buzz(30); st.slow(0.3, 250); }
    else { api.tone("lose", 1.4, 0.4); api.buzz(14); }
    api.score(s.mine); api.save(s);
  }
  function finish(won: boolean) {
    over = true; api.save(s);
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: won ? "Blue wins!" : "Red wins!", figures: [["Blue", `${s.mine}`], ["Red", `${s.theirs}`]] }), 900); return; }
    if (won) { api.reward(0, skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); api.sound("surge"); }
    timer = window.setTimeout(() => api.end(won ? { won: true, title: "You win", figures: [["Score", `${s.mine} – ${s.theirs}`]], perfect: s.theirs === 0 } : { won: false, title: "The computer wins", figures: [["Score", `${s.mine} – ${s.theirs}`]] }), 900);
  }
  function draw(c: CanvasRenderingContext2D) {
    const S = api.look.scheme, ice = S.light ? "#E9F3F7" : "#123A4A", line = S.light ? "rgba(30,90,120,.35)" : "rgba(170,225,245,.28)";
    if (d3) {
      const key = `${api.width} ${api.height} ${st.scale}`; if (key !== fitKey) { fitKey = key; d3.fit(st, api.width, api.height); }
      paintIce(); d3.place(me3!, s.me.x, s.me.y, 0); d3.place(it3!, s.it.x, s.it.y, 0); d3.place(puck3!, s.puck.x, s.puck.y, 0);
      (me3!.children[0] as THREE.Mesh).scale.setScalar(1 + glow * 0.06); d3.render();
      // Goal light and the scores sit on top.
      for (const top of [true, false]) if (flash && flashMine === top) { c.fillStyle = `rgba(255,226,122,${flash})`; c.fillRect(r.W / 2 - r.GOAL / 2, top ? -0.3 : r.H - 0.1, r.GOAL, 0.4); }
      trail.forEach(([x, y], i) => { c.globalAlpha = (i / trail.length) * 0.25; c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r.PUCK * (i / trail.length), 0, 7); c.fill(); }); c.globalAlpha = 1;
      for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.07, b.y - 0.07, 0.14, 0.14); } c.globalAlpha = 1;
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 1.3px Figtree"; c.fillStyle = S.light ? "rgba(30,60,80,.35)" : "rgba(255,255,255,.3)"; c.fillText(`${s.theirs}`, r.W / 2, r.H / 2 - 1.2); c.fillText(`${s.mine}`, r.W / 2, r.H / 2 + 1.3);
      if (ready && !over) { c.font = "700 0.6px Figtree"; c.fillStyle = S.light ? "#1B3B35" : "#fff"; c.fillText(s.mine || s.theirs ? "Touch to carry on" : friend ? "Each player touches their own half" : "Touch your half to start", r.W / 2, r.H * 0.68); }
      if (!ready && s.wait > 0 && !over && !s.mine && !s.theirs) { c.font = "700 0.6px Figtree"; c.fillStyle = S.light ? "#1B3B35" : "#fff"; c.fillText("Slide your finger to move", r.W / 2, r.H * 0.8); }
      return;
    }
    c.beginPath(); c.roundRect(0, 0, r.W, r.H, 0.8); c.fillStyle = ice; c.fill(); c.lineWidth = 0.18; c.strokeStyle = S.light ? "#7FA9BA" : "#2D6378"; c.stroke();
    c.strokeStyle = line; c.lineWidth = 0.08; c.beginPath(); c.moveTo(0, r.H / 2); c.lineTo(r.W, r.H / 2); c.stroke(); c.beginPath(); c.arc(r.W / 2, r.H / 2, 1.8, 0, 7); c.stroke();
    for (const top of [true, false]) { const y = top ? 0 : r.H; c.beginPath(); c.arc(r.W / 2, y, r.GOAL / 2 + 0.4, top ? 0 : Math.PI, top ? Math.PI : 0); c.stroke(); c.fillStyle = flash && flashMine === top ? `rgba(255,226,122,${flash})` : top ? ramps[2][0] : ramps[0][0]; c.fillRect(r.W / 2 - r.GOAL / 2, top ? -0.1 : r.H - 0.2, r.GOAL, 0.3); }
    trail.forEach(([x, y], i) => { c.globalAlpha = (i / trail.length) * 0.25; c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r.PUCK * (i / trail.length), 0, 7); c.fill(); }); c.globalAlpha = 1;
    const disc = (b: r.Body, rad: number, g: number, lit = 0) => {
      const q = ramps[g]; c.beginPath(); c.arc(b.x, b.y + 0.08, rad, 0, 7); c.fillStyle = "rgba(0,0,0,.25)"; c.fill();
      c.beginPath(); c.arc(b.x, b.y, rad, 0, 7); c.fillStyle = mix(q[1], "#fff", lit * 0.4); c.fill(); c.lineWidth = rad * 0.14; c.strokeStyle = q[0]; c.stroke();
      c.beginPath(); c.arc(b.x, b.y, rad * 0.45, 0, 7); c.fillStyle = q[2]; c.fill();
    };
    disc(s.it, r.MALLET, 2); disc(s.me, r.MALLET, 0, glow);
    c.beginPath(); c.arc(s.puck.x, s.puck.y, r.PUCK, 0, 7); c.fillStyle = "#1B1F2A"; c.fill(); c.lineWidth = 0.08; c.strokeStyle = "#E3C27A"; c.stroke();
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.07, b.y - 0.07, 0.14, 0.14); } c.globalAlpha = 1;
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 1.3px Figtree"; c.fillStyle = S.light ? "rgba(30,60,80,.35)" : "rgba(255,255,255,.3)";
    c.fillText(`${s.theirs}`, r.W / 2, r.H / 2 - 1.2); c.fillText(`${s.mine}`, r.W / 2, r.H / 2 + 1.3);
    if (ready && !over) { c.font = "700 0.6px Figtree"; c.fillStyle = S.light ? "#1B3B35" : "#fff"; c.fillText(s.mine || s.theirs ? "Touch to carry on" : friend ? "Each player touches their own half" : "Touch your half to start", r.W / 2, r.H * 0.68); }
    if (!ready && s.wait > 0 && !over && !s.mine && !s.theirs) { c.font = "700 0.6px Figtree"; c.fillStyle = S.light ? "#1B3B35" : "#fff"; c.fillText("Slide your finger to move", r.W / 2, r.H * 0.8); }
  }
  /** Which finger plays which end: the bottom is yours, the top the computer's, or a friend's. */
  const owner = new Map<number, "me" | "them">();
  const place = (e: PointerEvent) => { const [x, y] = st.toWorld(e), side = owner.get(e.pointerId); if (side === "them") other = [x, y + LIFT]; else if (side === "me") finger = [x, y - LIFT]; };
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; try { st.canvas.setPointerCapture(e.pointerId); } catch { /* the pointer has gone */ } const top = friend && st.toWorld(e)[1] < r.H / 2; if (!friend || !top) owner.set(e.pointerId, "me"); else owner.set(e.pointerId, "them"); place(e); ready = false; st.wake(); });
  st.canvas.addEventListener("pointermove", (e) => place(e));
  const lift = (e: PointerEvent) => { const side = owner.get(e.pointerId); owner.delete(e.pointerId); if (side === "them") other = null; else finger = null; };
  st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);
  api.score(s.mine); api.status("");

  return {
    destroy() { clearTimeout(timer); d3?.destroy(); st.destroy(); }, resize: () => { fitKey = ""; st.resize(); }, relook: () => { markKey = ""; st.wake(); },
    pilot() { if (over) return null; const [x, y] = r.guide(s); return st.toHost(x, y + LIFT); },
    demo(): Gesture | null { if (over) return null; const [x, y] = r.guide(s); return [st.toHost(x, y + LIFT)]; },
  };
}
