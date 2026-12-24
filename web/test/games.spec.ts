import { readdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

// Plays every arcade game with real touches, using the next gesture the game itself suggests.
// Only some: GAMES=pour,sudoku npx playwright test games
const want = process.env.GAMES?.split(","), games = readdirSync(new URL("../src/games", import.meta.url)).filter((g) => !want || want.includes(g));
const G = () => (window as any).geode;
let problems: string[];
test.beforeEach(({ page, baseURL }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("request", (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(new URL(baseURL!).origin)) problems.push(`outside request ${r.url()}`); });
});
test.afterEach(() => expect(problems).toEqual([]));

const shot = (page: Page, name: string) => page.screenshot({ path: `shots/${test.info().project.name}_g_${name}.png`, scale: "css" });
/** For action games: a picture is not worth failing over when a busy test browser cannot fit one in between frames. */
const glance = (page: Page, name: string) => page.screenshot({ path: `shots/${test.info().project.name}_g_${name}.png`, scale: "css", timeout: 15_000 }).catch(() => console.log(`no picture: ${name}`));
async function open(page: Page, id: string) {
  await page.goto(`./?t=${Math.random()}#play-${id}`);
  const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true });
  // Asked by a timer, not by drawn frames: after a reload a software renderer can draw nothing for ten seconds while the game is long ready.
  await page.waitForFunction(() => (window as any).geode?.play.running.handle, undefined, { timeout: 20_000, polling: 100 });
  if (await go.isVisible()) await go.click();
}
/** Turns the phone. A game hears of its new size with the next frame, and a software renderer can hold that back for over a second. */
async function turn(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  await page.waitForTimeout(500);
}
/** Performs one suggested gesture. False if the game had nothing to suggest for a while. */
async function step(page: Page) {
  const until = Date.now() + 10_000;
  for (;;) {
    const [g, over] = (await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended]; })) as [[number, number][] | null, boolean];
    if (over) return false;
    if (g?.length) {
      const size = page.viewportSize()!;
      for (const [x, y] of g) if (!(x >= 0 && y >= 0 && x <= size.width && y <= size.height)) throw new Error(`gesture off the screen: ${x},${y}`);
      await page.mouse.move(g[0][0], g[0][1]); await page.mouse.down();
      for (const p of g.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 });
      await page.mouse.up();
      return true;
    }
    if (Date.now() > until) throw new Error("no suggestion for 10 seconds and the game has not ended");
    await page.waitForTimeout(40);
  }
}

/** Plays an action game from inside the page, asking on every frame: a test outside would always be too late. */
async function fly(page: Page, id: string, ms: number) {
  await page.evaluate(() => {
    const { play } = (window as any).geode, w = window as any; let held = false, last: [number, number] = [0, 0]; w.flown = 0;
    const send = (type: string, [x, y]: [number, number]) => { last = [x, y]; const to = held && type !== "pointerdown" ? w.target : (w.target = document.elementFromPoint(x, y)); to?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 })); };
    for (const n of ["setPointerCapture", "releasePointerCapture"] as const) Element.prototype[n] = () => {};
    const frame = () => {
      if (w.landed || play.running.ended) { if (held) { send("pointerup", last); held = false; } return; }
      const h = play.running.handle, b = play.running.host?.getBoundingClientRect();
      if (h?.pilot && b) { const p = h.pilot(); if (p) { const q: [number, number] = [p[0] + b.x, p[1] + b.y]; if (!held) w.flown++; send(held ? "pointermove" : "pointerdown", q); held = true; } else if (held) { send("pointerup", last); held = false; } }
      else { const g = play.demo() as [number, number][] | null; if (g?.length) { w.flown++; send("pointerdown", g[0]); held = true; for (const p of g.slice(1)) send("pointermove", p); send("pointerup", g.at(-1)!); held = false; } }
      requestAnimationFrame(frame);
    };
    frame();
  });
  for (let i = 0; i < ms / 1000; i++) { await page.waitForTimeout(1000); if ([2, 12, 30].includes(i)) await glance(page, `${id}_${{ 2: "2", 12: "2b", 30: "2c" }[i]}`); if (await page.evaluate(() => !!(window as any).geode.play.running.ended)) break; }
  return page.evaluate(() => { (window as any).landed = true; return (window as any).flown as number; });
}

for (const id of games) test.describe(id, () => {
  test("plays through with touches alone", async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, id); await page.waitForTimeout(900); await shot(page, `${id}_1`);
    const mode = await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).mode, id);
    if (await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).category === "arcade", id)) {
      expect(await step(page)).toBe(true); expect(await fly(page, id, mode === "levels" ? 150_000 : 45_000)).toBeGreaterThan(0);
      await page.waitForTimeout(900); await glance(page, `${id}_3`);
      const r = await page.evaluate((i) => { const g = (window as any).geode, a = g.arcade; return { won: g.play.running.ended?.won, best: a.runOf(a.runKey(i, a.variantOf(a.metaOf(i)))).best }; }, id); console.log(id, JSON.stringify(r));
      if (mode === "levels") expect(r.won).toBe(true); else if (mode === "endless") expect(r.best).toBeGreaterThan(0);
      return;
    }
    let n = 0;
    const stop = Date.now() + (mode === "levels" ? 200_000 : 40_000);
    while (Date.now() < stop && (await step(page))) { if (++n === 8) { await page.waitForTimeout(140); await shot(page, `${id}_2`); } }
    expect(n).toBeGreaterThan(0);
    if (mode !== "levels") return;
    expect(await page.evaluate(() => (window as any).geode.play.running.ended?.won)).toBe(true);
    await page.waitForTimeout(700); await shot(page, `${id}_3`);
    expect(await page.evaluate((i) => { const a = (window as any).geode.arcade; return a.runOf(a.runKey(i, a.variantOf(a.metaOf(i)))).level; }, id)).toBe(2);
    await page.getByRole("button", { name: "Level 2" }).click(); await page.waitForTimeout(500); await step(page);
  });

  test("carries on after a reload, turns sideways, and shows a later level", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, id);
    const pic = (await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).category === "arcade", id)) ? glance : shot;
    const key = await page.evaluate((i) => { const a = (window as any).geode.arcade, k = a.runKey(i, a.variantOf(a.metaOf(i))); a.setRun(k, { level: 30, state: undefined }, true); if (i === "queen") localStorage.setItem("geode.queen", JSON.stringify({ best: 29, done: 29, met: ["box", "ink", "ribbon", "tide", "carpet", "vase", "clam", "vine", "drop"] })); return k; }, id);
    await open(page, id); await page.waitForTimeout(600);
    for (let i = 0; i < 4; i++) await step(page);
    await page.waitForTimeout(900);
    // An action game goes on by itself: pausing saves it.
    if (await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).category === "arcade", id)) { await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
    const state = () => page.evaluate((k) => JSON.stringify((window as any).geode.arcade.runOf(k).state ?? null), key);
    // A computer opponent may still be answering: wait until the saved game stops changing.
    let before = await state();
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(1200); const now = await state(); if (now === before) break; before = now; }
    expect(before).not.toBe("null");
    await open(page, id); await page.waitForTimeout(900);
    expect(await state()).toBe(before);
    await pic(page, `${id}_30`);
    await step(page); await page.waitForTimeout(600);
    const v = page.viewportSize()!;
    await turn(page, 844, 390); await step(page); await page.waitForTimeout(400); await pic(page, `${id}_wide`);
    await turn(page, 320, 568); await step(page); await page.waitForTimeout(400); await pic(page, `${id}_small`);
    await page.setViewportSize(v);
    await page.evaluate(() => (window as any).geode.change({ backdrop: "PAPER", strongColours: true, effects: "OFF" })); await page.waitForTimeout(500); await pic(page, `${id}_paper`);
  });
});
