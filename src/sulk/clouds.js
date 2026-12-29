// Every cloud in the game: far ones, the ones you ride, and the sulks. Each is a few fat puffs that melt into one
// smooth shape: white where it faces you, sky blue on top, a little pink underneath, and a soft bright edge.
import * as THREE from "three";
import { KIND } from "./world.js";
import { light, mood } from "./light.js";

const MAX = 10, dice = (seed) => { let k = seed * 7919 + 1; return () => ((k = (k * 16807) % 2147483647) - 1) / 2147483646; };
/** A heap of puffs [x, y, z, r]. `melt` is how far they run into each other. */
export function cluster(balls, { seed = 1, melt = 0.06 } = {}) {
  const r = dice(seed), all = balls.slice(0, MAX).map((b) => [...b, r()]);
  return { all, melt, low: Math.min(...all.map((b) => b[1] - b[3])), high: Math.max(...all.map((b) => b[1] + b[3])) };
}

const VERT = `uniform vec4 box;varying vec2 p;void main(){p=box.xy+position.xy*box.zw;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);}`;
const FRAG = `varying vec2 p;uniform vec4 b[${MAX}];uniform vec2 deep;uniform int count,steps;uniform float time,veil,seed,melt,joy,hit,fade,flash,haze,low,high;uniform vec3 key,mist,rim,g1,g2,g3,c1,c2,c3;
float h1(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){
  float px=length(vec2(dFdx(p.x),dFdy(p.x)))+1e-5,z=-9.,best=9.,halo=0.; vec3 G=vec3(0.,0.,1.);
  for(int i=0;i<count;i++){ vec2 d=p-b[i].xy; halo+=exp((b[i].w-length(d))*7.); float R=b[i].w+melt*1.7,q=R*R-dot(d,d); if(q>0.&&b[i].w>.012)z=max(z,b[i].z+sqrt(q)); } // start just above the puffs
  // Mist: it clings to the outline, curls slowly upwards and changes colour as it goes
  float away=max(0.,-log(max(halo,1e-20))/7.),m=0.; vec3 fog=vec3(1.); vec2 w=p*1.5+vec2(seed*3.7,-time*.13);
  if(veil>0.&&(halo<9.||p.y<low+(high-low)*.6)){ float a1=vn(w+vec2(time*.05,0.)),a2=vn(w*2.3+vec2(a1*1.6-time*.07,a1)); float curl=a1*.55+a2*.45;
    m=smoothstep(.3,.98,curl+.3*exp(-away*5.)-away*.35+.12*smoothstep(0.,.5,p.y-high+.3))*smoothstep(.56,.0,away)*veil*.72;
    fog=mix(vec3(1.),mix(vec3(.80,.76,1.),mix(vec3(1.,.82,.93),vec3(.76,.95,1.),smoothstep(.3,.7,a2)),smoothstep(.25,.75,vn(w*.7+9.+time*.05))),.62); fog=mix(fog,g1,.3*(1.-joy));
    vec2 c=p*3.4+vec2(seed,-time*.16),ci=floor(c),cf=fract(c)-.5; float k=h1(ci+seed),tw=pow(max(0.,sin(time*(1.1+k*1.6)+k*40.)),7.)*step(.74,k); cf-=(vec2(h1(ci+3.),h1(ci+7.))-.5)*.5; vec2 ac=abs(cf);
    float star=smoothstep(.16,.0,length(cf))*.5+smoothstep(.2,.0,ac.x*7.+ac.y)+smoothstep(.2,.0,ac.x+ac.y*7.); star=min(1.,star*tw)*smoothstep(.62,.2,away)*step(.001,away+.02)*veil; m=max(m,star); fog=mix(fog,vec3(1.35,1.3,1.15),star); }
  if(z<-8.){ if(m<.004)discard; gl_FragColor=vec4(mix(fog,mist,haze*.8),m*fade); return; }
  for(int s=0;s<16;s++){ if(s>=steps)break; float sum=0.; vec3 g=vec3(0.),q=vec3(p,z);
    for(int i=0;i<count;i++){ if(b[i].w<.012)continue; vec3 v=q-b[i].xyz; float l=length(v),e=exp((b[i].w-l)/melt); sum+=e; g+=v*(e/max(l,1e-4)); }
    float d=-melt*log(max(sum,1e-30)); if(d<best){best=d;G=g/max(sum,1e-30);}
    if(d<px*.4||z<deep.y)break; z-=max(d,.004); }
  float a=clamp(1.25-best/(px*1.4),0.,1.); if(a<=0.&&m<.004)discard;
  float fold=1.-clamp(length(G),0.,1.); vec3 N=normalize(G+vec3(0.,0.,1e-4)); float h=clamp((p.y-low)/(high-low),0.,1.);
  vec3 lit=mix(g1,c1,joy),top=mix(g2,c2,joy),under=mix(g3,c3,joy);
  vec3 col=mix(lit,top,smoothstep(.22,1.,N.y)*.72); col=mix(col,under,smoothstep(.12,-.85,N.y)*.85); col=mix(col,under,(1.-h)*(1.-h)*.26);
  col=mix(col,mix(under,top,.45),smoothstep(.0,.34,fold)*.85);
  float side=1.-max(N.z,0.); col=mix(col,top,smoothstep(.35,.85,side)*.35); col+=(vec3(1.)-col)*smoothstep(.8,1.,side)*mix(.35,.75,joy);
  float gloss=max(dot(N,normalize(vec3(-.3,.42,.86))),0.); col+=lit*pow(gloss,18.)*.1; col*=mix(vec3(1.),key,.22);
  col+=hit*vec3(.5,.32,.12)*(.5+.5*N.z)+flash*vec3(.14,.13,.22);
  if(veil>0.&&h<.62){ float low2=vn(w*1.2+vec2(time*.08,3.)); col=mix(col,fog,smoothstep(.42,.85,low2)*(1.-smoothstep(.0,.6,h))*.55*veil); } if(veil>0.){ col+=fog*smoothstep(.75,1.,side)*.1*veil; }
  col=mix(col,mist,haze*(1.-.35*h)); float all=a+m*(1.-a); gl_FragColor=vec4((col*a+mix(fog,mist,haze*.8)*m*(1.-a))/max(all,1e-3),all*fade); }`;
//                facing you, on top, underneath
const GLOOM = [["#c3cdff", "#8c9cf0", "#6472cf"], ["#c0e6ff", "#80bcf2", "#5088d4"], ["#e2ccff", "#b394f0", "#8464cc"], ["#b9bdf8", "#7f84dc", "#5254b4"]], WHITE = ["#ffffff", "#c9d6ff", "#eccfdd"];
export function skin({ gloom = GLOOM[0], glad = WHITE, joy = 0, haze = 0, steps = 15, veil = 1, ...rest } = {}) {
  const v = (value) => ({ value }), c = (x) => v(new THREE.Color(x));
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: FRAG, uniforms: { b: v(Array.from({ length: MAX }, () => new THREE.Vector4())), box: v(new THREE.Vector4()), deep: v(new THREE.Vector2()), melt: v(0.06), count: v(0), steps: v(steps), veil: v(veil), seed: v(Math.random() * 40), time: v(0), joy: v(joy), hit: v(0), fade: v(1), flash: v(0), haze: v(haze), low: v(-1), high: v(1), apart: v(0), jolt: v(0), grow: v(1), fluff: v(1), turn: v(0), nod: v(0), push: v(new THREE.Vector2()), key: v(light.key), rim: v(light.rim), mist: v(light.mist), g1: c(gloom[0]), g2: c(gloom[1]), g3: c(gloom[2]), c1: c(glad[0]), c2: c(glad[1]), c3: c(glad[2]) }, ...rest });
}
const QUAD = new THREE.PlaneGeometry(2, 2);
/** Moves every ball a little: breathing, turning, wobbling when hit, drifting apart at the end. */
function settle(shape, u) {
  const t = u.time.value, apart = u.apart.value, jolt = u.jolt.value, grow = u.grow.value, fl = u.fluff.value, push = u.push.value, sy = Math.sin(u.turn.value), cy = Math.cos(u.turn.value), sp = Math.sin(u.nod.value), cp = Math.cos(u.nod.value), near = 0.35 + 0.65 * grow;
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
  const turn = (x, y, z, out) => { const X = x * cy + z * sy, Z = z * cy - x * sy; out[0] = X; out[1] = y * cp - Z * sp; out[2] = Z * cp + y * sp; return out; }, at = settle.at ??= [0, 0, 0];
  shape.all.forEach(([x, y, z, r, m], i) => {
    const s = m * 6.283, gone = Math.min(1, Math.max(0, apart * 1.5 - m * 0.5)), R = r * (1 + 0.03 * Math.sin(t * 1.7 + s) + jolt * 0.1 * Math.sin(t * 23 + s * 3)) * grow * (1 + gone * 0.3) * (1 - gone * gone), l = Math.hypot(x, y + 0.25) || 1;
    turn(x * near, y * near, z * near, at);
    const X = at[0] + Math.sin(t * 0.8 + s) * 0.012 * fl + (x / l) * gone * (1.1 + m * 1.6) + Math.sin(s * 3) * 0.5 * gone * gone + push.x * (0.4 + m), Y = at[1] + Math.cos(t + s * 1.7) * 0.014 * fl + ((y + 0.25) / l) * gone * (1.1 + m * 1.6) + 1.2 * gone * gone + push.y * (0.4 + m);
    u.b.value[i].set(X, Y, at[2], Math.max(0, R)); x0 = Math.min(x0, X - R); x1 = Math.max(x1, X + R); y0 = Math.min(y0, Y - R); y1 = Math.max(y1, Y + R); z0 = Math.min(z0, at[2] - R); z1 = Math.max(z1, at[2] + R);
  });
  u.deep.value.set(z1 + 0.16, z0 - 0.05); u.melt.value = shape.melt;
  const pad = 0.14 + (u.veil.value > 0 ? 0.4 : 0); u.count.value = shape.all.length; u.box.value.set((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + pad, (y1 - y0) / 2 + pad);
}
export function makeCloud(shape, opts) { const m = new THREE.Mesh(QUAD, skin(opts)), u = m.material.uniforms; m.frustumCulled = false; u.low.value = shape.low; u.high.value = shape.high; m.onBeforeRender = () => { settle(shape, u); m.material.uniformsNeedUpdate = true; }; return m; }

// Four sulks. The biggest puff is the face, a little in front; the rest are its cheeks and hair.
const SHAPE = [
  () => cluster([[0, 0, 0.14, 0.52], [-0.58, -0.13, 0.14, 0.4], [0.59, -0.16, 0.14, 0.36], [-0.16, 0.42, -0.08, 0.38], [0.3, 0.6, -0.14, 0.21], [-0.2, -0.3, 0.12, 0.36], [0.22, -0.3, 0.12, 0.35]], { seed: 11, melt: 0.055 }),
  () => cluster([[0, 0, 0.16, 0.54], [-0.72, -0.12, 0.14, 0.45], [0.74, -0.16, 0.14, 0.4], [-0.34, 0.46, -0.1, 0.38], [0.34, 0.38, -0.12, 0.32], [1.14, -0.28, 0, 0.19], [0.04, -0.28, 0.14, 0.42]], { seed: 23, melt: 0.055 }),
  () => cluster([[0, 0.04, 0.18, 0.6], [-0.74, -0.14, 0.2, 0.48], [0.74, -0.14, 0.2, 0.48], [-0.4, 0.56, -0.12, 0.38], [0.44, 0.5, -0.12, 0.42], [-0.28, -0.4, 0.14, 0.42], [0.28, -0.4, 0.14, 0.42]], { seed: 37, melt: 0.06 }),
  () => cluster([[0, 0, 0.2, 0.78], [-1.0, -0.2, 0.26, 0.62], [1.0, -0.2, 0.26, 0.62], [-0.6, 0.66, -0.12, 0.54], [0.56, 0.7, -0.12, 0.6], [-1.54, -0.42, 0, 0.27], [1.54, -0.42, 0, 0.25], [-0.4, -0.5, 0.18, 0.54], [0.42, -0.5, 0.18, 0.54]], { seed: 5, melt: 0.075 }),
];
const shapes = [], shapeOf = (k) => (shapes[k] ??= SHAPE[k]());
let under, over;
/** The cloud a Finiboo rides: one half behind its feet and one in front, so it sinks in a little. */
export function makePerch(place = 0) {
  under ??= cluster([[-0.12, -0.1, 0, 0.44], [0.4, -0.16, 0, 0.36], [-0.62, -0.26, 0, 0.3]], { seed: 3, melt: 0.045 });
  over ??= cluster([[-0.16, -0.44, 0.14, 0.42], [0.42, -0.4, 0.06, 0.34], [0.84, -0.34, 0, 0.2], [-0.7, -0.36, 0, 0.26]], { seed: 8, melt: 0.045 });
  const opts = { gloom: ["#b7c3ff", "#8496ec", "#6070cc"], joy: 1, veil: 0.75 }, a = makeCloud(under, opts), b = makeCloud(over, opts), g = new THREE.Group(); a.position.z = -0.7; b.position.z = 0.75; b.position.y = -0.03; b.renderOrder = 1; g.add(a, b);
  // The front half may cover its own Finiboo's feet, and never anybody else.
  Object.assign(b.material, { stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilFuncMask: 255 & ~(1 << place) });
  const both = [a.material.uniforms, b.material.uniforms];
  g.set = (name, value) => both.forEach((u) => { u[name].value = value; });
  g.free = () => { a.material.dispose(); b.material.dispose(); };
  return g;
}

// ---- Faces: pixels, like every Finiboo ----
const INK = "#0d0a12", CHEEK = "#ff5a3c", COLD = "#f0708a";
function drawMood(m) {
  const c = document.createElement("canvas"); c.width = 48; c.height = 32; const g = c.getContext("2d"), box = (x, y, w, h, f = INK) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, pair = (f) => { f(12, 1); f(35, -1); };
  const cheek = m === 0 ? COLD : CHEEK; for (const x of [5, 35]) { box(x + 1, 17, 6, 1, cheek); box(x, 18, 8, 3, cheek); box(x + 1, 21, 6, 1, cheek); }
  if (m < 3) pair((x) => { box(x - 1, 8, 3, 7); box(x - 2, 9, 5, 5); box(x - 1, 9, 1, 1, "#fff"); }); // round black eyes
  if (m === 0) { box(8, 4, 2, 2); box(10, 5, 2, 2); box(12, 6, 3, 1); box(38, 4, 2, 2); box(36, 5, 2, 2); box(33, 6, 3, 1); box(22, 16, 4, 1); box(21, 17, 1, 1); box(26, 17, 1, 1); box(20, 18, 1, 1); box(27, 18, 1, 1); } // a small pout
  if (m === 1) { box(9, 6, 2, 1); box(11, 5, 3, 1); box(34, 5, 3, 1); box(37, 6, 2, 1); box(20, 17, 2, 1); box(22, 16, 2, 1); box(24, 17, 2, 1); box(26, 16, 2, 1); }
  if (m === 3) pair((x) => { box(x - 1, 9, 3, 1); box(x - 2, 10, 2, 1); box(x + 1, 10, 2, 1); box(x - 3, 11, 1, 2); box(x + 3, 11, 1, 2); });
  if (m > 1) { box(18, 14, 12, 3); box(19, 17, 10, 1); box(20, 18, 8, 1); box(21, 19, 6, 1); box(22, 17, 4, 2, "#e8695c"); } // a flat-topped grin
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}
const faces = [], faceOf = (m) => (faces[m] ??= drawMood(m)), FACE = new THREE.PlaneGeometry(1.26, 0.84);

let layer = 0;
export class Sulk {
  constructor(scene, s) {
    this.scene = scene; this.kind = s.kind; this.x = s.x; this.y = s.y; this.hp = KIND[s.kind].hp; this.joy = 0; this.jolt = 0; this.age = 0; this.out = 0;
    const boss = s.kind === 3, opts = { gloom: GLOOM[s.kind] }, order = boss ? -60 : -40 + (layer = (layer + 1) % 16) * 2;
    this.body = new THREE.Group(); this.cloud = makeCloud(shapeOf(s.kind), opts); this.cloud.renderOrder = order; this.parts = [this.cloud]; this.body.add(this.cloud);
    this.face = new THREE.Mesh(FACE, new THREE.MeshBasicMaterial({ map: faceOf(0), transparent: true, depthWrite: false })); this.face.renderOrder = order + 1; this.face.position.z = 0.05; this.body.add(this.face);
    scene.add(this.body);
  }
  update(dt) {
    this.age += dt; this.jolt = Math.max(0, this.jolt - dt * 5);
    const full = KIND[this.kind], joy = this.out ? 1 : Math.min(1, Math.max(0, 1 - this.hp / full.hp)), boss = this.kind === 3, hold = boss ? 1.9 : 0.55, t = this.age;
    this.joy += (joy - this.joy) * Math.min(1, dt * 7);
    const grow = 1 - Math.pow(1 - Math.min(1, t * (boss ? 0.8 : 1.6)), 3), apart = Math.min(1, Math.max(0, this.out - hold) / (boss ? 1.5 : 0.8));
    const spin = this.out ? 0 : 1, turn = Math.sin(t * 0.9 + this.x) * 0.3 * spin, nod = Math.sin(t * 1.3 + this.x * 2) * 0.12 * spin;
    for (const m of this.parts) { const u = m.material.uniforms; u.time.value = t + this.kind * 9; u.joy.value = Math.pow(this.joy, 1.3); u.hit.value = this.jolt * 0.55; u.jolt.value = this.jolt; u.flash.value = mood.flash; u.apart.value = apart; u.grow.value = grow; u.fluff.value = 1; u.turn.value = turn; u.nod.value = nod; }
    this.face.material.map = faceOf(this.out ? 3 : this.joy < 0.4 ? 0 : this.joy < 0.72 ? 1 : 2); this.face.material.opacity = Math.min(grow, 1 - apart * 1.6);
    const wob = Math.sin(t * (boss ? 1.6 : 3.4)) * (boss ? 0.022 : 0.045), j = this.jolt * (boss ? 0.03 : 0.1), z = full.size * (this.out ? 1 + Math.sin(Math.min(1, this.out * 3) * Math.PI) * 0.16 : 1);
    this.body.scale.set(z * (1 + wob + j), z * (1 - wob - j), z);
    if (this.out) { this.out += dt; this.y += dt * (boss ? 0.5 : 1.1) * this.out; }
    this.body.position.set(this.x, this.y, boss ? -1.6 : -0.9); this.body.rotation.z = Math.sin(t * 1.7) * (boss ? 0.03 : 0.075) + (this.out ? Math.sin(this.out * 9) * 0.08 : 0);
    const low = [-0.02, -0.03, -0.02, -0.04][this.kind]; this.face.position.set(Math.sin(turn) * 0.42, low - Math.sin(nod) * 0.42, 0.05); this.face.scale.setScalar([0.61, 0.67, 0.74, 1.18][this.kind]); this.face.scale.x *= Math.cos(turn);
    if (this.out > hold + (boss ? 1.6 : 0.85)) this.remove();
    return !this.dead;
  }
  remove() { this.dead = true; this.scene.remove(this.body); this.parts.forEach((m) => m.material.dispose()); this.face.material.dispose(); }
}
