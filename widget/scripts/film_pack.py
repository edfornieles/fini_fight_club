"""Turns every set of frames in widget/stickers/out/ into widget/stickers/filmed/<name>.webp, ready for WhatsApp (512x512, under 500 KB).
sticker_gifs.py then makes GIPHY's see-through GIFs from those."""
import io
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent.parent / "stickers"
FPS, MOST = 15, 480_000
(HERE / "filmed").mkdir(exist_ok=True)
for d in sorted((HERE / "out").iterdir()):
    if d.name.startswith("c-"):  # an actor for scene_memes.py: no white edge, full size
        frames = [Image.open(f).convert("RGBA") for f in sorted(d.glob("bare-*.png"))]
        if frames: frames[0].save(HERE / "filmed" / f"{d.name}.webp", save_all=True, append_images=frames[1:], duration=round(1000 / FPS), loop=0, quality=88, alpha_quality=90, method=4); print(d.name, len(frames), "frames, an actor")
        continue
    frames = [Image.open(f).convert("RGBA") for f in sorted(d.glob("sticker-*.png"))]
    if not frames: continue
    for q, soft in ((86, 70), (80, 50), (74, 40), (66, 30), (58, 22), (50, 15), (42, 10), (32, 5), (22, 0), (12, 0)):  # the see-through part weighs the most, so it gives way too
        b = io.BytesIO()
        frames[0].save(b, "WEBP", save_all=True, append_images=frames[1:], duration=round(1000 / FPS), loop=0, quality=q, alpha_quality=soft, method=4)
        if b.tell() <= MOST: break
    else: print(d.name, "won't fit, left out"); continue
    (HERE / "filmed" / f"{d.name}.webp").write_bytes(b.getvalue())
    print(d.name, len(frames), "frames", q, b.tell() // 1024, "KB")
