/** The picture on a pack's card as a window, with the Finiboo itself moving behind it. Only what is inside the frame is ever drawn. */
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { AlwaysDepth, AlwaysStencilFunc, Box3, type CanvasTexture, EqualStencilFunc, type Group, type Material, type Mesh, MeshBasicMaterial, ReplaceStencilOp, Shape, ShapeGeometry, ShaderMaterial } from "three";
import { roster } from "../../game/run/roster";
import { knownOutline } from "../../lib/finiFit";
import { cardPicture } from "../cards/FiniCard";
import { standsAt } from "../cards/paintCard";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { FiniModel } from "../three/FiniModel";
import { canvas, picture } from "./foil";
import { HELLO_MS, IDLES } from "./idles";
import { H, W } from "./PackCards";

const byId = new Map(roster.map((f) => [f.tokenId, f]));
/** How much of their room they fill standing still. The rest is for waving and jumping. */
const FILL = 0.96;
/** How far behind the frame they stand. */
const BACK = -0.2;
const HELLO = "fin_happy_jumpwave", IDLE_MS = 7000;

/** Whatever is under this group is drawn only where the window with this number is. Set for one draw at a time: a Finiboo's materials are shared. */
function behind(group: Group, ref: number) {
  group.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || m.userData.window === ref) return;
    m.userData.window = ref;
    const see = ([] as Material[]).concat(m.material).some((x) => x.transparent);
    // After the window is cut, before its glass goes back.
    m.renderOrder = see ? -2 : 3;
    m.raycast = () => {}; // the card is what you press
    m.onBeforeRender = (_r, _s, _c, _g, material) => { material.stencilWrite = true; material.stencilRef = ref; material.stencilFunc = EqualStencilFunc; };
    m.onAfterRender = (_r, _s, _c, _g, material) => { material.stencilWrite = false; material.stencilRef = 0; material.stencilFunc = AlwaysStencilFunc; };
  });
}

/** `at`: which card of the pack. `out`: it is face up. `picked`: of a row to choose from, this one. */
export function CardWindow({ id, at, out, picked }: { id: number; at: number; out: boolean; picked?: boolean }) {
  const ref = at + 1, room = useMemo(() => standsAt(W, H, byId.get(id)!), [id]);
  const parts = useMemo(() => {
    const { x, y, w, h } = room.frame, l = x - W / 2, r = l + w, t = H / 2 - y, b = t - h, c = 0.03;
    const pane = new ShapeGeometry(new Shape().moveTo(l + c, b).lineTo(r - c, b).quadraticCurveTo(r, b, r, b + c).lineTo(r, t - c).quadraticCurveTo(r, t, r - c, t).lineTo(l + c, t).quadraticCurveTo(l, t, l, t - c).lineTo(l, b + c).quadraticCurveTo(l, b, l + c, b));
    const inside = { stencilWrite: true, stencilRef: ref, stencilFunc: EqualStencilFunc, colorWrite: false, depthFunc: AlwaysDepth };
    return {
      pane,
      /** Marks where the frame can be seen: not behind a bit of falling foil. */
      cut: new MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: ref, stencilZPass: ReplaceStencilOp }),
      /** Clears the way behind it, as if the card were open there. */
      open: new ShaderMaterial({ ...inside, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "void main(){ gl_FragColor = vec4(0.); gl_FragDepth = 1.; }" }),
      /** Closes it again, so nothing further back shows through. */
      shut: new MeshBasicMaterial({ ...inside, transparent: true }),
    };
  }, [room, ref]);
  useEffect(() => () => Object.values(parts).forEach((p) => p.dispose()), [parts]);
  const feet = H / 2 - room.y, still = <Picture id={id} feet={feet} room={room} />;
  return (
    <>
      <mesh geometry={parts.pane} material={parts.cut} position-z={0.006} renderOrder={1} />
      <mesh geometry={parts.pane} material={parts.open} position-z={0.006} renderOrder={2} />
      <Behind number={ref}>
        <ArenaErrorBoundary fallback={still} resetKey={id}>
          <Suspense fallback={still}><Alive id={id} feet={feet} room={room} out={out} picked={picked} /></Suspense>
        </ArenaErrorBoundary>
      </Behind>
      <mesh geometry={parts.pane} material={parts.shut} position-z={0.006} renderOrder={-1} />
    </>
  );
}

function Behind({ number, children }: { number: number; children: ReactNode }) {
  const all = useRef<Group>(null);
  // The model comes when it has loaded, and its face can be changed later.
  useFrame(() => behind(all.current!, number));
  return <group ref={all}>{children}</group>;
}

type Room = ReturnType<typeof standsAt>;

function Alive({ id, feet, room, out, picked }: { id: number; feet: number; room: Room; out: boolean; picked?: boolean }) {
  const [step, setStep] = useState(-1), body = useRef<Group>(null), done = useRef(false);
  useEffect(() => {
    if (!out) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 ? HELLO_MS : IDLE_MS);
    return () => window.clearTimeout(t);
  }, [step, out]);
  useEffect(() => { if (out && picked !== false) setStep(-1); }, [out, picked]);
  // As big as their room allows, however wide the hat, standing on the bottom of the picture.
  useFrame(() => {
    const points = knownOutline(id);
    if (done.current || !points) return;
    const box = new Box3().setFromPoints(points), size = Math.min(room.high / (box.max.y - box.min.y), (room.wide * 1.06) / (box.max.x - box.min.x)) * FILL;
    body.current!.scale.setScalar(size);
    // With a bag or a wing on one side, most of the way to the middle.
    body.current!.position.set((-(box.max.x + box.min.x) / 2) * size * 0.7, feet - box.min.y * size, BACK);
    done.current = true;
  });
  const shade = useMemo(() => canvas(128, 128, (g) => {
    const s = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    s.addColorStop(0, "rgba(20,8,48,.5)");
    s.addColorStop(1, "rgba(20,8,48,0)");
    g.fillStyle = s;
    g.fillRect(0, 0, 128, 128);
  }), []);
  useEffect(() => () => shade.dispose(), [shade]);
  return (
    <>
      <mesh position={[0, feet + 0.01, BACK]} rotation-x={-1.25} scale={[1.05, 0.5, 1]}><planeGeometry /><meshBasicMaterial map={shade} transparent depthWrite={false} toneMapped={false} /></mesh>
      <group ref={body}><FiniModel tokenId={id} mood="happy" clip={step < 0 ? HELLO : step % 2 ? "fin_neutral_wave" : IDLES[(step / 2) % IDLES.length]} compact fit="measure" /></group>
    </>
  );
}

/** Stands in while the real one loads. */
function Picture({ id, feet, room }: { id: number; feet: number; room: Room }) {
  const [who, setWho] = useState<{ map: CanvasTexture; wide: number; high: number }>();
  useLayoutEffect(() => {
    let live = true, map: CanvasTexture | undefined;
    void picture(cardPicture(id)).then((img) => {
      if (!live || !img) return;
      const k = Math.min(room.wide / img.width, room.high / img.height) * FILL;
      map = canvas(img.width, img.height, (g) => g.drawImage(img, 0, 0));
      setWho({ map, wide: img.width * k, high: img.height * k });
    });
    return () => { live = false; map?.dispose(); };
  }, [id, room]);
  return who ? <mesh position={[0, feet + who.high / 2, 0]}><planeGeometry args={[who.wide, who.high]} /><meshBasicMaterial map={who.map} transparent depthWrite={false} toneMapped={false} /></mesh> : null;
}
