import { useMemo,useRef } from "react";
import { Canvas,useFrame } from "@react-three/fiber";
import { newRace } from "../../game/rally/race";
import { Kart } from "./Kart";
import * as T from "three";

function Stars() {
  const shape = useMemo(() => {
    const path = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.48 : 1;
      if (i === 0) path.moveTo(0, 1);
      else path.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    path.closePath();
    return path;
  }, []);
  return (
    <>
      {[
        [-1.83, 1.67, 0.22],
        [1.37, 1.58, 0.29],
        [1.96, 0.93, 0.16],
        [-1.49, 2.24, 0.12],
      ].map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0]} rotation={[0.15, -0.28, i % 2 ? -0.33 : 0.37]} scale={r}>
          <extrudeGeometry
            args={[shape, { depth: 0.25, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }]}
          />
          <meshStandardMaterial color="#ffae0a" emissive="#ff8500" emissiveIntensity={0.29} />
        </mesh>
      ))}
    </>
  );
}
function Chase({driver}:{driver:number}){
 const race=useMemo(()=>{
 const r=newRace();r.cars.forEach(c=>{c.lane=0;c.distance=0});return r
 },[]);
 const group=useRef<T.Group>(null);
 const reduced=useMemo(()=>matchMedia("(prefers-reduced-motion: reduce)").matches,[]);
 useFrame(({clock})=>{
 const t=reduced?0:clock.elapsedTime;
 group.current!.children.forEach((car,i)=>{
  if(i===0){
    car.position.set(-.54+.06*Math.sin(t*2),-.88+.15*Math.sin(3*t),.42)
    car.rotation.set(-.08+.13*Math.cos(t*3),-.63+.12*Math.sin(t*2),.27+.16*Math.sin(t*3.7))
  }else{
    car.position.set(i===1?1.32:.17,(i===1?-.26:.72)+.055*Math.sin(t*4+i),i===1?-.66:-1.55);
    car.rotation.set(.15,-.75+.09*Math.sin(t*2+i),-.08*Math.sin(t*3+i))
  }
 })
 })
 const ids=[driver,...[121,1179,1077].filter(n=>n!==driver).slice(0,2)]
 return <group ref={group}>{ids.map((id,i)=><group key={id} scale={[.93,.57,.49][i]}><Kart race={race} index={i} id={id} chase preview/></group>)}</group>
}
export default function RallyArt({ driver }: { driver: number }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.15, 6], fov: 36 }} gl={{ alpha: true, antialias: true }}>
      <hemisphereLight args={["#fff9f2", "#ffd4bb", 1.9]} />
      <directionalLight position={[-3, 6, 5]} intensity={2.1} />
      <directionalLight position={[4, 3, -4]} intensity={2.4} />
      <group position-y={-1.21}><Stars/></group>
      <Chase driver={driver}/>
    </Canvas>
  );
}
