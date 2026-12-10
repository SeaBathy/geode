import { expect, type Page, test } from "@playwright/test";

// Two second chances in one attempt, then the level is lost. Nothing can be spammed.
let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
const run = (page: Page, key: string) => page.evaluate((k) => JSON.parse(JSON.stringify((window as any).geode.arcade.runOf(k))), key);
async function open(page: Page, id: string) { await page.goto(`./?t=${Math.random()}#play-${id}`); await page.waitForFunction(() => (window as any).geode?.play.running.handle); const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true }); if (await go.isVisible()) await go.click(); await page.waitForTimeout(500); }
async function gesture(page: Page) {
  for (let n = 0; n < 300; n++) {
    const [g, over] = await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended] as [[number, number][] | null, boolean]; });
    if (over) return false;
    if (g?.length) { await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); return true; }
    await page.waitForTimeout(40);
  }
  throw new Error("no suggestion");
}
/** Changes the saved game behind the scenes, then opens it. */
async function rig(page: Page, key: string, edit: string) { await page.evaluate(([k, e]) => { const a = (window as any).geode.arcade, r = JSON.parse(JSON.stringify(a.runOf(k).state)); new Function("d", "state", e)(r.data, r); a.setRun(k, { state: r }, true); }, [key, edit]); }

for (const [id, level, field] of [["gems", 31, "moves"], ["bubbles", 60, "shots"]] as [string, number, string][]) test(`${id}: two rescues, then it is lost`, async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, id); await page.evaluate(([i, l]) => (window as any).geode.arcade.setRun(i, { level: l, state: undefined }, true), [id, level] as const); await open(page, id);
  for (let round = 0; round < 3; round++) {
    await gesture(page); await page.waitForTimeout(3500);
    if (await page.evaluate(() => !!(window as any).geode.play.running.ended)) break;
    await rig(page, id, `d.s.${field} = 1; if (d.s.need) d.s.need = d.s.need.map(() => 90)`); await open(page, id);
    await gesture(page); await page.waitForTimeout(3500); // the last move, then the card or the end
    if (round < 2) { await page.screenshot({ path: `shots/${test.info().project.name}_c_${id}_${round}.png`, scale: "css" }); expect(await page.evaluate(() => !!(window as any).geode.play.running.ended)).toBe(false); await gesture(page); await page.waitForTimeout(400); expect((await run(page, id)).state.spent).toBe(round + 1); }
  }
  await expect(page.getByRole("dialog", { name: "Result" })).toContainText("Out of"); await page.screenshot({ path: `shots/${test.info().project.name}_c_${id}_lost.png`, scale: "css" });
  expect((await run(page, id)).level).toBe(level);
  // Gems buy one more go, and the price doubles.
  const buy = page.locator(".pay"); await expect(buy).toBeDisabled(); await page.evaluate(() => (window as any).geode.addGems(2, 500)); await expect(buy).toContainText("40"); const had = await page.evaluate(() => (window as any).geode.wallet()); await buy.click();
  expect(await page.evaluate(() => (window as any).geode.wallet())).toBe(had - 40); await page.waitForTimeout(500); expect((await run(page, id)).state.data.s[field]).toBe(5);
  await rig(page, id, `d.s.${field} = 1; if (d.s.need) d.s.need = d.s.need.map(() => 90)`); await open(page, id); await gesture(page); await expect(buy).toContainText("80", { timeout: 15000 });
  // The second is the last that can be bought.
  await buy.click(); await page.waitForTimeout(500); await rig(page, id, `d.s.${field} = 1; if (d.s.need) d.s.need = d.s.need.map(() => 90)`); await open(page, id); await gesture(page); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible({ timeout: 15000 }); await expect(buy).toHaveCount(0);
  // A new attempt starts with both chances.
  await page.getByRole("button", { name: "Play again" }).click(); await page.waitForTimeout(700); await gesture(page); await page.waitForTimeout(2500); expect((await run(page, id)).state?.spent ?? 0).toBe(0);
});

test("undo is counted where it could win the game, across a reload too", async ({ page }) => {
  await open(page, "merge"); for (let i = 0; i < 6; i++) { await gesture(page); await page.waitForTimeout(350); }
  const undo = page.locator(".tools").getByRole("button", { name: /^Undo/ });
  await expect(undo).toHaveText("Undo 3"); await undo.click(); await expect(undo).toHaveText("Undo 2"); await undo.click(); await page.waitForTimeout(400);
  await open(page, "merge"); await expect(undo).toHaveText("Undo 1"); await undo.click(); await expect(undo).toHaveText("Undo 0"); await expect(undo).toBeDisabled();
});

test("a lost endless game can be taken back twice, no more", async ({ page }) => {
  await open(page, "blocks"); await gesture(page); await page.waitForTimeout(1200);
  for (const left of ["2", "1"]) { await page.evaluate(() => (window as any).geode.play.running.end({ won: false, undo() {} })); await page.getByRole("button", { name: `Undo last move (${left} left)` }).click(); }
  await page.evaluate(() => (window as any).geode.play.running.end({ won: false, undo() {} })); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible(); await expect(page.getByRole("button", { name: /left\)/ })).toHaveCount(0); await expect(page.locator(".pay")).toBeDisabled();
});

test("word guess and minefield run out of second chances", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "guess"); await gesture(page); await page.waitForTimeout(300);
  await page.evaluate(() => { const a = (window as any).geode.arcade, k = a.runKey("guess", a.variantOf(a.metaOf("guess"))), s = JSON.parse(JSON.stringify(a.runOf(k).state)); s.data = { ...s.data, guesses: ["fuzzy", "jazzy", "fizzy", "dizzy", "puppy", "mummy"], typed: "", tries: 6 }; s.spent = 2; a.setRun(k, { state: s }, true); });
  await open(page, "guess"); await expect(page.getByText("That was the last try.")).toBeVisible(); await expect(page.getByRole("button", { name: /One more try/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Show me the word" }).click(); await expect(page.getByRole("dialog", { name: "Result" })).toBeVisible({ timeout: 5000 });
});

test("mahjong shuffles twice a board", async ({ page }) => {
  await page.goto("./"); await page.evaluate(() => (window as any).geode.playFree("heart", "GENTLE")); await page.waitForTimeout(1500);
  const b = page.getByRole("button", { name: /^Shuffle/ }); await expect(b).toHaveText("Shuffle 2"); await b.click(); await page.waitForTimeout(1000); await b.click(); await page.waitForTimeout(1000); await expect(b).toHaveText("Shuffle 0"); await expect(b).toBeDisabled();
  await page.getByRole("button", { name: "Undo" }).click(); await expect(b).toBeDisabled();
});
