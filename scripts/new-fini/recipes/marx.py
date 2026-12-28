"""Karl Marx. Three looks: classic (black coat, grey mane), spectre (a ghost with a beard) and luxury (gold and sunset colours)."""
import numpy as np
from base import Shape, ball, both, box, cut, grow, melt, rope, top4

COAT = dict(
    classic=dict(coat=["#15141d", "#2b2a38", "#403e50"], edge=["#23222e", "#4a4860", "#5e5b76"], vest=["#5e0a12", "#9c121d", "#c01f28"]),
    luxury=dict(coat=["#b86e12", "#f4b52c", "#ffe382"], edge=["#c23a78", "#ff6fae", "#ffb0d0"], vest=["#3a2a8c", "#5f48d6", "#8d78ff"]),
)


def fur(dark, mid, light):
    """New fur for a Woofer: its brown becomes this, its white patches and black nose stay."""
    a, b, c = (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) for h in (dark, mid, light))
    def f(x):
        v = x.max(1, keepdims=True); s = np.clip((v - x.min(1, keepdims=True)) / np.maximum(v, 1) * 2.2 - 0.25, 0, 1); t = np.clip((v - 90) / 130, 0, 1)
        new = np.where(t < 0.5, a + (b - a) * t * 2, b + (c - b) * (t * 2 - 1))
        return x * (1 - s) + new * s
    return f


# Pieces of Wags (1083): 0 the dog, 2 the jacket, 3 its skirt, 4 and 6 the cuffs.
WAGS = lambda dog, coat: dict(base=1083, body=[0], reuse={0: dog, 4: None, 6: None}, plain={2: coat, 3: coat})
LOOKS = dict(
    dog=WAGS(fur("#4a2f2a", "#7d5344", "#a87a62"), ["#100e18", "#1d1b28", "#2a2838"]) | dict(cheeks="#e8604c"),
    luxury=WAGS(fur("#b0608a", "#f29ac0", "#ffc4dc"), ["#c4700f", "#f0a01e", "#ffc94a"]) | dict(cheeks="#ff4f86"),
    classic=dict(base=1565, body=[0, 1], skin=["#dba184", "#f3c7a8", "#fbdcc2"], cheeks="#e8604c"),
    spectre=dict(base=1075, body=[0], skin=["#a9c4f0", "#dfeaff", "#ffffff"], cheeks="#8fb0f5", glow=0.4),
)
HAIR = dict(classic=["#5a5872", "#8f8da3", "#c4c1cf", "#e2dfe6"], spectre=["#3f62c4", "#7f9fee", "#b7cbfb", "#dce7ff"], luxury=["#5a2bc0", "#b14fdc", "#f573a6", "#ffc07a"])
TASH = dict(classic=["#14121d", "#2b2937", "#454255"], spectre=["#5a7ccc", "#8fb0f5", "#c4d8ff"], luxury=["#c2347e", "#ff6fa6", "#ffb58a"])
GOLD = ["#a86410", "#f0b02a", "#ffe58a"]


def mirrored(make):
    return [make(-1), make(1)]


SKULL = Shape(ball((0, 1.0, 0.0), (0.425, 0.395, 0.375)))  # the round head without ears, so hair lies between them


def beard(b):
    h, rng = b.head, np.random.default_rng(4)
    locks = [ball((0, 0.66, 0.22), (0.27, 0.15, 0.17))]
    # Three layers, back to front. Each lock leaves the jaw, swells, and curls outward at the tip.
    for lift, y0, tip, reach, thick, turns in ((0.0, 0.76, 0.50, 0.08, 0.066, np.linspace(-72, 72, 10)), (0.03, 0.75, 0.44, 0.11, 0.064, np.linspace(-56, 56, 8)), (0.05, 0.77, 0.51, 0.125, 0.058, np.linspace(-36, 36, 5))):
        for a in turns:
            side = abs(a) / 90
            s = h.at(a, y0 + 0.05 * side ** 2, lift - 0.03)
            out = np.array([np.sin(np.radians(a)), 0, np.cos(np.radians(a))])
            low = tip + 0.20 * side ** 1.6 + rng.uniform(-0.025, 0.025)
            spread = np.array([a / 90 * 0.05, 0, 0])
            mid = np.array([s[0], (y0 + low) / 2, s[2] * 0.92]) + out * reach * 0.65 + spread * 0.4
            end = np.array([s[0] * 0.86, low, s[2] * 0.72]) + out * reach * 0.8 + spread
            curl = end + np.array([np.sign(a or 1) * 0.04, 0.014, 0.014])
            locks.append(rope([s, mid, end, curl], [thick * 0.7, thick * 1.1, thick * 0.75, 0.018]))
    return melt(locks, 0.012)


def mane(b):
    h, rng = SKULL, np.random.default_rng(8)
    cap = cut(ball((0, 1.0, -0.03), (0.475, 0.435, 0.43)), melt([ball((0, 0.98, 0.42), (0.41, 0.335, 0.42)), ball((0, 0.50, 0.05), (0.7, 0.26, 0.7))], 0.06), 0.03)
    locks = [cap]
    # Swept up from the forehead, over the top and down the back.
    for a in np.linspace(-54, 54, 8):
        x = a / 54; s = h.at(a, 1.27 - 0.08 * x * x, -0.01)
        locks.append(rope([s, s + [x * 0.05, 0.10, 0.015], [x * 0.33, 1.455 - 0.07 * x * x, -0.04], [x * 0.37, 1.36 - 0.05 * x * x, -0.31], [x * 0.36, 1.14, -0.44]], [0.03, 0.066, 0.072, 0.07, 0.04]))
    # Big waves down each side and round the back.
    for ring, y0, y1, r, fat, n in ((0, 1.24, 0.93, 0.085, 0.074, 13), (1, 1.06, 0.80, 0.045, 0.068, 13)):
        for a in np.linspace(66, 294, n):  # kept close to the head, so a raised paw is not lost in it
            wide = rng.uniform(0.9, 1.15); low = y1 + rng.uniform(-0.03, 0.03) - (0.11 * ring * np.clip((90 - abs(a - 180)) / 40, 0, 1))  # longer at the back, over the collar
            s, m, e = h.at(a, y0, 0.0), h.at(a, (y0 + y1) / 2, r * wide), h.at(a, 0.86, r * 0.6)
            e[1] = low
            side = np.array([np.cos(np.radians(a)), 0, -np.sin(np.radians(a))]) * (0.03 if a > 180 else -0.03)
            out = np.array([np.sin(np.radians(a)), 0, np.cos(np.radians(a))])
            locks.append(rope([s, m + side, e, e + out * 0.06 + [0, 0.025, 0] - side], [fat * 0.8, fat * 1.05, fat * 0.75, 0.02]))
    return melt(locks, 0.014)


def moustache(b):
    h = b.head
    def one(k):
        p = [h.at(k * 1, 0.846, 0.03), h.at(k * 14, 0.822, 0.085), h.at(k * 29, 0.748, 0.125), h.at(k * 39, 0.722, 0.155), h.at(k * 46, 0.758, 0.175)]
        return rope(p, [0.034, 0.062, 0.054, 0.040, 0.018])
    return melt(mirrored(one), 0.008)


def brows(b):
    h = b.head
    return melt([rope([h.at(k * 17, 1.135, 0.02), h.at(k * 27, 1.18, 0.03), h.at(k * 41, 1.165, 0.025), h.at(k * 47, 1.125, 0.02)], [0.018, 0.030, 0.026, 0.010]) for k in (-1, 1)], 0.01)


def coat(b):
    t = b.torso
    skirt = lambda x: np.maximum(np.hypot(x[:, 0] / 1.12, x[:, 2]) - (0.315 - 0.16 * (x[:, 1] - 0.12)), np.abs(x[:, 1] - 0.31) - 0.18) * 0.9
    hands = lambda x: np.maximum(x[:, 1] - 0.425, 0.27 - np.abs(x[:, 0]))  # sleeves stop at the wrist
    legs = lambda x: x[:, 1] - 0.13
    whole = cut(cut(melt([grow(t, 0.028), skirt], 0.05), hands, 0.02), legs, 0.015)
    # Open down the front, wider at the hem.
    opening = lambda x: np.maximum(np.abs(x[:, 0]) - (0.075 + 0.25 * np.abs(x[:, 1] - 0.36)), 0.02 - x[:, 2])
    return cut(whole, opening, 0.02)


def lapels(b):
    t = b.torso
    def one(k):
        def at(x, y):
            z = np.linspace(0.0, 0.5, 200); d = t(np.stack([np.full(200, x), np.full(200, y), z], 1)); return [x, y, z[np.where(d < 0)[0][-1]] + 0.032]
        return rope([at(k * 0.15, 0.60), at(k * 0.115, 0.48), at(k * 0.085, 0.36), at(k * 0.10, 0.27)], [0.045, 0.040, 0.026, 0.016])
    return melt(mirrored(one), 0.01)


def vest(b):
    return cut(both(grow(b.torso, 0.014), lambda x: np.maximum(np.abs(x[:, 0]) - 0.24, 0.215 - x[:, 1] + 0.12 * np.abs(x[:, 0]))), lambda x: x[:, 2] - 0.03, 0.01)


def front(b, x, y, lift=0.02):
    z = np.linspace(0.0, 0.5, 300); d = b.torso(np.stack([np.full(300, x), np.full(300, y), z], 1))
    return np.array([x, y, z[np.where(d < 0)[0][-1]] + lift])


def buttons(b):
    chain = rope([front(b, 0.0, 0.345), front(b, 0.04, 0.312, 0.024), front(b, 0.085, 0.318, 0.03)], [0.009, 0.009, 0.009])
    return melt([ball(front(b, 0, y), 0.019) for y in (0.40, 0.345, 0.29, 0.24)] + [chain, ball(front(b, 0.095, 0.30, 0.036), (0.03, 0.03, 0.014))], 0.004)


def dog_vest(b):
    """A red waistcoat showing where Wags's jacket had its white strip."""
    return both(grow(b.torso, 0.038), lambda x: np.maximum(np.maximum(np.abs(x[:, 0]) - (0.05 + 0.16 * np.clip(0.62 - x[:, 1], 0, 1)), 0.205 + 0.35 * np.abs(x[:, 0]) - x[:, 1]), 0.05 - x[:, 2]))


def dog_buttons(b):
    chain = rope([front(b, 0.0, 0.40, 0.045), front(b, 0.05, 0.345, 0.05), front(b, 0.105, 0.375, 0.05), front(b, 0.135, 0.40, 0.04)], [0.010] * 4)
    return melt([ball(front(b, 0, y, 0.042), (0.019, 0.019, 0.014)) for y in (0.46, 0.40, 0.34, 0.28)] + [chain], 0.004)


def parts(b, look):
    dog = "reuse" in LOOKS[look]
    hair, head = HAIR.get(look, HAIR["classic"]), ["Fin_Bone_Head"]
    trunk = ["Fin_Bone_Pelvis", "Fin_Bone_Spine001", "Fin_Bone_Spine002", "Fin_Bone_Belly_001", "Fin_Bone_Belly_002"]
    tip = lambda lo, hi: lambda v, c: c ** 1.5 * (0.72 + 0.28 * np.clip((hi - v[:, 1]) / (hi - lo), 0, 1))
    fade = (lambda lo, hi: lambda v, c: np.clip(0.15 + 0.85 * np.clip((v[:, 1] - lo) / (hi - lo), 0, 1) - 0.55 * (1 - c), 0, 1)) if look == "luxury" else tip
    out = [
        dict(name="beard", shape=beard(b), box=((-0.75, 0.2, -0.3), (0.75, 1.05, 0.85)), ramp=hair, hold=head, faces=9000, shade=fade(0.35, 0.95)),
        dict(name="mane", shape=mane(b), box=((-0.9, 0.5, -0.95), (0.9, 1.8, 0.65)), ramp=hair, hold=head, faces=12000, shade=fade(0.7, 1.5)),
        dict(name="moustache", shape=moustache(b), box=((-0.5, 0.6, 0.0), (0.5, 0.98, 0.6)), ramp=TASH.get(look, TASH["classic"]), hold=head, faces=1800),
        dict(name="brows", shape=brows(b), box=((-0.4, 1.0, 0.0), (0.4, 1.3, 0.55)), ramp=TASH.get(look, TASH["classic"]), hold=head, faces=900),
    ]
    if look == "dog": out = [p for p in out if p["name"] != "moustache"]  # ed, 28 December: not needed, and his own smile shows
    if look == "spectre": return out
    if dog:
        vest_colour = ["#5e0a12", "#9c121d", "#c01f28"] if look == "dog" else ["#3a2a8c", "#5f48d6", "#8d78ff"]
        return out + [
            dict(name="waistcoat", shape=dog_vest(b), box=((-0.3, 0.1, 0.0), (0.3, 0.8, 0.5)), ramp=vest_colour, hold=trunk, faces=1200),
            dict(name="buttons and watch chain", shape=dog_buttons(b), box=((-0.05, 0.2, 0.15), (0.2, 0.52, 0.42)), ramp=GOLD, hold=trunk, faces=1400, step=0.004),
        ]
    c = COAT[look]
    out += [
        dict(name="coat", shape=coat(b), box=((-0.55, 0.06, -0.5), (0.55, 0.80, 0.5)), ramp=c["coat"], hold=None, faces=7000),
        dict(name="lapels", shape=lapels(b), box=((-0.3, 0.18, 0.0), (0.3, 0.72, 0.45)), ramp=c["edge"], hold=trunk, faces=1400),
        dict(name="waistcoat", shape=vest(b), box=((-0.32, 0.12, -0.02), (0.32, 0.72, 0.4)), ramp=c["vest"], hold=None, faces=1600),
        dict(name="buttons and watch", shape=buttons(b), box=((-0.05, 0.18, 0.15), (0.16, 0.46, 0.42)), ramp=GOLD, hold=trunk, faces=1400, step=0.004),
    ]
    return out
