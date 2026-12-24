// Queen Match's own recorded music and effects (written and rendered by art/sound/queen.py). Everything plays through
// Geode's one mixer and follows the Music and Sounds sliders. Until a file has arrived the made-up sounds stand in.
import { Howler } from "howler";
import { master, voice } from "../../arcade/mixbus";
import { heard, settings } from "../../model";

export type Tune = "level" | "shore" | "palace";
/** Each tune's exact length in seconds; the files carry a little of the loop at both ends, so the seam is never heard. */
const LONG: Record<Tune, number> = { level: 65.0847, shore: 71.1111, palace: 50.5263 }, EDGE = 0.25;
const ctx = () => Howler.ctx as AudioContext | undefined, read = async (x: AudioContext, name: string) => x.decodeAudioData(await (await fetch(`./queen/sound/${name}.mp3`)).arrayBuffer());

let clips: AudioBuffer | null = null, cuts: Record<string, [number, number]> = {}, asked = false;
/** Fetches the effects, once. */
export function loadClips() {
  const x = ctx(); if (asked || !x) return; asked = true;
  void Promise.all([read(x, "effects"), fetch("./queen/sound/effects.json").then((q) => q.json())]).then(([b, c]) => { cuts = c; clips = b; }).catch(() => { asked = false; });
}
const last = new Map<string, number>();
/** Plays a recorded effect. False when it has not arrived, so that the caller can make its own sound instead. */
export function clip(name: string, as: string, gain = 1, gap = 45): boolean {
  const x = ctx(), cut = cuts[name]; if (!clips || !cut || !x) return false;
  const g = settings().sound * gain, now = performance.now(); if (g <= 0 || now - (last.get(as) ?? -999) < gap) return true; last.set(as, now); heard.push(as); if (heard.length > 400) heard.shift();
  if (x.state !== "running" || !voice(x, cut[1] / 1000)) return true; const n = x.createBufferSource(), e = x.createGain(); n.buffer = clips; e.gain.value = g; n.connect(e); e.connect(master(x)); n.start(0, cut[0] / 1000, cut[1] / 1000); return true;
}

/** Background music for one visit to the game: one tune at a time, faded from one to the next. */
export class Music {
  private want: Tune | null = null; private now: { tune: Tune; node: AudioBufferSourceNode; gain: GainNode } | null = null; private timer = 0; private dead = false; private loading = ""; private low = 0; private rate = 1;
  constructor() { this.timer = window.setInterval(() => this.tick(), 250); }
  play(tune: Tune) { this.want = tune; this.tick(); }
  /** Steps back for a fanfare. */
  duck(secs: number) { this.low = performance.now() + secs * 1000; this.tick(); }
  /** A little quicker when it gets close. */
  hurry(on: boolean) { this.rate = on ? 1.06 : 1; const x = ctx(); if (this.now && x) this.now.node.playbackRate.setTargetAtTime(this.rate, x.currentTime, 0.4); }
  get playing() { return this.now?.tune ?? ""; }
  private tick() {
    const x = ctx(); if (this.dead || !x || x.state !== "running") return; const v = document.hidden ? 0 : settings().music * 0.6;
    if (this.want && this.want !== this.now?.tune && v > 0) void this.start(x, this.want);
    if (this.now && v <= 0 && !document.hidden) { this.stop(); return; }
    this.now?.gain.gain.setTargetAtTime(v * (performance.now() < this.low ? 0.22 : 1), x.currentTime, 0.18);
  }
  private async start(x: AudioContext, tune: Tune) {
    if (this.loading === tune) return; this.loading = tune;
    try {
      const b = await read(x, tune); if (this.dead || this.want !== tune) return; this.stop();
      const node = x.createBufferSource(), gain = x.createGain(); node.buffer = b; node.loop = true; node.loopStart = EDGE; node.loopEnd = EDGE + LONG[tune]; node.playbackRate.value = this.rate; gain.gain.value = 0; node.connect(gain); gain.connect(master(x)); node.start(0, EDGE); this.now = { tune, node, gain };
    } catch { await new Promise((q) => setTimeout(q, 4000)); } finally { if (this.loading === tune) this.loading = ""; }
  }
  private stop() { const x = ctx(), q = this.now; this.now = null; if (!q || !x) return; q.gain.gain.cancelScheduledValues(x.currentTime); q.gain.gain.setTargetAtTime(0, x.currentTime, 0.12); q.node.stop(x.currentTime + 0.7); }
  destroy() { this.dead = true; clearInterval(this.timer); this.stop(); }
}
