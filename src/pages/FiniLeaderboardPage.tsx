/** The leaderboard: the best three on their islands, everyone else below, and you always at the bottom of the screen.
 *  Only real scores. Nobody sees another player's name: teams go by the name of their seat, drivers by their Finiboo's own name. */
import { lazy, Suspense, useMemo, useRef, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { TreatPacks } from "../components/TreatPacks";
import { cardPicture } from "../components/cards/FiniCard";
import type { Spot, World } from "../components/three/LeagueWorld3D";
import { BATTLE_CAP, currentLeague, DRAW_PTS, RACE_PTS, seatName, standings, WIN_PTS, weekEnds } from "../game/dojo/league";
import { courses, type Track } from "../game/rally/course";
import { clock } from "../game/rally/race";
import { standings as raceStandings } from "../game/rally/records";
import { ordinary, roster } from "../game/run/roster";
import { useLeagueGroup } from "../hooks/useLeagueGroup";
import { useNarrow } from "../hooks/useNarrow";
import { clanColor } from "../lib/clanColor";
import { useRallyBoard } from "../lib/rallyBoard";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { useTeamStore } from "../state/teamStore";
import "../styles/finiboo.css";
import "./finiLeaderboard.css";

const LeagueWorld3D = lazy(() => import("../components/three/LeagueWorld3D"));
const KNOWN = new Set(roster.map((f) => f.tokenId)), BY_ID = new Map(roster.map((f) => [f.tokenId, f]));
const TRACKS: [Track, string][] = [["wood", "Acornwood"], ["cove", "Coral Cove"], ["star", "Starlight"]];
const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
/** Only the week just gone, not one from a month ago. */
const last = (then: string, now: string) => weekEnds(then).getTime() === new Date(+now.slice(0, 4), +now.slice(5, 7) - 1, +now.slice(8)).getTime();
const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

/** One line of either board. `gap`: what it takes to pass whoever is in front. */
type Line = { key: string; ids: number[]; name: string; score: string; you: boolean; value: number };

function useBattles(): Line[] {
  useLeagueGroup();
  const saved = useDojoCareer((s) => s.league), team = useAccount((s) => s.starters), teamName = useTeamStore((s) => s.teamName);
  const league = useMemo(() => currentLeague(saved), [saved]);
  return standings(league, { name: teamName, finis: team ?? [] })
    .filter((r) => !r.you || league.battles > 0)
    .map((r, i) => ({ key: r.name + i, ids: r.finis, name: r.name, score: points(r.points), you: !!r.you, value: r.points }));
}
function useRaces(track: Track): { races: Line[]; online: boolean; timed: boolean } {
  const { id, starters } = useAccount(), shared = useRallyBoard(track, KNOWN);
  const mine = useMemo(() => raceStandings(starters?.length ? id ?? "guest" : "loaner", ordinary, track), [id, starters, track]);
  // Everyone's best laps, or this device's own until they arrive.
  const rows = shared?.length ? shared.map((r) => ({ token: r.token, best: r.best, you: r.you })) : mine.map(({ f, book }) => ({ token: f.tokenId, best: book.best, you: true }));
  return { online: !!shared?.length, timed: !!starters?.length && mine.length > 0, races: rows.map((r, i) => { const f = BY_ID.get(r.token)!; return { key: `${r.token}-${i}`, ids: [r.token], name: r.you ? displayFiniName(f) : f.name, score: clock(r.best), you: r.you, value: r.best }; }) };
}

export function FiniLeaderboardPage() {
  useFiniNames((s) => s); // re-render on rename
  const [params, setParams] = useSearchParams(), narrow = useNarrow(), mine = useRef<HTMLLIElement>(null), top = useRef<HTMLElement>(null);
  const asked = params.get("track") as Track | null, racing = params.get("board") === "race" || !!asked || location.hash === "#rally";
  const track = asked && asked in courses ? asked : "wood";
  const battles = useBattles(), { races, online, timed } = useRaces(track), lines = racing ? races : battles;
  // The week's points are the Acorn League's, and each track has a world of its own.
  const world: World = racing && track !== "wood" ? track : "acorn";
  const go = (to: Record<string, string>) => setParams(to, { replace: true, preventScrollReset: true });

  const at = lines.findIndex((l) => l.you), you = lines[at], ahead = lines[at - 1];
  const spots: Spot[] = lines.slice(0, 3).filter((l) => l.ids.length).map((l) => ({ key: l.key, tokenId: l.ids[0], name: l.name, score: l.score, you: l.you }));
  const league = currentLeague(useDojoCareer((s) => s.league));
  const days = Math.max(0, Math.ceil((weekEnds(league.week).getTime() - Date.now()) / 864e5) - 1);
  const signedIn = useAccount((s) => !!s.email);
  const chase = !you ? null : !(racing ? online : league.group) && !signedIn ? "Log in to see who you're up against." : !ahead ? "Nobody in front of you." : racing ? `${Math.max(0.01, you.value - ahead.value).toFixed(2)} seconds behind ${nth(at)}.` : `${points(ahead.value - you.value + 1)} to pass ${nth(at)}.`;
  const next = Math.max(lines.length, 3) + 1, game = racing ? `/race?track=${track}` : "/start";

  return (
    <main className={`board is-${world}${racing ? " is-race" : ""}`}>
      <h1 className="sr-only">Leaderboard</h1>
      <section ref={top} className="board-sky" aria-hidden="true">
        <Suspense fallback={null}><LeagueWorld3D key={world} world={world} spots={spots} board={racing ? track : "battle"} narrow={narrow} /></Suspense>
      </section>

      <div className="board-pick" role="group" aria-label="Which board">
        <button type="button" aria-pressed={!racing} onClick={() => go({})}>Points</button>
        <button type="button" aria-pressed={racing} onClick={() => go({ board: "race" })}>Times</button>
      </div>
      {racing
        ? <div className="board-tracks" role="group" aria-label="Which track">{TRACKS.map(([t, name]) => <button key={t} type="button" aria-pressed={t === track} onClick={() => go({ track: t })}>{name}</button>)}</div>
        : <p className="board-when">{days ? `New week in ${days + 1} days` : "New week tomorrow"}{league.last && last(league.last.week, league.week) && `. You came ${nth(league.last.place)} last week`}</p>}

      <ol className="board-list">
        {lines.map((l, i) => (
          <li key={l.key} ref={l.you && i === at ? mine : undefined} className={l.you ? "is-you" : i < 3 ? "is-top" : undefined} style={{ "--theirs": clanColor(BY_ID.get(l.ids[0])?.clan) } as CSSProperties}>
            <b>{i + 1}</b>
            <span className="board-list__who">{l.ids.slice(0, 3).map((id, k) => <img key={k} src={cardPicture(id)} alt="" loading="lazy" />)}</span>
            <strong>{l.name}{l.you && <small> You</small>}</strong>
            <em>{l.score}</em>
          </li>
        ))}
        {lines.length < 10 && <li className="is-free"><Link to={game}><b>{lines.length < 3 ? lines.length + 1 : next}</b><strong>{nth(lines.length < 3 ? lines.length + 1 : next)} place is free</strong><em>{racing ? "Race for it" : "Play for it"}</em></Link></li>}
      </ol>

      {!racing && (
        <>
          <TreatPacks />
          <section className="board-how">
            <h2>How it works</h2>
            <p>A win is {WIN_PTS} points and a draw is {DRAW_PTS}. In a race, first is {RACE_PTS[0]} points, second {RACE_PTS[1]} and third {RACE_PTS[2]}. Harder cups and races count double or triple. Your first {BATTLE_CAP} battles and races each week count, and everyone starts again on Monday.</p>
            <p>Come first and you can pack one more snack all next week.</p>
            <p>{league.group ? `Other players see your three and your points, never your team's name. To them you're ${seatName(league.week, league.group.seat)}.` : signedIn ? "After your first battle or race this week you join a group of up to 16 real teams. They see your three and your points, never your team's name." : "Log in to play against real teams. They see your three and your points, never your team's name."}</p>
          </section>
        </>
      )}
      {racing && <p className="board-note">{online ? "The 20 fastest drivers, all without gear. Other players see your Finiboo and its time, never who you are." : "Best times on this device. Log in and race to be on everyone's board."}</p>}

      <div className="board-you">
        {you ? (
          <button type="button" onClick={() => (at < 3 ? top : mine).current?.scrollIntoView({ behavior: "smooth", block: "center" })}>
            {you.ids[0] && <img src={cardPicture(you.ids[0])} alt="" />}<span><strong>You're {nth(at + 1)}</strong><small>{chase}</small></span><em>{you.score}</em>
          </button>
        ) : (
          <Link to={game}><span><strong>You're not up here yet</strong><small>{racing ? (online && !signedIn ? timed ? "Log in and your best time goes up." : "Log in, then one finished race puts you on." : "One finished race puts you on.") : "One battle or race puts you on."}</small></span><em>{racing ? "Race" : "Play"}</em></Link>
        )}
      </div>
    </main>
  );
}
