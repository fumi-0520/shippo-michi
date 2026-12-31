// 水彩の質感。色はすべて原画から拾い、照明による光沢は使わない。
import * as THREE from 'three';
export const C = {
  cream: ['#f3cf8a', '#fbdc9e', '#fdebc6'], orange: ['#d9820f', '#ee9a22', '#f8b548'], mid: ['#f0a83a', '#f9bd58', '#fcd68e'],
  white: ['#f3e2c2', '#fbf1de', '#fffaf0'], pink: ['#e39a7c', '#f0b79c', '#fae0cd'], green: ['#4f7a35', '#86a84a', '#bccb74'],
  fur: ['#efab44', '#fbcd7a', '#fde2ab'], gold: ['#eda41c', '#fbc236', '#fdd96f'], brown: ['#a9803f', '#c39b58', '#dcbd84'],
};
export const INK = '#6b3d0c', EDGE = '#cf8418';
const v3 = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const ramp = n => C[n].map(v3);
export const T = {}; // テクスチャ置き場
export const loadImg = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });
export function tex(img, wrap) {
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true; return t;
}
const VERT = `
attribute vec2 aUv; attribute vec4 aA; attribute vec2 aB;
uniform vec3 uHead; uniform float uTail,uBreath,uLine; uniform vec2 uRes;
varying vec2 vUv; varying vec4 vA; varying vec3 vP,vN,vW;
const vec3 PIV=vec3(-.65,7.15,-.2);
void main(){
  vec3 p=position,n=normal; vUv=aUv; vA=aA; vP=p; vN=n;
  float h=aB.x;
  if(h>0.){
    float c=cos(uHead.x*h),s=sin(uHead.x*h),c2=cos(uHead.y*h),s2=sin(uHead.y*h);
    vec3 q=p-PIV; q.xy=mat2(c,s,-s,c)*q.xy; q.xz=mat2(c2,-s2,s2,c2)*q.xz; q.y+=uHead.z*h; p=PIV+q;
  }
  float t=smoothstep(.55,1.,aB.y); p.y+=t*t*uTail; p.z+=t*t*uTail*.35;
  p+=n*uBreath*(1.-h)*(1.-step(.001,aB.y))*smoothstep(2.,5.,p.y);
  vW=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  if(uLine>0.){ vec2 d=(projectionMatrix*modelViewMatrix*vec4(n,0.)).xy; d.x*=uRes.x/uRes.y; gl_Position.xy+=normalize(d+1e-6)*vec2(uRes.y/uRes.x,1.)*uLine*2./uRes.y*gl_Position.w; }
}`;
const FRAG = `
precision highp float;
uniform sampler2D uGenga,uTone; uniform vec3 uBase[3],uSub[3],uPale[3]; uniform float uProj,uFreq,uLine,uBlink,uFade;
varying vec2 vUv; varying vec4 vA; varying vec3 vP,vN,vW;
vec3 rmp(vec3 a,vec3 b,vec3 c,float t){ return t<.5?mix(a,b,smoothstep(.1,.5,t)):mix(b,c,smoothstep(.5,.9,t)); }
float tri(float f){ vec3 w=pow(abs(vN),vec3(3.)); w/=w.x+w.y+w.z; vec3 p=vP*f;
  return texture2D(uTone,p.zy).r*w.x+texture2D(uTone,p.xz).r*w.y+texture2D(uTone,p.xy).r*w.z; }
void main(){
  float t=tri(uFreq), t2=tri(uFreq*.37+.01);
  if(uLine>0.){ if(t2+t*.5<.58) discard; gl_FragColor=vec4(mix(vec3(.80,.50,.10),vec3(.90,.66,.28),t),1.); return; }
  float t3=tri(uFreq*1.9+.03); float tt=clamp(.5+(t-.5)*1.15+(t3-.5)*.55+(t2-.5)*.9+.03,0.,1.);
  vec3 col=rmp(uBase[0],uBase[1],uBase[2],tt);
  float pale=smoothstep(.35,.65,vA.z+(t-.5)*.5); col=mix(col,rmp(uPale[0],uPale[1],uPale[2],tt),pale);
  float m=smoothstep(.55,.72,vA.y+(t-.5)*.75+(t3-.5)*.45); col=mix(col,rmp(uSub[0],uSub[1],uSub[2],tt),m*.92);
  float l=dot(normalize(vW),normalize(vec3(-.35,.75,.55)));
  float sh=smoothstep(.15,-.45,l+(t2-.5)*.7); col=mix(col,col*vec3(.97,.82,.56),sh*.7);
  col=mix(col,col*vec3(.80,.62,.40),vA.w*(.6+.5*t));
  if(uProj>0.){
    vec3 g=texture2D(uGenga,vUv).rgb; vec2 px=vUv*vec2(1233.,1275.);
    for(int i=0;i<2;i++){
      vec2 e=i==0?vec2(506.,291.):vec2(648.5,329.); vec2 q=(px-e)/37.; q=mat2(.966,-.259,.259,.966)*q;
      float r=length(q); if(uBlink>.01&&r<1.16){
        float edge=mix(-1.15,.42-.30*q.x*q.x,uBlink)+(t-.5)*.08;
        vec3 lid=texture2D(uGenga,(e+(vec2(q.x*.8,-1.85+.2*q.y)*mat2(.966,-.259,.259,.966))*37.)/vec2(1233.,1275.)).rgb; lid=mix(lid,vec3(.99,.84,.55),.35); // まぶたは、すぐ上の毛の絵具
        if(uBlink>.9) g=mix(g,lid,smoothstep(1.16,1.04,r)); else g=mix(g,lid,smoothstep(edge+.05,edge-.05,q.y)*smoothstep(1.12,1.04,r));
        g=mix(g,vec3(.40,.25,.10),smoothstep(.13,.05,abs(q.y-edge))*smoothstep(1.05,.92,abs(q.x))*smoothstep(.0,.2,uBlink));
      }
    }
    col=mix(col,g,smoothstep(.08,.80,vA.x+(t-.5)*.6*step(.02,vA.x)*step(vA.x,.98)));
  }
  gl_FragColor=vec4(mix(vec3(1.),col,uFade),1.);
}`;
export const RES = { value: new THREE.Vector2(1, 1) };
export function wcMat(o = {}) {
  const u = { uGenga: { value: T.genga }, uTone: { value: T.tone }, uBase: { value: ramp(o.base || 'cream') }, uSub: { value: ramp(o.sub || 'orange') }, uPale: { value: ramp(o.pale || 'white') },
    uProj: { value: o.proj ? 1 : 0 }, uFreq: { value: o.freq || .3 }, uLine: { value: 0 }, uBlink: { value: 0 }, uFade: { value: 1 }, uHead: { value: new THREE.Vector3() }, uTail: { value: 0 }, uBreath: { value: 0 }, uRes: RES };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG });
}
export function wcMesh(geo, o = {}) {
  const mat = wcMat(o), g = new THREE.Group(), m = new THREE.Mesh(geo, mat);
  const lm = new THREE.ShaderMaterial({ uniforms: { ...mat.uniforms, uLine: { value: o.line ?? 1.3 } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide });
  g.add(m, new THREE.Mesh(geo, lm)); g.u = mat.uniforms; g.traverse(x => x.frustumCulled = false); return g;
}
const dec = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
export function decode(d) {
  const g = new THREE.BufferGeometry(), q = dec(d.p, Uint16Array), p = new Float32Array(q.length), a = dec(d.a, Uint8Array), A = new Uint8Array(d.n * 4), B = new Uint8Array(d.n * 2);
  for (let i = 0; i < q.length; i++) p[i] = d.lo[i % 3] + q[i] / 65535 * (d.hi[i % 3] - d.lo[i % 3]);
  for (let i = 0; i < d.n; i++) { for (let k = 0; k < 4; k++) A[i * 4 + k] = a[i * 6 + k]; B[i * 2] = a[i * 6 + 4]; B[i * 2 + 1] = a[i * 6 + 5]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(d.nr, Int8Array), 3, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(dec(d.uv, Uint16Array), 2, true)); g.setAttribute('aA', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(B, 2, true));
  g.setIndex(new THREE.BufferAttribute(dec(d.i, d.big ? Uint32Array : Uint16Array), 1)); return g;
}
// 標準形状に水彩用の属性を足す
export function prim(geo, f = () => [0, 0, 0, 0]) {
  const n = geo.attributes.position.count, P = geo.attributes.position, A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) A.set(f(P.getX(i), P.getY(i), P.getZ(i)), i * 4);
  geo.setAttribute('aA', new THREE.BufferAttribute(A, 4)); geo.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); geo.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return geo;
}
// 絵をそのまま貼る面(紙・影・札)
export function flatMat(map, o = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: !!o.depth, side: THREE.DoubleSide, uniforms: { m: { value: map }, a: { value: o.a ?? 1 }, r: { value: 1e3 } },
    vertexShader: `attribute float aS; varying vec2 v; varying float s; void main(){ v=uv; s=${o.reveal ? 'aS' : '0.'}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D m; uniform float a,r; varying vec2 v; varying float s; void main(){ if(s>r) discard; vec4 c=texture2D(m,vec2(v.x,1.-v.y)); c.a*=a; if(c.a<.01) discard; gl_FragColor=c; }` });
}
// ---- 2Dの水彩パターン(盤面・札・ボタン用) ----
let tonePx;
export function pattern(name, size = 512) {
  if (!tonePx) { const c = cv(512, 512); c.x.drawImage(T.tone.image, 0, 0, 512, 512); tonePx = c.x.getImageData(0, 0, 512, 512).data; }
  const c = cv(512, 512), d = c.x.createImageData(512, 512), R = ramp(name);
  for (let i = 0; i < 512 * 512; i++) {
    const X = i % 512, Y = i >> 9, big = tonePx[(((Y * 3 >> 3) * 512) + (X * 3 >> 3)) * 4] / 255; let t = tonePx[i * 4] / 255 * .75 + big * .3 - .02; t = Math.min(1, Math.max(0, t));
    const [a, b, k] = t < .5 ? [R[0], R[1], t * 2] : [R[1], R[2], t * 2 - 1];
    d.data[i * 4] = 255 * (a.x + (b.x - a.x) * k); d.data[i * 4 + 1] = 255 * (a.y + (b.y - a.y) * k); d.data[i * 4 + 2] = 255 * (a.z + (b.z - a.z) * k); d.data[i * 4 + 3] = 255;
  }
  c.x.putImageData(d, 0, 0); return c;
}
export function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.x = c.getContext('2d'); return c; }
export const FONT = '"UD Digi Kyokasho N-B","UD Digi Kyokasho NP-B","UD デジタル 教科書体 NP-B","Hiragino Maru Gothic ProN","BIZ UDPGothic","Noto Sans JP",sans-serif';
