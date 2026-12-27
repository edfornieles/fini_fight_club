/** The pack, the same one as on the website (RipPack.tsx): press it and it rips. Then each Fini steps out of its card. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, ExtrudeGeometry, type Group, Plane, Raycaster, ShaderMaterial, Shape, Vector2, Vector3 } from "three";
import { RipPack, type RipApi } from "../../../src/components/home/RipPack";
import { canvas } from "../../../src/components/home/foil";
import { paintCard, paintFoil } from "../../../src/components/cards/paintCard";
import { Actor, type ActorApi } from "./Actor";
import { Bursts, type BurstApi } from "./Bursts";
import { Camera } from "./camera";
import { CHEER, WAVE } from "./clips";
import { rarity } from "./families";
import { byId } from "./game";
import { drawLogo, LOGO_SIZE } from "./logo";
import { finiBody } from "./models";
import { haptic } from "./native";
import { sound } from "./sound";

// ------------------------------------------------------------------ cards, painted like the website's

const CW = 2.05, CH = CW * 1.4, PW = 820, PH = 1148;
const cardFace = (id: number) => canvas(PW, PH, (g) => paintCard(g, PW, PH, byId.get(id)!));
const cardBack = () => canvas(PW, PH, (g) => {
  paintFoil(g, PW, PH);
  g.fillStyle = "#4429c4";
  g.beginPath();
  g.roundRect(28, 28, PW - 56, PH - 56, 40);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = "rgba(255,255,255,.95)";
  g.stroke();
  const w = PW * 0.66, h = (w * LOGO_SIZE[1]) / LOGO_SIZE[0];
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect((PW - w) / 2 - 40, (PH - h) / 2 - 34, w + 80, h + 68, 36);
  g.fill();
  drawLogo(g, PW / 2, PH / 2, w);
});

/** Shine that slides across a card as it tilts. Rarer cards get a rainbow. */
const shine = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: { tilt: { value: new Vector2() }, stars: { value: 1 }, time: { value: 0 } },
  vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `varying vec2 v;uniform vec2 tilt;uniform float stars,time;
    vec3 rainbow(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
    float sparkle(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);return smoothstep(.16,.0,length(f))*pow(max(0.,sin(h*40.+time*2.+tilt.x*9.)),12.);}
    void main(){
      float d=v.x*.8+v.y*.55-tilt.x*1.3+tilt.y*.8;
      float band=smoothstep(.16,0.,abs(fract(d*.7+.2)-.5)-.02);
      vec3 c=vec3(band*.16);
      if(stars>2.5){c+=rainbow(d*1.5+sin(v.y*9.)*.05)*(.10+.05*(stars-3.))*(.45+band);c+=vec3(1.,.96,.85)*sparkle(v*vec2(13.,18.))*.9;}
      gl_FragColor=vec4(c,1.);
    }`,
});

function Card({ id, up, tilt }: { id: number; up: boolean; tilt: Vector2 }) {
  const box = useRef<Group>(null), flip = useRef({ a: 0, y: -3.4 }).current;
  const art = useMemo(() => ({ face: cardFace(id), back: cardBack(), shine: shine() }), [id]);
  const shape = useMemo(() => {
    const s = new Shape(), r = 0.13, w = CW / 2, h = CH / 2;
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 6 }), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + 0.5, p.getY(i) / CH + 0.5);
    return g;
  }, []);
  useEffect(() => () => { art.face.dispose(); art.back.dispose(); art.shine.dispose(); shape.dispose(); }, [art, shape]);
  const stars = rarity(byId.get(id)!).stars;
  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = box.current!;
    flip.a += ((up ? Math.PI : 0) - flip.a) * Math.min(1, d * 7);
    flip.y += (0 - flip.y) * Math.min(1, d * 6.5);
    g.position.set(0, flip.y + Math.sin(clock.elapsedTime * 1.3) * 0.03, Math.sin(flip.a) * 0.6 - (up ? 0.55 * (flip.a / Math.PI) : 0));
    g.rotation.set(-tilt.y * 0.2, Math.PI + flip.a + tilt.x * 0.32 + (up ? 0 : Math.sin(clock.elapsedTime * 1.7) * 0.1), Math.sin(flip.a) * 0.12);
    art.shine.uniforms.tilt.value.set(tilt.x + Math.sin(clock.elapsedTime * 0.7) * 0.18, tilt.y);
    art.shine.uniforms.time.value = clock.elapsedTime;
    art.shine.uniforms.stars.value = stars;
  });
  return (
    <group ref={box}>
      <mesh geometry={shape}><meshBasicMaterial map={art.face} toneMapped={false} /></mesh>
      <mesh geometry={shape} position-z={0.012} material={art.shine} />
      <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.002}><meshBasicMaterial map={art.back} toneMapped={false} /></mesh>
    </group>
  );
}

const ray = new Raycaster(), ahead = new Plane(new Vector3(0, 0, 1), -1.4), eye = new Vector3();

/** Sealed, then one card at a time. `onCard` says which is up, so the words can follow. */
export function PackScene({ ids, step, up, onOpen, onTap, pack }: {
  ids: number[]; step: number; up: boolean; onOpen: () => void; onTap: () => void; /** To rip it without touching it. */ pack: React.Ref<RipApi>;
}) {
  const tilt = useRef(new Vector2()).current, burst = useRef<BurstApi>(null), actor = useRef<ActorApi>(null), stand = useRef<Group>(null);
  const [out, setOut] = useState(false);
  const { camera } = useThree();
  const id = step >= 0 ? ids[step] : 0, fini = byId.get(id), r = fini && rarity(fini), pop = useRef(0);
  const plain = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue("--fb-pack").trim(), []);
  useEffect(() => { setOut(false); pop.current = 0; }, [id]);
  useEffect(() => {
    if (!up || !r) return;
    sound.reveal(r.stars);
    haptic(r.stars >= 4 ? "heavy" : "click");
    burst.current?.("star", new Vector3(0, 0.3, 0.6), 8 + r.stars * 5, 1.1 + r.stars * 0.12);
    if (r.stars >= 4) burst.current?.("confetti", new Vector3(0, 1.3, 0.6), 34, 1.5);
    const t = setTimeout(() => setOut(true), 260);
    return () => clearTimeout(t);
  }, [up, r]);

  useFrame(({ pointer }, dt) => {
    const d = Math.min(dt, 0.05);
    tilt.lerp(pointer, Math.min(1, d * 5));
    pop.current = out ? Math.min(1, pop.current + d * 2.4) : 0;
    const u = pop.current, back = u <= 0 ? 0.001 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
    stand.current?.scale.setScalar(Math.max(0.001, back * 0.86));
    if (stand.current) stand.current.rotation.y = tilt.x * 0.3 + (1 - u) * 2.6;
    ray.setFromCamera(pointer, camera);
    if (ray.ray.intersectPlane(ahead, eye)) actor.current?.look(out ? eye : null);
  });

  return (
    <>
      <Camera at={[0, 0.1, 6.4]} look={[0, 0, 0]} across={2.75} sway={0.03} />
      <color attach="background" args={[plain]} />
      <hemisphereLight args={["#f4f0ff", "#e8c4e4", 1.25]} />
      <directionalLight position={[2.5, 5, 6]} intensity={2} color="#fff6e8" />
      <directionalLight position={[-4, 2, -3]} intensity={1.6} color="#bfe0ff" />
      {/* It stays for a moment after it has burst, while the last bits of foil come down. */}
      {step < 1 && !up && <group position-y={-1.62} scale={0.9}><RipPack ref={pack} onStart={() => { sound.tap(); haptic("click"); void finiBody(ids[0]).catch(() => {}); }} onOpen={() => { haptic("heavy"); onOpen(); }} idle={step >= 0} /></group>}
      {step >= 0 && (
        <group>
          {/* Tap anywhere to turn it over: a card still sliding in is easy to miss. */}
          {!up && <mesh position-z={1.2} onPointerDown={onTap}><planeGeometry args={[12, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
          <Card key={id} id={id} up={up} tilt={tilt} />
          {/* The next Fini is loaded while its card is still face down. */}
          <group ref={stand} position={[0, -0.6, 0.55]} scale={0.001}>
            <Actor ref={actor} fini={id} mood={r && r.stars >= 4 ? "thrilled" : "happy"} onReady={() => { if (up) void actor.current?.act(r && r.stars >= 4 ? CHEER : WAVE); }} />
          </group>
        </group>
      )}
      <Bursts ref={burst} />
    </>
  );
}
