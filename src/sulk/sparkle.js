// Stars, trails, rain, petals and hearts. All drawn in a handful of calls.
import * as THREE from "three";
const canvasMap = (size, draw) => { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Lots of small flat things, reused. `long` stretches one along its turn; `glow` makes it bright enough to bloom. */
export class Flock {
  constructor(scene, map, most, { add = false, order = 5 } = {}) {
    this.most = most; this.items = [];
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), four = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    g.index = quad.index; g.setAttribute("position", quad.attributes.position); g.setAttribute("uv", quad.attributes.uv);
    g.setAttribute("at", this.at = four()); g.setAttribute("tint", this.tint = four()); g.setAttribute("more", this.more = four());
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: map } },
      vertexShader: "attribute vec4 at,tint,more;varying vec2 u;varying vec4 t;void main(){u=uv;t=tint;t.rgb*=more.y;float c=cos(at.w),s=sin(at.w);vec2 q=mat2(c,s,-s,c)*(position.xy*vec2(1.,more.x))*at.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(at.xy+q,1.2,1.);}",
      fragmentShader: "uniform sampler2D map;varying vec2 u;varying vec4 t;void main(){gl_FragColor=texture2D(map,u)*t;if(gl_FragColor.a<.004)discard;}" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  put(o) { if (this.items.length < this.most) this.items.push({ vx: 0, vy: 0, turn: 0, spin: 0, size: 0.4, life: 9, age: 0, r: 1, g: 1, b: 1, fall: 0, long: 1, glow: 1, a: 1, ...o }); }
  update(dt, hit) {
    this.items = this.items.filter((o) => { o.age += dt; o.vy -= o.fall * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.turn += o.spin * dt; if (o.grow) o.size += o.grow * dt; return o.age < o.life && !(hit && hit(o)); });
    this.items.forEach((o, i) => { const f = o.fade ? 1 - o.age / o.life : 1, tw = o.twinkle ? 0.65 + 0.35 * Math.sin(o.age * 18 + i) : 1; this.at.setXYZW(i, o.x, o.y, o.size * (o.fade ? 0.35 + f * 0.65 : 1) * tw, o.turn); this.tint.setXYZW(i, o.r, o.g, o.b, Math.min(1, f * 1.6) * o.a); this.more.setXYZW(i, o.long, o.glow, 0, 0); });
    this.at.needsUpdate = this.tint.needsUpdate = this.more.needsUpdate = true; this.mesh.geometry.instanceCount = this.items.length;
  }
}

/** The stars the Finiboos throw: solid, rounded and glowing, each with a tail of light. */
export class Stars {
  constructor(scene, most = 90) {
    const s = new THREE.Shape(), P = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.27 : 0.5, a = (i * Math.PI) / 5; P.push([Math.sin(a) * r, Math.cos(a) * r]); }
    const mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    P.forEach((p, i) => { const a = mid(p, P[(i + 9) % 10], 0.3), b = mid(p, P[(i + 1) % 10], 0.3); i ? s.lineTo(...a) : s.moveTo(...a); s.quadraticCurveTo(...p, ...b); });
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.07, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -0.03);
    this.most = most; this.items = []; this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: "varying vec3 n,c;void main(){n=normalize(normalMatrix*mat3(instanceMatrix)*normal);c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec3 n,c;void main(){vec3 N=normalize(n);float l=dot(N,normalize(vec3(-.5,.7,.55)));vec3 k=c*(1.05+.55*smoothstep(-.1,.7,l));k+=vec3(1.,.95,.85)*(pow(max(l,0.),14.)*1.6+pow(1.-abs(N.z),2.)*.35);gl_FragColor=vec4(k,1.);}" }), most);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; scene.add(this.mesh); this.tails = new Flock(scene, tailMap(), most, { add: true, order: 1 });
  }
  put(o) { if (this.items.length < this.most) this.items.push({ vx: 0, vy: 0, turn: Math.random() * 6, size: 0.5, life: 3, age: 0, ...o }); }
  update(dt, hit) {
    const m = Stars.m ??= new THREE.Matrix4(), q = Stars.q ??= new THREE.Quaternion(), e = Stars.e ??= new THREE.Euler(), p = Stars.p ??= new THREE.Vector3(), z = Stars.z ??= new THREE.Vector3(), c = Stars.c ??= new THREE.Color();
    this.items = this.items.filter((o) => { o.age += dt; if (o.steer) o.steer(o, dt); o.x += o.vx * dt; o.y += o.vy * dt; return o.age < o.life && !hit(o); });
    this.tails.items.length = 0;
    this.items.forEach((o, i) => { const s = o.size * Math.min(1, 0.4 + o.age * 7), [r, g, b] = o.rainbow ? hue(o.age * 1.6 + o.x) : o.tint; m.compose(p.set(o.x, o.y, 0.6), q.setFromEuler(e.set(Math.sin(o.age * 6 + o.turn) * 0.4, o.age * 7 + o.turn, o.age * 3 + o.turn)), z.setScalar(s)); this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, c.setRGB(r, g, b));
      const v = Math.hypot(o.vx, o.vy) || 1, L = Math.min(o.age * v, s * 3.4 + v * 0.03); this.tails.put({ x: o.x - (o.vx / v) * L * 0.5, y: o.y - (o.vy / v) * L * 0.5, size: s * 0.95, long: L / (s * 0.95), turn: Math.atan2(-o.vx, o.vy), r, g, b, glow: 0.75 }); });
    this.mesh.count = this.items.length; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; this.tails.update(0);
  }
}
export const RAINBOW = [[1, 0.3, 0.45], [1, 0.62, 0.2], [1, 0.88, 0.3], [0.35, 0.9, 0.5], [0.3, 0.7, 1], [0.72, 0.48, 1]];
export const hue = (t) => { const k = ((t % 1) + 1) % 1 * 6, a = RAINBOW[Math.floor(k) % 6], b = RAINBOW[(Math.floor(k) + 1) % 6], f = k % 1; return a.map((v, i) => v + (b[i] - v) * f); };
const tailMap = () => canvasMap(128, (g) => { const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, "#fff"); v.addColorStop(0.25, "#ffffff90"); v.addColorStop(1, "#fff0"); g.fillStyle = v; g.beginPath(); g.moveTo(24, 10); g.quadraticCurveTo(64, -8, 104, 10); g.quadraticCurveTo(84, 90, 64, 128); g.quadraticCurveTo(44, 90, 24, 10); g.filter = "blur(4px)"; g.fill(); });
/** A four-pointed glint. */
export const glintMap = () => canvasMap(128, (g) => { g.translate(64, 64); const c = g.createRadialGradient(0, 0, 0, 0, 0, 40); c.addColorStop(0, "#fff"); c.addColorStop(0.2, "#ffffffa0"); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(-64, -64, 128, 128); g.fillStyle = "#fff"; g.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; g.lineTo(Math.cos(a) * 62, Math.sin(a) * 62); g.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * 62, Math.sin(a + Math.PI / 2) * 62); } g.fill(); });
export const heartMap = () => canvasMap(64, (g) => { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(-8, 30, 8, 4, 32, 20); g.bezierCurveTo(56, 4, 72, 30, 32, 56); g.fill(); });
/** A drop of glass: clear in the middle, bright round the edge, with the sky upside down in it. */
export const dropMap = () => canvasMap(128, (g) => { const shape = () => { g.beginPath(); g.moveTo(64, 4); g.bezierCurveTo(68, 44, 96, 62, 96, 90); g.arc(64, 90, 32, 0, Math.PI); g.bezierCurveTo(32, 62, 60, 44, 64, 4); }; let c = g.createLinearGradient(0, 10, 0, 122); c.addColorStop(0, "#ffffff40"); c.addColorStop(0.5, "#a8dcff90"); c.addColorStop(0.8, "#5aa8ffd0"); c.addColorStop(1, "#d8f4ff"); g.fillStyle = c; shape(); g.fill(); g.save(); shape(); g.clip(); g.lineWidth = 9; g.strokeStyle = "#ffffff70"; g.filter = "blur(3px)"; shape(); g.stroke(); c = g.createRadialGradient(64, 112, 2, 64, 108, 26); c.addColorStop(0, "#fff"); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(0, 60, 128, 68); g.restore(); g.lineWidth = 2.5; g.strokeStyle = "#ffffffd8"; shape(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(51, 84, 6, 12, 0.35, 0, 7); g.fill(); g.beginPath(); g.arc(56, 104, 3, 0, 7); g.fill(); });
/** A shred of cloud. */
export const wispMap = () => canvasMap(128, (g) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i) * 7.5, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r * 0.7, s = 24 - i * 0.55, c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, "#ffffff30"); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); } });
export const softMap = () => canvasMap(128, (g) => { const c = g.createRadialGradient(64, 64, 2, 64, 64, 64); c.addColorStop(0, "#fff"); c.addColorStop(0.4, "#ffffff66"); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); });
export const ringMap = () => canvasMap(256, (g) => { const c = g.createRadialGradient(128, 128, 84, 128, 128, 126); c.addColorStop(0, "#fff0"); c.addColorStop(0.7, "#ffffffd0"); c.addColorStop(0.85, "#fff"); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(0, 0, 256, 256); });
export const petalMap = () => canvasMap(64, (g) => { const c = g.createLinearGradient(0, 0, 64, 64); c.addColorStop(0, "#fff"); c.addColorStop(1, "#ffb3d0"); g.fillStyle = c; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(62, 26, 32, 60); g.quadraticCurveTo(2, 26, 32, 4); g.fill(); });
export const streakMap = () => canvasMap(128, (g) => { for (let x = 0; x < 128; x++) { const k = Math.exp(-(((x - 64) / 7) ** 2)); if (k < 0.01) continue; const c = g.createLinearGradient(0, 0, 0, 128); c.addColorStop(0, "#fff0"); c.addColorStop(0.75, `rgba(255,255,255,${k * 0.8})`); c.addColorStop(0.95, `rgba(255,255,255,${k})`); c.addColorStop(1, "#fff0"); g.fillStyle = c; g.fillRect(x, 0, 1, 128); } });
export function tag(text, color) {
  const map = canvasMap(256, (g) => { g.font = "700 58px Familjen, sans-serif"; const w = g.measureText(text).width + 56; g.shadowColor = "#1b163c66"; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = color; g.beginPath(); g.roundRect(128 - w / 2, 80, w, 82, 41); g.moveTo(110, 158); g.lineTo(146, 158); g.lineTo(128, 182); g.fill(); g.shadowColor = "#0000"; g.fillStyle = "#241a3a"; g.textAlign = "center"; g.fillText(text, 128, 141); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false })); s.scale.setScalar(1.3); s.renderOrder = 6; return s;
}
