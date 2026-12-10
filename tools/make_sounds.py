"""Makes every sound in the game from plain maths, so they carry no outside licence.

    python tools/make_sounds.py          (needs numpy, scipy and ffmpeg)
"""
import pathlib, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
OUT = pathlib.Path(__file__).parent.parent / "app/src/main/res/raw"
rng = np.random.default_rng(7)

def t(sec): return np.arange(int(SR * sec)) / SR
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)
def low(x, f): return sosfilt(butter(2, f, "low", fs=SR, output="sos"), x)
def pad(x, n): return np.pad(x, (0, max(0, n - len(x))))[:n] if len(x) < n else x
def mix(*parts):
    n = max(int(o * SR) + len(x) for o, x in parts)
    out = np.zeros(n)
    for o, x in parts:
        i = int(o * SR); out[i:i + len(x)] += x
    return out

def room(x, sec=0.5, wet=0.18):
    n = t(sec)
    ir = low(rng.standard_normal(len(n)) * np.exp(-n * 6.5 / sec), 5200)
    ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir)
    return np.pad(x, (0, len(w) - len(x))) + w * wet

def clack(f=1900, sec=0.09, body=520):
    """Two ceramic tiles touching: a few short inharmonic modes and a breath of noise."""
    n = t(sec)
    s = sum(a * np.sin(2 * np.pi * f * r * n) * np.exp(-n * d)
            for r, a, d in [(1, .6, 70), (1.52, .4, 95), (2.31, .28, 130), (3.17, .15, 170)])
    s += .5 * np.sin(2 * np.pi * body * n) * np.exp(-n * 60)
    s += .35 * band(rng.standard_normal(len(n)), 1500, 7000) * np.exp(-n * 260)
    return s

def glass(f, sec=1.1, bright=1.0):
    """A struck crystal glass: near-harmonic partials in slightly detuned pairs."""
    n = t(sec); s = np.zeros(len(n))
    for r, a, d in [(1, 1, 4.2), (2.003, .42, 6), (2.76, .22 * bright, 9), (4.07, .16 * bright, 13), (5.43, .09 * bright, 19)]:
        s += a * .5 * (np.sin(2 * np.pi * f * r * n) + np.sin(2 * np.pi * f * r * 1.0018 * n)) * np.exp(-n * d)
    return s * np.minimum(1, n / .002)

def shards(count, sec, lo=2600, hi=7200, gain=.1):
    parts = []
    for _ in range(count):
        at = sec * rng.random() ** 1.8
        f = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        n = t(.16)
        parts.append((at, gain * rng.uniform(.3, 1) * np.sin(2 * np.pi * f * n) * np.exp(-n * rng.uniform(25, 60))))
    return mix(*parts)

def save(name, x, peak=.7, q=4):
    x = np.asarray(x, float)
    x = x / np.abs(x).max() * peak
    if not name.startswith("music"):
        k = int(.02 * SR); x[..., -k:] *= np.linspace(1, 0, k)
    ch = 1 if x.ndim == 1 else 2
    pcm = (x.T if ch == 2 else x).astype("<f4").tobytes()
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-c:a", "libvorbis", "-q:a", str(q), str(OUT / f"{name}.ogg")], input=pcm, check=True)

PENTA = [0, 2, 4, 7, 9]
def note(step, base=523.25): return base * 2 ** ((PENTA[step % 5] + 12 * (step // 5)) / 12)

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save("select", clack(2100, .07, 700), .35)
    save("deselect", clack(1500, .07, 480), .25)
    n = t(.14)
    save("blocked", low(np.sin(2 * np.pi * 150 * n) * np.exp(-n * 32) + .3 * clack(700, .14, 240), 1400), .4)
    # One sound per chain step. Each is higher and a little brighter than the last.
    for i in range(12):
        f = note(i)
        s = mix((0, .9 * clack(1750, .1, 430)), (.012, .62 * glass(f, 1.0, .5 + i / 12)),
                (.07, .26 * glass(f * 1.5, .8, .6)), (.02, shards(10 + i * 2, .35)))
        save(f"match_{i + 1:02d}", room(s, .6, .16), .62)
    save("gem", room(mix((0, .6 * glass(1567.98, .5)), (.05, .5 * glass(2093, .6))), .4, .14), .3)
    save("diamond", room(mix(*[(k * .055, .5 * glass(note(5 + k, 659.25), .9)) for k in range(5)], (.05, shards(40, .7, gain=.14))), .9, .25), .55)
    save("surge", room(mix(*[(k * .04, .4 * glass(note(k, 392), 1.3, .7)) for k in range(8)], (.1, shards(50, .8))), 1.0, .3), .55)
    save("deal", mix(*[(.5 * (k / 18) ** .9 + rng.uniform(0, .012), rng.uniform(.3, .8) * clack(rng.uniform(1500, 2300), .07, rng.uniform(400, 700))) for k in range(18)]), .38)
    save("shuffle", mix(*[(.7 * rng.random(), rng.uniform(.2, .8) * clack(rng.uniform(1300, 2400), .07, rng.uniform(350, 700))) for k in range(34)]), .42)
    save("undo", mix((0, .6 * glass(note(4), .3, .3)), (.07, .6 * glass(note(2), .4, .3)), (0, .5 * clack(1500, .07, 480))), .3)
    save("hint", room(mix((0, .5 * glass(note(5), .6, .4)), (.09, .5 * glass(note(7), .8, .4))), .5, .2), .32)
    win = [(0, 0), (.12, 2), (.24, 3), (.36, 5), (.5, 7), (.66, 8), (.86, 10)]
    save("win", room(mix(*[(a, .5 * glass(note(s, 392), 1.9, .8)) for a, s in win],
                         *[(.9, .28 * glass(note(s, 196), 2.4, .4)) for s in (0, 2, 3, 5)], (.2, shards(90, 1.6))), 1.4, .32), .62)

    # Music: 64 seconds of slow plucked strings over a soft pad. The tail wraps round, so the loop has no seam.
    L = 64; N = L * SR; buf = np.zeros((2, N))
    def add(x, at, pan):
        i = (int(at * SR) + np.arange(len(x))) % N
        np.add.at(buf[0], i, x * np.cos(pan * np.pi / 2)); np.add.at(buf[1], i, x * np.sin(pan * np.pi / 2))
    def pluck(f, sec=4.0):
        m = int(SR / f); x = low(rng.uniform(-1, 1, m), 2600); out = np.zeros(int(SR * sec)); out[:m] = x
        for k in range(m, len(out), m):   # Karplus-Strong, one period at a time
            p = out[k - m:k]; nx = .497 * (p + np.roll(p, 1)); e = min(m, len(out) - k); out[k:k + e] = nx[:e]
        return out * np.exp(-t(sec) * .7) * np.minimum(1, (sec - t(sec)) / .5)
    chords = [(0, 3, 5), (4, 6, 8), (2, 5, 7), (3, 5, 8)] * 2
    for c, ch in enumerate(chords):
        n = t(11); env = np.sin(np.pi * np.minimum(1, n / 11)) ** 1.2
        for k, s in enumerate(ch):
            f = note(s, 98)
            add(.05 * env * (np.sin(2 * np.pi * f * n) + .4 * np.sin(2 * np.pi * f * 2.002 * n) + .5 * np.sin(2 * np.pi * f * 1.003 * n)), c * 8, .3 + .2 * k)
    step = 7
    for beat in np.arange(0, L, 1.0):
        if rng.random() < .62:
            step = int(np.clip(step + rng.integers(-2, 3), 3, 12))
            add(.2 * rng.uniform(.5, 1) * pluck(note(step, 196)), beat + rng.uniform(0, .03), rng.uniform(.3, .7))
        if beat % 8 == 0: add(.22 * pluck(note(chords[int(beat // 8)][0], 98), 6), beat, .5)
    ir_t = t(2.2)
    for c in range(2):
        ir = low(rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.6), 3800); ir /= np.sqrt((ir ** 2).sum())
        wet = fftconvolve(np.concatenate([buf[c], buf[c]]), ir)[N:2 * N]
        buf[c] = buf[c] + .35 * wet
    save("music", buf, .6, 3)
