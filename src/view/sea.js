// Draws the swell. Each step up in blue is a step up in height.
import * as THREE from 'three';

const vert = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
uniform vec4 uComp[4]; uniform float uCalm; varying vec3 vW;
float hAt(vec2 p){ float h=0.; for(int i=0;i<4;i++) h+=uComp[i].z*sin(uComp[i].x*p.x+uComp[i].y*p.y+uComp[i].w); return h; }
void main(){
  vec4 worldPosition = modelMatrix*vec4(position,1.); float r=length(position.xz);
  worldPosition.y = hAt(worldPosition.xz)*uCalm*(1.-smoothstep(500.,900.,r)); vW=worldPosition.xyz;
  vec3 transformedNormal = vec3(0.,1.,0.);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix*viewMatrix*worldPosition;
}`;
const frag = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec4 uComp[4]; uniform float uMax,uT,uFlat; uniform vec3 uBand[4]; uniform vec3 uFoam,uShade,uFogC; uniform vec2 uFog; uniform vec4 uShip[6]; uniform vec4 uShip2[6]; uniform float uDir; uniform vec3 uBell;
varying vec3 vW;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7+p.y*13.1); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float hAt(vec2 p){ float h=0.; for(int i=0;i<4;i++) h+=uComp[i].z*sin(uComp[i].x*p.x+uComp[i].y*p.y+uComp[i].w); return h; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float crescent(vec2 p,float S,float len,float thin,float seed,float px){
  vec2 id=floor(p/S); vec2 q=(fract(p/S)-.5)*S; float r=h1(id+seed),r2=h1(id*1.7+seed+5.); if(r>.62) return 0.;
  float life=fract(uT*(.1+.07*r2)+r*7.); float g=sin(3.14159*life); g*=g; q-=(vec2(r2,h1(id+seed+9.))-.5)*S*.42;
  q=rot(uDir+(r2-.5)*1.1)*q; float L=len*(.6+.7*r2)*g; if(L<.05) return 0.;
  float x=q.x/L; if(abs(x)>1.) return 0.; float bow=(1.-x*x); float c=q.y-bow*L*.34; float w=thin*L*bow*(.6+.4*x)+px*.35*bow;
  return step(abs(c),w);
}
void main(){
  vec2 p=vW.xz; float d=distance(cameraPosition,vW); float px=fwidth(p.x)+fwidth(p.y);
  float hn=hAt(p)/uMax*uFlat; float far=smoothstep(120.,520.,d);
  float n=vn(p*.045+vec2(uT*.05,0.))*.62+vn(p*.13-vec2(0.,uT*.07))*.27+vn(p*.4)*.11*(1.-far);
  float t=hn*.52+.5+(n-.5)*.42;
  vec3 col=uBand[0]; col=mix(col,uBand[1],step(.29,t)); col=mix(col,uBand[2],step(.5,t)); col=mix(col,uBand[3],step(.755,t));
  float foam=0.;
  if(d<190.) foam=max(foam,crescent(p,17.,2.7,.14,1.,px)); if(d<110.) foam=max(foam,crescent(p+7.,11.,1.2,.11,21.,px));
  if(d<620.) foam=max(foam,crescent(p*vec2(1.,1.)+31.,38.,5.5,.018,41.,px)*step(.38,t));
  // broken water round each hull
  for(int i=0;i<6;i++){ float L=uShip[i].w; if(L<1.) continue; vec2 q=p-uShip[i].xy; if(dot(q,q)>L*L*1.4) continue; float c=cos(uShip[i].z),s=sin(uShip[i].z);
    float a=q.x*s+q.y*c, b=q.x*c-q.y*s; float u=clamp(a/L+.5,0.,1.); float bow=u<.42?.8+.2*u/.42:pow(max(0.,1.-pow((u-.42)/.58,2.2)),.8);
    float ex=max(0.,abs(a+.02*L)-L*.47); float side=abs(b)-uShip2[i].x*.5*bow; float e=length(vec2(max(side,0.),ex*1.0)); if(side<0.&&ex<=0.) e=0.;
    float nn=vn(vec2(a*.85+uT*(1.+uShip2[i].z*.3),b*.6+float(i)*9.))*.75+vn(vec2(a*2.3+uT*3.,b*2.))*.35; float wdt=uShip2[i].y*(.55+.9*(1.-u)); if(e<wdt*(.42+.75*nn)) foam=max(foam,1.); }
  // the fog bell's ring
  if(uBell.z>0.){ float r=distance(p,uBell.xy); if(abs(r-uBell.z)<1.1+vn(p*.3)*1.4) foam=1.; }
  col=mix(col,uFoam,foam);
  float sh=getShadowMask(); col=mix(col*uShade,col,sh);
  col=mix(col,uFogC,smoothstep(uFog.x,uFog.y,d));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

function polarGrid(rings, segs, rMax) {
  const pos = [], idx = []; pos.push(0, 0, 0);
  for (let r = 1; r <= rings; r++) { const u = r / rings, R = rMax * (0.075 * u + 0.925 * Math.pow(u, 4.2)); for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2; pos.push(Math.sin(a) * R, 0, Math.cos(a) * R); } }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) { const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs), c = a + segs, d = b + segs; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

export class SeaView {
  constructor() {
    this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
      uComp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uCalm: { value: 1 }, uMax: { value: 1 }, uT: { value: 0 }, uFlat: { value: 1 }, uDir: { value: 0 }, uBell: { value: new THREE.Vector3() },
      uBand: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, uFoam: { value: new THREE.Color('#f4f6ff') }, uShade: { value: new THREE.Color('#8f9be0') }, uFogC: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(2000, 4000) },
      uShip: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uShip2: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    }]);
    this.mesh = new THREE.Mesh(polarGrid(150, 168, 2600), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, lights: true })); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  update(sea, center, ships, calm, dt) {
    const u = this.u; this.mesh.position.set(center.x, 0, center.z); u.uT.value += dt; u.uCalm.value = calm; u.uMax.value = sea.maxAmp; u.uFlat.value = sea.water === 'pan' ? 0.45 : 1; u.uDir.value = sea.comps[0].dir;
    for (let i = 0; i < 4; i++) { const c = sea.comps[i]; if (!c) { u.uComp.value[i].set(0, 0, 0, 0); continue; } let ph = (-c.kx * sea.ax - c.kz * sea.az - c.om * sea.t + c.ph) % (Math.PI * 2); u.uComp.value[i].set(c.kx, c.kz, c.amp, ph); }
    let n = 0; for (const s of ships) { if (n >= 6) break; const f = (s.foam ?? 1); if (f < 0.05) continue; u.uShip.value[n].set(s.x, s.z, s.heading, s.def.len); u.uShip2.value[n].set(s.def.beam * 0.94, (0.75 + s.speed * 0.13) * f * (s.def.boss ? 1.9 : 1), s.speed, 0); n++; }
    for (; n < 6; n++) u.uShip.value[n].w = 0;
  }
}
