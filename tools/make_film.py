"""Turns the frames recorded by FilmTest into a video with sound.

    GEODE_FILM=1 ./gradlew :app:testDebugUnitTest --tests '*FilmTest*'
    python tools/make_film.py out.mp4      (needs numpy and ffmpeg)
"""
import pathlib, subprocess, sys
import numpy as np

root = pathlib.Path(__file__).parent.parent / "app"
film, raw, SR = root / "build/film", root / "src/main/res/raw", 44100
load = lambda n: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(raw / f"{n}.ogg"), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, "<f4")
count = len(list(film.glob("*.jpg")))
mix, cache = np.zeros(int((count / 30 + 5) * SR)), {}
for line in (film / "sounds.txt").read_text().splitlines():
    at, name, gain = line.split()
    s = cache.setdefault(name, None)
    if s is None: s = cache[name] = load(name)
    i = int(float(at) * SR); mix[i:i + len(s)] += s * float(gain) * .7
mix = np.tanh(mix[:int(count / 30 * SR)])
subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", "30", "-i", str(film / "%04d.jpg"), "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", sys.argv[1]], input=mix.astype("<f4").tobytes(), check=True)
