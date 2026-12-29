/** A postcard you can hold: its Finiboo is really in there, living what it wrote about. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { seasonAt, specialAt } from "../../../widget/web/src/seasons";
import { guessSpot } from "../../lib/dayparts";
import { type Postcard, dateOf, lifeIn, titleOf, underOf } from "../../world/postcards";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import type { Shoot } from "../fini/LivingScene";
import { CARD, lineOn, nameOn, paintSheet, WINDOW } from "./paint";
import "../notebook.css"; // the handwriting
import "./postcard.css";

const LivingScene = lazy(() => import("../fini/LivingScene"));
const nothing = () => {}, full = () => false;
const pc = (n: number, of: number) => `${(n / of) * 100}%`;
const WHERE = { left: pc(WINDOW.x, CARD.w), top: pc(WINDOW.y, CARD.h), width: pc(WINDOW.w, CARD.w), height: pc(WINDOW.h, CARD.h) };

export function PostcardView({ card, shoot }: { card: Postcard; /** Gets a way to take a still of the scene. */ shoot?: RefObject<Shoot | null> }) {
  const sheet = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false);
  const key = JSON.stringify(card);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const life = useMemo(() => lifeIn(card), [key]), at = dateOf(card), year = useMemo(() => ({ season: seasonAt(at, guessSpot().lat), special: specialAt(at) }), [card.date]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let gone = false;
    void paintSheet(card).then((c) => { if (gone) return; sheet.current?.replaceChildren(c); setReady(true); });
    return () => { gone = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const under = underOf(card);
  return (
    <div className="postcard" data-ready={ready || undefined} role="img" aria-label={`A postcard from ${nameOn(card)}. ${titleOf(card)}${under ? `, ${under}` : ""}. It says: ${lineOn(card)}`}>
      <div ref={frame} className="postcard__scene" style={WHERE}>
        <ArenaErrorBoundary fallback={null} resetKey={card.fini}>
          <Suspense fallback={null}>
            <LivingScene tokenId={card.fini} life={life} land={null} phase={card.part} year={year} doing="" treats={[]} quiet tired={false} lift={-0.07} frame={frame} shoot={shoot}
              onStroke={nothing} onFeed={full} onRally={nothing} onSees={nothing} onUp={nothing} />
          </Suspense>
        </ArenaErrorBoundary>
      </div>
      <div ref={sheet} className="postcard__sheet" />
    </div>
  );
}
