/** /discord: optional, for adults already in our Discord server. Deliberately not linked from
 *  anywhere in the game; share the address inside Discord. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { roster } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { DISCORD_FAMILIES } from "../lib/discordFamilies";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { setFounder } from "../state/founder";
import "./finiLeaderboard.css";

const RESULT: Record<string, string> = {
  founder: "You’re linked, and you’re one of the original holders. Thank you 💛 Your Founder badge now shows in your league.",
  linked: "You’re linked. In our Discord server, open the server menu and choose Linked Roles to pick up your family role.",
  notmember: "You’re linked, but that Discord account isn’t in our server yet.",
  cancelled: "Nothing was linked. You can try again whenever you like.",
  failed: "Discord didn’t answer properly. Please try again in a minute.",
  off: "Linking isn’t switched on yet.",
};

export function DiscordPage() {
  const [result] = useState(() => location.hash.slice(1));
  const [adult, setAdult] = useState(false);
  const id = useAccount((s) => s.id);
  const { bestBud, load } = useBestBud();
  useEffect(() => load(id), [id, load]);
  useEffect(() => {
    if (result === "founder") setFounder(true);
    if (result) history.replaceState(null, "", location.pathname);
  }, [result]);
  const fini = roster.find((f) => f.tokenId === bestBud);
  const family = fini && CUTE_FAMILY[fini.family];
  return (
    <main className="league">
      <div className="league-body">
        <section className="league-rules ench-panel" style={{ maxWidth: 560, margin: "40px auto", display: "grid", gap: 14, justifyItems: "start" }}>
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>Link your Discord</h1>
          {RESULT[result] && <p role="status"><b>{RESULT[result]}</b></p>}
          <p>For adults who are already in the Finiboo Discord server. It’s optional, and it changes nothing in the game.</p>
          {!fini || !family ? (
            <>
              <p>Choose your true Finiboo first. Your role comes from its family.</p>
              <Link className="league-btn" to="/start">Choose your true Finiboo →</Link>
            </>
          ) : (
            <>
              <p>{displayFiniName(fini)} is your true Finiboo, so you’ll get the <b>{family.emoji} {family.name}</b> role.</p>
              <p>Discord will ask you to share your username and your roles in our server. We check once for the original holder role, then forget it all.</p>
              <p><label><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /> I’m 18 or over</label></p>
              <button type="button" className="league-btn" disabled={!adult} style={adult ? undefined : { opacity: 0.5 }}
                onClick={() => location.assign(`/api/discord?family=${DISCORD_FAMILIES.indexOf(fini.family) + 1}`)}>
                Continue to Discord →
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
