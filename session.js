// The world, the camera and your hands. There are no stages here: arrive, walk in, paddle, wait, ride, come back.
{
const $ = i => document.getElementById(i), show = (e, on) => $(e).classList.toggle('on', on);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('flow.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('flow.' + k, JSON.stringify(v)); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const G = { on: false, t: 0, board: store.get('board', 'mid'), sky: store.get('sky', 'golden'), seen: store.get('seen', {}), read: false };
if (!BOARDS[G.board]) G.board = 'mid'; if (!SKIES[G.sky]) G.sky = 'golden';

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('sea'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('lead').textContent = 'Flow draws its ocean in 3D, and this browser has that switched off. Try it in Safari or Chrome.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const small = Math.min(innerWidth, innerHeight) < 600, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .15, 3200);
let ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; }
const noise = noiseTexture(), U = makeUniforms(noise), spray = new Spray(small ? 1900 : 3000);
const below = makeBelow(U); scene.add(makeSky(U), makeWater(U, small), spray.obj, below);
const coast = makeCoast(scene, noise), hemi = new THREE.HemisphereLight(0xffffff, 0x445544, .6), sunL = new THREE.DirectionalLight(0xffffff, 1), bounce = new THREE.DirectionalLight(0xffffff, .3); bounce.position.set(-.6, .5, 1);
sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024); sunL.shadow.bias = -.0012; sunL.shadow.normalBias = .06; sunL.shadow.radius = 2.2; scene.add(sunL.target);
scene.add(hemi, sunL, bounce); scene.fog = new THREE.FogExp2(0xffffff, .0021); addEventListener('resize', size); size();
const trails = [0, 1, 2, 3].map(() => new Trail(scene, noise)), fans = [0, 1, 2, 3].map(() => new Fan(scene, noise)), reef = makeReef(scene);

// ---- sky and weather: every value eases from one mood to the next
const now = {}, COL = ['top', 'horizon', 'sun', 'deep', 'shallow', 'glow', 'foam', 'foamShade', 'haze'], dirOf = s => { const a = s.az * Math.PI / 180, e = s.el * Math.PI / 180; return V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
for (const k of COL) now[k] = new THREE.Color(SKIES[G.sky][k]);
now.dir = dirOf(SKIES[G.sky]); for (const [k, v] of Object.entries(SKIES[G.sky])) if (typeof v === 'number') now[k] = v;
const tmpC = new THREE.Color();
function weather(dt) {
  const s = SKIES[G.sky], k = 1 - Math.exp(-dt * .9);
  for (const c of COL) now[c].lerp(tmpC.set(s[c]), k);
  now.dir.lerp(dirOf({ az: s.az + 5 * Math.sin(G.t / 170), el: s.el * (1 + .16 * Math.sin(G.t / 130)) }), k).normalize(); for (const [n, v] of Object.entries(s)) if (typeof v === 'number') now[n] += (v - now[n]) * k;
  U.uTop.value.copy(now.top); U.uHor.value.copy(now.horizon); U.uSun.value.copy(now.sun); U.uHaze.value.copy(now.haze); U.uDeep.value.copy(now.deep); U.uShallow.value.copy(now.shallow); U.uGlow.value.copy(now.glow); U.uFoam.value.copy(now.foam); U.uFoamSh.value.copy(now.foamShade); U.uSunDir.value.copy(now.dir);
  U.uChop.value = now.chop; U.uWind.value = now.wind; U.uMess.value = now.mess; U.uCloud.value = now.cloud; U.uGlint.value = now.glint;
  hemi.color.copy(now.horizon).lerp(now.top, .35); hemi.groundColor.copy(now.shallow).multiplyScalar(.55); hemi.intensity = now.fill; sunL.color.copy(now.sun); sunL.intensity = now.light;  bounce.color.copy(now.horizon); bounce.intensity = now.fill * .5;
  scene.fog.color.copy(now.haze); for (const T of trails) T.mat.uniforms.c.value.copy(now.foam); for (const f of fans) { f.mat.uniforms.c.value.copy(now.foam); f.mat.uniforms.s.value.copy(now.sun); f.mat.uniforms.d.value.copy(now.dir); } spray.mat.uniforms.c.value.copy(now.foam); spray.mat.uniforms.s.value.copy(now.sun); spray.mat.uniforms.d.value.copy(now.dir);
}

// ---- people. You, and three others with their own mornings to get on with
const me = new Agent(scene, { skin: '#74503c', top: '#d8d2c0', low: '#31434a', hair: '#1d1916', board: G.board }, coast, spray);
const her = new Agent(scene, { skin: '#b98a6c', top: '#2c4249', low: '#2c4249', hair: '#4a3427', sleeve: 1, long: 1, board: 'long' }, coast, spray);
const him = new Agent(scene, { skin: '#8d654c', top: '#8d654c', low: '#5b6f78', hair: '#2a2320', board: 'fish' }, coast, spray);
const kai = new Agent(scene, { skin: '#a97c5e', top: '#6d7a68', low: '#333c3c', hair: '#6a5238', sleeve: 1, board: 'twin' }, coast, spray);
const put = (a, x, z, mode) => { a.x = x; a.z = z; a.vx = a.vz = 0; a.mode = a.pose = mode; a.age = 5; a.first = true; a.carry = mode === 'walk' ? 1 : 0; a.met.clear(); a.drive = a.effort = a.turnV = a.speed = a.pace = a.dive = a.diveT = a.grip = a.roll = a.pitch = a.sink = 0; };
const locals = [new Local(her, 20, 30), new Local(him, -34, 12), new Local(kai, -8, 40)];
put(me, BREAK.start.x, BREAK.start.z, 'walk'); put(her, 20, locals[0].seat(), 'sit'); put(him, -34, locals[1].seat(), 'sit'); put(kai, -122, 126, 'walk');
locals[2].path = [[-127, 112], [-127, 92], [-124, 66], [-104, 48], [-60, 26]];      // kai goes out through the channel, if you care to follow
me.events = (e, v) => { if (e === 'splash') Sound.splash(.1 * v); if (e === 'stroke') Sound.splash(.035 + .05 * v); if (e === 'dive') Sound.splash(.12); if (e === 'tumble') Sound.splash(.4); if (e === 'ride') Sound.splash(.2); };

[me, her, him, kai].forEach((a, i) => { a.fan = fans[i]; a.root.traverse(o => { if (o.isMesh && o !== a.shade) { o.castShadow = true; } }); });
// boards standing in the sand, for whoever wants them
const rack = []; { const ks = Object.keys(BOARDS).filter(k => k !== G.board); ks.forEach((k, i) => { const x = BREAK.start.x + 4.2 + i * 1.25, z = BREAK.start.z - 1.4 - i * .22, o = new THREE.Mesh(boardGeometry(BOARDS[k]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); o.rotation.set(0, 1.15 + i * .16, Math.PI / 2 - .07, 'YXZ'); o.castShadow = true; scene.add(o); rack.push({ o, k, x, z }); stand(rack[i]); }); }
function stand(r) { r.o.geometry.dispose(); r.o.geometry = boardGeometry(BOARDS[r.k]); r.o.position.set(r.x, coast.height(r.x, r.z) + BOARDS[r.k].len * .44, r.z); }
function take(k) { if (k === G.board) return; const r = rack.find(r => r.k === k); if (r) { r.k = G.board; stand(r); } G.board = k; store.set('board', k); me.setBoard(k); }

// ---- your hands. A thumb anywhere on the water moves you; the sky is for looking around.
const keys = {}, In = { x: 0, y: 0, act: false, hold: false, hard: false, tap: false }; let stick = null, look = null, yawL = 0, pitL = 0, lookT = 9, pressed = false, holding = false, hard = false, taps = 0, lastTap = -9; const sea = $('sea');
const horizonY = () => innerHeight * (innerWidth < innerHeight ? .3 : .34);
sea.addEventListener('pointerdown', e => { if (!G.on) return; try { sea.setPointerCapture(e.pointerId); } catch {} const p = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; if (e.pointerType === 'mouse' || e.clientY < horizonY()) { look = p; } else if (stick) taps++; else { tapped(e); stick = p; $('stick').style.transform = `translate(${p.x}px,${p.y}px)`; show('stick', true); knob(); } });
sea.addEventListener('pointermove', e => {
  if (stick && e.pointerId === stick.id) { stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y; const l = Math.hypot(stick.dx, stick.dy), m = 58; if (l > m) { stick.x += stick.dx * (1 - m / l); stick.y += stick.dy * (1 - m / l); stick.dx *= m / l; stick.dy *= m / l; $('stick').style.transform = `translate(${stick.x}px,${stick.y}px)`; } knob(); }
  if (look && e.pointerId === look.id) { yawL = clamp(yawL - (e.clientX - look.x) * .0042, -1.5, 1.5); pitL = clamp(pitL + (e.clientY - look.y) * .003, -.25, .7); look.x = e.clientX; look.y = e.clientY; lookT = 0; }
});
const tapped = e => { const n = e.timeStamp / 1000; if (n - lastTap < .6) taps++; lastTap = n; };              // one touch steers. Quick ones, close together, mean dig.
const knob = () => $('knob').style.transform = `translate(${stick.dx}px,${stick.dy}px)`;
for (const n of ['pointerup', 'pointercancel']) sea.addEventListener(n, e => { if (stick && e.pointerId === stick.id) { stick = null; show('stick', false); } if (look && e.pointerId === look.id) look = null; });
const MOVE = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => { if (e.key === 'Escape') open('gear', false); if (!G.on || $('gear').classList.contains('open')) return; if (e.code.startsWith('Shift')) hard = true; if (MOVE[e.code]) { if (!e.repeat) tapped(e); keys[MOVE[e.code]] = 1; e.preventDefault(); } if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') { if (!e.repeat) pressed = true; holding = true; e.preventDefault(); } });
addEventListener('keyup', e => { delete keys[MOVE[e.code]]; if (e.code === 'Space') holding = false; if (e.code.startsWith('Shift')) hard = false; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; holding = hard = false; stick = look = null; show('stick', false); });
const act = $('act'); act.addEventListener('pointerdown', e => { pressed = true; holding = true; try { act.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) act.addEventListener(n, () => holding = false);
act.addEventListener('click', e => { if (e.detail === 0) { pressed = true; } });                                     // keyboard and assistive tech
function hands() {
  let x = 0, y = 0; if (stick) { const l = Math.hypot(stick.dx, stick.dy); if (l > 9) { x = stick.dx / 50; y = stick.dy / 50; } }
  x += (keys.r || 0) - (keys.l || 0); y += (keys.d || 0) - (keys.u || 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  if (me.mode !== 'ride') { const a = (me.mode === 'ride' ? 0 : rig.yaw) + yawL * .9, c = Math.cos(a), s = Math.sin(a); [x, y] = [x * c - y * s, x * s + y * c]; }         // forwards is wherever the camera is facing
  if (Math.hypot(x, y) < .15 && (me.mode === 'prone' || me.mode === 'sit') && me.drive > .12 && !me.auto) { x = Math.cos(me.yaw); y = Math.sin(me.yaw); }          // between taps, keep going the way you were
  In.hard = hard; In.tap = taps > 0; taps = 0; In.x = x; In.y = y; In.act = pressed; In.hold = holding; pressed = false;
}
let nearBoard = null, label_ = '';
function button() {
  let t = ''; nearBoard = null;
  if (me.mode === 'walk') { nearBoard = rack.find(r => Math.hypot(r.x - me.x, r.z - me.z) < 1.5) || null; if (nearBoard) t = 'Swap for the ' + BOARDS[nearBoard.k].name.toLowerCase(); }
  else if (me.mode === 'prone') t = me.lifting() ? 'Stand up' : BOARDS[G.board].len > 2.1 ? 'Roll under' : 'Dive under';
  if (t !== label_) { label_ = t; $('say').classList.toggle('slim', !!t); if (t) act.textContent = t; show('act', !!t && G.on);  }
  if (nearBoard && In.act) take(nearBoard.k);
}

// ---- words, once each, then silence
let sayT = 0; function say(text, secs = 5) { $('say').textContent = text; show('say', true); sayT = secs; }
// Only what your hands can do. What the water is doing is for you to find out.
const TEACH = {
  walk: [touch ? 'Drag on the sand to walk, further to run. Drag across the sky to look around.' : 'Move with the arrow keys or WASD. Drag to look around.', () => G.tOn > 2.5],
  dig: [touch ? 'Tap quickly on the water to paddle harder.' : 'Tap an arrow quickly, or hold shift, to paddle harder.', () => me.mode === 'prone' && me.age > 9 && me.grip < .1],
  ride: [touch ? 'Lean with your thumb. Let go and the board will trim.' : 'Lean with the arrows. Let go and the board will trim.', () => me.mode === 'ride' && me.r.t > .8]
};
function ahead(a, b, f) { return Ocean.waves.some((w, j) => { const c = Ocean.col(j, me.x, {}), d = me.z - c.z; return d > a && d < b && f(c); }); }
function teach() { if (sayT > 0 || !G.on) return; for (const k in TEACH) if (!G.seen[k] && TEACH[k][1]()) { G.seen[k] = 1; store.set('seen', G.seen); const t = TEACH[k][0]; say(typeof t === 'function' ? t() : t, k === 'ride' ? 4.5 : 6.5); return; } }

$('enter').onclick = () => { G.on = true; G.tOn = 0; Sound.start(); show('title', false); $('shade').classList.remove('deep'); show('bar', true); sea.focus({ preventScroll: true }); };
function gear() {
  $('boards').innerHTML = Object.entries(BOARDS).map(([k, b]) => `<button data-b="${k}" aria-pressed="${k === G.board}">${boardDrawing(b)}${b.name}</button>`).join('');
  $('skies').innerHTML = Object.entries(SKIES).map(([k, s]) => `<button data-s="${k}" aria-pressed="${k === G.sky}"><i style="background:linear-gradient(${s.top},${s.horizon} 55%,${s.shallow} 56%,${s.deep})"></i>${s.name}</button>`).join('');
  $('about').textContent = BOARDS[G.board].about;
}
$('gear').onclick = e => { const b = e.target.closest('[data-b]'), s = e.target.closest('[data-s]'); if (b) take(b.dataset.b); if (s) { G.sky = s.dataset.s; store.set('sky', G.sky); } if (b || s) { gear(); document.querySelector(b ? `[data-b=${G.board}]` : `[data-s=${G.sky}]`).focus(); } };
const open = (id, on) => { const was = $(id).classList.contains('open'); $(id).classList.toggle('open', on); if (on) $(id).querySelector('button').focus({ preventScroll: true }); else if (was) $('quiver').focus(); };
$('quiver').onclick = () => { gear(); open('gear', true); }; $('ride').onclick = () => open('gear', false);
$('beach').onclick = () => { $('dip').classList.add('on'); setTimeout(() => { put(me, BREAK.start.x, BREAK.start.z, 'walk'); me.r = null; me.trail = []; rig.set = true; yawL = pitL = 0; open('gear', false); $('dip').classList.remove('on'); }, 520); };
$('read').onclick = () => { G.read = !G.read; $('read').setAttribute('aria-pressed', G.read); };
$('sound').onclick = () => { Sound.start(); Sound.mute(Sound.on); $('sound').setAttribute('aria-pressed', Sound.on); };
document.addEventListener('visibilitychange', () => { if (Sound.ctx) document.hidden ? Sound.ctx.suspend() : Sound.ctx.resume(); });

// ---- camera: one long take. It never cuts away while you have the controls, it only drifts nearer, lower or wider.
const rig = { yaw: .3, h: 20, dist: 70, up: 1, side: 0, ahead: 0, fov: 38, anchor: V3(-60, 0, 90), set: true }, want = {}, eye = V3(0, 9, 0), aim = V3(0, 0, 0);
function camera(dt) {
  const tall = innerWidth < innerHeight, m = me.mode, P = me.pos, T = G.t; let rate = .75, follow = 4.5; const A = V3(P.x, m === 'walk' ? P.y : mix(P.y, .3, .7), P.z);
  if (!G.on) { Object.assign(want, { yaw: .62 + .04 * Math.sin(T * .06), h: 11.5 + Math.sin(T * .08), dist: 34, up: tall ? -3.6 : 5, side: tall ? 6 : 3, fov: tall ? 50 : 37 }); }
  else if (m === 'walk') Object.assign(want, { yaw: .34, h: tall ? 9.5 : 8.2, dist: (tall ? 27 : 25) + me.speed * .5, up: tall ? 1.4 : 2.4, side: tall ? 1.8 : 5.5, fov: tall ? 43 : 32 });
  else if (m === 'ride') { rig.dir = me.r.dir; Object.assign(want, { h: 7, dist: 40, up: 1.4, fov: tall ? 43 : 32 }); }
  else { const still = m === 'sit' ? smooth(4, 14, me.age) : 0, in_ = smooth(-10, 40, me.z - Seabed.edge(me.x)), go = me.grip; Object.assign(want, { yaw: mix(.34, .12, in_) - go * .1, h: mix(mix(8.8, 8.4, in_), 11.5, still) * (tall ? 1.12 : 1) - go * 1.6, dist: mix(mix(36, 30, in_), 48, still), up: mix(2, 4.2, still) - (tall ? .6 : 0), side: mix(tall ? 2.4 : 6, tall ? 5 : 11, still), fov: tall ? 43 : 32 }); rate = m === 'sit' ? .4 : .8; }
  lookT += dt; if (lookT > 2.6 && !look) { const k = Math.exp(-dt * .9); yawL *= k; pitL *= k; }
  const k = rig.set ? 1 : 1 - Math.exp(-dt * rate); for (const n in want) rig[n] += (want[n] - rig[n]) * k; rig.anchor.lerp(A, rig.set ? 1 : 1 - Math.exp(-dt * follow)); 
  const yaw = rig.yaw + yawL, c = Math.cos(yaw), s = Math.sin(yaw), O = rig.anchor, h = rig.h + pitL * rig.dist; eye.set(O.x - s * rig.dist * .92, O.y + h, O.z + c * rig.dist);
  const o = Seabed.off(eye.x, eye.z); let floor = o < 0 ? coast.height(eye.x, eye.z) + 1.5 : -9; if (o > -4) for (const e of [0, 2.5, -2.5]) floor = Math.max(floor, Ocean.surf(eye.x, eye.z + e).y + .75);
  rig.floor = rig.set ? 0 : (rig.floor || 0) + (Math.max(0, floor - eye.y) - (rig.floor || 0)) * (1 - Math.exp(-dt * 6)); cam.position.copy(eye); cam.position.y = Math.max(eye.y + rig.floor, floor - .35) + (calm || m === 'walk' ? 0 : Math.sin(T * .8) * .04);
  aim.set(O.x + c * rig.side + s * 5, O.y + rig.up, O.z + s * rig.side - c * 5);
  // On a wave, someone is filming from the beach. They stand still, a little above the water, and pan with a long lens: a touch late, a touch ahead of where you are going, never quite centred.
  rig.film = rig.set ? 0 : clamp((rig.film || 0) + dt * (m === 'ride' ? .34 : -.3), 0, 1); rig.fov2 = rig.fov;
  if (rig.film > 0) {
    if (m === 'ride' && rig.shot !== me.r) { rig.shot = me.r; const X = me.x + me.r.dir * 36, Z = Math.min(me.z + 118, Seabed.shoreZ(X) + 19); if (!rig.tripod || rig.film < .1) rig.tripod = V3(X, 0, Z); else rig.next = V3(X, 0, Z); if (rig.film < .1) rig.pan = null; }
    if (rig.next) { rig.tripod.lerp(rig.next, 1 - Math.exp(-dt * .5)); if (rig.tripod.distanceTo(rig.next) < .5) rig.next = null; }
    const Q = rig.tripod, land = Seabed.off(Q.x, Q.z) < 0 ? coast.height(Q.x, Q.z) : 0; Q.y = Math.max(8, land + 5.2);
    const rr = m === 'ride' ? me.r : null, k = rig.dir || -1, wide = .5 - .5 * Math.cos(clamp(((rr ? rr.t : 9) - 3) / 14, 0, 1) * 6.283), W = (tall ? mix(15.5, 19.5, wide) : mix(35, 47, wide)) + (rr ? clamp(rr.v - 7, 0, 4) * .7 : 0); rig.W = rig.set || !rig.W ? W : rig.W + (W - rig.W) * (1 - Math.exp(-dt * .8));
    const j = rr ? Ocean.waves.indexOf(rr.w) : -1, zc = j >= 0 ? Ocean.col(j, me.x, {}).z + 2 : me.z, curl = rr ? clamp(rr.u, 0, 22) : 0, T0 = V3(me.x + k * rig.W * (tall ? .15 : .16) - k * curl * (tall ? .1 : .2), mix(1.5, 1, wide) + (tall ? .6 : 0), mix(zc, P.z, .35));
    if (!rig.pan) { rig.pan = T0.clone(); rig.panV = V3(0, 0, 0); } else { const w = 2.1; for (const a of ['x', 'y', 'z']) { rig.panV[a] += ((T0[a] - rig.pan[a]) * w * w - rig.panV[a] * 2 * w * .92) * dt; rig.pan[a] += rig.panV[a] * dt; } if (rr) rig.pan.x += k * Math.max(0, rr.V.x * k) * dt * .55; }
    { const o = me.x - rig.pan.x, lim = rig.W * .3; if (Math.abs(o) > lim) rig.pan.x += (o - Math.sign(o) * lim) * (1 - Math.exp(-dt * 4)); }      // a quick swing of the lens when you double back
    const f = smooth(0, 1, rig.film), d0 = cam.position.distanceTo(aim), s0 = 2 * d0 * Math.tan(rig.fov * Math.PI / 360); cam.position.lerp(Q, f); aim.lerp(rig.pan, smooth(0, .8, rig.film)); if (!calm) { aim.x += Math.sin(T * .9) * .12 * f; aim.y += Math.sin(T * 1.3) * .06 * f; }
    const over = Ocean.surf(cam.position.x, cam.position.z).y + 1.5; if (cam.position.y < over) cam.position.y = over; const s1 = rig.W / cam.aspect, size = Math.exp(mix(Math.log(s0), Math.log(s1), f)); rig.fov2 = clamp(2 * Math.atan(size / 2 / cam.position.distanceTo(aim)) * 180 / Math.PI, 7, 60);
  } else { rig.tripod = rig.pan = rig.next = null; rig.W = 0; rig.shot = null; }
  // Going under: the camera follows you down, looks up as the wave goes over, and comes back out behind you.
  const dive = me.dive > .22 && !me.diveOut || (me.diveOut && me.dive > .55), u0 = rig.under || 0; rig.under = clamp(u0 + dt * (dive ? 2.3 : -1.5), 0, 1); const sub = smooth(0, 1, rig.under);
  if (sub > 0) { const yw = me.yaw + 1.02, D = Math.max(1.6, Seabed.depth(me.x, me.z)), cx = P.x - Math.cos(yw) * 4.3, cz = P.z - Math.sin(yw) * 4.3, cy = Math.max(-D + .5, Math.min(-1.05, P.y - .35)), sh = (me.churn || 0) * me.dive * .05 * (calm ? 0 : 1);
    cam.position.x = mix(cam.position.x, cx, sub) + Math.sin(T * 11) * sh; cam.position.z = mix(cam.position.z, cz, sub); cam.position.y = mix(cam.position.y, cy, Math.pow(sub, .8)) + Math.sin(T * 13.7) * sh; aim.lerp(V3(P.x + Math.cos(me.yaw) * .9, mix(P.y, .1, .42), P.z + Math.sin(me.yaw) * .9), Math.pow(sub, .7)); rig.fov2 = mix(rig.fov2, tall ? 74 : 58, sub) + 9 * Math.sin(Math.PI * sub); }
  const top = Ocean.surf(cam.position.x, cam.position.z).y, wet = sub > 0 && cam.position.y < top - .02; if (wet !== !!G.wet) { G.wet = wet; Sound.splash(.22); if (wet) { reef.populate(me.x, me.z, -Math.max(2.3, Seabed.depth(me.x, me.z) + .15)); const R = Math.random; for (let i = 0; i < 150; i++) { const a = V3(R() - .5, R() * .6 - .5, R() - .5); spray.emit(cam.position.x + (P.x - cam.position.x) * R() + a.x * 2.2, -.15 + a.y * 1.6, cam.position.z + (P.z - cam.position.z) * R() + a.z * 2.2, a.x * 1.4, .2 + R() * .7, a.z * 1.4, .7 + R() * 1.3, .008 + R() * R() * .05, .75, -1.2); } } $('under').classList.add('wash'); setTimeout(() => $('under').classList.remove('wash'), 90); }
  else if (sub > 0 && sub < 1 && Math.abs(cam.position.y - top) < .3) cam.position.y = top + (cam.position.y < top ? -.3 : .3);      // never sit exactly on the skin of the water
  U.uUnder.value = spray.mat.uniforms.un.value = wet ? 1 : 0; below.visible = reef.group.visible = wet; if (wet) { reef.step(T); reef.lift(-Math.max(2.3, Seabed.depth(me.x, me.z) + .15)); } coast.group.visible = !wet; if (wet) { below.position.set(cam.position.x, 0, cam.position.z); below.userData.floor.position.y = -Math.max(2.3, Seabed.depth(me.x, me.z) + .15); below.rotation.y = 0; scene.fog.color.copy(now.deep).lerp(now.shallow, .35).multiply(tmpC.setRGB(.74, .92, .9)); scene.fog.density = mix(.1, .062, reef.reef(me.x)) * (now.mess > .5 ? 1.35 : 1); } else scene.fog.density = .0021;
  rig.set = false; cam.fov = rig.fov2 || rig.fov; cam.updateProjectionMatrix(); cam.lookAt(aim); if (sub > 0 && !calm) cam.rotateZ(.13 * Math.sin(Math.PI * sub) * (me.diveOut ? -1 : 1));
  spray.mat.uniforms.k.value = innerHeight * ratio * .5 / Math.tan(cam.fov * Math.PI / 360) * (wet ? .8 : 1);
  // one light, one shadow, kept tight around whoever you are watching
  const half = m === 'walk' ? 30 : 15, sc = sunL.shadow.camera, tx = m === 'walk' ? P.x + 6 : P.x, tz = m === 'walk' ? P.z - 4 : P.z; if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.near = 1; sc.far = 190; sc.updateProjectionMatrix(); } const tex = half * 2 / 1024; sunL.target.position.set(Math.round(tx / tex) * tex, .5, Math.round(tz / tex) * tex); sunL.target.updateMatrixWorld(); sunL.position.copy(sunL.target.position).addScaledVector(now.dir, 90); G.fr = (G.fr || 0) + 1; renderer.shadowMap.needsUpdate = !small || m === 'walk' || G.fr % 2 === 0; if (sunL.shadow.map) { U.uShadow.value = sunL.shadow.map.texture; U.uShadowM.value.copy(sunL.shadow.matrix); U.uShadowOn.value = 1; }
}

// ---- reading the ocean, only if you ask
const marks = {}; function label(id, on, x, y, z, text) {
  let e = marks[id]; if (!e) { if (!on) return; e = marks[id] = document.createElement('span'); $('labels').append(e); } let vis = on;
  if (on) { const p = V3(x, y, z).project(cam), X = (p.x + 1) / 2 * innerWidth, Y = (1 - p.y) / 2 * innerHeight; vis = p.z < 1 && X > 0 && X < innerWidth && Y > 90 && Y < innerHeight - 130; if (e.textContent !== text) e.textContent = text; e.style.transform = `translate(${X > innerWidth - 175 ? innerWidth - 178 : X}px,${Y - 20}px)`; }
  e.style.opacity = vis ? 1 : 0;
}
let readT = 0; const seat = { x: 0, z: 0 };
function reading(dt) {
  const on = G.read && G.on && me.mode !== 'ride'; if ((readT -= dt) < 0) { readT = .6; seat.z = Seabed.breakZ(28, 2.4); G.away = me.z - Seabed.breakZ(me.x, 2.3); }
  label('chan', on, -128, .6, Seabed.edge(-128) + 8, 'The channel. Deep, so nothing breaks, and the current runs out'); label('peak', on, 28, 1.2, seat.z, 'The point. The bigger waves start here'); label('bank', on, -178, 1, Seabed.edge(-178), 'Sandbank. Short waves, both ways');
  let best = null; if (on) Ocean.waves.forEach((w, j) => { const c = Ocean.col(j, me.x, {}), d = me.z - c.z; if (d > 4 && d < 150 && c.H > .7 && (!best || d < best.d)) best = { d, ...c, w }; });
  const t = best && (best.tb > .3 ? 'Already broken' : best.d > 60 ? (best.w.size > 1.9 ? 'One of the bigger ones' : 'A smaller one') : best.st > .5 ? (Ocean.curl(best.w, me.x, -1) < 20 ? 'Breaking next to you, open the other way' : 'Standing up all along here') : 'Still soft where you are');
  label('wave', !!best, me.x + 3, best ? best.H + .7 : 0, best ? best.z : 0, t || '');
  label('me', on && me.mode === 'sit' && !best, me.x, 1.7, me.z, G.away > 3 ? 'Too far in. Sets will break on you here' : G.away < -24 ? 'A long way outside. Safe, and quiet' : 'Just outside where they break');
}

// ---- one tick
const focus = new THREE.Vector2(0, 40), dense = new THREE.Vector2(70, 80); let crash = 0, burst = V3(0, 0, 0);
function step(dt) {
  G.t += dt; if (G.on) G.tOn += dt; weather(dt); if (sayT > 0 && (sayT -= dt) <= 0) show('say', false);
  Ocean.step(dt, now); hands(); button(); if (!G.on) In.x = In.y = 0, In.act = false; me.step(dt, In, G.t);
  const all = [me, her, him, kai]; locals.forEach(l => l.a.step(dt, l.think(dt, all), G.t)); all.forEach((a, i) => trails[i].draw(a.trail.length > 2 ? a.trail : null)); for (const f of fans) f.step(dt);
  foamAndMist(dt); spray.step(dt, now.wind); coast.step(G.t, now.haze, now.wind); camera(dt); reading(dt); teach();
  // keep the detail where the eye is
  const r = me.mode === 'ride', out = r ? 0 : 1, k = 1 - Math.exp(-dt * 1.6); dense.x += (mix(46, 78, out) - dense.x) * k; dense.y += (mix(34, 78, out) - dense.y) * k; focus.x += ((r ? me.x : me.x + (me.z > 60 ? 34 : 6)) - focus.x) * (r ? 1 - Math.exp(-dt * 6) : k); focus.y += ((r ? me.z - 1 : me.z - 52) - focus.y) * (r ? 1 - Math.exp(-dt * 6) : k); syncOcean(U, focus, dense);
  const under = me.mode === 'under' || me.dive > .55; $('under').classList.toggle('half', me.mode === 'under'); if (G.wet) { if (me.dive > .15) bubbles(dt); grains(dt); }
  const near = Ocean.waves.reduce((n, w) => Math.max(n, w.size / 2.6 * smooth(170, 10, Math.abs(me.z - w.hi))), 0);
  Sound.step(dt, { near: near * .8, crash, speed: r ? clamp(me.r.v / 11, 0, 1) : 0, turn: r ? clamp(me.r.pow, 0, 1) : me.mode === 'prone' ? me.grip * .35 : 0, wind: clamp(Math.abs(now.wind) / 5, .08, 1), calm: r ? 0 : 1, under });
}
function bubbles(dt) { // air dragged down: a few from you, a cloud from the wave as it goes over
  const R = Math.random, p = me.pos, w = clamp(me.churn || 0, 0, 1.2);
  for (let n = (70 + 620 * w) * dt; n > 0; n--) if (R() < n) { const near = R() > w * .8, a = near ? .7 : 3.2; spray.emit(p.x + (R() - .5) * a * 2, near ? p.y + (R() - .3) * .5 : -.35 - R() * 1.3, p.z + (R() - .5) * a * 2, (R() - .5) * (1 + 2 * w), .25 + R() * .5 - w * (near ? 0 : 1.2), (R() - .3) * (1 + 2.4 * w), .7 + R() * 1.1, .012 + R() * R() * .055, .5 + R() * .35, -1.1); }
}
function grains(dt) { const R = Math.random, p = me.pos, k = 1 - reef.reef(me.x), D = Math.max(2.3, Seabed.depth(me.x, me.z)); for (let n = (8 + 60 * k * (1 + (me.churn || 0))) * dt; n > 0; n--) if (R() < n) spray.emit(p.x + (R() - .5) * 9, -D + R() * D * .6, p.z + (R() - .5) * 9, (R() - .5) * .3, R() * .15, .25 + R() * .4, 1.6 + R() * 1.4, .01 + R() * .02, .3, -.02); }
function foamAndMist(dt) {
  crash = 0; const R = Math.random, ex = cam.position.x, ez = cam.position.z;
  Ocean.waves.forEach((w, j) => { for (let i = 1; i < COLS - 1; i++) {
    const tb = w.tb[i], H = w.H[i]; if (H < .35 || (tb < .02 && w.st[i] < .8)) continue; const x = X0 + i * DX, D = Math.hypot(x - ex, w.z[i] - ez); if (tb > .05) crash = Math.max(crash, clamp(H / 2.2, 0, 1) * clamp(1.2 - D / 150, 0, 1) * (tb < 3 ? 1 : .55)); if (D > 165) continue;
    if (w.st[i] > .8 && tb < 1 && R() < now.mist * dt * 9 * H) { const X = x + R() * DX, p = Ocean.surf(X, w.z[i] + .1); spray.emit(p.x, p.y, p.z, -.5 + R(), .7 + R() * 1.5, now.wind * .6, .9 + R(), .07 + R() * .18, .2 + .14 * R(), 2.2); }
    const n = tb > .1 && tb < 1.6 ? 26 : tb >= 1.6 && tb < 6 ? 5 : 0; if (R() < n * dt * Math.min(1.6, H)) { const X = x + R() * DX, p = Ocean.surf(X, w.z[i] + .8 + R() * 2.2); spray.emit(p.x, p.y + .1, p.z, -1.2 + R() * 2, (1.2 + R() * 2.8) * Math.min(1.2, .4 + H * .4), 1.8 + R() * 1.8, .45 + R() * .6, .05 + R() * .16, .5 + R() * .35, 8.5); }
  } });
}
const render = () => renderer.render(scene, cam);

// ---- run, easing resolution down on phones that need it
let last = 0, slow = 0, frames = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw > .5 || raw <= 0) return;
  if (++frames > 40) { slow += ((raw > .027 ? 1 : 0) - slow) * .03; if (slow > .6 && ratio > .8) { ratio = Math.max(.8, ratio * .82); slow = 0; frames = 0; size(); } }
  if (raw > .045) { step(raw / 2); step(raw / 2); } else step(raw); render();
}
Ocean.train.lull = 0; for (let i = 0; i < 1500; i++) Ocean.step(.06, now); gear();        // the ocean was here before you
for (let i = 0; i < 20; i++) step(.05); rig.set = true; step(.02); $('enter').disabled = false;
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ on: G.on, x: me.x, z: me.z, mode: me.mode === 'walk' || me.mode === 'sit' ? me.mode : 'prone' }));
const start = d => { if (d?.on) { put(me, d.x, d.z, d.mode); G.on = true; G.tOn = 20; show('title', false); $('shade').classList.remove('deep'); show('bar', true); rig.set = true; } }; hot?.ready ? hot.ready(start) : start(hot?.data);
if (window.FLOW_TEST) window.FLOW = { G, step, render, Ocean, Seabed, me, her, him, kai, locals, cam, rig, In, keys, dig() { taps++; }, shift(v) { hard = v; }, tap(h) { pressed = true; holding = h; }, release() { holding = false; }, put, renderer }; else requestAnimationFrame(loop);
}
