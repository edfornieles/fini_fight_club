/** Living with your Fini: stroke it, feed it by hand, or keep the ball up together. */
import { useEffect, useMemo, useRef, useState } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type Group, Plane, Raycaster, Vector2, Vector3 } from "three";
import { type DayPart, isDark } from "../../../src/lib/dayparts";
import { type Colours, dressed, type Game, isFootball, NO_GAME } from "../../../src/components/three/football/days";
import { isMoney, type Money, moneyOf } from "../../../src/components/three/money/moods";
import { Skyline } from "../../../src/components/three/weather/kit";
import { isCity } from "../../../src/components/three/landscapes/named";
import type { LandName } from "../../../src/components/three/landscapes/scenes";
import { isSoul, type Soul, soulPhase, STATES } from "../../../src/components/three/soul/states";
import { Actor, type ActorApi, type OnMove } from "./Actor";
import { FogLife } from "./FogLife";
import { FootballLife, livingAs } from "./FootballLife";
import { FrostLife } from "./FrostLife";
import { LIVING, MoneyLife } from "./MoneyLife";
import { HeatLife } from "./HeatLife";
import { RainLife } from "./RainLife";
import { DAYS, isWrapped, SoulLife } from "./SoulLife";
import { SnowLife } from "./SnowLife";
import { StarLife } from "./StarLife";
import { StormLife } from "./StormLife";
import { SunLife } from "./SunLife";
import { TwisterLife } from "./TwisterLife";
import { WindLife } from "./WindLife";
import { Bursts, type BurstApi } from "./Bursts";
import { type Sleep, useBedtime } from "./bedtime";
import { BallGame, type BallNews } from "./BallGame";
import type { BallId } from "./balls";
import { Camera } from "./camera";
import { BASK, EAT, FEDUP, FLAKE, GALE, GAZE, HUDDLE, HUM, LEAF, PAPER, PEER, PLOP, SNEEZE, STAMP, SWELTER, TILTS, WILT } from "./clips";
import type { Sees, Spell } from "./life";
import { haptic, type Mood } from "./native";
import { Place, placeFor } from "./Place";
import type { Treat } from "./care";
import { SnackModel } from "./Snacks";
import { Finds, Unwrapped } from "./Found";
import type { Pose } from "./props";
import { useSenses } from "./senses";
import { useSlowly } from "./slowly";
import { sound, type Weather } from "./sound";
import { fondOf } from "./taste";
import { useTouch, Warmth } from "./touch";
import type { FindId } from "./trips";
import type { Year } from "./seasons";
import { Visitor } from "./Visitor";
import { YearLife } from "./YearLife";

export type Panel = "" | "feed" | "play" | "chat";
type Props = {
  fini: number; mood: Mood; source: string; /** The painted place its town looks like, if it watches a town. */ land?: LandName | null; sky: string; series: number[]; game?: Game; panel: Panel; lift: number; /** The camera never goes lower than this. The website's wide screens show the ground, where a low one looks up at them. */ eye?: number;
  phase: DayPart; year: Year;
  /** How long the weather has lasted. */
  spell: Spell;
  actor: React.MutableRefObject<ActorApi | null>;
  onStroke: () => void;
  /** The treats in the cupboard, best first. */
  treats: Treat[];
  /** Returns false when it's too full. */
  onFeed: (what: Treat, visitor: boolean) => boolean;
  /** What it is doing about its news. Put down while you feed it or play. */
  pose?: Pose | Soul;
  /** Who has dropped in, if anyone. */
  guest: number; guestMood: Mood; guestActor: React.MutableRefObject<ActorApi | null>; onPoke: () => void;
  ball: BallId; onBall: (n: BallNews) => void;
  /** What stands about the place, and the thing being unwrapped. */
  out: FindId[]; gift: FindId | null;
  /** Asleep, and which kind of waking up it will be. `visit` changes each time you come to look. */
  sleep: Sleep; visit: string; onSees: () => void; onUp: () => void;
};
/** The weathers a Fini lives in, rather than only stands in front of. Clear nights are for stars. */
export const lifeFor = (source: string, sky: string, phase: DayPart): Weather | null =>
  sky === "rain" ? "rain" : source !== "weather" ? null : sky === "storm" || sky === "tornado" || sky === "snow" || sky === "wind" || sky === "fog" || sky === "frost" || (sky === "hot" && !isDark(phase)) ? sky : sky !== "clear" && sky !== "hot" ? null : isDark(phase) ? "stars" : "sun";
/** How it stands there, when its paws are free, and the news that has it standing so. */
const LIVES: Record<Weather, { clip: string; news: (Pose | undefined)[]; at: [number, number, number]; look: [number, number, number]; across: number }> = {
  rain: { clip: LEAF.clip, news: [undefined, "rain"], at: [0, 2.25, 6.6], look: [0, 1.05, 0], across: 2.7 },
  sun: { clip: BASK.clip, news: [undefined, "sun", "evening"], at: [0, 1.25, 6.6], look: [0, 1.12, 0], across: 2.7 },
  stars: { clip: GAZE.clip, news: [undefined, "sun", "evening", "hot"], at: [0, 0.82, 6.6], look: [0, 1.22, 0], across: 2.8 },
  wind: { clip: GALE.clip, news: [undefined, "wind"], at: [0.3, 1.1, 6.6], look: [0.3, 1.25, 0], across: 3.1 },
  fog: { clip: PEER.clip, news: [undefined, "fog"], at: [0.22, 1.35, 6.6], look: [0.22, 1.05, 0], across: 2.9 },
  storm: { clip: HUDDLE.clip, news: [undefined, "storm"], at: [0, 1.3, 6.6], look: [0, 1.16, 0], across: 3.4 },
  tornado: { clip: HUDDLE.clip, news: [undefined, "storm"], at: [-0.95, 1.5, 7], look: [-0.95, 1.5, 0], across: 4.8 },
  hot: { clip: SWELTER.clip, news: [undefined, "hot"], at: [0.1, 1.2, 6.6], look: [0.1, 1.22, 0], across: 3.1 },
  frost: { clip: STAMP.clip, news: [undefined, "cold"], at: [0, 2.3, 6.6], look: [0, 1, 0], across: 3 },
  snow: { clip: FLAKE.clip, news: [undefined, "snow"], at: [0.12, 1.75, 6.6], look: [0.12, 1.02, 0], across: 2.8 },
};
/** Money is a garden to live in too, when nothing is falling on it. */
export const moneyFor = (source: string, sky: string, pose: string | undefined, series: number[]): Money | null =>
  (source === "company" || source === "investments") && sky !== "rain" && series.length > 1 ? moneyOf(pose, series) : null;
/** Room for today's plant beside it, and for a very tall one. */
const GARDEN = { at: [0.34, 1.35, 6.8] as [number, number, number], look: [0.34, 1.22, 0] as [number, number, number], across: 3.05 }, TALL = { ...GARDEN, look: [0.34, 1.32, 0] as [number, number, number], across: 3.3 };
/** So is football: a small ground at the edge of the meadow. */
export const gameFor = (source: string, sky: string, game?: Game): Game | null => (source === "football" && sky !== "rain" ? dressed(game ?? NO_GAME) : null);
/** A day its link has given it, when nothing is falling on it. Lower down for the moon and the lights, so there is more sky; room at the side for whatever it needs. */
const soulView = (s: Soul): { at: [number, number, number]; look: [number, number, number]; across: number } => {
  const { setting } = STATES[s];
  return setting === "moon" || setting === "lights" || setting === "station" ? { at: [0.1, 0.85, 6.8], look: [0.1, 1.3, 0], across: 3 } : setting === "trail" ? { at: [0.2, 2, 6.8], look: [0.2, 1.06, 0], across: 3 }
    : setting === "nook" || s === "grave" ? { at: [0.16, 1.5, 6.6], look: [0.16, 0.92, 0], across: 2.9 } : setting === "glass" ? { at: [0.1, 1.45, 6.6], look: [0.1, 1.05, 0], across: 2.75 } : { at: [0.16, 1.4, 6.7], look: [0.16, 1.1, 0], across: 2.95 };
};
/** The logo's yellow, for the widget's backgrounds: they are for any team. */
const PLAIN: Colours = ["#ffd95f", "#fffaf0", "#fffaf0"];
/** Room for the steps behind it, and the scoreboard over its shoulder. */
const GROUND = { at: [0.12, 1.5, 6.9] as [number, number, number], look: [0.12, 1.36, 0] as [number, number, number], across: 3.15 };
/** Nobody home, for the widget's backgrounds (scripts/worlds.mjs). It stands a third of the way across: World.java knows where. Between the trees, unless something in the scene is there for it. */
const EMPTY: Partial<Record<Weather, number>> = { storm: 5.3, tornado: 6.3, hot: 5.2 };
/** What it does between one thing and the next, where its paws are free. */
const ANYTIME = [HUM.clip, PLOP.clip], NONE: string[] = [];
const PASTIMES: Partial<Record<Weather, string[]>> = { sun: [SNEEZE.clip, HUM.clip, PLOP.clip], stars: [PLOP.clip, HUM.clip], snow: [SNEEZE.clip, HUM.clip], frost: [SNEEZE.clip] };
/** The garden has its lanterns, and the ground its floodlights: more would hang across the scoreboard. */
const gardenYear = (y: Year): Year => (y.special === "lights" ? { ...y, special: "" } : y);
/** When it has gone on longer than it usually does there. */
const WORN: Partial<Record<Weather, string>> = { rain: FEDUP.clip, sun: WILT.clip };
/** Everything is brought in before a storm. */
const INDOORS: FindId[] = [];
/** Side by side in front of it, up to five kinds. */
const homeOf = (i: number, of: number): [number, number, number] => { const x = i - (of - 1) / 2; return [x * (of > 3 ? 0.42 : 0.55), 0.26, 1.95 - x * x * 0.1]; };
const ray = new Raycaster(), ndc = new Vector2(), hit = new Vector3(), mouth = new Vector3(), v = new Vector3();

export function HomeScene({ fini, mood, source, land = null, sky: above, series: told, game: match, panel, lift, eye, phase: hour, year, spell: lasted, actor, onStroke, treats, onFeed, pose: news, guest, guestMood, guestActor, onPoke, ball, onBall, out, gift, sleep, visit, onSees, onUp }: Props) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prices = useMemo(() => told, [told.join()]); // looked up again and the same is not news
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const played = useMemo(() => { const m = gameFor(source, above, match); return m && !fini ? { ...m, colours: PLAIN, look: "plain" as const } : m; }, [source, above, JSON.stringify(match), !fini]);
  // While a game is on only the score and the clock move, and the place stays as it is: no melting every minute.
  const ground = useRef(played);
  if (!(ground.current?.kind === "playing" && played?.kind === "playing" && ground.current.us === played.us && ground.current.foe === played.foe)) ground.current = played;
  const pitch = ground.current;
  const given = above !== "rain" && isSoul(news) ? news : null, light = given ? soulPhase(given, hour) : hour;
  const { camera, gl } = useThree(), cash = moneyFor(source, above, news, prices), seen = useMemo(() => ({ phase: light, sky: above, spell: lasted, money: cash, series: prices, game: pitch, soul: given }), [light, above, lasted, cash, prices, pitch, given]);
  // The evening comes on slowly. Weather turns while you watch.
  const { phase, sky, spell, money, series, game, soul } = useSlowly(seen, `${fini} ${source}`, (a, b) => (a.game !== b.game || a.soul !== b.soul || a.money !== b.money || a.series !== b.series ? 1.2 : a.sky === b.sky && a.spell === b.spell ? 5 : 1.8));
  const now = useMemo(() => (game && game === pitch && played ? { ...game, score: played.score, minute: played.minute } : game), [game, pitch, played]);
  const burst = useRef<BurstApi>(null), finger = useRef(new Plane(new Vector3(0, 0, 1), -1.5)).current;
  const at = (x: number, y: number) => {
    const r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
    return ray.ray.intersectPlane(finger, hit);
  };
  const bed = useBedtime({ actor, burst, sleep, visit, busy: !!panel || !!gift, company: !!guest, onSees, onUp }), pose = bed.up ? (news === "asleep" || isSoul(news) ? undefined : news) : bed.pose;
  const kindNow = soul ? null : lifeFor(source, sky, phase), fond = fondOf(fini, kindNow);
  const handHeld = useRef(false), sees = useRef<Sees>(null), senses = useSenses({ actor, guestActor, burst, weather: sky, fond, who: `${fini} ${source} ${visit}`, guest, free: bed.up && !panel && !gift, idle: !guest && !handHeld.current, sees, at, pastimes: panel || gift || !bed.up ? NONE : kindNow ? (LIVES[kindNow].news.includes(pose) && PASTIMES[kindNow]) || NONE : pose || soul ? NONE : ANYTIME });
  const touch = useTouch({ actor, burst, asleep: !bed.up, free: bed.up && !panel && !gift, at, onCuddle: onStroke, onHush: bed.hush, onTap: () => { actor.current?.boing(0.35); bed.nudge(); senses.tapped(); } });
  handHeld.current = touch.held;

  // ---- feeding
  const offer = treats.slice(0, 5), had = useRef(new Set<Treat>()).current;
  for (const k of offer) had.add(k); // the last one is still being eaten after the cupboard is empty
  const foods = useRef<Partial<Record<Treat, Group | null>>>({});
  const meal = useRef({ held: null as Treat | null, pos: new Vector3(), eating: null as Treat | null, who: null as ActorApi | null, near: null as ActorApi | null, t: 0, bites: 0, from: new Vector3() }).current;
  const pick = (kind: Treat) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (meal.held || meal.eating) return;
    meal.held = kind;
    meal.pos.copy(foods.current[kind]!.position);
    sound.swish();
    haptic("click");
    const x0 = e.nativeEvent.clientX, y0 = e.nativeEvent.clientY;
    let tap = true; // pressed and let go in one place: it goes to the one who lives here
    const move = (ev: PointerEvent) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) tap = false; const p = at(ev.clientX, ev.clientY); if (p) meal.pos.set(p.x, Math.max(0.2, p.y + 0.18), p.z); };
    const up = (ev: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      const a = tap && ev.type === "pointerup" ? actor.current : nearest(meal.pos);
      meal.held = meal.near = null;
      for (const x of [actor.current, guestActor.current]) { x?.look(null); x?.face(null); }
      if (!a) return;
      if (!onFeed(kind, a === guestActor.current)) { a.boing(-0.2); a.face("poorly", 1400); return; }
      Object.assign(meal, { eating: kind, who: a, t: 0, bites: 0 });
      meal.from.copy(meal.pos);
      void a.act(EAT);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  /** Near its face as you see it on the screen, whatever the depth. */
  const nearest = (p: Vector3) => [actor.current, guestActor.current].find((a) => a && near(a, p)) ?? null;
  const near = (who: ActorApi, p: Vector3) => {
    const a = who.mouth(mouth).clone().project(camera), b = v.copy(p).project(camera), aspect = gl.domElement.clientWidth / gl.domElement.clientHeight;
    return Math.hypot((a.x - b.x) * aspect, a.y - b.y) < 0.24;
  };

  useEffect(() => { actor.current?.look(null); guestActor.current?.look(null); }, [panel, fini, actor, guestActor]);

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), t = clock.elapsedTime, a = actor.current;
    [...had].forEach((k) => {
      const g = foods.current[k];
      if (!g) return;
      const i = offer.indexOf(k), home = homeOf(Math.max(0, i), offer.length);
      let size = 1;
      if (meal.held === k) {
        g.position.lerp(meal.pos, Math.min(1, d * 20));
        g.rotation.z = Math.sin(t * 9) * 0.1;
        size = 1.2;
        const close = nearest(meal.pos);
        a?.look(meal.pos);
        guestActor.current?.look(meal.pos);
        if (close !== meal.near) { meal.near?.face(null); meal.near = close; close?.face("open"); close?.boing(0.15); if (close) haptic("tick"); }
      } else if (meal.eating === k && meal.who) {
        const a = meal.who;
        meal.t += d;
        a.mouth(mouth);
        mouth.z += 0.24;
        mouth.y -= 0.05;
        const u = Math.min(1, meal.t / 0.4), bites = [22 / 30, 34 / 30, 46 / 30], done = bites.filter((b) => meal.t >= b).length;
        g.position.lerpVectors(meal.from, mouth, u * u * (3 - 2 * u));
        if (done > meal.bites) {
          meal.bites = done;
          sound.munch();
          haptic("tick");
          a.boing(-0.12);
          burst.current?.("crumb", g.position, 8, 0.7);
        }
        const coming = bites[done] !== undefined && meal.t > bites[done] - 0.26;
        a.face(coming ? "open" : "munch");
        size = 1.15 * (1 - done / 3);
        if (meal.t > 2.3) {
          meal.eating = null;
          a.face("love", 1600);
          burst.current?.("heart", a.top(v), 9);
          sound.cheer();
          g.position.set(home[0], -0.6, home[2]);
        }
      } else {
        g.position.lerp(v.set(home[0], home[1] + Math.sin(t * 1.8 + i) * 0.02, home[2]), Math.min(1, d * 7));
        g.rotation.set(0, Math.sin(t * 0.7 + i) * 0.5, 0);
      }
      const want = (panel === "feed" && i >= 0) || meal.eating === k ? size : 0;
      g.scale.setScalar(Math.max(0.0001, g.scale.x + (want - g.scale.x) * Math.min(1, d * 12)));
      g.visible = g.scale.x > 0.01;
    });
  });

  const [seesIt, setSees] = useState(false);
  const chat = panel === "chat", busy = panel === "feed" || panel === "play", kind = kindNow, life = kind ? LIVES[kind] : soul ? soulView(soul) : (money && (money === "bigup" || money === "rebound" ? TALL : GARDEN)) || (game && GROUND), living = !!life && bed.up && !busy && (soul ? true : game ? pose === undefined || isFootball(pose) : money ? pose === undefined || isMoney(pose) : LIVES[kind!].news.includes(pose)), wears: Pose | undefined = busy ? undefined : living ? (soul ? (isWrapped(soul) ? "wrapped" : undefined) : kind === "frost" ? "frosty" : game ? "fan" : undefined) : pose, two = guest > 0 && !chat && !gift, side = two ? 0.42 : 0, city = isCity(land), stands = soul ? DAYS[soul].stance : kind ? (spell === "long" && WORN[kind]) || (kind === "rain" && city ? PAPER.clip : LIVES[kind].clip) : game ? (seesIt ? livingAs(now ?? game).stance : TILTS) : money ? (seesIt ? LIVING[money].stance : TILTS) : undefined, beats = useRef<OnMove>(() => {});
  const feels: Mood = soul ? DAYS[soul].mood : sleep && bed.up && mood === "sleepy" ? "calm" : mood; // woken, and glad it's you
  const yearly = useRef<OnMove>(() => {}), bedside = useRef<OnMove>(bed.beats);
  bedside.current = (...m) => { bed.beats(...m); senses.beats(...m); yearly.current(...m); };
  const body = useMemo(() => <Actor key={fini} ref={actor} fini={fini} mood={feels} pose={wears} team={game?.colours} stance={living ? stands : undefined} onMove={(...m) => { bedside.current(...m); beats.current(...m); }} />, [fini, feels, actor, living, stands, wears, game]);
  if ((!kind && !money && !game && !soul) || kind === "rain" || kind === "snow" || kind === "stars") sees.current = null;
  const gust = useRef({ value: 0 }).current;
  if (kind !== "wind" && kind !== "storm" && kind !== "tornado" && !money && !game && !soul) gust.value = 0;
  const empty = !fini, wide = (kind && EMPTY[kind]) || 4.65, from = wide / 6 + (kind === "fog" || (kind && EMPTY[kind]) || !/meadow|garden/.test(placeFor(source)) ? 0 : 0.7), its = { actor, phase, spell, holding: living, city, tucked: bed.low, still: chat || touch.held, living: beats, burst, sees, fond };
  return (
    <Skyline.Provider value={!!land && !money && !game && !soul}>
      {empty ? <Camera at={[from, 1.6, 6.6]} look={[from, wide * 0.247, 0]} across={wide} sway={0} snap /> : <Camera at={chat ? [0, 1.15, 5.2] : bed.low ? [side, 1.25, 6.6] : living && !panel && !gift ? [life!.at[0] + side, life!.at[1], life!.at[2]] : [side, 1.5, 6.6]} look={chat ? [0, 0.95, 0] : [side, bed.low ? 0.8 : gift ? 0.7 : panel ? 0.8 : living ? life!.look[1] : 0.98, 0]} across={chat ? 2.7 : bed.low && !two ? 2.9 : two ? 3.35 : panel ? 2.7 : living ? life!.across : (out.length && kind !== "storm" && kind !== "tornado") || (wears && wears !== "sun") ? 2.9 : 2.5} lift={lift} eye={eye} />}
      <Place land={money || game || soul ? null : land} name={placeFor(source)} phase={phase} sky={sky} series={series} alive={!!kind} money={soul ? null : money} game={soul ? null : game} soul={soul} gust={gust} season={year.season} />
      {kind === "rain" && <RainLife key={`${visit} ${spell}`} {...its} />}
      {kind === "sun" && <SunLife key={`${visit} ${spell}`} {...its} />}
      {kind === "stars" && <StarLife key={`${visit} ${spell}`} {...its} />}
      {kind === "wind" && <WindLife key={`${visit} ${spell}`} {...its} gust={gust} empty={empty} />}
      {kind === "fog" && <FogLife key={`${visit} ${spell}`} {...its} />}
      {kind === "storm" && <StormLife key={`${visit} ${spell}`} {...its} gust={gust} />}
      {kind === "tornado" && <TwisterLife key={`${visit} ${spell}`} {...its} gust={gust} />}
      {kind === "hot" && <HeatLife key={`${visit} ${spell}`} {...its} />}
      {kind === "frost" && <FrostLife key={`${visit} ${spell}`} {...its} />}
      {kind === "snow" && <SnowLife key={`${visit} ${spell}`} {...its} />}
      {soul && <SoulLife key={`${visit} ${soul}`} {...its} soul={soul} gust={gust} company={two} empty={empty} />}
      {money && !soul && <MoneyLife key={visit} {...its} money={money} series={series} gust={gust} company={two} empty={empty} onSeen={setSees} />}
      <YearLife year={money || game ? gardenYear(year) : year} phase={phase} actor={actor} gust={gust} sees={sees} beats={yearly} clear={soul ? !STATES[soul].hush && STATES[soul].setting !== "nook" : kind ? kind === "sun" || kind === "stars" || kind === "wind" : money ? money === "up" || money === "level" || money === "shut" : game ? game.kind !== "loss" && game.kind !== "bigloss" : source !== "weather"} />
      {game && !soul && <FootballLife key={visit} {...its} game={now ?? game} fini={fini} guest={guest} gust={gust} empty={empty} onSeen={setSees} />}
      <group onPointerDown={touch.down}>
        {body}
        <mesh position={[0, 0.9, 0.3]} visible={false}><boxGeometry args={[1.7, 1.9, 0.8]} /></mesh>
      </group>
      {[...had].map((k) => (
        <group key={k} ref={(g) => void (foods.current[k] = g)} position={[0, -0.6, 1.95]} scale={0.0001} onPointerDown={pick(k)}>
          <SnackModel kind={k} />
          <mesh visible={false}><sphereGeometry args={[0.27, 8, 6]} /></mesh>
        </group>
      ))}
      <BallGame actor={actor} guest={guestActor} burst={burst} on={panel === "play"} ball={ball} onNews={onBall} />
      {guest > 0 && !chat && !gift && <Visitor key={guest} fini={guest} mood={guestMood} actor={guestActor} onPoke={onPoke} />}
      <Finds out={kind === "storm" || kind === "tornado" ? INDOORS : out} />
      {gift && <Unwrapped key={gift} id={gift} burst={burst} />}
      <Warmth of={touch.st} />
      <Bursts ref={burst} />
    </Skyline.Provider>
  );
}
