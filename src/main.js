import * as THREE from 'three';
import { C, INK, T, loadImg, tex, wcMesh, decode, prim, pattern, cv, FONT, RES, flatMat } from './paint.js';
import { makeBoard, tile, at, PITCH, LEN, blob, ICON, KCOL } from './board.js';
import { GOAL, EFFECT, newGame, play, next } from './rules.js';
const $ = s => document.querySelector(s), A = window.__ASSETS;
const NAMES = ['ねこ', 'しっぽ', 'おてて', 'ひとみ'], COLS = ['orange', 'gold', 'pink', 'green'];
let R, scene, cam, hud, hudCam, cat, board, pieces = [], dice, ring, arrow, conf, G, humans = 1, phase = 'title', token = 0, speed = 1, wide = false, forced = [];
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, lerp = (a, b, t) => a + (b - a) * t;
// ---- 時間 ----
let now = 0; const jobs = new Set();
function tween(ms, f = () => {}) { const my = token; return new Promise(ok => { const j = { t: 0, ms, f, ok, my }; jobs.add(j); }); }
const wait = ms => tween(ms);
function tick(dt) { now += dt; for (const j of [...jobs]) { if (j.my !== token) { jobs.delete(j); continue; } j.t += dt * speed; const k = Math.min(1, j.t / j.ms); j.f(k); if (k >= 1) { jobs.delete(j); j.ok(); } } } // 古い回の処理は捨てる

// ---- カメラ(自動+指で回す) ----
const view = { x: 0, y: 4, z: -5, yaw: 0, pitch: .21, w: 9, h: 13, fov: 8, ox: 0, oy: 0 }, goalV = { ...view }, user = { yaw: 0, pitch: 0, zoom: 1 };
let snap = 0;
function applyCam(v = view) {
  const W = innerWidth, H = innerHeight, asp = W / H, h = Math.max(v.h, v.w / asp) * user.zoom, d = h / 2 / Math.tan(v.fov * Math.PI / 360);
  const yaw = v.yaw + user.yaw, p = Math.min(1.5, Math.max(.05, v.pitch + user.pitch));
  cam.fov = v.fov; cam.aspect = asp; cam.near = Math.max(.5, d - 40); cam.far = d + 60;
  cam.position.set(v.x + d * Math.sin(yaw) * Math.cos(p), v.y + d * Math.sin(p), v.z + d * Math.cos(yaw) * Math.cos(p)); cam.lookAt(v.x, v.y, v.z);
  cam.setViewOffset(W, H, v.ox * W, v.oy * H, W, H); cam.updateProjectionMatrix();
}
const port = () => innerWidth < innerHeight;
const V = {
  title: () => port() ? { x: .15, y: 4.2, z: CZ, yaw: 0, pitch: .21, w: 6.6, h: 19.5, fov: 8, ox: 0, oy: .215 } : { x: .1, y: 4.1, z: CZ, yaw: 0, pitch: .21, w: 16, h: 9.6, fov: 8, ox: .24, oy: 0 },
  all: () => ({ x: port() ? 0 : -1.2, y: port() ? .6 : 1.5, z: port() ? 1.5 : 1.2, yaw: 0, pitch: port() ? 1.05 : .84, w: 20.8, h: port() ? 20 : 23.6, fov: 28, ox: 0, oy: port() ? 0 : .015 }),
  follow: p => ({ x: lerp(p.x, 0, .12), y: .5, z: p.z - .5, yaw: 0, pitch: .80, w: port() ? 8.6 : 15, h: port() ? 10 : 10.5, fov: 28, ox: 0, oy: port() ? .02 : .05 }),
  goal: () => ({ x: -.2, y: 3.3, z: -3.6, yaw: 0, pitch: .40, w: port() ? 9.6 : 8.6, h: port() ? 12 : 12.4, fov: 28, ox: port() ? 0 : .2, oy: port() ? .06 : 0 }),
};
const CZ = -5.5, CS = .7;

// ---- 組み立て ----
async function init() {
  R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, preserveDrawingBuffer: location.hash.includes('test') }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0xffffff); R.autoClear = false;
  const [genga, tone, eye] = await Promise.all([A.genga, A.tone, A.eye].map(loadImg)); T.genga = tex(genga); T.tone = tex(tone, true); T.eye = tex(eye);
  const geo = {}; for (const k in A.models) geo[k] = decode(A.models[k]); A.models = null;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(); board = makeBoard(geo); scene.add(board.g);
  cat = wcMesh(geo.cat, { proj: true, base: 'fur', freq: .3, line: 1.2 }); cat.scale.setScalar(CS); cat.position.set(-.1, 0, CZ); scene.add(cat);
  const cs = blob(3.0, 2.5, .8); cs.position.set(.35, .015, CZ - 1.05); scene.add(cs);
  // コマ
  const mk = [() => { const m = wcMesh(geo.mini, { proj: true, base: 'fur', freq: .3 }); m.scale.setScalar(.135); m.position.x = -.06; return m; },
    () => { const m = wcMesh(geo.tail, { freq: .5 }); m.position.x = .18; return m; }, () => { const m = wcMesh(geo.paw, { freq: .5 }); m.scale.setScalar(.95); return m; },
    () => { const g = new THREE.Group(), s = wcMesh(prim(new THREE.SphereGeometry(.5, 40, 28), (x, y, z) => [0, Math.abs(z) < .16 ? .3 : 0, 0, 0]), { base: 'green', freq: .6 }); s.position.y = .56; g.add(s); s.children[0].material = eyeBall(); const f = wcMesh(prim(new THREE.TorusGeometry(.47, .075, 10, 40)), { base: 'white', freq: .6 }); f.position.y = .56; g.add(f); return g; }];
  mk.forEach((f, i) => { const g = new THREE.Group(), body = new THREE.Group(), b = wcMesh(prim(new THREE.CylinderGeometry(.5, .54, .16, 36)), { base: COLS[i], freq: .5 }); b.position.y = .08; const m = f(); m.position.y += .16; body.add(b, m); const sh = blob(.66, .52, .85); sh.position.y = .012; g.add(sh, body); g.body = body; g.sh = sh; g.cat = i === 0 ? m : null; scene.add(g); pieces.push(g); });
  // 今の番の目じるし
  ring = wcMesh(prim(new THREE.TorusGeometry(.72, .06, 8, 48).rotateX(Math.PI / 2)), { base: 'orange', freq: .6 }); arrow = wcMesh(prim(new THREE.ConeGeometry(.26, .5, 4).rotateX(Math.PI)), { base: 'orange', freq: .6 }); scene.add(ring, arrow);
  // サイコロ
  hud = new THREE.Scene(); hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10); dice = makeDice(); hud.add(dice); dice.visible = false;
  // お祝いの紙ふぶき(縞・ひとみ・はなの色)
  conf = Array.from({ length: 70 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.26, .16 + .1 * (i % 3)), flatMat(confTex(['orange', 'gold', 'pink', 'green'][i % 4]), { depth: true })); m.renderOrder = 7; m.visible = false; scene.add(m); return m; });
  // 紙と絵具のUI
  const url = n => `url(${pattern(n).toDataURL('image/jpeg', .85)})`; for (const n of ['orange', 'gold', 'white', 'cream']) document.documentElement.style.setProperty('--' + n, url(n));
  ui(); addEventListener('resize', size); size(); toTitle(); let last = performance.now();
  requestAnimationFrame(function loop(t) { const dt = Math.min(60, Math.max(0, t - last)); last = t; frame(dt); requestAnimationFrame(loop); }); document.body.classList.add('ready');
}
const confTex = n => { const c = cv(64, 64), x = c.x; x.fillStyle = x.createPattern(pattern(n), 'repeat'); x.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = 27 + (i % 2) * 4; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); return tex(c); };
function eyeBall() { return new THREE.ShaderMaterial({ uniforms: { m: { value: T.eye }, uLine: { value: 0 } }, vertexShader: 'varying vec3 n; void main(){ n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D m; varying vec3 n; void main(){ vec3 q=normalize(n); float a=acos(min(.999,abs(q.z)))/1.571; vec2 d=normalize(q.xy+1e-5)*a; gl_FragColor=vec4(texture2D(m,vec2(.5+d.x*.44,.5-d.y*.44)).rgb,1.); }' }); }
const FACE = { 1: [0, 0, 0], 6: [0, Math.PI, 0], 2: [Math.PI / 2, 0, 0], 5: [-Math.PI / 2, 0, 0], 3: [0, -Math.PI / 2, 0], 4: [0, Math.PI / 2, 0] };
function makeDice() {
  const g = new THREE.BoxGeometry(1, 1, 1, 10, 10, 10), p = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.copy(v).clampScalar(-.36, .36); v.sub(q).normalize().multiplyScalar(.14).add(q); p.setXYZ(i, v.x, v.y, v.z); }
  const spot = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }, pw = pattern('white'), po = pattern('orange'), pk = pattern('pink');
  const mats = [3, 4, 2, 5, 1, 6].map(n => { const c = cv(256, 256), x = c.x; x.fillStyle = x.createPattern(pw, 'repeat'); x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(207,132,24,.55)'; x.lineWidth = 7; x.strokeRect(4, 4, 248, 248);
    for (const [a, b] of spot[n]) { const r = n === 1 ? 50 : 27; x.beginPath(); for (let i = 0; i < 36; i++) { const t = i / 36 * 6.283, k = r * (1 + .05 * Math.sin(i * 2.4)); x.lineTo(128 + a * 58 + Math.cos(t) * k, 128 + b * 58 + Math.sin(t) * k); } x.closePath(); x.fillStyle = x.createPattern(n === 1 ? pk : po, 'repeat'); x.fill(); x.strokeStyle = n === 1 ? '#b8623f' : '#b8690a'; x.lineWidth = 3; x.stroke(); }
    return new THREE.ShaderMaterial({ uniforms: { m: { value: tex(c) } }, vertexShader: 'varying vec2 v; varying vec3 n; void main(){ v=uv; n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D m; varying vec2 v; varying vec3 n; void main(){ vec3 c=texture2D(m,vec2(v.x,1.-v.y)).rgb; float l=dot(normalize(n),normalize(vec3(-.3,.6,.8))); gl_FragColor=vec4(mix(c*vec3(.90,.76,.58),c,smoothstep(.1,.65,l)),1.); }' }); });
  return new THREE.Mesh(g, mats);
}
function size() { const pr = Math.min(devicePixelRatio, 2); R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); RES.value.set(innerWidth, innerHeight); const a = innerWidth / innerHeight; hudCam.left = -a; hudCam.right = a; hudCam.updateProjectionMatrix(); aim(true); }

// ---- 毎コマ ----
const mood = { happy: 0, hop: 0, tail: .25 }; let blinkAt = 1800, moodHappy = 0;
function frame(dt) {
  tick(dt); const s = now / 1000;
  if (snap) { const k = 1 - Math.exp(-dt * speed / snap); for (const q in goalV) view[q] = lerp(view[q], goalV[q], k); }
  applyCam();
  mood.happy = lerp(mood.happy, moodHappy, 1 - Math.exp(-dt / 160));
  let b = 0; if (now > blinkAt) { b = Math.sin(Math.min(1, (now - blinkAt) / 260) * Math.PI); if (now > blinkAt + 260) blinkAt = now + 2200 + Math.random() * 2600; }
  const still = phase === 'still' ? 0 : 1;
  for (const c of [cat, pieces[0].cat]) { const u = c.u; u.uBlink.value = still * Math.max(b, mood.happy); u.uHead.value.set(still * (.05 * Math.sin(s * .9) + mood.happy * .07 * Math.sin(s * 5)), still * .06 * Math.sin(s * .6 + 1), still * .03 * Math.sin(s * 1.7)); u.uTail.value = still * (mood.tail + mood.happy * .7) * (1 + Math.sin(s * (1.8 + mood.happy * 5))); u.uBreath.value = still * .03 * Math.sin(s * 1.7); }
  cat.position.y = mood.happy * .5 * Math.abs(Math.sin(s * 5));
  for (const f of board.faces) f.quaternion.copy(cam.quaternion);
  const on = G && phase === 'play'; ring.visible = arrow.visible = on;
  if (on) { const p = pieces[G.turn]; ring.position.copy(p.position); ring.position.y += .05; ring.scale.setScalar(1 + .07 * Math.sin(s * 5)); arrow.position.set(p.position.x, p.position.y + p.body.position.y + 2.25 + .13 * Math.sin(s * 5), p.position.z); arrow.rotation.y = s * 1.5; }
  R.clear(); R.render(scene, cam); if (dice.visible) { R.clearDepth(); R.render(hud, hudCam); }
}
function aim(hard) { const v = phase === 'title' || phase === 'still' ? V.title() : phase === 'win' ? V.goal() : wide || phase === 'intro' ? V.all() : V.follow(pieces[G.turn].position); Object.assign(goalV, v); if (hard) Object.assign(view, v); snap = phase === 'intro' ? 0 : 260; }

// ---- コマの置き場所(重なったら少しずらす) ----
function slot(i) { const n = G.p[i].pos, same = [0, 1, 2, 3].filter(k => G.p[k].pos === n), t = n === 0 ? new THREE.Vector3(...(([x, z]) => [x, .3, z])(at(0))) : tile(n); if (n === GOAL) { t.x -= .5; t.y = .345; } const k = same.indexOf(i), r = n === GOAL ? .75 : 1; if (n === 0) { t.x += [-1.02, -.44, .14, .72][i] - .05; t.z += [.12, -.2, .2, -.12][i]; return t; } if (same.length === 1) return t;
  const o = same.length === 2 ? [[-.4, .06], [.4, -.06]] : [[-.42, -.36], [.42, -.36], [-.42, .4], [.42, .4]]; t.x += o[k][0] * (n === GOAL ? 1.6 : 1); t.z += o[k][1] * (n === GOAL ? 1.6 : 1); return t; }
function settle(ms = 260) { const from = pieces.map(p => p.position.clone()), sc = pieces.map(p => p.body.scale.x), to = pieces.map((_, i) => slot(i)), many = i => G.p.filter(q => q.pos === G.p[i].pos).length > 1 ? .74 : 1; const set = k => pieces.forEach((p, i) => { p.position.lerpVectors(from[i], to[i], ease(k)); const q = lerp(sc[i], many(i), k); p.body.scale.setScalar(q); p.sh.scale.setScalar(q); }); return ms ? tween(ms, set) : set(1); }
async function hop(i, to, back) { const p = pieces[i], a = p.position.clone(), b = to === GOAL ? tile(to).add(new THREE.Vector3(-.5, .045, 0)) : tile(to); await tween(back ? 420 : 300, k => { p.position.lerpVectors(a, b, k); p.body.position.y = Math.sin(k * Math.PI) * .75; const q = Math.sin(k * Math.PI); p.body.scale.set(1 - .08 * q, 1 + .13 * q, 1 - .08 * q); aim(); }); p.body.position.y = 0; p.body.scale.setScalar(1); p.sh.scale.setScalar(1); await tween(70, k => p.body.scale.y = 1 - .1 * Math.sin(k * Math.PI)); }

// ---- 画面の流れ ----
const say = (t, cls = '') => { const e = $('#say'); e.className = cls; e.innerHTML = t; e.classList.toggle('on', !!t); };
function show(p) { phase = p; document.body.dataset.phase = p; }
function chips() { $('#chips').innerHTML = G.p.map((p, i) => `<div class="chip ${i === G.turn ? 'now' : ''}" data-i="${i}"><canvas width="72" height="72"></canvas><span><b>${NAMES[i]}</b><small>${p.human ? 'ひと' : 'じどう'}${p.rest ? '・やすみ' : ''}</small><em>${p.pos >= GOAL ? 'ゴール！' : `あと${GOAL - p.pos}`}</em></span></div>`).join(''); document.querySelectorAll('.chip canvas').forEach((c, i) => icons[i] && c.getContext('2d').drawImage(icons[i], 0, 0, 72, 72)); const p = G.p[G.turn]; $('#turn').innerHTML = `<b>${NAMES[G.turn]}</b>の ばん`; $('#left').innerHTML = `ゴールまで あと<b>${GOAL - p.pos}</b>マス`; }
let icons = [];
function snapIcons() { // 3Dのコマをそのまま名札の絵にする
  const c = new THREE.OrthographicCamera(-.98, .98, .98, -.98, -20, 20), rt = new THREE.WebGLRenderTarget(144, 144), buf = new Uint8Array(144 * 144 * 4), res = RES.value.clone(), vis = scene.children.map(o => o.visible); scene.children.forEach(o => o.visible = false); RES.value.set(144, 144);
  icons = pieces.map(p => { p.visible = true; p.sh.visible = false; const o = p.position; c.position.set(o.x, o.y + 1.1, o.z + 3); c.rotation.set(-.12, 0, 0); c.updateMatrixWorld(); R.setRenderTarget(rt); R.setClearColor(0xffffff, 0); R.clear(); R.render(scene, c); R.readRenderTargetPixels(rt, 0, 0, 144, 144, buf); p.visible = false; p.sh.visible = true; const k = cv(144, 144), d = k.x.createImageData(144, 144); for (let y = 0; y < 144; y++) d.data.set(buf.subarray((143 - y) * 576, (144 - y) * 576), y * 576); k.x.putImageData(d, 0, 0); return k; });
  R.setRenderTarget(null); R.setClearColor(0xffffff, 1); rt.dispose(); RES.value.copy(res); scene.children.forEach((o, i) => o.visible = vis[i]);
}
function resetWorld() { token++; say(''); G = newGame(humans); wide = false; $('#wide').textContent = 'ぜんたい'; moodHappy = 0; Object.assign(user, { yaw: 0, pitch: 0, zoom: 1 }); dice.visible = false; conf.forEach(c => c.visible = false); pieces.forEach(p => { p.body.position.y = 0; p.body.rotation.y = 0; p.position.copy(slot(0)); }); settle(0); $('#roll').disabled = true; $('#win').classList.remove('on'); }
const reveal = k => { board.path.material.uniforms.r.value = k >= 1 ? 1e3 : -1 + k * (LEN + 1); board.g.children.forEach(o => { if (o !== board.path) o.visible = k > 0; }); board.g.children.forEach(o => { if (o.isGroup) { o.userData.s ??= o.scale.clone(); o.scale.copy(o.userData.s).multiplyScalar(Math.max(.001, ease(Math.min(1, k * 1.6)))); } }); board.signs.forEach(s => s.visible = k > .9); pieces.forEach(p => p.visible = k > .3); board.g.children[0].material.uniforms.a.value = k; };
function toTitle() { resetWorld(); show('title'); reveal(0); aim(true); if (!icons.length) { pieces.forEach(p => p.visible = true); snapIcons(); pieces.forEach(p => p.visible = false); } }
async function intro() { // 絵のままのねこ → まばたき → 道がしっぽのようにのびる
  resetWorld(); show('intro'); const a = { ...view }, my = token; blinkAt = now + 200; $('#cap').textContent = 'えの なかの ねこが、うごきだした'; const c = V.title(); c.ox = 0; c.oy = 0;
  await tween(1300, k => { for (const q in c) view[q] = lerp(a[q], c[q], ease(k)); }); $('#cap').textContent = 'しっぽの みちが、するする のびる'; moodHappy = 1;
  const b = V.all(); await tween(3400, k => { const e = ease(k); for (const q in b) view[q] = lerp(c[q], b[q], e); view.yaw += Math.sin(k * Math.PI) * .5; reveal(Math.max(.001, Math.min(1, (k - .12) / .8))); if (k > .5) moodHappy = 0; }); if (my === token) begin(); }
function begin() { resetWorld(); reveal(1); Object.assign(view, V.all()); show('play'); turn(); }
let press = null;
async function turn() {
  chips(); aim(); const me = G.p[G.turn], b = $('#roll'); await wait(420);
  if (me.human) { b.disabled = false; b.textContent = 'サイコロをふる'; b.classList.add('go'); say(`<b>${NAMES[G.turn]}</b>さん、どうぞ`); const my = token; await new Promise(ok => press = ok); if (my !== token) return; press = null; b.disabled = true; b.classList.remove('go'); }
  else { b.disabled = true; b.textContent = 'じどうで すすみます'; say(`<b>${NAMES[G.turn]}</b>は じどう`); await wait(520); }
  const n = forced.length ? forced.shift() : 1 + Math.floor(Math.random() * 6); say(''); await throwDice(n); say(`<b>${n}</b> すすむ`);
  const i = G.turn, r = play(G, n); log.push({ who: i, dice: n, ...r });
  const left = q => $('#left').innerHTML = `ゴールまで あと<b>${GOAL - q}</b>マス`, chip = q => { const e = document.querySelector(`.chip[data-i="${i}"] em`); if (e) e.textContent = q >= GOAL ? 'ゴール！' : `あと${GOAL - q}`; };
  for (let q = r.from + 1; q <= r.stop; q++) { await hop(i, q); left(q); chip(q); } dice.visible = false;
  if (r.win) { await settle(); return win(); }
  if (r.kind) { const e = EFFECT[r.kind]; say(`<i>${icon(r.kind)}</i><b>${e.text}</b><small>${e.word}</small>`, 'fx ' + r.kind); if (r.kind === 'go') moodHappy = 1; if (r.kind === 'rest') await tween(1300, k => pieces[i].body.rotation.z = .22 * Math.sin(k * Math.PI)); else await wait(950); if (e.move) for (let q = r.stop, d = Math.sign(e.move); q !== r.end; q += d) { await hop(i, q + d, d < 0); left(q + d); chip(q + d); } moodHappy = 0; await wait(250); }
  await settle(); chips(); await wait(300);
  while (next(G)) { chips(); G.p[G.turn].rest = false; aim(); log.push({ who: G.turn, skipped: true }); say(`<i>${icon('rest')}</i><b>${NAMES[G.turn]}は おやすみ</b><small>つぎは うごけるよ</small>`, 'fx rest'); await wait(1300); }
  say(''); turn();
}
const icon = k => { const c = cv(120, 120), x = c.x; x.translate(60, 62); x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.strokeStyle = x.fillStyle = { go: '#3f6a26', back: '#b2512f', rest: '#8a5a06' }[k]; ICON[k](x, 78); return `<img alt="" src="${c.toDataURL()}">`; };
async function throwDice(n) {
  dice.visible = true; const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n])), end = new THREE.Quaternion().setFromEuler(new THREE.Euler(.24, -.26, 0)).multiply(e), ax = new THREE.Vector3(.7, .5 + Math.random() * .4, .3).normalize(), q = new THREE.Quaternion(), s = port() ? .26 : .36, x0 = port() ? -.5 : -1.1, y1 = port() ? -.36 : -.3;
  await tween(950, k => { const o = 1 - (1 - k) ** 2; q.setFromAxisAngle(ax, (1 - o) * 13); dice.quaternion.copy(end).premultiply(q); dice.position.set(lerp(x0, 0, o), y1 + Math.abs(Math.cos(o * Math.PI * 2.5)) * .55 * (1 - o), 0); dice.scale.setScalar(s); }); await wait(480);
}
async function win() {
  show('win'); board.signs[1].visible = false; chips(); $('#winner').innerHTML = `<b>${NAMES[G.winner]}</b>の かち！`; $('#winsub').textContent = `${G.p[G.winner].human ? 'おめでとう！' : 'じどうの ' + NAMES[G.winner] + 'が いちばん。'} みんなで おいわい！`; $('#winsub').innerHTML = $('#winsub').textContent.split(' みんなで').map((t, i) => `<span>${i ? 'みんなで' : ''}${t}</span>`).join(' '); const c = $('#winicon'); c.getContext('2d').clearRect(0, 0, 144, 144); c.getContext('2d').drawImage(icons[G.winner], 0, 0); $('#win').classList.add('on'); moodHappy = 1; aim(); say('');
  const from = pieces.map(p => p.position.clone()), gx = tile(GOAL).x - .5, gz = tile(GOAL).z, others = [0, 1, 2, 3].filter(i => i !== G.winner), to = pieces.map((_, i) => i === G.winner ? new THREE.Vector3(gx, .345, gz) : new THREE.Vector3(gx + [-1.9, 1.9, 1.0][others.indexOf(i)], [0, 0, 0][0], gz + [1.1, .95, 1.75][others.indexOf(i)] - .2)), my = token;
  tween(1100, k => pieces.forEach((p, i) => { p.position.lerpVectors(from[i], to[i], ease(k)); if (i !== G.winner) p.position.y += Math.sin(k * Math.PI) * 1.5; p.body.scale.setScalar(1); p.sh.scale.setScalar(1); }));
  const D = conf.map(() => ({ x: gx + (Math.random() - .5) * 9, y: 5 + Math.random() * 7, z: gz - 1.5 + Math.random() * 4, v: 1.1 + Math.random(), r: Math.random() * 6 })), t0 = now;
  while (my === token) await tween(1000, () => { const t = (now - t0) / 1000; conf.forEach((m, i) => { const d = D[i], y = d.y - ((t * d.v) % 10); m.visible = y > .05; m.position.set(d.x + Math.sin(t * 1.3 + d.r) * .5, y, d.z); m.rotation.set(t * 2 + d.r, t + d.r, d.r); }); pieces.forEach((p, i) => { if (t > 1.1) p.body.position.y = Math.abs(Math.sin(t * 4 + i * .7)) * (i === G.winner ? .8 : .4); }); });
}
function ui() {
  document.querySelectorAll('#num button').forEach(b => b.onclick = () => { humans = +b.dataset.n; document.querySelectorAll('#num button').forEach(q => q.setAttribute('aria-pressed', q === b)); $('#auto').textContent = humans === 4 ? '４人 みんなで あそびます' : `あと${'０１２３'[4 - humans]}つの コマは じどうで うごきます`; });
  $('#start').onclick = intro; $('#skip').onclick = begin; $('#again').onclick = begin; $('#home').onclick = toTitle; $('#roll').onclick = () => press && press(); $('#wide').onclick = () => { wide = !wide; $('#wide').textContent = wide ? 'ちかく' : 'ぜんたい'; Object.assign(user, { yaw: 0, pitch: 0, zoom: 1 }); aim(); };
  // 指・マウスで回り込む
  const pt = new Map(), c = $('#c'); let d0 = 0; c.onpointerdown = e => { pt.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); d0 = 0; }; c.onpointerup = c.onpointercancel = e => { pt.delete(e.pointerId); d0 = 0; };
  c.onpointermove = e => { const p = pt.get(e.pointerId); if (!p) return; if (pt.size === 1) { user.yaw -= (e.clientX - p[0]) * .008; user.pitch = Math.min(.7, Math.max(-.75, user.pitch + (e.clientY - p[1]) * .005)); } pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) user.zoom = Math.min(2, Math.max(.4, user.zoom * d0 / d)); d0 = d; } };
  c.addEventListener('wheel', e => { e.preventDefault(); user.zoom = Math.min(2, Math.max(.4, user.zoom * Math.exp(e.deltaY * .001))); }, { passive: false });
}
const log = [];
if (location.hash.includes('test')) window.__t = { log, state: () => ({ phase, G, waiting: !!press }), force: a => forced.push(...a), speed: v => speed = v, begin: n => { humans = n; begin(); }, user, view, V,
  cam: v => { token++; phase = 'still'; snap = 0; Object.assign(view, v); applyCam(); }, hide: b => { board.g.visible = !b; pieces.forEach(p => p.visible = !b); }, mini: () => pieces[0], reveal, CZ, CS, face: () => { const N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => new THREE.Vector3(...v).applyQuaternion(dice.quaternion).z); return [3, 4, 2, 5, 1, 6][N.indexOf(Math.max(...N))]; }, dice: () => dice.visible, piecePos: () => pieces.map(p => p.position.toArray()) };
init().catch(e => { document.body.classList.add('ready'); $('#err').textContent = 'この ブラウザでは 3Dを ひょうじできませんでした。Chrome・Edge・Safari の あたらしい ばんで ひらいてください。'; $('#err').style.display = 'block'; console.error(e); });
