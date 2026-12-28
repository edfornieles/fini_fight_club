/** Your money, as a garden your Finiboo looks after. Seven plants are the last seven days and a string of lanterns is the last month.
 *  Today's plant stands right beside it, still as it was yesterday; then the price arrives, and it sees what happened.
 *  Tap a plant and it rustles; tap the can and it waters. */
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { type PointLight, Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { Can, type CanPose } from "../../../src/components/three/money/Can";
import { Drift, type Drifting } from "../../../src/components/three/money/Drift";
import { Lanterns } from "../../../src/components/three/money/Lanterns";
import { days, FEELS, litBy, type Money } from "../../../src/components/three/money/moods";
import { Brood, Fireworks } from "../../../src/components/three/money/Sky";
import { Tears } from "../../../src/components/three/money/Tears";
import { Border, Plants, type Today } from "../../../src/components/three/money/Plants";
import { Blooms } from "../../../src/components/three/weather/AtLast";
import { Mist, type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { Starry } from "../../../src/components/three/weather/Starry";
import { Butterfly, type Flight, Sunny } from "../../../src/components/three/weather/Sunny";
import { Windy } from "../../../src/components/three/weather/Windy";
import { blend, isDark } from "../../../src/lib/dayparts";
import type { ActorApi } from "./Actor";
import { ATLAST, BORED, BRACE, CHEER, COUGH, CROSS, DROWSY, FRET, GIGGLE, HELLO, HOPELESS, HUNGRY, INSPECT, MOOD_CLIP, SHIVER, SURPRISE, TEND, TILTS, TWIRL, WATER, WAVE, WEEP, YAWN } from "./clips";
import { calm, type Life, partyBeats, passed } from "./life";
import type { FaceName } from "./models";
import { haptic } from "./native";
import { ambience, sound, type Weather } from "./sound";

type Play = { clip: string; secs?: number };
const WATERS: Play = WATER, LOOKS: Play = INSPECT, HOLDS: Play = TEND, SHIELDS: Play = BRACE, CHEERS: Play = { clip: CHEER }, WAVES: Play = { clip: WAVE }, JUMPS: Play = { clip: GIGGLE, secs: 5.6 };
/** These need today's plant within reach. */
const AT_PLANT = new Set([WATER.clip, INSPECT.clip, TEND.clip, BRACE.clip]);
type Living = {
  /** How it stands. */ stance: string;
  /** What it does the moment it sees, and then every so often. */ first: Play[]; then: Play[];
  /** Its face as the price lands, and the one after. */ sees: [FaceName, FaceName];
  drift?: Drifting; air: [day: Weather, night: Weather];
};
export const LIVING: Record<Money, Living> = {
  bigup: { stance: MOOD_CLIP.thrilled, first: [{ clip: SURPRISE, secs: 2.6 }, CHEERS], then: [TWIRL, WATERS, JUMPS, CHEERS], sees: ["wow", "thrilled"], drift: "gold", air: ["sun", "stars"] },
  up: { stance: MOOD_CLIP.happy, first: [JUMPS], then: [WATERS, LOOKS, WAVES, JUMPS], sees: ["wow", "happy"], air: ["sun", "stars"] },
  level: { stance: TILTS, first: [LOOKS], then: [BORED, WATERS, HUNGRY, LOOKS], sees: ["open", "calm"], drift: "seeds", air: ["sun", "stars"] },
  down: { stance: MOOD_CLIP.sad, first: [HOLDS], then: [WATERS, HOLDS, COUGH, FRET], sees: ["open", "sad"], drift: "petals", air: ["snow", "fog"] },
  bigdown: { stance: HOPELESS, first: [SHIELDS], then: [HOLDS, SHIELDS, SHIVER, CROSS], sees: ["open", "poorly"], drift: "torn", air: ["wind", "wind"] },
  rebound: { stance: MOOD_CLIP.happy, first: [{ clip: ATLAST.clip }], then: [WATERS, JUMPS, LOOKS], sees: ["wow", "love"], air: ["sun", "stars"] },
  swing: { stance: TILTS, first: [FRET], then: [SHIELDS, LOOKS, BORED], sees: ["open", "poorly"], drift: "torn", air: ["wind", "wind"] },
  shut: { stance: DROWSY, first: [YAWN], then: [HELLO, LOOKS, YAWN], sees: ["calm", "sleepy"], drift: "seeds", air: ["sun", "stars"] },
};
/** A really big loss, in the same gale. It cries until somebody holds its paw or strokes its head. */
const WEEPS: Living = { ...LIVING.bigdown, first: [WEEP], then: [HOLDS, SHIVER, WEEP], sees: ["open", "welling"] };
/** Being comforted, in seconds of a paw held. A good stroke counts for one. */
const COMFORT = 2.2;
/** Who has been comforted today: they don't start again each time you look. */
const eased = new Set<string>();
/** The faces an old move wears as it goes along. The new ones have beats of their own, below. */
const FACES: Record<string, [at: number, face: FaceName, ms: number, also?: () => void][]> = {
  [SURPRISE]: [[0.1, "wow", 2400]],
  [CHEER]: [[0.1, "thrilled", 2600, () => sound.cheer()], [2.8, "laugh", 2400, () => sound.giggle()], [5.2, "love", 1800]],
  [GIGGLE]: [[0.2, "laugh", 2500, () => sound.giggle()], [3, "thrilled", 2500], [6, "happy", 3000]],
  [WAVE]: [[0.2, "happy", 2500], [3, "love", 1600, () => sound.heart(3)]],
  [HELLO.clip]: [[0.2, "smile", 3000], [3.4, "sleepy", 2400]],
  [YAWN.clip]: [[0.2, "sleepy", 1500], [2, "open", 1600, () => sound.sigh()], [3.8, "sleepy", 3000]],
  [HUNGRY.clip]: [[0.2, "calm", 1500], [1.8, "poorly", 1900, () => sound.purr()], [4, "open", 1300], [5.4, "smile", 1200]],
  [COUGH.clip]: [[0.2, "sad", 1700], [2, "munch", 900], [3, "sad", 2700, () => sound.sigh()]],
  [FRET.clip]: [[0.1, "open", 1300], [1.5, "poorly", 2200], [3.9, "open", 1000, () => sound.rustle()], [5, "sad", 1500]],
  [SHIVER.clip]: [[0.1, "poorly", 2400], [2.6, "munch", 1200], [3.9, "poorly", 1200]],
  [CROSS.clip]: [[0.1, "cross", 2600, () => sound.gust()], [2.8, "fierce", 2000], [4.9, "sad", 1500, () => sound.sigh()]],
  [TWIRL.clip]: [[0.2, "thrilled", 2200], [2.4, "laugh", 2100, () => sound.cheer()], [4.6, "love", 1600], [6.3, "thrilled", 1500]],
};
const paw = new Vector3(), v = new Vector3(), REST: [number, number, number] = [0.46, 0.302, -0.02];
const CLOUD = (m: Money, phase: Life["phase"]) => { const c = FEELS[m].cloud!; return blend({ day: { h: c.day[0], l: c.day[1], g: c.day[2] }, dusk: { h: c.dusk[0], l: c.dusk[1], g: c.dusk[2] }, night: { h: c.night[0], l: c.night[1], g: c.night[2] } }, phase); };
/** 0 before `a`, 1 after `b`, and smooth between. */
const ramp = (t: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

export function MoneyLife(life: Life & { money: Money; series: number[]; gust: Gust; /** It has seen, or there is something it hasn't seen yet. */ onSeen: (seen: boolean) => void; /** Somebody is stood where today's plant goes, so it grows on the other side. */ company: boolean; /** Only the garden: the widget draws the prices itself. */ empty: boolean;
  /** The loss is a really big one. */ tears: boolean; who: number; /** You have hold of its paw. */ held: boolean; /** Told while it needs somebody. */ upset: MutableRefObject<boolean>; /** How many times it has been stroked. */ soothed: MutableRefObject<number> }) {
  const { actor, phase, holding, tucked, still, living, burst, sees, money, series, gust, company, onSeen, tears, who, held, upset, soothed } = life, day = `${who} ${new Date().toDateString()}`, [better, setBetter] = useState(() => eased.has(day)), weeps = tears && !better, is = weeps ? WEEPS : LIVING[money], dark = isDark(phase), lit = litBy(money, phase);
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), show = useMemo(() => ({ value: 1e6 }), []), puff = useRef<PuffApi>(null), glow = useRef<PointLight>(null);
  const week = useMemo(() => days(series), [series]), month = useMemo(() => series.slice(-22), [series]);
  const today = useRef<Today>({ root: new Vector3(0.9, 0, 0.06), head: new Vector3(0.9, 1, 0.1), lift: 0, nudge: () => {}, told: false, wet: 0 });
  const can = useRef<CanPose>({ grip: new Vector3(...REST), tip: 0, shown: true }), fly = useRef<Flight>({ to: new Vector3(1.6, 2, 0), sits: false });
  const flow = useRef(0), cheek = useCallback((side: "L" | "R", out: Vector3) => actor.current?.cheek(side, out) ?? false, [actor]);
  const st = useRef({ comfort: 0, strokes: 0, age: 0, wait: 5, on: false, queue: [] as Play[], turn: 0, now: "", at: 0, push: 0, held: 0, was: "", eyes: { at: new Vector3(), now: false }, other: 0, pick: new Vector3(), rest: new Vector3(...REST) }).current;
  useEffect(() => ambience(is.air[dark ? 1 : 0]), [is, dark]);

  /** Free to do something about it? With somebody stood in the way it can't get at the plant, so it does its other things. */
  const able = (plays: Play[]) => (company ? plays.filter((p) => !AT_PLANT.has(p.clip)) : [...plays]);
  const free = holding && !still && !quiet;
  const play = useCallback((p: Play) => {
    const a = actor.current;
    if (!a || st.on) return;
    st.on = true;
    void a.act(p.clip, 1, p.secs).then(() => { st.on = false; st.now = ""; if (upset.current) actor.current?.face("welling"); });
  }, [actor, st, upset]);
  useEffect(() => () => { if (upset.current) { upset.current = false; actor.current?.face(null); } }, [actor, upset]);
  /** Somebody came. The crying stops, it breathes out, and it goes to see to its flower. */
  const comforted = (a: ActorApi) => {
    eased.add(day);
    setBetter(true);
    upset.current = false;
    a.face("smile", 3200);
    void a.act(TILTS, 1, 2.4).then(() => { st.on = false; st.now = ""; });
    Object.assign(st, { on: true, now: TILTS, queue: able([HOLDS]), wait: 0.4 });
    sound.sigh();
    sound.heart(4);
    haptic("double");
    burst.current?.("heart", a.top(v), 7, 0.8);
    today.current.nudge(0.6, 1.2);
  };

  // A new price. Yesterday's plant, a moment to look, and then it happens.
  const price = `${money} ${series[series.length - 1]}`;
  useEffect(() => { today.current.told = false; onSeen(false); Object.assign(st, { age: 0, queue: [], turn: 0, wait: 7 }); }, [price, st, onSeen]);
  const lands = (a: ActorApi) => {
    const t = today.current, good = money === "bigup" || money === "up" || money === "rebound", bad = money === "down" || money === "bigdown";
    t.told = true;
    onSeen(true);
    show.value = time.value + 0.7;
    st.queue = able(is.first);
    st.wait = money === "bigdown" ? 0.9 : bad ? 1.5 : 0.75;
    a.face(is.sees[0], 1100);
    upset.current = weeps;
    if (weeps) { st.strokes = soothed.current; st.comfort = 0; }
    setTimeout(() => { if (t.told && (!weeps || upset.current)) actor.current?.face(is.sees[1], weeps ? 0 : 2200); }, 1150);
    if (good) {
      t.nudge(money === "bigup" ? 1.4 : 0.8, money === "bigup" ? 5 : 2.5);
      sound.grow(money === "bigup" ? 1 : 0.4);
      a.boing(money === "bigup" ? 0.3 : 0.15);
      puff.current?.(v.copy(t.root).setY(0.05), { count: money === "bigup" ? 26 : 12, size: 0.13, power: 0.9, up: 0.5, life: 0.8, fall: 2, spread: 0.15 });
      st.pick.set(0, money === "bigup" ? 26 : 9, 1);
    } else if (bad) { t.nudge(-1.2, -1.5); sound.wilts(money === "bigdown" ? 1 : 0.3); a.boing(-0.14); if (money === "bigdown") { st.push = 1; sound.gust(); } }
    else if (money === "swing") { t.nudge(3.5, 2); st.push = 1; sound.twang(2); a.boing(0.15); }
    else { t.nudge(0.5); sound.rustle(); }
    haptic(money === "bigup" || money === "bigdown" ? "heavy" : "click");
  };

  const touched = useCallback((isToday: boolean, x: number) => {
    const a = actor.current;
    sound.rustle();
    haptic("tick");
    if (!a) return;
    st.eyes.at.set(x, 1, 0.3);
    st.other = 1.6;
    if (isToday && free && !company && !st.on && today.current.told) play(money === "down" || money === "bigdown" ? HOLDS : LOOKS);
    else if (!st.on) a.face(money === "down" || money === "bigdown" ? "open" : "smile", 1300);
  }, [actor, free, money, play, st]);
  const wet = useCallback(() => { const t = today.current; t.wet = Math.min(1, t.wet + 0.03); }, []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to), t = today.current;
    if (!a) return;
    st.now = clip;
    st.at = to;
    FACES[clip]?.forEach(([at, face, ms, also]) => { if (st.on && on(at)) { a.face(face, ms); also?.(); } });
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === CHEER && (on(1.2) || on(3.4))) burst.current?.(money === "bigup" ? "star" : "heart", a.top(v), 8, 1);
    else if (clip === WATER.clip) {
      if (on(0.05)) a.face("smile", 900);
      if (on(WATER.hup)) { a.face("munch", 700); sound.clank(); haptic("tick"); a.boing(-0.12); }
      if (on(WATER.tips)) { a.face("smug", 1700); sound.pour(); }
      if (on(WATER.stops)) { sound.clank(); a.face("open", 700); }
      if (on(WATER.looks)) { t.nudge(0.6, 1.6); a.face("wow", 420); }
      if (on(WATER.pleased)) { a.face(money === "down" || money === "bigdown" ? "smile" : "love", 1500); sound.heart(4); burst.current?.("heart", v.copy(t.head), 4, 0.6); }
      if (on(WATER.puts)) sound.clank();
    } else if (clip === INSPECT.clip) {
      if (on(0.2)) a.face("open", 900);
      if (on(INSPECT.close)) a.face("calm", 800);
      if (on(INSPECT.other)) a.face("munch", 800);
      if (on(INSPECT.boop)) { t.nudge(3.2, -0.6); sound.twang(4); haptic("tick"); }
      if (on(INSPECT.back)) { a.face("open", 480); a.boing(0.14); sound.rustle(); }
      INSPECT.nods.forEach((n, i) => { if (on(n)) { a.face(i ? "smile" : "calm", i ? 1500 : 300); sound.heart(i); } });
    } else if (clip === TEND.clip) {
      if (on(0.1)) a.face("sad", 1200);
      if (on(TEND.under)) { a.face("open", 700); sound.rustle(); haptic("tick"); }
      if (on(TEND.up)) a.face("smile", 1500);
      TEND.tells.forEach((n, i) => { if (on(n)) { sound.heart(i); if (i === 1) burst.current?.("heart", v.copy(t.head), 3, 0.5); } });
      if (on(TEND.down)) { a.face("sad", 900); t.nudge(0.3); }
      TEND.pats.forEach((n) => { if (on(n)) { a.face("munch", 260); sound.crunch(); haptic("tick"); t.nudge(0.25, -0.6); puff.current?.(v.copy(t.root).setY(0.05), { count: 5, size: 0.09, power: 0.5, up: 0.3, life: 0.6, fall: 2, spread: 0.1 }); } });
    } else if (clip === WEEP.clip && upset.current) {
      WEEP.sniffs.forEach((n) => { if (on(n)) { a.face("welling"); sound.sniff(); } });
      if (on(WEEP.gives)) a.face("crying");
      WEEP.sobs.forEach((n, i) => { if (on(n)) { a.face("sobbing", 0); sound.sob(i); haptic("tick"); } if (on(n + 0.3)) a.face("crying"); });
      WEEP.wipes.forEach((n) => { if (on(n)) sound.sniff(); });
      if (on(WEEP.dry)) a.face("welling");
      if (on(WEEP.breath)) sound.sigh();
      if (on(WEEP.brave)) { a.face("smile", 1100); a.boing(0.06); }
    } else if (clip === BRACE.clip) {
      if (on(BRACE.blown)) { a.face("open", 700); st.push = 1.2; sound.gust(); }
      if (on(BRACE.blown + 0.7)) a.face("cross", 700);
      if (on(BRACE.holds)) { a.face("munch", 2300); sound.rustle(); haptic("click"); }
      if (on(BRACE.holds + 0.9)) { st.push = 1; sound.gust(); }
      if (on(BRACE.peeps)) a.face("open", 900);
      if (on(BRACE.goes)) { a.face("smile", 1000); sound.sigh(); }
    }
  };

  useFrame(({ clock }, delta) => {
    const d = Math.min(delta, 0.05), a = actor.current, t = today.current, now = (time.value = clock.elapsedTime), feel = FEELS[money];
    // Wind that comes and goes. It has all of them bowing together.
    st.push *= 1 - Math.min(1, 0.9 * d);
    const blow = feel.gust * (0.8 + 0.22 * Math.sin(now * 0.7) + 0.14 * Math.sin(now * 1.9)) + st.push * 0.35, way = money === "swing" ? Math.sin(now * 1.15) * 1.3 : 1;
    gust.value += ((quiet ? blow * 0.4 : blow) * way - gust.value) * Math.min(1, d * 4);
    if (!a || !a.paw("L", paw)) return;

    // Within reach of whoever it is, however wide or small.
    const s = a.size();
    t.root.set(company ? -1.05 : Math.max(0.86 * s, Math.min(1.12, a.half() * 0.72 + 0.3)), 0, company ? -0.2 : 0.06);
    const c = st.on ? st.now : "", at = st.at;
    t.lift = c === TEND.clip ? ramp(at, TEND.under, TEND.up) * (1 - ramp(at, TEND.down, TEND.gone)) : c === BRACE.clip ? 0.35 * ramp(at, BRACE.holds, BRACE.holds + 0.3) * (1 - ramp(at, BRACE.goes, BRACE.goes + 0.6)) : 0;
    if (c === BRACE.clip && at > BRACE.holds && at < BRACE.goes) gust.value *= 1 - 0.25 * Math.min(1, d * 60);

    // The can stands in the grass until it is picked up, and goes back there.
    const p = can.current, hold = c === WATER.clip ? ramp(at, 0.28, WATER.hup + 0.06) * (1 - ramp(at, WATER.puts, WATER.puts + 0.4)) : 0;
    st.held = hold;
    st.rest.set(company ? -0.55 : Math.max(REST[0] * s, a.half() * 0.45 + 0.1), REST[1], REST[2]);
    p.grip.copy(st.rest).lerp(paw, hold);
    p.grip.y += Math.sin(hold * Math.PI) * 0.08;
    p.tip = c === WATER.clip ? ramp(at, WATER.tips - 0.25, WATER.tips + 0.1) * (1 - ramp(at, WATER.stops, WATER.stops + 0.3)) : 0;
    p.shown = !tucked;

    // Sparkles where it opened, once it has got there.
    if (st.pick.z && t.told && (st.pick.x += d) > 0.55) { st.pick.z = 0; burst.current?.("star", v.copy(t.head), st.pick.y, money === "bigup" ? 1.3 : 0.7); if (money === "bigup") burst.current?.("confetti", v, 22, 1.4); }
    if (glow.current) { glow.current.position.set(t.head.x, t.head.y + 0.1, t.head.z + 0.55); glow.current.intensity += ((t.told ? feel.glow[1] * (dark ? 1.5 : 1) : 0) - glow.current.intensity) * Math.min(1, d * 2.5); }

    // A butterfly that likes flowers, and likes a good day best.
    const f = fly.current;
    f.sits = t.told && !st.on && Math.sin(now * 0.33 + 1) > 0.25;
    if (f.sits) f.to.copy(t.head).add(v.set(0.02, 0.1, 0.12)); else f.to.set(t.root.x + Math.sin(now * 0.6) * 0.5 - 0.1, Math.min(2.3, t.head.y + 0.35) + Math.sin(now * 0.9) * 0.22, 0.35 + Math.cos(now * 0.5) * 0.35);

    // What it is looking at.
    st.other -= d;
    if (st.other < 0) st.eyes.at.copy(t.head);
    st.eyes.now = !tucked && holding && !st.on && (st.other > 0 || (st.age > 0.35 && st.age < 3.2));
    sees.current = st.eyes;

    if (upset.current) {
      const crying = st.on && c === WEEP.clip && at > WEEP.gives && at < WEEP.dry;
      flow.current += ((crying ? (at < WEEP.wipes[0] ? 1 : 0.45) : quiet || (st.on && c === WEEP.clip) ? 0 : 0.12) - flow.current) * Math.min(1, d * 3);
      if ((st.comfort += held ? d : 0) + (soothed.current - st.strokes) > COMFORT) comforted(a);
    } else flow.current = 0;

    st.age += d;
    if (!t.told && !tucked) a.face("calm", 200);
    if (!t.told) { if (st.age > (quiet || !holding ? 0.3 : 1.6)) lands(a); return; }
    if (free && !st.on && !a.acting() && (st.wait -= d) < 0) {
      const then = able(is.then), next = st.queue.shift() ?? then[st.turn++ % then.length] ?? WAVES;
      st.wait = st.queue.length ? 0 : 8 + ((st.turn * 37) % 6);
      play(next);
    }
  });

  const cloud = FEELS[money].cloud && CLOUD(money, phase), fair = money === "bigup" || money === "up" || money === "rebound";
  return (
    <>
      {cloud ? <Brood time={time} high={cloud.h} low={cloud.l} light={cloud.g} rush={money === "bigdown" && !quiet ? 0.9 : 0.16} />
        : money === "swing" ? <Windy phase={phase} time={time} gust={gust} calm={quiet} />
          : dark ? <Starry time={time} when={phase === "evening" ? "evening" : "night"} />
            : money !== "shut" && <Sunny phase={phase} time={time} calm={quiet || money === "level"} beams={money === "level" ? 0.4 : 1} />}
      {(money === "level" || money === "shut" || money === "down") && <Mist time={time} colour={dark ? "#7f92cf" : phase === "day" || phase === "morning" ? "#eef5f2" : "#ffdfe0"} thick={money === "level" ? 0.4 : 0.6} />}
      {money === "rebound" && <Blooms time={time} />}
      {money === "bigup" && dark && !quiet && <Fireworks time={time} from={show} />}
      {is.drift && <Drift key={is.drift} what={is.drift} time={time} gust={gust} lit={lit} calm={quiet || money === "swing" || (money === "bigup" && dark)} />}
      <Border x={life.empty ? 0.7 : 0} money={money} phase={phase} time={time} gust={gust} />
      {!life.empty && <>{location.search.includes("garden=old") && <Lanterns month={month} money={money} phase={phase} time={time} gust={gust} lit={lit} />}
      <Plants days={week} money={money} phase={phase} time={time} gust={gust} today={today} onTouch={touched} />
      <Can pose={can} onto={today} onDrop={wet} /></>}
      <mesh position={[REST[0], 0.2, REST[2] + 0.1]} visible={false} onPointerDown={(e) => { e.stopPropagation(); sound.clank(); if (free && !company && today.current.told) play(WATERS); }}><sphereGeometry args={[0.22, 8, 6]} /></mesh>
      {tears && !life.empty && <Tears flow={flow} cheek={cheek} onLand={sound.tear} />}
      <pointLight ref={glow} color={FEELS[money].glow[0]} intensity={0} distance={3.6} decay={1.4} />
      {fair && !dark && <Butterfly flight={fly} colours={money === "rebound" ? ["#ff9ac0", "#ffe0ee", "#a8456b"] : ["#5aa9ff", "#bfe6ff", "#3357b8"]} size={0.14} time={time} seed={0.7} />}
      <Puffs ref={puff} colour={dark ? "#8a7a86" : "#c9a583"} opacity={0.6} />
    </>
  );
}
