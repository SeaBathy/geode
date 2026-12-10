import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("deals exactly the boards the Android app deals", async ({ page }) => {
  await page.goto("./");
  const lines = readFileSync(new URL("boards.txt", import.meta.url), "utf8").trim().split(/\r?\n/);
  const wrong = await page.evaluate((all) => all.filter((l) => {
    const [mode, n, id, faces, slots, crystals, shuffled] = l.split(" "), C = (window as any).geode.Core, g = mode === "JOURNEY" ? C.journey(+n) : C.daily(+n);
    return !(g.layoutId === id && g.faces.join() === faces && g.xs.map((x: number, i: number) => `${x}.${g.ys[i]}.${g.zs[i]}`).join() === slots && g.crystal.flatMap((c: boolean, i: number) => (c ? [i] : [])).join() === crystals && g.shuffle().faces.join() === shuffled);
  }).map((l) => l.slice(0, 20)), lines);
  expect(lines.length).toBeGreaterThan(90);
  expect(wrong).toEqual([]);
});
