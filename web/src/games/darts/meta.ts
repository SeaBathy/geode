import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "darts", title: "Darts", category: "arcade", blurb: "Hold steady, let go", mode: "levels", chances: 1,
  how: ["Touch and hold to aim: the aim sits just above your finger, so you can see it. Let go to throw.", "The aim drifts. It steadies for a moment after you touch, then tires the longer you hold.", "Reach the target score with nine darts. The outer thin ring doubles a number, the inner thin ring trebles it, and the bull is 50."],
  icon(c) {
    c.fillStyle = "#1C2230"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#14161C"; c.beginPath(); c.arc(50, 50, 44, 0, 7); c.fill();
    for (let i = 0; i < 20; i++) { const a0 = (i / 20) * Math.PI * 2, a1 = a0 + Math.PI / 10; c.fillStyle = i % 2 ? "#EDE3C8" : "#1E2128"; c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 38, a0, a1); c.fill(); c.fillStyle = i % 2 ? ramps[1][1] : ramps[2][1]; c.beginPath(); c.arc(50, 50, 38, a0, a1); c.arc(50, 50, 34, a1, a0, true); c.fill(); }
    c.fillStyle = ramps[2][1]; c.beginPath(); c.arc(50, 50, 5, 0, 7); c.fill();
  },
};
