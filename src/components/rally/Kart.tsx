import {Suspense,useRef} from "react";
import {RoundedBox} from "@react-three/drei";
import {useFrame} from "@react-three/fiber";
import type {Group,Object3D} from "three";
import {FiniModel} from "../three/FiniModel";
import {ArenaErrorBoundary} from "../three/ArenaErrorBoundary";
import {applyExpression} from "../../lib/finiFaceMood";
import {ramp,road,wrap} from "../../game/rally/course";
import {clamp,type Race} from "../../game/rally/race";

const paints=["#fb2441","#13adc4","#f99222","#a46ae3","#65c628"];
export function altitude(car:Race["cars"][number]){
 const d=wrap(car.distance);
 if(car.air)return Math.sin(Math.PI*car.air)*2.9+car.air;
 return d>=ramp-7 && d<ramp && Math.abs(car.lane)<2.9?(d-ramp+7)*.15:0;
}
const faces={
 smile:[0,0,0],focused:[0,3,2],zoom:[7,7,1],whoa:[4,6,1],bump:[8,5,3],happy:[1,7,0],ready:[7,1,1],blink:[2,0,0]
};
function SpareDriver(){
 return <group position-y={.94}>
 <mesh><sphereGeometry args={[.5]}/><meshStandardMaterial color="#fff4df"/></mesh>
 {[-1,1].map(n=><mesh key={n} position={[.17*n,0,.467]}><sphereGeometry args={[.047]}/><meshBasicMaterial color="#2a2240"/></mesh>)}
 <mesh position={[0,-.055,.49]} rotation-z={Math.PI}><torusGeometry args={[.066,.018,6,12,Math.PI]}/><meshBasicMaterial color="#381f26"/></mesh>
 </group>
}
export function Kart({race,index,id,preview}:{race:Race;index:number;id:number;preview:boolean}){
 const base=useRef<Group>(null),body=useRef<Group>(null),driver=useRef<Group>(null),fire=useRef<Group>(null),wheels=useRef<Group>(null);
 const rig=useRef<Object3D|null>(null),last=useRef("");
 const color=paints[index];
 useFrame(({clock})=>{
  const car=race.cars[index],p=road(car.distance,car.lane),height=altitude(car),t=clock.elapsedTime;
  base.current!.visible=!index||(!car.finishTime && Math.abs(car.distance-race.cars[0].distance)<96);
  base.current!.position.set(p.x,0,p.z);
  base.current!.rotation.y=p.yaw;
  const b=body.current!,drift=!index&&race.drifting,boost=index?car.turbo>0:race.boost>0;
  b.position.y=height+.012*Math.sin(t*27);
  b.rotation.set(car.air?Math.cos(car.air*Math.PI)*.18:0,-car.slide*(drift?.038:.015),-car.slide*.009+(index===0&&race.bump?Math.sin(t*35)*.08:0));
  driver.current!.rotation.z=car.slide*.019+Math.sin(t*3)*.023;
  driver.current!.rotation.x=boost?-.12:drift?.12:0;
  wheels.current!.children.forEach(w=>w.rotation.x=car.distance/.324)
  fire.current!.visible=boost||drift;
  fire.current!.scale.z=(boost?1.9:.48)*(.94+.16*Math.sin(t*49));
  if(index===0 && rig.current){
    const expression=race.finished?"happy":race.bump?"bump":car.air?"whoa":race.charge===1?"ready":boost?"zoom":race.passed?"happy":drift?"focused":t%3.7<.13?"blink":"smile";
    if(last.current!==expression){
      const [eyes,mouth,brows]=faces[expression];
      if(applyExpression(rig.current,{eyes,mouth,brows}))last.current=expression;
    }
  }
 })
 return <group ref={base} visible={!preview||!index}>
  <mesh position-y={.056} rotation-x={-Math.PI/2} scale={[1.14,1.4,1]}><circleGeometry args={[1,24]}/><meshBasicMaterial color="#573333" transparent opacity={.32} depthWrite={false}/></mesh>
  <group ref={body}>
    <group ref={driver} position={[0,.34,-.11]}>
    <ArenaErrorBoundary fallback={<SpareDriver/>} resetKey={id}>
    <Suspense fallback={<SpareDriver/>}><FiniModel tokenId={id} rigRef={rig} clip="fin_happy_idle" timeScale={.7}/></Suspense>
    </ArenaErrorBoundary>
    </group>
    <RoundedBox args={[1.54,.25,2.21]} radius={.11} smoothness={2} position-y={.274}><meshStandardMaterial color="#30233b"/></RoundedBox>
    <RoundedBox args={[1.48,.43,2.12]} radius={.19} smoothness={2} position-y={.49}><meshStandardMaterial color={color} roughness={.28}/></RoundedBox>
    <mesh position={[0,.55,.71]} scale={[.77,.34,.58]}><sphereGeometry args={[1,24,12]}/><meshStandardMaterial color={color} roughness={.24}/></mesh>
    <mesh position={[0,.58,.729]} scale={[.2,.33,.58]}><sphereGeometry args={[1,20,12]}/><meshStandardMaterial color="#fff5d4"/></mesh>
    <mesh position={[0,.85,.42]} rotation-x={-1}><torusGeometry args={[.255,.036,8,24]}/><meshStandardMaterial color="#422939"/></mesh>
    <group ref={wheels}>
     {[-1,1].flatMap(n=>[-1,1].map(f=><group key={n+"-"+f} position={[n*.77,.349,f*.69]}>
      <group rotation-z={Math.PI/2}>
       <mesh><cylinderGeometry args={[.342,.342,.41,24]}/><meshStandardMaterial color="#282336"/></mesh>
       <mesh position-y={-n*.21}><cylinderGeometry args={[.225,.225,.04,16]}/><meshStandardMaterial color="#ffba35"/></mesh>
       <mesh position-y={-n*.24}><cylinderGeometry args={[.125,.125,.056,6]}/><meshStandardMaterial color="#fff2d1"/></mesh>
      </group>
     </group>))}
    </group>
    {[-1,1].map(n=><group key={n}>
      <mesh position={[n*.48,.586,1.094]}><sphereGeometry args={[.148]}/><meshStandardMaterial color="#fff8ba" emissive="#ffe58e" emissiveIntensity={.5}/></mesh>
      <mesh position={[n*.45,.489,-1.06]} rotation-x={1.57}><cylinderGeometry args={[.154,.154,.26,16]}/><meshStandardMaterial color="#524766"/></mesh>
      <mesh position={[n*.45,.489,-1.197]}><circleGeometry args={[.113,14]}/><meshBasicMaterial color="#ff7041" side={2}/></mesh>
      <mesh position={[n*.52,.69,-.86]}><boxGeometry args={[.07,.39,.19]}/><meshStandardMaterial color="#323045"/></mesh>
    </group>)}
    <RoundedBox args={[1.8,.135,.37]} radius={.055} smoothness={1} position={[0,.9,-.94]}><meshStandardMaterial color={color}/></RoundedBox>
    <mesh position={[0,.9,-.94]}><boxGeometry args={[.41,.14,.38]}/><meshStandardMaterial color="#fff7e4"/></mesh>
    <group ref={fire} position-z={-1.2}>
      {[-1,1].map(n=><group key={n} position={[n*.45,.49,0]}>
       <mesh rotation-x={-Math.PI/2} position-z={-.42}><coneGeometry args={[.17,.94,10]}/><meshBasicMaterial color="#51f6ff" transparent opacity={.85}/></mesh>
       <mesh rotation-x={-Math.PI/2} position-z={-.21}><coneGeometry args={[.176,.58,10]}/><meshBasicMaterial color="#fff7a1"/></mesh>
      </group>)}
    </group>
  </group>
 </group>
}

export function leanCamera(slide:number){return clamp(-slide*.004,-.05,.05)}
