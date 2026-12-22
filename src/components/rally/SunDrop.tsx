import * as T from "three";

// Loft a soft five-lobed outline through an elliptical cross section.
// The centre stays round so the expression reads even on a bend.
function puff() {
  const points: number[] = [],
    indices: number[] = [];
  const count = 80;
  for (let j = 0; j <= 20; j++) {
    const a = (Math.PI * j) / 20,
      r = Math.sin(a);
    for (let i = 0; i < count; i++) {
      const b = (i * 2 * Math.PI) / count,
        wave = (1 + Math.cos(5 * b)) / 2;
      const radius = r * (0.37 + r * r * (0.32 * (1 - Math.sqrt(1 - 0.99 * wave))));
      points.push(Math.sin(b) * radius, Math.cos(b) * radius, 0.25 * Math.cos(a));
      if (j) {
        const m = j * count + i,
          n = j * count + ((i + 1) % count);
        indices.push(m - count, n, m, n - count, n, m - count);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const body = puff();
const candy = {
  vertexShader: `
 varying vec3 p,N;
 void main(){
 p=position;
 N=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
  fragmentShader: `
 uniform float panic;
 varying vec3 p,N;
 float ink(float d,float radius){
 float aa=max(.004,fwidth(d)*.55);
 return 1.-smoothstep(radius-aa,radius+aa,d);
 }
 void main(){
 vec3 n=normalize(N);
 float light=dot(n,normalize(vec3(-.38,.62,.82)));
 vec3 c=mix(vec3(1.,.19,.012),vec3(1.,.88,.045),smoothstep(-.45,.85,light));
 c+=vec3(.1,.18,.08)*smoothstep(.1,.62,p.y);
 c+=vec3(1.,.96,.75)*pow(max(0.,dot(n,normalize(vec3(-.32,.48,.82)))),25.);
 c=mix(c,vec3(1.,.95,.51),.8*pow(1.-clamp(n.z,0.,1.),3.));
 vec2 q=vec2(abs(p.x),p.y);
 vec3 berry=vec3(.085,.017,.052);
 if(p.z>0.){
 c=mix(c,vec3(1.,.19,.13),ink(length((q-vec2(.219,-.055))*vec2(.66,1.)),.037));
 if(panic>.5){
 float shriek=step(1.5,panic);
 vec2 eye=(q-vec2(.144,.055))*vec2(1.,.84);
 c=mix(c,berry,ink(length(eye),.077));
 c=mix(c,vec3(1.),ink(length(eye),.064));
 c=mix(c,berry,ink(length(eye+vec2(.009,.012)),.029));
 vec2 mouth=(q-vec2(0.,-.087))*vec2(1.,.81);
 float size=.044+.053*shriek;
 c=mix(c,berry,ink(length(mouth),size));
 c=mix(c,vec3(1.,.18,.24),ink(length(mouth+vec2(0.,.071)),.036)*shriek);
 } else {
 c=mix(c,berry,ink(length((q-vec2(.135,.023))*vec2(1.,.78)),.046));
 c=mix(c,vec3(1.),ink(length(q-vec2(.122,.047)),.014));
 c=mix(c,berry,ink(length(vec2(max(q.x-.059,0.),q.y+.059-5.*pow(min(q.x,.059),2.))),.017));
 }
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
};
export const expressions = [0, 1, 2].map(
  (panic) => new T.ShaderMaterial({ ...candy, uniforms: { panic: { value: panic } } }),
);
const shimmer = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: `varying vec2 v;
 void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 v;
 float gleam(vec2 pos){
 vec2 d=abs(pos);
 return 1.-smoothstep(.052,.085,d.x+d.y+105.*d.x*d.y);
 }
 void main(){
 float a=.42*pow(max(0.,1.-2.*length(v)),2.)+gleam(v-vec2(-.252,.186))+gleam((v-vec2(.267,-.12))*1.55);
 gl_FragColor=vec4(1.,.85,.46,a);
 #include <colorspace_fragment>
 }`,
});
const veil = new T.PlaneGeometry(2.4, 2.4);
export function SunDrop() {
  return (
    <group>
      <mesh geometry={body} material={expressions[0]} />
      <mesh geometry={veil} material={shimmer} position-z={-0.06} />
    </group>
  );
}
