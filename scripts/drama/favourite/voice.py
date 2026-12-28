"""The spoken lines, made with Kokoro (free, Apache 2.0): python3 voice.py <kokoro.onnx> <voices.bin>
Writes voice/<line>.wav, and voice.json with how long each is and how open the mouth is in every picture (25 a second)."""
import json, os, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro(*sys.argv[1:3]); here = os.path.dirname(os.path.abspath(__file__))
# who: voice, how much smaller the body is than the voice's own, pace
WHO = {"human": ("bf_emma", 1.0, 0.84), "luna": ("bf_lily", 1.22, 0.8), "floss": ("af_nicole", 1.2, 0.86)}
# "[" marks words that are said only to give the line a natural start or end, and cut away afterwards.
LINES = {"home": ("human", "We're home."), "little": ("human", "There you go, little one."), "waited": ("luna", "I waited up."), "come": ("human", "Come here, you."),
         "song": ("luna", "That's our song."), "worry": ("floss", "Don't worry."), "long": ("floss", "I won't be here long.")}
out = {}
for name, (who, text) in LINES.items():
    v, small, pace = WHO[who]
    a, sr = k.create(text, voice=v, speed=pace / small, lang="en-gb" if v[0] == "b" else "en-us")
    n = int(len(a) / small); a = np.interp(np.arange(n) * small, np.arange(len(a)), a)
    loud = np.convolve(np.abs(a), np.ones(480) / 480, "same"); on = np.where(loud > loud.max() * 0.03)[0]
    a = a[max(0, on[0] - 600): on[-1] + 2400]; a[:200] *= np.linspace(0, 1, 200); a[-1200:] *= np.linspace(1, 0, 1200)
    act = a[np.abs(a) > 0.02 * np.abs(a).max()]; a = a * 0.12 / np.sqrt((act ** 2).mean())
    step = sr // 25; e = np.array([np.sqrt((a[i:i + step] ** 2).mean()) for i in range(0, len(a), step)]); e /= e.max()
    sf.write(f"{here}/voice/{name}.wav", a.astype("float32"), sr, subtype="PCM_16")
    out[name] = {"who": who, "text": text, "long": round(len(a) / sr, 2), "open": [round(float(x), 2) for x in e]}
    print(name, out[name]["long"])
json.dump(out, open(f"{here}/voice.json", "w"))
