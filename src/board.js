// 盤面: ねこのしっぽを長くのばした一本道
import * as THREE from 'three';
import { C, INK, EDGE, T, pattern, cv, FONT, tex, flatMat, wcMesh, prim } from './paint.js';
import { GOAL, kindOf, EFFECT } from './rules.js';
export const HW = .82, TOP = .3, X = 9, ROW = [9.2, 5.3, 1.4, -2.5];
const U = 26, PX = 3072 / U, OX = 13, OZ = 13 - 1.2; // 盤面1辺と、紙の上での原点
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 道の中心線
const raw = []; { const r = (ROW[0] - ROW[1]) / 2, w = 7.2, wob = (x, k) => .22 * Math.sin(x * .8 + k * 2) * Math.max(0, 1 - Math.pow(Math.abs(x) / w, 4));
  for (let x = -w - .6; x <= w; x += .1) raw.push([x, ROW[0] + wob(x, 0)]);
  const turn = (s, z) => { for (let a = 0; a <= Math.PI; a += .05) raw.push([s * (w + r * .93 * Math.sin(a)), z - r + r * Math.cos(a)]); };
  turn(1, ROW[0]); for (let x = w; x >= -w; x -= .1) raw.push([x, ROW[1] + wob(x, 1)]);
  turn(-1, ROW[1]); for (let x = -w; x <= w; x += .1) raw.push([x, ROW[2] + wob(x, 2)]);
  turn(1, ROW[2]); for (let x = w; x >= -.2; x -= .1) raw.push([x, ROW[3] + wob(x, 3) * .5]); }
for (let k = 0; k < 40; k++) for (let i = 1; i < raw.length - 1; i++) for (const c of [0, 1]) raw[i][c] = raw[i][c] * .5 + (raw[i - 1][c] + raw[i + 1][c]) * .25; // つなぎ目をなめらかに
const acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
export const LEN = acc.at(-1), PITCH = LEN / GOAL;
export function at(s) { // 弧長→[x,z,向きx,向きz]
  let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
  const a = raw[i - 1], b = raw[i], k = (s - acc[i - 1]) / (acc[i] - acc[i - 1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
export const tile = n => { const [x, z] = at(n * PITCH); return new THREE.Vector3(x, TOP, z); };
const halfW = s => s < 0 ? HW * Math.sqrt(Math.max(0, 1 - (s / .95) ** 2)) : HW;

export const ICON = {
  go(x, s) { x.lineWidth = s * .17; for (const k of [-.3, .12]) { x.beginPath(); x.moveTo(s * (k - .12), -s * .32); x.lineTo(s * (k + .2), 0); x.lineTo(s * (k - .12), s * .32); x.stroke(); } },
  back(x, s) { x.lineWidth = s * .15; x.beginPath(); x.arc(s * .05, s * .02, s * .3, Math.PI * .75, -Math.PI * .85, true); x.stroke(); x.beginPath(); x.moveTo(-s * .52, -s * .02); x.lineTo(-s * .08, -s * .1); x.lineTo(-s * .36, -s * .42); x.closePath(); x.fill(); },
  rest(x, s) { x.lineWidth = s * .1; for (const k of [-.3, .22]) { x.beginPath(); x.arc(s * k, 0, s * .17, .15, Math.PI - .15); x.stroke(); } x.font = `700 ${s * .34}px ${FONT}`; x.fillText('z', s * .42, -s * .24); x.font = `700 ${s * .24}px ${FONT}`; x.fillText('z', s * .6, -s * .42); },
};
export const KCOL = { go: 'green', back: 'pink', rest: 'gold' };

function drawPath() {
  const c = cv(3072, 3072), x = c.x; x.scale(PX, PX); x.translate(OX, OZ); x.lineJoin = x.lineCap = 'round';
  const fill = {}; for (const n of ['cream', 'orange', 'green', 'pink', 'gold', 'white']) { fill[n] = x.createPattern(pattern(n), 'repeat'); fill[n].setTransform(new DOMMatrix().scale(1 / 150)); }
  // 1マスぶんの帯。境目は原画の縞と同じギザギザ
  const jag = {}; for (let i = -1; i <= GOAL; i++) jag[i] = Array.from({ length: 15 }, (_, k) => (k % 2 ? .055 : -.045) + (rnd() - .5) * .07);
  const edge = (i, rev) => { const pts = jag[i].map((d, k) => { const [px, pz, tx, tz] = at((i + .5) * PITCH + d), l = (k / 14 * 2 - 1) * (HW + .06); return [px - tz * l, pz + tx * l]; }); return rev ? pts.reverse() : pts; };
  const band = (i, f) => { x.beginPath(); const s0 = i === 0 ? -1.1 : (i - .5) * PITCH, s1 = (i + .5) * PITCH, side = (d, a, b) => { const r = []; for (let k = 1; k < 8; k++) { const [px, pz, tx, tz] = at(a + (b - a) * k / 8), l = d * (HW + .06); r.push([px - tz * l, pz + tx * l]); } return r; };
    const first = i === 0 ? side(-1, s0, s0 + .01).concat(side(1, s0, s0 + .01)) : edge(i - 1);
    [...first, ...side(1, s0, s1), ...edge(i, true), ...side(-1, s1, s0)].forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fillStyle = f; x.fill(); };
  for (let i = 0; i <= GOAL; i++) { const k = kindOf(i); band(i, i === 0 ? fill.gold : k ? fill[KCOL[k]] : i % 2 ? fill.cream : fill.orange); }
  // 絵具のたまり(ふち)
  for (const d of [-1, 1]) for (let s = -.9; s < LEN; s += .06) { const [px, pz, tx, tz] = at(s), l = d * (halfW(s) - .02); x.fillStyle = EDGE; x.globalAlpha = .12 + rnd() * .3; x.beginPath(); x.arc(px - tz * l, pz + tx * l, .03 + rnd() * .035, 0, 7); x.fill(); } x.globalAlpha = 1;
  // 数字・アイコン・ことば
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 1; i < GOAL; i++) { const [px, pz] = at(i * PITCH), k = kindOf(i); x.save(); x.translate(px, pz);
    const wash = (rx, ry, a) => { const g = x.createRadialGradient(0, 0, .1, 0, 0, 1); g.addColorStop(0, `rgba(255,250,238,${a})`); g.addColorStop(.7, `rgba(255,250,238,${a * .8})`); g.addColorStop(1, 'rgba(255,250,238,0)'); x.save(); x.scale(rx, ry); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); };
    if (k) { wash(.8, .78, .95); x.fillStyle = x.strokeStyle = { go: '#3f6a26', back: '#b2512f', rest: '#8a5a06' }[k]; x.save(); x.translate(.04, k === 'rest' ? .02 : -.08); ICON[k](x, .72); x.restore();
      x.font = `700 .215px ${FONT}`; x.fillStyle = INK; x.fillText(EFFECT[k].text, 0, .46, 1.36); x.font = `700 .27px ${FONT}`; x.fillText(i, -.42, -.5); }
    else { wash(.5, .46, i % 2 ? .55 : .8); x.fillStyle = INK; x.font = `700 .56px ${FONT}`; x.fillText(i, 0, .02); } x.restore(); }
  { const [px, pz] = at(0); x.fillStyle = INK; x.font = `700 .3px ${FONT}`; x.fillText('しゅっぱつ', px - .1, pz, 1.4); }
  return c;
}
function drawGround() {
  const c = cv(2048, 2048), x = c.x, k = 2048 / U; x.scale(k, k); x.translate(OX, OZ); x.lineCap = x.lineJoin = 'round';
  // 白い紙ににじむ、ごく淡い色。原画の余白を残す
  const blot = (px, pz, r, col, a, n = 14) => { for (let i = 0; i < n; i++) { const q = rnd() * 6.28, d = rnd() * r * .55, rr = r * (.35 + rnd() * .5), g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col + '00'); g.addColorStop(.75, col); g.addColorStop(.9, col); g.addColorStop(1, col + '00'); x.save(); x.globalAlpha = a; x.translate(px + Math.cos(q) * d, pz + Math.sin(q) * d * .6); x.scale(rr, rr * .6); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); } };
  for (let i = 0; i < 9; i++) blot(-7.5 + i * 1.9, 3 + 5 * Math.sin(i * 2.1), 3.2, '#fbdc9e', .05);
  blot(0, -5.5, 5, '#f9c877', .09); blot(-7.3, -5.2, 2.6, '#f0b79c', .10); blot(-3.6, 7.25, 1.6, '#a9c06a', .13); blot(4.4, 3.35, 1.6, '#a9c06a', .13); blot(7.4, -5.6, 2.4, '#f9c877', .12); blot(-3.2, -.6, 1.8, '#f9bd58', .10);
  // 道の影(暖色・淡い)
  x.save(); x.filter = 'blur(9px)'; x.strokeStyle = 'rgba(186,128,58,.42)'; x.lineWidth = HW * 2 + .1; x.beginPath(); for (let s = -.2; s < LEN; s += .15) { const [a, b] = at(s); x.lineTo(a + .14, b + .2); } x.stroke(); x.restore();
  // 進む向きの筆あと
  x.fillStyle = '#e2952b'; const arrow = (px, pz, a, s) => { x.save(); x.translate(px, pz); x.rotate(a); x.scale(s, s); x.globalAlpha = .8; x.beginPath(); [[-.7, -.13], [.1, -.17], [.05, -.42], [.75, 0], [.05, .42], [.1, .17], [-.7, .12], [-.6, 0]].forEach(p => x.lineTo(...p)); x.fill(); x.restore(); };
  arrow(-5, 10.55, 0, 1); arrow(1, 10.55, 0, 1); arrow(4.2, 6.65, Math.PI, .8); arrow(-1.4, 6.65, Math.PI, .8); arrow(-4.8, 2.85, 0, .8); arrow(1.6, 2.85, 0, .8); arrow(4.6, -1.05, Math.PI, .8);
  x.fillStyle = '#9a6218'; x.textAlign = 'center'; x.font = `700 .42px ${FONT}`;
  for (const [t, a, b] of [['ひとみの いけ', -5.7, 7.5], ['ひとみの いけ', 6.6, 3.55], ['しましまの おか', -6.75, -.5], ['みみの やま', -6.6, -2.55], ['おひげの くさはら', 7.6, -3.75]]) x.fillText(t, a, b);
  return c;
}
const plane = (w, h) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); return g; };
export let shadowTex;
export function blob(rx, rz, a = .5) { shadowTex ||= (() => { const c = cv(128, 128), g = c.x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(170,112,44,.75)'); g.addColorStop(.55, 'rgba(190,132,62,.42)'); g.addColorStop(1, 'rgba(210,160,90,0)'); c.x.fillStyle = g; c.x.fillRect(0, 0, 128, 128); return tex(c); })(); const m = new THREE.Mesh(plane(rx * 2, rz * 2), flatMat(shadowTex, { a })); m.renderOrder = 2; return m; }
export function sign(text, bg, w = 2.1) { const c = cv(420, 200), x = c.x; x.translate(210, 80); x.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, k = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -.2), j = 1 + (rnd() - .5) * .025; x.lineTo(Math.cos(a) * k * 192 * j, Math.sin(a) * k * 66 * j); } x.closePath(); const p = x.createPattern(pattern(bg), 'repeat'); x.fillStyle = p; x.fill(); x.strokeStyle = EDGE; x.lineWidth = 5; x.globalAlpha = .75; x.stroke(); x.globalAlpha = 1; x.beginPath(); x.moveTo(-16, 68); x.lineTo(0, 108); x.lineTo(16, 68); x.fillStyle = C[bg][1]; x.fill(); x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 78px ${FONT}`; x.fillText(text, 0, 4, 350); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 200 / 420), flatMat(tex(c), { depth: true })); m.renderOrder = 6; return m; }

export function makeBoard(geo) {
  const g = new THREE.Group(), faces = [], sway = [];
  const ground = new THREE.Mesh(plane(U, U), flatMat(tex(drawGround()))); ground.position.set(0, 0, 13 - OZ); ground.renderOrder = 1; g.add(ground);
  // しっぽの道: 断面のかどが丸い帯
  const prof = [[-1, 0], [-1, .13], [-.95, .22], [-.86, .28], [-.72, TOP], [0, TOP], [.72, TOP], [.86, .28], [.95, .22], [1, .13], [1, 0]], P = [], UV = [], S = [], I = [], n = 620, L0 = -.94;
  for (let i = 0; i <= n; i++) { const s = L0 + (LEN - L0) * i / n, [x, z, tx, tz] = at(s), w = halfW(s), cap = s < 0 ? Math.sqrt(Math.max(.02, 1 - (s / .95) ** 2)) : 1; for (const [a, h] of prof) { const X = x - tz * a * w, Z = z + tx * a * w; P.push(X, h * (h > .1 ? .4 + .6 * cap : 1), Z); UV.push((X + OX) / U, 1 - (Z + OZ) / U); S.push(s); } }
  const m = prof.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); pg.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); pg.setIndex(I);
  const path = new THREE.Mesh(pg, flatMat(tex(drawPath()), { depth: true, reveal: true })); path.renderOrder = 3; g.add(path);
  const add = (o, x, z, s, ry = 0, sh = 1) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = ry; g.add(o); if (sh) { const b = blob(s * 1.35 * sh, s * .8 * sh, .6); b.position.set(x + .12 * s, .012, z + .1 * s); g.add(b); } return o; };
  // ゴール: 足もとの丸い敷物
  const gp = tile(GOAL), mat = add(wcMesh(prim(new THREE.CylinderGeometry(1.5, 1.6, .34, 48, 1), (x, y, z) => [0, 0, 0, 0]), { base: 'gold', freq: .35 }), gp.x - .5, gp.z, 1, 0, 1); mat.position.y = .16;
  { const c = cv(512, 512), x = c.x; x.translate(256, 256); x.fillStyle = x.createPattern(pattern('white'), 'repeat'); x.beginPath(); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, r = 205 + (i % 2 ? 7 : -7) + rnd() * 6; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 112px ${FONT}`; x.fillText('ゴール', 0, 12, 330); x.font = `700 58px ${FONT}`; x.fillText('50', 0, -86); const t = new THREE.Mesh(plane(3, 3), flatMat(tex(c))); t.position.set(gp.x - .5, .345, gp.z); t.renderOrder = 4; g.add(t); }
  // 絵の見どころ
  add(wcMesh(geo.ear, { base: 'mid', sub: 'orange', pale: 'pink', freq: .5 }), -8, -4.9, 1.7, .22); add(wcMesh(geo.ear, { base: 'mid', sub: 'orange', pale: 'pink', freq: .5 }), -5.3, -5.7, 1.35, -.12);
  for (const [x, z, s] of [[-3.2, -.6, .62], [-1.75, -.75, .75]]) add(wcMesh(geo.hill, { base: 'cream', freq: .5 }), x - 1.2, z - .05, s);
  for (const [x, z] of [[-3.4, 7.2], [4.2, 3.3]]) { const e = new THREE.Mesh(plane(1.75, 1.75), eyeMat()); e.rotation.y = -.2; e.position.set(x, .03, z); e.renderOrder = 2; g.add(e); const r = wcMesh(prim(new THREE.TorusGeometry(.86, .13, 10, 48).rotateX(Math.PI / 2)), { base: 'white', freq: .5 }); r.position.set(x, .04, z); r.scale.y = .8; g.add(r); }
  { const pts = [], ix = []; let v = 0; for (let i = 0; i < 46; i++) { const cx = 5.6 + rnd() * 4.2, cz = -7 + rnd() * 2.7, h = .8 + rnd() * 1.1, b = (rnd() - .5) * 1.1; for (let k = 0; k <= 8; k++) { const t = k / 8, w = .055 * (1 - t) + .008; pts.push(cx + b * t * t - w, h * t, cz, cx + b * t * t + w, h * t, cz + .02); if (k < 8) ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 2; } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); q.setIndex(ix); q.computeVertexNormals(); const w = wcMesh(prim(q, (x, y) => [0, y > .9 ? .2 : .0, 0, 0]), { base: 'orange', freq: .6, line: 0 }); w.children[0].material.side = THREE.DoubleSide; w.remove(w.children[1]); g.add(w); }
  const st = sign('スタート', 'gold'), [sx, sz] = at(0); st.position.set(sx - 1.25, 1.35, sz - .55); const go = sign('ゴール', 'gold', 1.9); go.position.set(gp.x - 2.5, 1.5, gp.z + .1); g.add(st, go); faces.push(st, go);
  return { g, path, faces, signs: [st, go] };
}
export function eyeMat() { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: T.eye } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D m; varying vec2 v; void main(){ vec2 q=v-.5; if(length(q)>.5) discard; gl_FragColor=vec4(texture2D(m,vec2(.5+q.x*.86,.5-q.y*.86)).rgb,1.); }' }); }
