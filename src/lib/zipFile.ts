/** Reads what is inside a ZIP without unpacking it, for the game files people send. Nothing in it is ever run. */
export const MOST_ZIP = 50 * 1024 * 1024;
export type Kind = "models" | "pictures" | "sounds" | "others";
export type Inside = { name: string; kind: Kind; size: number; packed: number; at: number; how: number };
/** Its message is written for the person sending the file. */
export class NotThisZip extends Error {}

const KINDS: [Kind, RegExp][] = [["models", /\.(glb|gltf|fbx|obj|blend|dae|stl)$/i], ["pictures", /\.(png|jpe?g|webp|gif|svg|psd|kra|aseprite)$/i], ["sounds", /\.(mp3|wav|ogg|m4a|flac|mid)$/i]];
const PROGRAM = /\.(exe|msi|dmg|pkg|app|bat|cmd|scr|apk|ipa|jar|vbs|ps1|iso|lnk|deb|rpm)$/i;

export async function readZip(file: Blob): Promise<Inside[]> {
  if (file.size > MOST_ZIP) throw new NotThisZip("That's over 50 MB. Leave out anything the game doesn't need, or send it without the files.");
  const end = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer());
  let e = end.byteLength - 22;
  while (e >= 0 && end.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new NotThisZip("That isn't a ZIP. On a Mac, right-click the folder and choose Compress. On Windows, right-click it and choose Compress to ZIP.");
  const count = end.getUint16(e + 10, true), from = end.getUint32(e + 16, true), long = end.getUint32(e + 12, true);
  if (from + long > file.size) throw new NotThisZip("That ZIP is damaged. Try making it again.");
  const bytes = await file.slice(from, from + long).arrayBuffer(), v = new DataView(bytes), out: Inside[] = [];
  try {
    for (let i = 0, at = 0; i < count; i++) {
      if (v.getUint32(at, true) !== 0x02014b50) throw new RangeError();
      const n = v.getUint16(at + 28, true), name = new TextDecoder().decode(new Uint8Array(bytes, at + 46, n));
      if (v.getUint16(at + 8, true) & 1) throw new NotThisZip("That ZIP has a password on it. Make one without.");
      // Folders, and what a Mac adds by itself.
      if (!/\/$|^__MACOSX\/|(^|\/)\.DS_Store$/.test(name)) {
        const program = name.split("/").find((p) => PROGRAM.test(p));
        if (program) throw new NotThisZip(`There's a program in it (${program}). Take it out: we only open the files games are made from.`);
        if (/(^|\/)\.env(\.|$)/.test(name)) throw new NotThisZip("There's a .env file in it, and those often hold passwords. Take it out first.");
        if (/(^|\/)(node_modules|\.git)\//.test(name)) throw new NotThisZip("Leave out the node_modules and .git folders. They're big, and we don't need them.");
        out.push({ name, kind: KINDS.find(([, is]) => is.test(name))?.[0] ?? "others", how: v.getUint16(at + 10, true), packed: v.getUint32(at + 20, true), size: v.getUint32(at + 24, true), at: v.getUint32(at + 42, true) });
      }
      at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
  } catch (x) {
    if (x instanceof NotThisZip) throw x;
    throw new NotThisZip("That ZIP is damaged. Try making it again.");
  }
  if (!out.length) throw new NotThisZip("There's nothing in that ZIP.");
  return out;
}

/** "6 models, 12 pictures, 40 others" */
export function counted(all: Inside[]): string {
  return (["models", "pictures", "sounds", "others"] as Kind[]).map((k) => [all.filter((f) => f.kind === k).length, k] as const).filter(([n]) => n)
    .map(([n, k]) => `${n.toLocaleString("en-GB")} ${k === "others" ? (n === 1 ? "other file" : "other files") : n === 1 ? k.slice(0, -1) : k}`).join(", ");
}

/** One file out of it, stopping if it turns out bigger than `most`, whatever the ZIP claims. */
export async function takeOut(zip: Blob, it: Inside, most: number): Promise<ArrayBuffer> {
  const head = new DataView(await zip.slice(it.at, it.at + 30).arrayBuffer());
  if (head.getUint32(0, true) !== 0x04034b50 || (it.how !== 0 && it.how !== 8)) throw new Error("damaged");
  const from = it.at + 30 + head.getUint16(26, true) + head.getUint16(28, true), packed = zip.slice(from, from + it.packed);
  const reader = (it.how ? packed.stream().pipeThrough(new DecompressionStream("deflate-raw")) : packed.stream()).getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) { void reader.cancel(); throw new Error("too big"); }
    parts.push(value);
  }
  return new Blob(parts as BlobPart[]).arrayBuffer();
}
