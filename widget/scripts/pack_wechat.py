"""Turns the frames from `stickers.mjs 0/1 plain` into a WeChat pack. Needs Pillow, numpy and gifsicle.
   python3 widget/scripts/pack_wechat.py
Writes widget/stickers/out/wechat/. Which stickers, and in what order: widget/stickers/wechat.json.
The sizes are the strictest found in WeChat's own guide (sticker.weixin.qq.com, guide_make_real.pdf) and in newer guides by people who published:
24 moving GIFs of 240x240 under 500 KB, see-through with a thin white edge; a 120x120 still of each under 50 KB; and, all without a white edge,
a 240x240 cover under 80 KB, a 50x50 icon under 30 KB, a 750x400 banner with no words under 80 KB, a 640x640 profile picture, a 750x400 profile banner under 80 KB."""
import io, json, shutil, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent.parent / "stickers"
FRAMES, OUT = HERE / "out" / "plain", HERE / "out" / "wechat"
STEP, MOST = 7, 490 * 1000  # hundredths of a second for each frame
picks = json.loads((HERE / "wechat.json").read_text())
shutil.rmtree(OUT, ignore_errors=True)
for d in ("stickers", "thumbnails", "profile"): (OUT / d).mkdir(parents=True)


def moving(n, id):
    """One palette for the whole GIF, made only from what shows; softer and with fewer colours until it fits."""
    frames = [Image.open(f).convert("RGBA").resize((240, 240), Image.LANCZOS) for f in sorted((FRAMES / id).glob("sticker-*.png"))]
    flat = []
    for f in frames:
        on_white = Image.new("RGBA", f.size, "white")
        on_white.alpha_composite(f)
        flat.append((on_white.convert("RGB"), f.getchannel("A").point(lambda v: 255 if v >= 128 else 0)))
    file = OUT / "stickers" / f"{n:02d}.gif"
    for colours, lossy in ((255, 0), (255, 20), (200, 30), (160, 40), (128, 60), (96, 80), (64, 100)):
        sheet = Image.new("RGB", (240 * 8, 240 * ((len(flat) + 7) // 8)), "white")
        for i, (f, a) in enumerate(flat): sheet.paste(f, (i % 8 * 240, i // 8 * 240), a)
        palette = sheet.quantize(colours, method=Image.MEDIANCUT, dither=0, kmeans=2)
        made = []
        for f, a in flat:
            q = f.quantize(palette=palette, dither=Image.Dither.NONE if lossy > 60 else Image.Dither.FLOYDSTEINBERG)
            q.paste(255, (0, 0), a.point(lambda v: 255 - v))
            made.append(q)
        b = io.BytesIO()
        made[0].save(b, "GIF", save_all=True, append_images=made[1:], duration=STEP * 10, loop=0, transparency=255, disposal=2, optimize=False)
        small = subprocess.run(["gifsicle", "-O3", "--no-warnings", *([f"--lossy={lossy}"] if lossy else [])], input=b.getvalue(), capture_output=True, check=True).stdout
        if len(small) <= MOST: break
    else: raise SystemExit(f"{id} won't fit")
    file.write_bytes(small)
    return f"{n:02d} {id}: {len(frames)} frames, {colours} colours, lossy {lossy}, {len(small) // 1000} KB"


def bare(id, tight=True):
    im = Image.open(FRAMES / id / "bare-000.png").convert("RGBA")
    return im.crop(im.getbbox()) if tight else im


def within(im, w, h):
    k = min(w / im.width, h / im.height)
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


def centred(im, w, h, room=0):
    page, im = Image.new("RGBA", (w, h)), within(im, w - room * 2, h - room * 2)
    page.alpha_composite(im, ((w - im.width) // 2, (h - im.height) // 2))
    return page


def png(im, file, most):
    im.save(file, optimize=True)
    if file.stat().st_size > most: im.quantize(255, method=Image.FASTOCTREE).save(file, optimize=True)
    assert file.stat().st_size <= most, file


def jpg(im, file, most=80_000):
    for q in range(94, 40, -3):
        im.convert("RGB").save(file, quality=q, optimize=True, subsampling=0)
        if file.stat().st_size <= most: return
    raise SystemExit(f"{file} won't fit")


def scene(w, h, sky, hill, cast):
    """A line of them on a hill. Each is (who, middle across, feet down, how tall), back to front, as parts of the picture."""
    S = 2
    page = Image.new("RGBA", (w * S, h * S), sky)
    d = ImageDraw.Draw(page)
    for x, y, r in ((0.14, 0.2, 0.1), (0.2, 0.17, 0.13), (0.27, 0.21, 0.09), (0.74, 0.14, 0.09), (0.8, 0.11, 0.12), (0.87, 0.15, 0.08)):
        d.ellipse([(x * w - r * h) * S, (y * h - r * h * 0.62) * S, (x * w + r * h) * S, (y * h + r * h * 0.62) * S], fill="#fff4fb")
    d.ellipse([-0.25 * w * S, 0.72 * h * S, 1.25 * w * S, 2.1 * h * S], fill=hill)
    for id, x, y, tall in cast:
        im = bare(id)
        im = im.resize((round(im.width * tall * h * S / im.height), round(tall * h * S)), Image.LANCZOS)
        rx = im.width * 0.3
        shade = Image.new("RGBA", page.size)
        ImageDraw.Draw(shade).ellipse([x * w * S - rx, y * h * S - 9 * S, x * w * S + rx, y * h * S + 7 * S], fill=(40, 20, 90, 46))
        page.alpha_composite(shade)
        page.alpha_composite(im, (round(x * w * S - im.width / 2), round(y * h * S - im.height)))
    return page.resize((w, h), Image.LANCZOS)


if __name__ == "__main__":
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda p: moving(p[0] + 1, p[1]["id"]), enumerate(picks)): print(line)
    for n, p in enumerate(picks, 1): png(bare(p["id"], False).resize((120, 120), Image.LANCZOS), OUT / "thumbnails" / f"{n:02d}.png", 50_000)
    png(centred(bare("hi"), 240, 240, 4), OUT / "cover.png", 80_000)
    scout = bare("goon")  # the roundest head, so it still reads when it is tiny
    head = scout.crop((0, 0, scout.width, round(scout.height * 0.575)))
    png(centred(head.crop(head.getbbox()), 50, 50), OUT / "icon.png", 30_000)
    jpg(scene(750, 400, "#ff9fc4", "#8d6bf2", [("goon", 0.12, 0.86, 0.6), ("nope", 0.88, 0.87, 0.62), ("okay", 0.31, 0.92, 0.66), ("morning", 0.69, 0.92, 0.66), ("hi", 0.5, 0.96, 0.8)]), OUT / "banner.jpg")
    jpg(scene(750, 400, "#8ec9ff", "#ffcf5a", [("haha", 0.13, 0.87, 0.62), ("nope", 0.88, 0.88, 0.62), ("morning", 0.32, 0.92, 0.66), ("goon", 0.7, 0.92, 0.64), ("okay", 0.5, 0.96, 0.76)]), OUT / "profile" / "banner.jpg")
    face, pip = Image.new("RGBA", (640, 640), "#ffd95f"), bare("hi")
    pip = pip.resize((round(pip.width * 860 / pip.height), 860), Image.LANCZOS)
    face.alpha_composite(pip, ((640 - pip.width) // 2 + 10, 24))
    face.convert("RGB").save(OUT / "profile" / "avatar.png", optimize=True)
