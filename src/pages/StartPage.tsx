/** My Guys: the room your three live in. You pass through it on the way to every game. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BannerPicker } from "../components/TeamBanner";
import { GameButtons } from "../components/GameButtons";
import { MoveTray } from "../components/MoveTray";
import { SignInDialog } from "../components/SignInDialog";
import { TeamRecord } from "../components/TeamRecord";
import type { Treat, View } from "../components/three/TeamRoom3D";
import { energyNow, formatWait, MAX_ENERGY, msToNext, PANTRY_SNACKS, type SnackKind } from "../game/energy";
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
import { useHome } from "../state/homeStore";
import { useFriendship } from "../state/friendshipStore";
import { readTeamSummary, useTeamStore } from "../state/teamStore";
import { useTradeMat } from "../state/tradeMat";
import { favouriteFood, feedsLeft } from "../world/home";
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

function Room({ starters }: { starters: number[] }) {
  useFiniNames((s) => s); // re-render on rename
  const navigate = useNavigate(), narrow = useNarrow(), phase = useMemo(currentPhase, []);
  const teamName = useTeamStore((s) => s.teamName), accountId = useAccount((s) => s.id);
  const { unread, linked } = useTradeMat(), { bestBud, load, choose } = useBestBud(), energy = useEnergy();
  useEffect(() => load(accountId), [accountId, load]);

  const [picked, setPicked] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"move" | "name" | "banner" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [woken, setWoken] = useState<number[]>([]);
  const [doing, setDoing] = useState<Record<number, string>>({});
  const [held, setHeld] = useState<SnackKind | null>(null);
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

  const treats = (Object.keys(PANTRY_SNACKS) as SnackKind[]).flatMap((kind) => { const n = energy.pantry[kind] ?? 0; return n > 0 ? [{ kind, n: flying?.kind === kind ? n - 1 : n }] : []; });
  function press(id: number) {
    if (leaving || flying) return;
    if (held) return feed(id, held);
    setNote(null);
    if (!woken.includes(id)) setWoken([...woken, id]);
    if (id !== picked) return setPicked(id);
    if (sheet || doing[id] || !left(id)) return;
    act([id], pickOne(CUDDLES));
    babble(pickOne(CUDDLE_WORDS), id);
    useFriendship.getState().cuddle(id);
    later(2600, () => act([id], null));
  }
  function look3d() { window.scrollTo({ top: 0, behavior: "smooth" }); }
  /** Take a treat off the table, or put it back. */
  function take(kind: SnackKind | null) {
    if (leaving || flying) return;
    setNote(null); setPicked(null);
    setHeld(kind === held ? null : kind);
  }
  /** The best treat you have for them, ready to hand over. With none, the Pantry is where they are. */
  function offer(id: number) {
    const kinds = treats.map((t) => t.kind);
    if (!kinds.length) return navigate("/pantry");
    setPicked(null); setNote(null); look3d();
    setHeld(kinds.find((k) => k === favouriteFood(id)) ?? kinds[0]);
  }
  function move(id: number) {
    if (leaving) return;
    setHeld(null); setNote(null); setPicked(id); setSheet("move"); look3d();
  }
  function close() { setSheet(null); setPicked(null); setNote(null); setHeld(null); }

  function feed(id: number, kind: SnackKind) {
    const all = PANTRY_SNACKS[kind].team, ids = all ? team.map((f) => f.tokenId) : [id], name = nameOf(id);
    const hungry = (f: number) => left(f) < MAX_ENERGY || feedsLeft(useHome.getState().home, f) > 0;
    if (!ids.some(hungry)) { setHeld(null); setNote(all ? "They're all full. Keep it for later." : `${name} is full. Keep it for later.`); act([id], "fin_neutral_wave"); return later(2600, () => act([id], null)); }
    setNote(null); setHeld(null);
    setFlying({ kind, to: id, n: Date.now() });
    later(1150, () => {
      const got = all ? energy.feedTeam(ids) : energy.feed(id, kind);
      setFlying(null);
      if (!got) return;
      const snack = PANTRY_SNACKS[kind].name.toLowerCase();
      remember("fed", "🍓", `You gave me ${kind === "honey" || kind === "chamomile" ? "" : kind === "acorn" ? "an " : "a "}${snack} on the mat. I bowed. Then I ate it.`, ids);
      setWoken((w) => [...new Set([...w, ...ids])]);
      setNote(all ? "They shared it. Mostly fairly." : kind === favouriteFood(id) ? `${name}'s favourite. You remembered.` : `${name} ate it in three bites.`);
      act(ids, "fin_custom_eat");
      later(2700, () => act(ids, "fin_superhappy_jumpwave"));
      later(4900, () => { act(ids, null); setNote(null); });
    });
  }

  function leave(game: Game) {
    if (leaving) return;
    close(); setLeaving(true); look3d();
    later(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1900, () => navigate(game.to));
  }

  const nameOf = (id: number) => { const f = byId.get(id); return f ? displayFiniName(f) : ""; };
  const about = who && (!left(who.tokenId) ? `Too tired to play. Up in ${formatWait(msToNext(energy.energy[who.tokenId], Date.now()))}, or sooner with a treat.` : left(who.tokenId) === 1 ? "One more game, then a nap. A treat would help." : `Enough energy for ${left(who.tokenId)} games.`);
  const swapNews = unread ? "A swap went through. See who joined" : linked && linked.status !== "gone" ? "A friend sent you a swap" : null;

  const view: View = leaving ? "leaving" : sheet === "move" ? "over-tray" : who ? "close" : "all";
  const words = held ? <><b>{PANTRY_SNACKS[held].name}</b>, +{PANTRY_SNACKS[held].energy} energy{PANTRY_SNACKS[held].team ? " each. Press anyone to share it." : ". Who's hungry?"}</>
    : note ?? (treats.length ? null : "Nothing left to eat. The Pantry has more.");

  return (
    <>
      <h1 className="sr-only">{teamName}</h1>
      <section className={`guys-room is-${view}`} aria-label={teamName}>
        <Suspense fallback={null}>
          <TeamRoom3D team={team} picked={picked} asleep={asleep} energyOf={left} doing={doing} view={view} phase={phase} narrow={narrow} name={teamName}
            treats={treats} held={held} flying={flying} onPick={press} naming={sheet === "name"} onName={() => !leaving && setSheet("name")} onNamed={(n) => { if (n !== null) useTeamStore.getState().setTeamName(n); setSheet(null); }}
            onBanner={() => !leaving && setSheet("banner")} onTreat={take} onPantry={() => !leaving && navigate("/pantry")} onNothing={() => { if (!sheet && !leaving) { setHeld(null); setPicked(null); } }} />
        </Suspense>
        {!leaving && !sheet && (
          <>
            {who && accountId && (
            <button type="button" className="guys-star" aria-pressed={who.tokenId === bestBud} aria-label={who.tokenId === bestBud ? `${displayFiniName(who)} is your favourite` : `Make ${displayFiniName(who)} my favourite`} onClick={() => choose(accountId, who.tokenId)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.800 2.700 5.900 6.400.700-4.800 4.300 1.400 6.300L12 16.800 6.300 20l1.400-6.300L2.900 9.400l6.400-.700Z" /></svg>
            </button>
            )}
            {who && (
              <div className="guys-foot">
                <div>
                  <h2>{displayFiniName(who)}</h2>
                  <p>{about}</p>
                </div>
                <div className="guys-go"><Link className="fb-button fb-button--light" to={`/fini/${who.tokenId}`}>Go to {displayFiniName(who)}</Link><button type="button" className="fb-button is-over" onClick={() => offer(who.tokenId)}>Feed</button><button type="button" className="fb-button is-over" onClick={() => setPicked(null)}>Back</button></div>
              </div>
            )}
            <button type="button" className="guys-swap" aria-label={who ? `Let someone else have ${displayFiniName(who)}'s place` : "Change who lives here"} title="Change who lives here" onClick={() => move(who?.tokenId ?? team[team.length - 1].tokenId)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8.500h14M14.500 5 18 8.500 14.500 12M20 15.500H6M9.500 12 6 15.500 9.500 19" /></svg>
            </button>
          </>
        )}
        {!leaving && !sheet && !who && <p className="guys-note" role="status">{words}</p>}
        {/* The room itself can only be pressed with a finger or a mouse. */}
        {!leaving && (
          <div className="guys-keys">
            {team.map((f) => <button key={f.tokenId} type="button" onClick={() => press(f.tokenId)}>{held ? `Give it to ${displayFiniName(f)}` : f.tokenId === picked ? `Cuddle ${displayFiniName(f)}` : `Be with ${displayFiniName(f)}`}</button>)}
            {!sheet && !who && treats.map((t) => <button key={t.kind} type="button" aria-pressed={held === t.kind} onClick={() => take(t.kind)}>{`${PANTRY_SNACKS[t.kind].name}, you have ${t.n}`}</button>)}
            {!sheet && <Link to="/pantry">Pantry</Link>}
          </div>
        )}
        {sheet === "move" && who && <MoveTray who={who} onMoved={(id) => { setPicked(id); setWoken((w) => [...w, id]); act([id], "fin_happy_jumpwave"); later(2600, () => act([id], null)); }} onClose={close} />}
        {sheet === "banner" && <BannerPicker name={teamName} xp={readTeamSummary(starters).totalXp} onClose={close} />}
      </section>
      {swapNews && <Link className="guys-link guys-news" to="/trade">{swapNews}</Link>}
      <TeamRecord team={team} games={<GameButtons team={team} onGo={leave} onFeed={offer} onMove={move} />} />
    </>
  );
}
