"""Writes the titles and tags GIPHY needs, for every sticker that has been filmed.
   python3 widget/scripts/sticker_titles.py <out.csv> [name,name.es]
The tags are in widget/stickers/tags.json: English, Spanish, Portuguese. GIPHY takes 20 at most, and a tag must fit the picture."""
import csv, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent / "stickers"
tags = json.loads((HERE / "tags.json").read_text())
known = {s["id"]: s for f in ("events", "bold") for s in json.loads((HERE / f"{f}.json").read_text())}
only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
rows = []
for f in sorted((HERE / "filmed").glob("*.webp")):
    name, _, tongue = f.stem.partition(".")
    if tongue == "bare" or name not in tags or (only and f.stem not in only): continue
    words = known[name]["also"][tongue] if tongue else known[name]["words"]
    said = (words.replace("\n", " ") or "wink").strip(".")
    title = said[0].upper() + said[1:] + " Finiboo Sticker"
    mine = list(dict.fromkeys(t.strip() for t in (tags[name][("", "es", "pt").index(tongue)] + ", finiboo, cute, kawaii, 3d").split(",") if t.strip()))
    if len(mine) > 20: sys.exit(f"{f.stem} has {len(mine)} tags")
    rows.append([f"finiboo-{f.stem.replace('.', '-')}.gif", title, {"": "English", "es": "Spanish", "pt": "Portuguese"}[tongue], ", ".join(mine), "https://fini.boo"])
with open(sys.argv[1], "w", newline="") as out:
    w = csv.writer(out); w.writerow(["File", "Title", "Language", "Tags", "Source link"]); w.writerows(rows)
print(len(rows), "titles")
