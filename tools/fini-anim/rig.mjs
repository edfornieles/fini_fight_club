/**
 * Canonical Fini 42-node rig extractor + quaternion/easing math helpers.
 * Reads the exact node hierarchy and rest pose directly from a real verified
 * Fini animation GLB so every authored clip retargets 1:1 with zero drift.
 */
import fs from "node:fs";
import path from "node:path";

export const DEFAULT_REF_GLB = path.resolve("public/anim/fin_neutral_idle.glb");

export function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32LE(0) !== 0x46546c67) {
    throw new Error(`Not a valid GLB file: ${filePath}`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`Unsupported glTF version ${version} in ${filePath}`);
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) throw new Error(`First GLB chunk is not JSON in ${filePath}`);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const binStart = 20 + jsonLen;
  let bin = null;
  if (binStart + 8 <= buf.length) {
    const binLen = buf.readUInt32LE(binStart);
    const binType = buf.readUInt32LE(binStart + 4);
    if (binType === 0x004e4942) {
      bin = buf.subarray(binStart + 8, binStart + 8 + binLen);
    }
  }
  return { json, bin };
}

export function writeGlb(filePath, json, binBuf) {
  const jsonRaw = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]); // space padding per spec

  const binPad = (4 - (binBuf.length % 4)) % 4;
  const binChunk = Buffer.concat([binBuf, Buffer.alloc(binPad, 0x00)]);

  const totalLen = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]));
  return totalLen;
}

/** Read the exact 42-node rig + rest TRS from a reference animation GLB. */
export function loadCanonicalRig(refPath = DEFAULT_REF_GLB) {
  const { json } = readGlb(refPath);
  const nodes = (json.nodes ?? []).map((n) => ({
    name: n.name,
    children: n.children ? [...n.children] : undefined,
    translation: n.translation ? [...n.translation] : [0, 0, 0],
    rotation: n.rotation ? [...n.rotation] : [0, 0, 0, 1],
    scale: n.scale ? [...n.scale] : [1, 1, 1],
  }));
  const byName = new Map();
  nodes.forEach((n, i) => byName.set(n.name, i));
  return {
    nodes,
    byName,
    scenes: json.scenes ?? [{ nodes: [nodes.length - 1] }],
    scene: json.scene ?? 0,
  };
}

// ── Quaternion & Vector Math (glTF [x, y, z, w]) ───────────────────────────
export function quatFromEulerDeg(rx = 0, ry = 0, rz = 0) {
  const d = Math.PI / 180;
  const x = (rx * d) / 2;
  const y = (ry * d) / 2;
  const z = (rz * d) / 2;
  const cx = Math.cos(x), sx = Math.sin(x);
  const cy = Math.cos(y), sy = Math.sin(y);
  const cz = Math.cos(z), sz = Math.sin(z);
  return quatNormalize([
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ]);
}

export function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

/** Shortest-arc SLERP between two unit quaternions. */
export function quatSlerp(a, b, t) {
  let [bx, by, bz, bw] = b;
  let dot = quatDot(a, b);
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    return quatNormalize([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
  const sin0 = Math.sin(theta0);
  const wA = Math.sin((1 - t) * theta0) / sin0;
  const wB = Math.sin(t * theta0) / sin0;
  return quatNormalize([
    a[0] * wA + bx * wB,
    a[1] * wA + by * wB,
    a[2] * wA + bz * wB,
    a[3] * wA + bw * wB,
  ]);
}

// ── Artist-friendly easing curves ───────────────────────────────────────────
export const EASE = {
  linear: (t) => t,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  softOvershoot: (t) => {
    const c1 = 1.1;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

/** Evaluate a keyframed channel [{ t, v, ease? }] at time `time`. */
export function sampleTrack(keys, time, def = [0, 0, 0]) {
  if (!keys || keys.length === 0) return def;
  if (time <= keys[0].t) return keys[0].v;
  if (time >= keys[keys.length - 1].t) return keys[keys.length - 1].v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (time >= a.t && time <= b.t) {
      const span = Math.max(1e-6, b.t - a.t);
      const u = (time - a.t) / span;
      const easeFn = EASE[b.ease ?? a.ease ?? "inOutSine"] ?? EASE.inOutSine;
      const e = easeFn(u);
      return a.v.map((val, idx) => val + (b.v[idx] - val) * e);
    }
  }
  return keys[keys.length - 1].v;
}
