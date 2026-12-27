/** The time of year going on around it, whatever else it is doing. The thing that lands on its nose is why it sneezes. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Vector3 } from "three";
import { type DayPart, isDark, partLight } from "../../../src/lib/dayparts";
import { Drift, type Falling, Fireworks, OnTheNose, StringLights } from "../../../src/components/three/weather/Seasons";
import type { ActorApi, OnMove } from "./Actor";
import { SNEEZE } from "./clips";
import { calm, type Sees } from "./life";
import { group, m, ball, tube, flat, skin } from "./props";
import type { Year } from "./seasons";
import { sound } from "./sound";

const FALLS = { spring: "petal", summer: "seed", autumn: "leaf", winter: null } as const;
const v = new Vector3();
type Props = {
  year: Year; phase: DayPart; actor: React.MutableRefObject<ActorApi | null>; gust: { value: number }; sees: React.MutableRefObject<Sees>;
  /** Nothing else is coming down, and the sky can be seen. */
  clear: boolean;
  /** Told of every move, so what is on its nose goes when it sneezes. */
  beats: React.MutableRefObject<OnMove>;
};
export function YearLife({ year, phase, actor, gust, sees, clear, beats }: Props) {
  const time = useMemo(() => ({ value: 0 }), []), quiet = useMemo(calm, []), dark = isDark(phase), kind: Falling | null = year.season && clear ? FALLS[year.season] : null;
  const nose = useRef({ at: new Vector3(), turn: 0, size: 0 }), st = useRef({ t: -1, look: 0, bang: { at: new Vector3() } }).current;
  beats.current = (clip, _, to) => { st.t = clip === SNEEZE.clip ? to : -1; };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), n = nose.current, a = actor.current, t = st.t;
    time.value += d;
    if ((st.look -= d) < 0 && sees.current === st.bang) sees.current = null;
    if (!a || t < 0 || t > SNEEZE.choo + 1.2) { n.size = 0; return; }
    const drop = a.top(v).y - a.mouth(v).y;
    v.y = a.crown() - drop * 0.56; // its nose, wherever its head has gone
    v.z += 0.35;
    if (t < 0.55) { const u = 1 - t / 0.55; n.at.set(v.x + Math.sin(u * 6) * 0.22 + u * 0.3, v.y + u * u * 1.3, v.z); n.turn = Math.sin(u * 7) * 0.9; n.size = Math.min(1, (1 - u) * 5); }
    else if (t < SNEEZE.choo) { n.at.lerp(v, Math.min(1, d * 14)); n.turn = Math.sin(t * 9) * 0.12; n.size = 1; }
    else { const u = t - SNEEZE.choo; n.at.x += d * (2.2 - u); n.at.y += d * (2.6 - u * 2.4); n.at.z += d * 1.1; n.turn += d * 11; n.size = Math.max(0, 1 - Math.max(0, u - 0.7) * 2); }
  });
  return (
    <>
      {kind && !quiet && <Drift key={kind} kind={kind} time={time} gust={gust} count={kind === "seed" ? 20 : kind === "petal" ? 46 : 32} dim={partLight(phase).bounce && dark ? "#8f95d6" : "#ffffff"} />}
      {kind && <OnTheNose kind={kind} at={nose} />}
      {year.special === "newyear" && dark && clear && !quiet && <Fireworks time={time} onBang={(at, big) => { sound.firework(big); st.bang.at.copy(at); sees.current = st.bang; st.look = 1.7; }} />}
      {year.special === "lights" && <StringLights time={time} bright={dark ? 1 : 0.35} />}
      {year.special === "halloween" && <Pumpkin dark={dark} />}
    </>
  );
}

function Pumpkin({ dark }: { dark: boolean }) {
  const it = useMemo(() => {
    const O = "#ff8a2b", ribs = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return m(ball(0.17), skin(O, 0.5), [Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12], [0, a, 0], [0.8, 1.08, 1]); });
    const F = flat("#ffe27a"), eye = (x: number) => m(ball(0.045), F, [x, 0.25, 0.27], [0, x * 1.6, 0], [0.9, 1.25, 0.35]);
    return group([0, 0, 0], ...ribs, m(tube(0.026, [0, 0.35, 0], [0.01, 0.43, 0], [0.06, 0.47, 0.01]), "#5f8a3a"), eye(-0.085), eye(0.085), m(tube(0.021, [-0.11, 0.155, 0.268], [0, 0.105, 0.292], [0.11, 0.155, 0.268]), F));
  }, []);
  const g = useRef<Group>(null);
  useEffect(() => { it.traverse((o) => { o.castShadow = true; }); }, [it]);
  useFrame(({ clock }) => { g.current!.scale.setScalar(0.88 + Math.sin(clock.elapsedTime * 1.3) * 0.008); });
  return <group ref={g} position={[-0.88, 0, 0.95]} rotation-y={0.35}><primitive object={it} />{dark && <pointLight position={[0, 0.3, 0.6]} color="#ffb14a" intensity={1.4} distance={3} />}</group>;
}
