import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const shot = (page: Page, n: string) => page.screenshot({ path: `shots/${test.info().project.name}_s_${n}.png`, scale: "css" });
const run = (page: Page, key: string) => page.evaluate((k) => JSON.parse(JSON.stringify((window as any).geode.arcade.runOf(k))), key);
async function open(page: Page) { await page.waitForFunction(() => (window as any).geode?.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); }
async function finish(page: Page, most = 400) {
  for (let n = 0, idle = 0; n < most; ) {
    const [g, over] = await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended] as [[number, number][] | null, boolean]; });
    if (over) return;
    if (g?.length) { idle = 0; n++; await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); }
    else { if (++idle > 300) throw new Error("no suggestion"); await page.waitForTimeout(40); }
  }
  throw new Error("not finished");
}

test("stars: earned, kept, bettered on a replay, never lost", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./#play-pour"); await open(page);
  await page.locator(".tools").getByRole("button", { name: "Hint" }).click(); await finish(page);
  await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible(); expect(await run(page, "pour")).toMatchObject({ level: 2, stars: "2" });
  await page.getByRole("button", { name: "Try for three stars" }).click(); await page.waitForTimeout(500);
  await expect(page.locator(".bar2")).toContainText("Level 1"); await finish(page);
  await expect(page.getByRole("img", { name: "3 of 3 stars" })).toBeVisible(); await page.waitForTimeout(900); await shot(page, "three");
  expect(await run(page, "pour")).toMatchObject({ level: 2, stars: "3" });
  // On to level 2, part-way in, then a worse replay of level 1: neither the stars nor level 2 suffer.
  await page.getByRole("button", { name: "Level 2" }).click(); await page.waitForTimeout(500);
  const g = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][]; await page.mouse.click(...g[0]); await page.waitForTimeout(200); const h = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][]; await page.mouse.click(...h[0]); await page.waitForTimeout(900);
  const kept = (await run(page, "pour")).state; expect(kept).toBeTruthy();
  await page.getByRole("button", { name: "Pause" }).click(); await page.getByRole("button", { name: "Levels" }).click(); await page.getByRole("button", { name: /^Level 1,/ }).click(); await page.waitForTimeout(500);
  await page.locator(".tools").getByRole("button", { name: "Hint" }).click(); await finish(page); await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible();
  expect(await run(page, "pour")).toMatchObject({ level: 2, stars: "3", state: kept });
  // A hint still counts after a reload.
  await page.getByRole("button", { name: "Level 2" }).click(); await page.waitForTimeout(400); await page.locator(".tools").getByRole("button", { name: "Hint" }).click();
  const i = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][]; await page.mouse.click(...i[0]); await page.waitForTimeout(150); const j = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][]; await page.mouse.click(...j[0]); await page.waitForTimeout(900);
  await page.reload(); await open(page); await finish(page); await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible();
});

test("the level map on a long run", async ({ page }) => {
  await page.goto("./"); await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun("cars", { level: 133, stars: Array.from({ length: 120 }, (_, i) => 1 + (i * 7) % 3).join("") }, true); g.play.playGame("cars"); }); await open(page);
  await page.getByRole("button", { name: "Pause" }).click(); await page.getByRole("button", { name: "Levels" }).click(); await page.waitForTimeout(500); await shot(page, "map");
  await expect(page.getByRole("button", { name: "Level 133, next" })).toBeVisible(); await expect(page.getByRole("button", { name: "Level 134, not reached" })).toBeDisabled();
  await page.getByRole("button", { name: "Earlier" }).click(); await page.getByRole("button", { name: /^Level 64,/ }).click(); await page.waitForTimeout(400); await expect(page.locator(".bar2")).toContainText("Level 64");
});

test("the gallery fills as pictures are found", async ({ page }) => {
  await page.goto("./"); await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun("picture", { level: 24 }, true); g.play.playGame("picture"); }); await open(page);
  await page.getByRole("button", { name: "Pause" }).click(); await page.getByRole("button", { name: "Gallery" }).click(); await expect(page.getByText("23 of 67 found")).toBeVisible(); await page.waitForTimeout(300); await shot(page, "gallery");
  expect(await page.locator(".gallery figcaption", { hasText: "?" }).count()).toBe(44);
});

test("Block Fit adventure: levels to win, and the endless best is untouched", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("./"); await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun("blocks", { best: 4210, plays: 3 }, true); g.play.playGame("blocks"); }); await open(page);
  await page.getByRole("button", { name: "Pause" }).click(); await page.getByText("Adventure", { exact: true }).click(); await page.waitForTimeout(600); await expect(page.locator(".bar2")).toContainText("crystals left"); await shot(page, "adventure");
  await finish(page); await expect(page.getByRole("dialog")).toContainText("Level cleared"); await page.waitForTimeout(500); await shot(page, "adventure_won");
  expect(await run(page, "blocks:quest")).toMatchObject({ level: 2, stars: "3" }); expect(await run(page, "blocks")).toMatchObject({ best: 4210, plays: 3 });
});

test("Gem Match crates can be broken", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("./"); await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun("gems", { level: 63 }, true); g.play.playGame("gems"); }); await open(page); await page.waitForTimeout(500); await shot(page, "crates");
  await finish(page); await expect(page.getByRole("dialog")).toContainText("Level cleared");
});
