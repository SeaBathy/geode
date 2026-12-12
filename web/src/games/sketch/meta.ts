import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "sketch", title: "Sketch Guess", category: "words", blurb: "Draw it, they shout it", mode: "versus",
  variants: [{ id: "party", name: "2 to 8 players" }],
  how: ["Take turns being the artist. Pick one of three secret words, then draw it on the phone while everyone else shouts out guesses.", "No letters or numbers in the drawing! When someone gets it, tap Someone got it and choose who.", "The artist and the first right guess each score a point. Everyone draws twice; most points wins."],
  icon(c) {
    c.fillStyle = "#FBF8F0"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#2B6CB0"; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.arc(42, 50, 20, 0, 7); c.stroke();
    c.strokeStyle = "#C0283A"; c.beginPath(); c.moveTo(62, 50); c.lineTo(84, 38); c.lineTo(84, 62); c.closePath(); c.stroke();
    c.fillStyle = "#1B1B1B"; c.beginPath(); c.arc(36, 44, 3, 0, 7); c.fill();
  },
};
