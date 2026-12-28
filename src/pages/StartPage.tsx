/** My Guys: the room your three live in. You pass through it on the way to every game. */
import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BannerPicker } from "../components/TeamBanner";
import { GameButtons } from "../components/GameButtons";
import { MoveTray } from "../components/MoveTray";
import { SignInDialog } from "../components/SignInDialog";
import { TeamRecord } from "../components/TeamRecord";
import type { Flight } from "../components/three/Larder";
import type { View } from "../components/three/TeamRoom3D";
import { energyNow, formatWait, MAX_ENERGY, msToNext, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { GEAR, type GearId } from "../game/gear";
import { roster, type Fini } from "../game/run/roster";
import { useNarrow } from "../hooks/useNarrow";
import { currentPhase } from "../lib/daylight";
import { babble } from "../lib/finiBabble";
import type { Game } from "../lib/games";
import { isGear, isTreat, itemName, known, shelves, stock, type LarderId } from "../lib/larder";
import { isSulking } from "../lib/sulks";
import { remember } from "../state/diaryStore";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useDojoCareer } from "../state/dojoStore";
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

/** How long the three of them take to walk out of the door. */
const WALK_OUT = 2900;
/** The favourite who was last offered a place in the three and told "not now". */
const ASKED = "fini.start.asked";
const TAUGHT = "fini.larder.used";
function useWide() {
  const [wide, setWide] = useState(innerWidth);
  useEffect(() => { const on = () => setWide(innerWidth); addEventListener("resize", on); return () => removeEventListener("resize", on); }, []);
  return wide;
}

/** Who hasn't got over the last battle yet. When they were cheered up stays on this device. */
function useSulks(accountId: string | null) {
  const key = `fini.account.${accountId ?? "guest"}.cheered`, history = useDojoCareer((s) => s.history);
  const [cheered, setCheered] = useState<Record<number, number>>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? {}; } catch { return {}; } });
  const cheer = (ids: number[]) => setCheered((was) => {
    const next = { ...was, ...Object.fromEntries(ids.map((id) => [id, Date.now()])) };
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* full */ }
    return next;
  });
  return { sulking: (id: number) => isSulking(id, history, cheered[id]), cheer };
}

function Room({ starters }: { starters: number[] }) {
  useFiniNames((s) => s); // re-render on rename
  const navigate = useNavigate(), narrow = useNarrow(), phase = useMemo(currentPhase, []);
  const teamName = useTeamStore((s) => s.teamName), accountId = useAccount((s) => s.id);
  const { unread, linked } = useTradeMat(), { bestBud, load, choose } = useBestBud(), energy = useEnergy();
  useEffect(() => load(accountId), [accountId, load]);

  const [picked, setPicked] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"move" | "join" | "name" | "banner" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [woken, setWoken] = useState<number[]>([]);
  const [doing, setDoing] = useState<Record<number, string>>({});
  const [held, setHeld] = useState<LarderId | null>(null);
  const [flying, setFlying] = useState<Flight | null>(null);
  const [taught, setTaught] = useState(() => localStorage.getItem(TAUGHT) === "1");
  const [note, setNote] = useState<string | null>(null);

  // The favourite stands in the middle. The order they fight in stays as it was.
  const order = bestBud && starters[1] !== bestBud && starters.includes(bestBud) ? starters.map((id, i) => (i === 1 ? bestBud : id === bestBud ? starters[1] : id)) : starters;
  // A favourite can rest in the binder. Then the room offers them a place, once.
  const resting = useAccount((s) => s.bench).includes(bestBud ?? 0) ? byId.get(bestBud!) : undefined;
  const [asked, setAsked] = useState(() => localStorage.getItem(ASKED));
  const team = order.map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const who = team.find((f) => f.tokenId === picked);
  const left = (id: number) => energyNow(energy.energy[id], Date.now());
  // Worn out: asleep until they have some energy. At night the outer two sleep as well, until you go to them.
  const asleep = (id: number) => !left(id) || (phase === "night" && id !== team[1]?.tokenId && !woken.includes(id));

  // Sorry for themselves after a lost battle, until a treat or a cuddle.
  const { sulking, cheer } = useSulks(accountId);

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

  const things = stock(energy.pantry, energy.gear), treats = things.filter((t) => isTreat(t.id)), layout = shelves(things.length, useWide());
  // `/start?wear=starboots`: straight from the Pantry, with what you bought already in your hand.
  const [params, setParams] = useSearchParams();
  // `/start?feed=1145`: from a game somebody was too tired for, with a treat for them already in your hand.
  useEffect(() => {
    const bought = known(params.get("wear")), hungry = Number(params.get("feed"));
    if (starters.includes(hungry)) {
      if (!treats.length) return void navigate("/pantry", { replace: true });
      offer(hungry);
    }
    if (!params.has("wear") && !params.has("feed")) return;
    if (bought && things.some((t) => t.id === bought)) setHeld(bought);
    setParams((p) => { p.delete("wear"); p.delete("feed"); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // `/start?move=1024`: from their card in Collection, to choose who gets their place.
  useEffect(() => {
    if (!params.has("move")) return;
    const id = Number(params.get("move"));
    if (starters.includes(id)) move(id);
    setParams((p) => { p.delete("move"); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // `/start?join=1024`: from picking a favourite who isn't one of the three.
  useEffect(() => {
    if (!params.has("join")) return;
    if (Number(params.get("join")) === resting?.tokenId) join();
    setParams((p) => { p.delete("join"); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function join() { setHeld(null); setNote(null); setPicked(null); setSheet("join"); look3d(); }
  function notNow() { const id = String(bestBud); try { localStorage.setItem(ASKED, id); } catch { /* blocked */ } setAsked(id); }
  function moved(id: number) { setPicked(id); setWoken((w) => [...w, id]); act([id], "fin_happy_jumpwave"); later(2600, () => act([id], null)); }
  function press(id: number) {
    if (leaving || flying || sheet === "join") return;
    if (held) return give(id, held);
    setNote(null);
    if (!woken.includes(id)) setWoken([...woken, id]);
    if (id !== picked) return setPicked(id);
    if (sheet || doing[id] || !left(id)) return;
    act([id], pickOne(CUDDLES));
    babble(pickOne(CUDDLE_WORDS), id);
    useFriendship.getState().cuddle(id);
    cheer([id]);
    later(2600, () => act([id], null));
  }
  function look3d() { window.scrollTo({ top: 0, behavior: "smooth" }); }
  /** Take something off the shelf, or put it back. */
  function take(id: LarderId | null) {
    if (leaving || flying) return;
    setNote(null); setPicked(null);
    setHeld(id === held ? null : id);
  }
  function grab(id: LarderId) { setNote(null); setHeld(id); }
  function drop(id: LarderId, to: number | null) {
    if (to && !leaving && !flying) return give(to, id, true);
    setHeld(null);
  }
  function give(id: number, item: LarderId, quick = false) {
    localStorage.setItem(TAUGHT, "1"); setTaught(true);
    return isGear(item) ? wear(id, item, quick) : feed(id, item, quick);
  }
  function wear(id: number, gear: GearId, quick: boolean) {
    const name = nameOf(id), old = energy.equipped[id];
    setHeld(null);
    if (old === gear) return setNote(`${name} already has one.`);
    setNote(null); setFlying({ item: gear, to: id, n: Date.now(), quick });
    later(quick ? 380 : 1150, () => {
      energy.equip(id, gear); setFlying(null);
      setNote(old ? `${name} has the ${GEAR[gear].name}. The ${GEAR[old].name} is back on the shelf.` : `${name} has the ${GEAR[gear].name} now.`);
      act([id], "fin_superhappy_jumpwave");
      later(2600, () => act([id], null));
    });
  }
  function takeOff(id: number) {
    const on = energy.equipped[id];
    if (!on || leaving || flying || sheet) return;
    energy.equip(id, null);
    setNote(`The ${GEAR[on].name} is back on the shelf.`);
  }
  /** The best treat you have for them, ready to hand over. With none, the Pantry is where they are. */
  function offer(id: number) {
    const kinds = treats.map((t) => t.id);
    if (!kinds.length) return navigate("/pantry");
    setPicked(null); setNote(null); look3d();
    setHeld(kinds.find((k) => k === favouriteFood(id)) ?? kinds[0]);
  }
  function move(id: number) {
    if (leaving) return;
    setHeld(null); setNote(null); setPicked(id); setSheet("move"); look3d();
  }
  function close() { setSheet(null); setPicked(null); setNote(null); setHeld(null); }

  function feed(id: number, kind: SnackKind, quick: boolean) {
    const all = PANTRY_SNACKS[kind].team, ids = all ? team.map((f) => f.tokenId) : [id], name = nameOf(id);
    const hungry = (f: number) => left(f) < MAX_ENERGY || feedsLeft(useHome.getState().home, f) > 0;
    if (!ids.some(hungry)) { setHeld(null); setNote(all ? "They're all full. Keep it for later." : `${name} is full. Keep it for later.`); act([id], "fin_neutral_wave"); return later(2600, () => act([id], null)); }
    setNote(null); setHeld(null);
    setFlying({ item: kind, to: id, n: Date.now(), quick });
    later(quick ? 380 : 1150, () => {
      const got = all ? energy.feedTeam(ids) : energy.feed(id, kind);
      setFlying(null);
      if (!got) return;
      cheer(ids);
      const snack = PANTRY_SNACKS[kind].name.toLowerCase();
      remember("fed", "🍓", `You gave me ${kind === "honey" || kind === "chamomile" ? "" : kind === "acorn" ? "an " : "a "}${snack} on the mat. I bowed. Then I ate it.`, ids);
      setWoken((w) => [...new Set([...w, ...ids])]);
      setNote(all ? "They shared it. Mostly fairly." : kind === favouriteFood(id) ? `${name}'s favourite. You remembered.` : `${name} ate it in three bites.`);
      act(ids, "fin_custom_eat");
      later(2700, () => act(ids, "fin_superhappy_jumpwave"));
      later(4900, () => { act(ids, null); setNote(null); });
    });
  }

  /** Which game they are walking to. Press the room to be there at once. */
  const going = useRef<string | null>(null);
  function leave(game: Game) {
    if (leaving) return;
    close(); setLeaving(true); look3d();
    going.current = game.to;
    later(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : WALK_OUT, () => navigate(game.to));
  }

  const nameOf = (id: number) => { const f = byId.get(id); return f ? displayFiniName(f) : ""; };
  const about = who && (left(who.tokenId) && sulking(who.tokenId) ? "Still thinking about that last battle. A cuddle or a treat would help." : !left(who.tokenId) ? `Too tired to play. Up in ${formatWait(msToNext(energy.energy[who.tokenId], Date.now()))}, or sooner with a treat.` : left(who.tokenId) === 1 ? "One more game, then a nap. A treat would help." : `Enough energy for ${left(who.tokenId)} games.`);
  const swapNews = unread ? "A swap went through. See who joined" : linked && linked.status !== "gone" ? "A friend sent you a swap" : null;

  const view: View = leaving ? "leaving" : sheet === "move" || sheet === "join" ? "over-tray" : who ? "close" : "all";
  const words = held && isGear(held) ? <><b>{GEAR[held].name}</b>. Who gets it?<small>Race: {GEAR[held].race.words}<br />Battle: {GEAR[held].battle.words}</small></>
    : held ? <><b>{itemName(held)}</b>, +{PANTRY_SNACKS[held as SnackKind].energy} energy{PANTRY_SNACKS[held as SnackKind].team ? " each. Give it to anyone to share it." : ". Who's hungry?"}</>
    : note ?? (!treats.length ? "Nothing left to eat. The Pantry has more." : taught ? null : "Tap a treat, then tap who it's for. Or drag it up.");

  return (
    <>
      <h1 className="sr-only">{teamName}</h1>
      <section className={`guys-room is-${view}`} style={{ "--larder": `${layout.high}px` } as CSSProperties} aria-label={teamName} onClick={leaving ? () => going.current && navigate(going.current) : undefined}>
        <Suspense fallback={null}>
          <TeamRoom3D team={team} picked={picked} asleep={asleep} energyOf={left} sulking={sulking} doing={doing} view={view} phase={phase} narrow={narrow} name={teamName}
            things={things} layout={layout} held={held} flying={flying} onPick={press} naming={sheet === "name"} onName={() => !leaving && setSheet("name")} onNamed={(n) => { if (n !== null) useTeamStore.getState().setTeamName(n); setSheet(null); }}
            onBanner={() => !leaving && setSheet("banner")} onThing={take} onGrab={grab} onDrop={drop} onPantry={() => !leaving && navigate("/pantry")} onNothing={() => { if (!sheet && !leaving) { setHeld(null); setPicked(null); } }} />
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
                  {energy.equipped[who.tokenId] && <p className="guys-on">Carrying the {GEAR[energy.equipped[who.tokenId]!].name}. <button type="button" onClick={() => takeOff(who.tokenId)}>Take it back</button></p>}
                </div>
                <div className="guys-go"><Link className="fb-button fb-button--light" to={`/fini/${who.tokenId}`}>Go to {displayFiniName(who)}</Link><button type="button" className="fb-button is-over" onClick={() => offer(who.tokenId)}>Feed</button><button type="button" className="fb-button is-over" onClick={() => setPicked(null)}>Back</button></div>
              </div>
            )}
            <button type="button" className="guys-swap" aria-label={who ? `Let someone else have ${displayFiniName(who)}'s place` : "Change who lives here"} title="Change who lives here" onClick={() => move(who?.tokenId ?? team[team.length - 1].tokenId)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8.500h14M14.500 5 18 8.500 14.500 12M20 15.500H6M9.500 12 6 15.500 9.500 19" /></svg>
            </button>
          </>
        )}
        {!leaving && !sheet && !who && (resting && !held && !note && asked !== String(bestBud)
          ? <div className="guys-note guys-ask" role="status">{displayFiniName(resting)} isn't on the team.<span><button type="button" onClick={join}>Make room</button><button type="button" onClick={notNow}>Not now</button></span></div>
          : <p className="guys-note" role="status">{words}</p>)}
        {/* The room itself can only be pressed with a finger or a mouse. */}
        {!leaving && (
          <div className="guys-keys">
            {!sheet && !who && things.map((t) => <button key={t.id} type="button" aria-pressed={held === t.id} onClick={() => take(t.id)}>{`${itemName(t.id)}, you have ${t.n}`}</button>)}
            {team.map((f) => <button key={f.tokenId} type="button" onClick={() => press(f.tokenId)}>{held ? `Give it to ${displayFiniName(f)}` : f.tokenId === picked ? `Cuddle ${displayFiniName(f)}` : `Be with ${displayFiniName(f)}, energy ${left(f.tokenId)} of ${MAX_ENERGY}`}</button>)}
            {!sheet && !who && team.map((f) => energy.equipped[f.tokenId] && <button key={f.tokenId} type="button" onClick={() => takeOff(f.tokenId)}>{`Take the ${GEAR[energy.equipped[f.tokenId]!].name} back from ${displayFiniName(f)}`}</button>)}
            {!sheet && <Link to="/pantry">Pantry</Link>}
          </div>
        )}
        {sheet === "move" && who && <MoveTray who={who} team={team} onMoved={moved} onClose={close} />}
        {sheet === "join" && resting && <MoveTray who={resting} coming={resting} team={team} onMoved={(id) => { setSheet(null); moved(id); }} onClose={close} />}
        {sheet === "banner" && <BannerPicker name={teamName} xp={readTeamSummary(starters).totalXp} onClose={close} />}
      </section>
      {swapNews && <Link className="guys-link guys-news" to="/trade">{swapNews}</Link>}
      <TeamRecord team={team} games={<GameButtons team={team} onGo={leave} onFeed={offer} onMove={move} />} />
    </>
  );
}
