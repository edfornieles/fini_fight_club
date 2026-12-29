/** Being with a Finiboo on fini.boo: the very same living place as in the app (widget/web/src/HomeScene), with the website's
 *  models and moves. Change how they live there, and both change together. */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi } from "../../../widget/web/src/Actor";
import { BALLS, won } from "../../../widget/web/src/balls";
import { HomeScene, type Panel } from "../../../widget/web/src/HomeScene";
import { KEPT } from "../../../widget/web/src/models";
import type { Year } from "../../../widget/web/src/seasons";
import { pauseSound, setQuiet, sound } from "../../../widget/web/src/sound";
import type { SnackKind } from "../../game/energy";
import { useOnScreen } from "../../hooks/useOnScreen";
import { asset } from "../../lib/assetUrl";
import type { DayPart } from "../../lib/dayparts";
import { finiModelUrl } from "../../lib/finiAssets";
import type { LandName } from "../three/landscapes/scenes";
import { cornerOf, useRoom } from "../three/football/Board";
import type { Life } from "./life";

KEPT.body = finiModelUrl;
KEPT.move = (name) => asset(`/anim/${name}.glb`);
KEPT.draco = "https://www.gstatic.com/draco/versioned/decoders/1.5.5/"; // where the rest of the website gets it

export type Shoot = (across: number) => HTMLCanvasElement;
export type Doing = Exclude<Panel, "chat">;
export type Rally = { score: number; word: string; hits: number; over: boolean; best: number; isBest: boolean; prize?: string; /** At the end: what it paid, or why nothing. */ pay?: string };

/** The camera looks them in the eye, or a little down, but never up. */
const EYE = 1.7;
const BEST = "fini.ball.best";
const bestSoFar = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const NONE: number[] = [], NOTHING: never[] = [], nobody = () => {};

export default function LivingScene({ tokenId, life, land, phase, year, doing, treats, quiet, tired, lift, frame, shoot, onStroke, onFeed, onRally, onSees, onUp }: {
  tokenId: number; life: Life; /** The painted city it lives in, or the meadow. */ land: LandName | null; phase: DayPart; year: Year; doing: Doing; treats: SnackKind[]; quiet: boolean; tired: boolean;
  /** How far up the picture moves, as a share of its height, to leave room for words below. */
  lift: number;
  /** Gets --head and --headx: where to put the speech bubble. And --board, where the scoreboard begins, when there is one. */
  frame: RefObject<HTMLElement>;
  /** Gets a way to take a still of it, this many dots across. */
  shoot?: RefObject<Shoot | null>;
  onStroke: () => void; /** False when it's too full. */ onFeed: (what: SnackKind) => boolean; onRally: (r: Rally) => void;
  /** It has woken and seen you, and it is on its feet. */
  onSees: () => void; onUp: () => void;
}) {
  const [box, onScreen] = useOnScreen();
  const actor = useRef<ActorApi | null>(null), noGuest = useRef<ActorApi | null>(null);
  const [best, setBest] = useState(bestSoFar), ball = useMemo(() => won(best).at(-1)!.id, [best]);
  useEffect(() => setQuiet(quiet), [quiet]);
  useEffect(() => { if (!onScreen) pauseSound(); }, [onScreen]);
  useEffect(() => () => pauseSound(), []);
  const news = useCallback((n: { score: number; hits: number; word: string; over: boolean }) => {
    const isBest = n.over && n.score > best, prize = isBest ? BALLS.find((b) => b.at > best && b.at <= n.score)?.name : undefined;
    if (isBest) { setBest(n.score); sound.cheer(); try { localStorage.setItem(BEST, String(n.score)); } catch { /* blocked */ } }
    // How it takes a dropped ball goes with what it says about it.
    if (n.over) actor.current?.face(tired ? "sleepy" : isBest ? "thrilled" : n.hits > 9 ? "wince" : n.hits > 2 ? "laugh" : "smile", 3500);
    onRally({ ...n, best: Math.max(best, n.score), isBest, prize });
  }, [best, onRally, tired]);

  return (
    <div ref={box} className="home-scene" style={{ position: "absolute", inset: 0 }}>
      {/* A swipe up or down still scrolls the page, unless there is something in your hand. */}
      <Canvas flat shadows="soft" frameloop={onScreen ? "always" : "never"} resize={{ offsetSize: true }} dpr={[1, 1.75]} gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 1.5, 6.6], fov: 40 }} style={{ position: "absolute", inset: 0, touchAction: doing ? "none" : "pan-y" }}>
        <HomeScene fini={tokenId} mood={life.mood} source={life.source} land={land} sky={life.sky} spell="" series={life.series ?? NONE} game={life.game} phase={phase} year={year} panel={doing} lift={doing ? 0 : lift} eye={EYE} pose={life.pose}
          actor={actor} guest={0} guestMood="happy" guestActor={noGuest} onPoke={nobody} out={NOTHING} gift={null}
          treats={treats} onStroke={onStroke} onFeed={(what) => onFeed(what)} ball={ball} onBall={news}
          sleep={life.sleep} visit={String(tokenId)} onSees={onSees} onUp={onUp} />
        <Follow actor={actor} frame={frame} />
        {shoot && <Shutter to={shoot} />}
        {life.source === "football" && <Beside frame={frame} />}
      </Canvas>
    </div>
  );
}

/** Pulls the speech bubble along above its head. */
function Follow({ actor, frame }: { actor: RefObject<ActorApi | null>; frame: RefObject<HTMLElement> }) {
  const { camera, size } = useThree(), at = useMemo(() => new Vector3(), []), near = useMemo(() => new Vector3(), []), was = useRef("");
  useFrame(() => {
    if (!actor.current || !frame.current || !actor.current.paw("L", at)) return; // not here yet
    // The highest point on the screen: a big head leans out towards you, and can stand above its own middle.
    actor.current.top(at);
    at.y = Math.max(at.y, (at.y + actor.current.crown()) / 2);
    near.copy(at).setZ(at.z + actor.current.half() * 0.6).project(camera);
    at.project(camera);
    at.y = Math.max(at.y, near.y);
    const y = `${Math.round((1 - at.y) * 0.5 * size.height)}px`, x = `${Math.round((1 + at.x) * 0.5 * size.width)}px`;
    if (was.current === x + y) return;
    was.current = x + y;
    frame.current.style.setProperty("--head", y);
    frame.current.style.setProperty("--headx", x);
  });
  return null;
}

/** Says how far across the scoreboard begins, so the bubble can keep off it. */
function Beside({ frame }: { frame: RefObject<HTMLElement> }) {
  const { camera, size } = useThree(), room = useRoom(), at = useMemo(() => new Vector3(), []), was = useRef("");
  useFrame(() => {
    const x = `${Math.floor((1 + cornerOf(room, at).project(camera).x) * 0.5 * size.width)}px`;
    if (!frame.current || was.current === x) return;
    frame.current.style.setProperty("--board", (was.current = x));
  });
  return null;
}

/** Draws it once more, as sharp as a picture wants to be whatever the screen, and hands it over before the browser clears it. */
function Shutter({ to }: { to: RefObject<Shoot | null> }) {
  const { gl, scene, camera, size } = useThree();
  useEffect(() => {
    const at = to as { current: Shoot | null };
    at.current = (across) => {
      const was = gl.getPixelRatio();
      gl.setPixelRatio(Math.min(4, across / size.width));
      gl.render(scene, camera);
      const c = document.createElement("canvas"), from = gl.domElement;
      c.width = from.width; c.height = from.height;
      c.getContext("2d")!.drawImage(from, 0, 0);
      gl.setPixelRatio(was);
      gl.render(scene, camera);
      return c;
    };
    return () => { at.current = null; };
  }, [gl, scene, camera, size, to]);
  return null;
}
