import glob, sys
from pathlib import Path
from PIL import Image
part = sys.argv[1]; K = 220
rows = [d for d in sorted(Path("widget/stickers/out").iterdir()) if d.is_dir() and glob.glob(f"{d}/sticker-*.png")]
if rows:
    W = Image.new("RGB", (K * 8, K * len(rows)), "#9aa7b5")
    for r, d in enumerate(rows):
        f = sorted(glob.glob(f"{d}/sticker-*.png"))
        for c in range(8):
            im = Image.open(f[c * len(f) // 8]).resize((K, K)); W.paste(im, (c * K, r * K), im)
    W.save(f"look/strip-{part}.jpg", quality=84); print([d.name for d in rows])
m = sorted(glob.glob("widget/stickers/out/moves/*.png"))
if m:
    ims = [Image.open(x).convert("RGBA") for x in m]
    W = Image.new("RGB", (1500, 175 * len(ims)), "#c9cfe0")
    for i, im in enumerate(ims): W.paste(im, (0, 175 * i), im)
    W.resize((1200, 140 * len(ims))).save(f"look/moves-{part}.jpg", quality=78)
