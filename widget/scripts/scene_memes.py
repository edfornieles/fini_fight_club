"""Puts filmed Finiboos (stickers/filmed/c-*.webp) into painted places (stickers/scenes/*.jpg) and tells a joke in a few shots. Needs Pillow.
   python3 widget/scripts/scene_memes.py <folder for the results> [id,id] [en,es,pt]
The jokes are in widget/stickers/scene-memes.json. Places are 0 to 1 across the picture; an actor's `at` is where its feet stand, `tall` its height."""
import json, sys
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent.parent
FONT, S, OUT, FPS = HERE.parent / "api/_lib/Fredoka-SemiBold.ttf", 960, 540, 12.5
to = Path(sys.argv[1]); to.mkdir(parents=True, exist_ok=True)
only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 and sys.argv[2] else None
tongues = sys.argv[3].split(",") if len(sys.argv) > 3 else ["en", "es", "pt"]
font = lru_cache(None)(lambda px: ImageFont.truetype(str(FONT), px))


@lru_cache(None)
def film(name):
    im, out = Image.open(HERE / f"stickers/filmed/{name}.webp"), []
    for i in range(im.n_frames): im.seek(i); out.append(im.convert("RGBA"))
    boxes = [f.getchannel("A").getbbox() for f in out]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    return [f.crop(box) for f in out]


place = lru_cache(None)(lambda name: Image.open(HERE / f"stickers/scenes/{name}.jpg").convert("RGB"))


def fit(d, text, wide, most):
    px = most
    while max(d.textlength(l, font(px)) for l in text.split("\n")) > wide: px -= 2
    return px


def caption(im, text, where):
    d = ImageDraw.Draw(im); px = fit(d, text, S - 90, 78); step = int(px * 1.12); lines = text.split("\n")
    top = 38 if where == "top" else S - 44 - step * len(lines)
    for i, l in enumerate(lines): d.text((S / 2, top + i * step), l, "white", font(px), anchor="ma", stroke_width=max(6, px // 10), stroke_fill="#22183f")


def bubble(im, text, tip, mid):
    d = ImageDraw.Draw(im); px = fit(d, text, S * .74, 62); step = int(px * 1.14); lines = text.split("\n")
    w, h = max(d.textlength(l, font(px)) for l in lines) + 72, step * len(lines) + 44
    cx = min(max(mid[0] * S, w / 2 + 24), S - w / 2 - 24); top = max(24, mid[1] * S - h / 2); x, y = tip[0] * S, tip[1] * S
    foot = min(max(x, cx - w / 2 + 60), cx + w / 2 - 60)
    for grow, colour in ((7, "#22183f"), (0, "white")):
        d.polygon([(foot - 24 - grow, top + h - 12), (foot + 24 + grow, top + h - 12), (x, y + grow * 1.6)], fill=colour)
        d.rounded_rectangle((cx - w / 2 - grow, top - grow, cx + w / 2 + grow, top + h + grow), 40, fill=colour)
    d.polygon([(foot - 24, top + h - 12), (foot + 24, top + h - 12), (x, y)], fill="white")
    for i, l in enumerate(lines): d.text((cx, top + 20 + i * step), l, "#22183f", font(px), anchor="ma")


def rocket(im, u):
    """A small gold rocket curling away into the sky, with its smoke."""
    way = lambda v: (S * (.42 + .42 * v), S * (.60 - .52 * v ** .8))
    puffs = Image.new("RGBA", im.size); d = ImageDraw.Draw(puffs)
    for i in range(26):
        v = u * i / 26; x, y = way(v); r = 9 + (u - v) * 34 + (i % 3) * 3; d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 240, 250, int(225 * max(.15, 1 - (u - v) * .8))))
    im.alpha_composite(puffs.filter(ImageFilter.GaussianBlur(3)))
    big, x, y = Image.new("RGBA", (480, 480)), *way(u); d = ImageDraw.Draw(big)
    d.polygon([(175, 300), (110, 400), (200, 370)], fill="#ff5f9e"); d.polygon([(305, 300), (370, 400), (280, 370)], fill="#ff5f9e")
    d.polygon([(205, 370), (240, 460), (275, 370)], fill="#ff9d3a"); d.ellipse((170, 40, 310, 390), fill="#f5bd35"); d.ellipse((190, 60, 236, 360), fill="#ffe08a"); d.ellipse((205, 145, 275, 215), fill="#7fd4ff", outline="#fff6dc", width=10)
    size = round(150 - 70 * u); pic = big.rotate(-32 - 14 * u, Image.BICUBIC).resize((size, size), Image.LANCZOS); im.alpha_composite(*_in(pic, round(x - size / 2), round(y - size / 2)))


def shot(s, words, t, whole):
    u = t / s["secs"]; e = u * u * (3 - 2 * u)
    a, b = s.get("look", [.5, .5, 1]), s.get("to", s.get("look", [.5, .5, 1]))
    x, y, z = (p + (q - p) * e for p, q in zip(a, b))
    big = S * z; ox, oy = min(max(x * big - S / 2, 0), big - S), min(max(y * big - S / 2, 0), big - S)
    im = place(s["place"]).resize((S, S), Image.LANCZOS, box=(ox / big * 768, oy / big * 768, (ox + S) / big * 768, (oy + S) / big * 768)).convert("RGBA")
    if s.get("dark"): im = Image.blend(im, Image.new("RGBA", im.size, "#1a1030"), s["dark"])
    if s.get("rocket"): rocket(im, u)
    light = s.get("light")  # the colour of the room falls on them too
    for who in s["who"]:
        p, q = who["at"], who.get("goes", who["at"]); f = film(who["film"]); px, py = p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e
        pic = f[int((whole + who.get("late", 0)) * 15) % len(f)]; tall = who["tall"] * S * z; size = (max(1, round(pic.width * tall / f[0].height)), round(tall))
        pic = pic.resize(size, Image.LANCZOS)
        if light: pic = Image.merge("RGBA", [c.point([int(v * k) for v in range(256)]) for c, k in zip(pic.split(), light)] + [pic.getchannel("A")])
        left, top = round(px * big - ox - size[0] / 2), round(py * big - oy - size[1])
        if who.get("flip"): pic = pic.transpose(Image.FLIP_LEFT_RIGHT)
        if who.get("shade", True):
            sw, sh = int(size[0] * .62), max(8, int(size[0] * .13)); sh_im = Image.new("RGBA", (sw + 40, sh + 40)); ImageDraw.Draw(sh_im).ellipse((20, 20, sw + 20, sh + 20), fill=(20, 10, 50, 120))
            sh_im = sh_im.filter(ImageFilter.GaussianBlur(9)); im.alpha_composite(*_in(sh_im, round(px * big - ox - sw / 2 - 20), round(py * big - oy - sh / 2 - 24)))
        im.alpha_composite(*_in(pic, left, top))
    if words.get("says"): bubble(im, words["says"], s["tip"], s["mid"])
    for where in ("top", "bottom"):
        if words.get(where): caption(im, words[where], where)
    return im.convert("RGB").resize((OUT, OUT), Image.LANCZOS)


def _in(pic, x, y):
    """Pillow won't paste from outside the picture."""
    cut = (max(0, -x), max(0, -y), min(pic.width, S - x), min(pic.height, S - y))
    return (pic.crop(cut), (max(0, x), max(0, y))) if cut[2] > cut[0] and cut[3] > cut[1] else (Image.new("RGBA", (1, 1)), (0, 0))


for joke in json.loads((HERE / "stickers/scene-memes.json").read_text()):
    if only and joke["id"] not in only: continue
    for g in tongues:
        frames, whole = [], 0.0
        for s in joke["shots"]:
            n = round(s["secs"] * FPS)
            for i in range(n): frames.append(shot(s, s.get("words", {}).get(g, {}), i / FPS, whole)); whole += 1 / FPS
        name = joke["id"] + ("" if g == "en" else f"-{g}")
        sheet = Image.new("RGB", (180 * 8, 180 * -(-len(frames[::3]) // 8)))
        for i, f in enumerate(frames[::3]): sheet.paste(f.resize((180, 180)), (i % 8 * 180, i // 8 * 180))
        palette = sheet.quantize(255, method=Image.MEDIANCUT, dither=0, kmeans=2)
        out = [f.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG) for f in frames]
        out[0].save(to / f"{name}.gif", save_all=True, append_images=out[1:], duration=80, loop=0, optimize=False)
        at, stills = 0.0, []
        for s in joke["shots"]: stills.append(frames[min(len(frames) - 1, int((at + s["secs"] * .6) * FPS))]); at += s["secs"]
        strip = Image.new("RGB", (OUT * len(stills), OUT))
        for i, f in enumerate(stills): strip.paste(f, (i * OUT, 0))
        strip.save(to / f"{name}.png")
        print(name, len(frames), "frames", f"{whole:.1f}s", (to / f"{name}.gif").stat().st_size // 1024, "KB")
