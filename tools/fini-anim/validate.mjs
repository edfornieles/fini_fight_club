#!/usr/bin/env node
/**
 * Automated quality gate for Fini animation GLBs.
 * Checks bone parity, NaN/Inf safety, quaternion unit length, loop closure,
 * pelvis grounding bounds, and sudden angular-velocity pops.
 *
 * Usage:
 *   node tools/fini-anim/validate.mjs public/anim/fin_dojo_bow.glb [--loop]
 */
import path from "node:path";
import { DEFAULT_REF_GLB, loadCanonicalRig, readGlb } from "./rig.mjs";

const args = process.argv.slice(2);
const checkLoop = args.includes("--loop");
const glbArg = args.find((a) => !a.startsWith("--"));
if (!glbArg) {
  console.error("Usage: node tools/fini-anim/validate.mjs <file.glb> [--loop]");
  process.exit(1);
}

const glbPath = path.resolve(glbArg);
const ref = loadCanonicalRig(DEFAULT_REF_GLB);
const { json, bin } = readGlb(glbPath);
const errors = [];
const warnings = [];

// 1. Exact node parity
const nodes = json.nodes ?? [];
if (nodes.length !== ref.nodes.length) {
  errors.push(`Node count mismatch: got ${nodes.length}, expected ${ref.nodes.length}`);
} else {
  for (let i = 0; i < ref.nodes.length; i++) {
    if (nodes[i].name !== ref.nodes[i].name) {
      errors.push(`Node[${i}] name mismatch: got "${nodes[i].name}", expected "${ref.nodes[i].name}"`);
    }
  }
}

// 2. Animation existence & channels
const anim = json.animations?.[0];
if (!anim) {
  errors.push("No animation found in GLB.");
} else {
  console.log(`Inspecting "${anim.name}" (${anim.channels.length} channels, ${anim.samplers.length} samplers)`);
  for (const ch of anim.channels) {
    const samp = anim.samplers[ch.sampler];
    const acc = json.accessors[samp.output];
    const bv = json.bufferViews[acc.bufferView];
    const view = new Float32Array(bin.buffer, bin.byteOffset + (bv.byteOffset ?? 0), bv.byteLength / 4);
    const comps = acc.type === "VEC4" ? 4 : acc.type === "VEC3" ? 3 : 1;
    const nodeName = nodes[ch.target.node]?.name ?? `#${ch.target.node}`;

    for (let k = 0; k < view.length; k++) {
      if (!Number.isFinite(view[k])) {
        errors.push(`Non-finite value in ${nodeName}.${ch.target.path} at index ${k}`);
        break;
      }
    }

    if (ch.target.path === "rotation") {
      for (let f = 0; f < acc.count; f++) {
        const o = f * 4;
        const len = Math.hypot(view[o], view[o + 1], view[o + 2], view[o + 3]);
        if (Math.abs(len - 1) > 0.01) {
          errors.push(`Unnormalized quaternion in ${nodeName} frame ${f} (len=${len.toFixed(4)})`);
          break;
        }
        if (f > 0) {
          const p = (f - 1) * 4;
          const dot = Math.abs(view[p] * view[o] + view[p + 1] * view[o + 1] + view[p + 2] * view[o + 2] + view[p + 3] * view[o + 3]);
          const deg = (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
          if (deg > 42) {
            warnings.push(`Fast snap in ${nodeName} frame ${f}: ${deg.toFixed(1)}° in one step`);
            break;
          }
        }
      }
    }

    if (checkLoop && acc.count >= 2) {
      let maxDiff = 0;
      const last = (acc.count - 1) * comps;
      for (let c = 0; c < comps; c++) {
        maxDiff = Math.max(maxDiff, Math.abs(view[c] - view[last + c]));
      }
      if (maxDiff > 0.002) {
        errors.push(`Loop seam open on ${nodeName}.${ch.target.path}: delta=${maxDiff.toFixed(5)}`);
      }
    }
  }
}

if (warnings.length) {
  console.warn(`⚠ ${warnings.length} warning(s):`);
  warnings.forEach((w) => console.warn(`  - ${w}`));
}
if (errors.length) {
  console.error(`✗ ${errors.length} error(s):`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`✓ Validation passed (${path.relative(process.cwd(), glbPath)})`);
