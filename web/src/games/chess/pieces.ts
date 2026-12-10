// Our own chess set. Each piece is an outline in a 100 x 100 square standing on y = 88, plus a few inner lines.
const foot = "M24 88V82Q24 76 31 76H69Q76 76 76 82V88Z";
const shapes: Record<string, { fill: string[]; line: string }> = {
  p: { fill: ["M41 46C42 59 35 66 30 77H70C65 66 58 59 59 46Z", "M50 18A15 15 0 1 1 49.9 18Z", "M36 49Q36 44 41 44H59Q64 44 64 49Z", foot], line: "" },
  r: { fill: ["M34 46L31 77H69L66 46Z", "M25 17H37V26H44V17H56V26H63V17H75V38L67 47H33L25 38Z", foot], line: "M33 47H67M32 67H68" },
  n: { fill: ["M74 77C80 48 70 25 51 20L46 9L39 22C31 27 27 37 18 49C14 55 18 64 26 64C31 64 33 59 40 58C45 57 48 55 51 51C50 62 33 63 31 77Z", foot], line: "M55 26C66 34 69 50 67 68M23 54L26 56" },
  b: { fill: ["M41 62C41 69 35 71 31 77H69C65 71 59 69 59 62Z", "M50 19C67 32 71 47 62 60H38C29 47 33 32 50 19Z", "M50 8A6 6 0 1 1 49.9 8Z", "M34 63Q34 58 39 58H61Q66 58 66 63Z", foot], line: "M56 30L47 43" },
  q: { fill: ["M31 58L29 77H71L69 58Z", "M14 31L30 61H70L86 31L68 46L65 22L50 43L35 22L32 46Z", "M14 23A6 6 0 1 1 13.9 23Z", "M35 13A6 6 0 1 1 34.9 13Z", "M65 13A6 6 0 1 1 64.9 13Z", "M86 23A6 6 0 1 1 85.9 23Z", foot], line: "M30 61H70M29.500 69H70.500" },
  k: { fill: ["M46 6H54V12H60V20H54V30H46V20H40V12H46Z", "M33 59L30 77H70L67 59Z", "M32 62L19 43C15 28 38 21 50 35C62 21 85 28 81 43L68 62Z", foot], line: "M50 36V61M32 62H68M31 70H69" },
};
const paths = new Map<string, { fill: Path2D[]; line: Path2D }>();

/** type is p, n, b, r, q or k. size is the side of its square. */
export function piece(c: CanvasRenderingContext2D, type: string, white: boolean, x: number, y: number, size: number, turn = 0) {
  let p = paths.get(type);
  if (!p) paths.set(type, (p = { fill: shapes[type].fill.map((d) => new Path2D(d)), line: new Path2D(shapes[type].line) }));
  c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(size / 100, size / 100); c.translate(-50, -50); c.lineJoin = c.lineCap = "round";
  // One dark rim around the whole piece, then a pale one on black pieces so they stand out on dark squares.
  if (!white) { c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 10; for (const f of p.fill) c.stroke(f); }
  c.strokeStyle = white ? "#2A2C38" : "#15161E"; c.lineWidth = 6.5; for (const f of p.fill) c.stroke(f);
  c.fillStyle = white ? "#FBF6E9" : "#3C3F50"; for (const f of p.fill) c.fill(f);
  c.lineWidth = 2.6; c.strokeStyle = white ? "rgba(42,44,56,.55)" : "rgba(222,226,240,.6)"; for (const f of p.fill.slice(0, -1)) c.stroke(f);
  c.lineWidth = 4; c.strokeStyle = white ? "#2A2C38" : "#E4E7F2"; c.stroke(p.line);
  if (type === "n") { c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(40, 36, 3.6, 0, 7); c.fill(); }
  c.restore();
}
