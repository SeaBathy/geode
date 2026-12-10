// High levels: larger, harder, and still won by playing them. Also the star stone that empties Gem Drop's jar.
import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const shot = (page: Page, n: string) => page.screenshot({ path: `shots/${test.info().project.name}_high_${n}.png`, scale: "css" });
async function open(page: Page) { await page.waitForFunction(() => (window as any).geode?.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); await page.waitForTimeout(700); }
async function at(page: Page, id: string, variant: string, level: number) {
  await page.goto("./"); await page.waitForFunction(() => (window as any).geode?.arcade);
  await page.evaluate(([id, variant, level]) => { const g = (window as any).geode; if (variant) g.arcade.update({ variant: { ...g.arcade.arcade.value.variant, [id]: variant } }, true); g.arcade.setRun(g.arcade.runKey(id, variant), { level }, true); g.play.playGame(id); }, [id, variant, level] as const);
  await open(page);
}

for (const [id, variant, level] of [["slide", "", 50], ["slide", "", 120], ["slide", "", 300], ["slide", "", 333], ["pour", "", 58], ["pour", "", 164], ["arrows", "", 200], ["blocks", "quest", 125], ["hexes", "", 190], ["cars", "", 290], ["picture", "", 143]] as [string, string, number][])
  test(`${id} level ${level}`, async ({ page }) => {
    test.setTimeout(400_000);
    await at(page, id, variant, level); await expect(page.locator(".bar2")).toContainText(`Level ${level}`); await shot(page, `${id}${level}`);
    for (let n = 0, idle = 0; ; ) {
      const [g, end] = await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), p.running.ended && { won: p.running.ended.won }] as [[number, number][] | null, { won: boolean } | null]; });
      if (end) { expect(end.won).toBe(true); break; }
      if (g?.length) { idle = 0; if (++n > 900) throw new Error("not finished"); await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); if (n === 12) await shot(page, `${id}${level}_on`); }
      else { if (++idle > 300) throw new Error("no suggestion"); await page.waitForTimeout(40); }
    }
    await expect(page.getByText("Level bonus:")).toBeVisible(); await page.waitForTimeout(900); await shot(page, `${id}${level}_won`);
  });

test("Gem Drop: the star stone empties the jar", async ({ page }) => {
  await page.goto("./#play-drop"); await open(page);
  // Two of the second-largest gems side by side and a crowd of others on top.
  await page.evaluate(() => {
    const g = (window as any).geode, k = g.arcade.runKey("drop", ""), run = g.arcade.runOf(k), key = run.state?.key;
    const gems = [[8, 1.45, 7.2, 0, 0, 0, 0], [8, 4.15, 7.2, 0, 0, 0, 0], [3, 0.8, 5, 0, 0, 0, 0], [5, 2.6, 4.4, 0, 0, 0, 0], [1, 4.6, 5, 0, 0, 0, 0], [4, 4.6, 3.6, 0, 0, 0, 0], [2, 1, 3.4, 0, 0, 0, 0]];
    (window as any).rigged = { key, data: { gems, hand: 0, next: 1, dealt: 2, score: 10, drops: 60, top: 8, history: [] } };
  });
  const g0 = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][]; await page.mouse.click(...g0[0]); await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = (window as any).geode, k = g.arcade.runKey("drop", ""), { key } = g.arcade.runOf(k).state; (window as any).rigged.key = key; location.hash = "#"; });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun(g.arcade.runKey("drop", ""), { state: (window as any).rigged }, true); g.play.playGame("drop"); });
  await page.waitForFunction(() => (window as any).geode?.play.running.handle); await page.waitForTimeout(250); await shot(page, "drop_before");
  const go = (await page.evaluate(() => { const h = (window as any).geode.play.running.host.getBoundingClientRect(); return [h.x + h.width / 2, h.y + 120]; })) as [number, number];
  await page.mouse.click(...go);
  const data = () => page.evaluate(() => { const g = (window as any).geode; return g.arcade.runOf(g.arcade.runKey("drop", "")).state?.data; });
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(130); await shot(page, `drop_${i}`); }
  await expect.poll(async () => (await data()).bangs, { timeout: 20000 }).toBe(1);
  const d = await data(); expect(d.gems.length).toBeLessThan(3); expect(d.score).toBeGreaterThan(500);
});
