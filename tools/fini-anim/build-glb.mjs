#!/usr/bin/env node
/**
 * Compile a declarative Fini animation recipe (.mjs) into a spec-compliant
 * glTF 2.0 binary (.glb) matching the exact 42-node Fini skeleton.
 *
 * Usage:
 *   node tools/fini-anim/build-glb.mjs tools/fini-anim/recipes/fin_dojo_bow.mjs [out.glb]
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  DEFAULT_REF_GLB,
  loadCanonicalRig,
  quatDot,
  quatFromEulerDeg,
  quatMul,
  quatNormalize,
  sampleTrack,
  writeGlb,
} from "./rig.mjs";

const recipeArg = process.argv[2];
if (!recipeArg) {
  console.error("Usage: node tools/fini-anim/build-glb.mjs <recipe.mjs> [output.glb]");
  process.exit(1);
}

const recipePath = path.resolve(recipeArg);
const recipeMod = await import(pathToFileURL(recipePath).href);
const recipe = recipeMod.default ?? recipeMod.recipe;
if (!recipe || !recipe.name || !recipe.duration) {
  throw new Error(`Recipe ${recipePath} must export default { name, duration, fps, bones, ... }`);
}

const fps = recipe.fps ?? 24;
const duration = recipe.duration;
const frameCount = Math.max(2, Math.round(duration * fps) + 1);
const times = Array.from({ length: frameCount }, (_, i) =>
  i === frameCount - 1 ? duration : (i / (frameCount - 1)) * duration,
);

const rig = loadCanonicalRig(recipe.refGlb ?? DEFAULT_REF_GLB);
const outPath = path.resolve(process.argv[3] ?? `public/anim/${recipe.name}.glb`);

// Skip CHAR (root wrapper) just like native Fini GLBs (41 animated nodes × 3 TRS = 123 channels).
const animatedIndices = rig.nodes
  .map((n, i) => ({ name: n.name, i }))
  .filter((x) => x.name !== "CHAR");

// ── Bake per-node TRS tracks ────────────────────────────────────────────────
const binaryParts = [];
let byteOffset = 0;
const bufferViews = [];
const accessors = [];

function pushFloatArray(values, type, trackMinMax = false) {
  const arr = new Float32Array(values);
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const pad = (4 - (buf.length % 4)) % 4;
  const viewIdx = bufferViews.length;
  bufferViews.push({
    buffer: 0,
    byteOffset,
    byteLength: buf.length,
  });
  binaryParts.push(buf);
  if (pad) binaryParts.push(Buffer.alloc(pad));
  byteOffset += buf.length + pad;

  const comps = type === "SCALAR" ? 1 : type === "VEC3" ? 3 : 4;
  const acc = {
    bufferView: viewIdx,
    componentType: 5126, // FLOAT
    count: arr.length / comps,
    type,
  };
  if (trackMinMax && comps === 1) {
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] < mn) mn = arr[i];
      if (arr[i] > mx) mx = arr[i];
    }
    acc.min = [mn];
    acc.max = [mx];
  }
  const idx = accessors.length;
  accessors.push(acc);
  return idx;
}

const timeAccIdx = pushFloatArray(times, "SCALAR", true);
const samplers = [];
const channels = [];

for (const { name, i: nodeIdx } of animatedIndices) {
  const node = rig.nodes[nodeIdx];
  const spec = recipe.bones?.[name] ?? {};
  const proc = recipe.procedural;

  const tVals = [];
  const rVals = [];
  const sVals = [];
  let prevQ = null;

  for (let f = 0; f < frameCount; f++) {
    const t = times[f];
    const phase = duration > 0 ? t / duration : 0;

    // 1. Additive Euler delta (degrees) over rest pose.
    let dRot = spec.rot ? sampleTrack(spec.rot, t, [0, 0, 0]) : [0, 0, 0];
    let dPos = spec.pos ? sampleTrack(spec.pos, t, [0, 0, 0]) : [0, 0, 0];
    let dScale = spec.scale ? sampleTrack(spec.scale, t, [1, 1, 1]) : [1, 1, 1];

    // 2. Optional subtle procedural life (breathing, secondary belly bounce)
    if (proc) {
      const env = proc(name, t, phase, { dPos, dRot, dScale });
      if (env?.dPos) dPos = [dPos[0] + env.dPos[0], dPos[1] + env.dPos[1], dPos[2] + env.dPos[2]];
      if (env?.dRot) dRot = [dRot[0] + env.dRot[0], dRot[1] + env.dRot[1], dRot[2] + env.dRot[2]];
      if (env?.dScale) dScale = [dScale[0] * env.dScale[0], dScale[1] * env.dScale[1], dScale[2] * env.dScale[2]];
    }

    // Force exact frame-0 closure on looping clips so zero seam pops occur.
    if (recipe.loop && f === frameCount - 1) {
      tVals.push(tVals[0], tVals[1], tVals[2]);
      rVals.push(rVals[0], rVals[1], rVals[2], rVals[3]);
      sVals.push(sVals[0], sVals[1], sVals[2]);
      continue;
    }

    const pos = [
      node.translation[0] + dPos[0],
      node.translation[1] + dPos[1],
      node.translation[2] + dPos[2],
    ];
    let q = quatNormalize(quatMul(node.rotation, quatFromEulerDeg(dRot[0], dRot[1], dRot[2])));
    // Enforce quaternion hemisphere continuity for clean SLERP in Three.js.
    if (prevQ && quatDot(prevQ, q) < 0) {
      q = [-q[0], -q[1], -q[2], -q[3]];
    }
    prevQ = q;

    const sc = [
      node.scale[0] * dScale[0],
      node.scale[1] * dScale[1],
      node.scale[2] * dScale[2],
    ];

    tVals.push(pos[0], pos[1], pos[2]);
    rVals.push(q[0], q[1], q[2], q[3]);
    sVals.push(sc[0], sc[1], sc[2]);
  }

  for (const [pathName, vals, type] of [
    ["translation", tVals, "VEC3"],
    ["rotation", rVals, "VEC4"],
    ["scale", sVals, "VEC3"],
  ]) {
    const outAccIdx = pushFloatArray(vals, type, false);
    const samplerIdx = samplers.length;
    samplers.push({
      input: timeAccIdx,
      output: outAccIdx,
      interpolation: "LINEAR",
    });
    channels.push({
      sampler: samplerIdx,
      target: { node: nodeIdx, path: pathName },
    });
  }
}

const binBuf = Buffer.concat(binaryParts);
const gltf = {
  asset: { version: "2.0", generator: "fini-anim-studio/1.0" },
  scene: rig.scene,
  scenes: rig.scenes,
  nodes: rig.nodes,
  buffers: [{ byteLength: binBuf.length }],
  bufferViews,
  accessors,
  animations: [
    {
      name: recipe.name,
      samplers,
      channels,
    },
  ],
};

const totalBytes = writeGlb(outPath, gltf, binBuf);
console.log(
  `✓ Built ${path.relative(process.cwd(), outPath)} (${(totalBytes / 1024).toFixed(1)} KB, ${frameCount} frames @ ${fps}fps, ${duration.toFixed(2)}s, ${channels.length} channels)`,
);
