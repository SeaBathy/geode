// Crystal Tower: drawing and touch. Also the worked example for action games: rules.ts is pure, stage.ts runs the clock.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import * as r from "./rules";
import { type Box3, TowerScene } from "./scene";

const W = 13, H = 20, TALL = 0.95, HUES = [0, 3, 6, 1, 7, 5, 2, 4];
interface Bit extends r.Slab { y: number; vy: number; hue: number; turn: number }

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(), over = false, lift = s.score, glow = 0, squash = 0, timer = 0;
  /** Waits for a touch: at the start, after a pause and after a rescue. */
  let ready = true;
  let bits: Bit[] = [], rings: { t: number; a: r.Slab; y: number }[] = [];
  const hue = (floor: number) => HUES[Math.floor(floor / 4) % 8], tint = (floor: number, k: number) => mix(ramps[hue(floor)][k], ramps[hue(floor + 4)][k], (floor % 4) / 4);
  const moving = (): r.Slab => { const a = r.top(s), o = r.offset(s); return r.alongX(s) ? { ...a, x: a.x + o } : { ...a, z: a.z + o }; };
  /** Ground and height to the picture, seen from a corner. */
  const at = (x: number, y: number, z: number): [number, number] => [W / 2 + (x - z) * 0.8, H * 0.6 + (x + z) * 0.4 - (y - lift) * TALL];

  let sc: TowerScene | null = null;
  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      if (!ready && !over) s = { ...s, t: s.t + dt };
      lift += (s.score - lift) * Math.min(1, dt * 8);
      for (const b of bits) { b.vy -= 30 * dt; b.y += b.vy * dt; b.turn += dt; }
      bits = bits.filter((b) => b.y > lift - 22);
    },
    draw(c, _, dt) {
      glow = Math.max(0, glow - dt * 2.5); squash = Math.max(0, squash - dt * 6);
      const S = api.look.scheme, floor = s.score - s.slabs.length + 1;
      const box = (a: r.Slab, y: number, h: number, n: number, shine = 0) => {
        const [x0, x1, z0, z1] = [a.x - a.w / 2, a.x + a.w / 2, a.z - a.d / 2, a.z + a.d / 2], f = (t: string, ...p: [number, number][]) => { c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.03; c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.closePath(); c.fill(); c.stroke(); };
        f(tint(n, 1), at(x0, y + h, z1), at(x1, y + h, z1), at(x1, y, z1), at(x0, y, z1));
        f(mix(tint(n, 1), tint(n, 0), 0.6), at(x1, y + h, z1), at(x1, y + h, z0), at(x1, y, z0), at(x1, y, z1));
        f(mix(tint(n, 2), "#ffffff", shine * 0.7), at(x0, y + h, z0), at(x1, y + h, z0), at(x1, y + h, z1), at(x0, y + h, z1));
      };
      const low = s.slabs[0];
      if (sc) {
        // The same boxes, as solid crystal. The stage keeps the rings and words on top.
        const list: Box3[] = [], put = (a: r.Slab, y: number, h: number, n: number, o: Partial<Box3> = {}) => list.push({ ...a, y, h, colour: tint(n, 1), ...o });
        for (let i = 12; i > 0; i--) list.push({ ...low, y: floor - i, h: 1, colour: mix(tint(Math.max(0, floor - i), 1), S.bottom, i / 12) });
        s.slabs.forEach((a, i) => { const last = i === s.slabs.length - 1; put(a, floor + i - 1, last ? 1 - squash * 0.25 : 1, floor + i, { shine: last ? glow : 0 }); });
        if (!over) put(moving(), s.score + (api.look.calm ? 0 : 0.12), 1, s.score + 1);
        for (const b of bits) put(b, b.y, 1, b.hue, { alpha: Math.max(0.15, 1 - b.turn * 0.6), spin: b.turn });
        sc.draw(st, [W / 2, H * 0.6], api.width, api.height, lift, list);
      } else {
      // A column that fades into the background holds the lowest slab up.
      for (let i = 12; i > 0; i--) { c.globalAlpha = Math.max(0, 1 - i / 12); box(low, floor - i, 1, Math.max(0, floor - i)); } c.globalAlpha = 1;
      for (const b of bits) if (b.y < s.score) { c.globalAlpha = Math.max(0, 1 - b.turn * 0.9); box(b, b.y, 1, b.hue); } c.globalAlpha = 1;
      s.slabs.forEach((a, i) => { const last = i === s.slabs.length - 1; box(a, floor + i - 1, last ? 1 - squash * 0.25 : 1, floor + i, last ? glow : 0); });
      }
      for (const q of rings) { q.t += dt * 2.2; const k = 1 + q.t * 0.35, w = (q.a.w / 2) * k + q.t * 0.4, d = (q.a.d / 2) * k + q.t * 0.4; c.globalAlpha = Math.max(0, 1 - q.t); c.strokeStyle = S.light ? tint(s.score, 1) : "#fff"; c.lineWidth = 0.14; c.beginPath(); for (const [x, z] of [[-w, -d], [w, -d], [w, d], [-w, d]]) c.lineTo(...at(q.a.x + x, q.y, q.a.z + z)); c.closePath(); c.stroke(); }
      rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1;
      if (!sc) { if (!over) box(moving(), s.score + (api.look.calm ? 0 : 0.12), 1, s.score + 1);
      for (const b of bits) if (b.y >= s.score) box(b, b.y, 1, b.hue); }
      c.fillStyle = S.text; c.textAlign = "center"; c.font = "700 2.1px Figtree"; c.fillText(`${s.score}`, W / 2, 2.6);
      if (ready && !over) { c.font = "600 0.8px Figtree"; c.fillStyle = S.soft; c.fillText(s.score ? "Tap to carry on" : "Tap to start", W / 2, H - 0.9); }
    },
    sleep: () => (ready || over) && !bits.length && !rings.length && glow === 0 && squash === 0 && Math.abs(s.score - lift) < 0.002,
    paused() { if (!over) { ready = true; if (s.score) api.save(s); } },
  });

  sc = TowerScene.make(api.host, st.canvas); st.wake();
  function tap() {
    if (over || api.paused) return;
    st.wake();
    if (ready) { ready = false; api.tone("whoosh"); return; }
    const was = s, floor = s.score + 1, d = r.drop(s);
    if (d.cut) bits.push({ ...d.cut, y: s.score, vy: 0, hue: floor, turn: 0 });
    if (d.missed) return lose();
    s = d.s; squash = 1; const a = r.top(s), [x, y] = st.toHost(...at(a.x, s.score, a.z));
    if (d.perfect) {
      glow = 1; rings.push({ t: 0, a, y: s.score }); api.chime(Math.min(12, s.streak)); api.buzz(Math.min(20, 8 + s.streak)); api.burst(x, y, hue(floor), Math.min(1.4, 0.35 + s.streak * 0.12));
      if (s.streak > 1) api.say(d.grew ? "Wider!" : `Perfect ×${s.streak}`, x, y - 60, hue(floor));
      if (s.streak % 3 === 0) api.reward(hue(floor), 1, x, y);
    } else { api.tone("land", 1 + Math.min(1, s.score / 80)); api.buzz(8); if (was.streak > 4) api.tone("hit", 0.8); }
    if (s.score % 10 === 0) { api.reward(hue(floor), 2, x, y); api.sound("surge", 0.5); }
    api.score(s.score); api.save(s);
  }
  function lose() {
    over = true; api.tone("lose"); api.buzz(30); st.shake(0.5);
    timer = window.setTimeout(() => api.end({ won: false, title: "It toppled", figures: [["Floors", `${s.score}`], ["Best streak", `${s.best}`]], more: { label: "Carry on, wider", act: () => { s = r.rescue(s); over = false; ready = true; api.save(s); api.sound("surge", 0.6); st.wake(); } } }), 650);
  }
  const down = (e: PointerEvent) => { if (!e.button) tap(); }, key = (e: KeyboardEvent) => { if (e.key === " " && !e.repeat && !(e.target as Element).closest?.("button")) { e.preventDefault(); tap(); } };
  st.canvas.addEventListener("pointerdown", down); addEventListener("keydown", key);
  if (s.score) api.score(s.score);

  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); sc?.destroy(); st.destroy(); }, resize: st.resize, relook: st.wake,
    pilot: () => (!over && (ready || Math.abs(r.offset(s)) < r.speed(s) / 50) ? [api.width / 2, api.height * 0.7] : null),
    demo(): Gesture | null {
      const spot: Gesture = [[api.width / 2, api.height * 0.7]];
      if (over) return null;
      if (ready) return spot;
      // A touch takes a moment to arrive.
      const size = r.alongX(s) ? r.top(s).w : r.top(s).d; return Math.abs(r.offset(s, 0.045 + STEP)) < size * 0.22 ? spot : null;
    },
  };
}
