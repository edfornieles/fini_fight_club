/** You against a friend who is there now: one game, or first to three wins. A link brings them to the same table. */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Back } from "../components/CupLadder";
import { inARow, underSky } from "../components/battle/stage";
import { Growth } from "../components/three/Growing";
import { onStumps } from "../components/versus/TheirStumps";
import { newDojoRun } from "../game/dojo";
import { freshBattle } from "../game/dojo/live";
import { liveLink, readLive } from "../game/dojo/shareLinks";
import { freshRace } from "../game/rally/duel";
import { useNarrow } from "../hooks/useNarrow";
import { newCode } from "../live/room";
import { GAMES, type Kind, kinds, type Plan } from "../live/table";
import { freshParty, partyKinds } from "../game/party/party";
import { useTable } from "../live/useTable";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./battle.css";
import "../components/party/party.css";
import "../components/versus/versus.css";

const HomeScene = lazy(() => import("../components/home/HomeScene"));
const Podium = lazy(() => import("../components/battle/Podium"));
const TheirStumps = lazy(() => import("../components/versus/TheirStumps"));
const Tournament = lazy(() => import("./DojoPage").then((m) => ({ default: m.Tournament })));
const PartyPage = lazy(() => import("./PartyPage").then((m) => ({ default: m.PartyPage })));
const RallyPage = lazy(() => import("./RallyPage").then((m) => ({ default: m.RallyPage })));

const GLAD = [["fin_superhappy_jumpwave", "fin_happy_jump"], ["fin_dance"], ["fin_happy_jumpwave", "fin_superhappy_jumpwave"]];
const minutes = (n: number) => `About ${n === 1 ? "a minute" : `${n} minutes`}.`;

export function VersusPage() {
  const { hash, search } = useLocation(), go = useNavigate();
  const room = readLive(hash);
  useEffect(() => {
    if (!room) go(`${search}#${newCode()}`, { replace: true });
  }, [room, go, search]);
  // "?solo": against three Finiboos who play by themselves.
  const solo = new URLSearchParams(search).has("solo");
  return room && <Versus key={room.code} code={room.code} theirTeam={room.team} solo={solo} />;
}

/** `theirTeam` came with the link, so whoever has it was invited. The other one opened the table and chooses. */
function Versus({ code, theirTeam, solo }: { code: string; theirTeam?: string; solo: boolean }) {
  const go = useNavigate(), narrow = useNarrow();
  const starters = useAccount((s) => s.starters);
  const [team] = useState(() => newDojoRun(1, starters).team);
  const table = useTable(code, team.map((u) => u.tokenId), () => go("/run"), solo);
  const { kind, mine, theirs, here, full, connected, port, leave } = table;
  const [choice, choose] = useState<Kind | "set">("set");
  const [sent, setSent] = useState(false);
  const [growth] = useState(() => new Growth());
  const their = here && theirs ? theirs.faces.join() : "";
  // Fresh each time they arrive, so the trunks grow again.
  const rising = useMemo(() => (their ? new Growth() : null), [their]);

  if (!table.open) return <main className="fight versus" />;
  if (kind === "battle") return <Tournament key={mine.round} port={port("battle", freshBattle)} />;
  if (kind === "race") return <RallyPage key={mine.round} port={port("race", () => freshRace(mine.faces[0]))} />;

  if (kind) return <PartyPage key={mine.round} kind={kind} port={port("party", () => freshParty(mine.faces[0]))} />;

  const invited = !!theirTeam, [you, them] = mine.score;
  const ended = mine.round > 0, won = you > them;
  const plan: Plan = choice === "set" ? { to: 3, ...(solo && { small: true }) } : { to: 1, kind: choice };
  async function invite() {
    const url = liveLink(code, team);
    try {
      if (navigator.share) await navigator.share({ url, title: "Finiboo", text: "Play me. I'm here now." });
      else await navigator.clipboard.writeText(url);
      setSent(true);
    } catch (e) {
      // Closing the share sheet is not a problem worth mentioning.
      if ((e as Error).name !== "AbortError") window.prompt("Copy this link", url);
    }
  }
  const title = full ? "Taken" : ended ? (won ? "You win!" : you < them ? "They win" : "A draw") : solo ? "Pick a game" : here ? "They're here" : "Play a friend";
  const text = full
    ? "Two friends are already playing here."
    : !here
      ? !connected
        ? "Connecting…"
        : ended || theirs
          ? "Your friend has gone. The link still works."
          : invited
            ? "Looking for your friend."
            : sent
              ? "Waiting for them to open it."
              : "Send a link. You both play now."
      : invited
        ? "Your friend is choosing the game."
        : choice === "set"
          ? `${solo ? "A mix of all three" : "Battles, races and small games"}. First to win three. About 5 minutes.`
          : `${GAMES[choice].goal} ${minutes(GAMES[choice].minutes)}`;
  return (
    <main className="fight versus" data-phase="golden">
      <Suspense fallback={null}>
        <HomeScene phase="golden" world="meadow" aim={underSky(narrow)} cast={[...inARow(mine.faces, ended && !won ? undefined : GLAD, growth), ...(rising ? onStumps(theirs!.faces, rising, ended && won ? undefined : GLAD) : [])]}>
          <Suspense fallback={null}>
            <Podium tier="meadow" phase="golden" growth={growth} />
            {rising && <TheirStumps key={their} growth={rising} phase="golden" />}
          </Suspense>
        </HomeScene>
      </Suspense>
      <header className="fight-top">
        <button type="button" className="fight-chip" aria-label="Leave" onClick={leave}>
          <Back />
        </button>
      </header>
      <div className="fight-title" key={title} role="status">
        <h1>{title}</h1>
        {ended && mine.plan?.to !== 1 && (
          <p className="versus-score">
            You <b>{you}</b>–<b>{them}</b> {solo ? "Them" : "Friend"}
          </p>
        )}
        <p>{text}</p>
      </div>
      <div className="fight-foot">
        {full ? (
          <Link className="fb-button is-star" to={`/versus#${newCode()}`}>
            Open your own
          </Link>
        ) : here && !invited ? (
          <>
            <div className="fight-choice" role="group" aria-label="What to play">
              <button type="button" aria-pressed={choice === "set"} onClick={() => choose("set")}>
                First to three
              </button>
              {(solo ? partyKinds : kinds).map((k) => (
                <button key={k} type="button" aria-pressed={choice === k} onClick={() => choose(k)}>
                  {GAMES[k].name}
                </button>
              ))}
            </div>
            <button type="button" className="fb-button is-star" onClick={() => table.begin(plan)}>
              {ended ? "Play again" : "Start"}
            </button>
          </>
        ) : here ? (
          ended && (
            <button type="button" className="fb-button is-star" onClick={() => table.begin(mine.plan!)}>
              Same again
            </button>
          )
        ) : invited ? (
          <Link className="fb-button fb-button--light" to={`/run#${theirTeam}`} onClick={leave}>
            Battle their team without them
          </Link>
        ) : (
          <>
            <button type="button" className="fb-button is-star" onClick={() => void invite()}>
              {sent ? "Send it again" : "Send link"}
            </button>
            {!solo && (
              <Link className="fight-link" to={`/versus?solo#${newCode()}`}>
                Nobody about? Play some Finiboos
              </Link>
            )}
          </>
        )}
      </div>
    </main>
  );
}
