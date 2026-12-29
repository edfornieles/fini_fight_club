/** Checks a 3D file somebody wants to send, and takes out what it says about them: Blender's notes and copyright line,
 *  and where and when a photo in it was taken. Only plain GLB files that open everywhere get through. */
export const MOST_BYTES = 5 * 1024 * 1024, MOST_TRIANGLES = 50_000, MOST_PIXELS = 2048;
export type ThingFile = { bytes: ArrayBuffer; triangles: number };
/** Its message is written for the person sending the file. */
export class NotThis extends Error {}

const OPENS_ANYWHERE = /^KHR_(materials_\w+|texture_transform|lights_punctual)$/;
/* eslint-disable @typescript-eslint/no-explicit-any */
export function checkThing(file: ArrayBuffer): ThingFile {
  if (file.byteLength > MOST_BYTES) throw new NotThis("That's over 5 MB. Smaller pictures on the model usually fix it.");
  const v = new DataView(file);
  if (file.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) throw new NotThis("That isn't a GLB file. In Blender, choose File, Export, glTF 2.0, and pick the GLB format.");
  let json: any, bin = new Uint8Array(0);
  try {
    for (let at = 12; at + 8 <= file.byteLength; ) {
      const long = v.getUint32(at, true), kind = v.getUint32(at + 4, true), part = new Uint8Array(file, at + 8, long);
      if (kind === 0x4e4f534a && !json) json = JSON.parse(new TextDecoder().decode(part));
      else if (kind === 0x004e4942 && !bin.length) bin = part.slice();
      at += 8 + long;
    }
  } catch { json = null; }
  if (!json || typeof json !== "object") throw new NotThis("That file is damaged. Try exporting it again.");
  const list = (k: string): any[] => (Array.isArray(json[k]) ? json[k] : []);
  if ([...list("buffers"), ...list("images")].some((x) => x?.uri !== undefined)) throw new NotThis("Part of it is in another file. Export it as one GLB, with its pictures inside.");
  const odd = [...new Set<string>([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])])].find((x) => !OPENS_ANYWHERE.test(x));
  if (odd) throw new NotThis(/draco|meshopt|quantiz/i.test(odd) ? "It's compressed, and some programs can't open that. Export it again with compression off." : `It uses ${odd}, which some programs can't open.`);

  const accessors = list("accessors"), triangles = list("meshes").flatMap((m) => m.primitives ?? []).reduce((n: number, p: any) => {
    const count = Number(accessors[p.indices ?? p.attributes?.POSITION]?.count) || 0, mode = p.mode ?? 4;
    return n + (mode === 4 ? count / 3 : mode > 4 ? Math.max(0, count - 2) : 0);
  }, 0);
  if (!triangles) throw new NotThis("There's nothing in it to see.");
  if (triangles > MOST_TRIANGLES) throw new NotThis(`It has ${Math.round(triangles).toLocaleString("en-GB")} triangles. Get it under 50,000, so that games run well on a phone.`);

  for (const image of list("images")) {
    const view = list("bufferViews")[image.bufferView];
    if (!view) throw new NotThis("One of its pictures is missing. Try exporting it again.");
    const from = view.byteOffset ?? 0, clean = cleanPicture(bin.subarray(from, from + view.byteLength));
    if (Math.max(clean.wide, clean.tall) > MOST_PIXELS) throw new NotThis(`One of its pictures is ${clean.wide} by ${clean.tall}. Make it 2,048 or smaller.`);
    bin.fill(0, from, from + view.byteLength);
    bin.set(clean.bytes, from);
    view.byteLength = clean.bytes.length;
  }
  json.asset = { version: "2.0" };
  forget(json);

  const text = new TextEncoder().encode(JSON.stringify(json)), a = Math.ceil(text.length / 4) * 4, b = Math.ceil(bin.length / 4) * 4;
  const out = new Uint8Array(20 + a + (b ? 8 + b : 0)), w = new DataView(out.buffer);
  [0x46546c67, 2, out.length, a, 0x4e4f534a].forEach((n, i) => w.setUint32(i * 4, n, true));
  out.fill(32, 20, 20 + a);
  out.set(text, 20);
  if (b) {
    w.setUint32(20 + a, b, true);
    w.setUint32(24 + a, 0x004e4942, true);
    out.set(bin, 28 + a);
  }
  return { bytes: out.buffer, triangles: Math.round(triangles) };
}

/** Notes left by whoever or whatever made the file. The names of a face's shapes are kept, because games need them. */
function forget(x: any) {
  if (!x || typeof x !== "object") return;
  if (x.extras) {
    const names = x.extras.targetNames;
    if (Array.isArray(names)) x.extras = { targetNames: names }; else delete x.extras;
  }
  Object.values(x).forEach(forget);
}

function cleanPicture(p: Uint8Array): { bytes: Uint8Array; wide: number; tall: number } {
  const v = new DataView(p.buffer, p.byteOffset, p.byteLength), keep: Uint8Array[] = [];
  let wide = 0, tall = 0;
  try {
    if (v.getUint32(0) === 0x89504e47) {
      keep.push(p.subarray(0, 8));
      for (let at = 8; at < p.length; ) {
        const long = v.getUint32(at) + 12, kind = String.fromCharCode(...p.subarray(at + 4, at + 8));
        if (kind === "IHDR") { wide = v.getUint32(at + 8); tall = v.getUint32(at + 12); }
        if (!/^(tEXt|zTXt|iTXt|eXIf|tIME|caBX)$/.test(kind)) keep.push(p.subarray(at, at + long));
        at += long;
        if (kind === "IEND") break;
      }
    } else if (v.getUint16(0) === 0xffd8) {
      keep.push(p.subarray(0, 2));
      for (let at = 2; at < p.length; ) {
        const kind = v.getUint16(at);
        // The end. Phones hide a second picture after it, with its own place and time.
        if (kind === 0xffd9) { keep.push(p.subarray(at, at + 2)); break; }
        const long = v.getUint16(at + 2) + 2;
        if (kind === 0xffda) { // the picture itself, up to the next marker
          let end = at + long;
          while (end + 1 < p.length && !(p[end] === 0xff && p[end + 1] !== 0 && p[end + 1] !== 0xff && (p[end + 1] < 0xd0 || p[end + 1] > 0xd7))) end++;
          if (end + 1 >= p.length) end = p.length;
          keep.push(p.subarray(at, end));
          at = end;
          continue;
        }
        if (kind >= 0xffc0 && kind <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(kind)) { tall = v.getUint16(at + 5); wide = v.getUint16(at + 7); }
        // Everything a camera or a program adds about itself, except the two that change the colours.
        if (!((kind >= 0xffe1 && kind <= 0xffef && kind !== 0xffe2 && kind !== 0xffee) || kind === 0xfffe)) keep.push(p.subarray(at, at + long));
        at += long;
      }
    }
  } catch { wide = 0; }
  if (!wide || !tall) throw new NotThis("One of its pictures isn't a PNG or a JPG. Change it and export again.");
  const bytes = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  keep.reduce((at, k) => (bytes.set(k, at), at + k.length), 0);
  return { bytes, wide, tall };
}
