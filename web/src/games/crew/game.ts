// Crystal Crew, together: each phone has a panel of controls and an order to shout out. Or practise alone.
import { frameNow } from "../../arcade/clock";
import { scenic } from "../../arcade/worlds";
import { slab } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import type { Net } from "../../net/session";
import * as r from "./rules";

const DIAL = [2, 0, 1, 4];

export function start(api: Api): Handle {
  const kept = api.saved && Number.isInteger(api.saved.matches) ? api.saved : { matches: 0, best: 0 };
  const lob = lobby(api, { id: "crew", title: "Crystal Crew", min: 2, max: 6, fill: 1, blurb: "Everyone has a panel of strange crystal controls, and orders that are usually for someone else's panel. Shout!" });
  let net: Net | null = null, match: Running<r.View> | null = null, over = false, timer = 0, frame = 0, last = 0, t = 0, seq = 0, shake = 0, lastLevel = 1, lastOrder = "";
  /** Taps shown straight away, before the host's next picture says so. */
  const mine = new Map<number, { value: number; until: number }>(), pressed = new Map<number, number>();
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, boxes: { id: number; x: number; y: number; w: number; h: number }[] = [];
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; }

  lob.result.then((n) => {
    net = n; kept.matches++; api.save(kept); canvas.style.display = "block"; layout();
    match = run(n, { begin: r.begin, step: r.step, bot: () => null, view: r.view, winner: r.winner }, {
      event(e: r.Event) {
        if (!net) return;
        if (e.t === "done") { if (e.who === net.me) { api.tone("sparkle", 1.1, 0.6); api.buzz(10); } else api.tone("chirp", 1, 0.3); if (e.by === net.me && e.who !== net.me) api.say("Nice!", W / 2, H * 0.3, 1); }
        else if (e.t === "miss") { shake = 1; api.tone("hit", 0.7, 0.7); api.buzz(30); }
        else if (e.t === "level") { api.sound("surge"); api.say(`Level ${e.level}!`, W / 2, H * 0.3, 4); if (n.solo) api.reward(4, 1, W / 2, H * 0.3); }
        else if (e.t === "press") pressed.set(e.control, performance.now());
      },
      done() {
        over = true; const v = match?.view(), lv = v?.lv ?? 1; kept.best = Math.max(kept.best, lv); api.save(kept); api.tone("boom", 0.8, 0.8);
        timer = window.setTimeout(() => api.end({ won: false, title: `The ship broke up at level ${lv}`, text: n.solo ? "Practise until the controls feel quick, then bring a crew." : "Shout louder next time!", figures: [["Level", `${lv}`], ["Best", `${kept.best}`]] }), 1200);
      },
    }, () => api.paused);
    wake();
  });

  function valueOf(id: number, v: r.View) { const m = mine.get(id); return m && performance.now() < m.until ? m.value : v.c[id][3]; }
  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return; const S = api.look.scheme;
    if (v.lv !== lastLevel) { lastLevel = v.lv; mine.clear(); }
    shake = Math.max(0, shake - dt * 2.5);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (!scenic()) { c.fillStyle = S.light ? "#E3E8EE" : "#0E1422"; c.fillRect(0, 0, W, H); }
    c.save(); c.translate(Math.sin(t * 55) * shake * 8, 0);
    // The ship: hull and progress.
    c.textAlign = "left"; c.textBaseline = "middle"; c.font = "800 15px Figtree"; c.fillStyle = S.text; c.fillText(`Level ${v.lv}`, 12, 20);
    for (let h = 0; h < r.HULL; h++) { c.fillStyle = h < v.h ? "#4FD8A8" : "rgba(255,90,110,.5)"; c.beginPath(); c.roundRect(W - 14 - (r.HULL - h) * 20, 12, 16, 16, 4); c.fill(); }
    c.fillStyle = S.panel; c.fillRect(12, 34, W - 24, 6); c.fillStyle = ramps[4][1]; c.fillRect(12, 34, (W - 24) * Math.min(1, v.d / v.n), 6);
    // This phone's order.
    const o = v.o[net.me];
    slab(c, 12, 52, W - 24, 92, 12, S.panel, 1);
    c.textAlign = "center"; c.fillStyle = S.text;
    if (v.p) { c.font = "800 22px Figtree"; c.fillText(v.lv === 1 ? "Get ready…" : `Level ${v.lv}: new controls!`, W / 2, 98); }
    else if (o) {
      const [cid, val, left] = o, cc = v.c[cid], text = r.words({ id: cid, kind: cc[1], name: cc[2], value: cc[3], seat: cc[0] }, val);
      if (text !== lastOrder) { lastOrder = text; api.tone("rise", 1.3, 0.3); }
      c.font = `800 ${text.length > 30 ? 18 : 21}px Figtree`; wrap(text, W / 2, 86, W - 48, 24);
      c.fillStyle = left < 0.3 ? "#FF6B7F" : "#FFC24A"; c.fillRect(24, 128, (W - 48) * left, 6);
    }
    c.restore();
    // The panel: big controls, two across.
    const mineCtrls = v.c.map((cc, id) => [cc, id] as const).filter(([cc]) => cc[0] === net!.me), cols = 2, top = 160, gap = 10, bw = (W - 24 - gap) / cols, rows = Math.ceil(mineCtrls.length / cols), bh = Math.min(150, (H - top - 16 - (rows - 1) * gap) / rows);
    boxes = [];
    mineCtrls.forEach(([cc, id], i) => {
      const x = 12 + (i % cols) * (bw + gap), y = top + Math.floor(i / cols) * (bh + gap); boxes.push({ id, x, y, w: bw, h: bh });
      slab(c, x, y, bw, bh, 12, S.panel, 1);
      c.fillStyle = S.soft; c.font = "700 13px Figtree"; c.textAlign = "center"; c.fillText(cc[2], x + bw / 2, y + 16);
      const val = valueOf(id, v), cx = x + bw / 2, cy = y + 16 + (bh - 16) / 2;
      if (cc[1] === "button") { const lit = performance.now() - (pressed.get(id) ?? -1e9) < 250 || (mine.get(id)?.until ?? 0) > performance.now(); const rad = Math.min(bw, bh - 24) * 0.32; c.fillStyle = lit ? "#FFE27A" : ramps[(id * 3) % 6][1]; c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.fill(); c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 4; c.stroke(); }
      else if (cc[1] === "switch") { const ww = Math.min(bw * 0.6, 110), hh = ww * 0.45; c.fillStyle = val ? "#4FD8A8" : S.line; c.beginPath(); c.roundRect(cx - ww / 2, cy - hh / 2, ww, hh, hh / 2); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(val ? cx + ww / 2 - hh / 2 : cx - ww / 2 + hh / 2, cy, hh * 0.4, 0, 7); c.fill(); c.fillStyle = S.text; c.font = "800 12px Figtree"; c.fillText(val ? "ON" : "OFF", cx, cy + hh / 2 + 12); }
      else if (cc[1] === "slider") { const ww = bw - 36; c.fillStyle = S.line; c.fillRect(cx - ww / 2, cy - 3, ww, 6); for (let k = 0; k < 4; k++) { const nx = cx - ww / 2 + (k / 3) * ww; c.fillStyle = k === val ? "#FFC24A" : S.panel; c.beginPath(); c.arc(nx, cy, k === val ? 16 : 11, 0, 7); c.fill(); c.fillStyle = k === val ? "#1B1B1B" : S.text; c.font = "800 13px Figtree"; c.fillText(`${k}`, nx, cy + 1); } }
      else { const rad = Math.min(bw, bh - 24) * 0.36; for (let k = 0; k < 4; k++) { const a0 = -Math.PI / 2 + (k * Math.PI) / 2; c.globalAlpha = k === val ? 1 : 0.4; c.fillStyle = ramps[DIAL[k]][1]; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, k === val ? rad : rad * 0.9, a0 + 0.04, a0 + Math.PI / 2 - 0.04); c.closePath(); c.fill(); c.globalAlpha = 1; } c.fillStyle = "#fff"; c.font = "800 11px Figtree"; c.fillText(r.COLOURS[val], cx, cy + rad + 10); c.beginPath(); c.arc(cx, cy, rad * 0.22, 0, 7); c.fillStyle = S.text; c.fill(); }
    });
    if (t < 6 && !net.solo) { c.fillStyle = S.soft; c.font = "600 12px Figtree"; c.fillText("Not on your panel? Shout it out to the crew!", W / 2, H - 8); }
  }
  function wrap(text: string, x: number, y: number, width: number, lh: number) { const words = text.split(" "), lines: string[] = []; let line = ""; for (const w of words) { const tl = line ? `${line} ${w}` : w; if (c.measureText(tl).width > width && line) { lines.push(line); line = w; } else line = tl; } lines.push(line); lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh)); }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    // Paused: look again now and then instead of drawing every frame.
    if (api.paused && match && !over) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; } t += dt; draw(dt); if (match && !over && !frame) frame = requestAnimationFrame(tick); }
  /** A touch on a control: which control, and the value that part of it means. */
  function hit(x: number, y: number): { id: number; value: number } | null {
    const v = match?.view(); if (!v) return null;
    for (const b of boxes) {
      if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue; const cc = v.c[b.id], cx = b.x + b.w / 2, cy = b.y + 16 + (b.h - 16) / 2;
      if (cc[1] === "button") return { id: b.id, value: 1 };
      if (cc[1] === "switch") return { id: b.id, value: valueOf(b.id, v) ? 0 : 1 };
      if (cc[1] === "slider") { const ww = b.w - 36; return { id: b.id, value: Math.max(0, Math.min(3, Math.round(((x - (cx - ww / 2)) / ww) * 3))) }; }
      const a = Math.atan2(y - cy, x - cx) + Math.PI / 2; return { id: b.id, value: Math.floor((((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)) % 4 };
    }
    return null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!match || over) return; const b = canvas.getBoundingClientRect(), h = hit(e.clientX - b.x, e.clientY - b.y); if (!h) return;
    seq++; match.control({ control: h.id, value: h.value, seq }); mine.set(h.id, { value: h.value, until: performance.now() + 600 }); api.tone("click", 1 + h.value * 0.1, 0.4); api.buzz(6);
  });
  api.status(""); api.tools([]);

  /** Practice: carry out this phone's own order, a touch at a time. */
  function demoTouch(): Gesture | null {
    const v = match?.view(); if (!v || !net || v.p) return null; const o = v.o[net.me]; if (!o) return null;
    const [cid, val] = o, b = boxes.find((q) => q.id === cid); if (!b) return null; const cc = v.c[cid], cx = b.x + b.w / 2, cy = b.y + 16 + (b.h - 16) / 2;
    if (cc[1] === "button") return [[cx, cy]];
    if (cc[1] === "switch") return valueOf(cid, v) === val ? null : [[cx, cy]];
    if (cc[1] === "slider") { const ww = b.w - 36; return [[cx - ww / 2 + (val / 3) * ww, cy]]; }
    const rad = Math.min(b.w, b.h - 24) * 0.36, a = -Math.PI / 2 + val * (Math.PI / 2) + Math.PI / 4; return [[cx + Math.cos(a) * rad * 0.6, cy + Math.sin(a) * rad * 0.6]];
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); lob.destroy(); match?.stop(); canvas.remove(); }, resize: layout, relook: () => {},
    demo(): Gesture | null { if (!match) return lob.demo(); if (over) return null; return demoTouch() ?? (t > 1 ? [[W / 2, 100]] : null); },
  };
}
