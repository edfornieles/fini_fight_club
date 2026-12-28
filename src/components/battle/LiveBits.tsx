/** The few words a live battle needs, over the same clearing as any other. */
import type { LiveBattle } from "../../hooks/useLiveBattle";
import { GAMES } from "../../live/table";
import "./live.css";

export function liveTitle({ here, mine, theirs, left, faces }: LiveBattle): { title: string; text: string } {
  if (!here) return { title: "Where did they go?", text: "Your friend's connection dropped. Hold on a moment." };
  if (!theirs || !faces) return { title: "Line up in secret", text: "Your friend is on the way." };
  if (mine.ready) return { title: "You're ready", text: "They're still thinking." };
  return { title: "Line up in secret", text: theirs.ready ? "Your friend is ready." : left <= 10 ? `${left} seconds left.` : GAMES.battle.goal };
}

/** During the battle: only when something is worth saying. */
export const LiveNote = ({ live }: { live: LiveBattle }) => (
  <p className="live-note" role="status">
    {live.mine.alone ? "Your friend has gone. This one plays on without them." : live.bout?.theirMove ? "They've made their big move" : ""}
  </p>
);
