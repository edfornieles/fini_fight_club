"""Makes GIPHY's see-through GIFs from filmed stickers, and checks them against its rules. Needs Pillow, numpy and scipy.
   python3 widget/scripts/sticker_gifs.py <folder of .webp> <folder for .gif> [name,name]
GIPHY's rules: see-through in at least 20% of the first frame, two frames or more, six seconds at most."""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops
from scipy import ndimage


def solid(alpha):
    """GIFs are see-through or not, with nothing between, and tiny holes would sparkle: fill them."""
    v = np.array(alpha) >= 128
    spots, _ = ndimage.label(~v)
    size = np.bincount(spots.ravel())
    size[0] = 10**9
    return Image.fromarray(((v | (size < 260)[spots]) * 255).astype("uint8"))


def make(job):
    src, to = job
    im, frames, times = Image.open(src), [], []
    for i in range(im.n_frames):
        im.seek(i); im.load()
        f = im.convert("RGBA"); w = Image.new("RGBA", f.size, "white"); w.alpha_composite(f)
        frames.append((w.convert("RGB"), solid(f.getchannel("A")))); times.append(im.info["duration"])
    everything = frames[0][1]
    for _, a in frames: everything = ImageChops.lighter(everything, a)
    x0, y0, x1, y1 = everything.getbbox()
    box = (max(0, x0 - 4) // 4 * 4, max(0, y0 - 4) // 4 * 4, min(512, -(-(x1 + 4) // 4) * 4), min(512, -(-(y1 + 4) // 4) * 4))
    flat = []
    for f, a in frames:
        t = Image.new("RGB", f.size, "white"); t.paste(f, (0, 0), a); flat.append(t)
    sheet = Image.new("RGB", (160 * 8, 160 * -(-len(flat) // 8)), "white")  # one palette for all of them, or the colours flicker
    for i, t in enumerate(flat): sheet.paste(t.resize((160, 160), Image.LANCZOS), (i % 8 * 160, i // 8 * 160))
    palette = sheet.quantize(255, method=Image.MEDIANCUT, dither=0, kmeans=3)
    out = []
    for t, (_, a) in zip(flat, frames):
        q = t.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG); q.paste(255, (0, 0), a.point(lambda v: 255 - v)); out.append(q.crop(box))
    out[0].save(to, save_all=True, append_images=out[1:], duration=times, loop=0, transparency=255, disposal=2, optimize=False)
    g = Image.open(to); clear = 100 * g.convert("RGBA").getchannel("A").histogram()[0] / (g.size[0] * g.size[1]); secs = sum(times) / 1000
    good = clear >= 20 and g.n_frames > 1 and secs <= 6
    return f"{'ok ' if good else 'BAD'} {to.name} {g.size[0]}x{g.size[1]} {g.n_frames} frames {secs:.1f}s {clear:.0f}% clear {to.stat().st_size // 1024} KB"


if __name__ == "__main__":
    src, to = Path(sys.argv[1]), Path(sys.argv[2]); to.mkdir(parents=True, exist_ok=True)
    only = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
    jobs = [(f, to / f"finiboo-{f.stem.replace('.', '-')}.gif") for f in sorted(src.glob("*.webp")) if not f.stem.endswith(".bare") and (not only or f.stem in only)]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(make, jobs): print(line, flush=True)
