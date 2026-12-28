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
import { type Choice, DARES, GAMES, kinds, type Plan } from "../live/table";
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
        <FirstPack dare={room.team ? (room.game ?? "set") : undefined} onKept={() => setReady(true)} />
      </Suspense>
    );
  return <Versus key={room.code} code={room.code} theirTeam={room.team} asked={room.game ?? "set"} solo={solo} />;
}

/** `theirTeam` came with the link, so whoever has it was invited. The other one opened the table and chooses. */
function Versus({ code, theirTeam, asked, solo }: { code: string; theirTeam?: string; asked: Choice; solo: boolean }) {
  const go = useNavigate(), narrow = useNarrow();
  const starters = useAccount((s) => s.starters);
  const [team] = useState(() => newDojoRun(1, starters).team);
  const table = useTable(code, team.map((u) => u.tokenId), () => go("/run"), solo);
  const { kind, mine, theirs, here, full, connected, port, leave } = table;
  // Kept, because a phone may drop this page while you are in WhatsApp.
  const [{ choice, sent }, setInvite] = useState<{ choice: Choice; sent: boolean }>(() => keep(code, "invite") ?? { choice: "set", sent: false });
  useEffect(() => void keep(code, "invite", { choice, sent }), [code, choice, sent]);
  const choose = (choice: Choice) => setInvite((i) => ({ ...i, choice })), setSent = () => setInvite((i) => ({ ...i, sent: true }));
  const guest = useAccount((s) => !s.email), [signing, setSigning] = useState(false);
  const [growth] = useState(() => new Growth());
  const their = here && theirs ? theirs.faces.join() : "";
  // Fresh each time they arrive, so the trunks grow again.
  const rising = useMemo(() => (their ? new Growth() : null), [their]);

  const invited = !!theirTeam, plan: Plan = choice === "set" ? { to: 3, ...(solo && { small: true }) } : { to: 1, kind: choice };
  // You already said what to play when you sent the link, so it begins as soon as they come in.
  const begins = here && sent && !invited && !mine.round;
  useEffect(() => {
    if (begins) table.begin(plan);
  }, [begins]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!table.open) return <main className="fight versus" />;
  if (kind === "battle") return <Tournament key={mine.round} port={port("battle", freshBattle)} />;
  if (kind === "race") return <RallyPage key={mine.round} port={port("race", () => freshRace(mine.faces[0]))} />;

  if (kind) return <PartyPage key={mine.round} kind={kind} port={port("party", () => freshParty(mine.faces[0]))} />;

  const [you, them] = mine.score;
  const ended = mine.round > 0, won = you > them;
  const url = liveLink(code, team, choice), words = `${DARES[choice]} I'm on Finiboo now:`;
  async function invite() {
    try {
      if (navigator.share) await navigator.share({ url, title: "Finiboo", text: words });
      else await navigator.clipboard.writeText(url);
      setSent();
    } catch (e) {
      // Closing the share sheet is not a problem worth mentioning.
      if ((e as Error).name !== "AbortError") window.prompt("Copy this link", url);
    }
  }
  const title = full ? "Taken" : ended ? (won ? "You win!" : you < them ? "They win" : "A draw") : solo ? "Pick a game" : here ? "They're here" : invited ? (asked === "set" ? "First to three" : GAMES[asked].name) : "Play a friend";
  const goal =
    choice === "set"
      ? `${solo ? "A mix of all three" : "Battles, races and small games"}. First to win three. About 5 minutes.`
      : `${GAMES[choice].goal} ${minutes(GAMES[choice].minutes)}`;
  const text = full
    ? "Two friends are already playing here."
    : !here
      ? !connected && (invited || sent)
        ? "Connecting…"
        : ended || theirs
          ? "Your friend has gone. The link still works."
          : invited
            ? "Looking for your friend. They may still be in their messages."
            : sent
              ? "Waiting for them. If they're new, they open a free pack first."
              : goal
      : invited
        ? "Your friend is choosing the game."
        : goal;
  const chooser = (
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
  );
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
            {chooser}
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
            {!solo && (
              <>
                {chooser}
                <a className="fb-button is-star" href={whatsAppLink(`${words} ${url}`)} target="_blank" rel="noopener noreferrer" onClick={setSent}>
                  {sent ? "Send it again" : "Send on WhatsApp"}
                </a>
                <div className="versus-more">
                  <button type="button" className="fight-link" onClick={() => void invite()}>
                    Send another way
                  </button>
                  <Link className="fight-link" to={`/versus?solo#${newCode()}`}>
                    Play some Finiboos
                  </Link>
                </div>
              </>
            )}
          </>
        )}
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
