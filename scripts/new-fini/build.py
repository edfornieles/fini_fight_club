"""Makes a new Finiboo from a recipe: python build.py recipes/marx.py <look> <base characters folder> <out.glb>

The skeleton, the face and the built-in move stay byte for byte what they were in the original file, so every move
and every face works. Only the skin's colour is new, and the new parts are added next to it."""
import importlib.util, io, json, os, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt
from skimage.measure import marching_cubes
import fast_simplification
sys.path.insert(0, str(Path(__file__).parent))
from base import Body, top4

GRID, ROW = float(os.environ.get("GRID", 0.0085)), 8
hex3 = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def mesh(f, box, faces, step=GRID):
    """Turns a part into triangles, with how deep in a crease each corner sits (0 deep, 1 open)."""
    lo, hi = np.array(box[0], float), np.array(box[1], float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + step * np.arange(n[i]) for i in range(3)]
    d = np.empty(n)
    for i, x in enumerate(ax[0]):
        yy, zz = np.meshgrid(ax[1], ax[2], indexing="ij")
        d[i] = f(np.stack([np.full(yy.size, x), yy.ravel(), zz.ravel()], 1)).reshape(yy.shape)
    if min(d[0].min(), d[-1].min(), d[:, 0].min(), d[:, -1].min(), d[:, :, 0].min(), d[:, :, -1].min()) < 0:
        print("   ! a part is cut off by its box", box)
    v, t, _, _ = marching_cubes(d, 0, spacing=(step,) * 3)
    v, t = (v + lo).astype(np.float32), t.astype(np.uint32)
    if len(t) > faces: v, t = fast_simplification.simplify(v, t, target_count=faces)
    e = 0.004
    n = np.stack([f(v + e * a) - f(v - e * a) for a in np.eye(3)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    flip = (np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]) * n[t].sum(1)).sum(1) < 0
    t[flip] = t[flip][:, ::-1]
    crease = np.mean([np.clip(f(v + n * h) / h, 0, 1) for h in (0.012, 0.025, 0.045)], 0)
    return v.astype(float), n, t, crease


def build(recipe, look, base_dir, out):
    spec = importlib.util.spec_from_file_location("recipe", recipe); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    want = mod.LOOKS[look]
    body = Body(f"{base_dir}/{want['base']}.glb", want["body"])
    rows, sets = ([want["skin"]], [skin_part(body)]) if "skin" in want else ([], [])
    for n, ramp in want.get("plain", {}).items():  # a reused piece in one plain colour, darker towards the hem
        P, N, _, J, W, I = body.only([n]); rows.append(ramp); sets.append((P, N, I, J, W, np.clip(0.25 + P[:, 1], 0, 1)))
    for part in mod.parts(body, look):
        v, n, t, crease = mesh(part["shape"], part["box"], part.get("faces", 3000), part.get("step", GRID))
        J, W = part["hold"](v) if callable(part["hold"]) else body.weights(v, part["hold"])
        shade = part["shade"](v, crease) if "shade" in part else crease
        rows.append(part["ramp"]); sets.append((v, n, t, J, W, np.clip(shade, 0, 1)))
        print(f"   {part['name']}: {len(t)} triangles")
    write(body, want, rows, sets, out)


def skin_part(body):
    return body.P, body.N, body.I, body.J, body.W, np.clip(0.55 + body.P[:, 1] / 2.2, 0, 1)


def reused(body, want):
    """The pieces taken as they are, and their picture with new colours: `reuse` is {piece number: colour change or None}."""
    g = body.glb; m = g.j["materials"][body.skin["material"]]; size = 1024
    pic = lambda t: Image.open(io.BytesIO(g.image(g.j["textures"][t["index"]]["source"]))).convert("RGB").resize((size, size), Image.LANCZOS)
    colour, glow = np.array(pic(m["pbrMetallicRoughness"]["baseColorTexture"]), float), np.array(pic(m["emissiveTexture"]), float) if "emissiveTexture" in m else np.zeros((size, size, 3))
    for n, change in want["reuse"].items():
        if not change: continue
        _, _, UV, _, _, I = body.only([n])
        mask = Image.new("L", (size, size)); d = ImageDraw.Draw(mask)
        for t in UV[I] % 1.0000001 * size: d.polygon([tuple(q) for q in t], fill=255)
        on = np.array(mask.filter(ImageFilter.MaxFilter(5))) > 0
        colour[on] = change(colour[on]); glow[on] = glow[on].mean(1, keepdims=True)
    # The gaps between the pieces of the picture show as dark specks from far away, so each takes the colour next to it.
    used = Image.new("L", (size, size)); d = ImageDraw.Draw(used); _, _, UV, _, _, I = body.only(list(want["reuse"]))
    for t in UV[I] % 1.0000001 * size: d.polygon([tuple(q) for q in t], fill=255)
    near = distance_transform_edt(np.array(used.filter(ImageFilter.MinFilter(3))) == 0, return_distances=False, return_indices=True)
    colour, glow = colour[tuple(near)], glow[tuple(near)]
    def jpg(a):
        b = io.BytesIO(); Image.fromarray(a.clip(0, 255).round().astype(np.uint8)).save(b, "JPEG", quality=88); return b.getvalue()
    return body.only(list(want["reuse"])), jpg(colour), jpg(glow)


def paint(rows, glow):
    """One small picture for everything: a row for each part, dark crease on the left and light tip on the right."""
    h = 2 ** int(np.ceil(np.log2(len(rows) * ROW)))
    pic = np.zeros((h, 128, 3))
    for i, ramp in enumerate(rows):
        c = np.array([hex3(x) for x in ramp]); s = np.linspace(0, len(c) - 1, 128)
        pic[i * ROW:(i + 1) * ROW] = np.stack([np.interp(s, range(len(c)), c[:, k]) for k in range(3)], 1)
    def png(a):
        b = io.BytesIO(); Image.fromarray(a.round().astype(np.uint8)).save(b, "PNG"); return b.getvalue()
    return png(pic), png(pic * glow), h


def write(body, want, rows, sets, out):
    g = body.glb; j = json.loads(json.dumps(g.j)); old = bytes(g.bin)
    colour, glow, h = paint(rows, want.get("glow", 0.16))
    face = Image.open(io.BytesIO(g.image(j["textures"][j["materials"][body.face["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]))).convert("RGBA")
    a = np.array(face); cheek = (a[..., 3] > 0) & (a[..., :3].max(-1) > 90)
    if "cheeks" in want: a[cheek, :3] = hex3(want["cheeks"])
    b = io.BytesIO(); Image.fromarray(a).save(b, "PNG"); face = b.getvalue()

    off = np.cumsum([0] + [len(s[0]) for s in sets]); P, N, I, J, W = (np.concatenate(x) for x in ([s[0] for s in sets], [s[1] for s in sets], [s[2] + o for s, o in zip(sets, off)], [s[3] for s in sets], [s[4] for s in sets]))
    UV = np.concatenate([np.stack([(0.5 + s[5] * 127) / 128, np.full(len(s[0]), (i + 0.5) * ROW / h)], 1) for i, s in enumerate(sets)])

    # Copy over only what is still used, then add the new things after it.
    data, views, accs, moved = bytearray(), [], [], {}
    def view(raw, target=None):
        data.extend(b"\0" * (-len(data) % 4)); views.append({"buffer": 0, "byteOffset": len(data), "byteLength": len(raw), **({"target": target} if target else {})}); data.extend(raw); return len(views) - 1
    def keep(i):
        if i not in moved:
            acc = dict(g.j["accessors"][i])
            if "bufferView" in acc: acc["bufferView"] = view(g_raw(g, i)); acc.pop("byteOffset", None)
            accs.append(acc); moved[i] = len(accs) - 1
        return moved[i]
    def new(arr, kind, typ, target, **more):
        accs.append({"bufferView": view(arr.tobytes(), target), "componentType": typ, "count": len(arr), "type": kind, **more}); return len(accs) - 1
    fp = {"attributes": {k: keep(i) for k, i in body.face["attributes"].items()}, "indices": keep(body.face["indices"]), "material": 1, "mode": 4}
    def solid(P, N, UV, J, W, I, material):
        P = P.astype("<f4")
        return {"attributes": {"POSITION": new(P, "VEC3", 5126, 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), "NORMAL": new(N.astype("<f4"), "VEC3", 5126, 34962), "TEXCOORD_0": new(UV.astype("<f4"), "VEC2", 5126, 34962),
        "JOINTS_0": new(J.astype("<u2"), "VEC4", 5123, 34962), "WEIGHTS_0": new(W.astype("<f4"), "VEC4", 5126, 34962)}, "indices": new(I.astype("<u4").reshape(-1, 1), "SCALAR", 5125, 34963), "material": material, "mode": 4}
    j["meshes"][0]["primitives"] = [solid(P, N, UV, J, W, I, 0), fp]
    again = "reuse" in want
    if again:
        (P2, N2, UV2, J2, W2, I2), c2, g2 = reused(body, want); j["meshes"][0]["primitives"].insert(1, solid(P2, N2, UV2, J2, W2, I2, 2))
    for s in j["skins"]: s["inverseBindMatrices"] = keep(s["inverseBindMatrices"])
    for an in j.get("animations", []):
        for s in an["samplers"]: s["input"], s["output"] = keep(s["input"]), keep(s["output"])
    j["images"] = [{"mimeType": "image/png", "bufferView": view(x)} for x in (colour, glow, face)]
    if again: j["images"] += [{"mimeType": "image/jpeg", "bufferView": view(x)} for x in (c2, g2)]
    j["samplers"] = [{"magFilter": 9729, "minFilter": 9729, "wrapS": 33071, "wrapT": 33071}, {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    j["textures"] = [{"source": 0, "sampler": 0}, {"source": 1, "sampler": 0}, {"source": 2, "sampler": 1}] + ([{"source": 3, "sampler": 1}, {"source": 4, "sampler": 1}] if again else [])
    fm = dict(j["materials"][body.face["material"]]); fm["pbrMetallicRoughness"] = {**fm["pbrMetallicRoughness"], "baseColorTexture": {"index": 2}}
    j["materials"] = [{"name": "normal", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.9, "baseColorTexture": {"index": 0}}, "emissiveFactor": [1, 1, 1], "emissiveTexture": {"index": 1}}, fm]
    if again: j["materials"].append({**{k: v for k, v in g.j["materials"][body.skin["material"]].items()}, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.9, "baseColorTexture": {"index": 3}}, "emissiveFactor": [1, 1, 1], "emissiveTexture": {"index": 4}})
    j["accessors"], j["bufferViews"], j["buffers"] = accs, views, [{"byteLength": len(data)}]
    for k in ("extensionsUsed", "extensionsRequired"): j.pop(k, None)
    text = json.dumps(j, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4); data.extend(b"\0" * (-len(data) % 4)); j["buffers"][0]["byteLength"] = len(data)
    Path(out).write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(data), b"BIN\0") + data)
    print(f"{out}: {len(P)} points, {len(I)} triangles, {Path(out).stat().st_size // 1024} kB")


def g_raw(g, i):
    """The bytes of one list in the original file, exactly as they were."""
    from glb import CT, NC
    a = g.j["accessors"][i]; v = g.j["bufferViews"][a["bufferView"]]; size = np.dtype(CT[a["componentType"]]).itemsize * NC[a["type"]]
    o, st = v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride") or size
    return b"".join(bytes(g.bin[o + k * st:o + k * st + size]) for k in range(a["count"])) if st != size else bytes(g.bin[o:o + size * a["count"]])


if __name__ == "__main__":
    build(*sys.argv[1:5])
