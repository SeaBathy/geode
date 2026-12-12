import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "guessit", title: "Guess It!", category: "words", blurb: "Phone on your head, friends shout clues", mode: "versus",
  variants: [{ id: "party", name: "2 or more players" }],
  how: ["Pick a pile of words, then hold the phone up to your forehead with the screen facing your friends.", "They act out or describe the word on the screen without saying it. Tap the right side of the screen when you get it, the left side to pass.", "You have one minute. Take turns, and see who guesses the most."],
  icon(c) {
    c.fillStyle = "#2E1F45"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(28, 14, 44, 72, 8); c.fill();
    c.fillStyle = "#2E1F45"; c.font = "800 13px Figtree"; c.textAlign = "center"; c.fillText("LION", 50, 54);
    c.fillStyle = "#4FD8A8"; c.beginPath(); c.arc(84, 20, 9, 0, 7); c.fill();
  },
};
