/** The collection as a binder: nine pockets to a page, two pages side by side, or one on a phone. Only the pages you can see exist,
 *  so ten cards and ten thousand turn just as easily. */
import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Fini } from "../../game/run/roster";
import { useSwipe } from "../../hooks/useSwipe";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { displayFiniName } from "../../state/finiNamesStore";
import { ELEMENTS, elementsOf, type Element } from "../../world/cards";
import { ElementIcon } from "./ElementIcon";
import { cardPicture, FiniCard } from "./FiniCard";
import "./binder.css";

export type Slot = { fini: Fini; have: boolean; level?: number; /** Marked as one of their three, or their favourite. */ mark?: string };
const POCKETS = 9, TURN_MS = 620;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Binder({ slots, narrow, onOpen, tabs }: { slots: Slot[]; narrow: boolean; onOpen: (i: number) => void; /** In order of element, so the sides can have tabs. */ tabs: boolean }) {
  const each = narrow ? 1 : 2, pages = Math.max(1, Math.ceil(slots.length / POCKETS)), last = Math.max(0, Math.ceil(pages / each) * each - each);
  const [open, setOpen] = useState(0);
  const [from, setFrom] = useState<number | null>(null);
  const at = Math.min(open - (open % each), last);
  const chapters = useMemo(() => {
    const first = new Map<Element, number>();
    slots.forEach((s, i) => { const e = elementsOf(s.fini)[0]; if (!first.has(e)) first.set(e, Math.floor(i / POCKETS)); });
    return [...first];
  }, [slots]);

  useEffect(() => { setOpen(0); setFrom(null); }, [slots.length]);
  useEffect(() => {
    if (from === null) return;
    const t = window.setTimeout(() => setFrom(null), TURN_MS);
    return () => window.clearTimeout(t);
  }, [from, open]);

  function go(page: number) {
    const to = Math.min(last, Math.max(0, page - (page % each)));
    if (to === at) return;
    setFrom(calm() ? null : at);
    setOpen(to);
  }
  const swipe = useSwipe((by) => go(at + by * each));
  const keys = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(at + each); else if (e.key === "ArrowLeft") go(at - each); };
  const page = (n: number) => <Page key={n} slots={slots.slice(n * POCKETS, (n + 1) * POCKETS)} from={n * POCKETS} onOpen={onOpen} blank={n >= pages} />;
  const on = from !== null && at > from, turning = from !== null;
  const here = new Set([at, at + each - 1]);
  const current = [...chapters].reverse().find(([, p]) => p <= at)?.[0];

  return (
    <div className={`binder${narrow ? " binder--one" : ""}`} onKeyDown={keys}>
      {tabs && chapters.length > 1 && (
        <nav className="binder__tabs" aria-label="Elements">
          {chapters.map(([e, p]) => (
            <button key={e} type="button" className={here.has(p) || e === current ? "is-open" : undefined} style={{ "--element": ELEMENTS[e].color } as CSSProperties} onClick={() => go(p)} title={ELEMENTS[e].name} aria-label={ELEMENTS[e].name}><ElementIcon of={e} label={false} /></button>
          ))}
        </nav>
      )}
      <div {...swipe} className="binder__book" role="group" aria-label={`Page ${at + 1} of ${pages}`}>
        {narrow ? <div key={at} className={`binder__single${turning ? (on ? " comes-right" : " comes-left") : ""}`}>{page(at)}</div> : (
          <>
            {/* What lies flat: whatever the turning page hasn't covered or uncovered yet. */}
            <div className="binder__left">{page(turning && on ? from : at)}</div>
            <div className="binder__right">{page((turning && !on ? from : at) + 1)}</div>
            {turning && (
              <div key={`${from}-${at}`} className={`binder__leaf ${on ? "goes-on" : "goes-back"}`} aria-hidden="true">
                <div>{page((on ? from : at) + 1)}</div>
                <div>{page(on ? at : from)}</div>
              </div>
            )}
            <div className="binder__rings" aria-hidden="true"><i /><i /></div>
          </>
        )}
      </div>
      {pages > each && (
        <div className="binder__turn">
          <button type="button" className="fb-button fb-button--light" disabled={at === 0} onClick={() => go(at - each)}>Back</button>
          <label><span>{each === 2 && at + 1 < pages ? `Pages ${at + 1} and ${at + 2} of ${pages}` : `Page ${at + 1} of ${pages}`}</span>
            <input type="range" min={0} max={last / each} value={at / each} onChange={(e) => { setFrom(null); setOpen(+e.target.value * each); }} aria-label="Page" /></label>
          <button type="button" className="fb-button fb-button--light" disabled={at === last} onClick={() => go(at + each)}>Next</button>
        </div>
      )}
    </div>
  );
}

function Page({ slots, from, onOpen, blank }: { slots: Slot[]; from: number; onOpen: (i: number) => void; blank: boolean }) {
  return (
    <div className="binder__page">
      {!blank && Array.from({ length: POCKETS }, (_, i) => {
        const s = slots[i], name = s && displayFiniName(s.fini);
        return !s ? <div key={i} className="pocket" /> : s.have ? (
          <button key={i} type="button" className="pocket" aria-label={`${name}, ${CUTE_FAMILY[s.fini.family].name}`} onClick={() => onOpen(from + i)}>
            <FiniCard fini={s.fini} level={s.level} />
            {s.mark && <b>{s.mark}</b>}
          </button>
        ) : (
          <div key={i} className="pocket pocket--empty" role="img" aria-label={`Number ${s.fini.tokenId}, not found yet`}>
            <img src={cardPicture(s.fini.tokenId)} alt="" loading="lazy" draggable={false} />
            <span>{s.fini.tokenId}</span>
          </div>
        );
      })}
    </div>
  );
}
