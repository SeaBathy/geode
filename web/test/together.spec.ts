import { expect, type Page, test } from "@playwright/test";

// Two phones playing together, as two pages of one browser joined by a BroadcastChannel: one hosts, the other joins,
// and both play. Checks the joining page sees the host's game and that its own controls reach the host.

/** For each game: something about seat 1 that only changes if its controls reach the host. */
const games: Record<string, (v: any) => number> = {
  gulp: (v) => Math.round(v.b[1][0] * 10) + Math.round(v.b[1][1] * 10) * 1000,
  clash: (v) => Math.round(v.d[1][0] * 10) + Math.round(v.d[1][1] * 10) * 1000,
  volley: (v) => Math.round(v.c[1].p * 100),
  snap: (v) => v.sc[1] * 1000 + v.r,
  crew: (v) => v.c.filter((c: any) => c[0] === 1).map((c: any) => c[3]).join("").length + v.d + v.lv * 100,
};

async function open(page: Page, id: string) {
  await page.goto(`./?t=${Math.random()}#play-${id}`);
  const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true });
  await page.waitForFunction(() => (window as any).geode?.play.running.handle, undefined, { timeout: 20_000 });
  if (await go.isVisible()) await go.click();
}
/** Plays from inside the page: the pilot's finger every frame, or the next suggested touch. */
async function autoplay(page: Page) {
  await page.evaluate(() => {
    const { play } = (window as any).geode, w = window as any; let held = false, last: [number, number] = [0, 0], wait = 0;
    const send = (type: string, [x, y]: [number, number]) => { last = [x, y]; const to = held && type !== "pointerdown" ? w.target : (w.target = document.elementFromPoint(x, y)); to?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 })); };
    for (const n of ["setPointerCapture", "releasePointerCapture"] as const) Element.prototype[n] = () => {};
    const frame = () => {
      if (w.stopPlaying || play.running.ended) { if (held) send("pointerup", last); return; }
      const h = play.running.handle, b = play.running.host?.getBoundingClientRect(), p = h?.pilot && b && w.geodeMatch ? h.pilot() : null;
      if (p && b) { send(held ? "pointermove" : "pointerdown", [p[0] + b.x, p[1] + b.y]); held = true; }
      else if (held) { send("pointerup", last); held = false; }
      else if (--wait <= 0) { const g = play.demo() as [number, number][] | null; if (g?.length) { send("pointerdown", g[0]); held = true; for (const q of g.slice(1)) send("pointermove", q); send("pointerup", g.at(-1)!); held = false; wait = 6; } }
      requestAnimationFrame(frame);
    };
    frame();
  });
}

for (const id of Object.keys(games)) test(`${id}: one phone hosts, another joins, both play`, async ({ context }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  const a = await context.newPage(), b = await context.newPage();
  for (const p of [a, b]) { p.on("pageerror", (e) => problems.push(String(e))); p.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); }
  await open(a, id); await open(b, id);
  await a.locator('[data-act="host"]').click();
  // The joining page finds the game and joins it.
  await b.locator('[data-act="join"]').first().click({ timeout: 10_000 });
  await expect(a.getByText("Ruby", { exact: false }).first()).toBeVisible({ timeout: 10_000 });
  await a.locator('[data-act="start"]').click();
  await b.waitForFunction(() => (window as any).geodeMatch && (window as any).geodeMatch.view(), undefined, { timeout: 10_000 });
  expect(await a.evaluate(() => (window as any).geodeMatch.host)).toBe(true);
  expect(await b.evaluate(() => [(window as any).geodeMatch.host, (window as any).geodeMatch.me])).toEqual([false, 1]);
  const probe = games[id], seat1 = async () => probe(await a.evaluate(() => (window as any).geodeMatch.view()));
  const before = await seat1();
  await autoplay(a); await autoplay(b);
  await a.waitForTimeout(15_000);
  // What the joining phone draws comes from the host: the same shape of picture.
  const [va, vb] = await Promise.all([a.evaluate(() => (window as any).geodeMatch.view()), b.evaluate(() => (window as any).geodeMatch.view())]);
  expect(Object.keys(vb).sort()).toEqual(Object.keys(va).sort());
  // And the joining phone's own touches changed its seat on the host.
  expect(await seat1()).not.toBe(before);
  for (const p of [a, b]) await p.evaluate(() => ((window as any).stopPlaying = true));
  // Pictures for a look afterwards; a busy test browser may not fit one in, which is no failure.
  for (const [p, n] of [[a, "host"], [b, "join"]] as const) await p.screenshot({ path: `shots/together_${id}_${n}.png`, scale: "css", timeout: 15_000 }).catch(() => {});
  expect(problems).toEqual([]);
});
