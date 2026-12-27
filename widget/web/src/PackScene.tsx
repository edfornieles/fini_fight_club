/** The pack, the same one as on the website (RipPack.tsx): press it and it rips. Then each Fini steps out of its card. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Color, ExtrudeGeometry, type Group, Plane, Raycaster, ShaderMaterial, Shape, SRGBColorSpace, Vector2, Vector3 } from "three";
import { RipPack, type RipApi } from "../../../src/components/home/RipPack";
import { Actor, type ActorApi } from "./Actor";
import { Bursts, type BurstApi } from "./Bursts";
import { Camera } from "./camera";
import { CHEER, WAVE } from "./clips";
import { FAMILY, rarity } from "./families";
import { byId } from "./game";
import { drawLogo } from "./logo";
import { finiBody } from "./models";
import { haptic } from "./native";
import { sound } from "./sound";

function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, inner = 0.46) {
  g.beginPath();
  for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin((i * Math.PI) / 5) * r * (i % 2 ? inner : 1), y - Math.cos((i * Math.PI) / 5) * r * (i % 2 ? inner : 1));
  g.closePath();
}

// ------------------------------------------------------------------ cards

const CW = 2.05, CH = 2.95;
function cardFace(id: number) {
  const f = byId.get(id)!, fam = FAMILY[f.family], r = rarity(f), c = new Color(fam.color);
  const css = (l: number) => `#${c.clone().lerp(new Color("#ffffff"), l).getHexString()}`;
  return canvas(820, 1180, (g) => {
    const edge = g.createLinearGradient(0, 0, 820, 1180);
    if (r.stars >= 5) ["#ffe27a", "#fff8dc", "#f7b733", "#fff1b0", "#ffcf4d"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else if (r.stars === 4) ["#ff9cd6", "#ffe8a3", "#9af0c8", "#8fd0ff", "#c9a7ff"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else if (r.stars === 3) ["#dff3ff", "#9ed8ff", "#f4fbff", "#8fc6f4", "#e2f4ff"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else { edge.addColorStop(0, "#ffffff"); edge.addColorStop(1, css(0.7)); }
    g.fillStyle = edge;
    g.fillRect(0, 0, 820, 1180);
    const sky = g.createRadialGradient(410, 520, 40, 410, 560, 720);
    sky.addColorStop(0, css(0.62));
    sky.addColorStop(0.55, css(0.4));
    sky.addColorStop(1, css(0.12));
    g.fillStyle = sky;
    g.beginPath();
    g.roundRect(36, 36, 748, 1108, 46);
    g.fill();
    g.save();
    g.clip();
    g.translate(410, 560);
    for (let i = 0; i < 20; i++) {
      g.rotate(Math.PI / 10);
      g.fillStyle = "rgba(255,255,255,.2)";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-58, -1000);
      g.lineTo(58, -1000);
      g.fill();
    }
    g.restore();
    g.fillStyle = "rgba(255,255,255,.93)";
    g.beginPath();
    g.roundRect(70, 904, 680, 206, 40);
    g.fill();
    g.textAlign = "center";
    g.fillStyle = "#16121d";
    g.font = "700 96px 'Familjen Grotesk'";
    g.fillText(f.name, 410, 998);
    g.font = "500 40px 'Familjen Grotesk'";
    g.fillStyle = "#6d5c80";
    g.fillText(`${fam.name} · ${f.clan}`, 410, 1064, 640);
    g.fillStyle = "rgba(255,255,255,.93)";
    g.beginPath();
    g.roundRect(70, 70, 88 + r.stars * 50, 82, 41);
    g.fill();
    for (let i = 0; i < r.stars; i++) {
      g.fillStyle = r.stars >= 4 ? "#f2a516" : "#8d7aa5";
      star(g, 138 + i * 50, 113, 23);
      g.fill();
    }
  });
}
const cardBack = () => canvas(820, 1180, (g) => {
  const bg = g.createLinearGradient(0, 0, 820, 1180);
  bg.addColorStop(0, "#b79bff");
  bg.addColorStop(1, "#6fbcf0");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 820, 1180);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(36, 36, 748, 1108, 46);
  g.fill();
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.14 + (i % 5) * 0.06})`; star(g, 80 + (Math.abs(Math.sin(i * 91.7) * 9973) % 660), 80 + (Math.abs(Math.sin(i * 47.3) * 7919) % 1020), 9 + (i % 4) * 7); g.fill(); }
  drawLogo(g, 410, 590, 640);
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
