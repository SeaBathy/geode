import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "lander", title: "Moon Lander", category: "arcade", blurb: "Down gently, on the pad", mode: "levels",
  how: ["Hold anywhere to fire the engine. While holding, slide left or right to tilt the lander that way.", "Land on the lit pad, slowly and upright. The numbers at the top turn green when you are slow enough.", "Fuel is limited. Later worlds pull harder, have rougher ground, smaller pads and wind."],
  icon(c) {
    c.fillStyle = "#070A18"; c.fillRect(0, 0, 100, 100); c.fillStyle = ramps[5][0]; c.beginPath(); c.moveTo(0, 100); c.lineTo(0, 78); c.lineTo(25, 70); c.lineTo(45, 82); c.lineTo(70, 82); c.lineTo(100, 66); c.lineTo(100, 100); c.fill();
    c.fillStyle = "#FFE27A"; c.fillRect(46, 80, 24, 3);
    c.fillStyle = "#E9F0FA"; c.beginPath(); c.roundRect(48, 34, 18, 14, 4); c.fill(); c.strokeStyle = "#C9D3E6"; c.lineWidth = 2; c.beginPath(); c.moveTo(50, 46); c.lineTo(46, 54); c.moveTo(64, 46); c.lineTo(68, 54); c.stroke();
    c.fillStyle = "#FFB347"; c.beginPath(); c.moveTo(53, 48); c.lineTo(57, 60); c.lineTo(61, 48); c.fill();
  },
};
