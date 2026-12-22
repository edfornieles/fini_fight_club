import { cups, unlocked, type Tier } from "../game/dojo/ladder";
import { useDojoCareer } from "../state/dojoStore";
import { Link } from "react-router-dom";
import "./cupLadder.css";

export function CupLadder({ enter }: { enter: (tier: Tier) => void }) {
  const wins = useDojoCareer((s) => s.tierWins);
  return (
    <main className="cup-path">
      <Link to="/start">← My Guys</Link>
      <small>DOJO TOURNAMENT</small>
      <h1>Choose your Cup</h1>
      <p>Win five battles to lift the trophy. Each loss costs a heart.</p>
      <div className="cup-steps">
        {cups.map((cup, i) => {
          const open = unlocked(wins, i);
          return (
            <button key={cup.id} disabled={!open} onClick={() => enter(cup.id)}>
              <span className="cup-art">{cup.icon}</span>
              <span>
                <b>{cup.name} Cup</b>
                <em>
                  {"♥".repeat(cup.hearts)} · {wins[cup.id] ? "✓ " : ""}
                  {cup.prize}
                </em>
              </span>
              <strong>
                {!open
                  ? "Win " + cups[i - 1].name
                  : wins[cup.id]
                    ? "🏆 " + wins[cup.id] + " · Replay"
                    : "Enter →"}
              </strong>
            </button>
          );
        })}
      </div>
      <p>Play saved player teams or practice rivals when no match is available.</p>
    </main>
  );
}
