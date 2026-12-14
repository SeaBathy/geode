import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "roulette", title: "Roulette", category: "casino", blurb: "European wheel, one zero", mode: "endless", hints: [0, 0],
  how: [
    "Pick a chip and tap the cloth to bet: a single number pays 35 to 1, a dozen 2 to 1, and red, black, odd, even, 1-18 or 19-36 pay 1 to 1. Zero loses the outside bets.",
    "Tap Spin. Again repeats your last bets.",
    "The winning number is drawn from your phone's secure random source the moment you spin, and saved before the wheel turns, so nothing can change it. Your first 1,000 chips are free; after that, buy 1,000 more for 50 gems (the + button, or when you run out). Gems come only from playing, never money.",
  ],
  icon(c) {
    c.fillStyle = "#0E5A3C"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 18; i++) { c.fillStyle = i === 0 ? "#1E8C4E" : i % 2 ? "#C0283A" : "#1B1B22"; c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 38, (i / 18) * 6.283, ((i + 1) / 18) * 6.283); c.fill(); }
    c.fillStyle = "#C9A052"; c.beginPath(); c.arc(50, 50, 18, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(76, 36, 4, 0, 7); c.fill();
  },
};
