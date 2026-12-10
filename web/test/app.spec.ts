import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const g = <T>(page: Page, f: (m: any) => T) => page.evaluate(`(${f})(window.geode)`) as Promise<T>;
const shot = (page: Page, name: string) => page.screenshot({ path: `shots/${test.info().project.name}_${name}.png`, scale: "css" });
let problems: string[];
test.beforeEach(async ({ page, baseURL }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("request", (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(new URL(baseURL!).origin)) problems.push(`outside request ${r.url()}`); });
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
});
test.afterEach(() => expect(problems).toEqual([]));

const tap = async (page: Page, i: number) => {
  const [x, y] = (await page.evaluate((k) => (window as any).geode.scene.centre(k), i)) as [number, number];
  if (test.info().project.name !== "desktop") await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
};
/** Plays the pair a hint would give, with real taps. */
async function pair(page: Page) {
  const [a, b, left] = await g(page, (m) => { const h = m.game.value.hint(); return [h.a, h.b, m.game.value.remaining]; });
  await tap(page, a); expect(await g(page, (m) => m.selected.value)).toBe(a);
  await tap(page, b); expect(await g(page, (m) => m.game.value.remaining)).toBe(left - 2);
}
/** What is really on the screen at a tile's corner: the body colour there is known for ivory. */
async function tileColour(page: Page, i: number) {
  const png = (await page.screenshot({ scale: "css" })).toString("base64");
  return page.evaluate(async ([data, k]) => {
    const s = (window as any).geode.scene, [x, y] = s.centre(k), img = new Image();
    img.src = `data:image/png;base64,${data}`; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const d = c.getContext("2d")!; d.drawImage(img, 0, 0);
    return [...d.getImageData(Math.round(x - s.tileW * 0.43), Math.round(y - s.tileW * 0.53), 1, 1).data].slice(0, 3);
  }, [png, i] as const);
}
const ready = (page: Page) => page.waitForFunction(() => { const s = (window as any).geode.scene; return s.ready && s.tiles.length && s.tiles.every((t: any) => t.deal >= 1); });
const veteran = (o = {}) => JSON.stringify({ app: "geode", profile: { level: 47, boardsCleared: 112, flawless: 31, pairs: 3480, playMs: 41000000, bestCombo: 18, bestScore: 14260, tutorialDone: true, gems: { SAPPHIRE: 812, EMERALD: 640, RUBY: 310, AMETHYST: 2105, CITRINE: 118, ROSE: 44, AQUAMARINE: 12, DIAMOND: 205 }, best: { heart: { timeMs: 198000, score: 7400, combo: 9, wins: 3 } }, ...o } });
async function seed(page: Page, o = {}) { await page.goto("./#mahjong"); expect(await page.evaluate((t) => (window as any).geode.importText(t), veteran(o))).toBe(true); }

test("first level, from the first tap to the next level", async ({ page }) => {
  await page.goto("./"); await shot(page, "0_hub"); await page.goto("./#mahjong");
  await shot(page, "1_home");
  await page.getByRole("button", { name: "Level 1" }).click(); await ready(page);
  await expect(page.getByText("Pick two tiles that match")).toBeVisible();
  await page.waitForTimeout(700); await shot(page, "2_first");
  // Tiles can be seen, and locked ones look like the rest unless darkening is turned on. A keyboard button sits on each.
  const [free, locked] = await g(page, (m) => { const q = m.game.value, h = q.hint(); return [q.free.findIndex((f: boolean, i: number) => f && i !== h.a && i !== h.b), q.faces.findIndex((_: any, i: number) => !q.free[i] && !q.covered[i])]; });
  expect(Math.min(...(await tileColour(page, free)))).toBeGreaterThan(215);
  expect(Math.min(...(await tileColour(page, locked)))).toBeGreaterThan(215);
  await page.evaluate(() => (window as any).geode.change({ dimBlocked: true })); await page.waitForTimeout(400);
  const dark = await tileColour(page, locked); expect(Math.max(...dark)).toBeLessThan(190); expect(Math.min(...dark)).toBeGreaterThan(110);
  await page.evaluate(() => (window as any).geode.change({ dimBlocked: false }));
  const key = (await page.locator(`[data-tile="${free}"]`).boundingBox())!, at = await page.evaluate((i) => (window as any).geode.scene.centre(i), free);
  expect(Math.hypot(key.x + key.width / 2 - at[0], key.y + key.height / 2 - at[1])).toBeLessThan(3);
  expect((await page.locator("#counter canvas").boundingBox())!.width).toBe(26);
  await pair(page); await page.waitForTimeout(330); await shot(page, "3_burst");
  await expect(page.getByText("A tile is locked if")).toBeVisible();
  while (!(await g(page, (m) => m.game.value.won))) await pair(page);
  await page.waitForTimeout(1500); await shot(page, "4_fountain");
  await expect(page.getByRole("dialog")).toContainText("Cleared without help");
  await page.waitForTimeout(1200); await shot(page, "5_win");
  expect(await g(page, (m) => [m.profile.value.level, m.shownGems.value === m.game.value.gemCount, m.heard.includes("win"), m.heard.includes("match_03")])).toEqual([2, true, true, true]);
  await page.getByRole("button", { name: "Level 2" }).click(); await ready(page);
  expect(await g(page, (m) => m.game.value.number)).toBe(2);
});

test("locked tiles, dragging, undo, shuffle and hint", async ({ page }) => {
  await seed(page);
  await page.getByRole("button", { name: "Level 47" }).click(); await ready(page);
  const locked = await g(page, (m) => m.game.value.faces.findIndex((_: any, i: number) => !m.game.value.free[i] && m.scene.hit(...m.scene.centre(i)) === i));
  await tap(page, locked); expect(await g(page, (m) => [m.selected.value, m.heard.at(-1)])).toEqual([-1, "blocked"]);
  const free = await g(page, (m) => m.game.value.free.indexOf(true));
  await tap(page, free); await tap(page, free); expect(await g(page, (m) => m.selected.value)).toBe(-1);
  const [from, to] = await g(page, (m) => { const h = m.game.value.hint(); return [m.scene.centre(h.a), m.scene.centre(h.b)]; });
  await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(to[0], to[1], { steps: 4 }); await page.mouse.up();
  const size = await g(page, (m) => m.game.value.size);
  expect(await g(page, (m) => m.game.value.remaining)).toBe(size - 2);
  await page.getByRole("button", { name: "Undo" }).click(); expect(await g(page, (m) => m.game.value.remaining)).toBe(size);
  // Play on in the middle of a shuffle: nothing removed may come back.
  await page.getByRole("button", { name: "Shuffle" }).click(); await g(page, (m) => { const h = m.game.value.hint(); m.press(h.a); m.press(h.b); });
  await page.waitForTimeout(1600);
  expect(await g(page, (m) => m.scene.showing.length === m.game.value.remaining && m.game.value.remaining === m.game.value.size - 2)).toBe(true);
  await page.getByRole("button", { name: "Hint" }).click(); await page.waitForFunction(() => (window as any).geode.scene.hintA >= 0); await page.waitForTimeout(350); await shot(page, "6_hint");
  expect(await g(page, (m) => m.game.value.canMatch(m.scene.hintA, m.scene.hintB))).toBe(true);
  await page.waitForFunction(() => !(window as any).geode.scene.looping, undefined, { timeout: 60000 }); // an idle board stops drawing
});

test("a board survives a reload, the back button and no connection", async ({ page, context }) => {
  await seed(page, { settings: { chain: "ENDLESS" } });
  await page.getByRole("button", { name: /Daily board/ }).click(); await shot(page, "7_daily");
  await page.getByRole("button", { name: "Play", exact: true }).click(); await ready(page);
  for (let i = 0; i < 3; i++) await pair(page);
  const left = await g(page, (m) => m.game.value.remaining);
  await page.goBack(); await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0) > 35);
  await context.setOffline(true); await page.reload();
  await page.getByRole("button", { name: "Continue" }).click(); await ready(page);
  expect(await g(page, (m) => [m.game.value.remaining, m.profile.value.level])).toEqual([left, 47]);
  await pair(page); await context.setOffline(false);
});

test("a board opened right after Back stays open", async ({ page }) => {
  await seed(page); await page.getByRole("button", { name: "Boards" }).click();
  await g(page, (m) => { m.back(); m.playFree("heart", "GENTLE"); }); await ready(page); await page.waitForTimeout(700);
  expect(await g(page, (m) => [m.screen.value, m.game.value?.layoutId])).toEqual(["game", "heart"]);
  await page.goBack(); await expect(page.getByRole("button", { name: "Level 47" })).toBeVisible();
});

test("mahjong takes its turn in today's three, and clearing it counts", async ({ page }) => {
  await page.goto("./");
  expect(await g(page, (m) => Array.from({ length: 120 }, (_, i) => m.arcade.todays(20800 + i)).filter((t: any[]) => t.some((x) => x.id === "mahjong")).length)).toBeGreaterThan(0);
  await g(page, (m) => m.play.playDaily("mahjong")); await ready(page);
  expect(await g(page, (m) => [m.screen.value, m.game.value.mode])).toEqual(["game", "DAILY"]);
  await g(page, (m) => { while (!m.game.value.won) { const h = m.game.value.hint(); if (!h) { m.shuffle(); continue; } m.press(h.a); m.press(h.b); } });
  expect(await g(page, (m) => m.arcade.doneOn(m.today()))).toEqual(["mahjong"]);
});

test("plays with the keyboard alone", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop");
  await page.goto("./#mahjong");
  await page.getByRole("button", { name: "Level 1" }).focus(); await page.keyboard.press("Enter"); await ready(page);
  const h = await g(page, (m) => { const q = m.game.value.hint(); return [q.a, q.b]; });
  for (const i of h) { await page.locator(`[data-tile="${i}"]`).focus(); await page.keyboard.press("Enter"); }
  expect(await g(page, (m) => m.game.value.size - m.game.value.remaining)).toBe(2);
  await page.keyboard.press("u"); expect(await g(page, (m) => m.game.value.remaining === m.game.value.size)).toBe(true);
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toBeHidden();
});

test("save files: whole, and junk refused", async ({ page }) => {
  await seed(page); await page.goto("./"); await page.getByRole("button", { name: "Settings" }).click();
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a copy" }).click()]);
  const text = readFileSync((await d.path())!, "utf8"); expect(JSON.parse(text)).toMatchObject({ app: "geode", profile: { level: 47 } });
  page.on("dialog", (q) => q.accept());
  await page.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("nonsense") });
  await expect(page.getByText("not a Geode copy")).toBeVisible(); expect(await g(page, (m) => m.profile.value.level)).toBe(47);
  await page.getByRole("button", { name: "Erase progress" }).click(); expect(await g(page, (m) => m.profile.value.level)).toBe(1);
  await page.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await expect(page.getByText("Progress loaded")).toBeVisible(); expect(await g(page, (m) => m.profile.value.level)).toBe(47);
  await page.evaluate(() => localStorage.setItem("geode.profile", "{broken")); await page.reload();
  expect(await page.evaluate(() => [(window as any).geode.profile.value.level, localStorage.getItem("geode.profile.unreadable")])).toEqual([1, "{broken"]);
});

test("every page and look", async ({ page }) => {
  await seed(page); await shot(page, "8_home");
  for (const n of ["Boards", "How to play"]) { await page.getByRole("button", { name: n }).click(); await page.waitForTimeout(100); await shot(page, `9_${n.split(" ")[0]}`); await page.getByRole("button", { name: "Back" }).click(); }
  await page.goto("./"); await shot(page, "0_hub_veteran");
  await page.getByRole("button", { name: /^Shop,/ }).click(); await page.getByRole("button", { name: "My crystal collection" }).click(); await expect(page.getByRole("heading", { name: "Gems", exact: true })).toBeVisible(); await shot(page, "9_Gems"); await page.goto("./");
  for (const n of ["Records", "Settings"]) { await page.getByRole("button", { name: n }).click(); await expect(page.getByRole("heading", { name: n, exact: true })).toBeVisible(); await shot(page, `9_${n}`); await page.getByRole("button", { name: "Back" }).click(); }
  await g(page, (m) => m.playFree("lantern", "BALANCED")); await ready(page);
  for (const [b, t, f] of [["PINE", "IVORY", "CLASSIC"], ["DUSK", "ROSE", "JEWELS"], ["PAPER", "JADE", "CLASSIC"], ["INK", "ONYX", "NUMBERS"]]) {
    await page.evaluate(([b, t, f]) => (window as any).geode.change({ backdrop: b, material: t, faces: f, chain: "ENDLESS" }), [b, t, f]);
    await pair(page); await pair(page); await page.waitForTimeout(430); await shot(page, `look_${b}`);
  }
  await g(page, (m) => m.playFree("turtle", "BALANCED")); await ready(page); await page.waitForTimeout(700); await shot(page, "turtle");
  await page.getByRole("button", { name: "Pause" }).click(); await shot(page, "pause"); await page.getByRole("button", { name: "Home" }).click(); await expect(page.getByRole("button", { name: /Mahjong.*Level 47/ }).first()).toBeVisible();
});
