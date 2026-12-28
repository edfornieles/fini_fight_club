"""Which stickers in widget/stickers/film.txt this machine films, as a comma list. It also fetches any Finiboo the app doesn't already carry.
   python3 widget/scripts/film_share.py 0 6      the first sixth
A bare name in film.txt means every language it has; "name.en" means English only, "name.es" Spanish, "name.pt" Portuguese, "name.bare" no words at all."""
import json, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
STORE = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/characters"
part, of = int(sys.argv[1]), int(sys.argv[2])
known = {s["id"]: s for f in ("moments", "events", "bold", "cast") for s in json.loads((HERE / "stickers" / f"{f}.json").read_text())}
asked = [w for line in (HERE / "stickers/film.txt").read_text().splitlines() for w in line.split("#")[0].split()]
names = []
for w in asked:
    name, _, tongue = w.partition(".")
    if name not in known: sys.exit(f"{name} is not in events.json, bold.json, cast.json or moments.json")
    names += [name if tongue in ("", "en") else w] + ([] if tongue else [f"{name}.{t}" for t in known[name].get("also", {})])
mine = list(dict.fromkeys(names))[part::of]
for fini in {f["fini"] for n in mine for f in [known[n.split(".")[0]], *known[n.split(".")[0]].get("friends", [])]}:
    at = HERE / f".public/characters/{fini}.glb"
    if not at.exists():
        ask = urllib.request.Request(f"{STORE}/{fini}.glb", headers={"User-Agent": "Mozilla/5.0"})
        at.write_bytes(urllib.request.urlopen(ask, timeout=120).read())
print(",".join(mine))
