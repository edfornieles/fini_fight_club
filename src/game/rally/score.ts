import type {Race} from "./race";
// Original 6/8 chase theme. Bowed chords, plucked bass, flute and a little drum.
export function createScore(ctx:AudioContext){
 const bus=ctx.createGain();bus.gain.value=.34;bus.connect(ctx.destination);
 const motor=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
 motor.type="sawtooth";filter.frequency.value=280;level.gain.value=0;
 motor.connect(filter).connect(level).connect(bus);motor.start();
 const note=(type:OscillatorType,hz:number,at:number,duration:number,volume:number,end=hz,attack=.015)=>{
  const o=ctx.createOscillator(),v=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+duration);
  v.gain.setValueAtTime(.0001,at);v.gain.linearRampToValueAtTime(volume,at+attack);v.gain.exponentialRampToValueAtTime(.0001,at+duration);
  o.connect(v).connect(bus);o.start(at);o.stop(at+duration+.015);
 }
 const chords=[[50,57,66],[45,52,64],[47,54,62],[43,50,59],[50,57,66],[42,49,57],[43,50,62],[45,52,61]]
 const tune=[74,0,76,78,81,78,76,0,73,69,73,76,78,0,81,83,81,78,79,0,76,74,0,71,69,74,78,81,0,86,85,81,78,76,0,73,71,74,79,83,81,79,76,0,73,69,0,0]
 const hz=(m:number)=>440*2**((m-69)/12);
 let beat=0,next=0,voiceAt=0,pass=false,hurt=false,jump=false,warn=false;
 function voice(base:number,up:boolean){
  const t=ctx.currentTime;
  if(t<voiceAt)return;voiceAt=t+.62;
  for(let i=0;i<3;i++){
   const f=base*(up?[.86,1,1.28]:[1.35,1,.83])[i];
   note("sine",f,t+i*.09,.158,.26,f*(up?1.36:.67));
   note("triangle",f*2,t+i*.09,.13,.045,f*2.24);
  }
 }
 return {
 stop(){motor.stop();bus.disconnect()},
 update(r:Race,id:number,playing:boolean){
 const t=ctx.currentTime;
 bus.gain.setTargetAtTime(playing?.34:0,t,.025);
 if(!playing)return;
 const c=r.cars[0],speed=c.speed/40;
 motor.frequency.setTargetAtTime(42+speed*89+(r.throttle?14:0)+(r.boost?23:0)+Math.sin(t*26)*2,t,.06);
 level.gain.setTargetAtTime(c.air?.03:r.throttle?.16:.06,t,.05);
 filter.frequency.setTargetAtTime(150+370*speed,t,.07);
 const danger=r.shots.some(s=>s.target===0),pitch=450+(id%9)*31;
 if((r.bump&&!hurt)||(danger&&!warn))voice(pitch,false);
 else if((r.passed&&!pass)||(c.air&&!jump))voice(pitch,true);
 pass=!!r.passed;hurt=!!r.bump;jump=!!c.air;warn=danger;
 const unit=r.lap===3?.127:.151;
 next=Math.max(next,t);
 while(next<t+.22){
 const k=beat%48,chord=chords[Math.floor(k/6)],m=tune[k];
 if(k%6===0)for(const n of chord)note("triangle",hz(n+12),next,unit*8,.074,hz(n+12)*1.003,.14)
 if(k%3===0){note("triangle",hz(chord[k%6===0?0:1]-12),next,unit*3,.24);note("sine",126,next,.14,.23,44)}
 if(m){note("sine",hz(m),next,unit*2.35,.18,hz(m)*1.006);note("triangle",hz(m)*2,next,unit*1.4,.026)}
 else note("triangle",hz(chord[1]+12),next,.14,.12)
 beat++;next+=unit;
 }
 }}
}
