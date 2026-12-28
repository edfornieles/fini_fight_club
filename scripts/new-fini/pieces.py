"""The parts box: takes a Finiboo apart into its separate pieces and draws each, so they can be used again.
python pieces.py <folder of characters> <out folder> 1083 1024 ..."""
import io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from base import number_pieces
from glb import Glb


def take_apart(path):
    """Every material of the model as one bag of triangles, with the piece each belongs to, numbered from the biggest."""
    g = Glb(path); out = []
    for p in g.j["meshes"][0]["primitives"]:
        a = {k: g.get(v) for k, v in p["attributes"].items()}; I = g.get(p["indices"]).reshape(-1, 3).astype(int); m = g.j["materials"][p["material"]]
        t = m["pbrMetallicRoughness"].get("baseColorTexture")
        out.append(dict(material=m.get("name"), P=a["POSITION"], N=a["NORMAL"], UV=a["TEXCOORD_0"], I=I, piece=number_pieces(a["POSITION"], I),
            colour=t and Image.open(io.BytesIO(g.image(g.j["textures"][t["index"]]["source"]))).convert("RGB")))
    return out


def dots(prim, I, n=60000):
    rng = np.random.default_rng(0); P = prim["P"]
    ar = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) + 1e-12
    t = I[rng.choice(len(I), n, p=ar / ar.sum())]; u, v = rng.random((2, n, 1)); f = u + v > 1; u, v = np.where(f, 1 - u, u), np.where(f, 1 - v, v)
    mix = lambda A: A[t[:, 0]] * (1 - u - v) + A[t[:, 1]] * u + A[t[:, 2]] * v
    a = np.asarray(prim["colour"]); h, w = a.shape[:2]; uv = mix(prim["UV"]) % 1
    return mix(P), mix(prim["N"]), a[(uv[:, 1] * (h - 1)).astype(int), (uv[:, 0] * (w - 1)).astype(int)]


def draw(p, nn, c, view, mid, half, size=230):
    if view: p, nn = (np.stack([-q[:, 2], q[:, 1], q[:, 0]], 1) for q in (p, nn))
    xy = ((p[:, :2] - mid + half) * (size - 10) / 2 / half + 5).astype(int); xy[:, 1] = size - 1 - xy[:, 1]
    o = np.argsort(p[:, 2]); o = o[((xy >= 0) & (xy < size - 1)).all(1)[o]]
    im = np.full((size, size, 3), (96, 104, 140), np.uint8); shade = np.clip(0.62 + 0.38 * (nn @ np.array([-0.4, 0.6, 0.7])), 0.35, 1)[:, None]
    for d in (0, 1): im[xy[o, 1] + d, xy[o, 0]] = im[xy[o, 1] + d, xy[o, 0] + 1] = (c * shade)[o]
    return Image.fromarray(im)


if __name__ == "__main__":
    src, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    for id in sys.argv[3:]:
        cells = [(k, n, pr, pr["I"][pr["piece"] == n]) for k, pr in enumerate(take_apart(f"{src}/{id}.glb")) for n in range(pr["piece"].max() + 1)]
        cells = [c for c in cells if len(c[3]) > 60][:36]; W = Image.new("RGB", (4 * 460, (len(cells) + 3) // 4 * 250)); d = ImageDraw.Draw(W)
        for i, (k, n, pr, T) in enumerate(cells):
            q = pr["P"][np.unique(T)]; lo, hi = q.min(0), q.max(0); mid = (lo + hi) / 2; half = max((hi - lo).max() / 2, 0.05); got = dots(pr, T)
            for v, x in ((0, mid[0]), (1, -mid[2])): W.paste(draw(*got, v, np.array([x, mid[1]]), half), (i % 4 * 460 + v * 230, i // 4 * 250 + 18))
            d.text((i % 4 * 460, i // 4 * 250), f"{id} {pr['material']}.{n} {len(T)} tri {lo.round(2)} {hi.round(2)}", fill="white")
        W.save(out / f"{id}.jpg", quality=86)
