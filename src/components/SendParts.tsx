/** Parts the forms on /make/send share. */
import { useState } from "react";
import { counted, NotThisZip, readZip, type Inside } from "../lib/zipFile";

export const RULES = "https://github.com/edfornieles/finiboo-pack/blob/main/LICENSE.md";
export type PickedZip = { file: File; inside: Inside[] };

export function Credit({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label>Who made it?
      <input required maxLength={24} pattern="[^@\/]*[^@\/\s][^@\/]*" title="A made-up name, without @ or /" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} placeholder="mossbyte" />
      <small>Everyone will see this. Make a name up, and don't use your real one.</small>
    </label>
  );
}

export function ZipPicker({ label, hint, zip, onPick }: { label: string; hint: string; zip: PickedZip | null; onPick: (z: PickedZip | null) => void }) {
  const [wrong, setWrong] = useState("");
  async function choose(file?: File) {
    if (!file) return;
    setWrong("");
    try { onPick({ file, inside: await readZip(file) }); }
    catch (e) { onPick(null); setWrong(e instanceof NotThisZip ? e.message : "We couldn't open that ZIP. Try making it again."); }
  }
  return (
    <div className="make__zip">
      <label className="make__file">{label}
        <input type="file" accept=".zip,application/zip" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        <span>{zip ? "Choose another ZIP" : "Choose a ZIP"}</span>
        <small>{zip ? `${zip.file.name}: ${counted(zip.inside)}, ${(zip.file.size / 1048576).toFixed(1)} MB` : hint}</small>
      </label>
      {zip && <button type="button" onClick={() => onPick(null)}>Take it off</button>}
      {wrong && <p role="alert">{wrong}</p>}
    </div>
  );
}
