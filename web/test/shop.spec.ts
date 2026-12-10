import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const shot = (page: Page, n: string) => page.screenshot({ path: `shots/${test.info().project.name}_shop_${n}.png`, scale: "css" });
const G = <T>(page: Page, f: (m: any) => T) => page.evaluate(`(${f})(window.geode)`) as Promise<T>;

test("looks are bought once, worn, kept after a reload, and never shrink the collection", async ({ page }) => {
  await page.goto("./#shop"); await page.waitForTimeout(200);
  await expect(page.getByRole("button", { name: /^Ocean/ })).toBeDisabled();
  await G(page, (m) => m.addGems(2, 900)); await shot(page, "full");
  await page.getByRole("button", { name: /^Ocean/ }).click(); expect(await G(page, (m) => [m.wallet(), m.profile.value.gems.RUBY])).toEqual([700, 900]);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent"))).toBe("#7FE3E0");
  await page.getByRole("button", { name: /^Ocean/ }).click(); expect(await G(page, (m) => m.wallet())).toBe(700);
  await page.getByRole("button", { name: /^Hearts/ }).click(); await page.waitForTimeout(250); await shot(page, "hearts"); await page.getByRole("button", { name: /^Crimson/ }).click();
  await page.reload(); await page.waitForTimeout(300); expect(await G(page, (m) => [m.wallet(), m.arcade.arcade.value.wear])).toEqual([50, { back: "ocean", burst: "hearts", cards: "crimson" }]);
  // Both travel in a save file, and something worn but never bought counts for nothing.
  const text = await G(page, (m) => m.exportText()); await G(page, (m) => m.erase()); expect(await page.evaluate((t) => (window as any).geode.importText(t), text)).toBe(true); expect(await G(page, (m) => m.wallet())).toBe(50);
  await G(page, (m) => m.arcade.update({ wear: { back: "ember" } }, true)); expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent"))).not.toBe("#FFB25E");
  await G(page, (m) => { m.arcade.update({ wear: { burst: "hearts", cards: "crimson" } }, true); m.play.playGame("klondike"); }); await page.waitForFunction(() => (window as any).geode.play.running.handle); await page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }).click(); await page.waitForTimeout(1600); await shot(page, "cards");
});

test("the cave fills piece by piece, then opens the next", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("./"); await shot(page, "hub_empty"); await page.getByRole("button", { name: /Blue Cave/ }).click(); await page.waitForTimeout(300); await shot(page, "cave_0"); await expect(page.locator(".buy").first()).toBeDisabled();
  await G(page, (m) => m.addGems(0, 20_000));
  for (let i = 0; i < 18; i++) { await page.locator(".buy").first().click(); if (i === 7) { await page.waitForTimeout(900); await shot(page, "cave_8"); } }
  await expect(page.getByText("18 of 18")).toBeVisible(); expect(await G(page, (m) => [m.wallet(), m.arcade.arcade.value.owned.includes("back:aurora")])).toEqual([20_000 - 5_470, true]);
  await page.waitForTimeout(2800); await shot(page, "cave_18");
  for (const name of ["On to The Ember Cave", "On to The Moon Cave"]) { await page.getByRole("button", { name }).click(); for (let i = 0; i < 18; i++) { await G(page, (m) => m.addGems(1, 3000)); await page.locator(".buy").first().click(); } await page.waitForTimeout(2800); await shot(page, name.includes("Ember") ? "cave_ember" : "cave_moon"); }
  await page.goto("./"); await page.waitForTimeout(300); await shot(page, "hub_done");
});
