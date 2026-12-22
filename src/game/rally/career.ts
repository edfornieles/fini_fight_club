import {award,type Race,type RecordBook} from "./race";
export const cups=[
 {name:"Meadow",pace:.78,unlock:0},
 {name:"Sunset",pace:.93,unlock:2},
 {name:"Moonlit",pace:1.05,unlock:5},
];
export const paints=[
 {name:"Cherry",hex:"#fb2441",unlock:0},
 {name:"Sea glass",hex:"#00bfb5",unlock:1},
 {name:"Blueberry",hex:"#7050f8",unlock:3},
 {name:"Honey gold",hex:"#ffa512",unlock:6},
 {name:"Rose petal",hex:"#fc72bd",unlock:10},
];
export const prizes=[35,28,22,16,12];
export type Trace=number[][]; // time, metres, lane, height
export type CupResult={time:number;place:number;trace:Trace;seed:number};
export type Career=RecordBook & {cups?:Record<number,CupResult>;paint?:number}
export function settle(old:Career|null,r:Race,trace:Trace,paint:number){
 if(!r.finished||!r.cars[0].finishTime)throw new Error("Finish the race first");
 const previous=old?.cups?.[r.cup];
 const best=!previous||r.elapsed<previous.time;
 const firstPodium=r.place<=3&&(!previous||previous.place>3);
 const result={place:Math.min(previous?.place??5,r.place),time:best?r.elapsed:previous.time,trace:best?trace:previous.trace,seed:best?r.seed:previous.seed};
 const book:Career={...award(old,r),paint,cups:{...old?.cups,[r.cup]:result}};
 return {book,best,firstPodium,amount:prizes[r.place-1]+(firstPodium?25:0)};
}
export function ghostAt(trace:Trace,t:number){
 if(!trace.length||t>trace[trace.length-1][0])return null;
 let lo=0,hi=trace.length-1;
 while(hi-lo>1){
  const m=(lo+hi)>>1;
  if(trace[m][0]>t)hi=m;else lo=m;
 }
 const a=trace[lo],b=trace[hi],f=(t-a[0])/(b[0]-a[0]||1);
 return {distance:a[1]+(b[1]-a[1])*f,lane:a[2]+(b[2]-a[2])*f,height:a[3]+(b[3]-a[3])*f};
}
