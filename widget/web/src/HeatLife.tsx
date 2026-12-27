/** Far too hot, with your Finiboo: sat under a parasol fanning itself, and every so often melting like ice cream. There is one lolly.
 *  Tap the cool box and it has it at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Vector3 } from "three";
import { Shaken, type ShakenApi } from "../../../src/components/three/weather/AtLast";
import { CoolBox, Hot, Parasol } from "../../../src/components/three/weather/Heat";
import { type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { ATLAST, LOLLY, SWELTER } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { iceLolly, paperFan } from "./props";
import { ambience, sound } from "./sound";

const paw = new Vector3(), v = new Vector3(), BOX: [number, number, number] = [1.02, 0, 0.12], LID = { at: new Vector3(1.02, 0.35, 0.6) };
export function HeatLife(life: Life) {
  const { actor, phase, holding, tucked, living, burst, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), puff = useRef<PuffApi>(null), drops = useRef<ShakenApi>(null);
  const fan = useMemo(paperFan, []), lolly = useMemo(iceLolly, []), held = useRef<Group>(null), high = useRef(2.3), open = useRef(0);
  const st = useRef({ has: false, bites: 0, fan: 0, lolly: 0, flap: 0, drip: 0 }).current;
  const { go, tick, st: treat } = useTreat(life, LOLLY.clip, 8.2, 13);
  useEffect(() => ambience("hot"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    st.flap = 0;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === SWELTER.clip) {
      const fanning = to < SWELTER.slows || to > SWELTER.again;
      st.flap = fanning ? Math.sin(to * 6 * Math.PI) : 0;
      if (on(0.1)) a.face("smug", 1700);
      if (on(SWELTER.slows)) { a.face("poorly", 1400); if (a.paw("L", paw)) drops.current?.(a.mouth(v), 0.4, 4); }
      if (on(SWELTER.blop)) { a.face("poorly", 1700); a.boing(-0.3); sound.blop(); haptic("tick"); }
      if (on(SWELTER.up)) { a.face("open", 600); sound.sigh(); }
    } else if (clip === LOLLY.clip) {
      if (on(0.05)) { open.current = 1; a.face("wow", 700); sound.poof(); puff.current?.(v.set(BOX[0], 0.36, BOX[2]), { count: 16, size: 0.2, power: 0.5, up: 0.9, life: 1.2, fall: 0.1, spread: 0.16 }); }
      if (on(LOLLY.out)) { st.has = true; st.bites = 0; a.face("love", 900); sound.wish(); haptic("click"); }
      if (on(LOLLY.out + 0.5)) open.current = 0;
      LOLLY.licks.forEach((t, i) => { if (on(t)) { a.face("open", 330); sound.heart(i + 2); haptic("tick"); } });
      if (on(LOLLY.bites)) { st.bites = 1; a.face("munch", 480); sound.munch(); haptic("click"); }
      if (on(LOLLY.freezes)) { a.face("wow", 380); a.boing(0.16); sound.freeze(); haptic("heavy"); }
      if (on(LOLLY.freezes + 0.38)) a.face("poorly", 850);
      if (on(LOLLY.ahh)) { a.face("love", 1500); sound.sigh(); puff.current?.(a.mouth(v), { count: 12, size: 0.15, power: 0.6, up: 0.3, life: 1.3, fall: -0.1, spread: 0.05, forward: 0.8 }); burst.current?.("heart", a.top(v), 4, 0.6); }
      if (on(LOLLY.done)) st.has = false;
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, h = held.current!;
    if (!a) return;
    if (!treat.on) { st.has = false; open.current = 0; }
    sees.current = LID;
    high.current += (Math.max(2.05, a.top(v).y + 0.42) - high.current) * Math.min(1, d * 5);
    const near = holding && !tucked && a.paw("R", paw);
    if (near) h.position.copy(paw).add(v.set(-0.03, 0.02, 0.1));
    st.fan += ((near && !treat.on ? 1 : 0) - st.fan) * Math.min(1, d * 11);
    st.lolly += ((near && st.has ? 1 : 0) - st.lolly) * Math.min(1, d * 11);
    fan.scale.setScalar(Math.max(0.001, st.fan));
    fan.rotation.set(-0.1 + st.flap * 0.42, 0.35, 0.18);
    lolly.scale.setScalar(Math.max(0.001, st.lolly * 1.15));
    lolly.children.forEach((c) => { if (c.name === "bite") c.visible = !st.bites; });
    lolly.rotation.set(-0.12, 0.2, 0.1);
    if (st.has && (st.drip -= d) < 0) { st.drip = 0.9; drops.current?.(v.copy(h.position), 0.12, 1); }
    tick(d);
  });
  return (
    <>
      <Hot phase={phase} time={time} calm={quiet} />
      <Parasol high={high} time={time} />
      <CoolBox at={BOX} open={open} onPress={go} />
      <group ref={held}><primitive object={fan} /><primitive object={lolly} /></group>
      <Shaken ref={drops} />
      <Puffs ref={puff} colour="#ffffff" opacity={0.7} />
    </>
  );
}
