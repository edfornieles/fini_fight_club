"""Make the page where ed says yes or no to a day's headline stickers.

python3 widget/scripts/headline_page.py <out.html> [day ...]     (the newest day in headlines.json if none is given;
give an earlier day too while ed has not answered it)
"""
import base64, html, io, json, sys
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image

HERE = Path(__file__).resolve().parent.parent / "stickers"
days = json.loads((HERE / "headlines.json").read_text())
days.sort(key=lambda d: d["day"], reverse=True)
shown = [d for d in days if d["day"] in sys.argv[2:]] or days[:1]
bold = {s["id"]: s for f in ("events", "bold") for s in json.loads((HERE / f"{f}.json").read_text())}


def picture(name: str) -> str:
    im = Image.open(HERE / "filmed" / f"{name}.webp")
    frames = []
    for i in range(im.n_frames):
        im.seek(i)
        frames.append(im.convert("RGBA").resize((330, 330), Image.LANCZOS))
    out = io.BytesIO()
    frames[0].save(out, "WEBP", save_all=True, append_images=frames[1:], duration=67, loop=0, quality=55, alpha_quality=30, method=4)
    return "data:image/webp;base64," + base64.b64encode(out.getvalue()).decode()


rows, names = [], {}
for k in [k for d in shown for k in d["kept"]]:
    s = bold[k["id"]]
    words = {"en": s["words"], **s.get("also", {})}
    film = lambda g: k["id"] if g == "en" or not (HERE / "filmed" / f'{k["id"]}.{g}.webp').exists() else f'{k["id"]}.{g}'  # English until the other language is filmed
    names[k["id"]] = " ".join(s["words"].split())
    pics = "".join(
        f'<img class="{g}" width="330" height="330" src="{picture(film(g))}" alt="{html.escape(" ".join(w.split()) + ". " + s["alt"])}">'
        for g, w in words.items())
    links = " and ".join(f'<a href="{html.escape(u)}">{html.escape(urlparse(u).netloc.removeprefix("www."))}</a>' for u in k["sources"])
    rows.append(f'''<article data-id="{k["id"]}"><div class="pic">{pics}</div><div><h2>{html.escape(k["headline"])}</h2><p>From {links}</p>
<div class="ask"><button data-v="yes" aria-pressed="false">Yes</button><button data-v="no" aria-pressed="false">No</button></div></div></article>''')

MONTHS = "January February March April May June July August September October November December".split()
date = " and ".join((", ").join(f'{int(d["day"][8:])} {MONTHS[int(d["day"][5:7]) - 1]}' for d in shown).rsplit(", ", 1))
first = shown[-1]["day"]  # the oldest day names the saved answers, so ed's earlier ticks stay
page = (HERE / "headlines.html").read_text()
for mark, text in {"%DATE%": date, "%ROWS%": "\n".join(rows), "%DAY%": first, "%NAMES%": json.dumps(names)}.items():
    page = page.replace(mark, text)
Path(sys.argv[1]).write_text(page)
print(date, len(rows), "stickers", len(page) // 1024, "KB")
