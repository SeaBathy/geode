// What every action game shares: pausing, one free carry-on, one for gems, and medals that pay once.
import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
async function open(page: Page, id: string) { await page.goto(`./?t=${Math.random()}#play-${id}`); await page.waitForFunction(() => (window as any).geode?.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); await page.waitForTimeout(400); }
const G = <T>(page: Page, f: (g: any) => T) => page.evaluate(`(${f})(window.geode)`) as Promise<T>;

test("one free carry-on, one for gems, then it is over", async ({ page }) => {
  await open(page, "tower"); await G(page, (g) => g.addGems(1, 500));
  const lose = () => page.evaluate(() => (window as any).geode.play.running.end({ won: false, more: { label: "Carry on", act() {} } }));
  await lose(); await page.getByRole("button", { name: "Carry on (1 left)" }).click(); await lose(); await expect(page.locator(".pay")).toContainText("40"); await page.locator(".pay").click(); expect(await G(page, (g) => g.wallet())).toBe(460);
  await lose(); await expect(page.getByRole("button", { name: "Play again" })).toBeVisible(); await expect(page.locator(".pay")).toHaveCount(0); await expect(page.getByRole("button", { name: /Carry on/ })).toHaveCount(0);
});

test("medals pay once", async ({ page }) => {
  await open(page, "tower"); const bump = (score: number) => page.evaluate((n) => { const g = (window as any).geode, r = g.arcade.runOf("tower"); g.arcade.setRun("tower", { state: { key: `tower  round ${r.plays}`, data: { slabs: [{ x: 0, z: 0, w: 5, d: 5 }], score: n, streak: 0, best: 0, t: 0 } } }, true); }, score);
  await bump(49); await open(page, "tower"); expect(await G(page, (g) => [g.arcade.runOf("tower").medals, g.wallet()])).toEqual([1, 10]);
  await bump(51); await open(page, "tower"); expect(await G(page, (g) => [g.arcade.runOf("tower").medals, g.wallet()])).toEqual([2, 35]);
  await bump(52); await open(page, "tower"); expect(await G(page, (g) => g.wallet())).toBe(35);
  await page.evaluate(() => (window as any).geode.play.running.end({ won: false })); await expect(page.getByText("Gold at 85")).toBeVisible(); await page.screenshot({ path: `shots/${test.info().project.name}_arcade_end.png`, scale: "css" });
});
