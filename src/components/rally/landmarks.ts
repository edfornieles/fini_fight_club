import {createRng} from "../../game/rng"
import {road} from "../../game/rally/course"

export type Shape = "round" | "box" | "cone" | "pole" | "leaf" | "shade" | "speck" | "sprig" | "drum" | "roof" | "light" | "pennant";
type Place=(type:Shape,x:number,y:number,z:number,w:number,h:number,d:number,col:string,angle?:number,lean?:number)=>void;

const cottages=[
 [-15,-8],[-17,-20],[16,-13],[17,2],[-14,15],[-17,29],[16,40],[13,56],[-8,87],[-23,93],[-40,96],[-53,94],[-57,57],[-44,49],[-34,55],
] as const;
export function builtUp(x:number,z:number){
 return cottages.some(([a,b])=>(x-a)**2+(z-b)**2<56)||Math.hypot(x+90,z-12)<26 || (Math.abs(x)<25 && z> -34 && z<70)
}

// Round bakery houses and the hilltop observatory share stepped, flared roofs.
// Use the valley's instance batches so windows and trim don't need separate draws.
export function landmarks(put:Place){
 const rng=createRng(930);
 const wood="#793f3a",gold="#ffbd48",cream="#fff1c7"
 function tower(x:number,z:number,r:number,h:number,roof:string,palace=false){
  const ring=(y:number,width:number,height:number,color:string)=>put("drum",x,y,z,width,height,width,color)
  ring(h/2-.65,r,h+1.3,rng.pick([cream,"#ffe2ac","#fff4df"]))
  ring(.34,r*1.04,.72,"#bb7970")
  ring(h-.38,r*1.04,.24,wood)
  ring(h-.1,r*1.12,.26,gold)
  const rise=r*(palace?2.55:1.23)
  for(let k=0;k<4;k++){
   const w=r*[1.28,1,.74,.47][k]
   put("roof",x,h+(k+.5)*rise*.22,z,w,rise*.24,w,k%2?roof:palace?"#247091":"#b8493f")
  }
  put("cone",x,h+rise*.99,z,r*.31,rise*.34,r*.31,roof)
  const tip=h+rise*1.15
  put("round",x,tip,z,.32,.43,.32,gold)
  if(palace){
   ring(tip+1,.065,2.4,wood)
   put("pennant",x+1.15,tip+1.65,z,1.16,.63,.07,"#ff5270",0,Math.PI/2)
  }else{
   put("box",x+r*.65,h+r*.56,z,.86,r*1.1,.87,"#b36146")
   put("box",x+r*.65,h+r*1.11,z,1.08,.33,1.08,cream)
  }
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5
   function trim(y:number,w:number,height:number,depth:number,color:string,offset=0){
    put("box",x+Math.sin(a)*(r+depth)+Math.cos(a)*offset,y,z+Math.cos(a)*(r+depth)-Math.sin(a)*offset,w,height,.13,color,a)
   }
   trim(h/2,.17,h,-.04,wood,r*.302)
   for(let y=h-1.65;y>1.3;y-=3.1){
    trim(y,1.18,1.81,0,wood)
    trim(y,.92,1.51,.04,"#ffdf81")
    trim(y,.09,1.52,.08,wood)
    trim(y+.14,1,.1,.1,wood)
    trim(y-.88,1.45,.19,.14,cream)
    if(!palace && y>3)for(let j=-2;j<=2;j++)put("leaf",x+Math.sin(a)*(r+.26)+Math.cos(a)*j*.26,y-.71,z+Math.cos(a)*(r+.26)-Math.sin(a)*j*.26,.21,.18,.24,j%2?"#ff6083":"#698934")
   }
  }
  put("shade",x+1,.017,z,r*1.46,.006,r*1.18,"#513044")
 }
 for(const [x,z] of cottages)tower(x,z,rng.range(3.4,4.6),rng.pick([5.1,7.8,8.4]),rng.pick(["#f77545","#f29547","#df5352"]))
 tower(-90,12,7,23,"#3ab9c1",true)
 for(let i=0;i<8;i++){
   const a=Math.PI*i/4
   tower(-90+Math.cos(a)*13,12+Math.sin(a)*13,3.8,i%2?14:10,"#3ab9c1",true)
 }
 // Lantern strings curve down between matching posts, well above the racing line.
 for(const s of [19,45,86,403,426,451,477,502,574]){
  const grove=s>=403&&s<=502
  for(const n of [-1,1]){
   const p=road(s,n*8.7)
   put("pole",p.x,4,p.z,.18,8,.18,wood)
   put("light",p.x,8,p.z,.31,.46,.31,"#ffe989")
  }
  for(let i=-10;i<=10;i++){
   const p=road(s,i*.84),y=6.3+1.6*(i/10)**2
   put("box",p.x,y,p.z,.93,.05,.055,wood,p.yaw,-i*.037)
   if(grove){
    if(i%2)continue
    put("pole",p.x,y-.39,p.z,.027,.78,.027,wood)
    put("light",p.x,y-.93,p.z,.27,.42,.27,i%4?"#fff3aa":"#a1fff1")
    put("drum",p.x,y-.56,p.z,.18,.13,.18,gold)
    put("drum",p.x,y-1.31,p.z,.16,.15,.16,gold)
   }else put("pennant",p.x,y-.43,p.z,.36,.85,.07,["#ef4859","#ffc94f","#38b4ac",cream][(i+10)%4],p.yaw,Math.PI)
  }
 }
}
