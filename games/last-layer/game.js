// Last Layer: get the onion past three chefs and out to the garden.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LAYERS, makeOnion, shellHalf, makeChef, poseArm, poseFace, makeStation, makeObstacle, makeGarden, mesh } from './models.js';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const toward = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-rate*dt));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- tuning ----------
const LEN = 24;                 // length of each chef's counter
const RUN = 3.5, ACCEL = 26, JUMP = 5.6, GRAVITY = 15.5;
const SPAN = 2.1;               // how far a sweep reaches either side of its middle
const CHEFS = [
  { name: 'Marco, line cook', about: 'New to the kitchen and very proud of the moustache.', tip: 'Slow and easy to read. Good for learning the cuts.', windup: 1.25, lock: .72, gap: .75, width: .24, moves: ['chop', 'high', 'chop', 'low'],
    look: { jacket: '#fbf7ef', accent: '#c8392f', apron: '#e9dfcf', skin: '#e6b08c', blush: '#de8f78', hair: '#3b241c', eyes: '#5a7f4a', moustache: true, tall: .28, tilt: -.05, blade: 'knife' } },
  { name: 'Bea, the butcher', about: 'Swings a cleaver as wide as you are.', tip: 'Loves to chop. Back away early, because the blade covers more counter.', windup: 1.1, lock: .64, gap: .55, width: .32, moves: ['chop', 'chop', 'low', 'chop', 'high'],
    look: { jacket: '#38475c', accent: '#f0b440', apron: '#8d3b32', skin: '#8f5b41', blush: '#a5604b', hair: '#211714', eyes: '#4a2f20', bun: true, tall: .02, tilt: .07, hat: '#f0b440', wide: 1.12, belly: 1.12, jaw: 1.08, blade: 'cleaver' } },
  { name: 'Nick, head chef', intro: 'Final boss: Nick!', tearless: true, about: 'The final boss. Two knives, and not one tear in forty years.', tip: 'Fumes do nothing here. Save your layers and dodge.', windup: .95, lock: .56, gap: .4, width: .24, moves: ['chop', 'low', 'chop', 'high', 'high', 'low'],
    look: { jacket: '#ffffff', accent: '#2d5d53', apron: '#2f3338', skin: '#f0c4a4', blush: '#e39c86', hair: '#a9a29a', eyes: '#3f6f94', moustache: true, beard: true, tall: .42, nose: 1.25, wide: .96, blade: 'slim', twin: true } },
];
const STATIONS = [
  { floor: '#4a3b34', cabinet: '#22333d', door: '#2b404c', top: 'marble', glow: .35, food: ['#d9683f', '#f0c65a', '#b5475a'], jars: ['#d9a441', '#7e9a55', '#b4482f'] },
  { tile: '#2f6f5c', grout: '#255848', floor: '#2b2321', cabinet: '#4a2c22', door: '#5a382b', top: 'wood', glow: .6, food: ['#a8433a', '#e9b98a', '#7c2f3c'], jars: ['#e2a94a', '#f1e4c8', '#a5402f'] },
  { tile: '#2c2f36', grout: '#1d1f24', floor: '#16171a', cabinet: '#17181b', door: '#222429', top: 'steel', glow: .75, food: ['#f0c65a', '#d9683f', '#f3dfd0'], jars: ['#c89b3c', '#e9e0cf', '#8f3a35'] },
];
const OBSTACLES = [[11, 'butter'], [19, 'can'], [32, 'can'], [41, 'butter'], [55, 'can'], [65, 'butter']].map(([x, kind]) => ({ x, kind, half: kind === 'can' ? .36 : .4, h: kind === 'can' ? .57 : .42 }));
const END = LEN*3;

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6f5');
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
const camera = new THREE.PerspectiveCamera(36, 1, .1, 80);
scene.add(new THREE.HemisphereLight('#fff4e0', '#b98d6a', .75));
const sun = new THREE.DirectionalLight('#ffe9c4', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -5, near: 1, far: 30 }); scene.add(sun, sun.target);

const stations = STATIONS.map((o, i) => { const s = makeStation(i*LEN, LEN, o); scene.add(s.group); return s; });
const before = makeStation(-LEN, LEN, STATIONS[0]); scene.add(before.group);
for (const o of OBSTACLES) { const m = makeObstacle(o.kind); m.position.x = o.x; scene.add(m); }
const garden = makeGarden(END); scene.add(garden.group);
const onion = makeOnion(); scene.add(onion.root);
const chefs = CHEFS.map(c => { const m = makeChef(c.look); m.root.position.z = -1.75; scene.add(m.root); return m; });

// warnings: where the blade is about to go
const warnMat = new THREE.MeshBasicMaterial({ color: '#ff4b2e', transparent: true, opacity: 0, depthWrite: false });
const glowMat = warnMat.clone();
const strip = new THREE.Mesh(new THREE.BoxGeometry(1, .02, 1.9), warnMat), sheet = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, 1.5), glowMat), band = new THREE.Mesh(new THREE.BoxGeometry(SPAN*2, .07, 1.3), warnMat);
scene.add(strip, sheet, band);

// particles: tears, fumes, juice and dust share one pool
const POOL = 160, puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ roughness: .4 }), POOL);
puffs.frustumCulled = false; scene.add(puffs);
const bits = Array.from({ length: POOL }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, g: 0, grow: 0 }));
let nextBit = 0; const dummy = new THREE.Object3D(), tint = new THREE.Color();
function emit(x, y, z, vx, vy, vz, size, life, color, g = 9, grow = 0) {
  const b = bits[nextBit]; puffs.setColorAt(nextBit, tint.set(color)); puffs.instanceColor.needsUpdate = true; nextBit = (nextBit + 1) % POOL;
  b.p.set(x, y, z); b.v.set(vx, vy, vz); Object.assign(b, { size, life, max: life, g, grow });
}
const shells = [];

// ---------- sound (made on the spot, no files) ----------
let audio, muted = false;
try { muted = localStorage.getItem('last-layer.muted') === '1'; } catch {}
function noise(t, freq, dur, vol, type = 'bandpass', to = freq) {
  if (!audio || muted) return;
  const n = Math.ceil(audio.sampleRate*dur), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random()*2 - 1;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), at = audio.currentTime + t;
  s.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + dur); s.connect(f).connect(g).connect(audio.destination); s.start(at);
}
function tone(t, a, b, dur, vol, type = 'sine') {
  if (!audio || muted) return;
  const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(a, at); o.frequency.exponentialRampToValueAtTime(b, at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + dur); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + dur);
}
const sfx = {
  chop() { tone(0, 170, 60, .13, .5); noise(0, 2400, .06, .3, 'highpass'); }, swish() { noise(0, 700, .28, .3, 'bandpass', 3200); },
  lock() { tone(0, 1250, 1250, .07, .1, 'triangle'); }, jump() { tone(0, 280, 560, .13, .16); }, hit() { noise(0, 1500, .2, .5, 'lowpass', 300); tone(0, 420, 110, .25, .25, 'sawtooth'); },
  shave() { tone(0, 880, 1320, .1, .1, 'triangle'); }, fumes() { noise(0, 400, .7, .35, 'lowpass', 1400); }, sob() { tone(0, 620, 430, .3, .13, 'triangle'); tone(.34, 580, 390, .35, .13, 'triangle'); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(i*.12, f, f, .3, .2, 'triangle')); }, lose() { [392, 330, 262].forEach((f, i) => tone(i*.18, f, f*.95, .3, .2, 'triangle')); },
};

// ---------- game state ----------
const keys = { left: false, right: false, duck: false, jump: false };
let G, mode = 'menu', shake = 0, clock = 0;    // mode: menu | play | paused | done
function reset() {
  G = { x: 1.2, y: 0, vx: 0, vy: 0, grounded: true, duck: 0, layers: 5, safe: 1.5, time: 0, fumes: 0, jumpBuffer: 0, freeze: 0, stage: 0, won: 0, result: null,
    chef: { x: 1.2, move: 0, state: 'wait', t: 1.6, cry: 0, attack: null, blink: 2 }, seen: {} };
  onion.skin.color.set(LAYERS[0]); onion.root.visible = true; onion.root.rotation.z = 0;
  for (const s of shells.splice(0)) scene.remove(s.m);
  for (const b of bits) b.life = 0;
  chefs.forEach((c, i) => { c.root.position.x = i*LEN + (i ? 5 : 1.2); });
  drawPips();
}
const size = () => .72 + .07*(G.layers - 1);       // the onion gets smaller with every layer it loses
const floorAt = x => { for (const o of OBSTACLES) if (Math.abs(x - o.x) < o.half + .16) return o.h; return 0; };

function jump() { if (mode === 'play') G.jumpBuffer = .13; }
function releaseFumes() {
  if (mode !== 'play' || G.fumes < 1 || G.won) return;
  const tearless = CHEFS[G.stage].tearless;
  G.fumes = 0; sfx.fumes();
  if (tearless) say('Nick never cries!', 1.6);
  else { G.chef.cry = 5; setTimeout(sfx.sob, 500); }
  const cx = chefs[G.stage].root.position.x;
  for (let i = 0; i < 34; i++) { const k = .8 + Math.random()*.5; emit(G.x + (Math.random() - .5)*.5, G.y + .8, (Math.random() - .5)*.4, (cx - G.x)*k + (Math.random() - .5), 2.1*k + Math.random()*.6, -1.5*k, .08, 1 + Math.random()*.5, i % 2 ? '#b9dd78' : '#dcefa8', -.2, .22); }
}

function loseLayer(sweep) {
  if (G.safe > 0 || G.won) return false;
  const old = LAYERS[5 - G.layers], s = size();
  G.layers--; G.safe = 1.3; G.freeze = calm ? 0 : .07; G.fumes = Math.min(1, G.fumes + .34); shake = calm ? 0 : .22; sfx.hit(); drawPips();
  for (const side of [-1, 1]) {
    const m = shellHalf(old); m.scale.setScalar(s*1.04); m.position.set(G.x, G.y + .08, 0); m.rotation.y = side > 0 ? 0 : Math.PI; scene.add(m);
    shells.push({ m, v: new THREE.Vector3(side*(1.4 + Math.random()), 3 + Math.random(), 1.2 + Math.random()), r: new THREE.Vector3(Math.random()*5, 2, side*-6), t: 2 });
  }
  for (let i = 0; i < 14; i++) emit(G.x, G.y + .4, .2, (Math.random() - .5)*5, 1.5 + Math.random()*3, Math.random()*2.5, .035 + Math.random()*.03, .7, i % 2 ? old : '#fff6e0');
  if (G.layers > 0) onion.skin.color.set(LAYERS[5 - G.layers]);
  else { onion.root.visible = false; finish(false); }
  return true;
}
function closeShave() { G.fumes = Math.min(1, G.fumes + .2); G.shaves = (G.shaves || 0) + 1; sfx.shave(); if (G.fumes >= 1 && !G.seen.fumes && !CHEFS[G.stage].tearless) { G.seen.fumes = true; say(coarse ? 'Tap Fumes!' : 'Press E for fumes!', 1.6); } }

let hintTime = 0;
function say(text, seconds = 1) { $('hint').textContent = text; hintTime = seconds; }

// ---------- the chef's turn ----------
function startAttack(c, conf) {
  let kind = conf.moves[c.move++ % conf.moves.length];
  // sweeps would clip through things on the counter, so near those it's always a chop
  if (kind !== 'chop' && OBSTACLES.some(o => Math.abs(o.x - G.x) < SPAN + 1.6)) kind = 'chop';
  const slow = c.cry > 0 ? 1.35 : 1;
  c.attack = { kind, aim: G.x, miss: c.cry > 0 ? (Math.random() < .5 ? -1 : 1)*(1.3 + Math.random()*.8) : 0, side: Math.random() < .5 ? -1 : 1, windup: conf.windup*slow, lock: conf.lock*slow, locked: false, done: false, near: false,
    arm: conf.look.twin ? c.move % 2 : 1, h: kind === 'high' ? .74 : .2 };
  c.state = 'windup'; c.t = c.attack.windup;
  if (G.stage === 0 && (G.seen[kind] || 0) < 2) { G.seen[kind] = (G.seen[kind] || 0) + 1; say({ chop: 'Stop or back up!', high: 'Duck!', low: 'Jump!' }[kind], 1.1); }
}
function chefThink(dt) {
  const c = G.chef, conf = CHEFS[G.stage], a = c.attack;
  c.cry = Math.max(0, c.cry - dt); c.t -= dt;
  const lo = G.stage*LEN + .9, hi = (G.stage + 1)*LEN - (G.stage === 2 ? 1.8 : .9);   // Nick stays clear of the garden wall
  c.x = clamp(toward(c.x, a && a.locked ? a.aim - (a.kind === 'chop' ? (a.arm ? .6 : -.6) : 0) : G.x + .35, 4.5, dt), lo, hi);
  if (c.state === 'wait') { if (c.t <= 0 && !G.won) startAttack(c, conf); }
  else if (c.state === 'windup') {
    if (!a.locked) {
      a.aim = clamp(G.x + G.vx*Math.min(c.t, a.kind === 'chop' ? a.lock : .5) + a.miss, G.stage*LEN + .2, (G.stage + 1)*LEN + .4);
      if (c.t <= a.lock) { a.locked = true; sfx.lock(); }
    }
    if (c.t <= 0) { c.state = 'strike'; c.t = a.kind === 'chop' ? .09 : .32; a.total = c.t; if (a.kind !== 'chop') sfx.swish(); }
  } else if (c.state === 'strike') {
    const k = clamp(1 - c.t/a.total, 0, 1), s = size(), r = .34*s;
    if (a.kind === 'chop') {
      if (c.t <= 0) {
        const d = Math.abs(G.x - a.aim); sfx.chop(); if (!calm) shake = Math.max(shake, .07);
        for (let i = 0; i < 6; i++) emit(a.aim + (Math.random() - .5)*.3, .05, .5, (Math.random() - .5)*2, 1 + Math.random(), Math.random(), .025, .4, '#fff3dc');
        if (d < conf.width + r) loseLayer(); else if (d < conf.width + r + .8) closeShave();
      }
    } else {
      const bx = a.aim + a.side*lerp(-SPAN, SPAN, k);
      if (!a.done && Math.abs(bx - G.x) < r + .22) {
        a.near = true;
        const top = G.y + s*(G.duck > .5 ? .5 : 1.02), bottom = G.y;
        if (a.kind === 'high' ? top > a.h - .06 && bottom < a.h + .1 : bottom < a.h + .06) { a.done = true; loseLayer(); }
      }
    }
    if (c.t <= 0) { if (a.near && !a.done) closeShave(); c.state = 'recover'; c.t = .24; }
  } else if (c.t <= 0) { c.state = 'wait'; c.t = conf.gap*(c.cry > 0 ? 1.5 : 1); c.attack = null; }
}

// ---------- one tick ----------
function step(dt) {
  if (G.freeze > 0) { G.freeze -= dt; return; }
  if (!G.won) G.time += dt;
  G.safe = Math.max(0, G.safe - dt); G.jumpBuffer -= dt;
  const want = G.won ? 1 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0), ducking = keys.duck && !G.won;
  const goal = want*RUN*(ducking && G.grounded ? .42 : 1);
  G.vx += clamp(goal - G.vx, -ACCEL*dt, ACCEL*dt);
  G.duck = toward(G.duck, ducking ? 1 : 0, 26, dt);
  if (G.jumpBuffer > 0 && G.grounded) { G.vy = JUMP; G.grounded = false; G.jumpBuffer = 0; sfx.jump(); }
  let nx = Math.max(.4, G.x + G.vx*dt);
  if (floorAt(nx) > G.y + .06 && floorAt(nx) > floorAt(G.x)) { nx = G.x; G.vx = 0; }
  G.x = nx;
  const ground = G.x > END + .1 ? -.32 : floorAt(G.x);
  if (G.grounded && G.y > ground + .02) G.grounded = false;
  if (!G.grounded) {
    G.vy -= GRAVITY*(ducking && G.vy < 2 ? 1.7 : 1)*dt; G.y += G.vy*dt;
    if (G.y <= ground && G.vy <= 0) { G.y = ground; G.vy = 0; G.grounded = true; for (let i = 0; i < 4; i++) emit(G.x, G.y + .04, .2, (Math.random() - .5)*2, .5, .4, .03, .35, '#fff3dc'); }
  }
  const stage = Math.min(2, Math.floor(G.x/LEN));
  if (stage > G.stage) { G.stage = stage; G.chef = { x: chefs[stage].root.position.x, move: 0, state: 'wait', t: 1.2, cry: 0, attack: null, blink: 1 }; say(CHEFS[stage].intro || CHEFS[stage].name, 1.6); }
  if (!G.won && G.x >= END - .35) { G.won = .001; G.vy = 6.4; G.grounded = false; G.chef.state = 'wait'; G.chef.attack = null; sfx.win(); }
  if (G.won) { G.won += dt; if (G.x >= END + 4.6) { G.x = END + 4.6; G.vx = 0; } if (G.won > 2.3 && !G.result) finish(true); }
  if (!G.result) chefThink(dt);
}

function animate(dt) {
  clock += dt; const c = G.chef, a = c.attack, s = size();
  if (mode === 'menu') {                           // at home the onion trots over to whoever is being introduced
    const to = chefs[view] ? chefs[view].root.position.x + (aspect > 1.15 ? 1.15 : .75) : HOME_X;
    G.vx = clamp((to - G.x)*4, -RUN, RUN); G.x += G.vx*dt;
  }
  onion.body.rotation.y = toward(onion.body.rotation.y, mode === 'menu' && chefs[view] ? -.62 : .62, 9, dt);
  // onion
  const o = onion, run = Math.abs(G.vx)/RUN, stride = Math.sin(G.x*7.5);
  o.root.position.set(G.x, G.y, 0);
  const stretch = G.grounded ? 1 + Math.sin(clock*4)*.012 : clamp(1 + G.vy*.03, .88, 1.16), tall = stretch*lerp(1, .47, G.duck);
  o.body.scale.set(s/Math.sqrt(tall), s*tall, s/Math.sqrt(tall));
  o.body.position.y = G.grounded ? Math.abs(stride)*.07*run : 0; o.body.rotation.z = -G.vx*.045 + stride*.05*run;
  o.body.visible = !(G.safe > 0 && G.time > 1.5 && Math.floor(G.safe*14) % 2);
  o.feet.forEach((f, i) => { const p = stride*(i ? 1 : -1)*run; f.position.z = .05 + p*.16; f.position.y = .06 + Math.max(0, p)*.09; });
  const scared = a ? 1 : 0;
  for (const e of o.eyes) { e.pupil.position.x = toward(e.pupil.position.x, a ? clamp((a.aim - G.x)*.03, -.035, .035) : .025, 12, dt); e.pupil.position.y = toward(e.pupil.position.y, scared*.035, 12, dt); e.brow.rotation.z = Math.PI/2 + e.s*(G.won ? -.1 : scared*.75 - .35); e.e.scale.y = Math.sin(clock*1.7) > .994 ? .12 : 1; }
  o.mouth.scale.set(G.won ? .09 : .05, G.won ? .055 : .025 + scared*.035, .025);

  // chefs
  chefs.forEach((m, i) => {
    const active = i === G.stage && mode !== 'menu', cry = active ? c.cry : 0;
    if (active) m.root.position.x = c.x;
    m.root.visible = Math.abs(m.root.position.x - camX) < 14;
    if (!m.root.visible) return;
    const at = active && !G.won ? a : null, lean = at ? clamp((at.aim - m.root.position.x)*.12, -.22, .22) : 0, breathe = Math.sin(clock*2 + i)*.012, sob = cry > 0 ? Math.sin(clock*17)*.03 : 0;
    m.torso.rotation.z = toward(m.torso.rotation.z, -lean, 9, dt); m.torso.rotation.x = toward(m.torso.rotation.x, at ? (c.state === 'windup' ? .02 : .2) : .06, 12, dt);
    m.torso.position.y = breathe + sob;
    for (const arm of m.arms) {
      const mine = at && m.arms[at.arm] === arm; let px, py, pz = 1.0, pitch, roll = 0, rate = 13;
      if (mine) {
        const ax = at.aim - m.root.position.x;
        if (at.kind === 'chop') {
          px = ax; py = 1.95; pitch = -.75;
          if (c.state === 'strike') { const k = clamp(1 - c.t/at.total, 0, 1); py = lerp(1.95, .3, k*k); pitch = lerp(-.75, 0, k); rate = 1e3; }
          if (c.state === 'recover') { py = .3; pitch = 0; rate = 1e3; }
        } else {
          pitch = 0; roll = at.side*1.4; py = at.h; let k = c.state === 'windup' ? 0 : c.state === 'strike' ? clamp(1 - c.t/at.total, 0, 1) : 1;
          px = ax + at.side*lerp(-SPAN, SPAN, k); if (c.state !== 'windup') rate = 1e3;
        }
      } else if (cry > 0) { px = arm.s*(arm.armed ? .95 : .36); py = arm.armed ? .75 : 2.35; pz = arm.armed ? .8 : .62; pitch = arm.armed ? .2 : -1.3; }   // wiping their eyes
      else { px = arm.s*.98; py = .62 + Math.sin(clock*2.4 + arm.s)*.04; pz = .72; pitch = arm.armed ? -.55 : .25; }
      arm.pos.x = toward(arm.pos.x, px, rate, dt); arm.pos.y = toward(arm.pos.y, py, rate, dt); arm.pos.z = toward(arm.pos.z, pz, rate, dt);
      arm.pitch = toward(arm.pitch, pitch, rate, dt); arm.roll = toward(arm.roll, roll, 13, dt);
      arm.hand.rotation.set(arm.pitch, 0, arm.roll, 'ZXY'); poseArm(m, arm);
    }
    const dx = G.x - m.root.position.x; m.head.rotation.y = toward(m.head.rotation.y, clamp(dx*.2, -.6, .6), 6, dt); m.head.rotation.x = toward(m.head.rotation.x, cry > 0 ? -.12 : .3, 6, dt); m.head.rotation.z = cry > 0 ? Math.sin(clock*9)*.07 : toward(m.head.rotation.z, lean*.5, 6, dt);
    const blink = Math.sin(clock*1.3 + i*2) > .992 ? 1 : 0;
    m.mood ||= { anger: .3, shut: 0, open: 0 };
    m.mood.anger = toward(m.mood.anger, cry > 0 ? 0 : at ? 1 : .35, 9, dt); m.mood.shut = toward(m.mood.shut, cry > 0 ? .8 : 0, 9, dt); m.mood.open = toward(m.mood.open, cry > 0 ? .9 : at && c.state !== 'windup' ? 1 : .1, 14, dt);
    poseFace(m, { x: clamp(dx*.18, -.4, .4), y: -.3 }, { ...m.mood, shut: Math.max(blink, m.mood.shut) });
    if (cry > 0 && Math.random() < dt*36) { const sd = Math.random() < .5 ? -1 : 1; emit(m.root.position.x + sd*.2, 2.52, m.root.position.z + .5, sd*(1 + Math.random()), 1 + Math.random(), .8 + Math.random()*.6, .045, .9, '#8fd3f7', 7); }
  });

  // warnings
  const warn = a && c.state !== 'recover' ? (a.locked ? 1 : .45 + .15*Math.sin(clock*14)) : 0, chop = a && a.kind === 'chop';
  strip.visible = sheet.visible = !!(warn && chop); band.visible = !!(warn && a && !chop);
  if (chop) { const w = CHEFS[G.stage].width*2; strip.scale.x = sheet.scale.x = w; strip.position.set(a.aim, floorAt(a.aim) + .02, 0); sheet.position.set(a.aim, .95, 0); }
  else if (a) band.position.set(a.aim, a.h, .1);
  warnMat.opacity = warn*.6; glowMat.opacity = warn*.16; warnMat.color.set(a && a.locked ? '#ff2a12' : '#ff9a2e'); glowMat.color.copy(warnMat.color);

  bits.forEach((b, i) => {
    if (b.life > 0) { b.life -= dt; b.v.y -= b.g*dt; b.p.addScaledVector(b.v, dt); }
    const k = Math.max(0, b.life/b.max); dummy.position.copy(b.p); dummy.scale.setScalar(b.life > 0 ? (b.size + b.grow*(1 - k))*Math.min(1, k*3) : 0); dummy.updateMatrix(); puffs.setMatrixAt(i, dummy.matrix);
  });
  puffs.instanceMatrix.needsUpdate = true;
  for (let i = shells.length; i--;) { const h = shells[i]; h.t -= dt; h.v.y -= 11*dt; h.m.position.addScaledVector(h.v, dt); h.m.rotation.x += h.r.x*dt; h.m.rotation.z += h.r.z*dt; if (h.t <= 0) { scene.remove(h.m); h.m.material.dispose(); shells.splice(i, 1); } }
  for (const st of stations) for (const f of st.flames) f.scale.y = 1 + Math.sin(clock*22 + f.id)*.25;
  if (camX > END - 12) garden.tick(clock);
  garden.group.visible = camX > END - 13;
  hintTime -= dt; if (hintTime <= 0 && $('hint').textContent) $('hint').textContent = '';
  shake = Math.max(0, shake - dt*.9);
}

const HOME_X = 7.3; let view = 'main', camX = HOME_X, camUp = 1.5, camDist = 9, aspect = 1;
const homeGap = () => aspect > 1.15 ? 3.6 : 3.3;
function placeCamera(dt) {
  const menu = mode === 'menu', wide = aspect > 1.15, half = Math.tan(THREE.MathUtils.degToRad(18));
  let dist = Math.max(8.6, 6.0/(Math.tan(THREE.MathUtils.degToRad(18))*aspect*2)*1.05);
  let goal = G.x + (wide ? .9 : .35), look = aspect < .8 ? 1.05 : 1.5;
  if (menu) {
    const c = chefs[view];
    if (c) { goal = c.root.position.x - (wide ? 1.5 : 0); dist = Math.max(7.8, 3.7/(2*half*aspect)); look = wide ? 1.85 : 1.5 - dist*.13; }
    else { goal = HOME_X - (view === 'how' && wide ? 2.4 : 0); dist = Math.max(aspect > 1.5 ? 10.6 : 13, (homeGap()*2 + 3)/(2*half*aspect) - 1.75); look = wide ? 2.35 : aspect > .6 ? 2.3 : 1.6; }
  }
  if (calm && menu) dt = Infinity;
  const glide = (a, b) => dt === Infinity ? b : toward(a, b, 5, dt);
  camX = glide(camX, goal); camUp = glide(camUp, look); camDist = glide(camDist, dist);
  const jx = (Math.random() - .5)*shake, jy = (Math.random() - .5)*shake;
  camera.position.set(camX + jx, 2.55 + jy, camDist); camera.lookAt(camX + jx*.5, camUp, -.6);
  sun.position.set(camX + 4.5, 8.5, 6.5); sun.target.position.set(camX, .3, -.8);
}

// ---------- screens ----------
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.querySelectorAll('#keys dt').forEach((d, i) => { d.textContent = ['◀ ▶', 'Jump', 'Duck', 'Fumes'][i]; });
if (coarse) document.querySelector('#keys div:last-child dd').textContent = 'Make the chef cry';
function drawPips() { $('pips').innerHTML = LAYERS.map((c, i) => `<i style="background:${c}"${i < 5 - G.layers ? ' class="gone"' : ''}></i>`).join(''); }
function drawHud() {
  $('time').textContent = G.time.toFixed(1); $('progress').style.width = clamp(G.x/END*100, 0, 100) + '%'; $('chef-name').textContent = CHEFS[G.stage].name;
  $('fumes').style.transform = `scaleX(${G.fumes})`; $('cry').classList.toggle('full', G.fumes >= 1 && !CHEFS[G.stage].tearless);
  $('cry').lastElementChild.textContent = CHEFS[G.stage].tearless ? "Won't work on Nick" : G.fumes < 1 ? 'Fumes' : coarse ? 'Fumes ready!' : 'Fumes ready! (E)';
}
function setMode(m) {
  mode = m; const playing = m === 'play';
  const home = m === 'menu', focus = home ? 'start' : 'play';
  $('home').hidden = !home; $('how').hidden = $('chef-card').hidden = true; if (home) { view = 'main'; $('home-best').innerHTML = ''; if (bestText()) $('home-best').append(Object.assign(document.createElement('span'), { textContent: bestText() })); }
  $('menu').hidden = playing || home; $('hud').hidden = home; $('cry').hidden = !playing; $('touch').hidden = !(playing && coarse); $('pause').hidden = !playing;
  if (!playing) { for (const k in keys) keys[k] = false; document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on')); $(focus).focus({ preventScroll: true }); }
}
// ---------- home screen ----------
function goHome() {
  reset(); $('hint').textContent = ''; G.x = HOME_X;
  chefs.forEach((c, i) => { c.root.position.x = HOME_X + [-1, 1, 0][i]*homeGap(); });   // Nick stands in the middle
  setMode('menu');
}
function show(v) {                                 // v: 'main', 'how' or a chef's number
  view = v; const chef = CHEFS[v];
  $('home').hidden = v !== 'main'; $('how').hidden = v !== 'how'; $('chef-card').hidden = !chef;
  if (chef) { $('card-name').textContent = chef.name; $('card-text').textContent = chef.about; $('card-tip').textContent = chef.tip; $('next-chef').hidden = v === CHEFS.length - 1; }
  const f = v === 'main' ? $('start') : v === 'how' ? $('how').querySelector('button') : $('next-chef').hidden ? $('chef-card').querySelector('.home') : $('next-chef');
  f.focus({ preventScroll: true });
}
function play() {
  audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  if (mode === 'paused') return setMode('play');
  reset(); setMode('play'); document.activeElement?.blur(); say(CHEFS[0].name, 1.4);
}
function pause() { if (mode !== 'play' || G.result) return; $('menu-title').textContent = 'Paused'; $('menu-text').textContent = 'The chef is waiting.'; $('best').textContent = ''; $('play').textContent = 'Keep going'; setMode('paused'); }

// ---------- progress, saved to the player's account ----------
let Account = null, saved = null, canSave = false;
const bestText = () => saved?.best ? `Your best: ${saved.best.layers} of 5 layers in ${saved.best.time.toFixed(1)} s` : '';
const loading = (async () => {
  try { Account = await import('../../js/account.js'); saved = await Account.load('last-layer'); canSave = true; }
  catch (err) { console.warn('Progress is not being saved', err); }
  if (mode === 'menu' && view === 'main') setMode('menu');
})();
async function record(won) {
  const run = { layers: G.layers, time: Math.round(G.time*10)/10 };
  await loading;
  const b = saved?.best, better = won && (!b || run.layers > b.layers || (run.layers === b.layers && run.time < b.time));
  saved = { best: better ? run : b || null, runs: (saved?.runs || 0) + 1, wins: (saved?.wins || 0) + (won ? 1 : 0) };
  let note = better ? 'New best! ' : ''; note += bestText();
  if (canSave) try { await Account.save('last-layer', saved); } catch (err) { console.warn(err); note += " (couldn't save online)"; }
  if (mode === 'done') $('best').textContent = note;
}
function finish(won) {
  if (G.result) return;
  G.result = won ? 'won' : 'lost'; if (!won) sfx.lose();
  const run = G; record(won);
  setTimeout(() => {
    if (G !== run) return;
    $('menu-title').textContent = won ? (G.layers === 5 ? 'Not a scratch!' : 'You made it!') : 'Diced!';
    $('menu-text').textContent = won ? `You reached the garden with ${G.layers} of 5 layers in ${G.time.toFixed(1)} seconds.` : `${CHEFS[G.stage].name}, got your last layer. You were ${Math.floor(G.x/END*100)}% of the way to the garden.`;
    $('play').textContent = 'Play again'; setMode('done');
  }, won ? 300 : 900);
}

// ---------- input ----------
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'duck', KeyS: 'duck', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) mode === 'menu' ? show('main') : mode === 'paused' ? play() : pause(); return; }
  if (mode !== 'play') return;
  const k = KEYS[e.code]; if (k) { e.preventDefault(); if (k === 'jump' && !e.repeat) jump(); keys[k] = true; }
  if (e.code === 'KeyE' && !e.repeat) releaseFumes();
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) { keys[k] = false; if (mode === 'play') e.preventDefault(); } });
for (const b of document.querySelectorAll('#touch button')) {
  const set = on => { keys[b.dataset.key] = on; b.classList.toggle('on', on); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); if (b.dataset.key === 'jump') jump(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => set(false));
}
addEventListener('contextmenu', e => { if (e.target.closest('#touch')) e.preventDefault(); });
$('cry').addEventListener('click', e => { releaseFumes(); e.currentTarget.blur(); });
$('play').addEventListener('click', play); $('start').addEventListener('click', play);
$('show-how').addEventListener('click', () => show('how')); $('show-chefs').addEventListener('click', () => show(0)); $('next-chef').addEventListener('click', () => show(view + 1));
for (const b of document.querySelectorAll('.home')) b.addEventListener('click', () => mode === 'menu' ? show('main') : goHome());
 $('pause').addEventListener('click', pause);
const drawMute = () => { $('mute').textContent = muted ? 'Sound off' : 'Sound on'; };
$('mute').addEventListener('click', e => { muted = !muted; try { localStorage.setItem('last-layer.muted', muted ? '1' : '0'); } catch {} drawMute(); e.currentTarget.blur(); }); drawMute();
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function resize() {
  aspect = innerWidth/innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = aspect; camera.updateProjectionMatrix(); placeCamera(Infinity);
}
addEventListener('resize', () => { resize(); if (mode === 'menu') chefs.forEach((c, i) => { c.root.position.x = HOME_X + [-1, 1, 0][i]*homeGap(); }); });
reset(); resize(); goHome(); resize();

const TICK = 1/120; let last = performance.now(), owed = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last)/1000); last = now;
  if (mode === 'play') { owed += dt; while (owed >= TICK) { step(TICK); owed -= TICK; } drawHud(); }
  if (mode !== 'paused') { animate(dt); placeCamera(dt); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing on this computer only: lets a script play the game faster than real time
if (location.hostname === 'localhost' && location.search.includes('test')) {
  removeEventListener('blur', pause);
  window.T = { get G() { return G; }, get mode() { return mode; }, keys, step, animate, placeCamera, jump, releaseFumes, play, setMode, goHome, show, chefs, camera, END, OBSTACLES, drawHud, render: () => renderer.render(scene, camera), THREE, scene, renderer, hold() { mode = 'hold'; } };
}
