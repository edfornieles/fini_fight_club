"""Puts the episode together: python3 cut.py <folder with 00.mp4, 01.mp4 …> <sound.wav> <sound.json> <fredoka.ttf> <out.mp4>
Joins the shots, puts the words on (each word lights up as it's said), and adds the card at the end."""
import json, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src, wav, script, font, out = sys.argv[1:6]
S = json.load(open(script)); W, H, FPS = 1080, 1920, S["fps"]
def F(size, weight=700):
    f = ImageFont.truetype(font, size)
    try: f.set_variation_by_axes([weight] if len(f.get_variation_axes()) == 1 else [weight, 100])
    except Exception: pass
    return f
BIG, NAME = F(92), F(44, 600)
SHOUT = F(210)

def layout(line):
    """Words in lines no wider than the part of the screen that TikTok's buttons leave free."""
    rows, row = [], []
    for w, t in line["words"]:
        if row and BIG.getlength(" ".join([x for x, _ in row] + [w])) > 800: rows.append(row); row = []
        row.append((w, t))
    return rows + [row]
def words(line, now):
    im = Image.new("RGBA", (W, 520), (0, 0, 0, 0)); d = ImageDraw.Draw(im); y = 70
    shout = len(line["words"]) == 1 and line["words"][0][0] in ("SHOP.", "BOUGHT.")
    if shout:
        w = line["words"][0][0]; k = 1 + 0.5 * max(0, 1 - now / 0.1); f = F(int((210 if w == "SHOP." else 190) * k))
        d.text((W / 2, 230), w, font=f, anchor="mm", fill="#fff6e6", stroke_width=20, stroke_fill="#7d0f1e"); return im
    n = line["name"]; wide = NAME.getlength(n) + 44; cx = 500
    d.rounded_rectangle((cx - wide / 2, 0, cx + wide / 2, 58), 29, fill=line["colour"]); d.text((cx, 28), n, font=NAME, anchor="mm", fill="#1c1220")
    for row in layout(line):
        x = cx - BIG.getlength(" ".join(w for w, _ in row)) / 2
        for w, t in row:
            said = now >= t - 0.04; up = -10 * max(0, 1 - (now - t) / 0.12) if said else 0
            if said: d.text((x, y + up), w, font=BIG, fill="#ffffff", stroke_width=11, stroke_fill="#1c1220")
            x += BIG.getlength(w + " ")
        y += 104
    return im
toast = Image.open("public/cards/1029.webp").convert("RGBA"); toast = toast.resize((round(toast.width * 1.1), round(toast.height * 1.1)), Image.LANCZOS) if toast.height > 500 else toast
def card(now):
    im = Image.new("RGB", (W, H), "#120c18"); d = ImageDraw.Draw(im)
    if now < 1.35: return im
    k = min(1, (now - 1.35) / 0.12)
    d.text((W / 2, 500), "WHO IS IT?", font=F(int(170 * (1.25 - 0.25 * k))), anchor="mm", fill="#ffd23f")
    if now > 1.9:
        im.paste(toast, (W // 2 - toast.width // 2, 1200), toast)
        d.text((W / 2, 700), "Toast is still up.", font=F(80, 600), anchor="mm", fill="#fff6e6"); d.text((W / 2, 800), "Go and ask.", font=F(80, 600), anchor="mm", fill="#fff6e6")
    if now > 2.4:
        f = F(100); w = f.getlength("fini.boo") + 130; d.rounded_rectangle((W / 2 - w / 2, 930, W / 2 + w / 2, 1100), 85, fill="#ff5fa2"); d.text((W / 2, 1013), "fini.boo", font=f, anchor="mm", fill="#ffffff")
    return im
title = Image.new("RGBA", (W, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(title)
d.text((W / 2, 150), "CRUMBS", font=SHOUT, anchor="mm", fill="#ffd23f", stroke_width=18, stroke_fill="#1c1220")
d.text((W / 2, 272), "episode 1", font=F(50, 600), anchor="mm", fill="#ffffff", stroke_width=7, stroke_fill="#1c1220")
# Darker at the edges, drawn once and used on every picture.
yy, xx = np.mgrid[0:H:8, 0:W:8]; v = 1 - 0.42 * np.clip(np.hypot((xx - W / 2) / W, (yy - H * 0.47) / H * 0.95) * 1.5 - 0.35, 0, 1)
edge = Image.fromarray((v * 255).astype("uint8")).resize((W, H), Image.BICUBIC); edge = Image.merge("RGB", [edge] * 3)
from PIL import ImageChops
red = Image.new("RGB", (W, H), "#ff8f86")

enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav, "-af", "volume=13dB,alimiter=limit=0.7:level=false:attack=2:release=60", "-ar", "48000",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out], stdin=subprocess.PIPE)
frame = 0
for i, s in enumerate(S["shots"]):
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", f"{src}/{i:02d}.mp4", "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE); k = 0
    end = round((s["start"] + s["long"]) * FPS)
    while frame < end:
        raw = dec.stdout.read(W * H * 3)
        if len(raw) < W * H * 3: raw = last
        last = raw; t = k / FPS
        if frame / FPS >= S["cut"]: im = card(frame / FPS - S["cut"])
        else:
            im = ImageChops.multiply(Image.frombytes("RGB", (W, H), raw), edge)
            if s.get("tint"): im = ImageChops.multiply(im, red)
            for l in s["lines"]:
                if l["at"] - 0.04 <= t < l["at"] + l["long"] + 0.35 and not any(o is not l and o["at"] > l["at"] and t >= o["at"] - 0.04 for o in s["lines"]):
                    c = words(l, t - l["at"]); im.paste(c, (0, 1270), c)
            if s["name"] == "gasp": im.paste(title, (0, 250), title)
        enc.stdin.write(im.tobytes()); frame += 1; k += 1
    dec.stdout.close(); dec.wait()
while frame < S["end"] * FPS: enc.stdin.write(card(frame / FPS - S["cut"]).tobytes()); frame += 1
enc.stdin.close(); enc.wait(); print(frame, "pictures")
