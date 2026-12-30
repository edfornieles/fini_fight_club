// The painted anime look of the dramas, drawn live: two flat tones and thin ink lines on the Finiboos, watercolour behind them. The games stay in plain 3D.
import * as T from "three";
export const painted = { value: 0 };
/** The extra light of the games: on is how much, love is the rosy moment when he looks at her, beam is where on the page the light comes from and how strong it is. */
export const lush = { on: { value: 0 }, love: { value: 0 }, beam: { value: new T.Vector3(.5, .8, 0) }, /** 1 on phones that can't keep up: fewer brush strokes, no rays. */ lite: { value: 0 } };
/** How much a phone can manage. 0 everything, 1 fewer pixels, 2 light (no brush strokes, glow or soft edges), 3 lightest (no ink either). */
export const level = { n: 0 };
const C = T.ShaderChunk;
T.Material.prototype.onBeforeCompile = function (s) { s.uniforms.painted = painted; s.uniforms.plainwash = lush.lite; };
C.common += `
uniform float painted, plainwash; varying vec4 vPaint;
float ph3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float pn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(ph3(i), ph3(i + vec3(1,0,0)), f.x), mix(ph3(i + vec3(0,1,0)), ph3(i + vec3(1,1,0)), f.x), f.y), mix(mix(ph3(i + vec3(0,0,1)), ph3(i + vec3(1,0,1)), f.x), mix(ph3(i + vec3(0,1,1)), ph3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
C.project_vertex += `
{ vec4 pw = vec4(transformed, 1.);
#ifdef USE_INSTANCING
pw = instanceMatrix * pw;
#endif
vPaint = vec4((modelMatrix * pw).xyz, 0.);
#if defined(USE_SKINNING) || defined(OWN)
vPaint.w = 1.;
#endif
}`;
C.lights_fragment_end += `
#if NUM_DIR_LIGHTS > 0
if (painted > .5) {
  vec3 skin = max(material.diffuseColor * RECIPROCAL_PI, vec3(1e-4)), lit = reflectedLight.directDiffuse / skin; float most = max(lit.r, max(lit.g, lit.b)), sun = max(directionalLights[0].color.r, max(directionalLights[0].color.g, directionalLights[0].color.b)), k = most / sun;
  bool own = vPaint.w > .5; float tone = own ? .30 + .62 * smoothstep(.30, .40, k) + .14 * smoothstep(1.15, 1.3, k) : .16 + .5 * smoothstep(.14, .30, k) + .34 * smoothstep(.52, .72, k) + .5 * smoothstep(1.2, 2.6, k);
  vec3 hue = mix(directionalLights[0].color / sun, lit / max(most, 1e-4), smoothstep(.02, .2, k)); reflectedLight.directDiffuse = skin * hue * sun * tone; reflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .3;
  if (!own && plainwash < .5) { float wash = pn3(vPaint.xyz * 2.1) * .5 + pn3(vPaint.xyz * 6.3) * .3 + pn3(vPaint.xyz * 19.) * .2; vec3 w = mix(vec3(.72, .66, .86), vec3(1.22, 1.14, 1.02), smoothstep(.28, .72, wash)); reflectedLight.directDiffuse *= w; reflectedLight.indirectDiffuse *= w; }
}
#endif
`;
// Characters are marked in the picture's alpha, so the brush leaves them clean.
C.dithering_fragment += `
#ifdef OPAQUE
if (painted > .5) gl_FragColor.a = vPaint.w > .5 ? 1. : .4;
#endif
`;
let rt = null, quad, view, cam, made = -1;
const noise = (() => { const n = 128, d = new Uint8Array(n * n * 4), at = (g, x, y, k) => { const s = k / n, X = x * s, Y = y * s, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), q = (a, b) => g[((b % k) * k + (a % k))]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; const G = [4, 8, 16, 32].map((k) => Array.from({ length: k * k }, R)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = at(G[0], x, y, 4) * .45 + at(G[1], x, y, 8) * .28 + at(G[2], x, y, 16) * .17 + at(G[3], x, y, 32) * .1, i = (y * n + x) * 4; d[i] = v * 255; d[i + 1] = R() * 255; d[i + 2] = at(G[2], x, y, 16) * 255; d[i + 3] = 255; } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
function make(w, h) {
  if (rt) { rt.depthTexture.dispose(); rt.dispose(); quad.material.dispose(); quad.geometry.dispose(); } made = level.n; const light = made > 1;
  rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: light ? 0 : made ? 2 : 4, depthTexture: new T.DepthTexture(w, h), generateMipmaps: !light, minFilter: light ? T.LinearFilter : T.LinearMipmapLinearFilter });
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, defines: light ? { LIGHT: 1 } : {}, uniforms: { pic: { value: rt.texture }, deep: { value: rt.depthTexture }, grain: { value: noise }, dot1: { value: new T.Vector2() }, thick: { value: 1 }, near: { value: .05 }, far: { value: 60 }, wide: { value: 1 }, seed: { value: 0 }, lush: lush.on, love: lush.love, beam: lush.beam, lite: lush.lite },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `varying vec2 vUv; uniform sampler2D pic, deep, grain; uniform vec2 dot1; uniform float thick, near, far, wide, seed, lush, love, lite; uniform vec3 beam;
float dist(vec2 p) { float z = texture2D(deep, p).r; return near * far / (far - z * (far - near)); }
vec3 dab(vec2 p, float w) { vec3 best = vec3(0.); float low = 1e9; for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 0 || q == 3 ? 1. : -1., q < 2 ? 1. : -1.); vec3 a = vec3(0.), b = vec3(0.); for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec3 c = texture2D(pic, p + s * (vec2(float(i), float(j)) + .3) * dot1 * w).rgb; a += c; b += c * c; } a *= .25; vec3 v = abs(b * .25 - a * a); float e = v.r + v.g + v.b; if (e < low) { low = e; best = a; } } return best; }
void main() {
  vec4 id = texture2D(pic, vUv); float d = dist(vUv); bool own = id.a > .72; vec2 page = vec2(vUv.x * wide, vUv.y); vec3 c = id.rgb;
  vec4 n1 = texture2D(grain, page * 1.3), n2 = texture2D(grain, page * 5. + seed);
#ifndef LIGHT
  if (!own) { if (lite < .5) c = dab(vUv + (n1.xz - .5) * dot1 * thick * 3., thick * 1.5 * clamp(5. / d, .5, 1.3)); float edge = smoothstep(0., .035, abs(n1.r - .5)); c *= mix(vec3(.86, .82, .97), vec3(1.13, 1.08, 1.02), smoothstep(.3, .7, n1.r)) * (.9 + .1 * edge); }
#else
  if (!own) c *= mix(vec3(.86, .82, .97), vec3(1.13, 1.08, 1.02), smoothstep(.3, .7, n1.r));
#endif
  c *= .965 + .07 * n2.g * (own ? .4 : 1.);
  // Ink: wherever something stands in front of something else.
  vec2 at = vUv + (n2.xz - .5) * dot1 * thick * 1.1, o = dot1 * thick * (own ? 1.05 : .75) * clamp(5. / d, .45, 1.2); float m = dist(at), l = dist(at - vec2(o.x, 0.)), r = dist(at + vec2(o.x, 0.)), u = dist(at + vec2(0., o.y)), v = dist(at - vec2(0., o.y));
  float bend = max(max(l, r) + min(l, r) - 2. * m, u + v - 2. * m) / m, near1 = min(m, min(min(l, r), min(u, v))); float line = smoothstep(.035, .10, bend) * exp(-max(0., near1 - 5.) * .09);
  c = mix(c, c * c * vec3(.32, .2, .3) + vec3(.022, .008, .03), line * (own ? .95 : .7));
#ifndef LIGHT
  vec3 g = textureLod(pic, vUv, 4.).rgb * .5 + textureLod(pic, vUv + dot1 * 24., 5.).rgb * .25 + textureLod(pic, vUv - dot1 * 24., 5.).rgb * .25; c += max(min(g, vec3(3.)) - .42, 0.) * vec3(.5, .4, .34);
  if (lush > 0.) {
    // The far side of the room melts a little, like wet paper.
    if (!own) { float off = smoothstep(6.5, 12., d); c = mix(c, textureLod(pic, vUv + (n1.xz - .5) * dot1 * 9., 2.2).rgb * mix(vec3(.94, .92, 1.03), vec3(1.05), n1.r), off * .5 * lush); }
    vec3 b = vec3(0.); for (int i = 0; i < 4; i++) { float a = float(i) * 1.571 + .6; vec2 o1 = vec2(cos(a), sin(a)); b += max(min(textureLod(pic, vUv + o1 * dot1 * 9., 3.).rgb, vec3(4.)) - .72, 0.) * .11 + max(min(textureLod(pic, vUv + o1 * dot1 * 44., 5.).rgb, vec3(4.)) - .55, 0.) * .14; }
    c += b * lush * (1. + love * .7);
    // Light coming through the air.
    if (beam.z > 0. && lite < .5) { vec2 st = (beam.xy - vUv) / 11., p = vUv + st * n2.g * .8; vec3 ray = vec3(0.); float w = 1.; for (int i = 0; i < 10; i++) { ray += max(min(textureLod(pic, p, 3.5).rgb, vec3(2.5)) - .7, 0.) * w; p += st; w *= .9; } c += ray * .055 * beam.z * lush * vec3(1.05, 1., .92); }
#else
  c += max(c - .72, 0.) * .3;
  if (lush > 0.) {
#endif
    float l1 = dot(c, vec3(.3, .59, .11)); c *= mix(vec3(1.), mix(vec3(.9, .95, 1.2), vec3(1.09, 1.02, .93), smoothstep(.04, .55, l1)), lush);
    float rim1 = pow(length((vUv - .5) * vec2(1., .9)) * 1.32, 3.); c = mix(c, c * vec3(1.05, .97, 1.01) + vec3(.10, .016, .05) * (.12 + rim1), love);
  }
  c *= 1. - .30 * pow(length(vUv - .5) * 1.3, 3.);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  float grey = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); gl_FragColor.rgb = max(mix(vec3(grey), gl_FragColor.rgb, 1.08), 0.) * .97 + vec3(.022, .014, .032);
  #include <colorspace_fragment>
}` }));
  view = new T.Scene(); quad.frustumCulled = false; view.add(quad); cam = new T.Camera();
}
let clock = 0, sure = false;
/** If the graphics chip won't have the painting, the scene is drawn plainly instead. */
export const broke = (what) => { console.warn("plain picture:", what); level.n = level.must = 3; lush.lite.value = 1; };
/** Draws the scene as a painting. */
export function paint(gl, scene, camera, dt) {
  // The lightest: straight to the page, keeping the flat tones. No ink, so nothing is drawn twice.
  if (level.n > 2) { if (rt) { rt.depthTexture.dispose(); rt.dispose(); rt = null; } painted.value = 1; gl.setRenderTarget(null); gl.render(scene, camera); painted.value = 0; return; }
  const s = gl.getDrawingBufferSize(new T.Vector2()); if (!rt || made !== level.n) make(s.x, s.y); else if (rt.width !== s.x || rt.height !== s.y) rt.setSize(s.x, s.y);
  const u = quad.material.uniforms; clock += dt; u.dot1.value.set(1 / s.x, 1 / s.y); u.thick.value = Math.max(1, Math.min(s.x, s.y) / 560); u.wide.value = s.x / s.y; u.near.value = camera.near; u.far.value = camera.far; u.seed.value = Math.floor(clock * 5) * .37 % 1;
  painted.value = 1; gl.setRenderTarget(rt); gl.render(scene, camera); if (!sure) { sure = true; const c = gl.getContext(); if (c.checkFramebufferStatus(c.FRAMEBUFFER) !== c.FRAMEBUFFER_COMPLETE) broke("canvas"); } gl.setRenderTarget(null); painted.value = 0; gl.render(view, cam);
}
