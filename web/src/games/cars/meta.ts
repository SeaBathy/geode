import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "cars", title: "Car Jam", category: "sort", blurb: "Clear a way out of the car park", mode: "levels", hints: [1, 4],
  how: ["Get the red car with the diamond on its roof to the exit on the right.", "Drag cars and lorries to make room. They only move forwards and backwards.", "Best is the fewest moves it can be done in. Take as many as you like.", "Hint makes the next move for you."],
  icon(c) {
    c.fillStyle = "#39434C"; c.fillRect(0, 0, 100, 100);
    const car = (x: number, y: number, w: number, h: number, g: number) => { const flat = w > h, p = (a: number, b: number, l: number, k: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); if (flat) c.roundRect(x + a * w, y + b * h, l * w, k * h, r); else c.roundRect(x + b * w, y + a * h, k * w, l * h, r); c.fill(); }; p(0, 0, 1, 1, 7, ramps[g][0]); p(0.03, 0.06, 0.94, 0.88, 6, ramps[g][1]); p(0.16, 0.14, 0.62, 0.72, 5, "#1E2A38"); p(0.28, 0.2, 0.34, 0.6, 3, ramps[g][2]); };
    car(8, 8, 56, 25, 4); car(70, 6, 25, 54, 0); car(6, 68, 54, 25, 1); car(8, 38, 54, 25, 2); drawGem(c, 7, 33, 51, 9);
    c.strokeStyle = "#FFFFFF"; c.lineWidth = 4; c.lineCap = c.lineJoin = "round"; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(74, 72); c.lineTo(83, 80); c.lineTo(74, 88); c.stroke(); c.globalAlpha = 1;
  },
};
