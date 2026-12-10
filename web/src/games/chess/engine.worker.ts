// Thinks away from the page, so nothing on it ever stutters.
import { type Answer, type Ask, think } from "./strength";

const send = (a: Answer) => postMessage(a);
onmessage = (e: MessageEvent<Ask>) => { const { id } = e.data; send({ id, move: think(e.data, (move) => send({ id, move, done: false })), done: true }); };
