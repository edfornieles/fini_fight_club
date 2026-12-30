// The two haircuts. Hers is a real Finiboo's black bob; his is made here, lock by lock, salt and pepper.
import { T, std, own } from "./stage.js";
const fixTo = (f, m) => { f.body.updateMatrixWorld(true); f.body.add(m); m.updateMatrixWorld(true); f.bone("Head").attach(m); return m; };
export async function bob(f, fit = {}) {
  const d = await (await fetch(new URL("who/bob.json", import.meta.url))).json(), g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(d.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(d.n, 3)); g.setIndex(d.i);
  const m = new T.Mesh(g, own(std("#17141d", { roughness: .5, metalness: .05, side: T.DoubleSide }))); m.castShadow = true; m.scale.set(...(fit.s ?? [1, 1.02, 1.09])); m.position.set(...(fit.p ?? [0, -.02, .035])); return fixTo(f, m);
}
/** Every lock grows out of his real head: hair.json holds 9 numbers a lock (direction, place, which way is out), measured on the model. */
export async function saltAndPepper(f) {
  const D = await (await fetch(new URL("who/hair.json", import.meta.url))).json(), G = new T.Group(), s = new T.SphereGeometry(1, 12, 10), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - y * .72 : 1; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k * .55 + y * y * .1); } s.computeVertexNormals();
  let r = 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, n = D.s.length / 9, m = new T.InstancedMesh(s, own(std("#fff", { roughness: .62 })), n), M = new T.Matrix4(), v = new T.Vector3(), at = new T.Vector3(), Z = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), col = new T.Color();
  for (let i = 0; i < n; i++) {
    v.fromArray(D.s, i * 9); at.fromArray(D.s, i * 9 + 3); Z.fromArray(D.s, i * 9 + 6); const top = Math.min(1, Math.max(0, (v.y - .35) / .35)), fringe = v.z > .15;
    // Which way it lies: forward and up at the fringe, back over the top, down at the nape.
    if (fringe) Y.set(v.x * .35 + .22 + (R() - .5) * .35, .75, -.35); else Y.set(v.x * .3 + (R() - .5) * .3, -.9 + top * .85, -.35 - top * .75); Y.addScaledVector(Z, -Y.dot(Z)).normalize().addScaledVector(Z, fringe ? .4 : .2 + .2 * top * top).normalize(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
    const L = .078 + .05 * top + R() * .03 + (fringe ? .045 : 0), w = .05 + .012 * top; M.makeBasis(X.clone().multiplyScalar(w), Y.clone().multiplyScalar(L), Z.clone().multiplyScalar(w)); M.setPosition(at.addScaledVector(Y, L * .3).addScaledVector(Z, .008 + R() * .014)); m.setMatrixAt(i, M);
    const grey = Math.min(1, (1 - v.y) * 1.05 + (fringe ? .18 : 0)); col.set(R() < .2 + grey * .55 ? ["#f1f1f4", "#d5d6dc", "#b9bbc4"][Math.floor(R() * 3)] : ["#2a2a31", "#3b3c45", "#565863"][Math.floor(R() * 3)]); m.setColorAt(i, col);
  }
  m.castShadow = true; m.frustumCulled = false; G.add(m); G.matrixAutoUpdate = false; G.matrix.fromArray(D.head).invert(); f.bone("Head").add(G); return G;
}
/** The investigator's hat: the wide pointed one White Hat (9967) wears, made again in the brown of his own suit, with a dark band. */
export function investigator(f) {
  const g = new T.Group(), felt = own(std("#66523f", { roughness: .95, side: T.DoubleSide })), band = own(std("#2a1f1a", { roughness: .8 })), v = (r, y) => new T.Vector2(r, y);
  const brim = new T.Mesh(new T.LatheGeometry([v(.2, .185), v(.27, .14), v(.4, .085), v(.55, .03), v(.67, -.012), v(.69, -.012), v(.685, .008), v(.55, .052), v(.4, .11), v(.28, .165), v(.215, .2)], 56), felt);
  const crown = new T.Mesh(new T.LatheGeometry([v(.222, .16), v(.212, .22), v(.186, .32), v(.158, .42), v(.14, .48), v(.122, .505), v(.09, .5), v(.05, .47), v(0, .455)], 48), felt), P = crown.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = Math.max(0, (y - .3) / .2); P.setX(i, P.getX(i) * (1 - .1 * k)); if (y > .44) P.setY(i, y - .05 * Math.exp(-((P.getX(i) / .035) ** 2)) + (P.getZ(i) > 0 ? -.012 : .012)); } crown.geometry.computeVertexNormals();
  const ring = new T.Mesh(new T.CylinderGeometry(.183, .22, .13, 48, 1, true), band); ring.position.y = .255; for (const m of [brim, crown, ring]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.position.set(0, 1.14, .02); g.rotation.set(-.05, 0, .06); f.body.updateMatrixWorld(true); f.body.add(g); g.updateMatrixWorld(true); f.bone("Head").attach(g); f.hat = g;
}
