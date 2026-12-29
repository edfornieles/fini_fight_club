/** Makes the numbers that tie a model to its skeleton fit for any program. A few originals have points tied to nothing at all, which
 *  makes them vanish or stretch: those now move with the nearest point that is fine. Returns how many it mended. */
export function tieToBones(doc) {
  let mended = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) {
    const w = part.getAttribute("WEIGHTS_0"), j = part.getAttribute("JOINTS_0"), at = part.getAttribute("POSITION");
    if (!w || !j) continue;
    const n = w.getCount(), points = Array.from({ length: n }, (_, i) => at.getElement(i, [])), weights = Array.from({ length: n }, (_, i) => w.getElement(i, [])), joints = Array.from({ length: n }, (_, i) => j.getElement(i, []));
    const loose = (v) => !v.every(Number.isFinite) || v.reduce((a, b) => a + b, 0) < 1e-4;
    const lost = [], fine = [];
    weights.forEach((v, i) => (loose(v) ? lost : fine).push(i));
    for (const i of lost) {
      let near = fine[0], least = Infinity;
      for (const k of fine) {
        const far = (points[k][0] - points[i][0]) ** 2 + (points[k][1] - points[i][1]) ** 2 + (points[k][2] - points[i][2]) ** 2;
        if (far < least) { least = far; near = k; }
      }
      weights[i] = [...weights[near]]; joints[i] = [...joints[near]];
    }
    mended += lost.length;
    if (!lost.length && w.getComponentType() !== 5126) continue;
    const ties = new Float32Array(n * 4), to = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      const each = new Map();
      weights[i].forEach((v, k) => v > 0 && each.set(joints[i][k], (each.get(joints[i][k]) ?? 0) + v));
      const all = [...each.values()].reduce((a, b) => a + b, 0);
      [...each].sort((a, b) => b[1] - a[1]).forEach(([joint, v], k) => { to[i * 4 + k] = joint; ties[i * 4 + k] = v / all; });
    }
    part.setAttribute("WEIGHTS_0", w.clone().setNormalized(false).setArray(ties));
    part.setAttribute("JOINTS_0", j.clone().setArray(to));
    for (const old of [w, j]) if (old.listParents().every((p) => p === doc.getRoot())) old.dispose();
  }
  return mended;
}
