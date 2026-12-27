/** My Guys: the room your three live in. You pass through it on the way to every game. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BannerPicker } from "../components/TeamBanner";
import { FeedSheet, GamesSheet, MoveSheet, NameSheet } from "../components/GuysSheets";
import { SignInDialog } from "../components/SignInDialog";
import { TeamRecord } from "../components/TeamRecord";
import type { Treat, View } from "../components/three/TeamRoom3D";
import { energyNow, formatWait, msToNext, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { useNarrow } from "../hooks/useNarrow";
import { currentPhase } from "../lib/daylight";
import { babble } from "../lib/finiBabble";
import type { Game } from "../lib/games";
import { remember } from "../state/diaryStore";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEnergy } from "../state/energyStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { useFriendship } from "../state/friendshipStore";
import { readTeamSummary, useTeamStore } from "../state/teamStore";
import { useTradeMat } from "../state/tradeMat";
import { favouriteFood } from "../world/home";
import "../styles/finiboo.css";
import "./start.css";

const TeamRoom3D = lazy(() => import("../components/three/TeamRoom3D"));

export function StartPage() {
  const { id, email, starters } = useAccount();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // `/start?login=1` is the menu's Log in button.
  const asked = params.get("login") === "1" && !email;
  function close() {
    if (!useAccount.getState().id) return navigate("/");
    setParams((p) => { p.delete("login"); return p; }, { replace: true });
  }
  // No team yet: the first pack is where it starts.
  if (!starters && !asked) return id ? <Navigate to="/meet" replace /> : <Navigate to="/" replace />;
  return (
    <main className="guys">
      {starters && <Room starters={starters} />}
      {asked && <SignInDialog onClose={close} />}
    </main>
  );
}

const byId = new Map(roster.map((f) => [f.tokenId, f]));
const CUDDLES = ["fin_happy_jump", "fin_dance", "fin_hugesurprise", "fin_happy_butterfly"];
const CUDDLE_WORDS = ["That tickles.", "Go on, again.", "I like you. Don't tell anyone.", "All right, one more.", "Hug?"];
const pickOne = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const list = (names: string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

function Room({ starters }: { starters: number[] }) {
  useFiniNames((s) => s); // re-render on rename
  const navigate = useNavigate(), narrow = useNarrow(), phase = useMemo(currentPhase, []);
  const teamName = useTeamStore((s) => s.teamName), accountId = useAccount((s) => s.id);
  const { unread, linked } = useTradeMat(), { bestBud, load, choose } = useBestBud(), energy = useEnergy();
  useEffect(() => load(accountId), [accountId, load]);

  const [picked, setPicked] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"games" | "feed" | "move" | "name" | "banner" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [woken, setWoken] = useState<number[]>([]);
  const [doing, setDoing] = useState<Record<number, string>>({});
  const [flying, setFlying] = useState<Treat | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // The favourite stands in the middle. The order they fight in stays as it was.
  const order = bestBud && starters[1] !== bestBud && starters.includes(bestBud) ? starters.map((id, i) => (i === 1 ? bestBud : id === bestBud ? starters[1] : id)) : starters;
  const team = order.map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const who = team.find((f) => f.tokenId === picked);
  const left = (id: number) => energyNow(energy.energy[id], Date.now());
  // Worn out: asleep until they have some energy. At night the outer two sleep as well, until you go to them.
  const asleep = (id: number) => !left(id) || (phase === "night" && id !== team[1]?.tokenId && !woken.includes(id));

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, then: () => void) => { timers.current.push(window.setTimeout(then, ms)); };
  const act = (ids: number[], clip: string | null) => setDoing((d) => {
    const next = { ...d };
    for (const id of ids) if (clip) next[id] = clip; else delete next[id];
    return next;
  });

  // Worn-out ones wake by themselves after a while.
  const [, look] = useState(0);
  useEffect(() => { const t = setInterval(() => look((n) => n + 1), 60_000); return () => clearInterval(t); }, []);

  function press(id: number) {
    if (leaving) return;
    setNote(null);
    if (!woken.includes(id)) setWoken([...woken, id]);
    if (id !== picked) return setPicked(id);
    if (sheet || doing[id] || !left(id)) return;
    act([id], pickOne(CUDDLES));
    babble(pickOne(CUDDLE_WORDS), id);
    useFriendship.getState().cuddle(id);
    later(2600, () => act([id], null));
  }
  /** Feeding and moving are always about someone: whoever you were with, or whoever needs it most. */
  function open(which: "feed" | "move") {
    if (leaving) return;
    setNote(null);
    if (!who) setPicked(which === "feed" ? [...team].sort((a, b) => left(a.tokenId) - left(b.tokenId))[0].tokenId : team[team.length - 1].tokenId);
    setSheet(which);
  }
  function close() { setSheet(null); setPicked(null); setNote(null); }

  function feed(kind: SnackKind) {
    if (flying || !who) return;
    const id = who.tokenId, name = displayFiniName(who), ids = PANTRY_SNACKS[kind].team ? team.map((f) => f.tokenId) : [id];
    setNote(null);
    setFlying({ kind, to: id, n: Date.now() });
    later(1150, () => {
      const got = PANTRY_SNACKS[kind].team ? energy.feedTeam(ids) : energy.feed(id, kind);
      setFlying(null);
      if (!got) { setNote(`${name} is full. Save it for later.`); act([id], "fin_neutral_wave"); return later(2600, () => act([id], null)); }
      const snack = PANTRY_SNACKS[kind].name.toLowerCase();
      remember("fed", "🍓", `You gave me ${kind === "honey" || kind === "chamomile" ? "" : kind === "acorn" ? "an " : "a "}${snack} on the mat. I bowed. Then I ate it.`, ids);
      setWoken((w) => [...new Set([...w, ...ids])]);
      setNote(ids.length > 1 ? "All three got some." : kind === favouriteFood(id) ? `${name}'s favourite. You remembered.` : `${name} ate it in three bites.`);
      act(ids, "fin_custom_eat");
      later(2700, () => act(ids, "fin_superhappy_jumpwave"));
      later(4900, () => act(ids, null));
    });
  }

  function leave(game: Game) {
    setSheet(null); setPicked(null); setLeaving(true);
    later(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1900, () => navigate(game.to));
  }

  const sleeping = team.filter((f) => asleep(f.tokenId)), tired = team.filter((f) => left(f.tokenId) === 1);
  const names = (l: Fini[]) => list(l.map(displayFiniName));
  const status = sleeping.length ? ["Keep your voice down", `${sleeping.length === 3 ? "All three" : names(sleeping)} ${sleeping.length > 1 ? "are" : "is"} asleep.`]
    : tired.length ? [`${tired.length === 3 ? "They" : names(tired)} could eat`, "A treat would help."]
    : ["Everyone's ready", "Fed, rested and slightly smug."];
  const about = who && (!left(who.tokenId) ? `Asleep. Up in ${formatWait(msToNext(energy.energy[who.tokenId], Date.now()))}, or sooner with a treat.` : left(who.tokenId) === 1 ? "A bit tired. One treat should do it." : who.tokenId === bestBud ? "Your favourite, and knows it." : "Press again for a cuddle.");
  const swapNews = unread ? "A swap went through. See who joined" : linked && linked.status !== "gone" ? "A friend sent you a swap" : null;

  const view: View = leaving ? "leaving" : sheet && sheet !== "banner" ? "over-panel" : who ? "close" : "all";
  const loved = team.map((f) => favouriteFood(f.tokenId) as SnackKind);
  const treats = (Object.keys(PANTRY_SNACKS) as SnackKind[]).filter((k) => (energy.pantry[k] ?? 0) > 0 && !PANTRY_SNACKS[k].team).sort((a, b) => +loved.includes(b) - +loved.includes(a)).slice(0, 3);

  return (
    <>
      <section className={`guys-room is-${view}`} aria-label={teamName}>
        <Suspense fallback={null}>
          <TeamRoom3D team={team} picked={sheet === "games" || sheet === "name" ? null : picked} asleep={asleep} doing={doing} view={view} phase={phase} narrow={narrow} name={teamName}
            treats={treats} flying={flying} onPick={press} onName={() => !leaving && setSheet("name")} onTreats={() => open("feed")} />
        </Suspense>
        {!leaving && !sheet && (
          <>
            <div className={`guys-foot${who ? " is-one" : ""}`}>
              <div>
                <h1>{who ? displayFiniName(who) : status[0]}</h1>
                <p>{who ? about : status[1]}</p>
                {who && who.tokenId !== bestBud && accountId && <button type="button" className="guys-link" onClick={() => choose(accountId, who.tokenId)}>Make {displayFiniName(who)} my favourite</button>}
                {!who && swapNews && <Link className="guys-link" to="/trade">{swapNews}</Link>}
              </div>
              <div className="guys-go">
                {who ? <><Link className="fb-button fb-button--light" to={`/fini/${who.tokenId}`}>Go to {displayFiniName(who)}</Link><button type="button" className="fb-button is-over" onClick={() => setPicked(null)}>Back</button></>
                  : <button type="button" className="fb-button fb-button--light" onClick={() => setSheet("games")}>Play</button>}
              </div>
            </div>
            <div className="guys-dock">
              <Icon label="Feed" onClick={() => open("feed")} d="M12 21C7 19 3.500 14.500 3.500 10.500 3.500 8 5 6.500 7.500 6.600 9.300 6.700 10.800 7.400 12 7.400S14.700 6.700 16.500 6.600C19 6.500 20.500 8 20.500 10.500 20.500 14.500 17 19 12 21ZM12 7C12 5 13 3.500 15 3" />
              <Icon label="Change who lives here" onClick={() => open("move")} d="M4 8.500h14M14.500 5 18 8.500 14.500 12M20 15.500H6M9.500 12 6 15.500 9.500 19" />
            </div>
            {/* The room itself can only be pressed with a finger or a mouse. */}
            <div className="guys-keys">{team.map((f) => <button key={f.tokenId} type="button" onClick={() => press(f.tokenId)}>{f.tokenId === picked ? `Cuddle ${displayFiniName(f)}` : `Be with ${displayFiniName(f)}`}</button>)}</div>
          </>
        )}
        {sheet === "games" && <GamesSheet onGo={leave} onClose={close} />}
        {sheet === "feed" && who && <FeedSheet team={team} who={who} note={note} busy={!!flying} onWho={(id) => { setNote(null); setPicked(id); }} onFeed={feed} onClose={close} />}
        {sheet === "move" && who && <MoveSheet team={team} who={who} onWho={setPicked} onMoved={(id) => { setPicked(id); setWoken((w) => [...w, id]); act([id], "fin_happy_jumpwave"); later(2600, () => act([id], null)); }} onRename={() => setSheet("name")} onClose={close} />}
        {sheet === "name" && <NameSheet onBanner={() => setSheet("banner")} onClose={close} />}
        {sheet === "banner" && <BannerPicker name={teamName} xp={readTeamSummary(starters).totalXp} onClose={close} />}
      </section>
      <TeamRecord team={team} />
    </>
  );
}

const Icon = ({ label, d, onClick }: { label: string; d: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  </button>
);
