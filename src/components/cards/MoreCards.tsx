/** What else a collector can do: two loud panels, for swapping and for the pantry, under a belt of every element. */
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ELEMENTS, type Element } from "../../world/cards";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { SHAPES } from "./signs";
import "./moreCards.css";

const Scene = lazy(() => import("./MoreScene"));
const EVERY = Object.keys(ELEMENTS) as Element[];

export function MoreCards({ news, waiting, mine, theirs, treats, narrow }: { news: string; waiting: number; /** One of yours. */ mine: number; /** One you don't have. */ theirs: number; treats: number; narrow: boolean }) {
  return (
    <div className="more">
      <div className="more__belt" aria-hidden="true">
        <div>{[0, 1, 2, 3].flatMap((n) => EVERY.map((e) => <i key={`${n}${e}`} style={{ background: ELEMENTS[e].color }}><svg viewBox="3 3 18 18"><path d={SHAPES[e]} fill="#fff" fillRule="evenodd" /></svg></i>))}</div>
      </div>
      <nav className="more__panels" aria-label="More for your collection">
        <Link to="/trade" className="more__panel is-swap"><div><h2>Swap with a friend{waiting > 0 && <b>{waiting}</b>}</h2><p>{news}</p></div></Link>
        <Link to="/pantry" className="more__panel is-pantry"><div><h2>Pantry</h2><p>{treats} {treats === 1 ? "treat" : "treats"} to feed them, and gear for battles.</p></div></Link>
        <ArenaErrorBoundary fallback={null}><Suspense fallback={null}><Scene mine={mine} theirs={theirs} narrow={narrow} /></Suspense></ArenaErrorBoundary>
      </nav>
    </div>
  );
}
