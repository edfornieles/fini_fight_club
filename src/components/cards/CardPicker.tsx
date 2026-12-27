/** Choosing one card out of many: a binder to leaf through or search, over the page. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Fini } from "../../game/run/roster";
import { useNarrow } from "../../hooks/useNarrow";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { rarityForFini } from "../../lib/packRarity";
import { displayFiniName } from "../../state/finiNamesStore";
import { elementsOf } from "../../world/cards";
import { arrange } from "./arrange";
import { Binder } from "./Binder";
import "./binder.css";

/** Whether what someone typed fits this one. `name`: what its person calls it, if they have it. */
export const fitsWords = (f: Fini, words: string, name: string = f.name) =>
  [name, String(f.tokenId), CUTE_FAMILY[f.family].name, f.clan, rarityForFini(f).label, `Gen ${f.gen}`, ...elementsOf(f)].some((x) => x.toLowerCase().includes(words.trim().toLowerCase()));

export function CardPicker({ title, from, onPick, onClose }: { title: string; from: Fini[]; onPick: (tokenId: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), narrow = useNarrow(), [find, setFind] = useState("");
  useEffect(() => { box.current?.showModal(); }, []);
  const { pockets, groups } = useMemo(() => arrange(from.filter((f) => fitsWords(f, find, displayFiniName(f))).map((fini) => ({ fini, have: true })), "family"), [from, find]);
  return (
    <dialog ref={box} className="card-pick" aria-label={title} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, family, clan or number" aria-label="Find a card" />
        <button type="button" className="fb-button fb-button--light" onClick={() => box.current?.close()}>Close</button>
      </header>
      {pockets.length ? <Binder slots={pockets} groups={groups} narrow={narrow} onOpen={(id) => { onPick(id); box.current?.close(); }} /> : <p>Nobody like that in here.</p>}
    </dialog>
  );
}
