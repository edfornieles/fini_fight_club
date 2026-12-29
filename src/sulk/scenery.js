// The sky: a wash of colour, a few big far clouds, and the light that goes over everything.
import * as THREE from "three";
import { mood, light } from "./light.js";
import { cluster, makeCloud } from "./clouds.js";
export { mood, light };

/** One look for each round: the sky from top to bottom, sunlight and shade on the clouds. */
const SKIES = [
  { top: "#3d93fa", mid: "#7cc0ff", low: "#d2efff", key: "#fffaf0", amb: "#b9ccff", sun: "#fff2c8", night: 0 },
  { top: "#6a62d8", mid: "#ff9fc0", low: "#ffe0ae", key: "#ffe2c0", amb: "#c79be8", sun: "#ffe0a0", night: 0 },
  { top: "#141f66", mid: "#4257c0", low: "#a8b8ff", key: "#dbe4ff", amb: "#6f80dc", sun: "#f2f5ff", night: 1 },
];
const STORM = { top: "#5468bd", mid: "#8698de", low: "#cdd0f6", key: "#d5d6fb", amb: "#8089d6", sun: "#e6dcff", night: 0 };
const C = Object.fromEntries(["top", "mid", "low", "key", "amb", "sun"].map((k) => [k, { value: new THREE.Color(STORM[k]) }]));
const U = { sunny: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, sunAt: { value: new THREE.Vector2(0, 0.4) }, night: { value: 0 }, rainbow: { value: 0 }, blast: { value: 0 }, shift: { value: 0 } };

const back = new THREE.Scene(), front = new THREE.Scene(), eye = new THREE.OrthographicCamera(-0.5, 0.5, 1, 0, -10, 10);
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, ...C }, vertexShader: "varying vec2 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xy;gl_Position=projectionMatrix*viewMatrix*p;}",
  fragmentShader: `varying vec2 w;uniform float sunny,time,flash,night,rainbow,shift,blast;uniform vec2 sunAt;uniform vec3 top,mid,low,sun;${NOISE}
void main(){ float y=w.y-shift; vec2 d=w-sunAt; float r=length(d),k=clamp(y*1.05,0.,1.);
  vec3 c=mix(low,mid,smoothstep(0.,.5,k)); c=mix(c,top,smoothstep(.4,1.05,k));
  vec2 q=vec2(w.x*1.6+w.y*.9+time*.006,w.y*7.-w.x*2.2); float wisp=vn(q*1.7)*.5+vn(q*4.1+3.)*.3+vn(q*9.)*.2; wisp=smoothstep(.5,.86,wisp)*smoothstep(.45,.7,y)*smoothstep(1.15,.8,y); c=mix(c,mix(low,vec3(1.),.4),wisp*.42);
  float starry=step(.9965,h1(floor(w*230.)))*smoothstep(.35,.7,y)*(.5+.5*sin(time*2.+h1(floor(w*230.))*90.)); c+=starry*night*sunny*1.3;
  c+=sun*(exp(-r*6.)*.3+exp(-r*2.)*.09)*sunny; float disc=smoothstep(.06,.054,r); c=mix(c,sun*vec3(1.55,1.45,1.25),disc*smoothstep(.25,.6,sunny));
  float g=atan(d.y,d.x),ray=vn(vec2(g*5.+time*.04,2.))*.6+vn(vec2(g*13.-time*.05,7.))*.4; c+=sun*smoothstep(.45,.9,ray)*exp(-r*1.4)*.1*sunny*(1.-night*.5);
  float bowr=length(w-vec2(.1,-.05+shift))-.6,bow=smoothstep(.075,.04,abs(bowr)); vec3 rb=clamp(abs(mod((.5-bowr*6.2)*4.7+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); c=mix(c,c*.55+rb*.6,bow*rainbow*.42);
  for(int i=0;i<3;i++){ float f=float(i),T=time*.085+f*.37,n=floor(T),q=fract(T)*1.9; float sd=h1(vec2(n,f+3.)),dir=sd>.5?1.:-1.; vec2 o=vec2((sd-.5)*.7+dir*.1,-.12+.3*h1(vec2(n,f+8.))+shift); vec2 v=(w-o)*vec2(dir,1.); float R=.36+.2*h1(vec2(n,f+5.)),an=1.-atan(v.y,v.x)/3.1416,z=q-an; float b=(length(v)-R)/.026,cap=clamp(z*3.1416*R/.026,0.,1.); b/=max(.02,sqrt(1.-(1.-cap)*(1.-cap))); vec3 rc=clamp(abs(mod((b*.32+.5)*4.6+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
    float A=smoothstep(1.05,.2,abs(b))*step(0.,z)*step(0.,v.y)*exp(-z*2.6)*smoothstep(1.9,1.2,q); rc=mix(rc*.5+.5,vec3(1.),exp(-z*16.)); c=mix(c,rc*1.04,A*.62*(.35+.65*sunny)); }
  c+=flash*vec3(.22,.2,.36)+blast*vec3(1.,.85,.6)*.2; gl_FragColor=vec4(c,1.); }` }));
sky.frustumCulled = false; sky.renderOrder = -999; back.add(sky);

// Far clouds: two towers, a few small ones, and a soft sea of cloud below. x and y are in screen heights.
const clouds = [], PUFF = [
  cluster([[0, 0.2, 0, 0.48], [-0.5, -0.06, 0.05, 0.34], [0.52, -0.02, 0.05, 0.38], [0.92, -0.16, 0, 0.22], [-0.86, -0.18, 0, 0.2], [0.06, -0.14, 0.2, 0.36]], { seed: 4, melt: 0.036 }),
  cluster([[-0.14, 0.12, 0, 0.42], [0.32, 0.04, 0.1, 0.34], [-0.54, -0.08, 0.05, 0.26], [0.66, -0.1, 0, 0.2]], { seed: 6, melt: 0.036 }),
  cluster([[0, 0.1, 0, 0.6], [0.62, -0.06, 0.1, 0.48], [-0.62, -0.08, 0, 0.44], [1.08, -0.24, 0, 0.3], [-1.04, -0.24, 0, 0.28], [0.16, -0.3, 0.3, 0.44], [-0.36, 0.44, -0.1, 0.28]], { seed: 9, melt: 0.036 }),
];
function far(scene, shape, x, y, size, speed, haze, order, flip = 1) { const m = makeCloud(PUFF[shape], { gloom: ["#d5dcff", "#a3b2f4", "#8795de"], haze, steps: 13, veil: y < 0.2 ? 0 : 0.7, depthTest: false, side: THREE.DoubleSide }); m.renderOrder = order; scene.add(m); clouds.push({ m, x, y, size, speed, flip, low: y < 0.2 }); }
far(back, 1, -0.32, 0.66, 0.07, 0.004, 0.45, 1); far(back, 0, 0.74, 0.76, 0.12, 0.005, 0.25, 2); far(back, 0, -0.72, 0.8, 0.13, 0.0045, 0.2, 2, -1); far(back, 1, 0.24, 0.47, 0.085, 0.003, 0.4, 1, -1); far(back, 1, -1.02, 0.45, 0.11, 0.0035, 0.3, 2); far(back, 0, 1.15, 0.42, 0.13, 0.0035, 0.25, 2, -1);
for (let i = 0; i < 7; i++) far(back, i % 2 ? 0 : 2, (i - 3) * 0.486, 0.13 + 0.03 * Math.sin(i * 2.4), 0.19 + 0.03 * Math.sin(i * 1.7), 0.0008, 0.36, 3, i % 3 ? 1 : -1);
for (let i = 0; i < 6; i++) far(back, i % 2 ? 2 : 0, (i - 2.6) * 0.567, 0.035 + 0.035 * Math.sin(i * 3.1), 0.25 + 0.035 * Math.sin(i * 2.3), 0.0012, 0.04, 4, i % 3 ? -1 : 1);

let flashIn = 4, scroll = 0;
export const strike = () => { mood.flash = 1; };
export function moveScenery(dt, aspect, covered, sway, round, target) {
  const k = Math.min(1, dt * 1.1); mood.time += dt; mood.sun += (target - mood.sun) * k; mood.flash = Math.max(0, mood.flash - dt * 2.6); mood.blast = Math.max(0, mood.blast - dt * 1.5);
  if (target < 0.4 && (flashIn -= dt) < 0) { flashIn = 5 + Math.random() * 7; mood.flash = 0.5; }
  const S = Math.min(1, mood.sun), look = SKIES[round % SKIES.length], e = S * S * (3 - 2 * S), tmp = moveScenery.c ??= new THREE.Color(), tmp2 = moveScenery.d ??= new THREE.Color();
  for (const n in C) { tmp.set(STORM[n]); tmp2.set(look[n]); C[n].value.lerp(tmp.lerp(tmp2, e), Math.min(1, dt * 4)); }
  U.sunny.value = S; U.time.value = mood.time; U.flash.value = mood.flash; U.blast.value = mood.blast; U.night.value += (look.night - U.night.value) * k; U.rainbow.value += (mood.rainbow - U.rainbow.value) * k;
  const lift = covered * 0.55; U.shift.value = lift; scroll += (sway - scroll) * Math.min(1, dt * 2.5); U.sunAt.value.set(-0.13 - scroll * 0.004, lift + 0.36 + mood.sun * 0.34);
  eye.left = -aspect / 2; eye.right = aspect / 2; eye.updateProjectionMatrix(); sky.scale.set(aspect, 1, 1); sky.position.set(0, 0.5, -5);
  for (const c of clouds) {
    const span = 3.4, x = ((((c.x + mood.time * c.speed + span / 2) % span) + span) % span) - span / 2, u = c.m.material.uniforms, t = mood.time + c.x * 30;
    c.m.scale.set(c.size * c.flip, c.size, 1); c.m.position.set(x - scroll * 0.06 * c.size, lift + c.y + Math.sin(t * 0.5) * 0.006, 0); c.m.visible = Math.abs(x) < aspect / 2 + c.size * 1.6;
    u.time.value = t * 0.7; u.joy.value = 0.25 + 0.75 * e; u.flash.value = mood.flash; u.fluff.value = 1.6; u.turn.value = Math.sin(t * 0.3) * 0.12; u.push.value.set(Math.sign(x || 1) * c.flip * mood.blast * 0.4, 0);
  }
  light.key.copy(C.key.value); light.amb.copy(C.amb.value); light.mist.copy(C.mid.value).lerp(C.low.value, 0.65); light.rim.copy(C.sun.value);
}

/** Draws everything, then lets the bright things glow. */
export function makeLens(renderer) {
  const T = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType, main = new THREE.WebGLRenderTarget(4, 4, { type: T, samples: 4, stencilBuffer: true }), small = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { type: T, depthBuffer: false }));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), full = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); full.frustumCulled = false; scene.add(full);
  const mat = (uniforms, frag) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `varying vec2 u;uniform sampler2D t,g1,g2;uniform vec2 d;uniform float dark;${NOISE}\n${frag}` });
  const pick = mat({ t: { value: null }, d: { value: new THREE.Vector2() } }, "void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 q=min(texture2D(t,u+d*vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.)).rgb,vec3(6.));c+=q*smoothstep(1.02,1.7,max(q.r,max(q.g,q.b)));}gl_FragColor=vec4(c*.25,1.);}");
  const blur = mat({ t: { value: null }, d: { value: new THREE.Vector2() } }, "void main(){vec3 c=texture2D(t,u).rgb*.2;for(int i=1;i<5;i++){float w=i==1?.17:i==2?.12:i==3?.075:.035;c+=(texture2D(t,u+d*float(i)*1.4).rgb+texture2D(t,u-d*float(i)*1.4).rgb)*w;}gl_FragColor=vec4(c,1.);}");
  const last = mat({ t: { value: null }, g1: { value: null }, g2: { value: null }, dark: { value: 0 } }, `void main(){vec3 c=texture2D(t,u).rgb+texture2D(g1,u).rgb*.4+texture2D(g2,u).rgb*.32;
    float v=length((u-.5)*vec2(.9,1.)); c*=1.-smoothstep(.42,.86,v)*mix(.16,.34,dark); c=mix(c,1.-exp(-c*1.25),smoothstep(.75,1.3,max(c.r,max(c.g,c.b)))*.65); c+=(h1(u*917.)-.5)*.012;
    gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`);
  const pass = (m, to) => { full.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  renderer.autoClear = false;
  return {
    glow: true,
    size(w, h) { main.setSize(w, h); small.forEach((s, i) => s.setSize(Math.max(2, w >> (i < 2 ? 2 : 4)), Math.max(2, h >> (i < 2 ? 2 : 4)))); },
    draw(world, camera) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(back, eye); renderer.clearDepth(); renderer.render(world, camera); renderer.clearDepth(); renderer.render(front, eye);
      const [a, b, c, d] = small;
      if (this.glow) { pick.uniforms.t.value = main.texture; pick.uniforms.d.value.set(1 / main.width, 1 / main.height); pass(pick, a);
      for (const [x, y, src] of [[a, b, a], [c, d, a]]) { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(1 / y.width, 0); pass(blur, y); blur.uniforms.t.value = y.texture; blur.uniforms.d.value.set(0, 1 / x.height); pass(blur, x); } } else for (const s of [a, c]) { renderer.setRenderTarget(s); renderer.clear(); }
      last.uniforms.t.value = main.texture; last.uniforms.g1.value = a.texture; last.uniforms.g2.value = c.texture; last.uniforms.dark.value = 1 - Math.min(1, mood.sun); pass(last, null);
    },
  };
}
