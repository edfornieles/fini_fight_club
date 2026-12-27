/** For people who'd like to make a Finiboo game of their own. A line of light goes back and forth over three real
 *  Finiboos: what they're made of on one side, alive on the other. It follows your finger or mouse. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import "./makers.css";

const MakersScene = lazy(() => import("./MakersScene"));

export function HomeMakers() {
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "240px" });
    seen.observe(stage.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <section className="makers" aria-labelledby="makers">
      <div className="makers__words">
        <h2 id="makers">Make your own Finiboo game</h2>
        <p>We're packing up real Finiboos for people who build things: the 3D models, their moves, their faces. You bring the idea.</p>
        <Link className="fb-button makers__apply" to="/make">Apply for the pack</Link>
      </div>
      <div ref={stage} className="makers__stage" role="img" aria-label="Dancing Finiboos. On one side of a line of light you see the wires and bones they're made of, on the other they're alive in a meadow.">
        {near && <ArenaErrorBoundary><Suspense fallback={null}><MakersScene /></Suspense></ArenaErrorBoundary>}
      </div>
    </section>
  );
}
