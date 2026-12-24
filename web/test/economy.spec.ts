// Gems: enough for help now and then, never enough to buy a win, and nothing to farm.
import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const wallet = (page: Page) => page.evaluate(() => (window as any).geode.wallet() as number);
const run = (page: Page, key: string) => page.evaluate((k) => JSON.parse(JSON.stringify((window as any).geode.arcade.runOf(k))), key);
async function open(page: Page, id: string) { await page.goto(`./?t=${Math.random()}#play-${id}`); await page.waitForFunction(() => (window as any).geode?.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); await page.waitForTimeout(400); }
async function step(page: Page) {
  for (let n = 0; n < 400; n++) {
    const [g, over] = await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended] as [[number, number][] | null, boolean]; });
    if (over) return false;
    if (g?.length) { await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); return true; }
    await page.waitForTimeout(40);
  }
  throw new Error("no suggestion");
}
const finish = async (page: Page) => { for (let i = 0; i < 400; i++) if (!(await step(page))) return; throw new Error("not finished"); };
const tool = (page: Page, name: RegExp) => page.locator(".tools").getByRole("button", { name });
const hint = /^Hint/;

test("hints: free ones, then gems, then none; a restart or reload brings none back, the next day does", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("./"); await page.evaluate(() => (window as any).geode.arcade.setRun("slide", { level: 60 }, true)); await open(page, "slide");
  const b = tool(page, hint), move = async () => { await step(page); await page.waitForTimeout(700); };
  await expect(b).toHaveText("Hint 3"); await b.click(); await expect(b).toHaveText("Hint 2");
  await b.click(); await expect(b).toHaveText("Hint 2"); // the same board again is free
  await move(); await b.click(); await expect(b).toHaveText("Hint 1"); await move(); await b.click(); await expect(b).toHaveText("Hint20"); await page.screenshot({ path: `shots/${test.info().project.name}_e_hint.png`, scale: "css" });
  // Not enough gems: the button is off.
  await page.evaluate(() => { const g = (window as any).geode; g.arcade.update({ spent: (g.arcade.arcade.value.spent ?? 0) + g.wallet() }, true); }); await move(); if ((await wallet(page)) < 20) await expect(b).toBeDisabled();
  await page.evaluate(() => (window as any).geode.addGems(2, 5000)); await expect(b).toBeEnabled();
  for (const price of [20, 40, 80]) { const had = await wallet(page); await b.click(); expect(await wallet(page)).toBe(had - price); await move(); }
  await expect(b).toHaveText("Hint 0"); await expect(b).toBeDisabled(); // thousands of gems left, and still no more
  await page.waitForTimeout(400); await open(page, "slide"); await expect(b).toBeDisabled();
  await page.getByRole("button", { name: "Pause" }).click(); await page.getByRole("button", { name: "Start again" }).click(); await page.waitForTimeout(500); await expect(b).toHaveText("Hint 0");
  await page.evaluate(() => { const a = (window as any).geode.arcade, t = a.runOf("slide").tally; a.setRun("slide", { tally: { ...t, day: t.day - 1 } }, true); }); await open(page, "slide"); await expect(b).toHaveText("Hint 3");
});

test("a level pays once: starting again and replays are no farm", async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, "pour"); await finish(page); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible();
  const first = await wallet(page); expect(first).toBeGreaterThanOrEqual(8); expect((await run(page, "pour")).tally.given).toBeGreaterThanOrEqual(6);
  // Level 1 again: three stars already, so nothing more to earn.
  await page.evaluate(() => (window as any).geode.arcade.setStars("pour", 1, 1)); const stars = (await run(page, "pour")).stars;
  await page.getByRole("button", { name: "Home" }).click(); await open(page, "pour"); await page.getByRole("button", { name: "Pause" }).click(); await page.getByRole("button", { name: "Levels" }).click(); await page.getByRole("button", { name: /^Level 1\b/ }).first().click(); await page.waitForTimeout(500);
  await finish(page); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible(); expect(stars).toBe("3"); expect(await wallet(page)).toBe(first);
  // What a puzzle has paid is remembered when it is started again.
  await open(page, "cars"); await step(page); await page.waitForTimeout(800); await step(page); await page.waitForTimeout(800);
  await page.evaluate(() => { const a = (window as any).geode.arcade, t = a.runOf("cars").tally ?? { key: a.runOf("cars").state.key, hints: 0, day: 0, helped: false }; a.setRun("cars", { level: 1, tally: { ...t, given: 60 } }, true); });
  await open(page, "cars"); const had = await wallet(page); await finish(page); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible(); expect(await wallet(page)).toBe(had);
});

test("a daily game pays the first time only", async ({ page }) => {
  test.setTimeout(150_000);
  const play = async () => { await page.goto(`./?t=${Math.random()}`); await page.waitForFunction(() => (window as any).geode?.play); await page.evaluate(() => (window as any).geode.play.playDaily("cars")); await page.waitForFunction(() => (window as any).geode.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); await page.waitForTimeout(400); await finish(page); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible(); await page.waitForTimeout(400); };
  await play(); const had = await wallet(page), rock = await page.evaluate(() => (window as any).geode.arcade.arcade.value.rock); expect(had).toBeGreaterThan(0);
  await play(); expect(await wallet(page)).toBe(had); expect(await page.evaluate(() => (window as any).geode.arcade.arcade.value.rock)).toEqual(rock);
});

test("a new star on a replay pays a little", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "pour"); await tool(page, hint).click(); await finish(page); await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible();
  const had = await wallet(page); await page.getByRole("button", { name: "Try for three stars" }).click(); await page.waitForTimeout(500); await finish(page); await expect(page.getByText("New star: 5 extra gems")).toBeVisible(); expect(await wallet(page)).toBe(had + 5);
});

test("picture cross: filling everything in and asking once does not solve it", async ({ page }) => {
  await open(page, "picture"); await step(page); await page.waitForTimeout(400);
  await page.evaluate(() => { const a = (window as any).geode.arcade, s = JSON.parse(JSON.stringify(a.runOf("picture").state)); s.data.g = "1".repeat(s.data.g.length); s.data.history = []; a.setRun("picture", { state: s }, true); });
  await open(page, "picture"); await tool(page, hint).click(); await page.waitForTimeout(2500); expect(await page.evaluate(() => !!(window as any).geode.play.running.ended)).toBe(false);
});

test("keys count like buttons", async ({ page }) => {
  await open(page, "sudoku"); await expect(tool(page, hint)).toHaveText("Hint 3"); await page.keyboard.press("h"); await expect(tool(page, hint)).toHaveText("Hint 2"); await page.waitForTimeout(2200); await page.keyboard.press("h"); await expect(tool(page, hint)).toHaveText("Hint 1");
});

test("every game with a hint counts one", async ({ page }) => {
  test.setTimeout(1_200_000);
  await page.goto("./"); const ids = await page.evaluate(() => (window as any).geode.arcade.everything.map((g: any) => g.id).filter((i: string) => i !== "mahjong"));
  const none: string[] = [];
  for (const id of ids) {
    await open(page, id); if (!(await tool(page, hint).count())) { none.push(id); continue; }
    if (id === "mines") { await step(page); await page.waitForTimeout(600); }
    if (id === "slice") await page.evaluate(() => (window as any).geode.addGems(1, 500));
    const key = await page.evaluate((i) => { const a = (window as any).geode.arcade; return a.runKey(i, a.variantOf(a.metaOf(i))); }, id);
    // At the card tables there is no hint until the cards are dealt.
    await expect(async () => { if (await tool(page, hint).isDisabled()) await step(page); if (!(await run(page, key)).tally?.hints) await tool(page, hint).click({ timeout: 1000 }); await page.waitForTimeout(500); expect((await run(page, key)).tally?.hints, id).toBe(1); }).toPass({ timeout: 20_000 });
  }
  const arcade = await page.evaluate(() => (window as any).geode.arcade.everything.filter((g: any) => g.category === "arcade").map((g: any) => g.id));
  expect(none.filter((i) => !arcade.includes(i)).sort()).toEqual(["baccarat", "codebreak", "countdrill", "dice", "drop", "fifteen", "fleet", "guessit", "holdem", "ladders", "marbles", "mine", "outsider", "pairs", "pool", "roulette", "sketch", "threecard"]);
});

test("mahjong: hints are counted, a restart neither pays nor refills them", async ({ page }) => {
  await page.goto("./"); await page.evaluate(() => (window as any).geode.playFree("heart", "GENTLE")); await page.waitForTimeout(1500);
  const b = tool(page, hint), pair = () => page.evaluate(() => { const m = (window as any).geode, h = m.game.value.hint(); m.press(h.a); m.press(h.b); });
  await expect(b).toHaveText("Hint 3"); await b.click(); await expect(b).toHaveText("Hint 2"); await page.waitForTimeout(400); await b.click(); await page.waitForTimeout(800); await expect(b).toHaveText("Hint 2");
  for (let i = 0; i < 6; i++) { await pair(); await page.waitForTimeout(250); } const had = await wallet(page);
  await page.evaluate(() => (window as any).geode.restart()); await page.waitForTimeout(1200); expect(await wallet(page)).toBe(had); await expect(b).toHaveText("Hint 2");
});
