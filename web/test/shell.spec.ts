import { expect, test } from "@playwright/test";

test("a lost game taken back with undo is still there after a reload", async ({ page }) => {
  await page.goto("./#play-blocks");
  await page.waitForFunction(() => (window as any).geode?.play.running.handle);
  await page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }).click();
  for (let i = 0; i < 3; i++) {
    let g: [number, number][] | null = null;
    while (!(g = await page.evaluate(() => (window as any).geode.play.demo()))) await page.waitForTimeout(50);
    await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up();
  }
  const run = () => page.evaluate(() => (window as any).geode.arcade.runOf("blocks"));
  let before = await run();
  for (let still = 0; still < 4; ) { await page.waitForTimeout(250); const now = await run(); still = JSON.stringify(now) === JSON.stringify(before) ? still + 1 : 0; before = now; } // the score counts up
  expect(before.state).toBeTruthy();
  await page.evaluate(() => { (window as any).undone = false; (window as any).geode.play.running.end({ won: false, undo: () => { (window as any).undone = true; } }); });
  expect((await run()).plays).toBe(before.plays + 1);
  await page.getByRole("button", { name: "Undo last move" }).click();
  expect(await page.evaluate(() => (window as any).undone)).toBe(true);
  expect(await run()).toEqual(before);
  await page.reload(); await page.waitForFunction(() => (window as any).geode?.play.running.handle); await page.waitForTimeout(500);
  expect((await run()).state).toEqual(before.state);
});
