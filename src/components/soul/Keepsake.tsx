/** What it has with it when it comes home: a picture of the moment, and somewhere safe to keep all this. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { drawShareCard } from "../../lib/shareCard";
import { useAccount } from "../../state/accountStore";
import type { Arrival } from "./arrival";
import "./soul.css";

export function Keepsake({ of, name }: { of: Arrival; name: string }) {
  const email = useAccount((s) => s.email), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  async function share() {
    setBusy(true);
    const blob = await drawShareCard({ stage: of.picture, name, line: of.card, colour: of.colour });
    setBusy(false);
    if (!blob) return setNote("That picture didn't come out. Try again?");
    const file = new File([blob], "my-finiboo.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name === "AbortError") return; /* closed the share sheet */ }
    }
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: "my-finiboo.png" }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Picture saved. Send it to someone who'd get it.");
  }
  if (!of.picture && email) return null;
  return (
    <p className="soul-kept" role="status">
      {note || <>{of.picture && <button type="button" disabled={busy} onClick={() => void share()}>Get a picture of that</button>}{!email && <Link to="/start?login=1">Keep {name} safe</Link>}</>}
    </p>
  );
}
