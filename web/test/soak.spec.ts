import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

// A longer look at every game: plays for a while, then checks that a resting game really rests (no redrawing while
// nothing moves wastes the battery). Writes what it found to shots/soak/<id>.json. Only some: GAMES=pour,sudoku
// Slow, so it only runs when asked: SOAK=1 npx playwright test soak --project phone
const want = process.env.GAMES?.split(","), games = process.env.SOAK ? readdirSync(new URL("../src/games", import.meta.url)).filter((g) => !want || want.includes(g)) : [];
const PLAY = +(process.env.SOAK_MS ?? 45_000);

async function open(page: Page, id: string) {
  await page.goto(`./?t=${Math.random()}#play-${id}`);
  const go = page.getByRole("dialog").getByRole("button", { name: "Play", exact: true });
  await page.waitForFunction(() => (window as any).geode?.play.running.handle, undefined, { timeout: 20_000 });
  if (await go.isVisible()) await go.click();
}
/** Frames asked for in a few seconds, with nobody touching anything. */
async function restRate(page: Page) {
  await page.waitForTimeout(3000);
  const a = await page.evaluate(() => (window as any).frames0 as number); await page.waitForTimeout(3000);
  const b = await page.evaluate(() => (window as any).frames0 as number);
  return (b - a) / 3;
}

for (const id of games) test(`soak: ${id}`, async ({ page }) => {
  test.setTimeout(PLAY + 120_000);
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push(`page error: ${String(e).slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error") issues.push(`console error: ${m.text().slice(0, 200)}`); });
  await page.addInitScript(() => { const w = window as any, raf = window.requestAnimationFrame.bind(window); w.frames0 = 0; window.requestAnimationFrame = (f) => { w.frames0++; return raf(f); }; });
  await open(page, id); await page.waitForTimeout(800);
  const arcade = await page.evaluate((i) => (window as any).geode.arcade.metaOf(i).category === "arcade", id);
  const stop = Date.now() + PLAY;
  let moves = 0;
  if (arcade) {
    // From inside the page, every frame: the pilot's finger, or the next suggested touch.
    await page.evaluate(() => {
      const { play } = (window as any).geode, w = window as any; let held = false, last: [number, number] = [0, 0];
      const send = (type: string, [x, y]: [number, number]) => { last = [x, y]; const to = held && type !== "pointerdown" ? w.target : (w.target = document.elementFromPoint(x, y)); to?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 })); };
      for (const n of ["setPointerCapture", "releasePointerCapture"] as const) Element.prototype[n] = () => {};
      w.moves = 0;
      const frame = () => {
        if (w.stopFlying || play.running.ended) { if (held) { send("pointerup", last); held = false; } return; }
        const h = play.running.handle, b = play.running.host?.getBoundingClientRect();
        const p = h?.pilot && b ? h.pilot() : null;
        if (p && b) { send(held ? "pointermove" : "pointerdown", [p[0] + b.x, p[1] + b.y]); held = true; w.moves++; }
        else if (held) { send("pointerup", last); held = false; }
        else { const g = play.demo() as [number, number][] | null; if (g?.length) { w.moves++; send("pointerdown", g[0]); held = true; for (const p of g.slice(1)) send("pointermove", p); send("pointerup", g.at(-1)!); held = false; } }
        requestAnimationFrame(frame);
      };
      frame();
    });
    while (Date.now() < stop && !(await page.evaluate(() => !!(window as any).geode.play.running.ended))) await page.waitForTimeout(1000);
    moves = await page.evaluate(() => { (window as any).stopFlying = true; return (window as any).moves as number; });
  } else {
    let quiet = Date.now();
    while (Date.now() < stop) {
      const [g, over] = (await page.evaluate(() => { const p = (window as any).geode.play; return [p.demo(), !!p.running.ended]; })) as [[number, number][] | null, boolean];
      if (over) break;
      if (g?.length) {
        await page.mouse.move(g[0][0], g[0][1]); await page.mouse.down(); for (const p of g.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 }); await page.mouse.up();
        moves++; quiet = Date.now(); await page.waitForTimeout(60);
        // Between moves, a puzzle or board game should be still.
        if (moves === 5) { const rate = await restRate(page); if (rate > 12) issues.push(`keeps redrawing between moves: about ${Math.round(rate)} frames a second`); quiet = Date.now(); }
      } else { if (Date.now() - quiet > 12_000) { issues.push("stall: nothing to do for 12 seconds and the game has not ended"); break; } await page.waitForTimeout(80); }
    }
  }
  if (!moves) issues.push("never offered a move");
  const ended = await page.evaluate(() => !!(window as any).geode.play.running.ended);
  // At rest: an action game paused, anything else just left alone.
  if (!ended) {
    if (arcade) { await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
    const rate = await restRate(page);
    if (rate > 12) issues.push(`keeps redrawing at rest: about ${Math.round(rate)} frames a second`);
  }
  mkdirSync("shots/soak", { recursive: true });
  writeFileSync(`shots/soak/${id}.json`, JSON.stringify({ id, arcade, moves, ended, issues }, null, 1));
  expect.soft(issues, id).toEqual([]);
});
