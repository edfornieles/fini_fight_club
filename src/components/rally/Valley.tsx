import {useLayoutEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {createRng} from "../../game/rng";
import {bend,length,nearTrack,ramp,road} from "../../game/rally/course";

function painting(){
 const c=document.createElement("canvas");c.width=4096;c.height=1024;
 const g=c.getContext("2d")!,rng=createRng(25);
 const sky=g.createLinearGradient(0,0,0,610);
 sky.addColorStop(0,"#377dd7");sky.addColorStop(.56,"#6bcff4");sky.addColorStop(1,"#fff9cd");
 g.fillStyle=sky;g.fillRect(0,0,c.width,c.height);
 function dab(x:number,y:number,r:number,h:number,color:string){
 g.fillStyle=color;g.beginPath();g.ellipse(x,y,r,h,0,0,Math.PI*2);g.fill();
 }
 for(let i=0;i<35;i++){
  const x=rng.range(180,3900),y=rng.range(270,522),size=rng.range(45,158);
  for(let j=-6;j<=6;j++){
    const h=size*(1-Math.abs(j)/8)*rng.range(.32,1);
    const cx=x+j*size/6;
    dab(cx,y-h*.4,size*.39,h*.56,"#ddebf4");
    dab(cx,y-h*.63,size*.34,h*.48,"#fffee9");
    for(let k=0;k<18;k++)dab(cx+rng.range(-.35,.35)*size,y-h*rng.next(),rng.range(4,26),rng.range(2,13),"#fffef34a");
  }
  dab(x,y,size*1.58,4,"#fffdeaac");
 }
 for(let j=0;j<3;j++){
  let y=0;
  for(let x=0;x<4096;x++){
   const a=x*Math.PI/2048;
   y=480+j*48+Math.sin(a*12)*44+Math.cos(a*23+j*2)*21+Math.sin(a*87)*5+Math.sin(a*151)*2;
   g.fillStyle=["#96c6d9","#83bbbe","#6da999"][j];
   g.fillRect(x,y,1,410);
   if(j===0){g.fillStyle="#fffbe7ac";g.fillRect(x,y,1,Math.max(0,(445-y)*.71+6*Math.sin(a*209)))}
   if(j===2)dab(x,y,rng.range(1,6),rng.range(1,12),"#6da999");
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}

function Sky(){
 const ref=useRef<T.Mesh>(null);
 const tex=useMemo(painting,[]);
 useFrame(({camera})=>{ref.current!.position.copy(camera.position)});
 return <mesh ref={ref} scale={[-1,1,1]}>
 <cylinderGeometry args={[185,185,272,96,1,true]}/>
 <meshBasicMaterial map={tex} side={T.DoubleSide} fog={false} toneMapped={false}/>
 </mesh>
}

function makeRoad(){
 const pos:number[]=[],colors:number[]=[];
 const paint=new T.Color();
 const strip=(s:number,a:number,b:number,h:number,color:string,end=h)=>{
   const l=road(s,a),r=road(s,b),nl=road(s+1,a),nr=road(s+1,b);
   pos.push(l.x,h,l.z,nl.x,end,nl.z,r.x,h,r.z, r.x,h,r.z,nl.x,end,nl.z,nr.x,end,nr.z);
   paint.set(color);paint.multiplyScalar(.97+.03*Math.sin(s*.36));
   for(let i=0;i<6;i++) colors.push(paint.r,paint.g,paint.b)
 };
 for(let s=0;s<length;s++){
  strip(s,-6.1,6.1,.01,"#dba473");
  for(const side of [-1,1]){
   const band=(x:number,y:number,col:string,h=.018)=>strip(s,side*x,side*y,h,col);
   band(4.7,5.6,"#d49a67");
   band(5.55,5.72,"#fff5cc");
   band(5.72,6.48,Math.floor(s/2)%2?"#fff5db":"#ed6050");
   band(6.48,6.8,"#98b151");
   if(s%6<3)band(.02,.12,"#ffdb9d");
  }
  if(s<2) for(let i=-6;i<6;i++)strip(s,i,i+1,.04,(s+i)%2?"#fff9d9":"#3a4054");
  if(s>=ramp-7 && s<ramp)strip(s,-2.9,2.9,.04+(s-ramp+7)*.15,s%2?"#16bdb4":"#64ffdd",.04+(s-ramp+8)*.15);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo
}

type Prop={x:number;y:number;z:number;w:number;h:number;d:number;col:string;angle:number;lean:number};
type Shape='round'|'box'|'cone'|'pole'|'leaf'|'shade'|'speck';
function landscape(){
 const rng=createRng(371),rand=rng.range;
 const scene:Record<Shape,Prop[]>={round:[],box:[],cone:[],pole:[],leaf:[],shade:[],speck:[]};
 function put(type:Shape,x:number,y:number,z:number,w:number,h:number,d:number,col:string,angle=0,lean=0){
   scene[type].push({x,y,z,w,h,d,col,angle,lean})
 }
 function shadow(x:number,z:number,size:number){
   put("shade",x,.031,z,size,.01,size*.65,"#315e54",.35)
 }
 for(let i=0;i<95;i++){
  const a=i*.24,r=rand(88,155),x=Math.cos(a)*r-80,z=Math.sin(a)*r-10;
  if(!nearTrack(x,z,26))put('round',x,-4,z,rand(10,26),rand(12,39),22,rng.pick(["#82b49a","#84c793","#a5d683"]));
 }
 for(let i=0;i<650;i++){
   const x=rand(-202,46),z=rand(-139,115);
   if(nearTrack(x,z,12) || (x>4&&z>3&&z<31))continue;
   const h=rand(3,11);
   put("pole",x,h*.26,z,h*.045,h*.55,h*.045,"#8b5536",0,rand(-.18,.18));
   shadow(x+1,z,h*.48);
   if(z< -48){
    for(let k=0;k<3;k++) put("cone",x,h*(.43+k*.22),z,h*(.38-k*.07),h*.65,h*(.38-k*.07),["#226c60","#368b68","#60ac66"][k]);
   }else{
    const palette=x< -115?["#de7457","#ff9c53","#ffc75c","#ffe175"]:["#308563","#64ac45","#96d241","#c6e959"];
    for(let k=0;k<10;k++){
     const a=k*2.4,r=k<6?.24:.12,layer=Math.floor(k/3);
     put("leaf",x+Math.sin(a)*r*h,h*(.56+layer*.124),z+Math.cos(a)*r*h,h*.245,h*rand(.17,.26),h*.24,palette[layer],a);
    }
   }
 }
 for(let s=0;s<length;s++){
   const turn=bend(s);
   for(const side of [-1,1]){
    const edge=road(s,side*7.95);
    if(s%3===0){
      put("pole",edge.x,.49,edge.z,.14,1,.14,"#a65b37");
      put("pole",edge.x,1,edge.z,.155,.14,.155,"#ffe0a7");
      const rail=road(s+1.5,side*7.95);
      put("box",rail.x,.56,rail.z,.15,.24,3.2*(1-turn*side*7.95),"#d68b47",rail.yaw);
      if(turn*side<-.018 && s%6===0){
       put("box",edge.x,1.55,edge.z,2.2,1.12,.18,"#d74245",edge.yaw+side*.96);
       for(const n of [-1,1]){
         const a=edge.yaw+side*.96;
         put("box",edge.x-Math.sin(a)*.13,1.55+n*.2,edge.z-Math.cos(a)*.13,.74,.19,.05,"#fff8c2",a,-side*n*.62)
       }
      }
    }
    if(s%12===0){
     const p=road(s,side*8.6);
     put("pole",p.x,1.97,p.z,.065,4,.065,"#b67245");
     put("round",p.x,4,p.z,.14,.14,.14,"#ffc23f");
     const flag=road(s,side*9.34);
     put("box",flag.x,3.38,flag.z,1.45,.82,.065,rng.pick(["#f74d58","#ffbd3e","#19afa7"]),p.yaw,.05);
     put("box",flag.x,3.38,flag.z,.38,.38,.08,"#fff7d5",p.yaw,.785)
    }
    for(let j=0;j<4;j++){
     const bush=road(s+rand(0,1),side*rand(8.8,12.4)),r=rand(.35,1.2);
     put('leaf',bush.x,.18,bush.z,r,r*.85,r,rng.pick(["#57a84b","#8ac93e","#c4d842"]));
     const flower=road(s+rand(0,1),side*rand(6.85,8.7));
     put("speck",flower.x,rand(.16,.39),flower.z,.135,.16,.12,rng.pick(["#fff6bd","#ff7b78","#ffd74a","#fffce6"]));
     const spot=road(s+rand(0,1),side*rand(.3,5.5));
     put("speck",spot.x,.025,spot.z,rand(.025,.115),.006,rand(.06,.27),rng.pick(["#c58f60","#ecc088","#e7b17d"]),spot.yaw)
    }
   }
 }
 return scene
}

function Batch({kind,props}:{kind:Shape;props:Prop[]}){
 const ref=useRef<T.InstancedMesh>(null);
 useLayoutEffect(()=>{
   const o=new T.Object3D(),color=new T.Color();
   props.forEach((p,i)=>{
    o.position.set(p.x,p.y,p.z);o.scale.set(p.w,p.h,p.d);o.rotation.set(0,p.angle,p.lean,"YXZ");o.updateMatrix();
    ref.current!.setMatrixAt(i,o.matrix);ref.current!.setColorAt(i,color.set(p.col))
   });
   ref.current!.computeBoundingSphere()
 },[props]);
 return <instancedMesh ref={ref} args={[undefined,undefined,props.length]}>
 {kind==='box'?<boxGeometry/>:kind==='cone'?<coneGeometry args={[1,1,10]}/>:kind==='pole'?<cylinderGeometry args={[.9,1,1,8]}/>:kind==='speck'?<octahedronGeometry/>:kind==='leaf'?<sphereGeometry args={[1,8,5]}/>:<sphereGeometry args={[1,16,10]}/>}
 {kind==='shade'?<meshBasicMaterial transparent opacity={.19} depthWrite={false}/>:<meshLambertMaterial/>}
 </instancedMesh>
}

function Mill({x,z,yaw}:{x:number;z:number;yaw:number}){
 const wheel=useRef<T.Group>(null)
 useFrame((_,dt)=>{wheel.current!.rotation.z+=dt*.6})
 return <group position={[x,0,z]} rotation-y={yaw}>
 <mesh position-y={5}><cylinderGeometry args={[2.35,3.55,10,24]}/><meshLambertMaterial color="#fff1c8"/></mesh>
 <mesh position-y={12}><coneGeometry args={[3.5,5,24]}/><meshLambertMaterial color="#da4b37"/></mesh>
 <group ref={wheel} position={[0,8,3.1]}>
 {[0,1,2,3].map(i=><group key={i} rotation-z={i*Math.PI/2}>
 <mesh position-y={3}><boxGeometry args={[.2,6,.25]}/><meshLambertMaterial color="#733c28"/></mesh>
 <mesh position={[.52,4,.16]}><boxGeometry args={[1.2,4,.12]}/><meshLambertMaterial color="#ffefbc"/></mesh>
 <mesh position={[.52,5.7,.24]}><boxGeometry args={[1.2,.45,.13]}/><meshLambertMaterial color="#ff5539"/></mesh>
 </group>)}
 <mesh><sphereGeometry args={[.64]}/><meshLambertMaterial color="#ffc83e"/></mesh>
 </group></group>
}
function Gate(){
 const banner=useMemo(()=>{
 const c=document.createElement("canvas");c.width=1024;c.height=128;const g=c.getContext("2d")!;
 g.fillStyle="#ef385b";g.fillRect(0,0,1024,128);g.fillStyle="#fffde6";
 for(let x=0;x<32;x++)for(let y=0;y<4;y++)if((x<7||x>=25)&&(x+y)%2===0)g.fillRect(x*32,y*32,32,32);
 g.textAlign="center";g.font="italic 900 85px sans-serif";g.fillText("FINI RALLY",512,97);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture
 },[])
 return <group>{[-7,7].map(x=><group key={x} position-x={x}>
 <mesh position-y={3}><cylinderGeometry args={[.28,.46,6,18]}/><meshLambertMaterial color="#f44e5a"/></mesh>
 <mesh position-y={6.45}><sphereGeometry args={[.5]}/><meshLambertMaterial color="#ffd942"/></mesh></group>)}
 <mesh position-y={5.5} rotation-y={Math.PI}><planeGeometry args={[14,1.8]}/><meshBasicMaterial map={banner} side={T.DoubleSide}/></mesh></group>
}
export function Valley(){
 const props=useMemo(landscape,[]),track=useMemo(makeRoad,[]);
 return <>
 <color attach="background" args={["#61bef9"]}/>
 <fog attach="fog" args={["#ffeec7",32,138]}/>
 <Sky/>
 <hemisphereLight args={["#fff9ee","#ffdfbe",1.66]}/>
 <directionalLight position={[-20,44,20]} intensity={1.8} color="#fff7e3"/>
 <mesh rotation-x={-Math.PI/2} position-y={-.012}><planeGeometry args={[640,640]}/><meshLambertMaterial color="#a5d544"/></mesh>
 <mesh geometry={track}><meshBasicMaterial vertexColors side={T.DoubleSide}/></mesh>
 {(Object.keys(props) as Shape[]).map(k=><Batch key={k} kind={k} props={props[k]}/>)}
 <Mill x={14} z={22} yaw={-2.5}/><Mill x={-118} z={20} yaw={.15}/><Mill x={-22} z={-58} yaw={-1.9}/>
 <Gate/>
 </>
}
