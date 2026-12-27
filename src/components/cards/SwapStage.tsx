/** The two cards on the swaps page, in a picture that lies behind all of its first screen, so their light reaches everywhere. */
import { useRef, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useOnScreen } from "../../hooks/useOnScreen";
import { burstSound, chargeSound, landSound } from "../../lib/packSound";
import { BURST, SwapFx, type Act } from "./SwapFx";

/** Two cards side by side are this wide. `.swap-spot` in trade.css has the same shape. */
const PAIR = 2.93;
type Props = {
  ids: [number | null, number | null];
  /** Left out, they trade places over and over, as on the Collection page. */
  act?: Act;
  still: boolean;
  /** Where on the page the two cards belong. */
  spot: RefObject<HTMLElement>;
  onReady: () => void;
  onBurst: () => void;
};

function Placed({ ids, act, still, spot, onReady, onBurst, onDim }: Props & { onDim: (dark: number) => void }) {
  const box = useRef<Group>(null), frames = useRef(0), was = useRef(0);
  useFrame(({ gl, viewport, size }) => {
    if (++frames.current === 6) onReady();
    const g = box.current, at = spot.current?.getBoundingClientRect();
    if (!g || !at) return;
    const page = gl.domElement.getBoundingClientRect(), unit = viewport.width / size.width;
    g.position.set((at.left + at.width / 2 - page.left - page.width / 2) * unit, -(at.top + at.height / 2 - page.top - page.height / 2) * unit, 0);
    g.scale.setScalar((at.width * unit) / PAIR);
  });
  const time = (s: number) => {
    const from = was.current;
    was.current = s;
    if (!act || s <= from || s - from > 0.2) return;
    if ((from < 0.5 && s >= 0.5) || (from < 0.95 && s >= 0.95)) chargeSound();
    if (from < BURST && s >= BURST) { burstSound(); onBurst(); }
  };
  return <group ref={box}><SwapFx ids={ids} act={act} still={still} onDim={onDim} onTime={time} onLand={landSound} /></group>;
}

export default function SwapStage(props: Props) {
  const [box, onScreen] = useOnScreen(), dark = useRef(-1);
  const dim = (asked: number) => {
    // The endless one stays dark, so the words beside it don't flicker.
    const to = props.act ? asked : 1;
    if (Math.abs(to - dark.current) < 0.004) return;
    dark.current = to;
    box.current?.parentElement?.style.setProperty("--dim", to.toFixed(3));
  };
  return (
    <div ref={box} className="swap-room__scene" aria-hidden="true">
      <Canvas frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} gl={{ stencil: true }} camera={{ fov: 26, position: [0, 0, 12] }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <hemisphereLight args={["#ffffff", "#ffd2a0", 1.5]} />
        <directionalLight position={[-3, 6, 6]} intensity={2.1} />
        <Placed {...props} onDim={dim} />
      </Canvas>
    </div>
  );
}
