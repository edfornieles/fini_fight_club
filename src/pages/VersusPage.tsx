/** You against a friend who is there now: one game, or first to three wins. A link brings them to the same table. */
import { countOnce } from "../lib/visits";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { GAMES_PAGE, INVITE, PlayMore } from "../components/versus/PlayMore";
import { Back } from "../components/CupLadder";
import { inARow, sulking, underSky } from "../components/battle/stage";
import type { Standing } from "../components/home/HomeScene";
import { Growth } from "../components/three/Growing";
import { onStumps } from "../components/versus/TheirStumps";
import { newDojoRun } from "../game/dojo";
import { freshBattle } from "../game/dojo/live";
import { liveLink, readLive } from "../game/dojo/shareLinks";
import { freshRace } from "../game/rally/duel";
import { useNarrow } from "../hooks/useNarrow";
import { newCode } from "../live/room";
import { type Choice, GAMES, type Plan, shared } from "../live/table";
import { freshParty, partyKinds } from "../game/party/party";
import { whatsAppLink } from "../game/visit";
import { cameIn, invitedTo } from "../live/invited";
import { keep, useTable } from "../live/useTable";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./battle.css";
import "../components/party/party.css";
import "../components/versus/versus.css";

const HomeScene = lazy(() => import("../components/home/HomeScene"));
const FirstPack = lazy(() => import("../components/versus/FirstPack"));
const SignInDialog = lazy(() => import("../components/SignInDialog").then((m) => ({ default: m.SignInDialog })));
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
  // Whoever is new opens their first pack here, and then takes their seat.
  const starters = useAccount((s) => s.starters);
  const [ready, setReady] = useState(!!starters);
  const signedIn = useAccount((s) => !!s.email);
  const seated = !!starters && (ready || signedIn);
  useEffect(() => {
    if (seated) cameIn();
    else if (room?.team) invitedTo(hash);
  }, [seated, room?.team, hash]);
  if (!room) return null;
  if (!seated)
    return (
      <Suspense fallback={<main className="fight versus" />}>
        <FirstPack invited={!!room.team} onKept={() => setReady(true)} />
      </Suspense>
    );
  return <Versus key={room.code} code={room.code} theirTeam={room.team} solo={solo} />;
}

/** `theirTeam` came with the link, so whoever has it was invited, and picks the game. */
function Versus({ code, theirTeam, solo }: { code: string; theirTeam?: string; solo: boolean }) {
  const go = useNavigate(), narrow = useNarrow();
  const starters = useAccount((s) => s.starters);
  const [team] = useState(() => newDojoRun(1, starters).team);
  // Out of a game you are back where the games are picked. From there the arrow leads home.
  const playing = useRef(false);
  const table = useTable(code, team.map((u) => u.tokenId), () => go(playing.current ? GAMES_PAGE : "/start"), solo);
  const { kind, mine, theirs, here, full, connected, port, leave } = table;
  // Kept, because a phone may drop this page while you are in WhatsApp.
  const [{ choice, sent }, setInvite] = useState<{ choice: Choice; sent: boolean }>(() => keep(code, "invite") ?? { choice: "set", sent: false });
  useEffect(() => void keep(code, "invite", { choice, sent }), [code, choice, sent]);
  const choose = (choice: Choice) => setInvite((i) => ({ ...i, choice })), setSent = () => setInvite((i) => ({ ...i, sent: true }));
  const invites = () => { void countOnce("link"); setSent(); };
  const guest = useAccount((s) => !s.email), [signing, setSigning] = useState(false);
  const [growth] = useState(() => new Growth());
  const their = here && theirs ? theirs.faces.join() : "";
  // Fresh each time they arrive, so the trunks grow again.
  const rising = useMemo(() => (their && !solo ? new Growth() : null), [their, solo]);

  const invited = !!theirTeam, plan: Plan = choice === "set" ? { to: 3, ...(solo && { small: true }) } : { to: 1, kind: choice };
  const picks = invited || solo;
  // Picked while the friend was still in their messages: it begins as soon as they are back.
  const begins = here && sent && invited && !mine.round;
  useEffect(() => {
    if (begins) table.begin(plan);
  }, [begins]); // eslint-disable-line react-hooks/exhaustive-deps

  playing.current = !!kind;
  if (!table.open) return <main className="fight versus" />;
  if (kind === "battle") return <Tournament key={mine.round} port={port("battle", freshBattle)} />;
  if (kind === "race") return <RallyPage key={mine.round} port={port("race", () => freshRace(mine.faces[0]))} />;

  if (kind) return <PartyPage key={mine.round} kind={kind} port={port("party", () => freshParty(mine.faces[0]))} />;

  const [you, them] = mine.score;
  const ended = mine.round > 0, won = you > them;
  /** Whoever lost it all looks it. */
  const after = (lost: boolean, row: Standing[]) => (ended && lost ? sulking(row) : row);
  const url = liveLink(code, team), words = "Play me on Finiboo. You pick the game:";
  async function invite() {
    try {
      if (navigator.share) await navigator.share({ url, title: "Finiboo", text: words });
      else await navigator.clipboard.writeText(url);
      invites();
    } catch (e) {
      // Closing the share sheet is not a problem worth mentioning.
      if ((e as Error).name !== "AbortError") window.prompt("Copy this link", url);
    }
  }
  const title = full ? "Taken" : ended ? (won ? "You win!" : you < them ? "They win" : "A draw") : solo ? "Pick a game" : invited ? "Your friend wants to play" : here ? "They're here" : "Play a friend";
  const goal =
    choice === "set"
      ? `${solo ? "The small games, mixed" : "Battles and races"}. First to win three. About 5 minutes.`
      : `${GAMES[choice].goal} ${minutes(GAMES[choice].minutes)}`;
  const text = full
    ? "Two friends are already playing here."
    : !here
      ? !connected && (invited || sent)
        ? "Connecting…"
        : ended || theirs
          ? "Your friend has gone. The link still works."
          : invited
            ? sent
              ? "Waiting for your friend. They may still be in their messages."
              : goal
            : sent
              ? "Waiting for them. If they're new, they open a free pack first."
              : "Send a link and play together, now. They pick a battle or a race."
      : picks
        ? goal
        : "Your friend is picking the game.";
  const chooser = (
    <div className="fight-choice" role="group" aria-label="What to play">
      <button type="button" aria-pressed={choice === "set"} onClick={() => choose("set")}>
        First to three
      </button>
      {(solo ? [...partyKinds, ...shared] : shared).map((k) => (
        <button key={k} type="button" aria-pressed={choice === k} onClick={() => choose(k)}>
          {GAMES[k].name}
        </button>
      ))}
    </div>
  );
  return (
    <main className="fight versus" data-phase="golden">
      <Suspense fallback={null}>
        <HomeScene phase="golden" world="meadow" aim={narrow && here && picks ? { x: 0.5, y: solo ? 0.56 : 0.62, tall: 0.22, across: 4.6 } : underSky(narrow)} cast={[...after(you < them, inARow(mine.faces, GLAD, growth)), ...(rising ? after(won, onStumps(theirs!.faces, rising, GLAD)) : [])]}>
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
          <Link className="fb-button is-star" to={INVITE}>
            Open your own
          </Link>
        ) : here && picks ? (
          <>
            {chooser}
            <button type="button" className="fb-button is-star" onClick={() => (solo && choice !== "set" && shared.includes(choice) ? go(choice === "battle" ? "/run" : "/race") : table.begin(plan))}>
              {ended && !solo ? "Play again" : "Play"}
            </button>
          </>
        ) : here ? (
          ended && (
            <button type="button" className="fb-button is-star" onClick={() => table.begin(mine.plan!)}>
              Same again
            </button>
          )
        ) : invited ? (
          <>
            {!ended && !theirs && !sent && (
              <>
                {chooser}
                <button type="button" className="fb-button is-star" onClick={setSent}>
                  Play
                </button>
              </>
            )}
            <Link className="fight-link" to={`/run#${theirTeam}`} onClick={leave}>
              Battle their team without them
            </Link>
          </>
        ) : (
          <>
            {!solo && (
              <>
                <a className="fb-button is-star" href={whatsAppLink(`${words} ${url}`)} target="_blank" rel="noopener noreferrer" onClick={invites}>
                  {sent ? "Send it again" : "Send on WhatsApp"}
                </a>
                <div className="versus-more">
                  <button type="button" className="fight-link" onClick={() => void invite()}>
                    Send another way
                  </button>
                  <Link className="fight-link" to={GAMES_PAGE}>
                    Play some Finiboos
                  </Link>
                </div>
              </>
            )}
          </>
        )}
        {solo && choice !== "set" && shared.includes(choice) && <PlayMore games={false} />}
        {ended && !solo && <PlayMore friend={false} />}
        {ended && invited && guest && (
          <button type="button" className="fight-link" onClick={() => setSigning(true)}>
            Sign up to keep your Finiboos
          </button>
        )}
      </div>
      {signing && (
        <Suspense fallback={null}>
          <SignInDialog onClose={() => setSigning(false)} />
        </Suspense>
      )}
    </main>
  );
}
