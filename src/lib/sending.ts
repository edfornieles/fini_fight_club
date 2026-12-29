/** What people send us: a game, a 3D thing, or something else. Saved by migrations 0055 and 0056, and private until
 *  somebody has said yes on /make/look and it has been put in by hand. */
import { supabase } from "./supabase";

export type What = "game" | "thing" | "other";
export type Part = "glb" | "zip" | "jpg" | "png";
export type Stage = "sent" | "change" | "yes" | "in" | "no" | "out";
export type Entry = { id: number; kind: What; file: string; name: string; credit: string; size: number; stage: Stage; note: string; link: string | null; line: string; colour: number; parts: Part[]; share: boolean };
export const FIELDS = "id,kind,file,name,credit,size,stage,note,link,line,colour,parts,share";
export const RAYS: [string, string, string][] = [["Mint", "#1fb89a", "#45d1b5"], ["Coral", "#ff725a", "#ff927f"], ["Sky", "#2f8fe6", "#5aabf2"], ["Pink", "#ee5fa7", "#f783be"], ["Leaf", "#5aa832", "#79c452"]];
const TYPES: Record<Part, string> = { glb: "model/gltf-binary", zip: "application/zip", jpg: "image/jpeg", png: "image/png" };
export const storeOf = (part: Part) => (part === "glb" ? "library-things" : "maker-files");

/** Removes an entry's files. `path` is <maker>/<file>, with no ending. */
export async function removeFiles(path: string, parts: Part[]) {
  for (const p of parts) await supabase.storage.from(storeOf(p)).remove([`${path}.${p}`]);
}

/** Puts the files away, then the words. If either fails, nothing is left behind. Answers with what to tell them, or "". */
export async function sendFiles(me: string, files: Partial<Record<Part, Blob>>, save: (file: string, parts: Part[]) => PromiseLike<{ error: { message: string } | null }>, before?: Entry | null): Promise<string> {
  const file = crypto.randomUUID(), done: Part[] = [];
  let problem = "";
  for (const [part, blob] of Object.entries(files) as [Part, Blob | undefined][]) {
    if (!blob) continue;
    const { error } = await supabase.storage.from(storeOf(part)).upload(`${me}/${file}.${part}`, new Blob([blob], { type: TYPES[part] }), { contentType: TYPES[part] });
    if (error) {
      // The store says no when it's full (maker_room), and otherwise only when the internet drops.
      problem = part !== "glb" && /row-level security|violates/.test(error.message) ? "We've run out of room for files just now. Send it without the ZIP, or try again next week." : "That didn't send. Try again in a while.";
      break;
    }
    done.push(part);
  }
  if (!problem) {
    const { error } = await save(file, done);
    if (error) problem = /thirty/.test(error.message) ? "That's thirty, which is as many as we can look at from one person." : "That didn't send. Check what you typed, or try again in a while.";
  }
  if (problem) await removeFiles(`${me}/${file}`, done);
  else if (before) await removeFiles(`${me}/${before.file}`, before.parts);
  return problem;
}
