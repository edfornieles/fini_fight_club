"""Puts a filmed sticker without its words (filmed/<from>.bare.webp) into a captioned picture. Needs Pillow.
   python3 widget/scripts/memes.py <folder for the results> [id,id]
Makes a moving <id>.gif and a still <id>.png for every line in widget/stickers/memes.json, and <id>-es, <id>-pt."""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent.parent
FONT, S = HERE.parent / "api/_lib/Fredoka-SemiBold.ttf", 1080
to = Path(sys.argv[1]); to.mkdir(parents=True, exist_ok=True)
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def words(d, text, y, most):
    """Centred, as big as fits. `y` is the top, or measured up from the bottom when negative."""
    px = most
    while max(d.textbbox((0, 0), l, ImageFont.truetype(str(FONT), px))[2] for l in text.split("\n")) > S - 110: px -= 2
    font, lines, step = ImageFont.truetype(str(FONT), px), text.split("\n"), int(px * 1.12)
    top = y if y >= 0 else S + y - step * len(lines)
    for i, l in enumerate(lines): d.text((S / 2, top + i * step), l, "white", font, anchor="ma", stroke_width=max(5, px // 12), stroke_fill="#22183f")


only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
every = [m for it in json.loads((HERE / "stickers/memes.json").read_text()) for m in [it, *({**it, **t, "id": f"{it['id']}-{g}"} for g, t in it.get("also", {}).items())] if not only or it["id"] in only]
for it in every:
    src = HERE / f"stickers/filmed/{it['from']}.bare.webp"
    if not src.exists(): print(it["id"], "has no film yet"); continue
    a, b = map(rgb, it["sky"])
    back = Image.new("RGB", (1, S))
    for y in range(S): back.putpixel((0, y), tuple(round(p + (q - p) * y / S) for p, q in zip(a, b)))
    back = back.resize((S, S)); d = ImageDraw.Draw(back); pick = random.Random(it["id"])
    if it.get("stars"):
        for _ in range(70):
            x, y, r = pick.random() * S, pick.random() * S, pick.choice([2, 2, 3, 5]); d.ellipse((x - r, y - r, x + r, y + r), fill="#fff3c4")
    top = Image.new("RGBA", (S, S)); d = ImageDraw.Draw(top)
    words(d, it["top"], 46, 92); words(d, it["bottom"], -58, 112)
    im, frames, times = Image.open(src), [], []
    for i in range(im.n_frames):
        im.seek(i); f = im.convert("RGBA").resize((640, 640), Image.LANCZOS)
        page = back.copy(); page.paste(f, ((S - 640) // 2, 232), f); page.paste(top, (0, 0), top)
        if i == 0: page.save(to / f"{it['id']}.png")
        frames.append(page.resize((600, 600), Image.LANCZOS)); times.append(im.info["duration"])
    palette = frames[0].quantize(256, method=Image.MEDIANCUT, dither=0, kmeans=2)
    out = [f.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG) for f in frames]
    out[0].save(to / f"{it['id']}.gif", save_all=True, append_images=out[1:], duration=times, loop=0, optimize=False)
    print(it["id"], len(out), "frames", (to / f"{it['id']}.gif").stat().st_size // 1024, "KB")
