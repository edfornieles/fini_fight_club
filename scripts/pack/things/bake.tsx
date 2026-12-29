/** Turns a piece of a scene into an ordinary GLB: plain materials, one model where it can be one, standing on the floor. */
import { createRoot, extend, type RootState } from "@react-three/fiber";
import { isValidElement } from "react";
import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
// @ts-expect-error meshoptimizer 1, by Arseny Kapoulkine (MIT). The copy in node_modules is older and cannot see paint.
import { MeshoptSimplifier } from "./simplifier.js";
import { type Thing, things } from "./list";

type Any = any;
extend(T as Any);
const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sceneOf(thing: Thing) {
  const made = thing.make();
  if (!isValidElement(made)) { const g = new T.Group(); g.add(made as T.Object3D); return { scene: g as T.Object3D, done: () => {} }; }
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const root = createRoot(canvas).configure({ frameloop: "never", size: { width: 64, height: 64, top: 0, left: 0 } });
  let state!: RootState;
  root.render(made); await rest(60);
  state = (root as Any).render(made).getState();
  await rest(120);
  for (let i = 1; i <= (thing.frames ?? 0); i++) state.advance(i / 30);
  return { scene: state.scene as T.Object3D, done: () => { root.unmount(); canvas.remove(); } };
}

/** The star's face is drawn by its shader, so the shader paints a picture of its front and its back. */
function photograph(mesh: T.Mesh) {
  const gl = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true, antialias: true });
  gl.setSize(512, 512, false);
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox!, r = Math.max(b.max.x, b.max.y, -b.min.x, -b.min.y), cam = new T.OrthographicCamera(-r, r, r, -r, 0.1, 10), s = new T.Scene(), m = new T.Mesh(mesh.geometry, mesh.material);
  cam.position.z = 5; s.add(m);
  const sheet = document.createElement("canvas"), g = (sheet.width = 1024, sheet.height = 512, sheet.getContext("2d")!);
  g.fillStyle = "#ffb21a"; g.fillRect(0, 0, 1024, 512);
  for (const back of [0, 1]) {
    m.rotation.y = back * Math.PI; gl.setClearColor(0, 0); gl.render(s, cam);
    // Drawn a little larger underneath first, so no seam shows round the edge.
    for (const k of [1.06, 1.03, 1]) g.drawImage(gl.domElement, back * 512 + 256 - 256 * k, 256 - 256 * k, 512 * k, 512 * k);
  }
  const geo = mesh.geometry.toNonIndexed(), p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const back = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) < 0;
    for (let j = i; j < i + 3; j++) { const x = (p.getX(j) / r) * (back ? -1 : 1); uv.set([((x + 1) / 2 + (back ? 1 : 0)) / 2, (p.getY(j) / r + 1) / 2], j * 2); }
  }
  geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
  const map = new T.CanvasTexture(sheet); map.colorSpace = T.SRGBColorSpace;
  gl.dispose();
  return new T.Mesh(mergeVertices(geo), new T.MeshStandardMaterial({ map, roughness: 0.6 }));
}

/** Our own pages draw one of these at a time. A game may have fifty, so points that don't change the shape or the paint go. */
function lighter(g: T.BufferGeometry) {
  const n = g.index!.count, count = g.attributes.position.count;
  if (n < 9000) return g;
  const more = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) more.set([g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i), g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)], i * 6);
  const [ix] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.index!.array), new Float32Array(g.attributes.position.array), 3, more, 6, [0.4, 0.4, 0.4, 1, 1, 1], null, Math.max(6000, Math.floor(n * 0.12) * 3), 0.02);
  const place = new Map<number, number>(), out = new T.BufferGeometry(), next = Array.from(ix, (i) => { if (!place.has(i)) place.set(i, place.size); return place.get(i)!; });
  for (const [key, a] of Object.entries(g.attributes) as [string, T.BufferAttribute][]) { const to = new Float32Array(place.size * a.itemSize); place.forEach((j, i) => { for (let k = 0; k < a.itemSize; k++) to[j * a.itemSize + k] = a.getComponent(i, k); }); out.setAttribute(key, new T.BufferAttribute(to, a.itemSize)); }
  return out.setIndex(next);
}

/** Everything under `from`, joined into as few pieces as its materials allow. */
function join(from: T.Object3D, apart: Set<T.Object3D>, name: string, odd: string[]) {
  const back = from.matrixWorld.clone().invert(), piles = new Map<string, { geos: T.BufferGeometry[]; mat: T.MeshStandardMaterial }>();
  const visit = (o: T.Object3D) => {
    if (!o.visible || (o !== from && apart.has(o))) return;
    const mesh = o as T.Mesh, m = mesh.material as Any;
    if (mesh.isMesh && !m.isShadowMaterial && m.visible !== false && !(m.blending === T.AdditiveBlending)) {
      const painting = m.isShaderMaterial && mesh.geometry.attributes.finish;
      if (m.isShaderMaterial && !painting) odd.push("shader left out");
      else if (!(painting && m.side === T.BackSide) && !m.wireframe && !(m.side === T.BackSide && m.transparent)) add(mesh, m, !!painting);
    }
    o.children.forEach(visit);
  };
  const add = (mesh: T.Mesh, m: Any, painting: boolean) => {
    const many = mesh as unknown as T.InstancedMesh, n = many.isInstancedMesh ? many.count : 1, tint = new T.Color(), at = new T.Matrix4();
    for (let k = 0; k < n; k++) {
      if (many.isInstancedMesh) { many.getMatrixAt(k, at); if (Math.abs(at.determinant()) < 1e-9) continue; } else at.identity();
      const g = new T.BufferGeometry(), src = mesh.geometry;
      for (const key of ["position", "normal"]) if (src.attributes[key]) g.setAttribute(key, new T.Float32BufferAttribute(Array.from({ length: src.attributes[key].count * 3 }, (_, i) => src.attributes[key].getComponent(Math.floor(i / 3), i % 3)), 3));
      g.setIndex(src.index ? Array.from(src.index.array) : [...Array(src.attributes.position.count).keys()]);
      if (!src.attributes.normal) g.computeVertexNormals();
      tint.copy(painting ? new T.Color(1, 1, 1) : m.color ?? new T.Color(1, 1, 1));
      if (many.isInstancedMesh && many.instanceColor) { const c = new T.Color(); many.getColorAt(k, c); tint.multiply(c); }
      const own = (painting || m.vertexColors) && src.attributes.color, count = src.attributes.position.count, colours = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colours.set(own ? [tint.r * own.getX(i), tint.g * own.getY(i), tint.b * own.getZ(i)] : [tint.r, tint.g, tint.b], i * 3);
      g.setAttribute("color", new T.BufferAttribute(colours.map((v) => Math.min(1, Math.max(0, v))), 3));
      if (m.map) g.setAttribute("uv", src.attributes.uv.clone());
      const place = back.clone().multiply(mesh.matrixWorld).multiply(at);
      g.applyMatrix4(place);
      if (place.determinant() < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } }
      const lit = m.emissive && !m.emissiveMap && (m.emissiveIntensity ?? 1) * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.25 && m.isMeshStandardMaterial;
      const rough = painting ? 0.62 : m.isMeshStandardMaterial ? Math.round(Math.max(0.3, m.roughness) * 5) / 5 : 0.8, metal = m.isMeshStandardMaterial && m.metalness > 0.3 ? 0.3 : 0;
      const side = m.side === T.DoubleSide ? T.DoubleSide : T.FrontSide, clear = m.transparent ? m.opacity : 1, cut = m.alphaTest || 0, glow = lit ? m.emissive.clone().multiplyScalar(m.emissiveIntensity * 0.6) : new T.Color(0, 0, 0);
      const key = [m.map?.uuid, rough, metal, side, clear, cut, glow.getHexString()].join();
      if (!piles.has(key)) piles.set(key, { geos: [], mat: new T.MeshStandardMaterial({ map: m.map ?? null, vertexColors: true, roughness: rough, metalness: metal, side, transparent: !!m.map && m.transparent || clear < 1, opacity: clear, alphaTest: cut, emissive: glow }) });
      piles.get(key)!.geos.push(g);
    }
  };
  visit(from);
  const out = new T.Group();
  out.name = name;
  [...piles.values()].forEach(({ geos, mat }, i) => { const m = new T.Mesh(mat.map ? mergeVertices(mergeGeometries(geos)!, 1e-5) : lighter(mergeVertices(mergeGeometries(geos)!, 1e-5)), mat); m.name = piles.size > 1 ? `${name}_${i + 1}` : name; mat.name = m.name; out.add(m); });
  return out.children.length === 1 ? Object.assign(out.children[0], { name }) : out;
}

const saved = (o: T.Object3D, most: number) => new GLTFExporter().parseAsync(o, { binary: true, maxTextureSize: most, onlyVisible: false }) as Promise<ArrayBuffer>;

let camera: { gl: T.WebGLRenderer; scene: T.Scene } | undefined;
/** The little picture of it on the page. */
function portrait(model: T.Object3D) {
  if (!camera) {
    const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), sun = new T.DirectionalLight("#fff", 1.6);
    gl.setSize(384, 384, false); gl.setClearColor(0, 0); sun.position.set(-2, 4, 4); scene.add(new T.HemisphereLight("#fff", "#d9e6c8", 2.4), sun);
    camera = { gl, scene };
  }
  const { gl, scene } = camera, box = new T.Box3().setFromObject(model, true), mid = box.getCenter(new T.Vector3()), eye = new T.PerspectiveCamera(28, 1, 0.01, 500);
  eye.position.copy(mid).add(new T.Vector3(0.45, 0.35, 1).normalize().multiplyScalar(box.getSize(new T.Vector3()).length() / 2 / Math.sin(0.23)));
  eye.lookAt(mid);
  scene.add(model); gl.render(scene, eye); scene.remove(model);
  return gl.domElement.toDataURL("image/webp", 0.88).split(",")[1];
}

export async function make(id: string) {
  await MeshoptSimplifier.ready;
  const thing = things.find((t) => t.id === id)!, { scene, done } = await sceneOf(thing), odd: string[] = [];
  let root = thing.pick ? thing.pick(scene) : scene;
  if (thing.photo) root = photograph(root.children[0] as T.Mesh);
  root.removeFromParent();
  if (thing.turn) { const g = new T.Group(); g.add(root); g.rotation.set(...thing.turn); root = g; }
  const whole = new T.Group();
  whole.add(root); whole.updateMatrixWorld(true);
  const loose = Object.entries(thing.loose?.(thing.turn ? root.children[0] : root) ?? {}), apart = new Set(loose.map(([, o]) => o));
  const model = new T.Group(); model.name = id;
  model.add(join(whole, apart, loose.length ? "body" : id.replaceAll("-", "_"), odd));
  for (const [name, o] of loose) { const part = join(o, apart, name, odd), holder = part.type === "Group" ? part : new T.Group().add(part); holder.name = name; if (holder !== part) part.name = `${name}_model`; o.matrixWorld.decompose(holder.position, holder.quaternion, holder.scale); model.add(holder); }
  // On the floor, in the middle, at its size.
  const box = new T.Box3().setFromObject(model, true), size = box.getSize(new T.Vector3()), k = thing.size ? thing.size / Math.max(size.x, size.y, size.z) : 1, mid = box.getCenter(new T.Vector3());
  for (const c of model.children) { c.position.sub(new T.Vector3(mid.x, box.min.y, mid.z)).multiplyScalar(k); c.scale.multiplyScalar(k); }
  // The size goes into the points themselves, so every program opens it at 1.
  for (const c of model.children) c.traverse((o) => { if ((o as T.Mesh).isMesh) { const m = o as T.Mesh; if (o === c) { c.updateMatrix(); m.geometry.applyMatrix4(c.matrix); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); } } });
  for (const c of model.children) if (c.type === "Group") { const s = c.scale.clone(); if (!loose.some(([n]) => n === c.name)) { c.updateMatrix(); c.children.forEach((m) => (m as T.Mesh).geometry.applyMatrix4(c.matrix)); c.position.set(0, 0, 0); c.quaternion.identity(); } else c.children.forEach((m) => (m as T.Mesh).geometry.scale(s.x, s.y, s.z)); c.scale.set(1, 1, 1); }
  let points = 0, triangles = 0;
  model.traverse((o) => { const g = (o as T.Mesh).geometry; if (g) { points += g.attributes.position.count; triangles += g.index!.count / 3; } });
  const glb = new Uint8Array(await saved(model, thing.photo ? 1024 : 512));
  done();
  const picture = portrait(model);
  let text = "";
  for (let i = 0; i < glb.length; i += 32768) text += String.fromCharCode(...glb.subarray(i, i + 32768));
  const s = size.multiplyScalar(k);
  return { glb: btoa(text), picture, id, name: thing.name, group: thing.group, size: [s.x, s.y, s.z].map((v) => +v.toFixed(2)), points, triangles, parts: loose.map(([n]) => n), odd };
}
export const ids = things.map((t) => t.id);
