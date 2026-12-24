// Records the background songs: node ../art/sound/songs.mjs (from web/). Writes web/public/music/*.mp3 and prints each
// song's section length for src/arcade/music.ts, and the loudness factor.
import { build } from "vite"; import { chromium } from "@playwright/test"; import { mkdirSync, rmSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { join } from "node:path";
const made = await build({ configFile: false, logLevel: "error", build: { write: false, minify: false, lib: { entry: new URL("./compose.ts", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " "), formats: ["iife"], name: "K" } } });
const code = made[0].output[0].code, b = await chromium.launch(), p = await b.newPage(); await p.addScriptTag({ content: code });
const ids = await p.evaluate(() => Object.keys(K.SONGS)), all = [];
for (const id of ids) { const r = await p.evaluate(async (id) => { const { data, long } = await K.record(id); let s = ""; const u = new Uint8Array(data.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { long, s: btoa(s), peak: data.reduce((a, v) => Math.max(a, Math.abs(v)), 0) }; }, id); all.push({ id, ...r }); }
await b.close(); const top = Math.max(...all.map((a) => a.peak)), K = 0.92 / top; mkdirSync("public/music", { recursive: true });
for (const a of all) { const f = join(tmpdir(), `song-${a.id}.raw`); writeFileSync(f, Buffer.from(a.s, "base64")); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "f32le", "-ar", "32000", "-ac", "1", "-i", f, "-af", `volume=${K}`, "-c:a", "libmp3lame", "-b:a", "48k", `public/music/${a.id}.mp3`]); rmSync(f); }
console.log("LOUD", (1 / K).toFixed(3)); console.log(all.map((a) => `${a.id}: ${+a.long.toFixed(5)}`).join(", ")); console.log("peaks", all.map((a) => `${a.id} ${a.peak.toFixed(2)}`).join(", "));
