/** The team's notebook of team-ups. The ones not found yet are only shadows, and only half of the pair. */
import { useRef } from "react";
import { TEAM_UPS } from "../../game/dojo/teamups";
import { roster } from "../../game/run/roster";
import { familyColor } from "../../lib/familyTheme";
import { useDojoCareer } from "../../state/dojoStore";
import { cardPicture } from "../cards/FiniCard";
import "./teamUps.css";

export function TeamUpBook() {
  const found = useDojoCareer((s) => s.teamUps);
  const n = TEAM_UPS.filter((t) => found[t.id]).length;
  return (
    <div className="pairs">
      <p>
        {n === TEAM_UPS.length
          ? "All ten. Nobody can teach you anything now."
          : "Some Finiboos do something together when they stand next to each other in line. Nobody will tell you who. Put two side by side and see."}
      </p>
      <ul>
        {TEAM_UPS.map(({ id, pair, name, does, story }) => {
          const by = found[id];
          const shadow = roster.find((f) => f.family === pair[0])!.tokenId;
          return (
            <li key={id} className={by ? "" : "is-shadow"} style={by && { background: `linear-gradient(100deg, color-mix(in srgb, ${familyColor(pair[0])} 45%, #fff), color-mix(in srgb, ${familyColor(pair[1])} 45%, #fff))` }}>
              <div>
                <img src={cardPicture(by ? by[0] : shadow)} alt="" loading="lazy" />
                {by ? <img src={cardPicture(by[1])} alt="" loading="lazy" /> : <b aria-hidden="true">?</b>}
              </div>
              {by ? (
                <span>
                  <strong>{name}</strong>
                  {story}. <b>{does}</b>
                </span>
              ) : (
                <span>Not found yet</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const useFound = () => useDojoCareer((s) => TEAM_UPS.filter((t) => s.teamUps[t.id]).length);

/** Opens the notebook from the screen where you choose a cup. */
export function TeamUpButton() {
  const book = useRef<HTMLDialogElement>(null);
  const n = useFound();
  return (
    <>
      <button type="button" onClick={() => book.current?.showModal()}>
        Team-ups <b>{n} of {TEAM_UPS.length}</b>
      </button>
      <dialog ref={book} className="matchups" aria-labelledby="pairs-title" onClick={(e) => { if (e.target === book.current) book.current.close(); }}>
        <div className="matchups__in">
          <header>
            <h2 id="pairs-title">Team-ups</h2>
            <button type="button" className="fb-button fb-button--light" onClick={() => book.current?.close()}>Close</button>
          </header>
          <TeamUpBook />
        </div>
      </dialog>
    </>
  );
}
