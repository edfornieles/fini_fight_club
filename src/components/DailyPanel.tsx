/** Homepage card: today's best-bud gift (7-day streak) and three daily jobs. */
import { useState } from "react";
import { ALL_JOBS_BONUS, JOB_STARS, JOBS, STREAK_GIFTS, useDaily } from "../state/dailyStore";
import { BudSpeech } from "./BudSpeech";
import { line } from "../game/budTalk";
import { roster } from "../game/run/roster";
import { displayFiniName } from "../state/finiNamesStore";
import "./dailyPanel.css";

export function DailyPanel({ budId }: { budId?: number | null }) {
  const bud = budId ? roster.find((f) => f.tokenId === budId) : null;
  const budName = bud ? displayFiniName(bud) : null;
  const { streak, lastClaim, jobs, progress, paid, claim } = useDaily();
  const [got, setGot] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const claimed = lastClaim === today;
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const nextDay = claimed ? streak : lastClaim === yesterday ? (streak % 7) + 1 : 1;
  return (
    <section className="daily" aria-label="Today">
      <div className="daily__gift">
        <h2>🎁 {budName ? `${budName}'s gift for you` : "Daily gift"}</h2>
        <ol className="daily__days">
          {STREAK_GIFTS.map((g, i) => (
            <li key={i} className={i + 1 < nextDay || (claimed && i + 1 === nextDay) ? "is-done" : i + 1 === nextDay ? "is-today" : ""} title={g.label}>
              <span>Day {i + 1}</span>
              <b>{i === 6 ? "🎉" : `${g.stars}⭐`}</b>
            </li>
          ))}
        </ol>
        {claimed ? (
          <>
            {got && budId ? <BudSpeech tokenId={budId} text={line("gift")} /> : null}
            <p className="daily__note">{got ?? `Come back tomorrow${budName ? `: ${budName} will find something new` : ""} to keep your streak going!`}</p>
          </>
        ) : (
          <button
            type="button"
            className="daily__claim"
            onClick={() => {
              const g = claim();
              if (g) setGot(`Day ${g.day}: ${g.label}${g.day === 7 ? " Streak complete!" : ""}`);
            }}
          >
            Open day {nextDay} gift: {STREAK_GIFTS[nextDay - 1].label}
          </button>
        )}
      </div>
      <div className="daily__jobs">
        <h2>📋 Today's jobs</h2>
        <ul>
          {jobs.map((j) => {
            const done = paid.includes(j);
            return (
              <li key={j} className={done ? "is-done" : ""}>
                <span>{JOBS[j].icon} {JOBS[j].text}</span>
                <b>{done ? "✓" : `${progress[j] ?? 0}/${JOBS[j].need}`} · {JOB_STARS}⭐</b>
              </li>
            );
          })}
        </ul>
        <p className="daily__note">Finish all three for +{ALL_JOBS_BONUS}⭐ and a honey cake. New jobs every day.</p>
      </div>
    </section>
  );
}
