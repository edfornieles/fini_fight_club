/** The collection as a binder: nine pockets to a page, two pages side by side, or one on a phone. Only the pages you can see exist,
 *  so ten cards and ten thousand turn just as easily. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useSwipe } from "../../hooks/useSwipe";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { displayFiniName } from "../../state/finiNamesStore";
import { ELEMENTS, FAMILY_ELEMENT } from "../../world/cards";
import type { Group, Slot } from "./arrange";
import { ElementIcon } from "./ElementIcon";
import { cardPicture, FiniCard } from "./FiniCard";
import "./binder.css";

const POCKETS = 9, TURN_MS = 620;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Binder({ slots, groups, sums, start = 0, narrow, onOpen }: { /** With gaps where a pocket stays empty. */ slots: (Slot | undefined)[]; /** Each has a tab at the top. */ groups: Group[]; /** Found and to find, by the group's name. */ sums?: Map<string, { have: number; of: number }>; /** The pocket to open at. */ start?: number; narrow: boolean; onOpen: (tokenId: number) => void }) {
  const each = narrow ? 1 : 2, pages = Math.max(1, Math.ceil(slots.length / POCKETS)), last = Math.max(0, Math.ceil(pages / each) * each - each);
  // Nobody has turned a page yet: it lies open where it starts, even if that is only known a moment later.
  const [turned, setOpen] = useState<number | null>(null), open = turned ?? Math.floor(start / POCKETS);
  const [from, setFrom] = useState<number | null>(null);
  const at = Math.min(open - (open % each), last);
  const starts = useMemo(() => new Map(groups.map((g) => [g.at, g])), [groups]);

  useEffect(() => { setOpen(null); setFrom(null); }, [slots.length]);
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
  const page = (n: number) => <Page key={n} slots={slots.slice(n * POCKETS, (n + 1) * POCKETS)} from={n * POCKETS} starts={starts} onOpen={onOpen} blank={n >= pages} />;
  const on = from !== null && at > from, turning = from !== null;
  /** The group whose cards are showing, the first if there are several. */
  const current = groups.find((g) => g.at + g.count > at * POCKETS);
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = tabs.current, tab = row?.querySelector<HTMLElement>(".is-open");
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - row.clientWidth / 2 + tab.offsetWidth / 2, behavior: calm() ? "auto" : "smooth" });
  }, [current]);

  return (
    <div className={`binder${narrow ? " binder--one" : ""}`} onKeyDown={keys}>
      {groups.length > 1 && (
        <nav ref={tabs} className="binder__tabs" aria-label="Go to">
          {groups.map((g) => { const sum = sums?.get(g.name); return (
            <button key={g.name} type="button" className={g === current ? "is-open" : undefined} aria-current={g === current || undefined} style={{ "--group": g.color } as CSSProperties} onClick={() => go(Math.floor(g.at / POCKETS))} title={g.name} aria-label={sum ? `${g.name}, ${sum.have} of ${sum.of} found` : g.name}>
              {g.element && <ElementIcon of={g.element} label={false} />}
              {(!g.element || g === current) && <span>{g.name}</span>}
              {sum && <small className={sum.have === sum.of ? "is-all" : undefined}>{sum.have}/{sum.of}</small>}
            </button>
          ); })}
        </nav>
      )}
      <div className="binder__sheet">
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
    </div>
  );
}

function Page({ slots, from, starts, onOpen, blank }: { slots: (Slot | undefined)[]; from: number; starts: Map<number, Group>; onOpen: (tokenId: number) => void; blank: boolean }) {
  return (
    <div className="binder__page">
      {!blank && Array.from({ length: POCKETS }, (_, i) => {
        const s = slots[i], name = s && displayFiniName(s.fini), group = starts.get(from + i);
        const sign = group?.element && /* A small card already says its clan. */ <em style={{ "--group": group.color } as CSSProperties}>{group.name}</em>;
        return !s ? <div key={i} className="pocket" /> : s.have ? (
          <button key={i} type="button" className="pocket" aria-label={`${name}, ${CUTE_FAMILY[s.fini.family].name}`} onClick={() => onOpen(s.fini.tokenId)}>
            <FiniCard fini={s.fini} level={s.level} />
            {sign}
            {s.mark && <b>{s.mark}</b>}
          </button>
        ) : (
          <div key={i} className="pocket pocket--empty" style={{ "--theirs": ELEMENTS[FAMILY_ELEMENT[s.fini.family]].color } as CSSProperties} role="img" aria-label={`Number ${s.fini.tokenId}, not found yet`}>
            <img src={cardPicture(s.fini.tokenId)} alt="" loading="lazy" draggable={false} />
            {sign}
            <span>{s.fini.tokenId}</span>
          </div>
        );
      })}
    </div>
  );
}
