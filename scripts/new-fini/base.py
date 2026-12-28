"""The body every new Finiboo starts from, and the soft shapes ("clay") its new parts are made of.

A part is a distance function: give it points, get how far each is outside the part (negative = inside).
Clay parts melt into each other, which gives the plush look of the first ten thousand."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from glb import Glb

UP = np.array([0.0, 1.0, 0.0])
rad = np.radians


def number_pieces(P, I):
    """Which separate piece each triangle belongs to, 0 for the one with most points."""
    spot, back = np.unique(np.round(P, 4), axis=0, return_inverse=True); tri = back.ravel()[I]
    ends = np.r_[tri[:, 0], tri[:, 1]], np.r_[tri[:, 1], tri[:, 2]]
    _, l = connected_components(coo_matrix((np.ones(len(ends[0])), ends), shape=(len(spot),) * 2), directed=False)
    order = np.argsort(-np.bincount(l), kind="stable"); rank = np.empty(len(order), int); rank[order] = np.arange(len(order))
    return rank[l[tri[:, 0]]]


class Body:
    """A real Finiboo with its clothes and hair taken off: head and torso, still tied to the shared skeleton."""

    def __init__(self, path, pieces):
        self.glb = g = Glb(path)
        prims = g.j["meshes"][0]["primitives"]
        name = lambda p: g.j["materials"][p["material"]].get("name")
        self.skin = next(p for p in prims if name(p) == "normal")
        self.face = next(p for p in prims if name(p) == "faceMesh")
        self.all = [self.read(self.skin, k) for k in ("POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0")]
        self.tris = self.read(self.skin, None); self.piece = number_pieces(self.all[0], self.tris)
        self.P, self.N, self.UV, self.J, self.W, self.I = self.only(pieces)
        joints = g.j["skins"][0]["joints"]
        self.joint = {g.j["nodes"][n].get("name"): i for i, n in enumerate(joints)}
        head = self.W[np.arange(len(self.W)), self.W.argmax(1)] > 0
        head &= self.J[np.arange(len(self.W)), self.W.argmax(1)] == self.joint["Fin_Bone_Head"]
        fP, fN, fI = self.read(self.face, "POSITION"), self.read(self.face, "NORMAL"), self.read(self.face, None)
        ht = head[self.I].all(1)
        self.head = Surface([(self.P, self.N, self.I[ht]), (fP, fN, fI)])
        self.torso = Surface([(self.P, self.N, self.I[~ht])])
        self.tree = cKDTree(self.P)

    def only(self, pieces):
        """The points and triangles of these pieces, as pieces.py numbers them."""
        I = self.tris[np.isin(self.piece, pieces)]
        used, new = np.unique(I, return_inverse=True)
        P, N, UV, J, W = (a[used] for a in self.all)
        return P, N, UV, J.astype(int), W, new.reshape(-1, 3)

    def read(self, prim, what):
        i = prim["indices"] if what is None else prim["attributes"][what]
        a = self.glb.get(i)
        return a.reshape(-1, 3).astype(int) if what is None else a

    def weights(self, points, only=None, k=6):
        """Ties new points to the skeleton the way the nearest skin is tied. `only`: names of bones to use."""
        d, near = self.tree.query(points, k=k)
        w = 1 / (d + 0.004) ** 2
        all_ = np.zeros((len(points), len(self.joint)))
        for c in range(k):
            for q in range(4):
                np.add.at(all_, (np.arange(len(points)), self.J[near[:, c], q]), w[:, c] * self.W[near[:, c], q])
        if only:
            mask = np.zeros(len(self.joint)); mask[[self.joint[n] for n in only]] = 1
            all_ = all_ * mask + 1e-9 * mask
        return top4(all_)


def top4(all_):
    J = np.argsort(-all_, axis=1)[:, :4]
    W = np.take_along_axis(all_, J, 1)
    return J, W / W.sum(1, keepdims=True)


class Surface:
    """Distance to a real piece of a Finiboo, measured from a dense cloud of points on it."""

    def __init__(self, meshes, n=120000):
        rng, Ps, Ns = np.random.default_rng(1), [], []
        area = [np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) for P, _, I in meshes]
        total = sum(a.sum() for a in area)
        for (P, N, I), a in zip(meshes, area):
            t = I[rng.choice(len(I), int(n * a.sum() / total), p=a / a.sum())]
            u, v = rng.random((2, len(t), 1)); flip = u + v > 1; u, v = np.where(flip, 1 - u, u), np.where(flip, 1 - v, v)
            Ps.append(P[t[:, 0]] * (1 - u - v) + P[t[:, 1]] * u + P[t[:, 2]] * v)
            Ns.append(N[t[:, 0]] * (1 - u - v) + N[t[:, 1]] * u + N[t[:, 2]] * v)
        self.P, self.N = np.vstack(Ps), np.vstack(Ns)
        self.tree = cKDTree(self.P)

    def __call__(self, x):
        d, i = self.tree.query(x, workers=-1)
        return d * np.where(((x - self.P[i]) * self.N[i]).sum(1) < 0, -1, 1)

    def at(self, az, y, lift=0.0):
        """The point on it at `az` degrees round from the front (positive: its left) and height y, `lift` off the surface."""
        r = np.linspace(0.02, 0.75, 220)
        out = np.array([np.sin(rad(az)), 0, np.cos(rad(az))])
        d = self(np.array([0, y, 0]) + r[:, None] * out)
        inside = np.where(d < 0)[0]
        return np.array([0, y, 0]) + out * ((r[inside[-1]] if len(inside) else 0) + lift)


class Shape(Surface):
    """A clay shape used like a real surface, to find points on it."""
    def __init__(self, f): self.f = f
    def __call__(self, x): return self.f(x)


# --- clay ---
def ball(c, r):
    c, r = np.array(c, float), np.array(r, float) * np.ones(3)
    def f(x):
        q = (x - c) / r
        k = np.linalg.norm(q, axis=1)
        return k * (k - 1) / np.maximum(np.linalg.norm(q / r, axis=1), 1e-6)
    return f


def box(c, half, round_=0.01, turn=None):
    c, half = np.array(c, float), np.array(half, float)
    def f(x):
        q = x - c
        if turn is not None: q = q @ turn
        q = np.abs(q) - half + round_
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - round_
    return f


def rope(points, radii, flat=None):
    """A lock of hair, a ribbon or a chain: a bent tube that gets thicker and thinner. `flat`: (direction, amount) squashes it."""
    pts, radii = curve(points, radii)
    lo, hi = pts.min(0) - radii.max() - 0.06, pts.max(0) + radii.max() + 0.06
    def f(x):
        out = np.full(len(x), 1.0)
        near = ((x > lo) & (x < hi)).all(1)
        x = x[near]
        if not len(x): return out
        d = np.full(len(x), 1.0)
        for a, b, ra, rb in zip(pts[:-1], pts[1:], radii[:-1], radii[1:]):
            ab = b - a; t = np.clip(((x - a) @ ab) / (ab @ ab), 0, 1)
            q = x - a - t[:, None] * ab
            if flat is not None: q = q + (q @ flat[0])[:, None] * flat[0] * (flat[1] - 1)
            d = np.minimum(d, np.linalg.norm(q, axis=1) - (ra + (rb - ra) * t))
        out[near] = d
        return out
    return f


def curve(points, radii, n=12):
    p, t = np.array(points, float), np.linspace(0, 1, len(points))
    from scipy.interpolate import CubicSpline, PchipInterpolator
    s = np.linspace(0, 1, n)
    return CubicSpline(t, p)(s) if len(p) > 2 else p[0] + s[:, None] * (p[1] - p[0]), PchipInterpolator(np.linspace(0, 1, len(radii)), radii)(s)


def melt(parts, k=0.02):
    """Joins parts softly; k is how wide the soft crease between them is."""
    def f(x):
        d = parts[0](x)
        for p in parts[1:]:
            e = p(x); h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
            d = e + (d - e) * h - k * h * (1 - h)
        return d
    return f


def cut(a, b, k=0.0):
    """a without b."""
    def f(x):
        p, q = a(x), -b(x)
        return np.maximum(p, q) if not k else -melt([lambda _: -p, lambda _: -q], k)(x)
    return f


def both(a, b): return lambda x: np.maximum(a(x), b(x))
def grow(a, r): return lambda x: a(x) - r
