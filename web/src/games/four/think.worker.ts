// The computer thinks off the main thread, so falling discs never stutter.
import { choose, type Skill } from "./engine";
onmessage = (e: MessageEvent<{ id: number; moves: number[]; skill: Skill }>) => postMessage({ id: e.data.id, col: choose(e.data.moves, e.data.skill) });
