/** Your team, as a small old ground your Finiboo goes to. The scoreboard is the real score, the pennants are the last few games, and
 *  the terrace fills with the others as kick-off gets near. Between games it sits in the grass and knits.
 *  Tap the ball and it kicks it, tap the crowd and a wave goes round, tap the scoreboard and it has another look. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type PointLight, Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { Board, Pennants } from "../../../src/components/three/football/Board";
import { Crowd, type Stir } from "../../../src/components/three/football/Crowd";
import { type Football, type Game, GROUNDS, litBy } from "../../../src/components/three/football/days";
import { Scarf, type Wool } from "../../../src/components/three/football/Scarf";
import { Drift, type Drifting } from "../../../src/components/three/money/Drift";
import { Fireworks } from "../../../src/components/three/money/Sky";
import { Mist, type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { Starry } from "../../../src/components/three/weather/Starry";
import { Sunny } from "../../../src/components/three/weather/Sunny";
import { firstThirty } from "../../../src/game/run/roster";
import { isDark } from "../../../src/lib/dayparts";
import type { ActorApi } from "./Actor";
import { APPLAUD, BORED, CANTLOOK, CHEER, COUGH, CROSS, DROWSY, FRET, GIGGLE, HELLO, HOPELESS, KICK, KNIT, MOOD_CLIP, SCARF, SURPRISE, TILTS, TWIRL, WAVE, WINDMILL, YAWN } from "./clips";
import { calm, type Life, passed } from "./life";
import type { FaceName } from "./models";
import { haptic } from "./native";
import { football } from "./props";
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
const SPOT = new Vector3(-0.34, 0.17, 0.56), v = new Vector3(), BOARD = new Vector3(1.3, 2.7, -4);
const ramp = (t: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

export function FootballLife(life: Life & { game: Game; fini: number; guest: number; gust: Gust; /** Nobody is here: it is being photographed for the widget, which is about any team. */ empty?: boolean; onSeen: (seen: boolean) => void }) {
  const { actor, phase, holding, tucked, still, living, burst, sees, game, fini, guest, gust, empty, onSeen } = life, k = game.kind, is = PLAYING[k], ground = GROUNDS[k], dark = isDark(phase), lit = litBy(k, phase), { colours } = game;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), show = useMemo(() => ({ value: 1e6 }), []), puff = useRef<PuffApi>(null), glow = useRef<PointLight>(null), ballAt = useRef<Group>(null);
  const who = useMemo(() => (empty ? [] : firstThirty).map((f, i) => ({ id: f.tokenId, i })).filter((f) => f.id !== fini && f.id !== guest).sort((a, b) => ((a.i * 7) % 30) - ((b.i * 7) % 30)).map((f) => f.i), [fini, guest, empty]);
  const ball = useMemo(football, []);
  useEffect(() => () => ball.traverse((o) => { const m = o as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }), [ball]);
  const stir = useRef<Stir>({ wave: -99, leap: 0 }), wool = useRef<Wool>({ how: "", left: new Vector3(-0.4, 0.7, 0), right: new Vector3(0.4, 0.7, 0), angle: 0, long: 0.3 });
  const st = useRef({ age: 0, told: false, wait: 5, on: false, queue: [] as Play[], turn: 0, now: "", at: 0, eyes: { at: new Vector3(), now: false }, ball: -1, from: new Vector3(), spin: 0, bounced: 0, hands: 0 }).current;
  const over = OVER(k), up = useRef(false);
  useEffect(() => ambience(is.air === "sun" && dark ? "stars" : is.air), [is, dark]);

  const free = holding && !still && !quiet;
  const play = useCallback((p: Play) => {
    const a = actor.current;
    if (!a || st.on) return;
    st.on = true;
    void a.act(p.clip, 1, p.secs).then(() => { st.on = false; st.now = ""; });
  }, [actor, st]);

  // Something new on the board. A moment to look up at it, and then it knows.
  const news = `${k} ${game.foe} ${game.score?.join()} ${game.kick}`;
  useEffect(() => { onSeen(false); up.current = false; Object.assign(st, { age: 0, told: false, queue: [], turn: 0, wait: 7 }); }, [news, st, onSeen]);
  const lands = (a: ActorApi) => {
    st.told = up.current = true;
    onSeen(true);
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
  const kicked = () => { if (free && !st.on && st.told && st.ball < 0) play(KICKS); else sound.tap(); };
  const wave = () => { stir.current.wave = time.value; sound.roar(0.25); haptic("click"); if (!st.on) { actor.current?.face("laugh", 1600); actor.current?.boing(0.2); } };

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to), glum = BAD(k);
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
      if (on(KICK.thump)) { st.ball = 0; st.bounced = 0; st.from.copy(ballAt.current!.position); sound.thump(); haptic("heavy"); a.face("wow", 800); puff.current?.(st.from, { count: 8, size: 0.1, power: 0.8, up: 0.5, life: 0.6, fall: 2, spread: 0.1 }); }
      if (on(KICK.wobbles)) a.face("munch", 520);
      if (on(KICK.looks)) a.face("open", 1300);
      if (on(KICK.back2)) a.face("laugh", 1300);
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

    // The ball: off over your head, and somebody always throws it back.
    const b = ballAt.current;
    if (b && a) {
      const s = a.size(), home = v.set(SPOT.x * s - 0.04, SPOT.y, SPOT.z * Math.max(0.9, s));
      if (st.ball < 0) { b.position.lerp(home, Math.min(1, d * 6)); }
      else {
        const t = (st.ball += d), gone = 0.95, back = 1.75, air = 0.95, u = t - back;
        if (t < gone) b.position.set(st.from.x - t * 1.5, st.from.y + t * 6.4 - t * t * 2.2, st.from.z + t * 1.7);
        else if (u < 0) b.position.y = 30;
        else if (u < air) { const f = u / air; b.position.set(-2.5 + (home.x - 0.35 + 2.5) * f, 2.1 * (1 - f) + 0.17 * f + Math.sin(f * Math.PI) * 1.9, -2.6 + (home.z + 2.6) * f); }
        else {
          const w = u - air, hop = w < 0.5 ? Math.sin((w / 0.5) * Math.PI) * 0.42 : w < 0.82 ? Math.sin(((w - 0.5) / 0.32) * Math.PI) * 0.14 : 0, n = w < 0.5 ? 1 : w < 0.82 ? 2 : 3;
          if (n > st.bounced) { st.bounced = n; sound.thump(0.5 / n); }
          b.position.set(home.x - 0.35 * (1 - ramp(w, 0, 1.3)), home.y + hop, home.z);
          if (w > 1.3) st.ball = -1;
        }
        st.spin += d * (t < gone ? 14 : u < air ? -9 : -4 * Math.max(0, 1 - (u - air) / 1.3));
      }
      b.rotation.set(0.3, 0.4, -st.spin);
      b.visible = !tucked || st.ball < 0;
    }
    if (glow.current) glow.current.intensity += ((st.told ? ground.glow[1] * (dark ? 1.6 : 1) : 0.2) - glow.current.intensity) * Math.min(1, d * 2.5);
    if (!a || !a.paw("L", wool.current.left)) return;
    a.paw("R", wool.current.right);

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
      const next = st.queue.shift() ?? is.then[st.turn++ % is.then.length];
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
      {!empty && <Board game={game} shown={over ? st.told || up.current : true} lit={lit} onFlip={flipped} onPress={lookUp} />}
      <Pennants form={empty ? "" : game.form} colours={colours} lit={lit} gust={gust} />
      <Crowd who={who} ground={ground} time={time} gust={gust} lit={lit} stir={stir} colours={colours} calm={quiet} />
      <mesh position={[0, 1.1, -2.6]} visible={false} onPointerDown={(e) => { e.stopPropagation(); if (ground.full > 0) wave(); }}><boxGeometry args={[11, 1.7, 0.5]} /></mesh>
      <Scarf wool={wool} colours={colours} />
      <group ref={ballAt} position={SPOT} scale={empty ? 0 : 1}>
        <primitive object={ball} scale={0.85} />
        <mesh visible={false} onPointerDown={(e) => { e.stopPropagation(); kicked(); }}><sphereGeometry args={[0.27, 8, 6]} /></mesh>
      </group>
      <pointLight ref={glow} position={[0.5, 1.8, 1.5]} color={ground.glow[0]} intensity={0} distance={5} decay={1.4} />
      <Puffs ref={puff} colour={dark ? "#8fa08a" : "#cfe0a0"} opacity={0.6} />
    </>
  );
}
