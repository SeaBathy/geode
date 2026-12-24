"""Queen Match's music and sounds: our own tunes, written out below and played by FluidSynth with the GeneralUser GS
instruments (its licence allows any use of recordings made with it). Usage: python queen.py <fluidsynth.exe> <gu.sf2> <work folder> <out folder>"""
import json, os, struct, subprocess, sys, wave
import numpy as np
SYNTH, FONT, WORK, OUT = sys.argv[1:5]; SR = 44100; os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
NAMES = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}
def P(n): return n if isinstance(n, int) else NAMES[n[:-1]] + 12 * (int(n[-1]) + 1)
MARIMBA, CELESTA, GLOCK, VIBES, HARP, PIZZ, STRINGS, FLUTE, CLARINET, BASS, WHISTLE, NYLON, TRUMPET, TIMP, HORN, OBOE, CHOIR, BASSOON = 12, 8, 9, 11, 46, 45, 48, 73, 71, 32, 78, 24, 56, 47, 60, 68, 52, 70

class Song:
    def __init__(s, bpm): s.bpm, s.ev, s.ch = bpm, [], {}
    def chan(s, prog, vol=100, pan=64, rev=40):
        key = (prog, pan)
        if key not in s.ch:
            c = len(s.ch); c += c >= 9; assert c < 16; s.ch[key] = c
            for d in ((0xC0 | c, prog), (0xB0 | c, 7, vol), (0xB0 | c, 10, pan), (0xB0 | c, 91, rev)): s.ev.append((0, 0, bytes(d)))
        return s.ch[key]
    def note(s, c, n, t, d, v): n = P(n); s.ev += [(t, 1, bytes((0x90 | c, n, int(max(1, min(127, v)))))), (t + d * .96, 0, bytes((0x80 | c, n, 0)))]
    def drum(s, n, t, v): s.note(9, n, t, .2, v)
    def write(s, f):
        q, out, last = 480, bytearray(b'\0\xff\x51\x03' + int(6e7 / s.bpm).to_bytes(3, 'big')), 0
        for t, _, d in sorted(s.ev, key=lambda e: (round(e[0] * q), e[1])):
            k = max(0, round(t * q)); v = k - last; last = k; b = [v & 127]
            while v > 127: v >>= 7; b.append(v & 127 | 128)
            out += bytes(reversed(b)) + d
        out += b'\0\xff\x2f\0'; open(f, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, q) + b'MTrk' + struct.pack('>I', len(out)) + out)
def render(song, name, gain=.55, room=.45, wet=.35):
    m, w = os.path.join(WORK, name + '.mid'), os.path.join(WORK, name + '.wav'); song.write(m)
    subprocess.run([SYNTH, '-ni', '-q', '-F', w, '-r', str(SR), '-g', str(gain), '-o', f'synth.reverb.room-size={room}', '-o', f'synth.reverb.level={wet}', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.reverb.width=0.8', FONT, m], check=True, stdout=subprocess.DEVNULL)
    with wave.open(w) as f: return np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2).astype(np.float32) / 32768
def mp3(x, name, rate):
    w = os.path.join(WORK, name + '_out.wav')
    with wave.open(w, 'wb') as f: f.setnchannels(x.shape[1]); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, name + '.mp3')], check=True)

# ---- tunes: melodies as "note:beats" words, "-" rests ------------------------------------------
def line(text): # -> [(note, start, length)]
    t, out = 0, []
    for w in text.replace('|', ' ').split():
        n, d = w.split(':'); d = float(d)
        if n != '-': out.append((n, t, d))
        t += d
    return out, t
CH = {'C': (48, [60, 64, 67]), 'G': (43, [59, 62, 67]), 'Am': (45, [60, 64, 69]), 'F': (41, [60, 65, 69]), 'Dm': (50, [62, 65, 69]), 'Em': (40, [59, 64, 67]), 'E7': (40, [59, 62, 68]), 'G7': (43, [59, 65, 67]), 'Fm': (41, [60, 65, 68]), 'Bb': (46, [58, 62, 65]), 'A7': (45, [61, 64, 67]), 'D7': (50, [60, 66, 69])}
HOOK = "E5:.5 G5:.5 C6:.75 B5:.25 C6:.5 G5:1.5 | D5:.5 G5:.5 B5:.75 A5:.25 B5:.5 G5:1.5 | C5:.5 E5:.5 A5:.75 G5:.25 A5:.5 E5:1 G5:.5 | A5:1 G5:.5 F5:.5 A5:1 C6:1"
A1 = HOOK + " | E5:.5 G5:.5 C6:.75 B5:.25 C6:.5 E6:1.5 | D6:.5 C6:.5 A5:1 C6:.5 A5:.5 F5:1 | D5:.5 F5:.5 A5:.5 C6:.5 B5:.5 D6:.5 G5:1 | C6:1.5 G5:.5 C6:1 -:1"
A2 = HOOK + " | E5:.5 G5:.5 C6:.75 B5:.25 C6:.5 E6:1.5 | F6:.5 E6:.5 D6:.5 C6:.5 A5:1 C6:1 | D6:.5 C6:.5 A5:.5 F5:.5 G5:.5 A5:.5 B5:.5 D6:.5 | C6:.5 E6:.5 G6:1 C6:1 -:1"
B1 = "A5:1.5 B5:.5 C6:1 E6:1 | B5:2 G5:1 E5:1 | A5:1.5 G5:.5 F5:1 A5:1 | G5:2.5 -:.5 E5:.5 G5:.5 | A5:1.5 B5:.5 C6:1 E6:1 | E6:1 D6:1 B5:1 G#5:1 | A5:.5 C6:.5 F6:1 E6:.5 D6:.5 C6:1 | B5:1 D6:1 G6:1.5 -:.5"
C1 = "A5:.75 A5:.25 C6:.5 A5:.5 -:2 | B5:.75 B5:.25 D6:.5 B5:.5 -:2 | G5:.75 G5:.25 B5:.5 G5:.5 -:2 | A5:.75 A5:.25 C6:.5 A5:.5 -:2 | A5:.75 A5:.25 C6:.5 F6:.5 -:2 | B5:.75 B5:.25 D6:.5 G6:.5 -:2 | E6:.5 D6:.5 C6:.5 G5:.5 E5:.5 G5:.5 C6:1 | C6:.5 -:.5 G5:.5 -:.5 C6:1 -:1"
C2 = "-:2 F5:.5 G5:.5 A5:1 | -:2 G5:.5 A5:.5 B5:1 | -:2 E5:.5 F5:.5 G5:1 | -:2 C5:.5 D5:.5 E5:1 | -:2 A5:.5 G5:.5 F5:1 | -:2 B5:.5 A5:.5 G5:1 | -:8"
def level_tune():
    s = Song(118); mar, cel, piz, st, fl, cl, ba, ha, gl = s.chan(MARIMBA, 92, 50), s.chan(CELESTA, 74, 84), s.chan(PIZZ, 88, 40), s.chan(STRINGS, 58, 70, 70), s.chan(FLUTE, 84, 70, 60), s.chan(CLARINET, 80, 46, 50), s.chan(BASS, 98, 64, 10), s.chan(HARP, 76, 92, 60), s.chan(GLOCK, 50, 88, 60)
    parts = [('A', A1, 'C G Am F C F Dm/G C'), ('B', B1, 'Am Em F C Am E7 F G'), ('C', C1, 'F G Em Am F G C G'), ('A2', A2, 'C G Am F C F Dm/G C')]; T = 0
    for lap in range(2):
        for name, mel, chords in parts:
            for n, t, d in line(mel)[0]:
                acc = 8 if t % 2 == 0 else 0
                if name == 'B': s.note(fl, n, T + t, d, 88 + acc); s.note(st, P(n) - 12, T + t, d, 70)
                elif name == 'C': s.note(mar, n, T + t, d * .8, 98 + acc); s.note(cel, P(n), T + t, d * .8, 70)
                else: s.note(mar, n, T + t, d, 94 + acc); s.note(fl, n, T + t, d * .9, 66 + acc / 2); (s.note(gl, P(n) + 12, T + t, d, 56) if name == 'A2' else None)
            if name == 'C':
                for n, t, d in line(C2)[0]: s.note(cl, n, T + t, d * .8, 90)
            for b, ch in enumerate(chords.split()):
                two = ch.split('/'); t = T + b * 4
                for half in range(2):
                    root, tri = CH[two[half % len(two)]]; h = t + half * 2
                    s.note(ba, root - 0, h, .9, 96); s.note(ba, root + (7 if name != 'B' else 12), h + 1.5, .4, 78)
                    for off in (1, ) if name == 'B' else (.5, 1.5):
                        for n in tri: s.note(piz, n, h + off, .3, 70 if off < 1 else 78)
                    if name in 'BA2': 
                        for k, n in enumerate(tri + [tri[1] + 12]): s.note(ha, n + 12, h + k * .5, .8, 52)
                    if name == 'B':
                        for n in tri: s.note(st, n, h, 2, 50)
                for k in range(8): s.drum(70, t + k * .5, (58, 34, 48, 38)[k % 4])
                s.drum(36, t, 74); s.drum(36, t + 2.5, 56)
                if name != 'B': s.drum(37, t + 1, 50); s.drum(37, t + 3, 54); s.drum(76, t + 1.75, 34); s.drum(77, t + 3.5, 36)
                else: s.drum(54, t + 1, 40); s.drum(54, t + 3, 46)
            for k in range(8): s.note(ha, [67, 71, 74, 77, 79, 83, 86, 89][k], T + 31 + k * .125, .6, 50 + k * 4)
            T += 32
    return s, T / 2
# A skipping tune in F for every other level and the tide: whistle and nylon guitar over congas.
D1 = "C5:.5 F5:.5 A5:1 G5:.5 A5:.5 F5:1 | -:.5 A5:.5 C6:.5 A5:.5 D6:1 C6:1 | A#5:.5 A5:.5 G5:1 A5:.5 G5:.5 D5:1 | E5:.5 G5:.5 A#5:.5 A5:.5 G5:2 | C5:.5 F5:.5 A5:1 G5:.5 A5:.5 F5:1 | -:.5 A5:.5 C6:.5 A5:.5 F6:1 D6:1 | D6:.5 C6:.5 A#5:.5 A5:.5 G5:.5 A5:.5 E5:1 | F5:1.5 C5:.5 F5:1 -:1"
D2 = "D6:1 A#5:.5 D6:.5 F6:1 D6:1 | C6:1 A5:.5 C6:.5 F6:1 C6:1 | A#5:1 G5:.5 A#5:.5 D6:1 A#5:1 | A5:2 F5:1 A5:1 | D6:1 A#5:.5 D6:.5 F6:1 G6:1 | F6:.5 E6:.5 C6:.5 A5:.5 D6:1 C6:1 | A#5:.5 C6:.5 D6:.5 E6:.5 G6:1 E6:1 | F6:1 C6:.5 A5:.5 G5:1 E5:1"
CH.update({'Gm': (43, [58, 62, 67]), 'C7': (48, [58, 64, 67])})
def tide_tune():
    s = Song(108); wh, ny, piz, ba, vi, ha, st, mar = s.chan(WHISTLE, 60, 72, 60), s.chan(NYLON, 92, 42), s.chan(PIZZ, 78, 86), s.chan(BASS, 98, 64, 10), s.chan(VIBES, 70, 84, 50), s.chan(HARP, 74, 34, 60), s.chan(STRINGS, 54, 70, 70), s.chan(MARIMBA, 88, 60); T = 0
    parts = [(0, D1, 'F Dm Gm C7 F Dm Gm/C7 F'), (1, D2, 'Bb F Gm Dm Bb F Gm/C7 F'), (2, D1, 'F Dm Gm C7 F Dm Gm/C7 F'), (3, D2, 'Bb F Gm Dm Bb F Gm/C7 C7')]
    for lap in range(2):
        for name, mel, chords in parts:
            for n, t, d in line(mel)[0]:
                v = 90 + (8 if t % 2 == 0 else 0); s.note(mar if name in (0, 2) else vi, n, T + t, d, v); (s.note(wh, n, T + t, d * .95, 66) if name in (2, 3) else None); (s.note(ha, P(n) - 12, T + t, d, 54) if name == 3 else None)
            for b, ch in enumerate(chords.split()):
                two = ch.split('/'); t = T + b * 4
                for half in range(2):
                    root, tri = CH[two[half % len(two)]]; h = t + half * 2
                    s.note(ba, root, h, .7, 94); s.note(ba, root + 7 if root < 47 else root - 5, h + 1, .4, 72); s.note(ba, root, h + 1.5, .4, 78)
                    for off, v in ((0, 62), (.75, 50), (1.5, 58)):
                        for k, n in enumerate(tri): s.note(ny, n, h + off + k * .02, .4, v)
                    s.note(piz, tri[2] + 12, h + .5, .3, 60); s.note(piz, tri[1] + 12, h + 1.25, .3, 54)
                    if name in (1, 3):
                        for n in tri: s.note(st, n + 12, h, 2, 44)
                for k in range(16): s.drum(70, t + k * .25, (48, 22, 36, 26)[k % 4])
                for o, n, v in ((0, 64, 62), (.75, 63, 44), (1.5, 63, 58), (2, 64, 54), (2.5, 62, 44), (3, 63, 58), (3.5, 63, 40)): s.drum(n, t + o, v)
                s.drum(36, t, 66); s.drum(36, t + 2, 54); s.drum(81, t + 3.5, 26)
            T += 32
    return s, T / 2
def palace_tune(): # the level's hook, slow, for harp, strings and oboe
    s = Song(76); ha, st, ob, ce, ba, ho = s.chan(HARP, 96, 50, 80), s.chan(STRINGS, 66, 72, 80), s.chan(OBOE, 72, 74, 70), s.chan(CELESTA, 80, 84, 80), s.chan(BASS, 70, 64, 30), s.chan(HORN, 60, 48, 80); T = 0
    for lap in range(2):
        for k, (mel, chords) in enumerate(((A1, 'C G Am F C F Dm/G C'), (B1, 'Am Em F C Am E7 F G'))):
            for n, t, d in line(mel)[0]: s.note(ce if k == 0 else ob, n, T + t, d, 84); (s.note(ob, P(n) - 12, T + t, d, 44) if k == 0 else None)
            for b, ch in enumerate(chords.split()):
                two = ch.split('/'); t = T + b * 4
                for half in range(2):
                    root, tri = CH[two[half % len(two)]]; h = t + half * 2
                    for q, n in enumerate((root, tri[0], tri[1], tri[2])): s.note(ha, n, h + q * .5, 1.4, 66 - q * 3)
                    for n in tri: s.note(st, n, h, 2, 52)
                    s.note(ba, root, h, 1.8, 60); s.note(ho, tri[0], h, 2, 40)
            T += 32
    return s, T / 2
def loop(song, beats, name, level, rate='88k'):
    x = render(song, name); n = round(beats * 60 / song.bpm * SR); e = round(.25 * SR); y = x[n - e:2 * n + e].copy(); y[-e:] = y[e:2 * e] # the second time round already carries the first one's echo; a little of the loop at each end hides the seam
    y *= level / np.sqrt((y ** 2).mean()); over = np.abs(y).max(); y = np.tanh(y * 1.05) if over > .95 else y; mp3(y, name, rate); print(name, f'{n / SR:.4f}s peak {np.abs(y).max():.2f} join {np.abs(y[0] - y[-1]).max():.3f}')

# ---- effects: one file, cut up by effects.json --------------------------------------------------
def fx():
    rng = np.random.default_rng(4); clips = {}
    def play(name, secs, build, room=.35): s = Song(120); build(s); x = render(s, 'fx_' + name, 1.0, room, .3); n = int(secs * SR); x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n].mean(1); clips[name] = x
    def noise(secs, lo, hi, shape): # swept band of air
        n = int(secs * SR); f = np.fft.rfftfreq(n, 1 / SR); y = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) * np.exp(-((np.log2(np.maximum(f, 20)) - np.log2((lo * hi) ** .5)) / (np.log2(hi / lo) / 2)) ** 2), n); return y / np.abs(y).max() * shape(np.linspace(0, 1, n))
    def add(name, y, at=0., g=1.): a = int(at * SR); c = clips[name]; m = min(len(y), len(c) - a); c[a:a + m] += y[:m] * g * max(.05, np.abs(c).max())
    SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36]; SG = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24, 26, 29, 31, 33, 36] # C's five notes from C and from G: they fit over every tune
    for k in range(10): # each link of a chain climbs a step
        def b(s, k=k):
            m, c, p = s.chan(MARIMBA, 118), s.chan(CELESTA, 92), s.chan(PIZZ, 100)
            for j, o in enumerate((0, 2, 4)): s.note(m, 67 + SG[k + o], j * .07, .5, 112 - j * 6); s.note(c, 79 + SG[k + o], j * .07 + .02, .8, 80)
            s.note(p, 55 + SG[k] % 12, 0, .4, 104)
        play(f'match{k}', .75, b)
    for k in range(5):
        def b(s, k=k):
            h, g = s.chan(HARP, 118), s.chan(GLOCK, 78)
            for j in range(6): s.note(h, 60 + SC[j + k], j * .07, 1, 100 + j * 3)
            s.note(g, 84 + SC[k], .42, 1.4, 88); s.note(g, 84 + SC[k + 2], .5, 1.4, 80)
        play(f'made{k}', 1.1, b, .5)
    for k in range(8): play(f'goal{k}', .45, lambda s, k=k: (s.note(s.chan(GLOCK, 84), 79 + SG[k], 0, .6, 84), s.note(s.chan(CELESTA, 80), 79 + SG[k], 0, .5, 76)))
    play('goalDone', 1.3, lambda s: [s.note(s.chan(HARP, 116), n, j * .11, 1.2, 108) for j, n in enumerate((72, 76, 79, 84))] + [s.note(s.chan(GLOCK, 84), n + 12, j * .11, 1.2, 82) for j, n in enumerate((72, 76, 79, 84))], .5)
    def boom(big):
        def b(s):
            t = s.chan(TIMP, 127); s.note(t, 36 if big else 41, 0, 1.5, 127); s.drum(36, 0, 127); s.drum(41, 0, 118); s.drum(49 if big else 55, .01, 92 if big else 64)
            if big:
                for pr, ns in ((TRUMPET, (72, 76, 79)), (HORN, (60, 64, 67)), (STRINGS, (48, 60, 72))):
                    for n in ns: s.note(s.chan(pr, 96), n, .04, 1.3, 104)
        return b
    play('box', 1.0, boom(0)); play('combo', 1.9, boom(1), .6)
    for n, secs, g in (('box', .6, .7), ('combo', 1.1, .6)): add(n, noise(secs, 60, 900, lambda u: np.exp(-6 * u)), 0, g); add(n, noise(.5, 2500, 9000, lambda u: np.exp(-5 * u) * (rng.random(len(u)) > .985).astype(float) * 6), .12, .35)
    play('lance', .75, lambda s: [s.note(s.chan(TRUMPET, 92), 67 + 7 * j, j * .08, .16, 96) for j in range(2)]); add('lance', noise(.6, 700, 6000, lambda u: np.sin(np.pi * u ** .5) ** 2), 0, .9)
    play('orb', 1.9, lambda s: [s.note(s.chan(HARP, 118), 48 + SC[j % 5] + 12 * (j // 5), j * .055, 1.4, 82 + j) for j in range(20)] + [s.note(s.chan(CHOIR, 88), n, .2, 2.4, 92) for n in (72, 76, 79, 84)] + [s.note(s.chan(GLOCK, 78), 96, 1.1, 1.5, 90)], .7)
    play('dove', .8, lambda s: [s.note(s.chan(FLUTE, 104), n, j * .1, .14 if j < 3 else .5, 96) for j, n in enumerate((79, 83, 86, 91))])
    for k in range(5): add('dove', noise(.07, 500, 2600, lambda u: np.sin(np.pi * u)), k * .07, .5)
    play('star', 1.4, lambda s: [s.note(s.chan(CELESTA, 116), n, j * .1, 1.2, 104) for j, n in enumerate((84, 88, 91, 96))] + [s.note(s.chan(GLOCK, 90), 96, .32, 1.6, 94)], .5)
    play('start', 1.4, lambda s: [s.note(s.chan(PIZZ, 118), n, j * .2, .4, 112) for j, n in enumerate((60, 64, 67, 72))] + [s.note(s.chan(MARIMBA, 110), n + 12, j * .2, .5, 104) for j, n in enumerate((60, 64, 67, 72))], .4)
    def win(s):
        for n, t, d in line("G5:.33 G5:.33 G5:.34 C6:1 G5:.5 C6:.5 E6:1 D6:.5 E6:.5 G6:2.5")[0]: s.note(s.chan(TRUMPET, 104, 54), n, t, d, 108); s.note(s.chan(FLUTE, 84, 74), P(n) + 12, t, d, 84); s.note(s.chan(GLOCK, 70, 84), P(n) + 12, t, d, 84)
        for t, d, ch in ((1, 2, 'C'), (3, 1, 'C'), (4, 1, 'G'), (5, 2.5, 'C')):
            for n in CH[ch][1]: s.note(s.chan(HORN, 92, 44), n, t, d, 96); s.note(s.chan(STRINGS, 88, 70), n + 12, t, d, 88)
            s.note(s.chan(TIMP, 120), CH[ch][0] - (12 if CH[ch][0] > 45 else 0), t, 1, 116); s.drum(49, t, 70)
        for k in range(12): s.note(s.chan(HARP, 100, 90), 60 + SC[k % 5] + 12 * (k // 5), 5 + k * .1, 1.2, 84)
    play('win', 4.6, win, .6)
    play('lose', 1.9, lambda s: [s.note(s.chan(CLARINET, 112), n, j * .42, .4 if j < 3 else 1, 100) for j, n in enumerate((67, 65, 64, 60))] + [s.note(s.chan(PIZZ, 108), n - 12, j * .42, .4, 96) for j, n in enumerate((67, 65, 64, 60))])
    play('restore', 2.4, lambda s: [s.drum(77 if j % 2 else 76, j * .22, 100) for j in range(5)] + [s.note(s.chan(HARP, 118), 60 + SC[j % 5] + 12 * (j // 5), 1.2 + j * .07, 1.5, 88 + j * 2) for j in range(14)] + [s.note(s.chan(STRINGS, 92), n, 1.3, 2.4, 88) for n in (60, 64, 67, 72)], .6)
    play('pearl', 1.0, lambda s: [s.note(s.chan(VIBES, 118), n, j * .13, 1, 102) for j, n in enumerate((84, 88, 96))], .5)
    play('swap', .22, lambda s: s.note(s.chan(PIZZ, 100), 67, 0, .2, 88)); add('swap', noise(.16, 900, 3600, lambda u: np.sin(np.pi * u)), 0, .8)
    play('nope', .4, lambda s: [s.note(s.chan(BASSOON, 110), n, j * .22, .2, 100) for j, n in enumerate((53, 50))])
    LOUD = {'match': .5, 'made': .5, 'goal': .3, 'swap': .28, 'nope': .4, 'combo': .95, 'box': .85, 'win': .8, 'orb': .75, 'lance': .65}
    out, cut, t = [], {}, 0
    for n, x in clips.items():
        x = x * (next((v for k, v in LOUD.items() if n.startswith(k)), .6) if n != 'goalDone' else .6) / max(1e-6, np.abs(x).max()); f = min(len(x), int(.06 * SR)); x[-f:] *= np.linspace(1, 0, f); gap = np.zeros(int(.06 * SR)); cut[n] = [round(t / SR * 1000), round(len(x) / SR * 1000)]; out += [x, gap]; t += len(x) + len(gap)
    mp3(np.concatenate(out)[:, None], 'effects', '96k'); json.dump(cut, open(os.path.join(OUT, 'effects.json'), 'w')); print('effects', f'{t / SR:.1f}s', len(cut))
for f, name, level in ((level_tune, 'level', .16), (tide_tune, 'shore', .16), (palace_tune, 'palace', .13)): loop(*f(), name, level)
fx()
