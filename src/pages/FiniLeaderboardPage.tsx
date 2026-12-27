/** /leaderboard in cute mode: this week's league season, your group, the league ladder,
 *  and your own Finis ranked by battle stars. Real players' teams fill your group as they join; practice teams fill the rest. */
import { standings as raceStandings } from "../game/rally/records";
import {clock} from "../game/rally/race";
import { lazy, useEffect, useRef, useState, Suspense, useMemo, type CSSProperties } from "react";
import { courses,type Track } from "../game/rally/course";
import { Link,useLocation } from "react-router-dom";
import { roster } from "../game/run/roster";
import { careerLevel } from "../game/run";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useTeamStore } from "../state/teamStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import {
  BATTLE_CAP, CUP_BONUS, DRAW_PTS, GROUP, RUNGS, WIN_PTS,
  TROPHY_SNACKS, cupName, currentLeague, heldCup, mightiest, seatName, standings, weekEnds,
} from "../game/dojo/league";
import { useLeagueGroup } from "../hooks/useLeagueGroup";
import { useRallyBoard } from "../lib/rallyBoard";
import { isFounder } from "../state/founder";
import "./start.css";
import "./finiLeaderboard.css";
import { AcornPacks } from "../components/AcornPacks";

const CupBadge = lazy(() => import("../components/three/LeaguePodium3D").then((m) => ({ default: m.CupBadge })));
const LeaguePodium3D = lazy(() => import("../components/three/LeaguePodium3D").then((m) => ({ default: m.LeaguePodium3D })));
const PortraitCanvas = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })));
const Portrait = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.Portrait })));

const ORD = (n: number) => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");

type RallyRow = { f: (typeof roster)[number]; book: { best: number; races: number; wins: number; place?: number }; you?: boolean };
const KNOWN = new Set(roster.map((f) => f.tokenId));

/** Fini Rally: the three fastest drivers on chequered-flag podiums with the Rally cup,
 *  then everyone else who has raced. The 3D stage only wakes up when it scrolls into view. */
function RallyPodium({ times: mine, canOpen,track }: { track:Track; times: RallyRow[]; canOpen: boolean }) {
  // Everyone's best times once anyone has raced signed in; this device's own times until then.
  const board = useRallyBoard(track, KNOWN);
  const shared = !!board?.length;
  const times: RallyRow[] = shared
    ? board!.flatMap((r) => { const f = roster.find((x) => x.tokenId === r.token); return f ? [{ f, book: r, you: r.you }] : []; })
    : mine;
  const stage = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!stage.current) return;
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: "300px" });
    o.observe(stage.current);
    return () => o.disconnect();
  }, []);
  const spots = times.slice(0, 3).map(({ f, book }) => ({ label: displayFiniName(f), sub: `⏱ ${clock(book.best)}`, ids: [f.tokenId] }));
  return (
    <section id="rally" className="rally-podium ench-panel">
      <header>
        <div>
          <span className="rally-podium__eyebrow">🏁 {courses[track].name} · {shared ? "everyone’s fastest three laps" : "fastest three laps"}</span>
          <h2>Finiboo Rally champions</h2>
        </div>
        <Link className="league-btn" to={"/race?track="+track}>Race now →</Link>
        <Link to={track==="wood"?"/leaderboard?track=cove#rally":"/leaderboard#rally"}>View {track==="wood"?"Coral Cove":"Acornwood"} times →</Link>
      </header>
      {times.length === 0 ? (
        <p className="rally-podium__empty">No one has crossed the finish line yet. Finish a race and your driver takes the top step!</p>
      ) : (
        <>
          <div ref={stage} className="rally-podium__stage" aria-hidden="true">
            {seen && (
              <Suspense fallback={null}>
                <LeaguePodium3D spots={spots} color="#ff6955" rally />
              </Suspense>
            )}
          </div>
          <ol className="rally-podium__steps">
            {times.slice(0, 3).map(({ f, book }, i) => (
              <li key={f.tokenId} className={`is-${i + 1}`}>
                <span>{["🥇", "🥈", "🥉"][i]}</span>
                <strong>{displayFiniName(f)}{times[i].you && <small> (yours)</small>}</strong>
                <b>{clock(book.best)}</b>
                <small>{book.wins} {book.wins === 1 ? "win" : "wins"} · {book.races} {book.races === 1 ? "race" : "races"}</small>
              </li>
            ))}
          </ol>
          {times.length > 3 && (
            <ol className="fini-board__list" start={4}>
              {times.slice(3).map(({ f, book }, i) => (
                <li key={f.tokenId}>
                  <Link to={canOpen ? `/fini/${f.tokenId}` : "/race"}>
                    <b className="fini-board__place">{i + 4}</b>
                    <span className="starter-art" style={{ "--family": CUTE_FAMILY[f.family].color } as CSSProperties}>
                      <Suspense fallback={null}><Portrait f={f} dance={false} /></Suspense>
                    </span>
                    <span className="fini-board__name"><strong>{displayFiniName(f)}</strong><small>{book.races} {book.races === 1 ? "race" : "races"} · {book.wins} {book.wins === 1 ? "win" : "wins"}</small></span>
                    <span className="fini-board__xp"><strong>{clock(book.best)}</strong><small>{book.place ? `Best finish · ${ORD(book.place)}` : `${book.wins} ${book.wins === 1 ? "win" : "wins"}`}</small></span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <p className="rally-podium__note">{shared ? "Best times from every signed-in player. Sign in and race to put your Finiboos on the board." : "Fastest times from races played on this device. Sign in to race on the shared board."}</p>
        </>
      )}
    </section>
  );
}

export function FiniLeaderboardPage() {
  const starters = useAccount((s) => s.starters);
  const account=useAccount(s=>s.id);
  const track=new URLSearchParams(useLocation().search).get("track")==="cove"?"cove":"wood"
  const times=useMemo(()=>raceStandings(starters?.length?account??"guest":"loaner",roster,track),[account,starters,track]);
  useEffect(()=>{if(location.hash==="#rally")document.getElementById("rally")?.scrollIntoView()},[]);
  const career = useDojoCareer();
  const signedIn = useAccount((s) => s.email);
  useLeagueGroup();
  const { xpByToken, starsByToken } = career;
  const teamName = useTeamStore((s) => s.teamName);
  useFiniNames((s) => s.namesByToken);

  const league = currentLeague(career.league);
  const rung = RUNGS[league.rung];
  const squad = starters ?? [];
  const rows = useMemo(
    () => standings(league, roster.map((f) => f.tokenId), { name: teamName, finis: squad }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [league.week, league.rung, league.points, league.group, teamName, squad.join()],
  );
  const myPlace = rows.findIndex((r) => r.you) + 1;
  const daysLeft = Math.max(0, Math.ceil((weekEnds(league.week).getTime() - Date.now()) / 864e5));

  const ranked = roster
    .map((f) => ({ f, xp: xpByToken[String(f.tokenId)] ?? 0, stars: starsByToken[String(f.tokenId)] ?? 0 }))
    .filter(({ f, xp }) => xp > 0 || squad.includes(f.tokenId))
    .sort((a, b) => b.stars - a.stars || b.xp - a.xp);
  const byIdName = (id: number) => { const f = roster.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "A Finiboo"; };
  const spots = rung.podium === "mighty"
    ? mightiest(rows).map((m) => ({ label: byIdName(m.id), sub: `💥 ${m.damage} damage · ${m.team}`, you: m.you, ids: [m.id] }))
    : rows.slice(0, 3).map((r) => ({ label: r.name, sub: `${r.points} points`, you: r.you, ids: r.finis ?? [] }));
  const byId = (id: number) => roster.find((f) => f.tokenId === id);
  const zone = (i: number) => (i === 0 ? "up" : "");

  const style = { "--league": rung.color, "--league-glow": rung.glow } as CSSProperties;
  return (
    <main className="league" style={style}>
      <Suspense fallback={null}>
        <PortraitCanvas />
      </Suspense>

      <section className="league-hero">
        <div className="league-hero__stage" aria-hidden="true">
          <Suspense fallback={null}>
            <LeaguePodium3D spots={spots} color={rung.color} />
          </Suspense>
        </div>
        <div className="league-hero__card ench-frame">
          <span className="league-hero__eyebrow">{rung.podium === "mighty" ? "Mightiest Finiboos this week" : "Top teams this week"} · {daysLeft ? `${daysLeft} day${daysLeft > 1 ? "s" : ""} left` : "Ends tonight"}</span>
          <h1><span className="league-cup3d" aria-hidden="true"><Suspense fallback={rung.icon}><CupBadge color={rung.color} /></Suspense></span>{rung.name}</h1>
          {league.battles ? (
            <p>
              <b>{teamName}</b> is <b>{ORD(myPlace)}</b> of {GROUP}.{" "}
              {myPlace === 1 ? `You’re in 1st: the ${cupName(league.rung)} is yours if you stay there!` : `${Math.max(1, rows[0].points - league.points + 1)} more points to take 1st place.`}
            </p>
          ) : (
            <p>Play a cup battle to join this week’s season. Every win earns points for {teamName}.</p>
          )}
          {heldCup(league) != null && (
            <p className="league-hero__cup">🏆 {teamName} holds the <b>{cupName(heldCup(league)!)}</b> this week: +{TROPHY_SNACKS} snack in your bag for every cup run.</p>
          )}
          <div className="league-hero__meter">
            <div><dt>Points</dt><dd>{league.points}</dd></div>
            <div><dt>Battles</dt><dd>{league.battles}<small>/{BATTLE_CAP}</small></dd></div>
            <div><dt>Wins</dt><dd>{league.wins}</dd></div>
          </div>
          <Link className="league-btn" to="/run">{league.battles ? "Earn more points →" : "Start a battle →"}</Link>
        </div>
      </section>

      <div className="league-body">
        {league.last && (
          <p className="league-last">
            Last season you finished <b>{ORD(league.last.place)}</b> in {RUNGS[league.last.from].name}
            {league.last.to > league.last.from ? ` and moved up to ${RUNGS[league.last.to].name}! 🎉` : league.last.to < league.last.from ? `, so this week you’re in ${RUNGS[league.last.to].name}. You can win it back!` : "."}
          </p>
        )}


        <div className="league-grid">
          <section className="league-table ench-panel">
            <header>
              <h2>Your group</h2>
              <span>🏆 1st: the {cupName(0)} + 3 packs · 🌰 top 5 win packs</span>
            </header>
            <ol>
              {rows.map((r, i) => (
                <li key={r.name + i} className={`${zone(i)}${r.you ? " is-you" : ""}`}>
                  <b>{i + 1}</b>
                  <span className="league-table__trio">
                    {(r.finis ?? []).slice(0, 3).map((id, k) => {
                      const f = byId(id);
                      return f ? <i key={k} style={{ background: CUTE_FAMILY[f.family].color }} title={CUTE_FAMILY[f.family].name}>{CUTE_FAMILY[f.family].emoji}</i> : null;
                    })}
                  </span>
                  <span className="league-table__name">{r.name}{r.you && <small> (you)</small>}{r.you && isFounder() && <small> 💛 Founder</small>}{r.real && <small> · player</small>}</span>
                  <strong>{r.points}</strong>
                </li>
              ))}
            </ol>
            <p className="league-note">
              {league.group
                ? `Teams marked “player” belong to real people. Practice teams fill the empty places. Nobody sees your team name: in this group you’re ${seatName(league.week, league.group.seat)}.`
                : signedIn
                  ? "Play a cup battle and real players’ teams will join your group. Practice teams fill the empty places."
                  : "These are practice teams. Sign in to play in a group with real players’ teams."}
            </p>
          </section>

          <section className="league-rules ench-panel">
            <h2>How leagues work</h2>
            <dl>
              <div><dt>🎟️ Joining</dt><dd>Everyone plays in the Acorn League for now. Your first cup battle of the week puts {teamName} into a group of {GROUP} teams.</dd></div>
              <div><dt>📅 How long</dt><dd>A season lasts one week, Monday to Sunday. A new one starts every Monday.</dd></div>
              <div><dt>🏆 Points</dt><dd>Win {WIN_PTS}, draw {DRAW_PTS}. Winning the whole cup adds {CUP_BONUS}. Sunset Cup battles count double, Moonlit triple.</dd></div>
              <div><dt>🧠 Skill beats time</dt><dd>Only your first {BATTLE_CAP} battles each week count. Winning harder cups with a clever team earns more than playing all day.</dd></div>
              <div><dt>🪵 The podium</dt><dd>The top three teams in your group stand on the tree stumps, all three Finiboos together.</dd></div>
              <div><dt>🌰 The league cup</dt><dd>The team that finishes 1st in its group holds that league’s cup for the whole next week. While you hold it, you can pack {TROPHY_SNACKS} extra snack for every cup run.</dd></div>
              <div><dt>🏆 What’s at stake</dt><dd>1st place holds the {cupName(0)} for the next week and wins 3 Acorn Packs. 2nd wins 2 packs, 3rd to 5th win 1. Play 10 battles in a week for a bonus pack. You never lose a Finiboo.</dd></div>
            </dl>
            {(league.ribbons?.length ?? 0) > 0 && (
              <div className="league-ribbons">
                {league.ribbons!.map((b) => <span key={b.week} title={`${RUNGS[b.rung].name}, week of ${b.week}`}>{["🥇", "🥈", "🥉"][b.place - 1]} {RUNGS[b.rung].icon}</span>)}
              </div>
            )}
          </section>
        </div>

        <RallyPodium key={track} track={track} times={times} canOpen={!!starters?.length} />

        <AcornPacks practice={import.meta.env.DEV && new URLSearchParams(location.search).get("pack") === "demo"} />

        <section className="league-stars ench-panel">
          <h2>Your star players</h2>
          <p>The Finiboo who does the most in a battle wins a star.</p>
          {ranked.length === 0 ? (
            <Link className="league-btn" to="/start">Choose your Finiboos →</Link>
          ) : (
            <ol className="fini-board__list">
              {ranked.map(({ f, xp, stars }, i) => (
                <li key={f.tokenId}>
                  <Link to={`/fini/${f.tokenId}`}>
                    <b className="fini-board__place">{xp > 0 ? i + 1 : "–"}</b>
                    <span className="starter-art" style={{ "--family": CUTE_FAMILY[f.family].color } as CSSProperties}>
                      <Suspense fallback={null}>
                        <Portrait f={f} dance={false} />
                      </Suspense>
                    </span>
                    <span className="fini-board__name">
                      <strong>{displayFiniName(f)}</strong>
                      <small>{CUTE_FAMILY[f.family].name}</small>
                    </span>
                    <span className="fini-board__xp">
                      <strong>🏅 {stars} MVP</strong>
                      <small>Level {careerLevel(xp)} · {xp} XP</small>
                      <progress value={xp % 100} max={100} aria-label="Progress to next level" />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
