/** What it notices. It looks at you, at whatever is moving, at your finger; it sees who arrives, and it knows when the weather turns.
 *  Works the same whatever it is living in: a scene only has to say what is worth looking at. */
import { type MutableRefObject, useCallback, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi, OnMove } from "./Actor";
import type { BurstApi } from "./Bursts";
import { BORED, GIGGLE, HUM, PLOP, SNEEZE, WAVE } from "./clips";
import { calm, passed, type Sees } from "./life";
import { haptic } from "./native";
import { sound } from "./sound";
import { SPOT } from "./Visitor";

/** Left alone this long, in seconds, it comes looking for you. */
const LONELY = 50;
const sky = new Vector3(-0.6, 7, 3), eye = new Vector3(), v = new Vector3();
type Senses = {
  actor: MutableRefObject<ActorApi | null>; guestActor: MutableRefObject<ActorApi | null>; burst: MutableRefObject<BurstApi | null>;
  /** What is happening overhead, and who it is happening to: a different Finiboo hasn't noticed a change, it's just somewhere else. */
  weather: string; who: string;
  /** What it thinks of that weather: 1 loves it, -1 minds. */
  fond: -1 | 0 | 1;
  guest: number;
  /** Awake, and not busy eating or playing. */
  free: boolean;
  /** Its paws and its attention are its own: not while someone is talking to it. */
  idle: boolean;
  /** What it does with itself when nothing in particular is going on, if its paws are free. */
  pastimes: string[];
  /** Set by the scene: the liveliest thing around, if there is one. */
  sees: MutableRefObject<Sees>;
  /** Where on the glass is that, in its world? */
  at: (x: number, y: number) => Vector3 | null;
};

export function useSenses(o: Senses) {
  const { actor, guestActor, burst, weather, who, fond, guest, free, idle, sees, pastimes } = o, { gl, camera } = useThree(), quiet = useRef(calm()).current;
  const st = useRef({ on: "" as "" | "you" | "guest" | "thing" | "finger" | "sky" | "door", left: 1.5, alone: 0, fidget: 9, turn: 0, wave: 0, taps: 0, tapped: 0, finger: new Vector3(), was: { weather, who, guest } }).current;
  const now = useRef(o);
  now.current = o;
  const attend = useCallback((to: typeof st.on, secs: number) => { st.on = to; st.left = secs; }, [st]);

  // The weather turns, or someone comes or goes.
  useEffect(() => {
    const a = actor.current, was = st.was;
    st.was = { weather, who, guest };
    if (!a || was.who !== who || !free) return;
    let after: ReturnType<typeof setTimeout> | undefined;
    if (was.weather !== weather) {
      attend("sky", 2.6);
      a.face("wow", 1500);
      if (fond) after = setTimeout(() => {
        const a = actor.current;
        if (!a) return;
        a.face(fond > 0 ? "thrilled" : "munch", 1700);
        if (fond > 0) { a.boing(0.3); sound.cheer(); burst.current?.("heart", a.top(v), 7, 0.9); } else { a.boing(-0.12); sound.sigh(); }
      }, 1500);
      a.boing(0.16);
      sound.notice();
      haptic("tick");
    } else if (guest && !was.guest) {
      attend("door", 1.9);
      a.face("wow", 900);
      a.boing(0.12);
      st.wave = 1.9;
    } else if (!guest && was.guest) { attend("door", 1.6); a.face("calm", 1300); }
    return () => clearTimeout(after);
  }, [weather, who, fond, guest, free, actor, burst, st, attend]);

  // Your finger, or the mouse, anywhere it can see.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!now.current.free || e.target !== gl.domElement) return;
      const p = now.current.at(e.clientX, e.clientY);
      if (!p) return;
      st.alone = 0;
      if (e.type === "pointermove" && st.on === "finger" && st.finger.distanceTo(p) < 0.02) return;
      st.finger.copy(p);
      attend("finger", 1.6);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerdown", move);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerdown", move); };
  }, [gl, st, attend]);

  useFrame((_, dt) => {
    const a = actor.current, d = Math.min(dt, 0.05);
    if (!a || !free) return;
    st.left -= d;
    st.tapped -= d;
    if (st.wave > 0 && (st.wave -= d) <= 0 && !a.acting()) { void a.act(WAVE); a.face("happy", 1800); }
    if (idle && !quiet && pastimes.length && !a.acting() && st.on !== "finger" && (st.fidget -= d) < 0) { st.fidget = 13 + Math.random() * 10; void a.act(pastimes[st.turn++ % pastimes.length]); }
    if (idle && !quiet && !a.acting() && (st.alone += d) > LONELY) { st.alone = 0; void a.act(BORED.clip); }
    if (st.left < 0) {
      const thing = sees.current, dice = Math.random();
      // Mostly you. Now and then it goes back to what it was doing and looks at nothing.
      if (guest && dice < 0.45) attend("guest", 1.4 + Math.random() * 1.6);
      else if (thing && dice < 0.75) attend("thing", 1.6 + Math.random() * 2);
      else if (idle && dice > 0.8) { attend("you", 1.2 + Math.random() * 1.4); if (dice > 0.9 && !a.acting()) a.face("happy", 1100); }
      else attend("", 2.2 + Math.random() * 3.5);
    }
    const thing = sees.current;
    if (thing?.now) a.look(thing.at);
    else if (st.on === "finger") a.look(st.finger);
    else if (a.acting() || !st.on) a.look(null); // a move has its own ideas about where to look
    else if (st.on === "sky") a.look(sky);
    else if (st.on === "door") a.look(v.set(SPOT[0] + 0.9, 0.9, 0.3));
    else if (st.on === "guest" && guestActor.current) a.look(guestActor.current.mouth(v));
    else if (st.on === "thing" && thing) a.look(v.copy(thing.at).lerp(camera.getWorldPosition(eye), 0.12)); // a glance, not a twist
    else a.look(camera.getWorldPosition(eye));
  });

  return {
    /** One tap says hello. A few quick ones tickle. */
    tapped: () => {
      const a = actor.current;
      if (!a || !free) return;
      st.taps = st.tapped > 0 ? st.taps + 1 : 1;
      st.tapped = 0.7;
      if (st.taps >= 3 && !a.acting()) { st.taps = 0; a.face("laugh", 1500); sound.giggle(); void a.act(GIGGLE); burst.current?.("star", a.top(v), 5, 0.7); }
      else a.face(st.taps > 1 ? "laugh" : "happy", 900);
    },
    beats: ((clip, from, to) => {
      const a = actor.current, on = passed(from, to);
      if (!a) return;
      if (clip === BORED.clip) {
        if (on(0.1)) a.face("calm", 1800);
        if (on(BORED.huffs)) { a.face("sad", 1700); sound.sigh(); }
        if (on(BORED.looks)) a.face("open", 1000);
      } else if (clip === SNEEZE.clip) {
        SNEEZE.ahs.forEach((t, i) => { if (on(t)) { a.face(i === 1 ? "sleepy" : "open", 520); sound.ah(i); } });
        if (on(SNEEZE.choo)) { a.face("munch", 420); a.boing(-0.22); sound.choo(); haptic("heavy"); burst.current?.("puff", a.mouth(v), 12, 1.1); }
        if (on(SNEEZE.choo + 0.42)) a.face("open", 420);
        if (on(SNEEZE.who)) a.face("calm", 800);
        if (on(SNEEZE.wipes)) { a.face("smug", 900); sound.flutter(); }
      } else if (clip === HUM.clip) {
        if (on(0.1)) a.face("smug", 3100);
        HUM.notes.forEach((t, i) => { if (on(t)) { sound.hum(i); burst.current?.("note", a.top(v).setX(v.x + (i % 2 ? 0.45 : -0.45)), 1, 0.45); } });
        if (on(HUM.twirls)) { a.face("thrilled", 1300); sound.swish(); }
        if (on(HUM.notes[5] - 0.2)) a.face("smug", 1000);
        if (on(HUM.oh)) { a.face("open", 380); a.boing(0.1); sound.notice(); }
        if (on(HUM.shy)) { a.face("laugh", 900); sound.giggle(); }
      } else if (clip === PLOP.clip) {
        if (on(PLOP.bump)) { a.face("open", 330); a.boing(-0.16); sound.poof(); haptic("tick"); }
        if (on(PLOP.leans)) { a.face("smile", 4000); sound.sigh(); }
        PLOP.looks.forEach((t) => { if (on(t)) a.boing(0.03); });
        if (on(PLOP.pats[0] - 0.1)) a.face("happy", 1300);
        PLOP.pats.forEach((t) => { if (on(t)) { sound.rustle(); haptic("tick"); } });
        if (on(PLOP.up)) { a.face("thrilled", 800); sound.swish(); }
        if (on(PLOP.lands)) { a.boing(-0.14); sound.boing(2); }
      }
    }) as OnMove,
  };
}
