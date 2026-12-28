/** Your team, as a small old ground your Finiboo goes to: a football pitch, a gridiron, a basketball court, a ballpark or a rink. The
 *  scoreboard is the real score, the pennants are the last few games, and the terrace fills with the others as the game gets near.
 *  Between games it sits down and knits. Tap the ball and it kicks it, throws it, shoots it or hits it, tap the crowd and a wave goes round, tap the scoreboard and it has another look. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type PointLight, Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { Board, Pennants } from "../../../src/components/three/football/Board";
import { Crowd, type Stir } from "../../../src/components/three/football/Crowd";
import { type Football, type Game, GROUNDS, litBy, swing } from "../../../src/components/three/football/days";
import { HOOP, NET } from "../../../src/components/three/football/Field";
import { Scarf, type Wool } from "../../../src/components/three/football/Scarf";
import type { Sport } from "../../../src/components/three/football/sports";
import { Drift, type Drifting } from "../../../src/components/three/money/Drift";
import { Fireworks } from "../../../src/components/three/money/Sky";
import { Mist, type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { Starry } from "../../../src/components/three/weather/Starry";
import { Sunny } from "../../../src/components/three/weather/Sunny";
import { firstThirty } from "../../../src/game/run/roster";
import { isDark } from "../../../src/lib/dayparts";
import type { ActorApi } from "./Actor";
import { APPLAUD, BORED, CANTLOOK, CHEER, COUGH, CROSS, DROWSY, FRET, GIGGLE, HELLO, HOPELESS, KICK, KNIT, MOOD_CLIP, SCARF, SHOOT, SLAP, SURPRISE, SWING, THROW, TILTS, TWIRL, WAVE, WINDMILL, YAWN } from "./clips";
import { calm, type Life, passed } from "./life";
import type { FaceName } from "./models";
import { haptic } from "./native";
import { GEAR } from "./gear";
import { type Air, ambience, sound } from "./sound";

type Play = { clip: string; secs?: number };
const SINGS: Play = SCARF, WHIRLS: Play = WINDMILL, KICKS: Play = KICK, HIDES: Play = CANTLOOK, CLAPS: Play = APPLAUD, CHEERS: Play = { clip: CHEER }, WAVES: Play = { clip: WAVE }, JUMPS: Play = { clip: GIGGLE, secs: 5.6 };
type Living = {
  /** How it stands. */ stance: string;
  /** What it does the moment it knows, and then every so often. */ first: Play[]; then: Play[];
  /** Its face as it finds out, and the one after. */ sees: [FaceName, FaceName];
  /** Seconds between things. */ rest: number; drift?: Drifting; air: Air;
};
export const PLAYING: Record<Football, Living> = {
  matchday: { stance: MOOD_CLIP.happy, first: [JUMPS], then: [SINGS, KICKS, WAVES, SINGS], sees: ["wow", "thrilled"], rest: 6, air: "terrace" },
  playing: { stance: SCARF.clip, first: [], then: [HIDES, JUMPS, FRET, HIDES, CHEERS], sees: ["open", "happy"], rest: 6, air: "match" },
  bigwin: { stance: MOOD_CLIP.thrilled, first: [{ clip: SURPRISE, secs: 2.6 }, WHIRLS], then: [SINGS, WHIRLS, TWIRL, CHEERS], sees: ["wow", "thrilled"], rest: 4, drift: "tape", air: "match" },
  win: { stance: MOOD_CLIP.happy, first: [WHIRLS], then: [SINGS, KICKS, CHEERS, WAVES], sees: ["wow", "thrilled"], rest: 6, air: "match" },
  draw: { stance: TILTS, first: [BORED], then: [CLAPS, KICKS, FRET, SINGS], sees: ["open", "calm"], rest: 8, air: "terrace" },
  loss: { stance: MOOD_CLIP.sad, first: [HIDES], then: [CLAPS, COUGH, SINGS, KICKS], sees: ["open", "sad"], rest: 8, air: "after" },
  bigloss: { stance: HOPELESS, first: [HIDES], then: [CLAPS, CROSS, SINGS], sees: ["open", "poorly"], rest: 8, drift: "tape", air: "after" },
  match: { stance: KNIT.clip, first: [], then: [KICKS, HELLO], sees: ["open", "smile"], rest: 17, air: "sun" },
  rest: { stance: DROWSY, first: [YAWN], then: [KICKS, BORED, KICKS, YAWN], sees: ["calm", "sleepy"], rest: 9, drift: "seeds", air: "sun" },
};
/** Losing, and there is still time. It stops singing, and mostly can't look. */
const BEHIND: Living = { stance: MOOD_CLIP.sad, first: [], then: [HIDES, FRET, CLAPS, HIDES, BORED], sees: ["open", "sad"], rest: 6, air: "match" };
export const behind = (g: Pick<Game, "kind" | "score">) => g.kind === "playing" && !!g.score && g.score[0] < g.score[1];
export const livingAs = (g: Pick<Game, "kind" | "score">): Living => (behind(g) ? BEHIND : PLAYING[g.kind]);
const GOOD = (k: Football) => k === "bigwin" || k === "win", BAD = (k: Football) => k === "loss" || k === "bigloss", OVER = (k: Football) => GOOD(k) || BAD(k) || k === "draw";
/** The faces an old move wears as it goes along. The new ones have beats of their own, below. */
const FACES: Record<string, [at: number, face: FaceName, ms: number, also?: () => void][]> = {
  [SURPRISE]: [[0.1, "wow", 2400]],
  [CHEER]: [[0.1, "thrilled", 2600, () => sound.cheer()], [2.8, "laugh", 2400, () => sound.giggle()], [5.2, "love", 1800]],
  [GIGGLE]: [[0.2, "laugh", 2500, () => sound.giggle()], [3, "thrilled", 2500]],
  [WAVE]: [[0.2, "happy", 2500], [3, "love", 1600, () => sound.heart(3)]],
  [HELLO.clip]: [[0.2, "smile", 3000], [3.4, "happy", 2400]],
  [YAWN.clip]: [[0.2, "sleepy", 1500], [2, "open", 1600, () => sound.sigh()], [3.8, "sleepy", 3000]],
  [COUGH.clip]: [[0.2, "sad", 1700], [2, "munch", 900], [3, "sad", 2700, () => sound.sigh()]],
  [FRET.clip]: [[0.1, "open", 1300], [1.5, "poorly", 2200], [3.9, "open", 1000], [5, "sad", 1500]],
  [CROSS.clip]: [[0.1, "cross", 2600], [2.8, "fierce", 2000], [4.9, "sad", 1500, () => sound.sigh()]],
  [TWIRL.clip]: [[0.2, "thrilled", 2200], [2.4, "laugh", 2100, () => sound.cheer()], [4.6, "love", 1600], [6.3, "thrilled", 1500]],
};
/** What it does with the ball. */
const OWN: Record<Sport, Play & { clip: string }> = { soccer: KICK, gridiron: THROW, basketball: SHOOT, baseball: SWING, hockey: SLAP };
/** Which way a bat or a stick points as the move goes along, up from the paws. The last number: 0 held between both paws, 1 in the right one. */
type Aim = [at: number, x: number, y: number, z: number, one: number];
const AIMS: Partial<Record<Sport, Aim[]>> = {
  baseball: [[0, -0.7, 0.3, 0.5, 1], [0.4, -0.3, 0.9, -0.22, 1], [1.13, -0.3, 0.9, -0.22, 1], [1.3, -0.66, 0.62, -0.4, 0.8], [SWING.hits, -0.6, 0.06, 0.8, 0.4], [1.57, 0.7, 0.1, 0.7, 0.2], [SWING.over, 0.86, 0.5, -0.3, 0.3], [2.0, 0.86, 0.5, -0.1, 0.3], [2.2, 0.3, -0.2, 0.93, 0.7], [2.4, -0.86, -0.1, 0.45, 1], [3.4, -0.86, -0.1, 0.45, 1], [4.13, -0.8, 0, 0.5, 1]],
  hockey: [[0, -0.5, -0.8, 0.5, 0], [0.4, -0.56, -0.62, 0.52, 0], [0.93, -0.56, -0.62, 0.52, 0], [SLAP.back, 0.86, 0.42, 0.25, 0], [SLAP.hits, -0.5, -0.66, 0.56, 0], [SLAP.over, -0.86, 0.36, -0.3, 0], [2.13, -0.8, 0.1, -0.2, 0.3], [SLAP.yes, 0.12, 1, 0.1, 1], [3.27, 0.05, 1, 0.1, 1], [4.07, -0.6, -0.5, 0.5, 0]],
};
/** Where the bat meets the ball. */
const PLATE = new Vector3(-0.5, 0.62, 0.86), aim = new Vector3(), grip = new Vector3(), up = new Vector3(0, 1, 0);
const SPOT = new Vector3(-0.34, 0.17, 0.56), v = new Vector3(), BOARD = new Vector3(1.3, 2.7, -4);
const ramp = (t: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

export function FootballLife(life: Life & { game: Game; fini: number; guest: number; gust: Gust; /** Nobody is here: it is being photographed for the widget, which is about any team. */ empty?: boolean; onSeen: (seen: boolean) => void }) {
  const { actor, phase, holding, tucked, still, living, burst, sees, game, fini, guest, gust, empty, onSeen } = life, k = game.kind, is = livingAs(game), ground = GROUNDS[k], dark = isDark(phase), lit = litBy(k, phase), { colours } = game;
  const sport = game.sport ?? "soccer", own = OWN[sport], gear = GEAR[sport], tool = useRef<Group>(null);
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), show = useMemo(() => ({ value: 1e6 }), []), puff = useRef<PuffApi>(null), glow = useRef<PointLight>(null), ballAt = useRef<Group>(null);
  const who = useMemo(() => (empty ? [] : firstThirty).map((f, i) => ({ id: f.tokenId, i })).filter((f) => f.id !== fini && f.id !== guest).sort((a, b) => ((a.i * 7) % 30) - ((b.i * 7) % 30)).map((f) => f.i), [fini, guest, empty]);
  const [ball, stick] = useMemo(() => [gear.ball(), gear.tool?.()], [gear]);
  useEffect(() => () => { for (const x of [ball, stick]) x?.traverse((o) => { const m = o as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }); }, [ball, stick]);
  const stir = useRef<Stir>({ wave: -99, leap: 0 }), wool = useRef<Wool>({ how: "", left: new Vector3(-0.4, 0.7, 0), right: new Vector3(0.4, 0.7, 0), angle: 0, long: 0.3 });
  const st = useRef({ age: 0, told: false, wait: 5, on: false, queue: [] as Play[], turn: 0, now: "", at: 0, eyes: { at: new Vector3(), now: false }, ball: -1, from: new Vector3(), spin: 0, bounced: 0, hands: 0, size: 0 }).current;
  const over = OVER(k), shownUp = useRef(false);
  useEffect(() => ambience(is.air === "sun" && dark ? "stars" : is.air), [is, dark]);

  const free = holding && !still && !quiet;
  const play = useCallback((p: Play) => {
    const a = actor.current;
    if (!a || st.on) return;
    st.on = true;
    void a.act(p.clip, 1, p.secs).then(() => { st.on = false; st.now = ""; });
  }, [actor, st]);

  // Something new on the board. A moment to look up at it, and then it knows.
  const news = `${k} ${game.foe} ${k === "playing" ? "" : game.score?.join()} ${game.kick}`;
  useEffect(() => { onSeen(false); shownUp.current = false; Object.assign(st, { age: 0, told: false, queue: [], turn: 0, wait: 7 }); }, [news, st, onSeen]);
  // A goal, while it is on: it looks up, and then it knows that too.
  const was = useRef<Game | null>(null), goal = useRef<-1 | 0 | 1>(0);
  useEffect(() => { const by = swing(was.current, game); was.current = game; if (by) { goal.current = by; onSeen(false); Object.assign(st, { age: 0, told: false, queue: [] }); } }, [game, st, onSeen]);
  const lands = (a: ActorApi) => {
    st.told = shownUp.current = true;
    onSeen(true);
    const by = goal.current;
    goal.current = 0;
    if (by && k === "playing") {
      st.queue = by > 0 ? [WHIRLS] : [HIDES];
      st.wait = 0.9;
      a.face(by > 0 ? "wow" : "open", 1100);
      setTimeout(() => { if (st.told) actor.current?.face(by > 0 ? "thrilled" : "sad", 2200); }, 1150);
      if (by > 0) { show.value = time.value + 0.9; stir.current.leap = 1.3; sound.roar(0.9); a.boing(0.3); burst.current?.("confetti", v.set(0, 2.4, -0.6), 24, 1.6); }
      else { sound.groan(); a.boing(-0.16); }
      haptic("heavy");
      return;
    }
    st.queue = [...is.first];
    st.wait = BAD(k) ? 1.8 : OVER(k) ? 0.9 : 1.4;
    a.face(is.sees[0], 1100);
    setTimeout(() => { if (st.told) actor.current?.face(is.sees[1], 2200); }, 1150);
    if (GOOD(k)) { show.value = time.value + 0.9; stir.current.leap = k === "bigwin" ? 1.6 : 1; sound.roar(k === "bigwin" ? 1 : 0.6); a.boing(0.3); burst.current?.("confetti", v.set(0, 2.4, -0.6), k === "bigwin" ? 40 : 16, 1.6); }
    else if (BAD(k)) { sound.groan(); a.boing(-0.16); }
    else if (k === "draw") sound.groan(0.4);
    else if (k === "playing") { sound.whistle(); stir.current.leap = 0.7; }
    else if (k === "matchday") { sound.chant(); a.boing(0.2); }
    haptic(OVER(k) ? "heavy" : "click");
  };
  const flipped = useCallback(() => { sound.flip(); haptic("tick"); }, []);
  const lookUp = useCallback(() => { sound.tap(); st.eyes.at.copy(BOARD); st.hands = 1.8; if (!st.on) actor.current?.face("open", 1400); }, [actor, st]);
  const kicked = () => { if (free && !st.on && st.told && st.ball < 0) play(own); else sound.tap(); };
  const wave = () => { stir.current.wave = time.value; sound.roar(0.25); haptic("click"); if (!st.on) { actor.current?.face("laugh", 1600); actor.current?.boing(0.2); } };

  const flies = () => { st.ball = 0; st.bounced = 0; st.from.copy(ballAt.current!.position); };

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to), glum = BAD(k) || behind(game);
    if (!a) return;
    st.now = clip;
    st.at = to;
    FACES[clip]?.forEach(([at, face, ms, also]) => { if (st.on && on(at)) { a.face(face, ms); also?.(); } });
    if (clip === CHEER && (on(1.2) || on(3.4))) burst.current?.("star", a.top(v), 6, 0.9);
    else if (clip === SCARF.clip) {
      SCARF.taps.forEach((t, i) => { if (on(t)) { sound.sing(i, glum); if (st.on || i % 2) a.boing(-0.05); } });
      if (on(SCARF.taps[0])) a.face(glum ? "calm" : "laugh", 1900);
      if (on(SCARF.long)) { a.face("open", 1200); sound.sing(6, glum); }
      if (on(SCARF.ends)) a.face(glum ? "smile" : "love", 700);
    } else if (clip === WINDMILL.clip) {
      if (on(0.1)) a.face("munch", 500);
      if (on(WINDMILL.starts)) { a.face("thrilled", 3300); sound.cheer(); stir.current.leap = Math.max(stir.current.leap, 0.9); }
      WINDMILL.lands.forEach((t, i) => { if (on(t)) { sound.swish(); a.boing(-0.13); if (i % 2) haptic("tick"); } });
      if (on(WINDMILL.yes)) { a.face("wow", 1300); sound.roar(0.5); burst.current?.("star", a.top(v), 9, 1); }
    } else if (clip === KICK.clip) {
      if (on(0.1)) a.face("open", 850);
      if (on(KICK.back)) a.face("munch", 260);
      if (on(KICK.thump)) { flies(); sound.thump(); haptic("heavy"); a.face("wow", 800); puff.current?.(st.from, { count: 8, size: 0.1, power: 0.8, up: 0.5, life: 0.6, fall: 2, spread: 0.1 }); }
      if (on(KICK.wobbles)) a.face("munch", 520);
      if (on(KICK.looks)) a.face("open", 1300);
      if (on(KICK.back2)) a.face("laugh", 1300);
    } else if (clip === SHOOT.clip) {
      if (on(0.1)) a.face("open", 900);
      if (on(SHOOT.bounce)) { sound.thump(0.6); a.boing(-0.06); haptic("tick"); }
      if (on(SHOOT.bounce + 0.2)) a.face("munch", 900);
      if (on(SHOOT.lets)) { flies(); sound.swish(); a.face("wow", 1000); }
      if (on(SHOOT.yes)) { a.face("thrilled", 1500); sound.cheer(); burst.current?.("star", a.top(v), 6, 0.9); }
    } else if (clip === THROW.clip) {
      if (on(0.1)) a.face("open", 800);
      if (on(THROW.back)) a.face("munch", 460);
      if (on(THROW.lets)) { flies(); sound.swish(); haptic("click"); a.face("wow", 800); }
      if (on(THROW.looks)) a.face("open", 900);
      if (on(THROW.looks + 0.95)) a.face("laugh", 1200);
    } else if (clip === SWING.clip) {
      if (on(0.1)) a.face("open", 400);
      if (on(SWING.ready)) a.face("munch", 1000);
      if (on(SWING.hits)) { flies(); sound.crack(); haptic("heavy"); a.face("wow", 900); stir.current.leap = Math.max(stir.current.leap, 0.6); puff.current?.(PLATE, { count: 7, size: 0.08, power: 1, up: 0.4, life: 0.4, fall: 1, spread: 0.05 }); }
      if (on(SWING.looks)) a.face("open", 900);
      if (on(SWING.looks + 0.85)) { a.face("laugh", 1300); sound.roar(0.25); }
    } else if (clip === SLAP.clip) {
      if (on(0.1)) a.face("munch", 1300);
      SLAP.taps.forEach((t) => { if (on(t)) sound.clack(0.35); });
      if (on(SLAP.hits)) { flies(); sound.clack(); haptic("heavy"); a.face("open", 800); puff.current?.(st.from, { count: 9, size: 0.07, power: 0.9, up: 0.7, life: 0.6, fall: 3, spread: 0.1 }); }
      if (on(SLAP.yes)) { a.face("thrilled", 1700); sound.cheer(); burst.current?.("star", a.top(v), 6, 0.9); }
    } else if (clip === CANTLOOK.clip) {
      if (on(0.05)) a.face("open", 330);
      if (on(CANTLOOK.hides)) { a.face("wince", 1800); sound.groan(0.25); }
      if (on(CANTLOOK.peeps)) a.face("open", 950);
      if (on(CANTLOOK.no)) { a.face("wince", 1150); a.boing(-0.1); }
      if (on(CANTLOOK.breath)) { a.face(glum ? "sad" : "poorly", 1200); sound.sigh(); }
    } else if (clip === APPLAUD.clip) {
      if (on(0.1)) { a.face(glum ? "sad" : "calm", 800); }
      if (on(APPLAUD.claps[0] - 0.2)) a.face("smile", 3000);
      APPLAUD.claps.forEach((t, i) => { if (on(t)) { sound.clap(); if (i > 3) sound.clap(0.6); } });
      if (on(APPLAUD.nods)) { a.face("love", 900); sound.heart(2); }
    } else if (clip === KNIT.clip) {
      if (on(0.05)) a.face("calm", 3000);
      KNIT.clicks.forEach((t, i) => { if (on(t) && i % 2 === 0) sound.needles(); });
      if (on(KNIT.lifts)) a.face("open", 900);
      if (on(KNIT.nods)) { a.face("smug", 1000); sound.heart(1); }
    }
  };

  useFrame(({ clock }, delta) => {
    const d = Math.min(delta, 0.05), a = actor.current, now = (time.value = clock.elapsedTime);
    gust.value += (ground.gust * (0.8 + 0.25 * Math.sin(now * 0.7) + 0.15 * Math.sin(now * 1.9)) * (quiet ? 0.4 : 1) - gust.value) * Math.min(1, d * 4);

    const mine = st.now === own.clip && st.on, paws = !!a?.paw("L", wool.current.left) && a.paw("R", wool.current.right);
    // Between its paws, or in the right one, and a little out in front of it.
    const held = (one: number, out: number) => { grip.copy(wool.current.left).lerp(wool.current.right, 0.5 + one / 2); const far = Math.hypot(grip.x, grip.z) || 1; grip.x += (grip.x / far) * out; grip.z += (grip.z / far) * out; return grip; };

    // The bat or the stick: out while it's needed.
    const t2 = tool.current, aims = AIMS[sport];
    if (t2 && aims) {
      st.size += ((mine && paws ? 1 : 0) - st.size) * Math.min(1, d * 12);
      t2.visible = st.size > 0.04;
      if (mine && paws) {
        const i = Math.max(1, aims.findIndex((x) => x[0] >= st.at) === -1 ? aims.length - 1 : aims.findIndex((x) => x[0] >= st.at)), [t0, x0, y0, z0, o0] = aims[i - 1], [t1, x1, y1, z1, o1] = aims[i], u = ramp(st.at, t0, t1);
        aim.set(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u).normalize();
        t2.position.copy(held(o0 + (o1 - o0) * u, 0.09));
        t2.quaternion.setFromUnitVectors(up, aim);
      }
      t2.scale.setScalar(Math.max(0.001, st.size * Math.max(0.9, a?.size() ?? 1)));
    }

    // The ball: off it goes, and somebody always sends it back.
    const b = ballAt.current;
    if (b && a) {
      const s = a.size(), home = v.set(SPOT.x * s - 0.04, gear.low, SPOT.z * Math.max(0.9, s));
      const rolls = (u: number, from: number, high: number) => { // the end of its way home: a bounce, a smaller one, and it rolls
        const hop = sport === "hockey" ? 0 : u < 0.5 ? Math.sin((u / 0.5) * Math.PI) * high : u < 0.82 ? Math.sin(((u - 0.5) / 0.32) * Math.PI) * high * 0.34 : 0, n = u < 0.5 ? 1 : u < 0.82 ? 2 : 3;
        if (n > st.bounced) { st.bounced = n; if (sport !== "hockey") sound.thump(0.5 / n); }
        b.position.set(home.x + from * (1 - ramp(u, 0, 1.3)), home.y + hop, home.z);
        if (u > 1.3) st.ball = -1;
      };
      if (st.ball < 0) {
        const has = mine && paws && ((sport === "basketball" && st.at > SHOOT.takes) || (sport === "gridiron" && st.at > THROW.takes));
        if (has) { held(sport === "gridiron" ? 1 : 0, sport === "gridiron" ? 0.05 : 0.17); if (sport === "basketball") grip.y -= Math.max(0, Math.sin(Math.max(0, Math.min(1, (st.at - 0.98) / 0.34)) * Math.PI)) * (grip.y - gear.low); b.position.lerp(grip, Math.min(1, d * 26)); }
        else if (mine && sport === "baseball" && st.at < SWING.hits) { // it is thrown in, from about where you are
          const u = (st.at - SWING.pitch) / (SWING.hits - SWING.pitch);
          if (u < 0) { b.position.y = st.at > 0.25 ? 30 : home.y; } else b.position.set(1.1 + (PLATE.x - 1.1) * u, 1.35 + (PLATE.y - 1.35) * u + Math.sin(u * Math.PI) * 0.3, 5.6 + (PLATE.z - 5.6) * u);
        } else b.position.lerp(home, Math.min(1, d * 6));
      } else if (sport === "basketball") {
        const t = (st.ball += d), air = 0.86, drop = 0.42, u = t / air;
        if (t < air) { b.position.lerpVectors(st.from, grip.set(...HOOP), u); b.position.y += Math.sin(u * Math.PI) * 1.05; }
        else if (t < air + drop) { const f = (t - air) / drop; if (!st.bounced) { st.bounced = 0.5; sound.net(); stir.current.leap = Math.max(stir.current.leap, 0.4); } b.position.set(HOOP[0], HOOP[1] + (gear.low - HOOP[1]) * f * (0.35 + 0.65 * f), HOOP[2]); }
        else { const f = t - air - drop, k2 = ramp(f, 0, 1.3); rolls(f, HOOP[0] - home.x, 0.7); b.position.z = HOOP[2] + (home.z - HOOP[2]) * k2; }
      } else if (sport === "hockey") {
        const t = (st.ball += d), gone = 0.3, back = 1.6;
        if (t < gone) b.position.set(st.from.x + (NET[0] - 0.1 - st.from.x) * (t / gone), gear.low + Math.sin((t / gone) * Math.PI) * 0.1, st.from.z + (NET[2] - 0.12 - st.from.z) * (t / gone));
        else { if (!st.bounced) { st.bounced = 0.5; sound.net(); sound.roar(0.4); stir.current.leap = Math.max(stir.current.leap, 0.7); } if (t > back) { rolls(t - back, NET[0] - 0.1 - home.x, 0); b.position.z = NET[2] - 0.12 + (home.z - NET[2] + 0.12) * ramp(t - back, 0, 1.3); } }
      } else {
        const t = (st.ball += d), gone = 0.95, back = 1.75, air = 0.95, u = t - back, hit = sport === "baseball";
        if (t < gone) { if (hit) b.position.set(st.from.x + t * 3.4, st.from.y + t * 9 - t * t * 2.6, st.from.z - t * 11); else b.position.set(st.from.x - t * 1.5, st.from.y + t * (sport === "gridiron" ? 4.6 : 6.4) - t * t * 2.2, st.from.z + t * (sport === "gridiron" ? 2.6 : 1.7)); }
        else if (u < 0) b.position.y = 30;
        else if (u < air) { const f = u / air; b.position.set(-2.5 + (home.x - 0.35 + 2.5) * f, 2.1 * (1 - f) + gear.low * f + Math.sin(f * Math.PI) * 1.9, -2.6 + (home.z + 2.6) * f); }
        else rolls(u - air, -0.35, 0.42);
      }
      st.spin += d * (st.ball < 0 ? 0 : st.ball < 0.95 ? 14 : st.ball < 2.7 ? -9 : -4 * Math.max(0, 1 - (st.ball - 2.7) / 1.3));
      if (sport === "hockey") b.rotation.set(0, st.spin * 0.4, 0);
      else if (sport === "gridiron") { const flying = st.ball >= 0 && st.ball < 2.7; if (flying) b.rotation.set(st.spin * 1.6, -0.9, 0.55); else if (mine && st.ball < 0 && st.at > THROW.takes) b.rotation.set(0, 0.5, 0.5); else b.rotation.set(0.25, 0.5, st.ball < 0 ? 0 : Math.sin(st.ball * 9) * 0.5); }
      else b.rotation.set(0.3, 0.4, -st.spin);
      b.visible = !tucked || st.ball < 0;
    }
    if (glow.current) glow.current.intensity += ((st.told ? ground.glow[1] * (dark ? 1.6 : 1) : 0.2) - glow.current.intensity) * Math.min(1, d * 2.5);
    if (!a || !paws) return;

    const c = holding ? (st.now || "") : "", at = st.at, w = wool.current;
    w.how = c === SCARF.clip ? "held" : c === WINDMILL.clip && at > 0.35 && at < WINDMILL.ends ? "whirled" : c === KNIT.clip && !tucked ? "knitted" : "";
    w.angle = ((at * 30 - 22) / 16) * Math.PI * 2;
    w.long = game.sleeps < 0 ? 0.35 : Math.max(0.12, Math.min(1, 1 - (game.sleeps - 1) / 9));
    a.bare(w.how !== "");

    // What it is looking at.
    st.hands -= d;
    if (st.ball >= 0 && st.ball < 3.6 && b && b.position.y < 20) { st.eyes.at.copy(b.position); st.eyes.now = !st.on; }
    else { if (st.hands < 0) st.eyes.at.copy(BOARD).setZ(1.2); st.eyes.now = !tucked && holding && !st.on && (st.hands > 0 || (st.age > 0.3 && st.age < (over ? 2.6 : 1.6))); }
    sees.current = st.eyes.now || k !== "match" ? st.eyes : null;

    st.age += d;
    if (!st.told && !tucked) a.face("calm", 200);
    if (!st.told) { if (st.age > (quiet || !holding ? 0.3 : 1.6)) lands(a); return; }
    if (free && !st.on && !a.acting() && (st.wait -= d) < 0) {
      const listed = st.queue.shift() ?? is.then[st.turn++ % is.then.length], next = listed === KICKS ? own : listed;
      st.wait = st.queue.length ? 0 : is.rest + ((st.turn * 37) % 5);
      play(next);
    }
  });

  return (
    <>
      {dark ? <Starry time={time} when={phase === "evening" ? "evening" : "night"} /> : !BAD(k) && <Sunny phase={phase} time={time} calm={quiet || k === "draw"} beams={k === "draw" || k === "rest" ? 0.4 : k === "bigwin" ? 1 : 0.7} />}
      {(BAD(k) || k === "rest" || k === "match") && <Mist time={time} colour={dark ? "#7f92cf" : phase === "day" || phase === "morning" ? "#eef5f2" : "#ffdfe0"} thick={BAD(k) ? 0.7 : 0.4} />}
      {k === "bigwin" && dark && !quiet && <Fireworks time={time} from={show} />}
      {is.drift && <Drift key={is.drift} what={is.drift} time={time} gust={gust} lit={lit} calm={quiet || k === "bigloss"} colours={is.drift === "tape" ? [colours[0], colours[1], "#fff3cf"] : undefined} />}
      {!empty && <Board game={game} shown={over ? st.told || shownUp.current : true} lit={lit} onFlip={flipped} onPress={lookUp} />}
      <Pennants form={empty ? "" : game.form} colours={colours} lit={lit} gust={gust} />
      <Crowd who={who} ground={ground} time={time} gust={gust} lit={lit} stir={stir} colours={colours} calm={quiet} />
      <mesh position={[0, 1.1, -2.6]} visible={false} onPointerDown={(e) => { e.stopPropagation(); if (ground.full > 0) wave(); }}><boxGeometry args={[11, 1.7, 0.5]} /></mesh>
      <Scarf wool={wool} colours={colours} />
      <group ref={ballAt} position={SPOT} scale={empty ? 0 : 1}>
        <primitive object={ball} scale={sport === "soccer" ? 0.85 : 1} />
        <mesh visible={false} onPointerDown={(e) => { e.stopPropagation(); kicked(); }}><sphereGeometry args={[0.31, 8, 6]} /></mesh>
      </group>
      {stick && <group ref={tool} visible={false}><primitive object={stick} /></group>}
      <pointLight ref={glow} position={[0.5, 1.8, 1.5]} color={ground.glow[0]} intensity={0} distance={5} decay={1.4} />
      <Puffs ref={puff} colour={dark ? "#8fa08a" : "#cfe0a0"} opacity={0.6} />
    </>
  );
}
