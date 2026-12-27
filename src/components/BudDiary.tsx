/** A little notebook of what your best bud remembers. */
import { useDiary } from "../state/diaryStore";
import { roster } from "../game/run/roster";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import "./budDiary.css";

export function BudDiary({ budId }: { budId: number }) {
  useFiniNames((s) => s);
  const f = roster.find((x) => x.tokenId === budId);
  const name = f ? displayFiniName(f) : "Your favourite";
  const entries = useDiary((s) => s.entries);
  return (
    <section className="bud-diary" aria-label={`${name}'s diary`}>
      <h2>📖 {name}'s diary</h2>
      {entries.length ? (
        <ol>
          {entries.slice(0, 6).map((e) => (
            <li key={e.at}>
              <time>{new Date(e.at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</time>
              <p>{e.icon} {e.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="bud-diary__empty">Nothing written yet… go do something together and {name} will remember it!</p>
      )}
    </section>
  );
}
