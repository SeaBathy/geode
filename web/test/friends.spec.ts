// Two players on one phone: each side moves in turn, and nobody earns gems from playing themselves.
import { expect, type Page, test } from "@playwright/test";

let problems: string[];
test.beforeEach(({ page }) => { problems = []; page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));
async function open(page: Page, id: string) {
  await page.goto("./"); await page.waitForFunction(() => (window as any).geode?.arcade);
  await page.evaluate((i) => { const a = (window as any).geode.arcade; a.update({ variant: { ...a.arcade.value.variant, [i]: "friend" }, seen: [...a.arcade.value.seen, i] }, true); (window as any).geode.play.playGame(i); }, id);
  await page.waitForFunction(() => (window as any).geode.play.running.handle); await page.waitForTimeout(500);
  // The first picture of a 3D game takes a second or more in software; wait until pictures follow each other.
  await page.evaluate(async () => { for (let ok = 0, n = 0; ok < 3 && n < 60; n++) { const t = performance.now(); await new Promise(requestAnimationFrame); ok = performance.now() - t < 250 ? ok + 1 : 0; } });
}
async function step(page: Page) {
  for (let n = 0; n < 200; n++) { const g = (await page.evaluate(() => (window as any).geode.play.demo())) as [number, number][] | null; if (g?.length) { await page.mouse.move(...g[0]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); return; } await page.waitForTimeout(40); }
  throw new Error("no move offered");
}

for (const id of ["checkers", "reversi", "four", "chess", "mancala", "dots", "five", "mill", "eights", "dominoes", "race", "nine", "ladders", "liars"]) test(`${id}: two players take turns`, async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, id); const had = await page.evaluate(() => (window as any).geode.wallet());
  for (let i = 0; i < 6; i++) { await step(page); await page.waitForTimeout(700); }
  const data = await page.evaluate((i) => { const a = (window as any).geode.arcade; return a.runOf(a.runKey(i, "friend")).state?.data; }, id);
  expect((data.moves ?? []).length).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(() => (window as any).geode.wallet())).toBe(had);
  await page.screenshot({ path: `shots/${test.info().project.name}_friend_${id}.png`, scale: "css" });
});

test("air puck: a finger in each half moves each mallet", async ({ page }) => {
  await open(page, "puck");
  const box = (await page.evaluate(() => (window as any).geode.play.running.host.getBoundingClientRect().toJSON())) as { x: number; y: number; width: number; height: number };
  const send = (type: string, id: number, x: number, y: number) => page.evaluate(([t, i, px, py]) => { const el = document.elementFromPoint(px as number, py as number)!; el.dispatchEvent(new PointerEvent(t as string, { bubbles: true, clientX: px as number, clientY: py as number, pointerId: i as number, pointerType: "touch", isPrimary: i === 1, buttons: 1 })); }, [type, id, x, y]);
  await send("pointerdown", 1, box.x + box.width * 0.3, box.y + box.height * 0.85); await send("pointerdown", 2, box.x + box.width * 0.7, box.y + box.height * 0.15);
  for (let k = 0; k < 10; k++) { await send("pointermove", 1, box.x + box.width * (0.3 + k * 0.02), box.y + box.height * 0.8); await send("pointermove", 2, box.x + box.width * (0.7 - k * 0.03), box.y + box.height * 0.2); await page.waitForTimeout(50); }
  await page.evaluate(() => (window as any).geode.play.running.end); await page.waitForTimeout(300);
  await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  const s = await page.evaluate(() => (window as any).geode.arcade.runOf("puck@friend")?.state?.data ?? (window as any).geode.arcade.runOf((window as any).geode.arcade.runKey("puck", "friend")).state.data);
  expect(s.me.x).toBeLessThan(6); expect(s.it.x).toBeLessThan(5.6); expect(s.it.y).toBeLessThan(10);
  await page.screenshot({ path: `shots/${test.info().project.name}_friend_puck.png`, scale: "css" });
});
