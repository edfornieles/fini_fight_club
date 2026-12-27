/** The cards out of a pack: they slide out face down, and turn over when pressed. Whoever is on one is there in 3D, behind its picture's frame. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Shape, ShapeGeometry } from "three";
import { roster } from "../../game/run/roster";
import { cardPicture } from "../cards/FiniCard";
import { landSound } from "../../lib/packSound";
import { CARD, paintCard, paintFoil } from "../cards/paintCard";
import { CardWindow } from "./CardWindow";
import { canvas, Foil, picture, useStudio } from "./foil";

export const W = 1.66, H = W * CARD;
const PX = 340, EDGE = 14;
const w = W * PX, h = H * PX;
const byId = new Map(roster.map((f) => [f.tokenId, f]));
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The back: foil to the edge, and a window in it. */
function cardBack(paint: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void) {
  return canvas(w, h, (g) => {
    paintFoil(g, w, h);
    g.save();
    g.beginPath();
    g.roundRect(EDGE, EDGE, w - EDGE * 2, h - EDGE * 2, 24);
    g.clip();
    paint(g, EDGE, EDGE, w - EDGE * 2, h - EDGE * 2);
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = "rgba(255,255,255,.95)";
    g.beginPath();
    g.roundRect(EDGE, EDGE, w - EDGE * 2, h - EDGE * 2, 24);
    g.stroke();
  });
}

/** A card with round corners, its picture filling it. */
export function useCardShape() {
  const shape = useMemo(() => {
    const s = new Shape(), r = 0.12, x = W / 2, y = H / 2;
    s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
    return g;
  }, []);
  useEffect(() => () => shape.dispose(), [shape]);
  return shape;
}

/** The back every card has: the logo on violet. */
export function useCardBack() {
  const back = useMemo(() => cardBack((g, x, y, w, h) => { g.fillStyle = "#4429c4"; g.fillRect(x, y, w, h); }), []);
  useEffect(() => {
    let live = true;
    void picture("/finiboo-logo.svg").then((logo) => {
      if (!live || !logo) return;
      const g = (back.image as HTMLCanvasElement).getContext("2d")!, lw = w * 0.66, lh = (lw * logo.height) / logo.width;
      g.fillStyle = "#fff";
      g.beginPath();
      g.roundRect((w - lw) / 2 - 24, (h - lh) / 2 - 20, lw + 48, lh + 40, 22);
      g.fill();
      g.drawImage(logo, (w - lw) / 2, (h - lh) / 2, lw, lh);
      back.needsUpdate = true;
    });
    return () => { live = false; };
  }, [back]);
  useEffect(() => () => back.dispose(), [back]);
  return back;
}

/** `whole`: with the Finiboo's picture on it too. */
export function useCardFront(id: number, whole = false) {
  const front = useMemo(() => canvas(w, h, (g) => paintCard(g, w, h, byId.get(id)!)), [id]);
  // The words again, once their font is here.
  useEffect(() => {
    let live = true;
    void Promise.all([whole ? picture(cardPicture(id)) : null, document.fonts.load('700 40px "Familjen Grotesk"')]).then(([who]) => {
      if (!live) return;
      paintCard((front.image as HTMLCanvasElement).getContext("2d")!, w, h, byId.get(id)!, who);
      front.needsUpdate = true;
    });
    return () => { live = false; };
  }, [front, id, whole]);
  useEffect(() => () => front.dispose(), [front]);
  return front;
}

/** `all`: every card is turned and one of them can be chosen. */
export function PackCards({ ids, spot, turned, focus, all, onPress }: { ids: number[]; spot: (i: number) => number; turned: number[]; focus: number; all: boolean; onPress: (i: number) => void }) {
  const env = useStudio(), shape = useCardShape(), back = useCardBack();
  return <>{ids.map((id, i) => <Card key={id} id={id} at={i} x={spot(i)} up={turned.includes(i)} next={i === focus && !turned.includes(i)} picked={all ? i === focus : undefined} env={env} shape={shape} back={back} onPress={() => onPress(i)} />)}</>;
}

function Card({ id, at, x, up, next, picked, env, shape, back, onPress }: { id: number; at: number; x: number; up: boolean; next: boolean; /** Of a row to choose from: true comes forward, false waits behind. */ picked?: boolean; env: ReturnType<typeof useStudio>; shape: ShapeGeometry; back: ReturnType<typeof canvas>; onPress: () => void }) {
  const front = useCardFront(id);
  const box = useRef<Group>(null), st = useRef({ since: calm() ? 9 : -at * 0.1, turn: 0, landed: false, lean: 0 }).current;
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = box.current!, t = clock.elapsedTime;
    st.since += d;
    st.turn = calm() ? +up : st.turn + (+up - st.turn) * Math.min(1, d * 7);
    st.lean += ((picked === undefined ? 0 : picked ? 1 : -0.7) - st.lean) * Math.min(1, d * 9);
    const u = 1 - (1 - Math.min(1, Math.max(0, st.since / 0.75))) ** 3, over = Math.sin(st.turn * Math.PI), wait = next && !calm() ? 1 : 0;
    g.visible = st.since > 0;
    // Thrown up out of the pack, spinning flat so nobody sees who it is, and down into its place. A small lift as it turns. The next one to turn can't quite keep still.
    g.position.set(x * u, H / 2 + 0.06 + (1 - u) * 1.1 + Math.sin(u * Math.PI) * 0.85 + over * 0.25 + wait * (0.05 + Math.sin(t * 3) * 0.04), -0.75 + (1 - u) * 1.2 + over * 0.7 + st.lean * 0.14);
    // Face up it sways a little, so you can see round whoever is inside.
    g.rotation.set((1 - u) * 0.9, Math.PI * (1 + st.turn) + (wait * Math.sin(t * 2.2) * 0.12 + (calm() ? 0 : st.turn * Math.sin(t * 0.9 + at) * 0.09)), (1 - u) * (at % 2 ? 5 : -5));
    g.scale.setScalar((0.25 + 0.75 * u) * (1 + st.lean * 0.045));

    if (st.turn > 0.6 && !st.landed) { st.landed = true; landSound(); }
  });
  return (
    <group ref={box} visible={false} onClick={(e) => { if (e.delta < 12) { e.stopPropagation(); onPress(); } }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh geometry={shape}><Foil map={front} env={env} cut /></mesh>
      <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.012}><Foil map={back} env={env} cut /></mesh>
      {(up || next) && <CardWindow id={id} at={at} out={up} picked={picked} />}
    </group>
  );
}
