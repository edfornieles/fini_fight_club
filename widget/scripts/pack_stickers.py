"""Turns the frames from stickers.mjs into what WhatsApp takes. Needs Pillow and ffmpeg.
   python3 widget/scripts/pack_stickers.py
   python3 widget/scripts/pack_stickers.py more    the ones in more.json, into out/more/ and out/gifs/, leaving the pack alone
Writes widget/stickers/app/stickers/ (the stickers, their tray picture and contents.json, as the app and WhatsApp read them), out/gifs/, and
out/finiboo.wastickers, the same pack as one file for sticker apps.
WhatsApp's rules (github.com/WhatsApp/stickers): 512x512, 500 KB at most when moving, 10 seconds at most, 3 to 30 in a pack, a still 96x96 tray picture under 50 KB."""
import io, json, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent.parent / "stickers"
extra = sys.argv[1:] == ["more"]
OUT, GIFS = HERE / "out", HERE / "out" / "gifs"
PACK = OUT / "more" if extra else HERE / "app" / "stickers"
FPS, MOST = 15, 480_000
moments = json.loads((HERE / ("more.json" if extra else "moments.json")).read_text())
only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and not extra else None
for d in (PACK, GIFS): d.mkdir(parents=True, exist_ok=True)


def sticker(m):
    files = sorted((OUT / m["id"]).glob("sticker-*.png"))
    if not files: return f"{m['id']}: no frames"
    frames = [Image.open(f).convert("RGBA") for f in files]
    for q, soft in ((86, 70), (80, 50), (74, 40), (66, 30), (58, 22), (50, 15), (42, 10), (32, 5)):  # the see-through part weighs the most, so it gives way too
        b = io.BytesIO()
        frames[0].save(b, "WEBP", save_all=True, append_images=frames[1:], duration=round(1000 / FPS), loop=0, quality=q, alpha_quality=soft, method=4)
        if b.tell() <= MOST: break
    else: raise SystemExit(f"{m['id']} won't fit in {MOST} bytes")
    (PACK / f"{m['id']}.webp").write_bytes(b.getvalue())
    gif = GIFS / f"finiboo-{m['id']}.gif"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(OUT / m["id"] / "gif-%03d.png"), "-filter_complex",
                    "scale=480:480:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", "-loop", "0", str(gif)], check=True)
    return f"{m['id']}: {len(frames)} frames, quality {q}/{soft}, {b.tell() // 1024} KB; gif {gif.stat().st_size // 1024} KB"


with ThreadPoolExecutor() as pool:
    for line in pool.map(sticker, [m for m in moments if not only or m["id"] in only]): print(line)

if extra: sys.exit()
made = [m for m in moments if (PACK / f"{m['id']}.webp").exists()]
if "hi" not in [m["id"] for m in made]: sys.exit("Some are still missing, so no pack yet")
tray = Image.open(PACK / "hi.webp").convert("RGBA")
tray = tray.crop((0, 0, 512, 400)).crop(tray.crop((0, 0, 512, 400)).getbbox())
tray.thumbnail((96, 96), Image.LANCZOS)
icon = Image.new("RGBA", (96, 96))
icon.paste(tray, ((96 - tray.width) // 2, (96 - tray.height) // 2))
icon.save(PACK / "tray.png")
(PACK / "contents.json").write_text(json.dumps({"identifier": "finiboo_moments_1", "name": "Finiboo", "publisher": "Finiboo", "tray_image_file": "tray.png", "image_data_version": "1", "avoid_cache": False,
    "publisher_email": "", "publisher_website": "https://fini.boo", "privacy_policy_website": "", "license_agreement_website": "", "animated_sticker_pack": True,
    "stickers": [{"image_file": f"{m['id']}.webp", "emojis": m["emoji"], "accessibility_text": m["alt"]} for m in made]}, ensure_ascii=False, indent=1) + "\n")
with zipfile.ZipFile(OUT / "finiboo.wastickers", "w", zipfile.ZIP_STORED) as z:
    z.writestr("title.txt", "Finiboo")
    z.writestr("author.txt", "Finiboo")
    z.write(PACK / "tray.png", "tray.png")
    for i, m in enumerate(made): z.write(PACK / f"{m['id']}.webp", f"{i + 1:02d}_{m['id']}.webp")
print(len(made), "in the pack")
