/** Their name, large. If they're yours, press it (once or twice) to change it: it turns into a line to type on, and keeps what you typed when you leave it. */
import { useRef, useState } from "react";
import { useFiniNames } from "../../state/finiNamesStore";

export function TheirName({ tokenId, name, given, mine }: { tokenId: number; name: string; /** What it was called in the pack. */ given?: string; mine: boolean }) {
  const [typing, setTyping] = useState(false), drop = useRef(false);
  if (!mine) return <h1>{name}</h1>;
  if (!typing) return (
    <h1><button type="button" className="them__name" aria-label={`${name}. Rename`} title="Rename" onClick={() => { drop.current = false; setTyping(true); }}>
      {name}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 2.800 0l.7.7a2 2 0 0 1 0 2.800L8.500 19ZM14.500 6l3.500 3.500" /></svg>
    </button></h1>
  );
  return (
    <h1><input className="them__name" autoFocus defaultValue={name} maxLength={24} aria-label={`A new name for ${name}`} autoComplete="off" enterKeyHint="done" onFocus={(e) => e.target.select()}
      onKeyDown={(e) => { if (e.key === "Escape") drop.current = true; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
      onBlur={(e) => {
        const text = e.target.value.trim();
        if (!drop.current && text !== name) useFiniNames.getState().setName(tokenId, text === given ? "" : text); // left empty, it goes back to its first name
        setTyping(false);
      }} /></h1>
  );
}
