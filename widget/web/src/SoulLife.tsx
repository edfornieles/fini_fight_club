/** The days its link gives it: how far you walked, how you slept, how long you have been on your phone, the moon, the lights, and the rest.
 *  It lives them with you. A good day is shared, a low one is kept company, and nothing here ever tells you off or gives you a number.
 *  Tap the glass and it drinks, the cushion and it makes room for you, the calendar and it can't wait. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial, type PointLight, Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { Drift } from "../../../src/components/three/money/Drift";
import { Breath, type TapApi, Taps, Trail } from "../../../src/components/three/soul/Glow";
import { Aurora, LittleMoon } from "../../../src/components/three/soul/Lights";
import { type Soul, STATES } from "../../../src/components/three/soul/states";
import { Blooms } from "../../../src/components/three/weather/AtLast";
import { Mist, type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { type StarApi, Starry } from "../../../src/components/three/weather/Starry";
import { Butterfly, type Flight, Sunny } from "../../../src/components/three/weather/Sunny";
import { Windy } from "../../../src/components/three/weather/Windy";
import { isDark } from "../../../src/lib/dayparts";
import { BALANCE, BASK, BORED, BREATHE, CANTWAIT, CHEER, COCOA, COSY, CURL, DROWSY, FLOP, FRET, GALE, GAZE, GIGGLE, HEART, HELLO, HUM, JOG, KETTLE, KNOCK, LIFT, LIMBER, MARCH, MOOD_CLIP, MOONCUP, NOD, PLOP, PUFF, SIP, SORE, STRETCH, SURPRISE, TILTS, TWIRL, WASH, WAVE, WELCOME, WISH, YAWN } from "./clips";
import { calm, type Life, passed } from "./life";
import { FACES } from "./MoneyLife";
import { haptic, type Mood } from "./native";
import { lantern, steaming } from "./props";
import { ambience, sound, type Weather } from "./sound";
import { barbell, dumbbell, kettlebell, KETTLE_GRIP } from "../../../src/components/three/paintedWeights";
import { bigMug, calendar, cushion, glass, type Leaf, mat, stump } from "./soulThings";

type Play = { clip: string; secs?: number };
const JUMPS: Play = { clip: GIGGLE, secs: 5.6 }, CHEERS: Play = { clip: CHEER }, WAVES: Play = { clip: WAVE }, GASPS: Play = { clip: SURPRISE, secs: 2.6 }, LAUGHS = MOOD_CLIP.happy;
type Living = { /** What its face does when nothing else is going on. */ mood: Mood; /** How it stands. */ stance: string; /** What it does when you come, and then every so often. */ first: Play[]; then: Play[]; air?: Weather };
/** Sitting ones only go with sitting ones: nobody jumps up from under a blanket and is back there a moment later. */
export const DAYS: Record<Soul, Living> = {
  manysteps: { mood: "thrilled", stance: LAUGHS, first: [MARCH], then: [SIP, TWIRL, MARCH, JUMPS] },
  steps: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [SIP, HUM, MARCH, PLOP] },
  fewsteps: { mood: "happy", stance: COSY.clip, first: [COCOA], then: [COCOA] },
  setoff: { mood: "thrilled", stance: LAUGHS, first: [JOG], then: [JOG, LIMBER, JOG, JUMPS] },
  ranhard: { mood: "happy", stance: PUFF.clip, first: [FLOP], then: [HEART, FLOP] },
  cooldown: { mood: "happy", stance: TILTS, first: [HEART], then: [SIP, BREATHE, HEART, PLOP] },
  lifted: { mood: "happy", stance: LAUGHS, first: [LIFT], then: [CURL, KETTLE, HEART, LIFT] },
  limbered: { mood: "calm", stance: TILTS, first: [LIMBER], then: [BALANCE, BREATHE, LIMBER] },
  soreday: { mood: "happy", stance: TILTS, first: [SORE], then: [LIMBER, SORE, HUM] },
  sleptwell: { mood: "happy", stance: LAUGHS, first: [STRETCH, WASH], then: [TWIRL, SIP, BASK, HUM] },
  shortnight: { mood: "sleepy", stance: DROWSY, first: [NOD], then: [YAWN, NOD, BREATHE] },
  putdown: { mood: "thrilled", stance: LAUGHS, first: [WELCOME], then: [TWIRL, HUM, WELCOME, PLOP] },
  screens: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [HUM, SIP, BREATHE, PLOP] },
  scrolling: { mood: "happy", stance: TILTS, first: [KNOCK], then: [BREATHE, SIP, KNOCK, PLOP] },
  moonfull: { mood: "happy", stance: TILTS, first: [MOONCUP], then: [TWIRL, HUM, MOONCUP] },
  moonnew: { mood: "calm", stance: GAZE.clip, first: [WISH], then: [WISH] },
  moonhalf: { mood: "happy", stance: TILTS, first: [MOONCUP], then: [HUM, MOONCUP, PLOP] },
  moongrowing: { mood: "happy", stance: TILTS, first: [MOONCUP], then: [HUM, MOONCUP, PLOP] },
  moonshrinking: { mood: "calm", stance: TILTS, first: [MOONCUP], then: [YAWN, MOONCUP, BREATHE] },
  lightsstorm: { mood: "thrilled", stance: LAUGHS, first: [GASPS, TWIRL], then: [TWIRL, JUMPS, CHEERS] },
  lightslively: { mood: "happy", stance: LAUGHS, first: [GASPS], then: [TWIRL, HUM, WAVES] },
  lightssoft: { mood: "happy", stance: GAZE.clip, first: [WISH], then: [WISH] },
  lightsquiet: { mood: "calm", stance: GAZE.clip, first: [WISH], then: [WISH] },
  seahuge: { mood: "happy", stance: GALE.clip, first: [], then: [], air: "wind" },
  seabig: { mood: "happy", stance: GALE.clip, first: [], then: [], air: "wind" },
  seafair: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [HUM, PLOP, TWIRL], air: "wind" },
  seaflat: { mood: "calm", stance: TILTS, first: [BREATHE], then: [HUM, BREATHE, PLOP] },
  groundrestless: { mood: "calm", stance: TILTS, first: [FRET], then: [FRET, BREATHE, HELLO] },
  groundstill: { mood: "calm", stance: TILTS, first: [BREATHE], then: [HUM, PLOP, BREATHE] },
  groundusual: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [HUM, PLOP, BORED] },
  grave: { mood: "calm", stance: COSY.clip, first: [], then: [] },
  stationday: { mood: "happy", stance: LAUGHS, first: [WAVES], then: [WAVES, HUM, JUMPS] },
  stationnight: { mood: "happy", stance: GAZE.clip, first: [WISH], then: [WISH] },
  loveroaring: { mood: "thrilled", stance: LAUGHS, first: [GASPS, WELCOME], then: [TWIRL, JUMPS, CHEERS] },
  lovesteady: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [HUM, PLOP, TWIRL] },
  lovehushed: { mood: "calm", stance: TILTS, first: [HUM], then: [PLOP, HUM, HELLO] },
  waitfar: { mood: "calm", stance: TILTS, first: [HUM], then: [PLOP, BORED, HUM] },
  waitsoon: { mood: "happy", stance: LAUGHS, first: [CANTWAIT], then: [HUM, CANTWAIT, JUMPS] },
  waittoday: { mood: "thrilled", stance: LAUGHS, first: [CANTWAIT, CHEERS], then: [TWIRL, JUMPS, CHEERS] },
  waitover: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [HUM, PLOP, TWIRL] },
  battlewinning: { mood: "thrilled", stance: LAUGHS, first: [MARCH], then: [CHEERS, MARCH, TWIRL] },
  battlelosing: { mood: "happy", stance: COSY.clip, first: [COCOA], then: [COCOA] },
  battleeven: { mood: "happy", stance: LAUGHS, first: [HELLO], then: [STRETCH, SIP, HUM] },
};
/** The faces of the new moves that need nothing else. */
const NEW: typeof FACES = {
  [STRETCH.clip]: [[0.1, "sleepy", 1000], [STRETCH.up, "wince", 1500, () => sound.ah(2)], [STRETCH.phew, "love", 1500, () => sound.sigh()]],
  [WASH.clip]: [[0.1, "munch", 1500, () => sound.rustle()], [WASH.ear, "smug", 1100], [WASH.clean, "thrilled", 1400, () => sound.wish()]],
  [BASK.clip]: [[0.1, "smug", 2000], [BASK.full, "munch", 500], [BASK.sigh, "smile", 1600, () => sound.sigh()]],
  [BORED.clip]: [[0.1, "calm", 1800], [BORED.huffs, "munch", 900, () => sound.sigh()], [BORED.looks, "open", 1200]],
};
const l = new Vector3(), r = new Vector3(), v = new Vector3(), w = new Vector3();
const ramp = (t: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** How full its lungs are, matching the move. */
const breathAt = (t: number) => (t < BREATHE.in ? ramp(t, 0, BREATHE.in) : 1 - ramp(t, BREATHE.in, BREATHE.in + BREATHE.out));
const LEAVES: Partial<Record<Soul, Leaf>> = { waitfar: "far", waitsoon: "soon", waittoday: "today", waitover: "over" };
/** Where the weights wait to be picked up, for a Finiboo of size 1. */
const BAR = { up: 0.23, out: 0.4 };
const NUTS = { x: 0.52, up: 0.115, out: 0.3, long: 0.5 }, BELL = { up: 0.25, out: 0.42, tall: 0.52 };
/** Which weights are out. The others are put away, or there would be no room to stand. */
type Kit = "bar" | "nuts" | "bell";
const KIT: Record<string, Kit> = { [LIFT.clip]: "bar", [CURL.clip]: "nuts", [KETTLE.clip]: "bell" };
/** How far forward the kettlebell has swung, in turns of the arm: 0 is hanging straight down. */
const SWUNG: [number, number][] = [[KETTLE.lifts, 0], [KETTLE.lows[0], -0.25], [KETTLE.highs[0], 0.65], [KETTLE.lows[1], -0.35], [KETTLE.highs[1], 1.1], [KETTLE.lows[2], -0.4], [KETTLE.highs[2], 1.75], [KETTLE.lows[3], 0.3], [KETTLE.spins + 0.3, 1.4], [KETTLE.slows - 0.1, 1.4], [KETTLE.lands - 0.08, 0]];
const swungAt = (t: number) => { let i = 0; while (i < SWUNG.length - 1 && t > SWUNG[i + 1][0]) i++; const [a, x] = SWUNG[i], [b, y] = SWUNG[Math.min(i + 1, SWUNG.length - 1)]; return b > a ? x + (y - x) * ramp(t, a, b) : y; };
/** Whoever has something to drink nearby. */
const thirsty = (s: Soul) => [...DAYS[s].first, ...DAYS[s].then].some((p) => p.clip === SIP.clip);
export const isWrapped = (s: Soul) => STATES[s].setting === "nook" || STATES[s].setting === "drowsy" || s === "grave";

export function SoulLife(life: Life & { soul: Soul; gust: Gust; /** Somebody has dropped in, and is standing at its side. */ company: boolean; /** Only the place, for backgrounds. */ empty: boolean }) {
  const { actor, phase, holding, tucked, still, living, burst, sees, soul, gust, company, empty } = life, is = DAYS[soul], at = STATES[soul], dark = isDark(phase), set = at.setting;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), since = useMemo(() => ({ value: 1e6 }), []), full = useMemo(() => ({ value: 0 }), []), lit = useMemo(() => ({ value: 0 }), []);
  const puff = useRef<PuffApi>(null), sweat = useRef<PuffApi>(null), bar = useRef<Group>(null), nuts = useRef<(Group | null)[]>([]), bell = useRef<Group>(null), rug = useRef<Group>(null), tap = useRef<TapApi>(null), star = useRef<StarApi>(null), glow = useRef<PointLight>(null), fly = useRef<Flight>({ to: new Vector3(1.4, 2, 0), sits: false });
  const cup = useRef<Group>(null), moon = useRef<Group>(null), stand = useRef<Group>(null), post = useRef<Group>(null), seat = useRef<Group>(null), lamp = useRef<Group>(null), passing = useRef<Mesh>(null);
  const things = useMemo(() => ({
    drink: set === "nook" ? bigMug() : thirsty(soul) ? glass() : null, stump: thirsty(soul) ? stump() : null, calendar: LEAVES[soul] ? calendar(LEAVES[soul]!) : null,
    bar: set === "gym" ? barbell() : null, nutL: set === "gym" ? dumbbell(1) : null, nutR: set === "gym" ? dumbbell(-1) : null, bell: set === "gym" ? kettlebell() : null, mat: set === "mat" ? mat() : null,
    cushion: set === "nook" || soul === "grave" ? cushion() : null, lantern: set === "nook" || soul === "grave" || soul === "moonnew" ? lantern() : null,
  }), [set, soul]);
  useEffect(() => () => Object.values(things).forEach((o) => o?.traverse((c) => (c as Mesh).geometry?.dispose())), [things]);
  const st = useRef({ wait: 1.1, on: false, queue: [...is.first], turn: 0, now: "", at: 0, eyes: { at: new Vector3(), now: false }, fling: -1, from: new Vector3(), off: new Vector3(), quake: 5, torn: false, left: 1, held: new Vector3(), breath: 0, kit: KIT[is.first[0]?.clip] ?? "bar", out: { bar: 0, nuts: 0, bell: 0 } as Record<Kit, number> }).current;
  useEffect(() => ambience(is.air ?? (dark ? "stars" : "sun")), [is, dark]);

  /** With somebody stood where its things are, it does its other things. */
  const able = useCallback((plays: Play[]) => (company ? plays.filter((p) => p !== SIP && p !== CANTWAIT) : plays), [company]);
  const free = holding && !still && !quiet;
  const play = useCallback((p: Play) => {
    const a = actor.current;
    if (!a || st.on) return;
    st.on = true;
    if (KIT[p.clip] && KIT[p.clip] !== st.kit) { st.kit = KIT[p.clip]; sound.swish(); }
    void a.act(p.clip, 1, p.secs).then(() => { st.on = false; st.now = ""; });
  }, [actor, st]);
  const asked = (p: Play) => (e: { stopPropagation: () => void }) => { e.stopPropagation(); haptic("tick"); if (free && able([p]).length) play(p); };

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    st.now = clip;
    st.at = to;
    if (st.on) (NEW[clip] ?? FACES[clip])?.forEach(([t, face, ms, also]) => { if (on(t)) { a.face(face, ms); also?.(); } });
    const dust = (side: "L" | "R" | null, count: number, power: number) => { if (side && a.paw(side, l)) v.set(l.x * 0.35, 0.04, 0.1); else v.set(0, 0.04, 0.1); puff.current?.(v, { count, size: 0.11, power, up: 0.35, life: 0.7, fall: 2, spread: 0.12 }); };
    if (clip === MARCH.clip) {
      if (on(0.1)) a.face("smug", 1500);
      MARCH.lands.forEach((t, i) => { if (on(t)) { sound.march(i); haptic("tick"); dust(i % 2 ? "R" : "L", 5, 0.6); if (i % 2) burst.current?.("star", v.setY(0.12), 2, 0.35); if (i === 3) a.face("thrilled", 1500); } });
      if (on(MARCH.halt)) { sound.thump(0.5); haptic("heavy"); a.boing(-0.16); a.face("fierce", 650); dust(null, 12, 0.9); }
      if (on(MARCH.salutes)) { a.face("fierce", 850); sound.salute(); }
      if (on(MARCH.proud)) { a.face("smug", 1100); burst.current?.("star", a.top(v), 9, 0.9); sound.wish(); }
    } else if (clip === JOG.clip) {
      if (on(0.1)) a.face("grin", 1600);
      JOG.lands.forEach((t, i) => { if (on(t)) { sound.step(i); if (i % 2) haptic("tick"); dust(i % 2 ? "L" : "R", 3, 0.5); if (i % 2) sound.pant(i % 4 === 1); } });
      if (on(JOG.looks)) a.face("open", 420);
      if (on(JOG.waves)) { a.face("laugh", 1000); sound.giggle(); }
      if (on(JOG.faster)) a.face("fierce", 1100);
      if (on(JOG.stops)) { sound.thump(0.35); a.boing(-0.12); dust(null, 8, 0.7); }
      if (on(JOG.come)) { a.face("thrilled", 1100); sound.cheer(); burst.current?.("star", a.top(v), 7, 0.8); }
    } else if (clip === PUFF.clip) {
      if (on(0.05)) a.face("wince", 1250);
      if (on(1.4)) a.face("open", 1150);
      if (on(2.6)) a.face("wince", 1400);
    } else if (clip === FLOP.clip) {
      if (on(FLOP.moment)) a.face("wince", 1000);
      FLOP.whoas.forEach((t, i) => { if (on(t)) { a.face(i ? "wow" : "open", 520); sound.twang(i); } });
      if (on(FLOP.bump)) { a.face("wince", 420); a.boing(-0.2); sound.thump(0.6); haptic("heavy"); dust(null, 16, 1); }
      if (on(FLOP.dizzy)) a.face("calm", 600);
      if (on(FLOP.dizzy + 0.6)) a.face("wow", 380);
      if (on(FLOP.thud)) { a.face("wince", 520); a.boing(-0.14); sound.thump(0.9); sound.rustle(); haptic("heavy"); if (a.paw("R", r)) puff.current?.(v.set(r.x * 0.6, 0.05, 0.3), { count: 20, size: 0.14, power: 1.2, up: 0.4, life: 0.9, fall: 2, spread: 0.3 }); }
      if (on(FLOP.thud + 0.5)) a.face("open", 640);
      if (on(FLOP.fine)) { a.face("smile", 900); sound.heart(1); }
      if (on(FLOP.drops)) { a.face("wince", 500); sound.thump(0.2); }
      if (on(FLOP.up)) { a.face("munch", 650); sound.strain(1); }
      if (on(FLOP.brow)) { a.face("wince", 950); sound.rustle(); }
      if (on(FLOP.flick) && a.paw("R", r)) { sweat.current?.(r, { count: 11, size: 0.13, power: 1.5, up: 0.9, life: 0.7, fall: 4, spread: 0.08 }); sound.plip(); a.face("munch", 420); }
      if (on(FLOP.sees)) { a.face("laugh", 1150); sound.giggle(); burst.current?.("heart", a.top(v), 6, 0.8); }
    } else if (clip === HEART.clip) {
      if (on(0.15)) a.face("open", 560);
      if (on(HEART.beats[0])) a.face("smug", 5000); // listening
      HEART.beats.forEach((t, i) => { if (on(t)) { sound.pulse(); haptic("tick"); if (a.paw("L", l) && a.paw("R", r)) { v.copy(l).lerp(r, 0.5).add(w.set(0, 0.02, 0.24)); tap.current?.(v); if (i % 2 === 0) burst.current?.("heart", w.set((i % 4 ? 0.62 : -0.62) * a.size(), v.y + 0.1, 0.2), 1, 0.35); } } });
      if (on(HEART.in)) a.face("blink", 420);
      if (on(HEART.out)) { a.face("love", 1200); sound.sigh(); a.boing(-0.06); }
    } else if (clip === LIFT.clip) {
      if (on(0.1)) a.face("open", 480);
      LIFT.rubs.forEach((t) => { if (on(t)) sound.rustle(); });
      if (on(LIFT.rubs[0])) a.face("fierce", 1000);
      if (on(LIFT.grips)) { a.face("munch", 280); sound.clank(); haptic("click"); }
      LIFT.tugs.forEach((t, i) => { if (on(t)) { a.face("wince", 420); sound.strain(i); haptic("tick"); } });
      if (on(LIFT.right)) a.face("cross", 260);
      if (on(LIFT.heaves)) { a.face("wince", 620); sound.strain(3); haptic("heavy"); }
      if (on(LIFT.up)) { a.face("wow", 820); a.boing(0.12); }
      if (on(LIFT.shoves - 0.15)) { a.face("wince", 520); sound.strain(4); }
      if (on(LIFT.top)) { a.face("thrilled", 950); sound.cheer(); burst.current?.("star", a.top(v), 10, 1); }
      if (on(LIFT.lets)) a.face("wow", 700);
      if (on(LIFT.lands)) { sound.drop(); haptic("heavy"); a.boing(0.16); for (const k of [-0.76, 0.76]) puff.current?.(v.set(k * a.size(), 0.04, BAR.out), { count: 10, size: 0.13, power: 1.1, up: 0.4, life: 0.8, fall: 2, spread: 0.12 }); }
      if (on(LIFT.feet)) a.face("smile", 350);
      LIFT.shows.forEach((t, i) => { if (on(t)) { a.face("smug", 800); sound.boing(i * 3); if (a.paw(i ? "R" : "L", l)) burst.current?.("star", l, 5, 0.6); } });
    } else if (clip === CURL.clip) {
      if (on(0.2)) a.face("open", 850);
      if (on(CURL.grips)) { a.face("munch", 380); sound.clank(); haptic("click"); }
      if (on(CURL.stands)) a.face("fierce", 560);
      CURL.reps.forEach((t, i) => { if (on(t - 0.2)) { a.face(i > 5 ? "wince" : i > 1 ? "fierce" : "smug", i > 1 && i < 6 ? 230 : 480); sound.strain(Math.min(3, i / 2)); } if (on(t)) { haptic("tick"); if (i > 5) { a.boing(0.08); burst.current?.("star", a.top(v), 3, 0.5); } } });
      if (on(CURL.shoves)) { a.face("wince", 330); sound.strain(4); haptic("heavy"); }
      if (on(CURL.top)) { a.face("thrilled", 560); sound.cheer(); burst.current?.("star", a.top(v), 10, 1); }
      if (on(CURL.slips)) { a.face("wow", 640); sound.boing(-4); }
      if (on(CURL.saves - 0.1)) { a.face("cross", 420); sound.strain(5); haptic("heavy"); }
      if (on(CURL.saves + 0.35)) a.face("laugh", 700);
      if (on(CURL.puts)) { sound.thump(0.35); haptic("heavy"); a.face("munch", 400); for (const k of [-1, 1]) puff.current?.(v.set(k * NUTS.x * a.size(), 0.04, NUTS.out), { count: 6, size: 0.1, power: 0.7, up: 0.35, life: 0.7, fall: 2, spread: 0.1 }); }
      if (on(CURL.loose)) { a.face("love", 1200); sound.sigh(); }
    } else if (clip === KETTLE.clip) {
      if (on(0.15)) a.face("open", 600);
      if (on(KETTLE.grips)) { a.face("munch", 330); sound.clank(); haptic("click"); }
      if (on(KETTLE.lifts)) a.face("smug", 700);
      KETTLE.highs.forEach((t, i) => { if (on(t - 0.25)) { a.face((["smile", "laugh", "wow"] as const)[i], 700); sound.swish(); haptic("tick"); } if (on(t)) sound.boing(i * 3); });
      if (on(KETTLE.spins)) { a.face("wow", 1250); sound.giggle(); }
      for (let i = 0; i < 6; i++) if (on(KETTLE.spins + i * 0.2)) { sound.swish(); dust(null, 4, 0.7); }
      if (on(KETTLE.lands)) { sound.thump(0.6); haptic("heavy"); a.boing(-0.12); a.face("wince", 320); puff.current?.(v.set(0, 0.04, BELL.out), { count: 14, size: 0.13, power: 1.1, up: 0.4, life: 0.8, fall: 2, spread: 0.14 }); }
      if (on(KETTLE.dizzy)) { a.face("wince", 1350); sound.boing(-6); }
      for (let i = 0; i < 4; i++) if (on(KETTLE.dizzy + i * 0.32)) burst.current?.("star", a.top(v), 3, 0.45);
      if (on(KETTLE.again)) { a.face("thrilled", 950); sound.cheer(); a.boing(0.1); }
    } else if (clip === LIMBER.clip) {
      if (on(LIMBER.bump)) { sound.thump(0.25); haptic("tick"); a.face("smile", 500); }
      LIMBER.bounces.forEach((t, i) => { if (on(t - 0.15)) { a.face("wince", 340); sound.boing(-i * 3); } });
      if (on(LIMBER.looks)) a.face("calm", 420);
      if (on(LIMBER.breath)) { a.face("munch", 420); sound.ah(1); }
      if (on(LIMBER.reaches)) { a.face("wince", 720); sound.strain(2); }
      if (on(LIMBER.got)) { a.face("thrilled", 900); sound.wish(); haptic("click"); if (a.paw("L", l) && a.paw("R", r)) burst.current?.("star", l.lerp(r, 0.5), 8, 0.7); }
      LIMBER.leans.forEach((t, i) => { if (on(t)) { a.face("smug", 800); sound.ah(i); } });
      if (on(LIMBER.up)) sound.boing(2);
      if (on(LIMBER.lands)) a.face("happy", 700);
    } else if (clip === BALANCE.clip) {
      if (on(BALANCE.calm)) { a.face("smug", 2150); sound.breath("in"); }
      if (on(BALANCE.hm)) a.face("open", 640);
      if (on(BALANCE.uhoh)) { a.face("wow", 1250); sound.slip(); haptic("click"); }
      BALANCE.hops.forEach((t, i) => { if (on(t)) { sound.boing(i * 2); dust("L", 5, 0.5); a.boing(-0.08); } });
      if (on(BALANCE.holds)) { a.face("thrilled", 1000); sound.wish(); burst.current?.("star", a.top(v), 7, 0.8); }
      if (on(BALANCE.bows)) a.face("smug", 700);
    } else if (clip === SORE.clip) {
      if (on(0.2)) a.face("munch", 700);
      SORE.ows.forEach((t, i) => { if (on(t)) { a.face("wince", i ? 420 : 700); a.boing(0.14); sound.hic(); haptic("click"); } });
      if (on(SORE.rubs)) { a.face("munch", 1350); sound.rustle(); }
      SORE.creaks.forEach((t, i) => { if (on(t)) { a.face("wince", 300); sound.creak(i); haptic("tick"); } });
      if (on(SORE.laughs)) { a.face("laugh", 1100); sound.giggle(); }
      if (on(SORE.smiles)) a.face("love", 700);
    } else if (clip === COCOA.clip) {
      if (on(COCOA.smells)) a.face("smug", 650);
      COCOA.blows.forEach((t) => { if (on(t)) { a.face("munch", 480); sound.blow(); if (cup.current) puff.current?.(v.copy(cup.current.position).add(w.set(0, 0.2, 0.1)), { count: 6, size: 0.1, power: 0.7, up: 0.35, life: 0.8, fall: 0, spread: 0.05, forward: 0.7 }); } });
      if (on(COCOA.sips)) { a.face("munch", 1000); sound.sip(); }
      if (on(COCOA.ahh)) { a.face("love", 1200); sound.ah(2); a.boing(-0.08); }
      COCOA.pats.forEach((t, i) => { if (on(t)) { a.face("smile", 1500); sound.rustle(); haptic("tick"); if (seat.current) { seat.current.scale.y = 0.82; if (i) burst.current?.("heart", v.copy(seat.current.position).setY(0.35), 4, 0.5); } } });
      if (on(COCOA.back)) a.face("smile", 900);
    } else if (clip === NOD.clip) {
      if (on(NOD.sinks)) a.face("asleep", 1700);
      if (on(NOD.jerks)) { a.face("wow", 650); a.boing(0.2); sound.notice(); haptic("click"); }
      if (on(NOD.looks)) a.face("smug", 800); // wasn't asleep
      if (on(NOD.again)) a.face("sleepy", 600);
      if (on(NOD.again + 0.6)) { a.face("asleep", 1150); sound.purr(); }
      if (on(NOD.trips)) { a.face("open", 480); a.boing(-0.12); sound.twang(1); haptic("click"); dust("L", 5, 0.5); }
      if (on(NOD.waves)) { a.face("smile", 1100); sound.heart(2); }
    } else if (clip === WELCOME.clip) {
      if (on(0.05)) a.face("calm", 560);
      if (on(WELCOME.hm)) a.face("open", 260);
      if (on(WELCOME.you)) { a.face("wow", 480); a.boing(0.22); sound.notice(); haptic("click"); }
      WELCOME.leaps.forEach((t, i) => { if (on(t)) { sound.boing(3 + i * 2); a.face("laugh", 800); } });
      WELCOME.lands.forEach((t) => { if (on(t)) { a.boing(-0.2); sound.thump(0.4); haptic("heavy"); dust(null, 14, 1); } });
      if (on(WELCOME.arms)) { a.face("thrilled", 1450); sound.cheer(); burst.current?.("confetti", a.top(v), 18, 1.1); }
      if (on(WELCOME.hugs)) { a.face("love", 1700); sound.purr(); if (a.paw("L", l) && a.paw("R", r)) burst.current?.("heart", v.copy(l).lerp(r, 0.5).add(w.set(0, 0.3, 0.2)), 12, 0.9); }
    } else if (clip === KNOCK.clip) {
      if (on(0.1)) a.face("munch", 1300);
      if (on(KNOCK.peeps)) a.face("open", 700);
      KNOCK.taps.forEach((t, i) => { if (on(t)) { a.face(i > 1 ? "smile" : "open", 700); sound.knock(i); haptic("click"); if (a.paw("R", r)) tap.current?.(r); } });
      if (on(KNOCK.waits)) a.face("calm", 600);
      if (on(KNOCK.waves)) { a.face("happy", 1300); sound.heart(3); }
    } else if (clip === BREATHE.clip) {
      if (on(0.05)) { a.face("smug", 3900); sound.breath("in"); }
      if (on(BREATHE.in)) { a.face("blink", 5600); sound.breath("out"); }
    } else if (clip === SIP.clip) {
      if (on(0.1)) a.face("open", 700);
      if (on(SIP.has)) { sound.clank(); a.face("smile", 380); }
      if (on(SIP.tips)) { a.face("munch", 1750); sound.sip(); }
      SIP.gulps.forEach((t, i) => { if (on(t)) sound.gulp(i); });
      if (on(SIP.ahh)) { a.face("love", 760); sound.ah(3); }
      SIP.hics.forEach((t, i) => { if (on(t)) { a.face("wow", 380); a.boing(0.16); sound.hic(); haptic("tick"); puff.current?.(a.mouth(v), { count: 3, size: 0.08, power: 0.4, up: 0.9, life: 0.9, fall: -0.4, spread: 0.05 }); if (!i) setTimeout(() => actor.current?.face("open", 420), 390); } });
      if (on(SIP.laughs)) { a.face("laugh", 800); sound.giggle(); }
      if (on(SIP.puts)) sound.clank();
    } else if (clip === MOONCUP.clip) {
      if (on(MOONCUP.sees)) a.face("open", 700);
      if (on(MOONCUP.reaches)) { a.face("munch", 900); sound.ah(0); }
      if (on(MOONCUP.has)) { a.face("wow", 950); sound.moon(); haptic("click"); if (a.paw("L", l) && a.paw("R", r)) burst.current?.("star", l.lerp(r, 0.5), 8, 0.6); }
      if (on(MOONCUP.down)) a.face("love", 1600);
      if (on(MOONCUP.up)) a.face("smile", 600);
      if (on(MOONCUP.goes)) { a.face("open", 900); sound.moon(); }
      if (on(MOONCUP.bye)) a.face("happy", 900);
    } else if (clip === CANTWAIT.clip) {
      if (on(0.1)) a.face("munch", 1000);
      if (on(1.1)) a.face("thrilled", 900);
      CANTWAIT.bounces.forEach((t, i) => { if (on(t)) { sound.boing(i); if (i % 2) dust(null, 4, 0.5); } });
      if (on(CANTWAIT.looks)) a.face("open", 700);
      if (on(CANTWAIT.holds)) a.face("munch", 200);
      if (on(CANTWAIT.rips)) { sound.tear(); haptic("click"); a.face("wow", 700); st.torn = true; }
      if (on(CANTWAIT.flings)) { st.fling = time.value; if (a.paw("L", l)) st.from.copy(l); sound.swish(); burst.current?.("confetti", l, soul === "waittoday" ? 30 : 12, 1.1); a.face("laugh", 1500); }
      if (on(CANTWAIT.dances)) sound.cheer();
      if (on(CANTWAIT.dances + 0.8)) a.face("thrilled", 1300);
    } else if (clip === WISH.clip) {
      if (on(0.12)) { star.current?.(); sound.shoot(); }
      if (on(WISH.spots)) a.face("wow", 1500);
      if (on(WISH.folds - 0.15)) { a.face("smug", 1700); sound.wish(); }
      if (on(WISH.eee)) { a.face("thrilled", 1300); sound.giggle(); a.boing(0.08); }
    } else if (clip === HUM.clip) {
      HUM.notes.forEach((t, i) => { if (on(t)) { sound.hum(i); if (i % 2) burst.current?.("note", a.top(v), 1, 0.35); } });
      if (on(0.3)) a.face("smug", 2800);
      if (on(HUM.twirls)) a.face("laugh", 1100);
      if (on(HUM.oh)) a.face("open", 400);
      if (on(HUM.shy)) a.face("happy", 900);
    } else if (clip === PLOP.clip) {
      if (on(PLOP.bump)) { a.face("wince", 260); sound.thump(0.25); haptic("tick"); dust(null, 6, 0.5); }
      if (on(PLOP.leans)) a.face("smug", 2500);
      PLOP.pats.forEach((t) => { if (on(t)) { a.face("smile", 1000); sound.rustle(); } });
      if (on(PLOP.lands)) { sound.boing(1); a.face("happy", 700); }
    } else if (clip === CHEER && (on(1.2) || on(3.4))) burst.current?.("heart", a.top(v), 8, 1);
  };

  useFrame(({ clock }, delta) => {
    const d = Math.min(delta, 0.05), a = actor.current, now = (time.value = clock.elapsedTime), c = st.on ? st.now : "", t = st.at;
    if (since.value > 1e5) since.value = now + 0.5;
    gust.value += ((at.gust ?? 0) * (0.8 + 0.25 * Math.sin(now * 0.7) + 0.15 * Math.sin(now * 1.9)) * (quiet ? 0.4 : 1) - gust.value) * Math.min(1, d * 3);
    if (!a || !a.paw("L", l) || !a.paw("R", r)) return;
    const s = a.size(), half = Math.min(1.05, a.half()), mid = w.copy(l).lerp(r, 0.5), show = tucked ? 0 : 1;

    // Something to drink: in its paws, up to its mouth, and back on the stump.
    const side = Math.max(0.8 * s, half * 0.7 + 0.24);
    if (stand.current) { stand.current.position.set(side, 0, 0.02); stand.current.scale.setScalar(company ? 0.0001 : s * show || 0.0001); }
    if (cup.current) {
      const g = cup.current, water = g.getObjectByName("water");
      let held = 1, tip = 0, near = 0, left = 1;
      if (set === "nook") { near = c === COCOA.clip ? ramp(t, 0.1, 0.5) * 0.35 * (1 - ramp(t, 0.7, 0.9)) + ramp(t, COCOA.sips - 0.25, COCOA.sips + 0.1) * (1 - ramp(t, COCOA.sipped, COCOA.sipped + 0.35)) : 0; tip = near > 0.4 ? near : 0; }
      else {
        const on = c === SIP.clip;
        held = on ? ramp(t, SIP.takes, SIP.has - 0.05) * (1 - ramp(t, SIP.puts - 0.35, SIP.puts)) : 0;
        near = on ? ramp(t, SIP.tips - 0.2, SIP.tips + 0.15) * (1 - ramp(t, SIP.ahh - 0.25, SIP.ahh)) : 0;
        left = st.left = on ? 1 - ramp(t, SIP.gulps[0], SIP.gulps[3] + 0.1) * 0.94 : Math.min(1, st.left + d * 0.3); // it fills again, for next time
        tip = near * (0.45 + (1 - left) * 1.05);
      }
      const paws = set === "nook" ? v.copy(c === COCOA.clip && t > COCOA.sipped + 0.7 && t < COCOA.back ? r : mid) : v.copy(mid);
      if (set === "nook" && c === COCOA.clip) paws.lerp(mid, 1 - ramp(t, COCOA.sipped + 0.8, COCOA.sipped + 1.2) * (1 - ramp(t, COCOA.back - 0.4, COCOA.back))); // one paw keeps hold of it while the other pats
      paws.z += 0.13 * s;
      paws.y += set === "nook" ? -0.07 * s : 0.02;
      if (near > 0) { a.mouth(l); l.y = set === "nook" ? l.y - 0.2 * s : Math.max(l.y - 0.1 * s, paws.y); l.z += 0.03; paws.lerp(l, near); }
      g.position.set(side, 0.43 * s, 0.02).lerp(paws, held);
      g.position.y += Math.sin(held * Math.PI) * 0.1;
      g.rotation.set(-tip, 0, Math.sin(now * 1.3) * 0.02 * held);
      g.scale.setScalar(company && set !== "nook" ? 0.0001 : s * show || 0.0001);
      if (water) { water.scale.y = Math.max(0.03, left); water.rotation.x = tip * 0.35; }
      if (set === "nook") steaming(g.children[0], (now / 2.6) % 1);
    }
    if (seat.current) { seat.current.position.set(Math.max(0.9 * s, half * 0.8 + 0.34), 0, 0.12); seat.current.scale.y += (1 - seat.current.scale.y) * Math.min(1, d * 7); seat.current.visible = !company; }
    if (lamp.current) lamp.current.position.set(-Math.max(0.78 * s, half * 0.75 + 0.2), 0.36, 0.24);

    // Out of breath: you can hear it, and now and then a drop comes off its brow.
    if (soul === "ranhard" && !tucked && holding) {
      const n = Math.floor(now * 3);
      if (n !== st.breath && c !== HEART.clip) {
        st.breath = n;
        if (n % 24 < 14 || c === FLOP.clip) sound.pant(n % 2 === 0);
        if (n % 3 === 0 && !(c === FLOP.clip && t > FLOP.dizzy && t < FLOP.brow)) { a.top(v); sweat.current?.(l.set((n % 2 ? 0.34 : -0.34) * s, v.y - 0.32 * s, 0.36 * s), { count: 3, size: 0.13, power: 0.55, up: 0.8, life: 0.8, fall: 3.4, spread: 0.04 }); }
      }
    }

    // The weights: on the grass, in its paws, and back on the grass rather suddenly.
    if (bar.current) {
      const g = bar.current, on = c === LIFT.clip, held = on && t < LIFT.lets ? ramp(t, LIFT.heaves + 0.05, LIFT.up) : 0, tug = on ? LIFT.tugs.reduce((k, u) => k + ramp(t, u, u + 0.15) * (1 - ramp(t, u + 0.2, u + 0.36)), 0) : 0;
      const rest = v.set(0, BAR.up * s, BAR.out * s), fell = on ? t - LIFT.lets : -1;
      if (held > 0 || fell < 0) {
        a.paw("L", l); a.paw("R", r); mid.copy(l).lerp(r, 0.5);
        g.position.copy(rest).lerp(l.set(mid.x, Math.max(mid.y, BAR.up * s), Math.max(mid.z + 0.2 * s, BAR.out * s)), held);
        g.position.y += tug * 0.012;
        a.paw("L", l);
        g.rotation.set(0, 0, Math.sin(now * 46) * 0.018 * tug + (held > 0.5 ? Math.max(-0.12, Math.min(0.12, (l.y - r.y) * 0.8)) : 0));
        st.held.copy(g.position);
      } else {
        const long = LIFT.lands - LIFT.lets, u = Math.min(1, fell / long), after = Math.max(0, fell - long), hop = after < 0.26 ? Math.sin((after / 0.26) * Math.PI) * 0.07 * s : 0;
        g.position.copy(st.held).lerp(rest, u); g.position.y = st.held.y + (rest.y - st.held.y) * u * u + hop;
        g.rotation.z *= 1 - Math.min(1, d * 14);
      }
      g.scale.setScalar(s * show * (company ? 0.82 : 1) || 0.0001);
    }
    // Whichever weights it wants come out with a hop, and the last ones are put away.
    if (things.bar) {
      for (const k of ["bar", "nuts", "bell"] as const) st.out[k] += ((st.kit === k ? 1 : 0) - st.out[k]) * Math.min(1, d * (st.kit === k ? 9 : 16));
      const pop = (k: Kit) => (st.out[k] < 0.02 ? 0.0001 : st.out[k] * (1 + 0.5 * Math.sin(st.out[k] * Math.PI) * (st.kit === k ? 1 : 0)) * s * show * (company ? 0.82 : 1) || 0.0001);
      if (bar.current) bar.current.scale.multiplyScalar(pop("bar") / (s * show * (company ? 0.82 : 1) || 1));
      const lifts = c === CURL.clip ? ramp(t, CURL.grips, CURL.grips + 0.14) * (1 - ramp(t, CURL.puts - 0.1, CURL.puts)) : 0;
      nuts.current.forEach((g, i) => {
        if (!g || !a.paw(i ? "R" : "L", l)) return;
        const k = i ? -1 : 1, up = ramp(l.y, 0.42 * s, 0.85 * s);
        g.position.set(k * NUTS.x * s, NUTS.up * s, NUTS.out * s).lerp(v.set(l.x + k * 0.05 * s, l.y - 0.015 * s, l.z + 0.09 * s), lifts);
        g.rotation.set(0, k * (0.35 + lifts * (0.75 - up * 0.75)), k * lifts * 0.1);
        g.scale.setScalar(pop("nuts") * NUTS.long);
      });
      if (bell.current) {
        const g = bell.current, on = c === KETTLE.clip, has = on ? ramp(t, KETTLE.grips, KETTLE.lifts) * (1 - ramp(t, KETTLE.lands - 0.12, KETTLE.lands)) : 0, a0 = on ? swungAt(t) : 0;
        // It hangs from its paws, and swings away from the body whichever way that is facing.
        const grip = BELL.tall * KETTLE_GRIP * s, way = has > 0 && Math.hypot(mid.x, mid.z) > 0.03 ? Math.atan2(mid.x, mid.z) : 0;
        mid.y -= 0.02 * s; mid.x += Math.sin(way) * 0.1 * s; mid.z += Math.cos(way) * 0.1 * s;
        g.position.set(0, BELL.up * s, BELL.out * s).lerp(v.set(mid.x + Math.sin(a0) * Math.sin(way) * grip, mid.y - Math.cos(a0) * grip, mid.z + Math.sin(a0) * Math.cos(way) * grip), has);
        g.position.y = Math.max(g.position.y, BELL.up * s); // never through the grass, however low it crouches
        g.rotation.set(-a0 * has, way * has, 0, "YXZ");
        g.scale.setScalar(pop("bell") * BELL.tall);
      }
    }
    if (rug.current) rug.current.scale.setScalar(s * show || 0.0001);

    // The moon, borrowed.
    if (moon.current) {
      const on = c === MOONCUP.clip, comes = on ? ramp(t, MOONCUP.reaches, MOONCUP.has) : 0, goes = on ? ramp(t, MOONCUP.goes, MOONCUP.bye + 0.3) : 0, here = comes * (1 - goes), g = moon.current;
      const sky = v.set(1.25, 3.15, -1.2);
      if (goes === 0) {
        g.position.copy(sky).lerp(l.copy(mid).add(st.off.set(0, (Math.sin(now * 2) * 0.015 - 0.1 * ramp(t, MOONCUP.has, MOONCUP.down) * (1 - ramp(t, MOONCUP.up, MOONCUP.goes))) * s, 0.24 * s)), comes);
        st.from.copy(g.position);
      } else { g.position.copy(st.from).lerp(sky, goes); g.position.x += Math.sin(goes * 5) * 0.16; }
      g.scale.setScalar(Math.max(0.0001, 0.2 * s * Math.min(1, here * 3) * (1 - goes * 0.55)));
      if (glow.current) { glow.current.position.copy(g.position).add(l.set(0, 0.1, 0.4)); glow.current.intensity = here * 0.42; }
    }

    // Today, coming off the calendar.
    if (post.current) {
      const x = company ? -Math.max(0.95 * s, half * 0.7 + 0.35) : Math.max(0.86 * s, half * 0.7 + 0.3), page = post.current.getObjectByName("page") as Mesh, hook = post.current.getObjectByName("hook")!;
      post.current.position.set(x, 0, -0.06);
      post.current.rotation.y = company ? 0.2 : -0.22;
      post.current.scale.setScalar(s * show || 0.0001);
      if (c === CANTWAIT.clip && t < CANTWAIT.rips) st.torn = false;
      const lift = c === CANTWAIT.clip ? ramp(t, CANTWAIT.holds, CANTWAIT.rips) * 0.5 : 0, flew = st.torn ? now - st.fling : 0;
      page.position.set(0, 0.25, 0.047); page.rotation.set(-lift - Math.max(0, Math.sin(now * 0.8)) * 0.03, 0, 0); page.scale.setScalar(1);
      if (st.torn) {
        if (st.fling < 0 || c === CANTWAIT.clip && t < CANTWAIT.flings) { a.paw("L", l); hook.worldToLocal(l); page.position.set(l.x, l.y + 0.12, l.z + 0.12); page.rotation.set(-0.4, 0, 0.5); }
        else { hook.worldToLocal(l.copy(st.from).add(v.set(0.2 + Math.sin(flew * 2.3) * 0.32 + flew * 0.35, flew * 1.25 - flew * flew * 0.16, -flew * 0.5))); page.position.copy(l); page.rotation.set(flew * 2.6, flew * 1.7, flew * 1.1); page.scale.setScalar(Math.max(0.0001, Math.min(1, 3.2 - flew))); if (flew > 6) { st.torn = false; st.fling = -1; page.scale.setScalar(0.0001); } }
      }
    }

    // A breath to follow.
    const breathes = c === BREATHE.clip;
    full.value += ((breathes ? breathAt(t) : 0) - full.value) * Math.min(1, d * (breathes ? 12 : 2));
    lit.value += ((breathes ? 1 : 0) - lit.value) * Math.min(1, d * 1.6);

    // The station going over: steady, bright, and gone in half a minute.
    st.eyes.now = false;
    if (passing.current) {
      const u = (now % 26) / 15, p = passing.current;
      p.visible = u < 1;
      p.position.set(-15 + u * 30, 9.2 + Math.sin(u * Math.PI) * 4.6, -29);
      (p.material as MeshBasicMaterial).opacity = Math.min(1, u * 8, (1 - u) * 8);
      if (u < 1) { st.eyes.at.set(p.position.x * 0.2, dark ? 1.2 : 2.4, 3); st.eyes.now = !st.on && !tucked && holding; }
    }
    if (set === "ground" && !at.hush && !quiet && (st.quake -= d) < 0) { // only a shiver
      st.quake = 9 + ((st.turn * 31) % 7);
      a.wriggle(0.5); a.face("open", 900); sound.groan(0.2); haptic("tick"); gust.value += 0.25;
      for (const x of [-0.7, 0.1, 0.8]) puff.current?.(v.set(x, 0.03, 0.35), { count: 5, size: 0.09, power: 0.4, up: 0.5, life: 0.7, fall: 2, spread: 0.25 });
    }
    const f = fly.current;
    f.to.set(Math.sin(now * 0.55) * 1.15, 1.75 + Math.sin(now * 0.9) * 0.3, 0.3 + Math.cos(now * 0.5) * 0.4);
    sees.current = passing.current ? st.eyes : set === "flowers" && !st.on ? { at: st.eyes.at.copy(f.to) } : null;

    if (free && !st.on && !a.acting() && (st.wait -= d) < 0 && (st.queue.length || is.then.length)) {
      const then = able(is.then), next = able(st.queue.splice(0, 1))[0] ?? then[st.turn++ % then.length] ?? WAVES;
      st.wait = st.queue.length ? 0.2 : 7 + ((st.turn * 37) % 6);
      play(next);
    }
  });

  const fair = !dark && !at.hush, soft = set === "nook" || set === "drowsy" || soul === "seaflat" || soul === "groundstill" || at.hush;
  return (
    <>
      {dark ? <Starry ref={star} time={time} when={phase === "evening" ? "evening" : "night"} round={at.moon} big={at.moon !== undefined ? 1.35 : at.lights ? 0.0001 : 1} onSky={is.stance === GAZE.clip ? () => free && play(WISH) : undefined} />
        : set === "wind" && (at.gust ?? 0) > 0.3 ? <Windy phase={phase} time={time} gust={gust} calm={quiet} /> : <Sunny phase={phase} time={time} calm={quiet || soft} beams={soft ? 0.4 : 1} />}
      {at.lights && <Aurora time={time} much={at.lights} />}
      {at.lights && <pointLight position={[0, 3, 1.5]} color="#7dffc4" intensity={1.6 * at.lights} distance={7} decay={1.2} />}
      {soft && <Mist time={time} colour={dark ? "#7f92cf" : phase === "day" || phase === "morning" ? "#f0eef6" : "#ffdfe0"} thick={0.5} />}
      {set === "trail" && <Trail time={time} from={since} much={soul === "steps" ? 0.55 : 1} />}
      {(set === "awake" || set === "flowers") && !dark && <Blooms time={time} count={set === "awake" ? 24 : 38} />}
      {(soul === "manysteps" || soul === "waittoday" || soul === "loveroaring" || soul === "battlewinning") && <Drift what="gold" time={time} gust={gust} lit="#ffffff" calm={quiet || dark} />}
      {!empty && <>
        {things.stump && <group ref={stand}><primitive object={things.stump} /></group>}
        {things.drink && <group ref={cup}><primitive object={things.drink} /></group>}
        {things.bar && <group ref={bar} onPointerDown={asked(LIFT)}><primitive object={things.bar} /><mesh visible={false}><boxGeometry args={[1.9, 0.46, 0.46]} /></mesh></group>}
        {[things.nutL, things.nutR].map((o, i) => o && <group key={i} ref={(g) => { nuts.current[i] = g; }} onPointerDown={asked(CURL)}><primitive object={o} /></group>)}
        {things.bell && <group ref={bell} onPointerDown={asked(KETTLE)}><primitive object={things.bell} /></group>}
        {things.mat && <group ref={rug} onPointerDown={asked(LIMBER)}><primitive object={things.mat} /><mesh visible={false} position={[0, 0.04, 0.1]}><boxGeometry args={[1.7, 0.08, 1.1]} /></mesh></group>}
        {things.cushion && <group ref={seat} onPointerDown={asked(COCOA)}><primitive object={things.cushion} /></group>}
        {things.lantern && <group ref={lamp}><primitive object={things.lantern} /><pointLight color="#ffd08a" intensity={dark ? 1.5 : 0.5} distance={3.4} decay={1.3} position={[0.1, 0, 0.35]} /></group>}
        {things.calendar && <group ref={post}><primitive object={things.calendar} /><mesh position={[0, 0.72, 0.1]} visible={false} onPointerDown={asked(CANTWAIT)}><boxGeometry args={[0.6, 0.7, 0.2]} /></mesh></group>}
        {things.stump && !company && <mesh position={[0.85, 0.4, 0.1]} visible={false} onPointerDown={asked(SIP)}><sphereGeometry args={[0.28, 8, 6]} /></mesh>}
        {at.moon !== undefined && <group ref={moon} scale={0.0001}><LittleMoon time={time} round={at.moon} /></group>}
        <pointLight ref={glow} color="#ffe9b8" intensity={0} distance={2.6} decay={1.3} />
      </>}
      {[...is.first, ...is.then].includes(BREATHE) && <Breath time={time} full={full} on={lit} />}
      {(set === "glass" || [...is.first, ...is.then].includes(HEART)) && <Taps ref={tap} time={time} wide={set === "glass" ? 1 : 0.4} />}
      {set === "station" && <mesh ref={passing} raycast={() => null}><circleGeometry args={[0.2, 20]} /><meshBasicMaterial color={dark ? "#fffbe6" : "#ffffff"} transparent toneMapped={false} fog={false} blending={dark ? AdditiveBlending : 1} /></mesh>}
      {set === "flowers" && fair && <Butterfly flight={fly} colours={["#ff9ac0", "#ffe0ee", "#a8456b"]} size={0.14} time={time} seed={0.3} />}
      <Puffs ref={sweat} colour="#9fe0ff" opacity={0.9} />
      <Puffs ref={puff} colour={set === "nook" ? "#ffffff" : dark ? "#8a7a86" : "#d8bf9c"} opacity={0.6} />
    </>
  );
}
