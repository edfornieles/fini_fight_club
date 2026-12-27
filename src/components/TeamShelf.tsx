/** Beside the team's notebook: every cup, first place and souvenir they have, and the shadows of what is still to win. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { cups, type Tier } from "../game/dojo/ladder";
import { SOUVENIRS } from "../game/dojo";
import { trackBook } from "../game/rally/career";
import { courses, type Track } from "../game/rally/course";
import { readRecord, recordKey } from "../game/rally/records";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { CUPS, KEEPSAKES, type Keepsake, raceWheel } from "./three/trophies";
import type { OnShelf } from "./three/ShelfScene";

const ShelfScene = lazy(() => import("./three/ShelfScene"));
const TRACKS = Object.keys(courses) as Track[];
const wheels = Object.fromEntries(TRACKS.map((t) => [t, () => raceWheel(t)])) as Record<Track, () => ReturnType<typeof raceWheel>>;
type Kept = OnShelf & { name: string; about: string };
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** The race record of every Finiboo they have. */
function useBooks() {
  const { owner, races } = useDojoCareer(), hand = useAccount((s) => s.hand);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new race means new records
  return useMemo(() => hand.map((id) => readRecord(recordKey(owner, id))), [owner, hand, races]);
}
export const useRaceWins = () => useBooks().reduce((n, b) => n + (b?.wins ?? 0), 0);

function useShelf(): Kept[][] {
  const { tierWins, souvenirs } = useDojoCareer(), books = useBooks();
  return useMemo(() => {
    return [
      cups.map((c): Kept => { const n = tierWins[c.id as Tier] ?? 0; return { id: c.id, make: CUPS[c.id], have: n > 0, n, name: `${c.name} Cup`, about: n ? `Won ${times(n)}.` : "Win it in battle." }; }),
      TRACKS.map((t): Kept => { const n = books.reduce((sum, b) => sum + (trackBook(b, t)?.wins ?? 0), 0); return { id: t, make: wheels[t], have: n > 0, n, name: courses[t].name, about: n ? `Came first ${times(n)}.` : "Come first in a race there." }; }),
      SOUVENIRS.flatMap((s): Kept[] => { if (s.id === "cup") return []; const have = souvenirs.includes(s.id); return [{ id: s.id, make: KEEPSAKES[s.id as Keepsake], have, n: Number(have), name: s.label, about: have ? "It came home with a cup." : "Might come home with a cup." }]; }),
    ];
  }, [tierWins, souvenirs, books]);
}

export function TeamShelf() {
  const rows = useShelf(), all = rows.flat(), have = all.filter((t) => t.have).length;
  const [picked, setPicked] = useState<string | null>(null), [presses, setPresses] = useState(0), [near, setNear] = useState(false), [seen, setSeen] = useState(false);
  const box = useRef<HTMLElement>(null), on = all.find((t) => t.id === picked);
  useEffect(() => {
    // It is only built once it's about to be looked at, and only moves while it is.
    const watch = new IntersectionObserver(([e]) => { setNear(e.isIntersecting); if (e.isIntersecting) setSeen(true); }, { rootMargin: "200px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const pick = (id: string) => { setPicked(id); setPresses((n) => n + 1); };
  return (
    <section ref={box} className="guys-shelf" aria-labelledby="shelf">
      <header>
        <h2 id="shelf">Cups and souvenirs</h2>
        <p role="status">{on ? <><b>{on.name}.</b> {on.about}</> : have ? `${have} of ${all.length}. Press one.` : "Plenty of room. Win something."}</p>
      </header>
      <div className="guys-shelf__scene">{seen && <Suspense fallback={null}><ShelfScene rows={rows} picked={picked} presses={presses} top={104} awake={near} onPick={pick} /></Suspense>}</div>
      <div className="guys-keys">{all.map((t) => <button key={t.id} type="button" onClick={() => pick(t.id)}>{t.name}{t.have ? "" : ", not won yet"}</button>)}</div>
    </section>
  );
}
