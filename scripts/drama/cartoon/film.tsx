/** Draws the cartoon in shots.ts with the real 3D characters: flat colours in two tones, thick ink lines, painted skies.
 *  window.step(shot, seconds) draws one moment; twelve pictures a second, as the old cartoons did. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  BoxGeometry, type AnimationAction, type AnimationClip, AnimationMixer, CanvasTexture, Color, DataTexture, DepthTexture, DoubleSide, type Group, HalfFloatType, type Material, type Mesh, MeshBasicMaterial, MeshNormalMaterial, MeshToonMaterial, NearestFilter, NoToneMapping,
  type Object3D, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, Mesh as ThreeMesh, Quaternion, RedFormat, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Matrix4, BufferGeometry, Float32BufferAttribute, Shape, CylinderGeometry, type SkinnedMesh, WebGLRenderTarget, type DirectionalLight, type HemisphereLight, type Texture, LinearFilter, PCFSoftShadowMap, LinearMipmapLinearFilter, ExtrudeGeometry, RepeatWrapping,
  TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FiniModel } from "../../../src/components/three/FiniModel";
import { applyExpression, type FaceExpression } from "../../../src/lib/finiFaceMood";
import { TWO } from "./shots2";
import { LETTERS } from "./shots3";
import { LETTERS2 } from "./shots4";
import { FACE_EXPRESSIONS } from "../../../src/lib/faceExpressions";
import { CAST, type Part, type Place, type Prop, SHOTS as STORY, type Thing, type V3, type Who } from "./shots";

const SHOTS = location.search.includes("ep=4") ? LETTERS2 : location.search.includes("ep=3") ? LETTERS : location.search.includes("ep=2") ? TWO : STORY;
/** With ?solid on the address: the same story as soft, rounded 3D, without ink or paint. */
const SOLID = location.search.includes("solid");
/** ?look=clay: modelling clay on a small set. ?look=anime: thin lines on flat colour, in front of a watercolour. */
const LOOK = new URLSearchParams(location.search).get("look") ?? "", CLAY = LOOK === "clay", ANIME = LOOK === "anime";
const NIGHT = new Set<Place>(["tower", "dinner", "study", "kitchen"]);

/** What the masked one wears is made here; see Actor. */
const now = { shot: 0, t: 0 }, shot = () => SHOTS[now.shot];
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a: V3, b: V3 | undefined, u: number): V3 => (b ? [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] : a);

// ---- The paint: two flat tones
const steps = (() => { const n = 128, d = new Uint8Array(n), up = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; d[i] = CLAY ? 255 * (0.16 + 0.84 * up(-0.35, 1.0, x)) : ANIME ? 255 * (0.42 + 0.5 * up(0.0, 0.09, x) + 0.08 * up(0.5, 0.95, x)) : SOLID ? 255 * (0.34 + 0.66 * up(-0.55, 1.15, x)) : 255 * (0.3 + 0.2 * up(-0.7, 0, x) + 0.32 * up(0.02, 0.1, x) + 0.18 * up(0.45, 0.95, x)); } const t = new DataTexture(d, n, 1, RedFormat); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t; })();
/** Light that creeps round the edge, and a soft shine on top: this is what makes a drawing feel round. */
const glow = { value: new Color("#ffffff") };
const ROUND = `#include <opaque_fragment>
  vec3 nn = normalize(normal), vv = normalize(vViewPosition); float edge = pow(1. - clamp(dot(nn, vv), 0., 1.), 2.6), up1 = smoothstep(-.2, .9, nn.y + nn.x * .35);
  gl_FragColor.rgb += (gl_FragColor.rgb * .7 + .1) * glowing * smoothstep(.28, .5, edge) * up1 * ${LOOK ? "float(OWN)" : "1."};`;
/** Turns a green blazer midnight blue, and its badge gold. */
const DYE = `
    { vec3 q = diffuseColor.rgb; float leaf = smoothstep(1.25, 1.7, q.g / (max(q.r, q.b) + .004)), badge = smoothstep(1.5, 2.2, min(q.g, q.b) / (q.r + .004)) * (1. - leaf); q = mix(q, vec3(.055, .07, .34) * (.35 + 1.9 * q.g), leaf); diffuseColor.rgb = mix(q, vec3(1., .62, .08), badge); }`;
/** Dents, tool marks and fingerprints; and sun that comes through a window with leaves outside it. */
const sunny = { value: 0 }, boil = { value: 0 };
const HAND = `
  varying vec3 vRest, vWorldP; uniform float sunny, boil;
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float clayed(vec3 p) {
    float big = n3(p * 5.) * .02 + n3(p * 11. + boil) * .012, strokes = smoothstep(.45, .8, n3(p * vec3(9., 30., 9.) + n3(p * 6.) * 3.)) * .005, grain = n3(p * 60.) * .0016;
    vec3 c = floor(p * 3.3), f = fract(p * 3.3) - .5 - (vec3(h3(c + 3.), h3(c + 5.), h3(c + 9.)) - .5) * .3; float d = length(f), print = h3(c + 1.) > .45 ? (1. - smoothstep(.2, .34, d)) * (sin(length(f * vec3(1., 1.5, 1.)) * 95.) * .0011 - .009 * (1. - d * 3.)) : 0.;
    return big + strokes + grain + print;
  }
  vec3 pressed(vec3 at, vec3 n, float h) { vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
  float window1(vec3 p, vec3 l) {
    if (sunny > 1.5) { vec3 q = p + l * 5.; return mix(1., smoothstep(.36, .5, n3(vec3(q.xz * .9, 1. + boil * .02)) * .6 + n3(vec3(q.xz * 3., 4.)) * .4), .7); }
    if (p.x < -2.72) return .1;
    float far = clamp((-2.75 - p.x) / min(l.x, -.05), 0., 30.); vec3 q = p + l * far; float s = .05 + .012 * far, z = mod(q.z + .35, 2.7), y = q.y - 1.0;
    float pane = smoothstep(0., s, z) * smoothstep(2.2 + s, 2.2, z) * smoothstep(0., s, y) * (1. - smoothstep(s * .3, s, .06 - abs(z - 1.1) + s * .3)) * (1. - smoothstep(s * .3, s, .06 - abs(mod(y, 1.5) - .75) + s * .3));
    float leaf = smoothstep(.38, .52, n3(vec3(q.yz * 1.7, 1. + boil * .02)) * .6 + n3(vec3(q.yz * 5.5, 4.)) * .4);
    return pane * mix(1., leaf, .75);
  }\n`;
const LIT = CLAY || ANIME ? `
  { vec3 toSun = inverseTransformDirection(directionalLights[0].direction, viewMatrix); float w1 = mix(1., ${CLAY ? ".34 + .85" : ".36 + .98"} * window1(vWorldP, toSun), min(sunny, 1.) * (own > .5 ? .4 : 1.)); reflectedLight.directDiffuse *= w1;
  ${CLAY ? "vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition)); reflectedLight.directDiffuse += vec3(1., .93, .82) * (pow(max(dot(normal, hv), 0.), 18.) * .10 + pow(max(dot(normal, hv), 0.), 90.) * .10) * w1;" : ""} }` : "";
function handmade(s: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }) {
  if (!CLAY && !ANIME) return;
  s.uniforms.sunny = sunny; s.uniforms.boil = boil;
  s.vertexShader = "varying vec3 vRest, vWorldP;\n" + s.vertexShader.replace("#include <project_vertex>", `
    #ifdef USE_SKINNING
    vRest = position;
    #else
    vRest = position + floor(modelMatrix[3].xyz * 2.);
    #endif
    vWorldP = (modelMatrix * vec4(transformed, 1.)).xyz;
    #ifndef USE_SKINNING
    { vec3 q = vWorldP * 5.; transformed += objectNormal * (sin(q.x + 1.3 * q.y) * sin(q.y * 1.7 + q.z) * sin(q.z * 1.1 + q.x * .6)) * ${CLAY ? ".022" : ".01"}; }
    #endif
    #include <project_vertex>`);
  s.fragmentShader = HAND + s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    float own = float(OWN); ${CLAY ? "normal = pressed(-vViewPosition, normal, clayed(vRest) * (own > .5 ? .5 : 1.15));" : "if (own < .5) { float wash = n3(vWorldP * 2.3) * .5 + n3(vWorldP * 7.) * .3 + n3(vWorldP * 21.) * .2; diffuseColor.rgb *= mix(vec3(.80, .72, .84), vec3(1.14, 1.1, 1.0), smoothstep(.25, .75, wash)); }"}`).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>" + LIT);
}
/** Softer, sunnier colours for the places. */
const WARM: Record<string, string> = { "#ffd98f": "#f6dc9c", "#e8875a": "#e39a6c", "#27a59b": "#5d9a72", "#2bb3a4": "#6aa67a", "#e85d4a": "#c96a4c", "#ffc13b": "#e3b45a", "#7a4fc0": "#7d6a9a", "#4b2a86": "#6b4a3c", "#ff9c7a": "#eeb184", "#ffb98a": "#f3c595", "#e8604c": "#d2694a", "#b56ac0": "#c08a68", "#2a1a50": "#4a3634" };
const DYED = new Set<Who>(["rival"]);
function flat(color: Color | string, map: Texture | null = null, bump = 1.08, lift = 1, dye = false, skin = false) {
  const m = new MeshToonMaterial({ color, map, gradientMap: steps });
  m.defines = { ...m.defines, OWN: bump === 1.12 || skin ? 1 : 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.glowing = glow; handmade(s);
    s.fragmentShader = "uniform vec3 glowing;\n" + s.fragmentShader.replace("#include <opaque_fragment>", ROUND).replace("#include <map_fragment>", `#include <map_fragment>
    float grey = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = pow(clamp(mix(vec3(grey), diffuseColor.rgb, ${bump.toFixed(2)}), 0., 1.), vec3(${lift.toFixed(2)}));${dye ? DYE : ""}`);
  };
  m.customProgramCacheKey = () => `${bump} ${lift} ${dye} ${skin}`;
  return m;
}
/** Fur comes out of the model files deeper than the characters really look: this lifts it to their own colour. */
function fur(m: Material) { const f = flat("#fff", null, 1.12, 0.66, m.userData.dye); m.defines = { ...m.defines, OWN: 1 }; m.onBeforeCompile = f.onBeforeCompile; m.customProgramCacheKey = f.customProgramCacheKey; m.needsUpdate = true; }
/** Every painted thing gets a number, so that ink runs where one thing meets another. */
let count = 0; const ids = new WeakMap<Object3D, MeshBasicMaterial>();
const idOf = (o: Object3D) => { let m = ids.get(o); if (!m) { count++; let own = false; for (let q: Object3D | null = o; q; q = q.parent) own ||= !!q.userData.own; m = new MeshBasicMaterial({ color: new Color(((count * 37) % 200 + 40) / 255, ((count * 83) % 200 + 40) / 255, (LOOK ? (own ? 255 : (count * 131) % 180 + 20) : (count * 131) % 200 + 40) / 255), side: DoubleSide, toneMapped: false }); ids.set(o, m); } return m; };

// ---- Moving bones, as in ../season/film.tsx
const a = new Vector3(), b = new Vector3(), turn = new Quaternion(), world = new Quaternion(), above = new Quaternion(), none = new Quaternion(), spin = new Quaternion();
function put(bone: Object3D) { bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world)); bone.updateMatrixWorld(true); }
function aim(bone: Object3D, next: Object3D, way: V3, much: number) {
  bone.updateWorldMatrix(true, false); next.updateWorldMatrix(false, false);
  a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  turn.setFromUnitVectors(a, b.set(...way).normalize()).slerp(none, 1 - much);
  bone.getWorldQuaternion(world).premultiply(turn); put(bone);
}
function lean(bone: Object3D, axis: V3, by: number) {
  if (Math.abs(by) < 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(world).premultiply(spin.setFromAxisAngle(a.set(...axis).normalize(), by)); put(bone);
}
// ---- The disguise, in a character's own measure: 1 is as tall as they are.
const CLOAK = new CylinderGeometry(0.235, 0.38, 0.42, 48, 10, true, 0.05, Math.PI * 2 - 0.1).translate(0, 0.27, 0), STILL = CLOAK.attributes.position.array.slice();
const CLOTH = Object.assign(flat("#3b2bb0"), { side: DoubleSide });
const GOWN = new CylinderGeometry(0.2, 0.36, 0.42, 48, 6, true, 0.55, Math.PI * 2 - 1.1).translate(0, 0.265, -0.01), BLACK = Object.assign(flat("#2b2440"), { side: DoubleSide });
/** The wind comes from behind them and over the roof. */
function billow(m: Mesh, t: number) {
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = STILL[i * 3], y = STILL[i * 3 + 1], z = STILL[i * 3 + 2], loose = Math.max(0, (0.48 - y) / 0.42) ** 1.4, back = Math.max(0, -z / 0.3);
    p.setXYZ(i, x + loose * back * (0.32 + Math.sin(t * 9 + z * 14) * 0.06), y + loose * back * (0.16 + Math.sin(t * 11 + x * 16) * 0.05), z - loose * back * 0.12 + loose * Math.sin(t * 10 + x * 20) * 0.02);
    const a1 = Math.atan2(x, z), fold = 1 + (0.03 + loose * 0.09) * Math.sin(a1 * 9 + Math.sin(t * 5) * 0.4); p.setX(i, p.getX(i) * fold); p.setZ(i, p.getZ(i) * fold);
  }
  p.needsUpdate = true; m.geometry.computeVertexNormals();
}
/** Across, up: true where the mask is cloth. */
const cloth = (x: number, y: number) => {
  const w = Math.abs(x), tall = 0.068 + 0.012 * Math.cos(w * 49) - Math.max(0, w - 0.17) * 0.35, dip = w < 0.045 ? 0.02 * (1 - w / 0.045) : 0;
  return w < 0.262 && y < tall && y > -tall + dip && ((w - 0.128) / 0.05) ** 2 + (y / 0.05) ** 2 > 1;
};
const plate = (r: Object3D) => { let f!: SkinnedMesh; r.traverse((o) => { const m = o as SkinnedMesh; if (m.isMesh && !Array.isArray(m.material) && m.material.name === "faceMesh") f = m; }); return f; };
/** The face is a patch of its own. It shares a number with the head around it, so that no ink runs between them. */
function join(r: Object3D) {
  const f = plate(r), p = f.geometry.attributes.position, some: Vector3[] = [], v = new Vector3(); let best = 0, coat: Mesh | undefined;
  for (let i = 0; i < p.count; i += 3) some.push(new Vector3().fromBufferAttribute(p, i));
  r.traverse((o) => { const m = o as Mesh; if (!m.isMesh || m === f) return; const q = m.geometry.attributes.position; let near = 0; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (some.some((s) => s.distanceToSquared(v) < 0.0009)) near++; } if (near > best) { best = near; ids.set(f, idOf(m)); coat = m; } });
  fur(f.material as Material); if (coat) fur(coat.material as Material);
}
/** Round glasses on the front of the head, with arms back to the ears. */
function spectacles(r: Object3D, kit: Group) {
  const f = plate(r), p = f.geometry.attributes.position, uv = f.geometry.attributes.uv, front: Vector3[] = [], band = FACE_EXPRESSIONS.bands.eyes, rim = flat("#2a1a30"), glass = new MeshBasicMaterial({ color: "#dff4ff", transparent: true, opacity: 0.1, depthWrite: false });
  let eyes = 0, much = 0;
  for (let i = 0; i < p.count; i++) { const v = new Vector3().fromBufferAttribute(p, i), k = Math.exp(-(((uv.getY(i) * 512 - (band[1] + band[3] / 2)) / 14) ** 2)); front.push(v); eyes += v.y * k; much += k; }
  eyes /= much;
  const across = (x: number) => { let s = 0, w = 0; for (const v of front) { const k = Math.exp(-((v.x - x) ** 2 + (v.y - eyes) ** 2) / 0.0022); s += v.z * k; w += k; } return w > 1e-9 ? s / w : 0.2; };
  const put = (geo: BufferGeometry, mat: Material, at: V3, turn: V3 = [0, 0, 0]) => { const m = new ThreeMesh(geo, mat); m.position.set(...at); m.rotation.set(...turn); m.frustumCulled = false; kit.add(m); };
  const x = 0.186, z = across(x) + 0.075, out = Math.atan2(across(0.1) - across(0.27), 0.17), mid = across(0) + 0.085;
  for (const k of [-1, 1]) {
    put(new TorusGeometry(0.118, 0.016, 12, 40), rim, [k * x, eyes, z], [0, k * out * 0.8, 0]); put(new CylinderGeometry(0.112, 0.112, 0.004, 32), glass, [k * x, eyes, z], [Math.PI / 2, 0, -k * out * 0.8]);
    put(new CylinderGeometry(0.013, 0.013, 0.34, 8), rim, [k * 0.345, eyes + 0.02, z - 0.2], [Math.PI / 2, 0, k * 0.22]);
  }
  put(new CylinderGeometry(0.015, 0.015, 0.15, 8), rim, [0, eyes + 0.03, Math.max(mid, z + 0.01)], [0, 0, Math.PI / 2]);
  return new Matrix4().copy(f.skeleton.boneInverses[f.skeleton.bones.findIndex((b) => b.name === "Fin_Bone_Head")]).multiply(f.bindMatrix);
}
/** Lays a mask on the front of the head and sets a hat on it, in the pose the model was made in. Gives back where that is from the head bone. */
function dress(r: Object3D, kit: Group) {
  const f = plate(r), p = f.geometry.attributes.position, uv = f.geometry.attributes.uv, front: Vector3[] = [], band = FACE_EXPRESSIONS.bands.eyes, tall = 1.45;
  let eyes = 0, much = 0;
  for (let i = 0; i < p.count; i++) { const v = new Vector3().fromBufferAttribute(p, i), k = Math.exp(-(((uv.getY(i) * 512 - (band[1] + band[3] / 2)) / 14) ** 2)); front.push(v); eyes += v.y * k; much += k; }
  eyes /= much;
  const nx = 150, ny = 50, cell = 0.55 * tall / nx, pos: number[] = [], idx: number[] = [];
  const across = (x: number, y: number) => { let s = 0, w = 0; for (const v of front) { const k = Math.exp(-((v.x - x) ** 2 + (v.y - y) ** 2) / 0.0022); s += v.z * k; w += k; } return w > 1e-9 ? s / w : 0.2; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i - nx / 2) * cell, y = (j - ny / 2) * cell; pos.push(x, y + eyes, across(x, y + eyes) + 0.035); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (cloth((i + 0.5 - nx / 2) * cell / tall, (j + 0.5 - ny / 2) * cell / tall)) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
  const mask = new BufferGeometry(); mask.setAttribute("position", new Float32BufferAttribute(pos, 3)); mask.setIndex(idx); mask.computeVertexNormals();
  const add = (geo: BufferGeometry, c: string, y = 0, tip = 0) => { const m = new ThreeMesh(geo, Object.assign(flat(c), { side: DoubleSide })); m.position.y = y; m.rotation.x = tip; m.frustumCulled = false; kit.add(m); };
  add(mask, "#241a5e");
  // Its edge has some thickness.
  const back = mask.clone(), q = back.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) - 0.018); add(back, "#120c3a");
  const top = 0.885 * tall;
  add(new CylinderGeometry(0.33, 0.36, 0.045, 48), "#2c208c", top, -0.12); add(new CylinderGeometry(0.17, 0.215, 0.27, 40), "#3b2bb0", top + 0.14, -0.12); add(new CylinderGeometry(0.212, 0.222, 0.06, 40), "#ffd25e", top + 0.05, -0.12);
  kit.userData.tall = tall;
  return new Matrix4().copy(f.skeleton.boneInverses[f.skeleton.bones.findIndex((b) => b.name === "Fin_Bone_Head")]).multiply(f.bindMatrix);
}
/** Bongo wears a great big pipe on his back, on a strap. It stays at home here: this takes out every loose piece that sits behind him. */
function unpack(r: Object3D) {
  r.traverse((o) => {
    const x = o as Mesh; if (!x.isMesh || !x.geometry.index) return;
    const g = x.geometry.clone(), p = g.attributes.position, ix = g.index!.array, up = Array.from({ length: p.count }, (_, i) => i), same = new Map<string, number>();
    const top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(), was = same.get(k); if (was === undefined) same.set(k, i); else up[top(i)] = top(was); }
    for (let i = 0; i < ix.length; i += 3) { up[top(ix[i + 1])] = top(ix[i]); up[top(ix[i + 2])] = top(ix[i]); }
    const box = new Map<number, number[]>();
    for (let i = 0; i < p.count; i++) { const k = top(i), b1 = box.get(k) ?? [9, 9, 9, -9, -9, -9, 0], v = [p.getX(i), p.getY(i), p.getZ(i)]; v.forEach((q, j) => { b1[j] = Math.min(b1[j], q); b1[j + 3] = Math.max(b1[j + 3], q); }); b1[6]++; box.set(k, b1); }
    const gone = new Set([...box].filter(([, v]) => v[5] < 0.02 && v[3] - v[0] > 0.5).map(([k]) => k));
    if (gone.size) { g.setIndex(Array.from(ix).filter((_, i) => !gone.has(top(ix[i - (i % 3)])))); x.geometry = g; }
  });
}
const HANDS: Partial<Record<Who, Record<"L" | "R", Vector3>>> = {};
const OPEN = FACE_EXPRESSIONS.mouth.indexOf("open"), OOH = FACE_EXPRESSIONS.mouth.indexOf("ooh"), IDLE = "fin_neutral_idle";

function Actor({ who }: { who: Who }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null);
  const names = useMemo(() => [...new Set([IDLE, ...SHOTS.flatMap((s) => s.parts[who]?.clip ?? [])])], [who]);
  const files = useGLTF(names.map((n) => `/anim/${n}.glb`)) as unknown as { animations: AnimationClip[] }[];
  const held = useRef<Group>(null), cloak = useRef<Mesh>(null), kit = useRef<Group>(null), rest = useRef<Matrix4 | null>(null);
  const player = useRef<{ mixer: AnimationMixer; moves: Record<string, AnimationAction> } | null>(null);
  useFrame(() => {
    const s = shot(), p: Part | undefined = s.parts[who], t = now.t, r = rig.current;
    g.current!.visible = !!p;
    if (!p || !r?.parent) return;
    if (!player.current) {
      const mixer = new AnimationMixer(r), moves: Record<string, AnimationAction> = {};
      names.forEach((n, i) => {
        const clip = files[i].animations.find((c) => c.name === n)!.clone();
        clip.tracks = clip.tracks.filter((x) => !/_Ctrl\./.test(x.name)); // the faces are ours
        moves[n] = mixer.clipAction(clip); moves[n].play();
      });
      player.current = { mixer, moves };
      r.traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        m.frustumCulled = false; m.castShadow = true;
        const paint = (x: Material) => { const c = x as MeshToonMaterial; return Object.assign(flat(c.color ?? "#fff", c.map ?? null, 1.08, 1, DYED.has(who), true), { userData: { dye: DYED.has(who) }, name: x.name, transparent: x.transparent, alphaTest: x.transparent ? 0.4 : x.alphaTest, side: x.side }); };
        m.material = Array.isArray(m.material) ? m.material.map(paint) : paint(m.material);
      });
      if (who === "bongo") unpack(r);
      join(r);
    }
    const bent = (r.userData.bent ??= new Map()) as Map<Object3D, Quaternion>, keep = (o: Object3D) => { bent.set(o, o.quaternion.clone()); return o; };
    bent.forEach((q, o) => o.quaternion.copy(q)); bent.clear();
    if (who.startsWith("head") && !rest.current && r.getObjectByName("Fin_Bone_Head")) rest.current = spectacles(r, kit.current!);
    if (who === "scout" && !rest.current && r.getObjectByName("Fin_Bone_Head")) { rest.current = dress(r, kit.current!); cloak.current!.scale.setScalar(kit.current!.userData.tall); }
    const { mixer, moves } = player.current, go = p.go ?? [0, s.long];
    for (const n of names) { const m = moves[n]; m.weight = n === (p.clip ?? IDLE) ? 1 : 0; m.time = ((p.from ?? 0) + t * (p.speed ?? 1)) % m.getClip().duration; }
    mixer.update(0);
    const says = s.talk?.some(([w, from, to]) => w === who && t >= from && t < to) ? [OPEN, 0, OOH, OPEN, 0][Math.floor(t * 8) % 5] : 0, u = ease(go[0], go[1], t);
    const spot = mix(p.at, p.to, p.clip ? t / s.long : u), way0 = p.turnTo ? p.turn + (p.turnTo[0] - p.turn) * ease(p.turnTo[1], p.turnTo[2], t) : p.turn;
    g.current!.position.set(spot[0], spot[1] + (p.hop ?? 0) * Math.sin(Math.PI * u), spot[2]);
    g.current!.rotation.set(p.lean ?? 0, way0, (p.tip ?? 0) + (p.sway ?? 0) * Math.sin(t * 5), "YXZ");
    g.current!.scale.set(1, says ? 1.025 : 1, 1).multiplyScalar(p.tall ?? 1);
    g.current!.updateMatrixWorld(true);
    const head = r.getObjectByName("Fin_Bone_Head"), cos = Math.cos(way0), sin = Math.sin(way0);
    if (head) {
      keep(head);
      if (p.head) lean(head, [0, 1, 0], p.head[0] + (p.head[1] - p.head[0]) * ease(p.head[2], p.head[3], t));
      lean(head, [cos, 0, -sin], p.nod ?? 0);
    }
    for (const { side, when, way: [x, y, f] } of p.reach ?? []) {
      const k = side === "L" ? 1 : -1, much = ease(when[0], when[1], t), way: V3 = [k * x * cos + f * sin, y, -k * x * sin + f * cos], get = (n: string) => r.getObjectByName(`Fin_Bone_${n}_${side}`)!;
      if (much > 0.001) { keep(get("UpperArm")); keep(get("ForeArm")); aim(get("UpperArm"), get("ForeArm"), way, much); aim(get("ForeArm"), get("Hand"), way, much); }
    }
    const paw = (side: "L" | "R") => { const h = r.getObjectByName(`Fin_Bone_Hand_${side}`)!, f = r.getObjectByName(`Fin_Bone_ForeArm_${side}`)!; h.updateWorldMatrix(true, false); f.updateWorldMatrix(false, false); a.setFromMatrixPosition(h.matrixWorld); b.setFromMatrixPosition(f.matrixWorld); return a.clone().add(a.clone().sub(b).normalize().multiplyScalar(0.05)); };
    if (p.pin && t >= (p.pin.from ?? 0)) {
      const to = p.pin.who ? HANDS[p.pin.who]?.[p.pin.hand!] : new Vector3(...p.pin.to!);
      if (to) { const far = to.clone().sub(paw(p.pin.side)); if (p.pin.who && p.at[1] < -1) far.y = 0; g.current!.position.add(far); g.current!.updateMatrixWorld(true); }
    }
    HANDS[who] = { L: paw("L"), R: paw("R") };
    const has = p.hold && t < (p.hold.until ?? 99) ? p.hold : undefined;
    held.current!.children.forEach((c) => { c.visible = c.name === has?.it; });
    if (has) { held.current!.position.copy(g.current!.worldToLocal(HANDS[who]![has.side].clone())); held.current!.rotation.set(...(has.turn ?? [0, 0, 0]) as V3); held.current!.scale.setScalar(has.big ?? 1); }
    if (kit.current && rest.current && head) {
      if (cloak.current) { kit.current.visible = cloak.current.visible = !!p.masked; kit.current.children.forEach((c, i) => { c.visible = i < 2 || t < (p.hatless ?? 99); }); }
      head.updateWorldMatrix(true, false);
      kit.current.matrix.copy(g.current!.matrixWorld).invert().multiply(head.matrixWorld).multiply(rest.current); kit.current.matrixWorldNeedsUpdate = true;
      if (p.masked) billow(cloak.current!, went());
    }
    let f: FaceExpression = p.face;
    for (const [at, next] of p.then ?? []) if (t >= at) f = next;
    if (says) f = { ...f, mouth: says };
    const key = `${f.eyes}.${f.mouth}.${f.brows}`;
    if (r.userData.shown !== key && applyExpression(r, f)) { r.userData.shown = key; plate(r).material = Object.assign(plate(r).material as Material, { }); fur(plate(r).material as Material); }
  });
  return <group ref={g} userData={{ own: true }}><FiniModel tokenId={CAST[who]} mood="happy" clip="fin_happy_idle" timeScale={0} compact rigRef={rig} />
    <group ref={held}>{(["hat", "daisy", "mask", "envelope", "sandwich", "tray", "phone", "frame", "purse", "key", "letter", "ink", "coin", "quill"] as const).map((k) => { const It = THINGS[k]; return <group key={k} name={k} visible={false}><It /></group>; })}</group>
    {who === "scout" && <><mesh ref={cloak} geometry={CLOAK} material={CLOTH} castShadow frustumCulled={false} /><group ref={kit} matrixAutoUpdate={false} /></>}{who.startsWith("head") && <><group ref={kit} matrixAutoUpdate={false} />{who === "head" && <mesh geometry={GOWN} material={BLACK} scale={1.45} castShadow frustumCulled={false} />}</>}</group>;
}

// ---- Places, all of them solid
const INK = "#1a1030";
const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; let n = 7; draw(c.getContext("2d", { willReadFrequently: true })!, () => (n = (n * 16807) % 2147483647) / 2147483647);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = RepeatWrapping; return t;
};
const brush = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, colours: string[], n: number, long = 260) => { for (let i = 0; i < n; i++) { g.globalAlpha = 0.06 + r() * 0.16; g.strokeStyle = colours[Math.floor(r() * colours.length)]; g.lineWidth = 6 + r() * 34; g.beginPath(); const x = r() * w - 60, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + long / 2, y - 18 + r() * 36, x + long * (0.6 + r()), y - 10 + r() * 20); g.stroke(); } g.globalAlpha = 1; };
const star = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { g.beginPath(); for (let q = 0; q < 8; q++) { const l = q % 2 ? s * 0.28 : s; g.lineTo(x + Math.cos(q * Math.PI / 4) * l, y + Math.sin(q * Math.PI / 4) * l); } g.fill(); };
const SKY = picture(2048, 1024, (g, r) => {
  const k = g.createLinearGradient(0, 0, 0, 1024); k.addColorStop(0, "#120c3a"); k.addColorStop(0.35, "#33208a"); k.addColorStop(0.47, "#8a2f9a"); k.addColorStop(0.53, "#ff6f61"); k.addColorStop(0.6, "#5a2a8a"); k.addColorStop(1, "#160f40"); g.fillStyle = k; g.fillRect(0, 0, 2048, 1024);
  brush(g, r, 2048, 460, ["#2b1a73", "#5a2ab0", "#1b1155", "#7a35b5"], 240, 420); brush(g, r, 2048, 560, ["#c2408a", "#ff8f6a"], 26, 520);
  g.fillStyle = "#fff3c4"; for (let i = 0; i < 130; i++) star(g, r() * 2048, r() * 430, 2 + r() * 7);
});
const STAR = picture(256, 256, (g) => { g.translate(128, 128); g.beginPath(); for (let q = 0; q < 8; q++) { const l = q % 2 ? 20 : 118; g.lineTo(Math.cos(q * Math.PI / 4) * l, Math.sin(q * Math.PI / 4) * l); } g.closePath(); g.fillStyle = "#fffbe0"; g.fill(); g.lineWidth = 9; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke(); });
/** Paint with dry brush in it, for anything large. */
const paints = new Map<string, Texture>();
const gouache = (c: string) => { let t = paints.get(c); if (!t) { const k = new Color(c), up = "#" + k.clone().lerp(new Color("#fff2cc"), 0.3).getHexString(), dn = "#" + k.clone().lerp(new Color("#3a1a70"), 0.35).getHexString(); t = picture(512, 512, (g, r) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); brush(g, r, 512, 512, [up, dn, dn], 46, 200); }); paints.set(c, t); } return t; };
const windows = (wall: string, seed: number) => picture(512, 1024, (g, r) => {
  for (let i = 0; i < seed; i++) r(); g.fillStyle = wall; g.fillRect(0, 0, 512, 1024); brush(g, r, 512, 1024, ["#1a1050", "#7a4ac0", "#4a2a9a"], 60, 200);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const on = r() > 0.45, q = x * 128 + 34 + (r() - 0.5) * 12, w = y * 128 + 26 + (r() - 0.5) * 12; g.fillStyle = on ? (r() > 0.3 ? "#ffd766" : "#ff9f5a") : "#1a1048"; g.beginPath(); g.moveTo(q + 3, w + 76); g.lineTo(q, w + 14); g.quadraticCurveTo(q + 30, w - 14, q + 60, w + 10); g.lineTo(q + 58, w + 78); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(q + 30, w); g.lineTo(q + 31, w + 76); g.moveTo(q, w + 40); g.lineTo(q + 60, w + 38); g.stroke(); }
});
const HOUSES = ["#4a2f9e", "#6a35a8", "#35268a", "#7d3f9a"].map((c, i) => flat("#fff", windows(c, i * 31 + 5))), ROOFS = ["#c23a6a", "#2f5fb0", "#8a2f8a", "#e0605a"].map((c) => flat("#fff", gouache(c)));
const m = (c: string) => { let t = mats.get(c); if (!t) mats.set(c, (t = LOOK ? flat(WARM[c] ?? c) : SOLID ? flat(c) : flat("#fff", gouache(c)))); return t; }, mats = new Map<string, MeshToonMaterial>();
/** A soft box with points all over it, so that it can be a little lumpy. */
function lump(size: V3, r: number) {
  const list = size.map((l) => { const n = Math.min(12, Math.max(1, Math.ceil((l - 2 * r) / 0.3))), h = l / 2, o = [-h, -h + r * 0.3, -h + r]; for (let i = 1; i < n; i++) o.push(-h + r + (l - 2 * r) * i / n); return [...o, h - r, h - r * 0.3, h]; });
  const seg = list.map((o) => o.length - 1), g = new BoxGeometry(1, 1, 1, seg[0], seg[1], seg[2]), p = g.attributes.position, nm = g.attributes.normal, v = new Vector3(), q = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)].map((x, k) => list[k][Math.round((x + 0.5) * seg[k])]); v.set(at[0], at[1], at[2]); q.set(...at.map((x, k) => Math.min(size[k] / 2 - r, Math.max(r - size[k] / 2, x))) as V3);
    v.sub(q).normalize(); nm.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
  }
  return g;
}
const OUTSIDE = picture(512, 512, (g, r) => {
  const k = g.createLinearGradient(0, 0, 0, 512); k.addColorStop(0, "#6fb6e8"); k.addColorStop(1, "#fbe6bd"); g.fillStyle = k; g.fillRect(0, 0, 512, 512);
  const blob = (c: string, x: number, y: number, s: number, n: number, a1: number) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.globalAlpha = a1; g.beginPath(); g.ellipse(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s * 0.7, s * (0.15 + r() * 0.28), s * (0.12 + r() * 0.2), 0, 0, 7); g.fill(); } g.globalAlpha = 1; };
  blob("#fffaf0", 330, 150, 130, 34, 0.5); blob("#fff3dc", 120, 230, 90, 22, 0.5); blob("#4f7f4a", 60, 400, 130, 60, 0.6); blob("#86a853", 110, 380, 120, 50, 0.5); blob("#d9c06a", 90, 350, 100, 26, 0.45); blob("#5f8f50", 440, 470, 110, 40, 0.6);
});
/** Soft light hanging in the air. */
const RAY = picture(256, 256, (g) => { const d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = x / 255, v = y / 255, i = (y * 256 + x) * 4; d.data[i] = 255; d.data[i + 1] = 236; d.data[i + 2] = 190; d.data[i + 3] = 255 * Math.sin(Math.PI * u) ** 2 * (0.65 + 0.35 * Math.sin(u * 19)) * Math.sin(Math.PI * v) ** 0.7; } g.putImageData(d, 0, 0); });
/** A box with soft corners, the way a hand draws one. */
const soft = new Map<string, BufferGeometry>();
const rounded = (w: number, h: number, d: number, r: number) => { const k = [w, h, d, r].map((x) => x.toFixed(3)).join(); let g = soft.get(k); if (!g) { r = Math.min(CLAY ? r * 1.7 : r, w / 2.05, h / 2.05, d / 2.05); g = LOOK ? lump([w, h, d], r) : new RoundedBoxGeometry(w, h, d, 3, r); soft.set(k, g); } return g; };
const Box = ({ at, size, c, turn = [0, 0, 0], glow, r = 0.04, quiet }: { at: V3; size: V3; c: string; turn?: V3; glow?: boolean; r?: number; quiet?: boolean }) => { const mt = useMemo(() => (glow ? new MeshBasicMaterial({ color: c, toneMapped: false }) : m(c)), [c, glow]); return <mesh position={at} rotation={turn} geometry={rounded(...size, r)} material={mt} castShadow={!glow && !quiet} receiveShadow={!glow} />; };
const Tube = ({ at, r1, r2, h, c, turn = [0, 0, 0], n = 24, glow }: { at: V3; r1: number; r2: number; h: number; c: string; turn?: V3; n?: number; glow?: boolean }) => { const mt = useMemo(() => (glow ? new MeshBasicMaterial({ color: c, toneMapped: false }) : m(c)), [c, glow]); return <mesh position={at} rotation={turn} material={mt} castShadow={!glow} receiveShadow={!glow}><cylinderGeometry args={[r1, r2, h, n]} /></mesh>; };
const Ball = ({ at, r, c, flatness = 1 }: { at: V3; r: number; c: string; flatness?: number }) => <mesh position={at} scale={[1, flatness, 1]} material={m(c)} castShadow receiveShadow><sphereGeometry args={[r, 32, 20]} /></mesh>;
const went = () => { let s = 0; for (let i = 0; i < now.shot; i++) s += SHOTS[i].long; return s + now.t; };
const chance = (seed: number) => { let n = seed; return () => (n = (n * 16807) % 2147483647) / 2147483647; };

/** Crooked houses in streets, far below and all round. */
function City() {
  const all = useMemo(() => { const r = chance(77), o: { x: number; z: number; w: number; d: number; h: number; tip: V3; kind: number; roof: number }[] = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 9; j++) { if (Math.abs(i) < 1 && Math.abs(j) < 1) continue; const far = Math.hypot(i, j); o.push({ x: i * 7.4 + (r() - 0.5) * 1.6, z: j * 7.4 + (r() - 0.5) * 1.6, w: 4.2 + r() * 1.2, d: 4.2 + r() * 1.2, h: 7 + r() * 9 + far * 1.35 + (r() > 0.86 ? 8 : 0), tip: [(r() - 0.5) * 0.13, (r() - 0.5) * 0.2, (r() - 0.5) * 0.13], kind: Math.floor(r() * 4), roof: Math.floor(r() * 4) }); } return o; }, []);
  return (<group position-y={-34}>
    <Box at={[0, -0.5, 6]} size={[140, 1, 150]} c="#241862" r={0.1} />
    {[-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((i) => <Box key={i} at={[i * 7.4 + 3.7, 0.03, 6]} size={[0.16, 0.05, 140]} c="#ffcf5a" glow />)}
    {all.map((h, i) => <group key={i} position={[h.x, 0, h.z]} rotation={h.tip}>
      <mesh position-y={h.h / 2} geometry={rounded(h.w, h.h, h.d, 0.12)} material={HOUSES[h.kind]} receiveShadow castShadow />
      {h.roof < 2 ? <mesh position-y={h.h + 1.4} rotation-y={Math.PI / 4} material={ROOFS[(h.roof + h.kind) % 4]} castShadow><coneGeometry args={[h.w * 0.86, 3.4, 4]} /></mesh>
        : h.roof === 2 ? <group position-y={h.h}><Box at={[0, 0.2, 0]} size={[h.w + 0.5, 0.5, h.d + 0.5]} c="#8a5ac8" r={0.12} /><Tube at={[0.9, 1.7, 0.3]} r1={0.95} r2={0.85} h={1.9} c="#c23a6a" /><mesh position={[0.9, 3.1, 0.3]} material={ROOFS[1]}><coneGeometry args={[1.15, 0.9, 20]} /></mesh></group>
          : <group position-y={h.h}><Box at={[0, 0.2, 0]} size={[h.w + 0.5, 0.5, h.d + 0.5]} c="#8a5ac8" r={0.12} /><Box at={[-1, 1.2, -0.6]} size={[0.9, 2, 0.9]} c="#7a3a8a" /><Tube at={[-1, 2.4, -0.6]} r1={0.25} r2={0.32} h={0.6} c="#e0605a" /></group>}
    </group>)}
    {all.filter((_, i) => i % 3 === 0).map((h, i) => <Ball2 key={i} at={[h.x + 3.7, 1.6, h.z + 2]} />)}
  </group>);
}
const LAMP = new MeshBasicMaterial({ color: "#fff0a8", toneMapped: false });
const Ball2 = ({ at }: { at: V3 }) => <group position={at}><mesh material={LAMP}><sphereGeometry args={[0.42, 14, 10]} /></mesh><Tube at={[0, -0.8, 0]} r1={0.07} r2={0.12} h={1.6} c="#1a1048" n={8} /></group>;
const CLOUDS: [number, number, number, number][] = [[-17, 1, -26, 1.5], [15, 5, -30, 1.8], [22, -6, 18, 1.3], [-20, -8, 14, 1.4], [5, -10, 32, 1.7], [-6, 12, -34, 1.3]];
function Clouds() {
  const g = useRef<Group>(null); useFrame(() => g.current!.children.forEach((c, i) => { c.position.x = CLOUDS[i][0] + went() * (0.5 + i * 0.1); }));
  return <group ref={g}>{CLOUDS.map(([x, y, z, s], i) => <group key={i} position={[x, y, z]} scale={s}>{([[-3, 0, 1.3], [-1.4, 0.7, 1.8], [0.7, 0.9, 2.1], [2.6, 0.2, 1.6], [4.1, -0.2, 1]] as const).map(([q, w, r]) => <Ball key={q} at={[q, w, 0]} r={r} c="#e2649a" flatness={0.72} />)}</group>)}</group>;
}
const MOON = picture(1024, 512, (g, r) => { g.fillStyle = "#ffe27a"; g.fillRect(0, 0, 1024, 512); brush(g, r, 1024, 512, ["#fff3b0", "#ffc94d", "#ffb347"], 150, 220); });
const Moon = () => { const mt = useMemo(() => { const x = flat("#fff", MOON); x.emissive = new Color("#ffcf5a"); x.emissiveIntensity = 0.28; return x; }, []); return <group position={[15, 6, 62]} rotation-y={Math.PI + 0.24}><mesh material={mt}><sphereGeometry args={[14, 48, 32]} /></mesh>{([[-5, 4, 2.2], [4, 6, 1.4], [5.5, -3, 2.6], [-3, -5, 1.6], [0.5, 0.6, 1.1], [-8.6, -1, 1.5]] as const).map(([x, y, r]) => { const z = Math.sqrt(196 - x * x - y * y), d = new Vector3(x, y, z).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d); return <group key={x} position={[x, y, z]} quaternion={q}><mesh material={m("#ffd45e")}><torusGeometry args={[r, 0.3, 12, 32]} /></mesh><mesh material={m("#e8a83c")} scale={[1, 1, 0.12]}><sphereGeometry args={[r * 0.96, 24, 12]} /></mesh></group>; })}</group>; };
function Tower() {
  const dome = useMemo(() => new MeshBasicMaterial({ map: SKY, side: DoubleSide, depthWrite: false, toneMapped: false }), []);
  return (<>
    <mesh material={dome} userData={{ sky: true }} rotation-y={1.9}><sphereGeometry args={[120, 48, 32]} /></mesh>
    <Moon /><Clouds /><City />
    {/* The tower itself, a little crooked, brick by brick where the camera is close. */}
    <Box at={[0, -20, -2.3]} size={[5.4, 34, 4.4]} c="#9a4a92" r={0.15} /><Box at={[0, 2.2, -2.3]} size={[5, 9, 4.2]} c="#9a4a92" r={0.15} />
    {useMemo(() => { const r = chance(9), o: React.ReactNode[] = []; for (let i = 0; i < 120; i++) { const y = -2.9 - Math.floor(r() * 26) * 0.52, x = -2.3 + Math.floor(r() * 6) * 0.92 + (Math.round(y / 0.52) % 2) * 0.4; o.push(<Box key={i} at={[x, y, -0.08]} size={[0.8, 0.42, 0.2]} c={["#b35aa6", "#863c84", "#a8509a"][i % 3]} r={0.07} />); } return o; }, [])}
    {[-2.75, 2.75].map((x) => <group key={x}>{Array.from({ length: 22 }, (_, i) => <Box key={i} at={[x, 5.6 - i * 0.86, -0.1]} size={[i % 2 ? 0.7 : 0.95, 0.8, 0.7]} c="#d9b3f0" r={0.1} />)}</group>)}
    <Box at={[-1.5, -2.6, 0.55]} size={[3.8, 0.4, 2.2]} c="#d9b3f0" r={0.12} /><Box at={[-1.6, -2.95, 0.3]} size={[3.4, 0.4, 1.5]} c="#b58ad8" r={0.12} />{[-2.8, -1.9, -1, -0.2].map((x) => <Box key={x} at={[x, -3.4, 0.25]} size={[0.4, 0.7, 1.1]} c="#b58ad8" r={0.14} />)}
    {/* The clock. */}
    <mesh position={[0, 0, 0.02]} material={m("#ffc93c")} castShadow><torusGeometry args={[2.05, 0.24, 18, 64]} /></mesh><Tube at={[0, 0, -0.02]} r1={2} r2={2} h={0.16} c="#fff0c4" turn={[Math.PI / 2, 0, 0]} n={64} />
    {Array.from({ length: 12 }, (_, i) => <group key={i} rotation-z={i * Math.PI / 6}><Box at={[0, 1.62, 0.1]} size={[i % 3 ? 0.12 : 0.2, i % 3 ? 0.28 : 0.48, 0.1]} c="#5b2a86" /></group>)}
    <group rotation-z={-2.374}><Box at={[0, 0.72, 0.34]} size={[0.17, 1.62, 0.12]} c="#2c208c" r={0.05} /><mesh position={[0, 1.48, 0.34]} material={m("#2c208c")} castShadow><octahedronGeometry args={[0.2, 0]} /></mesh></group>
    <group rotation-z={0.9}><Box at={[0, 0.5, 0.24]} size={[0.22, 1.2, 0.12]} c="#2c208c" r={0.05} /></group><Ball at={[0, 0, 0.36]} r={0.2} c="#ffc93c" />
    <mesh position={[0, 8.8, -2.3]} rotation-y={Math.PI / 4} material={ROOFS[3]} castShadow><coneGeometry args={[4.6, 5.4, 4]} /></mesh><Box at={[0, 6.4, -2.3]} size={[6.2, 0.6, 5.4]} c="#d9b3f0" r={0.14} />
  </>);
}

/** The hall leans and wanders as it runs away. */
const bend = (z: number) => Math.sin(z * 0.16) * 0.9 * Math.min(1, Math.abs(z) / 6), DOORS = ["#27a59b", "#2bb3a4", "#e85d4a", "#27a59b", "#ffc13b", "#2bb3a4", "#7a4fc0", "#27a59b"];
function Hall() {
  const row = useMemo(() => { const r = chance(21), o: { z: number; side: number; h: number; tip: V3; c: string; open: boolean; kind: number }[] = []; for (const side of [-1, 1]) for (let i = 0; i < 34; i++) o.push({ z: 4.4 - i * 0.98, side, h: 2.05 + (r() - 0.5) * 0.22, tip: [(r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.07], c: DOORS[Math.floor(r() * DOORS.length)], open: r() > 0.86 && i > 5, kind: Math.floor(r() * 3) }); return o; }, []);
  const tiles = useMemo(() => { const o: [number, number, number][] = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) o.push([j - 2, 4.6 - i * 0.96, 0]); return o; }, []);
  const beams = useRef<Group>(null);
  return (<>
    <Box at={[0, -0.2, -12]} size={[16, 0.4, 42]} c="#ffd98f" r={0.05} />{tiles.map(([x, z], i) => <Box key={i} at={[x * 0.98 + bend(z), 0.004, z]} size={[0.95, 0.02, 0.93]} c="#e8875a" r={0.01} />)}
    {row.map((l, i) => { const x = l.side * 2.62 + bend(l.z), s = -l.side; return <group key={i} position={[x, 0, l.z]} rotation={l.tip}>
      <Box at={[l.side * 0.1, 0.1, 0]} size={[0.95, 0.24, 0.98]} c="#4b2a86" r={0.03} /><Box at={[0, 0.2 + l.h / 2, 0]} size={[0.8, l.h, 0.94]} c={l.c} r={0.07} />
      {l.open ? <><Box at={[s * 0.41, 0.2 + l.h / 2, 0]} size={[0.02, l.h - 0.2, 0.78]} c="#2a1a50" /><Box at={[s * 0.78, 0.2 + l.h / 2, -0.42]} size={[0.8, l.h - 0.14, 0.06]} c={l.c} turn={[0, s * 0.35, 0]} /><Box at={[s * 0.5, 0.45, 0.05]} size={[0.3, 0.42, 0.5]} c="#ffc13b" r={0.1} /></>
        : <><Box at={[s * 0.4, 0.2 + l.h / 2, 0]} size={[0.07, l.h - 0.16, 0.8]} c={l.c} r={0.03} />{[0, 1, 2].map((k) => <Box key={k} at={[s * 0.44, l.h - 0.12 - k * 0.13, 0]} size={[0.03, 0.045, 0.44]} c="#2a1a50" r={0.012} />)}<Box at={[s * 0.47, 1.12, 0.26]} size={[0.09, 0.24, 0.08]} c="#fff0c4" r={0.03} />{l.kind === 0 && <Box at={[s * 0.44, 1.35, -0.12]} size={[0.02, 0.3, 0.24]} c="#fff0c4" turn={[0.2, 0, 0]} r={0.008} />}</>}
    </group>; })}
    {Array.from({ length: 12 }, (_, i) => 4 - i * 3).map((z, i) => <group key={z} position={[bend(z), 0, z]}>
      {[-1, 1].map((s) => <group key={s} position={[s * 3.05, 3.35, -1.5]} rotation-z={s * -0.07}><Box at={[0, 0, 0]} size={[0.3, 2.4, 3.05]} c={s > 0 ? "#ff9c7a" : "#ffb98a"} r={0.05} quiet />{i % 2 === 0 && s < 0 ? <><Box at={[0.14, 0.05, 0]} size={[0.14, 1.5, 1.9]} c="#4b2a86" r={0.06} />{LOOK ? <mesh position={[0.235, 0.05, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[1.65, 1.25]} /><meshBasicMaterial map={OUTSIDE} toneMapped={false} /></mesh> : <Box at={[0.2, 0.05, 0]} size={[0.06, 1.25, 1.65]} c="#bfeaff" glow />}<Box at={[0.24, 0.05, 0]} size={[0.06, 1.3, 0.09]} c="#4b2a86" /><Box at={[0.24, 0.05, 0]} size={[0.06, 0.09, 1.7]} c="#4b2a86" /></> : i % 2 === 0 ? <Box at={[-0.18, 0, 0]} size={[0.05, 1.2, 1.5]} c={["#ffc13b", "#27a59b", "#7a4fc0"][(i / 2) % 3]} turn={[0.06, 0, 0]} r={0.02} /> : null}</group>)}
      {/* Ribs, like the inside of something alive. */}
      {[-1, 1].map((s) => <Box key={s} at={[s * 2.72, 3.4, 0]} size={[0.42, 2.6, 0.34]} c="#e8604c" turn={[0, 0, s * 0.12]} r={0.12} quiet />)}<Box at={[0, 4.72, 0]} size={[5.9, 0.42, 0.4]} c="#e8604c" r={0.14} quiet /><Box at={[0, 4.95, -1.5]} size={[6.4, 0.2, 3.05]} c="#b56ac0" r={0.05} quiet />
      {LOOK && [-1, 1].map((s) => <Box key={s} at={[s * 2.95, 4.62, -1.5]} size={[0.75, 0.62, 3.2]} c="#e8604c" r={0.06} quiet />)}
      <group position={[0, 0, -1.4]} rotation-z={Math.sin(i * 2.3) * 0.1}><Tube at={[0, 4.55, 0]} r1={0.025} r2={0.025} h={0.8} c="#2a1a50" n={8} /><Tube at={[0, 4.12, 0]} r1={0.14} r2={0.5} h={0.34} c="#27a59b" /><Ball3 /></group>
    </group>)}
    <group ref={beams}>{[1.2, -4.8, -10.8].map((z) => <mesh key={z} position={[bend(z) - 0.6, 1.9, z - 1.4]} rotation-z={-0.72} userData={{ sky: true, clear: true }}>{LOOK ? <planeGeometry args={[1.7, 6.2]} /> : <boxGeometry args={[0.02, 5.4, 1.5]} />}<meshBasicMaterial key={LOOK} map={LOOK ? RAY : null} color={LOOK ? "#fff" : "#fff2b0"} transparent opacity={LOOK ? 0.17 : 0.1} depthWrite={false} side={DoubleSide} toneMapped={false} /></mesh>)}</group>
    {/* The way out, full of light. */}
    <group position={[bend(-31), 0, -31]}><Box at={[0, 2.4, 0]} size={[7, 5, 0.3]} c="#ffb98a" /><Box at={[0, 1.7, 0.2]} size={[3, 3.4, 0.2]} c="#4b2a86" r={0.08} /><Box at={[0, 1.7, 0.32]} size={[2.6, 3, 0.1]} c="#fff6cc" glow /></group>
  </>);
}
const Ball3 = () => <mesh position={[0, 3.93, 0]} material={LAMP}><sphereGeometry args={[0.2, 18, 12]} /></mesh>;
const pane = (c: string, x: number, y: number, z: number, w = 1.5, h = 2.3) => <group key={x} position={[x, y, z]}><Box at={[0, 0, 0]} size={[w + 0.3, h + 0.3, 0.16]} c="#4b2a86" r={0.1} />{LOOK && c === "#bfeaff" ? <mesh position={[0, 0, 0.115]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={OUTSIDE} toneMapped={false} /></mesh> : <Box at={[0, 0, 0.08]} size={[w, h, 0.06]} c={c} glow />}<Box at={[0, 0, 0.13]} size={[0.09, h, 0.06]} c="#4b2a86" /><Box at={[0, 0.2, 0.13]} size={[w, 0.09, 0.06]} c="#4b2a86" /></group>;
const planks = (c: string, d: string, z = 0) => <>{Array.from({ length: 13 }, (_, i) => <Box key={i} at={[(i - 6) * 0.86, -0.1, z]} size={[0.84, 0.2, 14]} c={i % 2 ? c : d} r={0.02} turn={[0, (i % 3 - 1) * 0.006, 0]} />)}</>;
const Candle = ({ at }: { at: V3 }) => <group position={at}><Tube at={[0, 0.02, 0]} r1={0.1} r2={0.13} h={0.05} c="#ffc93c" /><Tube at={[0, 0.16, 0]} r1={0.035} r2={0.04} h={0.26} c="#fff0c4" n={12} /><mesh position={[0, 0.35, 0]} scale={[0.7, 1.5, 0.7]} material={LAMP}><sphereGeometry args={[0.05, 12, 10]} /></mesh></group>;
/** Long tables, tall windows, flags. By night: candles and a gold cloth. */
function Dining({ night }: { night?: boolean }) {
  const wall = night ? "#6a35a8" : "#ff9c7a", rib = night ? "#4a2f9e" : "#e8604c", glass = night ? "#2b1a73" : "#bfeaff";
  return (<>
    {planks(night ? "#7d3f9a" : "#e8875a", night ? "#8a4aa8" : "#ffd98f")}
    <Box at={[0, 3, -4.6]} size={[12, 6.4, 0.3]} c={wall} />{[-3.4, -1.15, 1.15, 3.4].map((x) => pane(glass, x, 2.75, -4.4))}{[-4.6, -2.27, 0, 2.27, 4.6].map((x, i) => <Box key={x} at={[x, 3, -4.3]} size={[0.4, 6.2, 0.4]} c={rib} r={0.12} turn={[0, 0, (i % 2 ? 1 : -1) * 0.025]} />)}
    {[-2.27, 0, 2.27].map((x, i) => <group key={x} position={[x, 3.5, -4.0]} rotation-z={i === 1 ? 0.04 : -0.05}><Box at={[0, 0, 0]} size={[0.62, 1.5, 0.06]} c={["#27a59b", "#ffc13b", "#7a4fc0"][i]} r={0.03} /><mesh position={[0, 0.1, 0.05]} material={m("#fff0c4")}><octahedronGeometry args={[0.18, 0]} /></mesh></group>)}
    {[-0.55, -2.9].map((z, i) => <group key={z} position={[0, 0, z]}><Box at={[i ? 0 : 0.4, 0.5, 0]} size={[7, 0.12, 0.78]} c={night ? "#ffc93c" : "#b35a3a"} r={0.05} turn={[0, 0, 0.008]} />{night ? <Box at={[0.4, 0.3, 0.38]} size={[7, 0.36, 0.05]} c="#e0a52e" r={0.02} /> : null}{[-2.6, -0.9, 0.9, 2.6].map((x) => <Box key={x} at={[x, 0.22, 0]} size={[0.16, 0.46, 0.5]} c={night ? "#c23a6a" : "#7a3a3a"} />)}{!night && <Box at={[0.4, 0.28, 0.72]} size={[7, 0.09, 0.36]} c="#ffc13b" r={0.03} />}</group>)}
    {night ? [-1.3, 0.1, 1.5].map((x) => <Candle key={x} at={[x, 0.57, -0.42]} />) : [1.35, 2.2].map((x) => <group key={x} position={[x, 0.58, -0.45]}><Tube at={[0, 0.01, 0]} r1={0.2} r2={0.15} h={0.04} c="#fff0c4" /><Ball at={[0, 0.09, 0]} r={0.09} c="#e8604c" /></group>)}
    {night && [-0.42, 0.62].map((x) => <group key={x} position={[x, 0.58, -0.5]}><Tube at={[0, 0.01, 0]} r1={0.2} r2={0.15} h={0.04} c="#fff0c4" /></group>)}
    {[-1.9, 1.7].map((x) => <group key={x} position={[x, 0, -2]}><Tube at={[0, 4.6, 0]} r1={0.025} r2={0.025} h={1.6} c="#2a1a50" n={8} /><Tube at={[0, 3.9, 0]} r1={0.14} r2={0.5} h={0.34} c="#27a59b" /><mesh position={[0, 3.71, 0]} material={LAMP}><sphereGeometry args={[0.2, 18, 12]} /></mesh></group>)}
  </>);
}
const Desk = ({ at, turn = 0 }: { at: V3; turn?: number }) => <group position={at} rotation-y={turn}><Box at={[0, 0.52, 0]} size={[0.98, 0.1, 0.55]} c="#ffc13b" r={0.05} /><Box at={[0, 0.4, 0]} size={[0.86, 0.14, 0.44]} c="#b35a3a" />{[-0.4, 0.4].map((x) => <Box key={x} at={[x, 0.2, 0]} size={[0.08, 0.42, 0.4]} c="#4b2a86" />)}</group>;
function Class({ late }: { late?: boolean }) {
  return (<>
    {planks("#d9905e", "#f2c07c")}<Box at={[0, 2.6, -3.6]} size={[10, 5.6, 0.3]} c="#7fc8b4" /><Box at={[0, 0.5, -3.4]} size={[10, 1, 0.12]} c="#e8604c" r={0.05} />
    <group position={[-0.1, 2.15, -3.38]} rotation-z={-0.025}><Box at={[0, 0, 0]} size={[3.7, 1.9, 0.12]} c="#b35a3a" r={0.08} /><Box at={[0, 0, 0.06]} size={[3.4, 1.62, 0.06]} c="#27584f" r={0.03} />{[0.42, 0.15, -0.14].map((y, i) => <Box key={y} at={[-0.5 + i * 0.12, y, 0.1]} size={[1.7 - i * 0.35, 0.045, 0.02]} c="#fff0c4" r={0.01} turn={[0, 0, 0.02 * (i - 1)]} />)}</group>
    {pane(late ? "#2b3f86" : "#fff2b0", 2.95, 2.4, -3.35, 1.1, 2)}{pane(late ? "#2b3f86" : "#fff2b0", -3.05, 2.4, -3.35, 1.1, 2)}
    <Desk at={[0.1, 0, -0.42]} turn={0.04} /><Desk at={[-1.3, 0, -0.3]} turn={-0.06} /><Desk at={[1.5, 0, -0.5]} turn={0.08} /><Desk at={[-1.5, 0, -2]} /><Desk at={[1.5, 0, -2]} />
    <Desk at={[-0.4, 0, 0.32]} turn={0.05} />
  </>);
}
/** A small kitchen at night: one window, a stove, a shelf of pans. */
function Kitchen() {
  return (<>
    {planks("#a8603f", "#bd7650")}<Box at={[0, 2.6, -2.5]} size={[9, 5.6, 0.3]} c="#d99a5b" /><Box at={[0, 0.62, -2.3]} size={[9, 1.24, 0.12]} c="#9a5a3e" r={0.05} /><Box at={[0, 1.26, -2.24]} size={[9, 0.09, 0.2]} c="#7a4030" r={0.03} />
    {pane("#2b3f86", -0.35, 2.25, -2.28, 1.0, 1.25)}<Box at={[-0.35, 2.25, -2.16]} size={[0.07, 1.25, 0.05]} c="#4b2a86" /><Box at={[-0.35, 2.25, -2.16]} size={[1.0, 0.07, 0.05]} c="#4b2a86" /><mesh position={[-0.1, 2.55, -2.17]} material={LAMP}><sphereGeometry args={[0.1, 18, 12]} /></mesh>
    {[-1, 1].map((k) => <Box key={k} at={[-0.35 + k * 0.62, 2.2, -2.1]} size={[0.3, 1.6, 0.07]} c="#c8503f" r={0.06} turn={[0, 0, k * 0.05]} />)}
    <group position={[1.35, 0, -1.85]}><Box at={[0, 0.48, 0]} size={[1.0, 0.96, 0.7]} c="#6a7fa8" r={0.06} /><Box at={[0, 0.98, 0]} size={[1.08, 0.08, 0.76]} c="#3b3f66" r={0.03} /><Box at={[0, 0.45, 0.36]} size={[0.62, 0.42, 0.04]} c="#ff9a3c" glow /><Tube at={[-0.2, 1.16, 0]} r1={0.2} r2={0.17} h={0.28} c="#e8604c" /><Box at={[-0.2, 1.32, 0]} size={[0.44, 0.04, 0.4]} c="#8a3a34" r={0.02} /></group>
    <group position={[1.3, 2.25, -2.15]} rotation-z={-0.03}><Box at={[0, 0, 0]} size={[1.3, 0.08, 0.34]} c="#7a4030" />{[["#7fc8b4", -0.42], ["#ffc13b", -0.08], ["#e8604c", 0.28]].map(([c, x]) => <Tube key={c} at={[x as number, 0.17, 0]} r1={0.11} r2={0.09} h={0.24} c={c as string} />)}</group>
    <group position={[-1.75, 1.5, -2.2]} rotation-z={0.06}><Box at={[0, 0.6, 0]} size={[0.62, 0.75, 0.05]} c="#7a4030" /><Box at={[0, 0.6, 0.03]} size={[0.5, 0.62, 0.03]} c="#ffe6c0" /><group position={[0, 0.58, 0.07]} scale={0.9}><Solid geo={HEART} c="#e8604c" /></group></group>
    <Desk at={[-0.4, 0, 0.32]} turn={0.05} />
  </>);
}
/** The front of the school, its clock over everything, and somebody very small up there. */
function Gates() {
  const dome = useMemo(() => new MeshBasicMaterial({ map: SKY, side: DoubleSide, depthWrite: false, toneMapped: false }), []);
  return (<>
    <mesh material={dome} userData={{ sky: true }} position-y={-4} rotation-y={1.9}><sphereGeometry args={[120, 48, 32]} /></mesh>{planks("#8a6ab8", "#9f7cc9")}
    {[-1, 1].map((s) => <group key={s} position={[s * 1.75, 0, -1.2]} rotation-z={s * 0.03}><Box at={[0, 1.3, 0]} size={[0.62, 2.6, 0.62]} c="#b35aa6" r={0.1} /><Box at={[0, 2.7, 0]} size={[0.8, 0.2, 0.8]} c="#d9b3f0" r={0.08} /><mesh position={[0, 3.02, 0]} material={LAMP}><sphereGeometry args={[0.24, 18, 12]} /></mesh><Box at={[s * 2, 0.5, 0]} size={[3.5, 1, 0.5]} c="#863c84" r={0.08} /><Box at={[s * 2, 1.05, 0]} size={[3.5, 0.16, 0.66]} c="#d9b3f0" r={0.06} /></group>)}
    <group position={[0.1, 0, -9]}><Box at={[0, 2, 0]} size={[9, 4.4, 2]} c="#7d3f9a" r={0.12} />{[-3.2, -2.1, 2.1, 3.2].map((x) => <Box key={x} at={[x, 2.4, 1.05]} size={[0.6, 1.2, 0.1]} c="#ffd766" glow />)}<Box at={[0, 1, 1.05]} size={[1.3, 2, 0.12]} c="#4b2a86" r={0.1} />
      <Box at={[0, 5, 0]} size={[2.5, 5.4, 2.2]} c="#9a4a92" r={0.12} /><mesh position={[0, 8.9, 0]} rotation-y={Math.PI / 4} material={ROOFS[3]}><coneGeometry args={[2.3, 2.6, 4]} /></mesh><Tube at={[0, 6.1, 1.15]} r1={0.95} r2={0.95} h={0.14} c="#fff0c4" turn={[Math.PI / 2, 0, 0]} n={48} /><mesh position={[0, 6.1, 1.2]} material={m("#ffc93c")}><torusGeometry args={[0.98, 0.13, 14, 48]} /></mesh><Box at={[0.18, 6.35, 1.3]} size={[0.09, 0.75, 0.06]} c="#2c208c" turn={[0, 0, -0.6]} /><Box at={[-0.16, 6.2, 1.3]} size={[0.1, 0.45, 0.06]} c="#2c208c" turn={[0, 0, 0.9]} /><Box at={[0, 4.95, 1.4]} size={[2.7, 0.2, 0.9]} c="#d9b3f0" r={0.07} />
      <group position={[0.55, 5.05, 1.6]}><mesh position-y={0.33} material={m("#2c208c")}><coneGeometry args={[0.32, 0.68, 20]} /></mesh><Ball at={[0, 0.72, 0]} r={0.23} c="#3b2bb0" /><Tube at={[0, 0.88, 0]} r1={0.36} r2={0.36} h={0.05} c="#2c208c" /><Tube at={[0, 1.02, 0]} r1={0.17} r2={0.2} h={0.26} c="#2c208c" /></group></group>
  </>);
}
/** A plain stage with a burst of two colours behind it. */
const burst = (one1: string, two: string) => picture(1024, 1024, (g, r) => { g.fillStyle = one1; g.fillRect(0, 0, 1024, 1024); g.fillStyle = two; for (let i = 0; i < 12; i++) { const k = i * Math.PI / 6 + 0.1; g.beginPath(); g.moveTo(512, 540); g.lineTo(512 + Math.cos(k) * 900, 540 + Math.sin(k) * 900); g.lineTo(512 + Math.cos(k + 0.27) * 900, 540 + Math.sin(k + 0.27) * 900); g.fill(); } brush(g, r, 1024, 1024, [one1, two, "#fff2cc"], 60, 260); });
function Show() {
  const g = useRef<Group>(null), tints = useMemo(() => SHOTS.map((s) => s.tint).map((t) => t && { sky: new MeshBasicMaterial({ map: burst(...t), toneMapped: false }), floor: m(t[1]) }), []);
  useFrame(() => { const t = tints[now.shot]; if (t) { (g.current!.children[0] as Mesh).material = t.sky; (g.current!.children[1] as Mesh).material = t.floor; } });
  return <group ref={g}><mesh position={[0, 1.4, -5]} userData={{ sky: true }}><planeGeometry args={[14, 14]} /></mesh><mesh position={[0, -0.1, -1]} geometry={rounded(12, 0.2, 9, 0.05)} receiveShadow /></group>;
}
/** Blossom drifting past. */
function Petals() {
  const g = useRef<Group>(null), { camera } = useThree(), all = useMemo(() => { const r = chance(5); return Array.from({ length: 16 }, () => [r(), r(), r(), r()]); }, []);
  useFrame(() => { const day = !NIGHT.has(shot().place); g.current!.visible = day; if (!day) return; const t = went(), look = shot().look; g.current!.position.set((camera.position.x + look[0]) / 2, look[1], (camera.position.z + look[2]) / 2);
    g.current!.children.forEach((c, i) => { const [x, y, z, k] = all[i], f = (y - t * (0.05 + k * 0.05) + 9) % 1; c.position.set(((x + t * 0.06 + Math.sin(t * 1.3 + k * 9) * 0.03) % 1 - 0.5) * 3.4, (f - 0.5) * 3, (z - 1) * 2.2 - 0.9); c.rotation.set(t * (1 + k) + k * 9, t * 1.4 + x * 9, k * 6); }); });
  return <group ref={g}>{all.map((a1, i) => <mesh key={i} userData={{ sky: true, clear: true }} scale={[0.045, 0.028, 1]}><circleGeometry args={[1, 10]} /><meshBasicMaterial color={i % 3 ? "#ffc9c4" : "#ffe6d8"} side={DoubleSide} transparent opacity={0.85} toneMapped={false} /></mesh>)}</group>;
}
function Rain() {
  const g = useRef<Group>(null), drops = useMemo(() => { const r = chance(5); return Array.from({ length: 110 }, () => [r() * 5 - 2.5, r(), r() * 1.6 - 1.2]); }, []);
  useFrame(() => { const s = shot(); g.current!.visible = !!s.rain; g.current!.position.set(s.look[0], s.look[1] - 2.2, s.look[2] + (s.place === "tower" ? 1.4 : 0)); g.current!.children.forEach((d, i) => { const [x, y, z] = drops[i]; d.position.set(x, 5 - ((y * 5 + now.t * 7) % 5), z); }); });
  return <group ref={g}>{drops.map((_, i) => <mesh key={i} rotation-z={0.12} userData={{ sky: true }}><boxGeometry args={[0.014, 0.3, 0.014]} /><meshBasicMaterial color="#d6ecff" transparent opacity={0.75} toneMapped={false} /></mesh>)}</group>;
}
const SETS: Record<Place, () => React.JSX.Element> = { tower: () => <Tower />, hall: () => <Hall />, dining: () => <Dining />, dinner: () => <Dining night />, class: () => <Class />, study: () => <Class late />, kitchen: () => <Kitchen />, gates: () => <Gates />, show: () => <Show /> };
function Sets() {
  const refs = useRef<Partial<Record<Place, Group | null>>>({});
  useFrame(() => { for (const k in refs.current) refs.current[k as Place]!.visible = shot().place === k; });
  return <>{(Object.keys(SETS) as Place[]).map((k) => { const Set = SETS[k]; return <group key={k} ref={(o) => { refs.current[k] = o; }}><Set /></group>; })}</>;
}
const Badge = ({ map, size }: { map: Texture; size: number }) => <mesh userData={{ sky: true, clear: true }}><planeGeometry args={[size, size]} /><meshBasicMaterial map={map} transparent alphaTest={0.4} toneMapped={false} /></mesh>;
const thick = (s: Shape, depth: number, bevel: number, curve = 0) => { const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }), p = g.attributes.position; g.translate(0, 0, -depth / 2); for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - curve * p.getX(i) ** 2); g.computeVertexNormals(); return g; };
const LOOSE = (() => { const s = new Shape(), n = 40; for (let i = 0; i <= n; i++) { const x = -0.3 + 0.6 * i / n; s[i ? "lineTo" : "moveTo"](x, 0.1 + 0.025 * Math.cos(x * 18)); } for (let i = n; i >= 0; i--) { const x = -0.3 + 0.6 * i / n; s.lineTo(x, -0.1 - 0.02 * Math.cos(x * 18) + (Math.abs(x) < 0.06 ? 0.05 : 0)); } for (const k of [-1, 1]) { const h = new Shape(); h.absellipse(k * 0.145, 0, 0.062, 0.052, 0, Math.PI * 2, true, 0); s.holes.push(h); } return thick(s, 0.02, 0.012, 1.2); })();
const BLOT = (() => { const s = new Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, r = 0.13 + 0.022 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 7) + 0.07 * Math.exp(-Math.pow((a - 4.9) / 0.16, 2)); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return thick(s, 0.02, 0.01); })();
const HEART = (() => { const s = new Shape(); s.moveTo(0, -0.14); s.bezierCurveTo(-0.24, 0.03, -0.12, 0.2, 0, 0.08); s.bezierCurveTo(0.12, 0.2, 0.24, 0.03, 0, -0.14); return thick(s, 0.05, 0.035); })();
const Solid = ({ geo, c, at }: { geo: BufferGeometry; c: string; at?: V3 }) => { const x = useMemo(() => Object.assign(flat(c), { side: DoubleSide, emissive: new Color(c), emissiveIntensity: 0.22 }), [c]); return <mesh geometry={geo} material={x} position={at} castShadow receiveShadow />; };
const THINGS: Record<Thing, () => React.JSX.Element> = {
  // Held by the brim.
  hat: () => <group position={[0, 0.02, 0.24]}><Tube at={[0, 0, 0]} r1={0.33} r2={0.36} h={0.045} c="#2c208c" n={48} /><Tube at={[0, 0.14, 0]} r1={0.17} r2={0.215} h={0.27} c="#3b2bb0" n={40} /><Tube at={[0, 0.05, 0]} r1={0.212} r2={0.222} h={0.06} c="#ffd25e" n={40} /></group>,
  // The stem runs through the paw; the flower nods over it.
  daisy: () => <group><Tube at={[0, 0.02, 0]} r1={0.02} r2={0.024} h={0.52} c="#3f9a4f" n={12} /><mesh position={[0.07, -0.1, 0]} rotation-z={-0.9} scale={[0.45, 1, 0.2]} material={m("#4fb35c")} castShadow><sphereGeometry args={[0.1, 14, 10]} /></mesh><group position={[0, 0.29, 0.01]} rotation-x={0.5}>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <mesh key={i} position={[Math.cos(i * 0.785) * 0.105, Math.sin(i * 0.785) * 0.105, Math.sin(i * 2.1) * 0.012]} rotation-z={i * 0.785} scale={[1.25, 0.72, 0.34]} material={m("#fffaf0")} castShadow><sphereGeometry args={[0.062, 16, 12]} /></mesh>)}<mesh position-z={0.025} scale={[1, 1, 0.7]} material={m("#ffc13b")}><sphereGeometry args={[0.066, 18, 14]} /></mesh></group></group>,
  drop: () => <group><Ball at={[0, 0, 0]} r={0.03} c="#1c1420" /><mesh position={[0, 0.035, 0]} material={m("#1c1420")}><coneGeometry args={[0.022, 0.06, 12]} /></mesh></group>,
  sheet: () => <group position={[0, 0.14, 0.06]}><Box at={[0, 0, 0]} size={[0.4, 0.5, 0.014]} c="#fff6e4" r={0.006} /><group position={[0.13, -0.18, 0.012]} scale={0.3}><Solid geo={HEART} c="#ff9ab4" /></group></group>,
  tear: () => <group><Ball at={[0, 0, 0]} r={0.035} c="#8fd3ff" /><mesh position={[0, 0.04, 0]} material={m("#8fd3ff")}><coneGeometry args={[0.026, 0.07, 12]} /></mesh></group>,
  wet: () => <group position={[0, 0.14, 0.06]}><Box at={[0, 0, 0]} size={[0.4, 0.5, 0.014]} c="#fff6e4" r={0.006} />{[0.17, 0.11, 0.05, -0.01, -0.07].map((y, i) => <Box key={y} at={[-0.02 - (i === 4 ? 0.06 : 0), y, 0.01]} size={[i === 4 ? 0.16 : 0.28, 0.014, 0.008]} c="#2b2a8c" turn={[0, 0, 0.03 * (i % 2 ? 1 : -1)]} r={0.003} />)}<group position={[0.09, -0.16, 0.012]} scale={0.38}><Solid geo={HEART} c="#ff3f74" /></group><group position={[-0.04, 0.03, 0.012]} scale={0.62}><Solid geo={BLOT} c="#5a64c8" /></group></group>,
  letter: () => <group position={[0, 0.14, 0.06]}><Box at={[0, 0, 0]} size={[0.4, 0.5, 0.014]} c="#fff6e4" r={0.006} />{[0.17, 0.11, 0.05, -0.01, -0.07].map((y, i) => <Box key={y} at={[-0.02 - (i === 4 ? 0.06 : 0), y, 0.01]} size={[i === 4 ? 0.16 : 0.28, 0.014, 0.008]} c="#2b2a8c" turn={[0, 0, 0.03 * (i % 2 ? 1 : -1)]} r={0.003} />)}<group position={[0.09, -0.16, 0.012]} scale={0.38}><Solid geo={HEART} c="#ff3f74" /></group></group>,
  ink: () => <group>{([[0, 0.02, 0.03, 0.078], [0.03, -0.055, 0.045, 0.026], [-0.035, -0.04, 0.05, 0.03]] as const).map(([x, y, z, r], i) => <Ball key={i} at={[x, y, z]} r={r} c="#23207a" />)}</group>,
  coin: () => <group position={[0, 0.1, 0.05]}><Tube at={[0, 0, 0]} r1={0.09} r2={0.09} h={0.03} c="#ffc93c" turn={[Math.PI / 2, 0, 0]} n={32} /><Tube at={[0, 0, 0.012]} r1={0.06} r2={0.06} h={0.02} c="#e3a52a" turn={[Math.PI / 2, 0, 0]} n={32} /></group>,
  quill: () => <group rotation-z={0.25}><Tube at={[0, 0.2, 0]} r1={0.008} r2={0.012} h={0.5} c="#fff6e4" n={8} /><mesh position={[0.02, 0.32, 0]} rotation-z={-0.08} scale={[0.28, 1, 0.08]} material={m("#bfe0ff")}><sphereGeometry args={[0.2, 18, 12]} /></mesh></group>,
  inkwell: () => <group><Tube at={[0, 0.06, 0]} r1={0.07} r2={0.09} h={0.12} c="#3a4a9a" /><Tube at={[0, 0.125, 0]} r1={0.05} r2={0.05} h={0.02} c="#23207a" /></group>,
  jar: () => <group><Tube at={[0, 0.02, 0]} r1={0.16} r2={0.16} h={0.03} c="#9fd0e8" n={32} />{[[-0.05, 0.05, 0.03], [0.06, 0.05, -0.02], [0.0, 0.08, 0.05]].map(([x, y, z], i) => <Tube key={i} at={[x, y, z]} r1={0.065} r2={0.065} h={0.022} c="#ffc93c" turn={[0.15 * i, 0, 0.1]} />)}<mesh position={[0, 0.19, 0]} userData={{ sky: true, clear: true }}><cylinderGeometry args={[0.16, 0.16, 0.34, 32, 1, true]} /><meshBasicMaterial color="#e8f8ff" transparent opacity={0.16} side={DoubleSide} depthWrite={false} toneMapped={false} /></mesh><mesh position={[0, 0.36, 0]} rotation-x={Math.PI / 2} material={m("#9fd0e8")}><torusGeometry args={[0.16, 0.014, 10, 36]} /></mesh></group>,
  petal: () => <mesh scale={[1.3, 0.75, 0.28]} material={m("#fffaf0")} castShadow><sphereGeometry args={[0.066, 14, 10]} /></mesh>,
  mask: () => <Solid geo={LOOSE} c="#3a2a9a" at={[0.24, 0, 0]} />,
  envelope: () => <group position={[0, 0.06, 0.08]}><Box at={[0, 0, 0]} size={[0.5, 0.34, 0.04]} c="#ffc93c" r={0.02} /><Box at={[-0.12, 0.05, 0.03]} size={[0.3, 0.02, 0.015]} c="#a8681c" turn={[0, 0, -0.6]} r={0.007} /><Box at={[0.12, 0.05, 0.03]} size={[0.3, 0.02, 0.015]} c="#a8681c" turn={[0, 0, 0.6]} r={0.007} /><Ball at={[0, -0.03, 0.04]} r={0.045} c="#c23a3a" /></group>,
  sandwich: () => <group position={[0, 0.06, 0.05]} rotation={[0.5, 0, 0]}>{[[-0.05, "#ffe0a3", 0.05], [0, "#4fb35c", 0.03], [0.035, "#ffc13b", 0.03], [0.08, "#ffe0a3", 0.05]].map(([y, c, h]) => <Box key={y} at={[0, y as number, 0]} size={[0.3, h as number, 0.24]} c={c as string} r={0.02} />)}</group>,
  bag: () => <group><Box at={[0, 0.2, 0]} size={[0.5, 0.4, 0.26]} c="#8a4a2a" r={0.09} /><Box at={[0, 0.29, 0.03]} size={[0.52, 0.22, 0.27]} c="#a8602f" r={0.07} /><Box at={[0, 0.2, 0.17]} size={[0.09, 0.12, 0.04]} c="#ffc93c" r={0.02} /><mesh position={[0, 0.42, 0]} material={m("#8a4a2a")}><torusGeometry args={[0.1, 0.022, 10, 24, Math.PI]} /></mesh></group>,
  tray: () => <group position={[0, 0.05, 0.12]}><Tube at={[0, 0, 0]} r1={0.3} r2={0.27} h={0.03} c="#cfd6e8" n={40} /><Tube at={[-0.1, 0.09, 0]} r1={0.06} r2={0.045} h={0.16} c="#ff9c7a" /><Tube at={[0.1, 0.09, 0.05]} r1={0.06} r2={0.045} h={0.16} c="#bfeaff" /></group>,
  phone: () => <group position={[0, 0.12, 0.06]}><Box at={[0, 0, 0]} size={[0.24, 0.42, 0.045]} c="#2a1a50" r={0.03} /><Box at={[0, 0, 0.025]} size={[0.2, 0.36, 0.01]} c="#7de0ff" glow r={0.004} /></group>,
  bigphone: () => <group><Box at={[0, 0, -0.32]} size={[1.3, 2.2, 0.14]} c="#2a1a50" r={0.07} /><Box at={[0, 0, -0.24]} size={[1.12, 1.98, 0.02]} c="#ffe9a8" glow r={0.009} /></group>,
  frame: () => <group position={[-0.28, 0.12, 0.06]}><Box at={[0, 0, 0]} size={[0.52, 0.44, 0.05]} c="#ffc93c" r={0.02} /><Box at={[0, 0, -0.03]} size={[0.42, 0.34, 0.02]} c="#8a6ab8" r={0.009} /></group>,
  lantern: () => <group><Tube at={[0, 0.04, 0]} r1={0.13} r2={0.15} h={0.07} c="#4b2a86" /><mesh position={[0, 0.2, 0]} material={LAMP}><cylinderGeometry args={[0.1, 0.1, 0.26, 20]} /></mesh><mesh position={[0, 0.4, 0]} material={m("#4b2a86")}><coneGeometry args={[0.17, 0.15, 20]} /></mesh></group>,
  pack: () => <group><Box at={[0, 0.42, 0]} size={[0.96, 0.84, 0.16]} c="#7a4fc0" r={0.05} />{[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} at={[-0.4 + i * 0.16, 0.86, 0]} size={[0.15, 0.14, 0.15]} c="#7a4fc0" turn={[0, 0, 0.78]} r={0.02} />)}<Box at={[0, 0.13, 0.01]} size={[0.97, 0.1, 0.17]} c="#ffd25e" r={0.03} /><mesh position={[0, 0.48, 0.1]} material={m("#ffd25e")}><octahedronGeometry args={[0.2, 0]} /></mesh></group>,
  purse: () => <group position={[0, 0.02, 0.08]}><Ball at={[0, 0, 0]} r={0.16} c="#a8602f" flatness={0.9} /><Tube at={[0, 0.16, 0]} r1={0.1} r2={0.06} h={0.08} c="#8a4a2a" />{[[-0.05, 0.22, 0], [0.05, 0.23, 0.02], [0, 0.26, -0.02]].map(([x, y, z], i) => <Tube key={i} at={[x, y, z]} r1={0.06} r2={0.06} h={0.02} c="#ffc93c" turn={[1.2, 0, i - 1]} />)}</group>,
  snack: () => <group><Ball at={[0, 0.02, 0]} r={0.16} c="#e8604c" /><Tube at={[0, 0.2, 0]} r1={0.014} r2={0.02} h={0.1} c="#4b2a26" n={8} /><mesh position={[0.07, 0.22, 0]} rotation-z={-0.7} scale={[0.5, 1, 0.3]} material={m("#4fb35c")}><sphereGeometry args={[0.07, 12, 8]} /></mesh></group>,
  paper: () => <group>{[-1, 1].map((s) => <group key={s} position={[s * 0.32, -0.1, 0]} rotation-z={s * -0.42}><Box at={[0, 0, 0]} size={[0.74, 0.03, 0.75]} c="#fff6e4" r={0.012} glow />{[0, 1, 2, 3].map((i) => <Box key={i} at={[0, 0, 0.379]} size={[0.6 - i * 0.1, 0.01, 0.01]} c="#4b2a86" r={0.004} />)}</group>)}</group>,
  key: () => <group rotation-z={0.5} position={[0, 0.1, 0.05]}><mesh position={[0, 0.27, 0]} material={m("#ffc93c")} castShadow><torusGeometry args={[0.12, 0.035, 12, 28]} /></mesh><Tube at={[0, -0.06, 0]} r1={0.033} r2={0.033} h={0.44} c="#ffc93c" n={14} /><Box at={[0.08, -0.22, 0]} size={[0.14, 0.05, 0.05]} c="#ffc93c" r={0.012} /><Box at={[0.07, -0.13, 0]} size={[0.11, 0.05, 0.05]} c="#ffc93c" r={0.012} /></group>,
  step: () => <Box at={[0, 0, 0]} size={[4.4, 0.3, 0.95]} c="#e8604c" r={0.05} />,
  glint: () => <Badge map={STAR} size={0.36} />,
  heart: () => <Solid geo={HEART} c="#ff3f74" />,
};
function Props() {
  const refs = useRef<(Group | null)[]>([]), all = useMemo(() => SHOTS.flatMap((s, i) => (s.things ?? []).map((p): [number, Prop] => [i, p])), []), { camera } = useThree();
  useFrame(() => all.forEach(([i, p], k) => {
    const g = refs.current[k]!, t = now.t, go = p.go;
    g.visible = i === now.shot && t >= (p.from ?? 0) && t < (p.until ?? 99); if (!g.visible) return;
    const u = go ? ease(go[0], go[1], t) : t / SHOTS[i].long, e = p.turn ?? [0, 0, 0], w = p.spin ?? [0, 0, 0];
    g.position.set(...mix(p.at, p.to, u)); g.position.y += (p.arc ?? 0) * Math.sin(Math.PI * u); g.scale.setScalar(p.big ?? 1); g.rotation.set(e[0] + w[0] * u, e[1] + w[1] * u, e[2] + w[2] * u);
    if (p.it === "heart") { g.quaternion.copy(camera.quaternion); g.scale.multiplyScalar(Math.min(1, (t - (p.from ?? 0)) * 6 + 0.2)); }
    if (p.it === "glint") { const u = (t - p.from!) / (p.until! - p.from!); g.quaternion.copy(camera.quaternion).multiply(spin.setFromAxisAngle(b.set(0, 0, 1), u * 1.6)); g.scale.setScalar(Math.sin(Math.PI * Math.min(1, u + 0.08)) * 1.3 + 0.05); }
  }));
  return <>{all.map(([, p], k) => { const It = THINGS[p.it]; return <group key={k} ref={(o) => { refs.current[k] = o; }}><It /></group>; })}</>;
}
function Lights() {
  const sky = useRef<HemisphereLight>(null), key = useRef<DirectionalLight>(null);
  useFrame(() => {
    const s = shot(), k = key.current!, night = NIGHT.has(s.place), l = s.look, [x, y, z] = s.sun ?? (LOOK ? [-4, 6.6, 3.4] : [-3.5, 6, 3.5]);
    sky.current!.color.set(night ? "#8a80ff" : "#ffe9d0"); sky.current!.groundColor.set(night ? "#5a2f9a" : "#c06a90"); sky.current!.intensity = night ? 0.9 : 0.95;
    k.color.set(night ? "#ffe6b0" : "#fff0cc"); k.intensity = night ? 2.3 : 2.5; k.target.position.set(l[0], l[1], l[2]); k.target.updateMatrixWorld(); k.position.set(l[0] + x * 1.5, l[1] + y * 1.5, l[2] + z * 1.5); glow.value.set(night ? "#ffd27a" : "#fff0c0");
    if (LOOK) { glow.value.multiplyScalar(CLAY ? 0.12 : 0.35); sunny.value = s.place === "hall" ? 1 : night ? 0 : 2; boil.value = CLAY ? Math.floor(now.t * 6) * 0.35 : now.t; if (!night) { sky.current!.color.set(CLAY ? "#ffe2c4" : "#f0d4e4"); sky.current!.groundColor.set(CLAY ? "#b06a58" : "#c98a90"); sky.current!.intensity = CLAY ? 1.35 : 1.75; k.color.set("#ffe0a8"); k.intensity = CLAY ? 3.6 : 3.1; } else if (s.place === "study" || s.place === "kitchen") { sky.current!.color.set("#6f7fd0"); sky.current!.groundColor.set("#5a3a70"); sky.current!.intensity = 0.95; k.color.set("#ffb765"); k.intensity = 2.5; } }
  });
  return <><hemisphereLight ref={sky} /><directionalLight ref={key} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.001} shadow-normalBias={0.09}><orthographicCamera attach="shadow-camera" args={[-5, 5, 5, -5, 0.1, 40]} /></directionalLight></>;
}

// ---- The ink, and the look of old film
const INKING = `
uniform sampler2D paint, number, normal, depth; uniform vec2 dot1; uniform float near, far, thick, seed, flash, night; varying vec2 vUv;
float far1(vec2 p) { float d = texture2D(depth, p).x * 2. - 1.; return 2. * near * far / (far + near - d * (far - near)); }
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p) { return soft(p) * .55 + soft(p * 2.1 + 7.) * .3 + soft(p * 4.3 + 3.) * .15; }
/** How much ink a pen of this width would leave here. */
float pen(vec2 p, float wide) {
  float ink = 0.;
  for (int i = 0; i < 12; i++) {
    float k = float(i) * .5235988; vec2 o = vec2(cos(k), sin(k)) * dot1 * wide;
    vec3 n1 = texture2D(number, p + o).rgb, n2 = texture2D(number, p - o).rgb; float d1 = far1(p + o), d2 = far1(p - o), dn = min(d1, d2);
    if (abs(d1 - d2) > .1 * dn + .05) ink += 1.; else if (distance(n1, n2) > .02) ink += .75;
    vec2 q = o * .4; vec3 a = texture2D(normal, p + q).xyz * 2. - 1., b = texture2D(normal, p - q).xyz * 2. - 1.;
    if (n1 != vec3(0.) && dot(a, b) < .3) ink += .5;
  }
  return ink;
}
void main() {
  vec2 page = vUv * vec2(1., 1.7778); float d = far1(vUv);
  // A hand is never quite steady, and presses harder in some places than others.
  #ifdef SOLID
  vec2 shake = vec2(0.);
  #else
  vec2 shake = vec2(cloud(page * 9. + seed * 1.7) - .5, cloud(page * 9. + 40. + seed * 2.3) - .5) * dot1 * thick * 2.6;
  #endif
  float press = .45 + 1.25 * cloud(page * 6. + 11. + seed * .3), close = clamp(4.2 / d, .16, 1.5), wide = thick * close * press;
  #ifdef SOLID
  float ink = 0.;
  #else
  float ink = smoothstep(1.6, 4.6, pen(vUv + shake, max(wide, thick * .16)));
  #endif
  // Colour is laid on separately and doesn't quite meet the line.
  #ifdef SOLID
  vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture2D(paint, vUv + (vec2(mod(float(i), 2.), floor(float(i) / 2.)) - .5) * dot1 * .5).rgb * .25;
  #else
  vec2 off = shake * .8 + dot1 * thick * vec2(.35, -.25); vec3 c = texture2D(paint, vUv + off).rgb;
  #endif
  // Corners and gaps are darker.
  float shut = 0.; float reach = clamp(.42 / d, .004, .09);
  for (int i = 0; i < 16; i++) { float k = float(i) * 2.399963 + rnd(floor(vUv / dot1 / 3.)) * 6.; vec2 o = vec2(cos(k), sin(k) * .5625) * reach * sqrt((float(i) + .5) / 16.); float e = d - far1(vUv + o); shut += smoothstep(.02, .14, e) * (1. - smoothstep(.35, .9, e)); }
  shut = smoothstep(.18, .75, shut / 16.);
  #ifdef SOLID
  shut *= .45;
  #endif
  vec3 shade = mix(vec3(.42, .26, .55), vec3(.32, .25, .75), night); c *= mix(vec3(1.), shade, shut * .8);
  // Brush hatching where it is dark, following the slope of the thing.
  float light = dot(c, vec3(.3, .59, .11)); vec3 nn = texture2D(normal, vUv).xyz * 2. - 1.; float lean = .8 + nn.x * .55; vec2 along = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * page * 95.;
  float hatch = smoothstep(.52, .64, sin(along.y + cloud(page * 14. + seed) * 3.5) * .5 + .5) * smoothstep(.3, .55, cloud(along * vec2(.05, .35))); bool solid = texture2D(number, vUv).rgb != vec3(0.);
  #ifndef SOLID
  if (solid && d < 14.) c *= 1. - hatch * .24 * smoothstep(.17, .05, light) - hatch * .22 * shut;
  #endif
  // The far away is paler and bluer.
  vec3 air = mix(vec3(1., .72, .42), vec3(.32, .13, .52), night); if (solid) c = mix(c, air, (1. - exp(-max(0., d - 7.) * mix(.028, .013, night))) * .82);
  // Gouache: the brush leaves streaks and the paper shows through.
  #ifndef SOLID
  c *= .9 + .22 * cloud(page * vec2(26., 9.)); c += (cloud(page * 170.) - .5) * .05 * (light + .15);
  #endif
  c = mix(c, vec3(.018, .007, .05), ink * (.96 - .2 * smoothstep(8., 40., d)));
  c = mix(c, vec3(1., .93, .7), flash);
  c *= 1. - .3 * pow(length(vUv - .5) * 1.25, 3.);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const HEAD = INKING.slice(0, INKING.indexOf("void main()"));
const FINISH = HEAD + `
vec3 mist(vec2 p, float lod) { vec3 c = vec3(0.); for (int i = 0; i < 12; i++) { float k = float(i) * 2.39996; c += min(textureLod(paint, p + vec2(cos(k), sin(k) * .5625) * sqrt((float(i) + .5) / 12.) * .0011 * exp2(lod), lod).rgb, vec3(1.6)); } return c / 12.; }
/** Paint in dabs: takes the calmest of four corners round a point. */
vec3 dab(vec2 p, float wide) {
  vec3 best = vec3(0.); float low = 1e9;
  for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 0 || q == 3 ? 1. : -1., q < 2 ? 1. : -1.); vec3 m1 = vec3(0.), m2 = vec3(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = texture2D(paint, p + s * vec2(float(i), float(j)) * dot1 * wide).rgb; m1 += c; m2 += c * c; } m1 /= 16.; vec3 v = abs(m2 / 16. - m1 * m1); float e = v.r + v.g + v.b; if (e < low) { low = e; best = m1; } }
  return best;
}
bool mine(vec2 p) { return texture2D(number, p).b > .98; }
void main() {
  vec2 page = vUv * vec2(1., 1.7778); float d = far1(vUv); bool own = mine(vUv); vec4 id = texture2D(number, vUv);
  vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture2D(paint, vUv + (vec2(mod(float(i), 2.), floor(float(i) / 2.)) - .5) * dot1).rgb * .25;
  float shut = 0., reach = clamp(.5 / d, .004, .11);
  for (int i = 0; i < 24; i++) { float k = float(i) * 2.399963 + rnd(floor(vUv / dot1 / 2.)) * 6.; vec2 o = vec2(cos(k), sin(k) * .5625) * reach * sqrt((float(i) + .5) / 24.); float e = d - far1(vUv + o); shut += smoothstep(.015, .12, e) * (1. - smoothstep(.35, .9, e)); }
  shut = smoothstep(.12, .8, shut / 24.);
  #ifdef CLAY
  float blur = smoothstep(4.6, 13., d) * 4.6 * thick;
  if (!own && blur > .3) { vec3 b1 = vec3(0.); float w = 0.; for (int i = 0; i < 40; i++) { float k = float(i) * 2.399963; vec2 q = vUv + vec2(cos(k), sin(k)) * dot1 * sqrt((float(i) + .5) / 40.) * blur; float ok = far1(q) > 4.4 ? 1. : 0.; b1 += min(texture2D(paint, q).rgb, vec3(3.)) * ok; w += ok; } if (w > 0.) c = b1 / w; }
  c *= mix(vec3(1.), vec3(.5, .27, .24), shut * .85);
  if (id.rgb != vec3(0.)) c = mix(c, vec3(1., .74, .46), (1. - exp(-max(0., d - 5.) * .026)) * .75);
  #else
  float wob = cloud(page * 30.) - .5;
  if (!own) c = dab(vUv + wob * dot1 * thick * 1.2, thick * .32 * clamp(5. / d, .45, 1.3));
  c *= mix(vec3(1.), vec3(.66, .5, .66), shut * (own ? .3 : .75));
  // Watercolour: pigment gathers in some places and thins in others, on rough paper.
  if (!own) { float wet = cloud(page * 5. + 3.), edge = smoothstep(.0, .05, abs(cloud(page * 7. + 9.) - .5)); c *= mix(vec3(.93, .87, .95), vec3(1.08, 1.05, 1.), wet) * (.95 + .05 * edge); c *= .97 + .06 * cloud(page * 150.); }
  if (id.rgb != vec3(0.)) c = mix(c, vec3(1., .76, .46), (1. - exp(-max(0., d - 5.) * .032)) * .8);
  vec2 shake = (vec2(cloud(page * 12. + seed), cloud(page * 12. + 30. + seed)) - .5) * dot1 * thick * .6;
  float line = smoothstep(1.4, 4., pen(vUv + shake, thick * (own ? .42 : .30) * clamp(5. / d, .3, 1.15)));
  c = mix(c, c * c * vec3(.30, .16, .20) + vec3(.035, .012, .02), line * (own ? .95 : .7 * exp(-max(0., d - 4.) * .07)));
  #endif
  // Bright places spill over.
  vec3 spill = max(mist(vUv, 4.) - .62, 0.) * .35 + max(mist(vUv, 6.) - .5, 0.) * .4; c += spill * vec3(1., .85, .62);
  c *= mix(vec3(1.05, .98, .94), vec3(1.), smoothstep(0., .8, vUv.y)); 
  c = mix(c, vec3(1., .93, .7), flash);
  c *= 1. - .34 * pow(length(vUv - .5) * 1.25, 3.);
  c = (c - .012) * 1.03; c = max(c, 0.) / (1. + max(vec3(0.), c - .8) * .55); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, own ? .92 : .84);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
function Film() {
  const { camera, advance, gl, scene, size } = useThree();
  const kit = useMemo(() => {
    const w = size.width * 2, h = size.height * 2, make = (type?: typeof HalfFloatType) => new WebGLRenderTarget(w, h, type ? { type } : { minFilter: NearestFilter, magFilter: NearestFilter });
    const paint = make(HalfFloatType), number = make(), normal = make(); paint.samples = 0; if (LOOK) { paint.texture.generateMipmaps = true; paint.texture.minFilter = LinearMipmapLinearFilter; paint.texture.magFilter = LinearFilter; } number.depthTexture = new DepthTexture(w, h);
    const mat = new ShaderMaterial({ vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: LOOK ? FINISH : INKING, defines: CLAY ? { CLAY: "" } : SOLID ? { SOLID: "" } : {}, depthTest: false, uniforms: { paint: { value: paint.texture }, number: { value: number.texture }, normal: { value: normal.texture }, depth: { value: number.depthTexture }, dot1: { value: new Vector2(1 / w, 1 / h) }, near: { value: 0.05 }, far: { value: 200 }, thick: { value: 1 }, seed: { value: 0 }, night: { value: 0 }, flash: { value: 0 } } });
    const s = new Scene(); s.add(new ThreeMesh(new PlaneGeometry(2, 2), mat));
    return { paint, number, normal, mat, s, cam: new OrthographicCamera(), way: new MeshNormalMaterial() };
  }, [size.width, size.height]);
  useEffect(() => { Object.assign(window, { shots: SHOTS.map((s) => [s.name, s.long]), step: (i: number, t: number) => { now.shot = i; now.t = Math.floor(t * 12 + 0.01) / 12; advance(performance.now() / 1000); }, drawn: () => gl.info.render.triangles }); }, [advance, gl]);
  useFrame(() => {
    const s = shot(), u = s.ease ? ease(0, 1, now.t / s.long) : now.t / s.long, c = camera as PerspectiveCamera;
    c.position.set(...mix(s.cam, s.camTo, u)); c.lookAt(...mix(s.look, s.lookTo, u)); c.rotateZ((s.roll ?? 0) + ((s.rollTo ?? s.roll ?? 0) - (s.roll ?? 0)) * u);
    if (s.shake) { c.position.y += Math.sin(now.t * 61) * s.shake; c.position.x += Math.cos(now.t * 47) * s.shake; }
    c.fov = s.fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }, -1);
  useFrame(() => {
    const { paint, number, normal, mat, s, cam, way } = kit, f = shot().flash, meshes: [Mesh, Mesh["material"], boolean][] = [];
    gl.toneMapping = NoToneMapping; gl.shadowMap.type = PCFSoftShadowMap;
    (scene.background as Color).set("#2b1a5c");
    gl.setRenderTarget(paint); gl.render(scene, camera);
    const back = (scene.background as Color).clone(); (scene.background as Color).set("#000");
    scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { meshes.push([m, m.material, m.visible]); if (m.userData.face || m.userData.sky) m.visible = false; } });
    const shadows = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(normal); scene.overrideMaterial = way; gl.render(scene, camera); scene.overrideMaterial = null;
    for (const [m] of meshes) m.material = idOf(m);
    gl.setRenderTarget(number); gl.render(scene, camera);
    for (const [m, was, seen] of meshes) { m.material = was; m.visible = seen; }
    gl.shadowMap.autoUpdate = shadows; (scene.background as Color).copy(back);
    mat.uniforms.thick.value = size.width / 1080 * 7; mat.uniforms.night.value = NIGHT.has(shot().place) ? 1 : 0; mat.uniforms.seed.value = Math.floor(now.t * 6) + now.shot * 9; mat.uniforms.flash.value = f === undefined ? 0 : now.t < f + 0.09 ? 0.9 : now.t < f + 0.17 ? 0.4 : 0;
    gl.setRenderTarget(null); gl.render(s, cam);
  }, 1);
  return null;
}
function Everyone() {
  useEffect(() => { Object.assign(window, { everyone: true }); }, []);
  return <>{(Object.keys(CAST) as Who[]).filter((w) => SHOTS.some((s) => s.parts[w])).map((w) => <Actor key={w} who={w} />)}</>;
}
createRoot(document.getElementById("root")!).render(
  <Canvas shadows="basic" flat frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ fov: 40, near: 0.05, far: 200 }} scene={{ background: new Color("#2b1a5c") }}>
    <Lights /><Sets /><Props /><Rain />{ANIME && <Petals />}
    <Suspense fallback={null}><Everyone /></Suspense>
    <Film />
  </Canvas>,
);
