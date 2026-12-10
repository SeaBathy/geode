// Vehicles seen from above, drawn nose to the right and then turned.
import { DIAMOND, drawGem, mix, ramps } from "../../art";

const glass = "#1E2A38", sheen = "#5C7690";

/** long and u are the space it stands in. up from 0 to 1 lifts it. kind picks among body styles. */
export function drawCar(c: CanvasRenderingContext2D, x: number, y: number, long: number, u: number, turn: number, gem: number, kind: number, marked: boolean, up = 0, shadow = 0.35) {
  const r = ramps[gem], L = long - u * 0.14, W = u * 0.76, a = -L / 2, t = -W / 2, body = gem === 7 ? "#B9C7D3" : mix(r[1], r[2], 0.12), dark = gem === 7 ? "#6C7F90" : mix(r[1], r[0], 0.6), light = mix(r[1], r[2], gem === 7 ? 0.9 : 0.62);
  const box = (bx: number, by: number, w: number, h: number, q: number | number[], col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect(bx, by, w, h, q); c.fill(); };
  c.save(); c.translate(x, y);
  // The shadow always falls down and to the right, so it goes before the turn.
  const drop = u * (0.045 + 0.05 * up), flat = Math.abs(Math.cos(turn)) > 0.5;
  box(-(flat ? L : W) / 2 + drop, -(flat ? W : L) / 2 + drop * 1.3, flat ? L : W, flat ? W : L, u * 0.2, `rgba(0,0,0,${shadow})`);
  c.rotate(turn); c.scale(1 + up * 0.03, 1 + up * 0.03);
  for (const wx of long > u * 2.5 ? [a + L * 0.14, a + L * 0.3, a + L * 0.8] : [a + L * 0.17, a + L * 0.72]) for (const s of [-1, 1]) box(wx, s * W / 2 - u * 0.05, u * 0.24, u * 0.1, u * 0.03, "#15181C");
  if (long > u * 2.5) {
    if (kind % 2) {
      // Lorry: a cab, then a box with ribs.
      const cab = L * 0.25;
      box(L / 2 - cab - u * 0.1, t + W * 0.2, u * 0.2, W * 0.6, 2, "#22272D");
      box(L / 2 - cab, t + W * 0.03, cab, W * 0.94, [u * 0.07, u * 0.2, u * 0.2, u * 0.07], dark); box(L / 2 - cab + u * 0.025, t + W * 0.06, cab - u * 0.05, W * 0.88, [u * 0.06, u * 0.18, u * 0.18, u * 0.06], body);
      box(L / 2 - cab * 0.52, t + W * 0.13, cab * 0.27, W * 0.74, [u * 0.03, u * 0.1, u * 0.1, u * 0.03], glass); box(L / 2 - cab * 0.46, t + W * 0.2, cab * 0.08, W * 0.26, 2, sheen);
      const bw = L - cab - u * 0.07;
      box(a, t, bw, W, u * 0.07, dark); box(a + u * 0.035, t + u * 0.035, bw - u * 0.07, W - u * 0.07, u * 0.05, light);
      c.strokeStyle = body; c.lineWidth = u * 0.035; c.beginPath(); for (let i = 1; i < 6; i++) { const q = a + (bw * i) / 6; c.moveTo(q, t + u * 0.1); c.lineTo(q, -t - u * 0.1); } c.stroke();
    } else {
      // Bus: windows all round, hatches on the roof.
      box(a, t, L, W, [u * 0.12, u * 0.17, u * 0.17, u * 0.12], dark); box(a + u * 0.03, t + u * 0.03, L - u * 0.06, W - u * 0.06, [u * 0.1, u * 0.15, u * 0.15, u * 0.1], glass);
      box(a + u * 0.1, t + u * 0.09, L - u * 0.32, W - u * 0.18, u * 0.08, body); box(a + u * 0.1, t + u * 0.15, L - u * 0.32, u * 0.07, u * 0.03, light);
      for (const q of [0.2, 0.46, 0.7]) { box(a + L * q, -W * 0.17, u * 0.34, W * 0.34, u * 0.05, dark); box(a + L * q + u * 0.03, -W * 0.17 + u * 0.03, u * 0.28, W * 0.34 - u * 0.06, u * 0.03, light); }
      box(L / 2 - u * 0.17, t + W * 0.2, u * 0.05, W * 0.28, 2, sheen);
    }
  } else {
    const van = !marked && kind % 3 === 1, pickup = !marked && kind % 3 === 2, nose = u * 0.25, tail = u * (van ? 0.1 : 0.18);
    for (const s of [-1, 1]) box(a + L * 0.6, s * (W / 2 + u * 0.03) - u * 0.035, u * 0.1, u * 0.07, u * 0.03, dark);
    box(a, t, L, W, [tail, nose, nose, tail], dark); box(a + u * 0.03, t + u * 0.03, L - u * 0.06, W - u * 0.06, [tail - 1, nose - 1, nose - 1, tail - 1], body);
    box(a + L * 0.76, t + W * 0.12, L * 0.16, W * 0.1, u * 0.03, light);
    if (pickup) {
      box(a + u * 0.1, t + u * 0.1, L * 0.4, W - u * 0.2, u * 0.04, dark); box(a + u * 0.14, t + u * 0.14, L * 0.4 - u * 0.08, W - u * 0.28, u * 0.03, mix(dark, "#000000", 0.35));
      c.strokeStyle = dark; c.lineWidth = u * 0.03; c.beginPath(); for (const q of [-0.2, 0, 0.2]) { c.moveTo(a + u * 0.17, W * q); c.lineTo(a + L * 0.4, W * q); } c.stroke();
    }
    const from = a + L * (van ? 0.06 : pickup ? 0.5 : 0.14), to = a + L * 0.74, gw = to - from;
    box(from, t + W * 0.11, gw, W * 0.78, [u * 0.09, u * 0.16, u * 0.16, u * 0.09], glass);
    const back = van ? 0.04 : pickup ? 0.1 : 0.2, front = pickup ? 0.36 : 0.26;
    box(from + gw * back, t + W * 0.17, gw * (1 - back - front), W * 0.66, u * 0.08, mix(body, light, 0.35)); if (!marked) box(from + gw * (back + 0.06), t + W * 0.22, gw * (0.88 - back - front), W * 0.09, u * 0.03, light);
    box(to - gw * front * 0.55, t + W * 0.24, u * 0.04, W * 0.26, 2, sheen);
    if (marked) { for (const s of [-1, 1]) { box(a + L * 0.76, s * W * 0.11 - u * 0.03, L * 0.21, u * 0.06, 1, "#FFF4F0"); box(a + L * 0.02, s * W * 0.11 - u * 0.03, L * 0.1, u * 0.06, 1, "#FFF4F0"); } }
  }
  for (const s of [-1, 1]) { box(L / 2 - u * 0.09, s * W * 0.34 - u * 0.055, u * 0.065, u * 0.11, u * 0.03, "#FFF3C4"); box(a + u * 0.015, s * W * 0.35 - u * 0.05, u * 0.045, u * 0.1, u * 0.02, marked ? "#FFB9A8" : "#E0364C"); }
  if (marked) { const gx = a + L * 0.4; c.translate(gx, 0); c.rotate(-turn); box(-u * 0.225, -u * 0.225, u * 0.45, u * 0.45, u * 0.225, dark); drawGem(c, DIAMOND, 0, u * 0.01, u * 0.185); }
  c.restore();
}
