// Everything you can see that has a shape of its own: the onion, the chefs and the kitchen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (color, roughness = .7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export function mesh(geo, material, pos = [0, 0, 0], parent, scale) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const ball = new THREE.SphereGeometry(1, 28, 20);
const box = (w, h, d, r = .04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w/2, h/2, d/2));
const smoothProfile = (pts, n = 40) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => new THREE.Vector2(Math.max(0, p.x), p.y));
const tube = (pts, r, parent, material) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 20, r, 10), material, [0, 0, 0], parent);

function canvasTexture(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  return t;
}

// ---------- onion ----------
// outermost first: papery skin, then the rings underneath
export const LAYERS = ['#c9772b', '#9b2f6a', '#c65f98', '#e9b3cf', '#eef0c4'];
const BULB = smoothProfile([[0, 0], [.17, .01], [.34, .09], [.45, .24], [.47, .4], [.42, .56], [.3, .7], [.16, .8], [.08, .89], [.05, .98], [0, 1]]);
const streaks = canvasTexture(512, 64, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,20,30,${.04 + Math.random()*.16})`; g.fillRect(Math.random()*w, 0, 1 + Math.random()*4, h); }
});
const bulbGeo = new THREE.LatheGeometry(BULB, 48);
const halfGeo = new THREE.LatheGeometry(BULB, 24, 0, Math.PI);
export const shellHalf = color => mesh(halfGeo, mat(color, .5, { side: THREE.DoubleSide, map: streaks }));

export function makeOnion() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.rotation.y = .62;              // three-quarter view: facing where it runs, but the player sees its face
  const skin = mat(LAYERS[0], .38, { map: streaks });
  mesh(bulbGeo, skin, [0, .08, 0], body);
  const green = mat('#6fa545', .6);
  for (const [x, z, l] of [[-.09, 0, .3], [.02, .05, .4], [.1, -.03, .27]]) tube([[0, .98, 0], [x*.6, .98 + l*.6, z*.6], [x*1.9, .98 + l, z*1.9]], .032, body, green);
  const white = mat('#fffdf6', .25), black = mat('#1c1018', .2), eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s*.155, .5, .4); body.add(e);
    mesh(ball, white, [0, 0, 0], e, [.115, .14, .07]);
    const pupil = mesh(ball, black, [.02, 0, .052], e, [.06, .078, .03]);
    mesh(ball, white, [.045, .03, .077], e, [.018, .02, .01]);
    const brow = mesh(new THREE.CapsuleGeometry(.018, .1, 4, 8), black, [0, .19, .02], e); brow.rotation.z = Math.PI/2 - s*.3;
    eyes.push({ e, pupil, brow, s });
  }
  const mouth = mesh(ball, mat('#5b1030', .5), [0, .3, .435], body, [.055, .035, .025]);
  const feet = [-1, 1].map(s => mesh(ball, mat('#7a3d22', .6), [s*.17, .06, .05], body, [.12, .075, .17]));
  return { root, body, skin, eyes, mouth, feet };
}

// ---------- chefs ----------
const TORSO = smoothProfile([[.7, -1.5], [.72, -.8], [.78, -.1], [.8, .55], [.79, 1.05], [.72, 1.42], [.5, 1.7], [.24, 1.84], [.2, 1.98]], 48);
const torsoR = y => { for (let i = 1; i < TORSO.length; i++) if (TORSO[i].y >= y) return TORSO[i].x; return .2; };

function toque(cloth, tall) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(.475, .455, .26, 40), cloth, [0, .13, 0], g);
  const geo = new THREE.LatheGeometry(smoothProfile([[.46, .2], [.5, .3], [.6, .42 + tall*.4], [.66, .55 + tall*.8], [.58, .7 + tall], [.3, .77 + tall], [0, .78 + tall]], 26), 96);
  const p = geo.attributes.position;                  // gather the cloth into pleats
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .045*Math.cos(a*15)*Math.min(1, Math.hypot(p.getX(i), p.getZ(i))/.4);
    p.setX(i, p.getX(i)*k); p.setZ(i, p.getZ(i)*k);
  }
  geo.computeVertexNormals();
  mesh(geo, cloth, [0, 0, 0], g);
  return g;
}

function makeBlade(kind) {
  const g = new THREE.Group(), steel = mat('#dfe6ea', .16, { metalness: .9 }), wood = mat('#4a2a1c', .45);
  mesh(box(.085, .13, .46, .04), wood, [0, 0, 0], g);
  for (const z of [-.12, .05]) mesh(new THREE.CylinderGeometry(.018, .018, .092, 10), steel, [0, 0, z], g).rotation.z = Math.PI/2;
  const s = new THREE.Shape();                        // drawn in (length, height); the edge is at the bottom
  if (kind === 'cleaver') { s.moveTo(.22, .1); s.lineTo(1.22, .14); s.lineTo(1.25, -.36); s.quadraticCurveTo(.75, -.42, .3, -.36); s.lineTo(.27, -.07); s.lineTo(.22, -.06); }
  else if (kind === 'slim') { s.moveTo(.22, .07); s.quadraticCurveTo(1.0, .09, 1.6, -.07); s.quadraticCurveTo(1.0, -.18, .3, -.16); s.lineTo(.27, -.05); s.lineTo(.22, -.05); }
  else { s.moveTo(.22, .09); s.quadraticCurveTo(1.0, .1, 1.45, -.13); s.quadraticCurveTo(1.0, -.27, .3, -.25); s.lineTo(.27, -.06); s.lineTo(.22, -.06); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelSize: .012, bevelThickness: .008, bevelSegments: 2, curveSegments: 16 });
  geo.translate(0, 0, -.011); geo.rotateY(-Math.PI/2);   // length along +z
  mesh(geo, steel, [0, 0, 0], g);
  return g;
}

export function makeChef(o) {
  const root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.add(torso);
  const cloth = mat(o.jacket, .85), skin = mat(o.skin, .55), hair = mat(o.hair, .8), accent = mat(o.accent, .7), dark = mat('#241a20', .4);
  const depth = .74 * (o.belly || 1), front = (x, y) => depth*Math.sqrt(Math.max(0, torsoR(y)**2 - x*x));
  mesh(new THREE.LatheGeometry(TORSO, 56), cloth, [0, 0, 0], torso, [o.wide || 1, 1, depth]);
  // double-breasted jacket: overlapping front, piping and two rows of buttons
  const w = o.wide || 1, seam = [];
  for (let y = -.4; y <= 1.55; y += .15) { const x = .3 - Math.max(0, y - 1.1)*.5; seam.push([x*w, y, front(x, y) + .008]); }
  tube(seam, .013, torso, accent);
  for (const s of [-1, 1]) for (const y of [.62, .9, 1.18]) mesh(ball, accent, [s*.2*w, y, front(.2, y) + .012], torso, [.042, .042, .025]);
  // apron, tied at the waist
  const apron = TORSO.filter(p => p.y < .42).map(p => new THREE.Vector2(p.x + .025, p.y));
  mesh(new THREE.LatheGeometry(apron, 40, -1.25, 2.5), mat(o.apron, .9, { side: THREE.DoubleSide }), [0, 0, 0], torso, [w, 1, depth]);
  const tie = mesh(new THREE.TorusGeometry(torsoR(.42) + .02, .035, 10, 60), accent, [0, .41, 0], torso, [w, depth, 1]); tie.rotation.x = Math.PI/2;
  // neckerchief
  const scarf = mesh(new THREE.TorusGeometry(.25, .085, 12, 32), accent, [0, 1.88, .02], torso, [1, 1, 1]); scarf.rotation.x = Math.PI/2;
  mesh(ball, accent, [0, 1.8, .31], torso, [.085, .075, .06]);
  for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(.085, .27, 4), accent, [s*.075, 1.65, .4], torso, [1, 1, .35]); t.rotation.set(-.3, 0, s*.3); }

  // head
  head.position.set(0, 2.46, .04); torso.add(head);
  mesh(new THREE.CylinderGeometry(.19, .22, .4, 20), skin, [0, -.44, -.02], head);
  mesh(ball, skin, [0, .06, 0], head, [.44, .5, .44]);
  mesh(ball, skin, [0, -.2, .05], head, [.35*(o.jaw || 1), .31, .36]);
  mesh(ball, hair, [0, .1, -.07], head, [.462, .46, .42]);
  for (const s of [-1, 1]) {
    mesh(ball, skin, [s*.445, .0, -.02], head, [.075, .125, .09]);
    mesh(ball, mat(o.blush, .7), [s*.25, -.12, .335], head, [.1, .07, .05]);
    mesh(ball, skin, [s*.075, -.09, .455], head, [.055, .05, .06]);
  }
  mesh(ball, skin, [0, -.055, .47], head, [.09*(o.nose || 1), .1, .12*(o.nose || 1)]);
  const lidGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI*2, 0, Math.PI/2), eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s*.165, .09, .37); head.add(e);
    mesh(ball, mat('#fffdf8', .2), [0, 0, 0], e, [.105, .11, .085]);
    const iris = new THREE.Group(); e.add(iris);
    mesh(ball, mat(o.eyes, .3), [0, 0, .068], iris, [.052, .055, .025]);
    mesh(ball, dark, [0, 0, .083], iris, [.029, .031, .016]);
    mesh(ball, mat('#ffffff', .1), [.02, .022, .096], iris, [.01, .01, .006]);
    const lid = mesh(lidGeo, skin, [0, 0, 0], e, [.117, .122, .1]);
    const low = mesh(lidGeo, skin, [0, 0, 0], e, [.115, .12, .098]);
    const brow = mesh(new THREE.CapsuleGeometry(.03, .15, 6, 10), hair, [0, .185, .055], e);
    eyes.push({ iris, lid, low, brow, s });
  }
  const mouth = mesh(ball, mat('#5a1a22', .5), [0, -.3, .365], head, [.1, .03, .04]);
  if (o.moustache) for (const s of [-1, 1]) tube([[0, -.185, .46], [s*.12, -.215, .455], [s*.23, -.2, .4], [s*.33, -.1, .33]], .042, head, hair);
  if (o.beard) { mesh(ball, hair, [0, -.31, .06], head, [.35, .25, .345]); }
  if (o.bun) { mesh(ball, hair, [0, .02, -.46], head, [.2, .2, .18]); }
  const hat = toque(o.hat ? mat(o.hat, .85) : cloth, o.tall); hat.position.set(0, .34, -.03); hat.rotation.x = -.09; hat.rotation.z = o.tilt || 0; head.add(hat);

  // arms are re-aimed every frame, so they are built one unit long and stretched into place
  const arms = [-1, 1].map(s => {
    const hand = new THREE.Group(); root.add(hand);
    const upper = mesh(new THREE.CylinderGeometry(.2, .165, 1, 20), cloth, [0, 0, 0], root), fore = mesh(new THREE.CylinderGeometry(.165, .13, 1, 20), cloth, [0, 0, 0], root);
    const shoulder = mesh(ball, cloth, [0, 0, 0], root, [.23, .23, .23]), elbow = mesh(ball, cloth, [0, 0, 0], root, [.168, .168, .168]);
    const cuff = mesh(new THREE.CylinderGeometry(.145, .145, .13, 24), accent, [0, 0, 0], root);
    const armed = s === 1 || o.twin;
    mesh(ball, skin, [0, 0, -.07], hand, [.12, .12, .15]);
    for (let i = 0; i < 4; i++) { const f = mesh(new THREE.TorusGeometry(.082, .036, 8, 14, 4.4), skin, [0, 0, -.12 + i*.075], hand); f.rotation.z = .8; }
    if (armed) hand.add(makeBlade(o.blade));
    return { s, hand, upper, fore, shoulder, elbow, cuff, armed, pos: V(s*1.05, .35, .85), pitch: armed ? -.5 : 0, roll: 0, at: V(s*.66*w, 1.42, 0) };
  });
  return { root, torso, head, eyes, mouth, arms, o };
}

const UP = V(0, 1, 0), dir = V(0, 0, 0);
function between(m, a, b, extra = 0) {
  dir.subVectors(b, a); const len = dir.length();
  m.position.copy(a).addScaledVector(dir, .5); m.scale.y = len + extra;
  m.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(-1/len));   // the wide end stays at a
}
// two-bone arm from the shoulder to the hand, with the elbow hanging outwards
export function poseArm(chef, arm) {
  const a = arm.at.clone().applyEuler(chef.torso.rotation).add(chef.torso.position), h = arm.pos;
  const wrist = V(0, 0, -.2).applyEuler(arm.hand.rotation).add(h);
  const d = wrist.clone().sub(a), len = d.length(), L = Math.max(1.02, len*.505);
  const bend = V(arm.s*.8, -1, -.15); d.normalize(); bend.addScaledVector(d, -bend.dot(d)).normalize();
  const elbow = a.clone().add(wrist).multiplyScalar(.5).addScaledVector(bend, Math.sqrt(Math.max(0, L*L - len*len/4)));
  arm.hand.position.copy(h);
  arm.shoulder.position.copy(a); arm.elbow.position.copy(elbow);
  between(arm.upper, a, elbow); between(arm.fore, elbow, wrist);
  arm.cuff.position.copy(wrist).lerp(elbow, .09); arm.cuff.quaternion.copy(arm.fore.quaternion);
}
export function poseFace(chef, look, mood) {        // mood: anger 0..1, shut 0..1, open 0..1
  for (const e of chef.eyes) {
    e.iris.rotation.set(-look.y, look.x, 0);
    e.lid.rotation.x = -.95 + mood.shut*1.1 + mood.anger*.3; e.lid.rotation.z = -e.s*mood.anger*.25;
    e.low.rotation.x = Math.PI + .95 - mood.shut*1.0;
    e.brow.rotation.z = Math.PI/2 + e.s*(mood.anger*.45 - mood.shut*.5 - .08);
    e.brow.position.y = .19 - mood.anger*.045 + mood.shut*.03;
  }
  chef.mouth.scale.set(.1 + mood.open*.02, .022 + mood.open*.075, .04);
}

// ---------- kitchen ----------
function tiles(color, grout) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    const base = new THREE.Color(color), c = new THREE.Color();
    for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) {
      c.copy(base).offsetHSL(0, 0, (((r*7 + ((i + 2)%2)*5)%4) - 1.5)*.012); g.fillStyle = '#' + c.getHexString();
      g.fillRect(i*128 + (r % 2)*64 + 3, r*64 + 3, 122, 58);
    }
  }, 9, 9);
}
const woodTex = (a, b) => canvasTexture(512, 256, (g, w, h) => {
  for (let r = 0; r < 4; r++) {
    g.fillStyle = r % 2 ? a : b; g.fillRect(0, r*64, w, 64);
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(80,40,10,${Math.random()*.12})`; g.fillRect(0, r*64 + Math.random()*62, w, 1 + Math.random()*2); }
    g.fillStyle = 'rgba(60,30,10,.4)'; g.fillRect(0, r*64, w, 2); g.fillRect((r*190)%w, r*64, 2, 64);
  }
}, 5, 1);
const marbleTex = canvasTexture(512, 256, (g, w, h) => {
  g.fillStyle = '#efe9e2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(120,105,110,${.1 + Math.random()*.2})`; g.lineWidth = .6 + Math.random()*2; let x = Math.random()*w, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += (Math.random() - .35)*50; y += 12 + Math.random()*22; g.lineTo(x, y); } g.stroke(); }
}, 4, 1);

function pot(g, x, y, z, r, material) {
  mesh(new THREE.LatheGeometry(smoothProfile([[0, 0], [r*.8, .01], [r*.98, r*.15], [r, r*.9], [r*1.05, r*1.0], [r*.95, r*.98]], 20), 32), material, [x, y, z], g);
  const h = mesh(new THREE.CapsuleGeometry(.035, .55, 4, 8), material, [x + r + .28, y + r*.8, z], g); h.rotation.z = Math.PI/2;
}
export function makeStation(x0, len, o) {
  const g = new THREE.Group(); g.position.x = x0;
  const mid = len/2, cabinet = mat(o.cabinet, .6), wood = mat('#8c5a34', .7), copper = mat('#d27a47', .28, { metalness: .8 }), steel = mat('#c9d0d2', .3, { metalness: .7 });
  const wall = mesh(new THREE.PlaneGeometry(len, 18), mat('#ffffff', .45, { map: tiles(o.tile, o.grout) }), [mid, 7.1, -4], g); wall.castShadow = false;
  mesh(new THREE.BoxGeometry(len, .2, 26), mat(o.floor, .8), [mid, -2.85, 9], g);
  // the counter you run on
  const topMat = o.top === 'wood' ? mat('#ffffff', .6, { map: woodTex('#d8a468', '#cd9558') }) : o.top === 'marble' ? mat('#ffffff', .22, { map: marbleTex }) : mat('#d5dadb', .34, { metalness: .55 });
  mesh(box(len - .02, .22, 2.3, .06), topMat, [mid, -.11, 0], g);
  mesh(new THREE.BoxGeometry(len, 2.6, 1.9), cabinet, [mid, -1.5, 0], g);
  for (let x = 1.1; x < len; x += 2.2) {
    mesh(box(1.96, 1.7, .08, .05), mat(o.door, .6), [x, -1.2, .97], g);
    const k = mesh(new THREE.CapsuleGeometry(.03, .4, 4, 8), copper, [x, -.55, 1.06], g); k.rotation.z = Math.PI/2;
  }
  // back counter, stove, shelves
  mesh(new THREE.BoxGeometry(len, 1.6, .9), cabinet, [mid, -.4, -3.5], g); mesh(box(len, .1, 1, .04), steel, [mid, .43, -3.48], g);
  const flames = [];
  for (let x = 3; x < len - 2; x += 8.6) {
    // shelf with jars and stacked bowls
    mesh(box(4.4, .12, .62, .04), wood, [x, 2.7, -3.66], g);
    for (let i = 0; i < 7; i++) {
      const jx = x - 1.85 + i*.6, h = .34 + ((i*37)%5)*.07;
      if (i % 3 === 2) for (let k = 0; k < 3; k++) mesh(ball, mat(o.jars[(i + k)%o.jars.length], .4), [jx, 2.82 + k*.09, -3.62], g, [.22, .07, .22]);
      else { mesh(new THREE.CylinderGeometry(.16, .16, h, 20), mat(o.jars[i%o.jars.length], .25), [jx, 2.77 + h/2, -3.62], g); mesh(new THREE.CylinderGeometry(.13, .13, .08, 20), wood, [jx, 2.8 + h, -3.62], g); }
    }
    // stove with a pot on
    mesh(box(2.2, .08, .8, .03), mat('#2e2a2d', .5), [x, .5, -3.45], g);
    const f = mesh(new THREE.ConeGeometry(.3, .16, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: .8 }), [x - .4, .58, -3.4], g); f.castShadow = false; flames.push(f);
    pot(g, x - .4, .64, -3.4, .42, copper);
    // hanging rail of copper pans
    const rail = mesh(new THREE.CylinderGeometry(.03, .03, 3, 10), steel, [x + 4.3, 3.9, -3.3], g); rail.rotation.z = Math.PI/2;
    for (let i = 0; i < 4; i++) {
      const r = .3 + (i % 2)*.09, px = x + 3.2 + i*.75;
      mesh(new THREE.CapsuleGeometry(.03, .5, 4, 8), copper, [px, 3.55, -3.3], g);
      const pan = mesh(new THREE.CylinderGeometry(r, r*.88, .13, 32), copper, [px, 3.2 - r, -3.3], g); pan.rotation.x = Math.PI/2;
    }
    // window with daylight behind it
    mesh(box(2.5, 1.7, .12, .05), mat('#fff8ea', .6), [x + 4.3, 1.65, -3.95], g);
    const sky = mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ color: '#bfe6f5' }), [x + 4.3, 1.65, -3.88], g); sky.castShadow = false;
    const hill = mesh(new THREE.CircleGeometry(.8, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#9ccb6a' }), [x + 4.55, .96, -3.87], g, [1, .55, 1]); hill.castShadow = false;
    mesh(new THREE.BoxGeometry(.06, 1.4, .05), mat('#fff8ea', .6), [x + 4.3, 1.65, -3.86], g); mesh(new THREE.BoxGeometry(2.2, .06, .05), mat('#fff8ea', .6), [x + 4.3, 1.75, -3.86], g);
  }
  // vegetables along the front edge
  const red = mat('#d8402f', .3), leaf = mat('#5f9a3f', .6), lemon = mat('#f3c93c', .45);
  for (let x = 2.2, i = 0; x < len - 1; x += 3.7, i++) {
    if (i % 3 === 0) for (let k = 0; k < 2; k++) { mesh(ball, red, [x + k*.36, .16, .93], g, [.18, .155, .18]); mesh(new THREE.ConeGeometry(.07, .05, 5), leaf, [x + k*.36, .32, .93], g); }
    else if (i % 3 === 1) mesh(ball, lemon, [x, .13, .94], g, [.19, .13, .14]);
    else for (let k = 0; k < 5; k++) mesh(ball, leaf, [x + Math.cos(k*1.3)*.13, .09 + (k % 2)*.06, .94 + Math.sin(k*1.3)*.08], g, [.12, .06, .08]);
  }
  return { group: g, flames };
}
export function makeObstacle(kind) {
  const g = new THREE.Group();
  if (kind === 'butter') { mesh(box(1.0, .06, .85, .03), mat('#f4f7f8', .2), [0, .03, 0], g); mesh(box(.72, .36, .5, .05), mat('#f7d774', .45), [0, .24, 0], g); }
  else {
    mesh(new THREE.CylinderGeometry(.34, .34, .56, 36), mat('#c8412f', .4), [0, .28, 0], g);
    for (const y of [.02, .55]) mesh(new THREE.CylinderGeometry(.355, .355, .04, 36), mat('#d6dbdc', .25, { metalness: .8 }), [0, y, 0], g);
    mesh(new THREE.CylinderGeometry(.345, .345, .22, 36), mat('#fff3d8', .6), [0, .29, 0], g);
  }
  return g;
}
export function makeGarden(x) {
  const g = new THREE.Group(); g.position.x = x;
  mesh(new THREE.BoxGeometry(22, 10, 14), mat('#7fb850', .95), [11.2, -5.6, -2], g);
  const sky = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#bfe6f5' }), [14, 5, -9], g); sky.castShadow = sky.receiveShadow = false;
  // doorway out of the kitchen
  const frame = mat('#fff8ea', .6); mesh(box(.35, 7, .5, .05), frame, [.1, 1.5, -1.6], g); mesh(box(.35, 7, 2.6, .05), frame, [.1, 1.5, -3.1], g);
  mesh(box(5, .25, 2.2, .06), mat('#7a4d2c', .9), [4.6, -.52, 0], g);
  const leaf = mat('#4f8a3a', .7), soil = mat('#5a3722', 1);
  mesh(box(4.7, .2, 1.9, .06), soil, [4.6, -.42, 0], g);
  for (let i = 0; i < 12; i++) {
    const px = 2.7 + (i % 6)*.78, pz = i < 6 ? -.6 : .62;
    if (Math.abs(px - 4.6) < .5) continue;
    for (const [a, h] of [[-.12, .5], [0, .68], [.13, .55]]) tube([[px, -.35, pz], [px + a*.5, -.35 + h*.6, pz], [px + a*2, -.35 + h, pz]], .03, g, leaf);
  }
  const petals = ['#f2a5c0', '#fff', '#f6cf57'];
  for (let i = 0; i < 26; i++) { const fx = 1 + ((i*47)%100)/7, fz = -1.8 - ((i*31)%60)/11; mesh(ball, mat(petals[i%3], .7), [fx, -.45, fz], g, [.1, .1, .1]); }
  for (const [tx, tz, s] of [[8, -5, 1.2], [12, -6.5, 1.6], [4, -6.8, 1.4]]) { mesh(new THREE.CylinderGeometry(.18*s, .25*s, 2*s, 12), mat('#7a4d2c', .9), [tx, .3, tz], g); for (const [a, b, c] of [[0, 0, 1], [-.7, -.3, .75], [.7, -.25, .8]]) mesh(ball, leaf, [tx + a*s, 1.9*s + b, tz], g, [c*s, c*s, c*s]); }
  return g;
}
