// Temporary: one card to show ed. ?film draws a single card whose movement is stepped from outside.
import { Suspense, useEffect, useMemo, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { FiniModel } from "../../src/components/three/FiniModel";
import { ArenaErrorBoundary } from "../../src/components/three/ArenaErrorBoundary";
import { getCosmosBackdrop } from "../../src/components/three/RunPortraits";
import { paintPack } from "../../src/lib/packWrapper";
import { clanColor } from "../../src/lib/clanColor";
import { roster } from "../../src/game/run/roster";
import "../../src/styles/finiboo.css";
import "./card.css";

const film = location.search.includes("film");
const f = roster.find((x) => x.tokenId === 1207)!;

function foil() {
  const c = document.createElement("canvas"); c.width = 760; c.height = 1080;
  paintPack(c.getContext("2d")!, null);
  const cut = document.createElement("canvas"); cut.width = 760; cut.height = 800; // no crimps or crease
  cut.getContext("2d")!.drawImage(c, 0, -190);
  return `url(${cut.toDataURL()})`;
}
function Stepper() {
  const { advance } = useThree();
  useEffect(() => { (window as never as { step: (t: number) => void }).step = (t) => advance(t); }, [advance]);
  return null;
}

function Card({ back = false, rx = 0, ry = 0 }: { back?: boolean; rx?: number; ry?: number }) {
  const look = useMemo(() => ({ foil: foil(), back: `url(${(getCosmosBackdrop("rare", f.clan, f.family)!.image as HTMLCanvasElement).toDataURL()})` }), []);
  return (
    <div className="fcard" style={{ "--foil": look.foil, "--back": look.back, "--theirs": clanColor(f.clan), "--flip": back ? 1 : 0, "--rx": rx, "--ry": ry } as CSSProperties}>
      <div className="fcard__body">
        <div className="fcard__face">
          <div className="fcard__foil" />
          <div className="fcard__art" />
          <div className="fcard__who">
            {!back && <Canvas frameloop={film ? "never" : "always"} dpr={2} gl={{ alpha: true, preserveDrawingBuffer: true }} camera={{ fov: 24, position: [0, 1.15, 6.1] }} onCreated={({ camera }) => camera.lookAt(0, 1.08, 0)}>
              <hemisphereLight args={["#ffffff", "#f3c9ef", 1.5]} />
              <directionalLight position={[-3, 6, 6]} intensity={2} />
              <directionalLight position={[5, 3, -4]} intensity={2.6} color="#c9b8ff" />
              <ArenaErrorBoundary fallback={<mesh position-y={1}><capsuleGeometry args={[0.55, 0.9]} /><meshStandardMaterial color="#d6a7ff" /></mesh>}>
                <Suspense fallback={null}><FiniModel tokenId={f.tokenId} mood="happy" clip="fin_happy_idle2" compact /></Suspense>
              </ArenaErrorBoundary>
              {film && <Stepper />}
            </Canvas>}
          </div>
          <div className="fcard__name"><b>{f.name}</b><i>{f.tokenId}</i><span>Gumdrops, rare</span></div>
          <div className="fcard__shine" />
        </div>
        <div className="fcard__face fcard__face--back">
          <div className="fcard__foil" />
          <div className="fcard__powers">
            <h3>{f.name}</h3>
            <section><img src="/items/honey.webp" alt="" /><div><h4>At home</h4><p>Loves honey. Tell it about your day.</p></div></section>
            <section><img src="/items/shell_up.webp" alt="" /><div><h4>Fight Club</h4><p>Shell Up blocks the first hit.</p></div></section>
            <section><img src="/items/lucky_charm.webp" alt="" /><div><h4>Rally</h4><p>Its own power, still to be decided.</p></div></section>
            <img src="/finiboo-logo.svg" alt="" />
          </div>
          <div className="fcard__shine" />
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<div className="stage">{film ? <Card /> : <><Card rx={-0.55} ry={0.2} /><Card back rx={0.45} ry={-0.1} /></>}</div>);
