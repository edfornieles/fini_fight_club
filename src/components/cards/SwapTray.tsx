/** The cards to choose from, under the two on the stage. The one you press flies up to its place. */
import { useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import type { Fini } from "../../game/run/roster";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { displayFiniName } from "../../state/finiNamesStore";
import { ELEMENTS, elementsOf, type Element } from "../../world/cards";
import { CardPicker, fitsWords } from "./CardPicker";
import { FiniCard } from "./FiniCard";
import { SHAPES } from "./signs";

const EVERY = Object.keys(ELEMENTS) as Element[];
/** Enough to look through. The search, the elements and the binder find the rest. */
const MOST = 60;

export type Choice = { fini: Fini; /** Why this one can't be chosen now. */ not?: string };

export function SwapTray({ side, onSide, choices, chosen, empty, onPick }: {
  /** 0 is who you give, 1 is who you'd get. */
  side: 0 | 1; onSide: (side: 0 | 1) => void;
  choices: Choice[]; chosen: number | null;
  /** What to say when there is nobody at all. */
  empty: string;
  /** `card`: where it was pressed, if it was lying here. */
  onPick: (id: number, card?: HTMLElement) => void;
}) {
  const [only, setOnly] = useState<Element | null>(null), [find, setFind] = useState(""), [binder, setBinder] = useState(false);
  const here = useMemo(() => new Set(choices.flatMap((c) => elementsOf(c.fini))), [choices]);
  const element = only && here.has(only) ? only : null, words = find.trim();
  const shown = choices.filter(({ fini: f }) => (!element || elementsOf(f).includes(element)) && (!words || fitsWords(f, words, displayFiniName(f))));
  return (
    <section className="swap-tray" aria-label={side ? "Choose who you'd get" : "Choose who you give"}>
      <div className="swap-belt" role="group" aria-label="Elements">
        {EVERY.map((e) => (
          <button key={e} type="button" style={{ background: ELEMENTS[e].color }} aria-pressed={element === e} aria-label={ELEMENTS[e].name} title={ELEMENTS[e].name} disabled={!here.has(e)} onClick={() => setOnly(element === e ? null : e)}>
            <svg viewBox="3 3 18 18" aria-hidden="true"><path d={SHAPES[e]} fill="#fff" fillRule="evenodd" /></svg>
          </button>
        ))}
      </div>
      <div className="swap-tray__top">
        <div role="group" aria-label="Which card to choose">
          <button type="button" aria-pressed={side === 0} onClick={() => onSide(0)}>You give</button>
          <button type="button" aria-pressed={side === 1} onClick={() => onSide(1)}>You get</button>
        </div>
        {choices.length > 8 && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find by name" aria-label="Find by name, family or number" />}
      </div>
      {!shown.length && <p className="swap-tray__none">{choices.length ? "Nobody like that here." : empty}</p>}
      <div key={side} className="swap-tray__cards">
        {shown.slice(0, MOST).map(({ fini, not }, i) => (
          <button key={fini.tokenId} type="button" disabled={!!not} aria-pressed={chosen === fini.tokenId} aria-label={`${displayFiniName(fini)}, ${CUTE_FAMILY[fini.family].name}${not ? `. ${not}` : ""}`} style={{ "--i": Math.min(i, 14) } as CSSProperties}
            onClick={(e: MouseEvent<HTMLButtonElement>) => onPick(fini.tokenId, e.currentTarget)}>
            <FiniCard fini={fini} />
            {not && <b>{not}</b>}
          </button>
        ))}
      </div>
      {shown.length > MOST && <button type="button" className="swap-quiet swap-tray__more" onClick={() => setBinder(true)}>See all {choices.length} in the binder</button>}
      {binder && <CardPicker title={side ? "Who would you love?" : "Who will you give?"} from={choices.filter((c) => !c.not).map((c) => c.fini)} onPick={(id) => onPick(id)} onClose={() => setBinder(false)} />}
    </section>
  );
}

/** A copy of the card flies to its place, turning as it goes, and gets there face down. */
export function flyTo(card: HTMLElement, to: DOMRect): Promise<unknown> {
  const from = card.getBoundingClientRect(), ghost = card.firstElementChild!.cloneNode(true) as HTMLElement, body = ghost.querySelector<HTMLElement>(".fc__body");
  Object.assign(ghost.style, { position: "fixed", zIndex: "190", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, pointerEvents: "none" });
  ghost.setAttribute("aria-hidden", "true");
  document.body.append(ghost);
  const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2, big = to.width / from.width;
  body?.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(540deg)" }], { duration: 440, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" });
  const flight = ghost.animate([
    { transform: "none" },
    { transform: `translate(${x * 0.45}px, ${y * 0.62 - 30}px) scale(${1 + (big - 1) * 0.5}) rotate(${x > 0 ? 12 : -12}deg)`, offset: 0.5 },
    { transform: `translate(${x}px, ${y}px) scale(${big})` },
  ], { duration: 440, easing: "cubic-bezier(0.3, 0, 0.4, 1)", fill: "forwards" });
  return flight.finished.catch(() => null).finally(() => ghost.remove());
}
