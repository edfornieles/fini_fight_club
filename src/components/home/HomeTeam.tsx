/** The rest of your Finiboos, each on the colour of its original artwork. */
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { roster } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { displayFiniName, useFiniNames } from "../../state/finiNamesStore";
import { Fini3DPreview } from "../Fini3DPreview";

const SHOWN = 4;

export function HomeTeam({ ids }: { ids: number[] }) {
  useFiniNames((s) => s);
  const team = ids.slice(0, SHOWN).flatMap((id) => roster.find((f) => f.tokenId === id) ?? []);
  if (!team.length) return null;
  return (
    <section className="home-team">
      <header>
        <h2>Everyone else</h2>
        <Link to="/collection">See all your Finiboos</Link>
      </header>
      <ul>
        {team.map((f) => (
          <li key={f.tokenId}>
            <Link to={`/fini/${f.tokenId}`} style={{ "--fb-theirs": clanColor(f.clan) } as CSSProperties}>
              <span className="home-team__art"><Fini3DPreview tokenId={f.tokenId} clip="fin_neutral_idle2" mood="happy" interactive={false} /></span>
              <b>{displayFiniName(f)}</b>
              <small>{CUTE_FAMILY[f.family].name}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
