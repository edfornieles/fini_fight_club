/** Which one exactly: some to press at once, and a box to look for any other. */
import { useEffect, useState } from "react";
import type { Choice, Soul } from "./souls";
import "./soul.css";

export function Find({ ask, onPick }: { ask: NonNullable<Soul["ask"]>; onPick: (c: Choice) => void }) {
  const [q, setQ] = useState(""), [found, setFound] = useState<Choice[] | null>(null), [looking, setLooking] = useState(false), typed = q.trim();
  useEffect(() => {
    if (!ask.find || typed.length < 2) { setFound(null); setLooking(false); return; }
    let live = true;
    setLooking(true);
    const t = window.setTimeout(() => ask.find!(typed).then((f) => { if (live) { setFound(f); setLooking(false); } }, () => { if (live) { setFound([]); setLooking(false); } }), 280);
    return () => { live = false; window.clearTimeout(t); };
  }, [typed, ask]);
  const list = found ?? ask.popular;
  return (
    <form className="soul__find" onSubmit={(e) => { e.preventDefault(); if (found?.[0] && !looking) onPick(found[0]); }}>
      {ask.find && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ask.hint} aria-label={ask.question} autoComplete="off" enterKeyHint="search" maxLength={60} />}
      {found?.length === 0 && !looking ? <p role="status">{ask.none}</p>
        : <ul data-found={!!found || undefined}>{list.map((c) => <li key={`${c.label} ${c.detail ?? ""}`}><button type="button" onMouseDown={(e) => e.preventDefault() /* the box keeps the keyboard up, or the list would move away from under the finger */} onClick={() => onPick(c)}>{c.label}{found && c.detail && <small>{c.detail}</small>}</button></li>)}</ul>}
    </form>
  );
}
