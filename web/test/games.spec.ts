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
async function open(page: Page, id: string) {
  await page.goto(`./?t=${Math.random()}#play-${id}`);
  const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true });
  await page.waitForFunction(() => (window as any).geode?.play.running.handle, undefined, { timeout: 20_000 });
  if (await go.isVisible()) await go.click();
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

for (const id of games) test.describe(id, () => {
  test("plays through with touches alone", async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, id); await page.waitForTimeout(900); await shot(page, `${id}_1`);
    const mode = await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).mode, id);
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
    const key = await page.evaluate((i) => { const a = (window as any).geode.arcade, k = a.runKey(i, a.variantOf(a.metaOf(i))); a.setRun(k, { level: 30, state: undefined }, true); return k; }, id);
    await open(page, id); await page.waitForTimeout(600);
    for (let i = 0; i < 4; i++) await step(page);
    await page.waitForTimeout(900);
    const state = () => page.evaluate((k) => JSON.stringify((window as any).geode.arcade.runOf(k).state ?? null), key), before = await state();
    expect(before).not.toBe("null");
    await open(page, id); await page.waitForTimeout(900);
    expect(await state()).toBe(before);
    await shot(page, `${id}_30`);
    await step(page); await page.waitForTimeout(600);
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); await step(page); await page.waitForTimeout(400); await shot(page, `${id}_wide`);
    await page.setViewportSize({ width: 320, height: 568 }); await page.waitForTimeout(500); await step(page); await page.waitForTimeout(400); await shot(page, `${id}_small`);
    await page.setViewportSize(v);
    await page.evaluate(() => (window as any).geode.change({ backdrop: "PAPER", strongColours: true, effects: "OFF" })); await page.waitForTimeout(500); await shot(page, `${id}_paper`);
  });
});
