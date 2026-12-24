import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const run = (page: Page, key: string) => page.evaluate((k) => JSON.parse(JSON.stringify((window as any).geode.arcade.runOf(k))), key);
async function gesture(page: Page) {
  const until = Date.now() + 15_000;
  for (;;) {
    const [g, over] = await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended] as [[number, number][] | null, boolean]; });
    if (over) return false;
    if (g?.length) { await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); return true; }
    if (Date.now() > until) throw new Error("no suggestion"); await page.waitForTimeout(40);
  }
}
async function open(page: Page, id: string) {
  await page.waitForFunction(() => (window as any).geode?.play.running.handle);
  const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click();
}

// Powers that need aiming are tapped at each of these spots, as shares of the playing area, until one works.
const spots = [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72].flatMap((y) => [0.5, 0.3, 0.7, 0.15, 0.85].map((x) => [x, y]));
for (const [id, key, label, aimed] of [["gems", "gems", "Blast", true], ["blocks", "blocks", "Smash", true], ["bubbles", "bubbles", "Burst", false], ["hexes", "hexes", "Hammer", true], ["drop", "drop", "Pop small", false], ["merge", "merge:4", "Shatter", true], ["peaks", "peaks", "Wild", false], ["wheel", "wheel", "Reveal", false]] as [string, string, string, boolean][])
  test(`${id}: ${label} works, is spent once, and play goes on`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(`./#play-${id}`); await open(page, id);
    key.includes(":") && expect(await page.evaluate((i) => { const a = (window as any).geode.arcade; return a.runKey(i, a.variantOf(a.metaOf(i))); }, id)).toBe(key);
    for (let i = 0; i < 3; i++) await gesture(page);
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!(window as any).geode.play.running.ended)) test.skip(true, "level ended first");
    await page.evaluate((k) => (window as any).geode.arcade.setRun(k, { charge: 50 }, true), key); await page.waitForTimeout(400);
    await page.reload(); await open(page, id); await page.waitForTimeout(900);
    const before = await run(page, key), button = page.locator(".power");
    await expect(button).toBeEnabled(); await button.click();
    if (aimed) {
      await expect(button).toHaveClass(/armed/); await button.click(); await expect(button).not.toHaveClass(/armed/); // changing your mind is free
      expect((await run(page, key)).charge).toBe(before.charge); await button.click();
      const box = (await page.locator(".arena").boundingBox())!;
      for (const [x, y] of spots) {
        await page.mouse.click(box.x + box.width * x, box.y + box.height * y); await page.waitForTimeout(60);
        if ((await run(page, key)).charge < 8) break;
        if (!/armed/.test((await button.getAttribute("class"))!)) await button.click();
      }
    }
    await page.waitForTimeout(200); await page.screenshot({ path: `shots/${test.info().project.name}_p_${id}.png`, scale: "css" });
    await page.waitForTimeout(1600);
    const after = await run(page, key);
    expect(after.charge).toBeLessThan(8);
    if (!(await page.evaluate(() => !!(window as any).geode.play.running.ended))) { expect(after.state).not.toEqual(before.state); for (let i = 0; i < 3; i++) if (!(await gesture(page))) break; }
  });

test("quests, geodes and gem rush", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./");
  await expect(page.locator(".quest")).toHaveCount(3);
  const first = await page.locator(".quest").first().innerText();
  await page.locator(".quest button").first().click(); expect(await page.locator(".quest").first().innerText()).not.toBe(first);
  // Level 10 pays double.
  await page.evaluate(() => { const g = (window as any).geode; g.arcade.setRun("pour", { level: 10 }, true); g.arcade.update({ rock: { fill: 4, ready: 0, cracked: 0 } }, true); g.play.playGame("pour"); });
  await open(page, "pour"); await expect(page.getByText("Gem rush")).toBeVisible();
  while (await gesture(page)) { /* play */ }
  // The geode waits on the home page.
  await expect(page.getByText(/ready at home/)).toBeVisible();
  expect(await page.evaluate(() => (window as any).geode.arcade.arcade.value.rock.ready)).toBeGreaterThan(0);
  const total = () => page.evaluate(() => Object.values((window as any).geode.profile.value.gems as Record<string, number>).reduce((a, b) => a + b, 0)), had = await total();
  await page.getByRole("dialog").getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: /ready to crack/ }).click(); await page.screenshot({ path: `shots/${test.info().project.name}_rock_1.png`, scale: "css" });
  for (let i = 0; i < 3; i++) { await page.getByRole("button", { name: "Crack the geode" }).click(); await page.waitForTimeout(250); if (i === 1) await page.screenshot({ path: `shots/${test.info().project.name}_rock_2.png`, scale: "css" }); }
  await page.screenshot({ path: `shots/${test.info().project.name}_rock_3.png`, scale: "css" });
  expect(await total()).toBeGreaterThan(had + 9);
  await page.goto("./"); await page.waitForTimeout(300); await page.screenshot({ path: `shots/${test.info().project.name}_hub_quests.png`, scale: "css" });
  await page.evaluate(() => (window as any).geode.arcade.update({ quiet: true }, true)); await expect(page.locator(".quest")).toHaveCount(0);
});
