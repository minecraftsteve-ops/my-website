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
const lerpN = THREE.MathUtils.lerp;
const torsoR = y => { for (let i = 1; i < TORSO.length; i++) if (TORSO[i].y >= y) { const a = TORSO[i - 1], b = TORSO[i]; return a.x + (b.x - a.x)*Math.max(0, (y - a.y)/(b.y - a.y || 1)); } return .2; };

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
  // double-breasted jacket: the front flap is a real layer of cloth, from under the collar down to the belt
  const w = o.wide || 1, ease = THREE.MathUtils.smoothstep, LOW = .36, HIGH = 1.87, ROWS = 44, COLS = 18, THICK = .02;
  const edge = y => .3 - .19*ease(y, 1.0, HIGH);
  const on = (x, y, lift) => [x*w, y, front(x, y) + lift];
  const pts = [], tris = [], hem = [], stitch = [];
  for (let r = 0; r <= ROWS; r++) {
    const y = lerpN(LOW, HIGH, r/ROWS), e = edge(y), left = -Math.min(.34, torsoR(y)*.8);
    for (let c = 0; c <= COLS; c++) { const x = lerpN(left, e, c/COLS); pts.push(...on(x, y, -.004 + (THICK + .004)*ease(c/COLS, 0, .6))); }
    pts.push(...on(e + .004, y, -.01));              // folds back to the coat, which gives the edge its shadow
    hem.push(on(e, y, THICK - .002)); stitch.push(on(e - .045, y, THICK));
    if (r) for (let c = 0; c <= COLS; c++) { const a = (r - 1)*(COLS + 2) + c, b = a + COLS + 2; tris.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const flap = new THREE.BufferGeometry(); flap.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); flap.setIndex(tris); flap.computeVertexNormals();
  mesh(flap, cloth, [0, 0, 0], torso);
  const line = (path, r, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p => V(...p))), 70, r, 8), m, [0, 0, 0], torso);
  line(hem, .011, accent); line(stitch, .0035, mat('#' + new THREE.Color(o.jacket).lerp(new THREE.Color(o.accent), .35).getHexString(), .9));
  for (const x of [-.2, .2]) for (const y of [.62, .9, 1.18]) mesh(ball, accent, on(x*(y > 1 ? .95 : 1), y, x > 0 ? THICK + .008 : .016), torso, [.042, .042, .025]);
  // apron, tied at the waist
  const apron = TORSO.filter(p => p.y < .42).map(p => new THREE.Vector2(p.x + .025, p.y));
  mesh(new THREE.LatheGeometry(apron, 40, -1.25, 2.5), mat(o.apron, .9, { side: THREE.DoubleSide }), [0, 0, 0], torso, [w, 1, depth]);
  // a flat sash that follows the waist
  mesh(new THREE.LatheGeometry([[-.02, .33], [.034, .345], [.042, .41], [.034, .475], [-.02, .49]].map(([d, y]) => new THREE.Vector2(torsoR(y) + d, y)), 56), accent, [0, 0, 0], torso, [w, 1, depth]);
  // sloping shoulders, so the sleeves grow out of the jacket
  for (const s of [-1, 1]) { const t = mesh(ball, cloth, [s*.47*w, 1.4, 0], torso, [.44, .3, .36]); t.rotation.z = -s*.5; }
  // neckerchief
  const scarf = mesh(new THREE.TorusGeometry(.25, .085, 12, 32), accent, [0, 1.88, .02], torso, [1, 1, 1]); scarf.rotation.x = Math.PI/2;
  mesh(ball, accent, [0, 1.8, .31], torso, [.085, .075, .06]);
  // the two loose ends lie flat against the coat
  const slope = Math.atan2(front(.07, 1.52) - front(.07, 1.76), .24);
  for (const s of [-1, 1]) { const t = mesh(box(.105, .27, .035, .017), accent, on(s*.075, 1.64, THICK + .022), torso); t.rotation.set(-slope, 0, s*.32); }

  // head
  head.position.set(0, 2.46, .04); torso.add(head);
  mesh(new THREE.CylinderGeometry(.19, .22, .4, 20), skin, [0, -.44, -.02], head);
  mesh(ball, skin, [0, .06, 0], head, [.44, .5, .44]);
  mesh(ball, skin, [0, -.2, .05], head, [.35*(o.jaw || 1), .31, .36]);
  mesh(ball, hair, [0, .1, -.07], head, [.462, .46, .42]);
  for (const s of [-1, 1]) {
    mesh(ball, skin, [s*.445, .0, -.02], head, [.075, .125, .09]);
    mesh(ball, mat(o.blush, .7), [s*.25, -.12, .3], head, [.1, .07, .045]);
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
    const brow = mesh(new THREE.CapsuleGeometry(.03, .15, 6, 10), hair, [0, .185, .008], e);
    eyes.push({ iris, lid, low, brow, s });
  }
  const mouth = mesh(ball, mat('#5a1a22', .5), [0, -.3, .365], head, [.1, .03, .04]);
  if (o.moustache) for (const s of [-1, 1]) tube([[0, -.185, .425], [s*.12, -.215, .405], [s*.23, -.2, .335], [s*.32, -.11, .262]], .045, head, hair);
  if (o.beard) { mesh(ball, hair, [0, -.31, .06], head, [.35, .25, .345]); }
  if (o.bun) { mesh(ball, hair, [0, .02, -.46], head, [.2, .2, .18]); }
  const hat = toque(o.hat ? mat(o.hat, .85) : cloth, o.tall); hat.position.set(0, .34, -.03); hat.rotation.x = -.09; hat.rotation.z = o.tilt || 0; head.add(hat);

  // arms are re-aimed every frame, so they are built one unit long and stretched into place
  const arms = [-1, 1].map(s => {
    const hand = new THREE.Group(); root.add(hand);
    const upper = mesh(new THREE.CylinderGeometry(.25, .165, 1, 20), cloth, [0, 0, 0], root), fore = mesh(new THREE.CylinderGeometry(.165, .13, 1, 20), cloth, [0, 0, 0], root);
    const shoulder = mesh(ball, cloth, [0, 0, 0], root, [.27, .27, .27]), elbow = mesh(ball, cloth, [0, 0, 0], root, [.168, .168, .168]);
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
  const across = Math.min(1.6, Math.max(0, .7 - arm.s*(h.x - chef.torso.position.x)));   // reaching over to the other side
  const bend = V(arm.s*.8, -1, -.15 + across*1.6); d.normalize(); bend.addScaledVector(d, -bend.dot(d)).normalize();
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

const glowTex = canvasTexture(128, 128, (g, w) => { const a = g.createRadialGradient(w/2, w*.12, 2, w/2, w*.12, w*.5); a.addColorStop(0, 'rgba(255,214,150,.85)'); a.addColorStop(.5, 'rgba(255,190,110,.22)'); a.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = a; g.fillRect(0, 0, w, w); });
const slabTex = canvasTexture(1024, 768, (g, w, h) => {
  g.fillStyle = '#f1ece4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) { const gold = i % 4 === 0; g.strokeStyle = gold ? 'rgba(190,145,75,.45)' : `rgba(110,105,115,${.08 + Math.random()*.16})`; g.lineWidth = .8 + Math.random()*2.4; let x = Math.random()*w*1.3 - w*.3, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += Math.random()*46 - 8; y += 14 + Math.random()*26; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(120,105,90,.35)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
}, 4, 4);

// a stack of plates or bowls, made as one shape so the game stays quick
const stack = (n, step, wide, foot, tall) => { const p = [new THREE.Vector2(0, 0)]; for (let k = 0; k < n; k++) p.push(new THREE.Vector2(foot, k*step), new THREE.Vector2(wide, k*step + tall)); p.push(new THREE.Vector2(foot*.9, (n - 1)*step + tall*.5), new THREE.Vector2(0, (n - 1)*step + tall*.4)); return new THREE.LatheGeometry(p, 28); };

// a ring of pointed flames that licks up around the bottom of a pot
function flameRing(r, h) {
  const geo = new THREE.CylinderGeometry(r, r*.72, h, 36, 1, true); geo.translate(0, h/2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i <= 36; i++) if (i % 2) p.setY(i, h*.3); else p.setY(i, h*(.8 + .2*Math.cos(i*1.7*(i % 36 ? 1 : 0))));
  return geo;
}
function stockpot(g, x, y, z, r, h, steel, brass) {
  mesh(new THREE.CylinderGeometry(r, r*.97, h, 36), steel, [x, y + h/2, z], g);
  mesh(new THREE.CylinderGeometry(r*1.04, r*1.04, .05, 36), steel, [x, y + h + .02, z], g);
  mesh(ball, brass, [x, y + h + .1, z], g, [.07, .055, .07]);
  for (const s of [-1, 1]) { const e = mesh(new THREE.TorusGeometry(.09, .025, 8, 20), brass, [x + s*(r + .05), y + h*.72, z], g); e.rotation.x = Math.PI/2; }
}
export function makeStation(x0, len, o) {
  const g = new THREE.Group(); g.position.x = x0;
  const mid = len/2, cabinet = mat(o.cabinet, .45), brass = mat('#d6a549', .25, { metalness: .85 }), steel = mat('#c3cacd', .3, { metalness: .75 }), darkSteel = mat('#33373b', .4, { metalness: .6 });
  const china = mat('#fffdf8', .2), lit = new THREE.MeshBasicMaterial({ color: '#ffe3ac' });
  const wall = mesh(new THREE.PlaneGeometry(len, 18), mat('#ffffff', .28, { map: o.tile ? tiles(o.tile, o.grout) : slabTex }), [mid, 7.1, -4], g); wall.castShadow = false;
  mesh(new THREE.BoxGeometry(len, .2, 26), mat(o.floor, .5), [mid, -2.85, 9], g);
  // the counter you run on
  const topMat = o.top === 'wood' ? mat('#ffffff', .6, { map: woodTex('#d8a468', '#cd9558') }) : o.top === 'marble' ? mat('#ffffff', .22, { map: marbleTex }) : mat('#d5dadb', .34, { metalness: .55 });
  mesh(box(len - .02, .22, 2.3, .06), topMat, [mid, -.11, 0], g);
  mesh(new THREE.BoxGeometry(len, 2.6, 1.9), cabinet, [mid, -1.5, 0], g);
  for (let x = 1.1; x < len; x += 2.2) {
    mesh(box(1.96, 1.7, .08, .05), mat(o.door, .6), [x, -1.2, .97], g);
    const k = mesh(new THREE.CapsuleGeometry(.03, .9, 4, 8), brass, [x, -.55, 1.06], g); k.rotation.z = Math.PI/2;
  }
  mesh(box(len - .04, .035, .03, .01), brass, [mid, -.2, 1.15], g);
  // the cooking line, with a steel hood over all of it
  mesh(new THREE.BoxGeometry(len, 1.6, .9), steel, [mid, -.4, -3.5], g); mesh(box(len, .1, 1, .04), steel, [mid, .43, -3.48], g);
  const hood = new THREE.Shape([[-4, 4.45], [-2.75, 4.45], [-2.75, 4.8], [-3.3, 5.9], [-4, 5.9]].map(p => new THREE.Vector2(-p[0], p[1])));
  const hoodGeo = new THREE.ExtrudeGeometry(hood, { depth: len - .04, bevelEnabled: false }); hoodGeo.rotateY(Math.PI/2); hoodGeo.translate(.02, 0, 0);
  mesh(hoodGeo, steel, [0, 0, 0], g).castShadow = false;
  mesh(box(len - .04, .05, .04, .015), brass, [mid, 4.47, -2.73], g).castShadow = false;
  const flames = [], fire = new THREE.MeshBasicMaterial({ color: '#ff2f14', side: THREE.DoubleSide }), ember = new THREE.MeshBasicMaterial({ color: '#ff9328', side: THREE.DoubleSide }), herb = [mat('#4f8a3a', .7), mat('#79ad4c', .7)], paper = mat('#fff9ea', .9);
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o.glow });
  const shade = mat('#d6a549', .25, { metalness: .85, side: THREE.DoubleSide });
  const heatLamp = (x, z = -3.1) => {
    mesh(new THREE.CylinderGeometry(.015, .015, .5, 8), darkSteel, [x, 4.22, z], g);
    mesh(new THREE.CylinderGeometry(.07, .27, .3, 28, 1, true), shade, [x, 3.86, z], g);
    const bulb = mesh(ball, lit, [x, 3.72, z], g, [.12, .09, .12]); bulb.castShadow = false;
    const wash = mesh(new THREE.PlaneGeometry(2.8, 3.3), glowMat, [x, 2.75, -3.93], g); wash.castShadow = wash.receiveShadow = false;
  };
  // every section stays inside its own 3.7 so nothing pokes through into the next room
  [3.1, 7.3, 11.5, 15.7, 19.9].forEach((x, n) => {
    if (n % 2) {                                     // the pass: plates under the heat lamps, with herbs and order tickets above
      mesh(box(3.5, .07, .5, .02), steel, [x, 2.05, -3.72], g); mesh(box(3.5, .03, .03, .01), brass, [x, 2.07, -3.46], g);
      for (let i = 0; i < 5; i++) {                  // pots of fresh herbs
        const px = x - 1.36 + i*.68;
        mesh(new THREE.CylinderGeometry(.17, .13, .26, 24), i % 2 ? brass : china, [px, 2.21, -3.7], g);
        for (let k = 0; k < 6; k++) mesh(ball, herb[(i + k)%2], [px + Math.cos(k*2.4)*.11, 2.42 + (k%3)*.07, -3.7 + Math.sin(k*2.4)*.09], g, [.09, .075, .08]);
      }
      mesh(box(3.9, .09, .5, .03), steel, [x, 1.07, -3.72], g);
      for (const k of [-1.2, 0, 1.2]) {              // plates waiting to go out
        mesh(new THREE.CylinderGeometry(.3, .2, .04, 32), china, [x + k, 1.14, -3.66], g);
        mesh(ball, mat(o.food[(k + 1.2)/1.2], .5), [x + k, 1.19, -3.66], g, [.12, .08, .1]); mesh(ball, mat('#5f9a3f', .6), [x + k + .07, 1.25, -3.64], g, [.05, .04, .04]);
      }
      mesh(box(3.5, .07, .06, .02), steel, [x, 3.42, -3.84], g);   // order tickets
      for (let i = 0; i < 7; i++) { const t = mesh(new THREE.PlaneGeometry(.24, .36 + (i*5 % 3)*.07), paper, [x - 1.45 + i*.48, 3.24 - (i*5 % 3)*.035, -3.79], g); t.rotation.z = ((i*7) % 5 - 2)*.02; t.castShadow = false; }
      heatLamp(x - 1.2); heatLamp(x); heatLamp(x + 1.2);
    } else {                                         // the range: burners, stockpots, and plates stacked above
      mesh(box(3.7, .1, .86, .03), darkSteel, [x, .52, -3.43], g);
      for (let i = 0; i < 6; i++) { const k = mesh(new THREE.CylinderGeometry(.075, .075, .07, 20), brass, [x - 1.5 + i*.6, .2, -3.02], g); k.rotation.x = Math.PI/2; }
      [[-1.15, .4, .62], [0, .34, .4], [1.15, .42, .5]].forEach(([k, r, h]) => {
        for (const [m, w, t] of [[fire, 1.12, .3], [ember, 1.17, .16]]) { const f = mesh(flameRing(r*w, t), m, [x + k, .56, -3.4], g); f.castShadow = f.receiveShadow = false; flames.push(f); }
        stockpot(g, x + k, .68, -3.4, r, h, steel, brass);
      });
      for (const y of [2.1, 3.15]) { mesh(box(3.7, .07, .6, .02), steel, [x, y, -3.68], g); mesh(box(3.7, .03, .03, .01), brass, [x, y + .02, -3.37], g); }
      for (let i = 0; i < 5; i++) {
        const px = x - 1.45 + i*.725, count = 5 + (i*3 % 4);
        mesh(stack(count, .05, .29, .19, .035), china, [px, 2.14, -3.66], g);
        if (i % 2) mesh(stack(3, .08, .22, .13, .13), china, [px, 3.19, -3.66], g);
        else { mesh(new THREE.CylinderGeometry(.17, .17, .42, 24), mat(o.jars[i/2], .2), [px, 3.4, -3.66], g); mesh(new THREE.CylinderGeometry(.18, .18, .07, 24), brass, [px, 3.64, -3.66], g); }
      }
    }
  });
  // a wall light in the gap before the next kitchen
  mesh(box(.16, .5, .1, .03), brass, [22.9, 2.5, -3.94], g); const globe = mesh(ball, lit, [22.9, 2.9, -3.8], g, [.17, .2, .17]); globe.castShadow = false;
  const wash = mesh(new THREE.PlaneGeometry(2, 2.6), glowMat, [22.9, 1.7, -3.93], g); wash.castShadow = wash.receiveShadow = false;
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

// ---------- garden ----------
let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647, spread = (a, b) => a + (b - a)*rnd();
const place = new THREE.Object3D(), shade = new THREE.Color();
// many small copies of one shape, drawn in one go
function scatter(geo, material, n, parent, fn, shadow = true) {
  const m = new THREE.InstancedMesh(geo, material, n); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
  for (let i = 0; i < n; i++) { place.position.set(0, 0, 0); place.rotation.set(0, 0, 0); place.scale.setScalar(1); shade.set('#fff'); fn(place, shade, i); place.updateMatrix(); m.setMatrixAt(i, place.matrix); m.setColorAt(i, shade); }
  parent.add(m); return m;
}
const leafGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5, 0, .3, 0, .07, 0, .5, 0, -.3, 0, .07, 0, 0, -.03], 3)); g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); g.computeVertexNormals(); return g; })();
const smallBall = new THREE.SphereGeometry(1, 8, 5);
const bladeGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.018, 0, 0, .018, 0, 0, .012, .13, .02, .03, .24, .06], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; })();

const skyTex = canvasTexture(1536, 1024, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#3f9be6'); bg.addColorStop(.45, '#8fcdf5'); bg.addColorStop(.72, '#d8f0fa'); bg.addColorStop(1, '#fff3d6'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const puff = (x, y, r, c, a) => { const p = g.createRadialGradient(x, y, 0, x, y, r); p.addColorStop(0, `rgba(${c},${a})`); p.addColorStop(.55, `rgba(${c},${a*.75})`); p.addColorStop(1, `rgba(${c},0)`); g.fillStyle = p; g.fillRect(x - r, y - r, r*2, r*2); };
  for (const r of [260, 200, 150, 105, 75]) puff(560, 455, r, '255,240,185', .2); puff(560, 455, 50, '255,250,220', 1); puff(560, 455, 40, '255,254,238', 1);
  for (const [x, y, k] of [[300, 440, .62], [830, 440, .72], [430, 600, .4], [720, 585, .45], [1090, 540, .6], [1350, 430, .8], [560, 230, .8], [120, 250, .7], [1050, 230, .8]]) {
    for (let i = 0; i < 16; i++) puff(x + spread(-150, 150)*k, y + spread(8, 34)*k, spread(34, 60)*k, '176,204,226', .3);
    for (let i = 0; i < 30; i++) { const t = spread(-1, 1); puff(x + t*150*k, y - (1 - t*t)*spread(0, 74)*k, spread(26, 56)*k, '255,255,255', .8); }
  }
});
const grassTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#7cc04b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { g.strokeStyle = ['rgba(60,130,40,.35)', 'rgba(170,220,95,.35)', 'rgba(95,165,55,.4)'][i%3]; const x = rnd()*w, y = rnd()*h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + spread(-3, 3), y - spread(4, 11)); g.stroke(); }
}, 9, 9);

// trunk, real branches, and a crown made of hundreds of leaves
function makeTree(parent, x, z, size, o) {
  const t = new THREE.Group(); t.position.set(x, -.62, z); t.scale.setScalar(size); parent.add(t);
  const bark = mat(o.bark, .95), limb = (pts, r0, r1) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), geo = new THREE.TubeGeometry(curve, 16, 1, 9), p = geo.attributes.position, c = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { const k = Math.floor(i/10)/16, r = lerpN(r0, r1, k)*(1 + .1*Math.sin(i*2.3)); curve.getPointAt(k, c); p.setXYZ(i, c.x + (p.getX(i) - c.x)*r, c.y + (p.getY(i) - c.y)*r, c.z + (p.getZ(i) - c.z)*r); }
    geo.computeVertexNormals(); mesh(geo, bark, [0, 0, 0], t);
  };
  limb([[0, 0, 0], [.05, .7, 0], [-.04, 1.5, .03], [.03, 2.5, 0]], .25, .11);
  for (let k = 0; k < 5; k++) { const a = k*1.26 + .4; limb([[Math.cos(a)*.17, 0, Math.sin(a)*.17], [Math.cos(a)*.3, .03, Math.sin(a)*.3], [Math.cos(a)*.5, -.06, Math.sin(a)*.5]], .1, .03); }   // roots
  const blobs = [[0, 3.05, 0, .95], [-.85, 2.6, .1, .72], [.88, 2.65, .05, .74], [-.42, 3.55, -.1, .68], [.5, 3.6, .05, .64], [.1, 2.55, .55, .66]];
  for (const [bx, by, bz] of blobs.slice(1)) limb([[0, 1.35, 0], [bx*.4, 1.85, bz*.4], [bx*.9, by, bz*.9]], .09, .035);
  const inner = mat(o.inner, .95);
  for (const [bx, by, bz, r] of blobs) mesh(ball, inner, [bx, by, bz], t, [r*.86, r*.8, r*.86]);
  const n = V(0, 0, 0), leafMat = new THREE.MeshStandardMaterial({ roughness: .75, side: THREE.DoubleSide });
  const outside = () => { for (;;) { const b = blobs[Math.floor(rnd()*blobs.length)]; n.set(spread(-1, 1), spread(-.85, 1), spread(-.6, 1)).normalize(); const p = V(b[0] + n.x*b[3], b[1] + n.y*b[3]*.93, b[2] + n.z*b[3]); if (blobs.every(q => q === b || Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) > q[3]*.88)) return p; } };
  scatter(leafGeo, leafMat, 3000, t, (d, c) => {
    const p = outside(), k = spread(.94, 1.1); d.position.copy(p); d.lookAt(p.x + n.x + spread(-.45, .45), p.y + n.y + spread(-.25, .6), p.z + n.z + spread(-.45, .45)); d.rotateZ(rnd()*6.3); d.scale.setScalar(spread(.12, .21)*k);
    c.set(o.leaves[Math.floor(rnd()*o.leaves.length)]).offsetHSL(0, 0, (p.y - 3)*.045 + spread(-.03, .03));
  });
  if (o.fruit) for (let k = 0; k < 13; k++) { const p = outside(); if (n.z < -.1) continue; mesh(ball, mat(o.fruit, .3), [p.x + n.x*.05, p.y + n.y*.05 - .05, p.z + n.z*.07], t, [.1, .095, .1]); }
}

const signTex = canvasTexture(256, 96, (g, w, h) => { g.fillStyle = '#1f8a4c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#eafff0'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14); g.fillStyle = '#f4fff6'; g.font = '700 42px Fredoka, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Garden \u2192', w/2, h/2 + 2); });

export function makeGarden(x) {
  const g = new THREE.Group(); g.position.x = x;
  const cream = mat('#fff6e4', .6), brass = mat('#d6a549', .25, { metalness: .85 }), stone = mat('#b9b2a6', .9), leaf = mat('#5d9e3c', .6), soil = mat('#5a3722', 1), timber = mat('#96633a', .85);
  // sky, hills and lawn
  const sky = mesh(new THREE.PlaneGeometry(52, 34.7), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }), [18, 7.4, -26], g); sky.castShadow = sky.receiveShadow = false;
  for (const [hx, hz, w, h, c] of [[6, -23, 13, 3.6, '#a9d3a0'], [27, -24, 16, 4.6, '#9ccb98'], [15, -20, 11, 2.3, '#93cb74'], [33, -19, 12, 2.5, '#86c268'], [-1, -18, 8, 1.7, '#86c268']]) { const m = mesh(ball, mat(c, 1), [hx, -.9, hz], g, [w, h, 3]); m.castShadow = m.receiveShadow = false; }
  mesh(new THREE.BoxGeometry(60, 10, 26), mat('#ffffff', .95, { map: grassTex }), [30.2, -5.6, -8], g);
  // the back door: a brick wall, a frame to run through, and the door standing open
  const wallBox = mesh(new THREE.BoxGeometry(.34, 17, 3.2), cream, [.16, 7.4, -2.95], g); wallBox.receiveShadow = true;
  const bricks = mesh(new THREE.PlaneGeometry(3.2, 17), mat('#ffffff', .85, { map: (() => { const t = tiles('#c47a58', '#e6cdb8'); t.repeat.set(2, 11); return t; })() }), [.335, 7.4, -2.95], g); bricks.rotation.y = Math.PI/2;
  for (const z of [-1.3, 1.32]) mesh(box(.42, 4.4, .16, .03), cream, [.16, 1.55, z], g);
  mesh(box(.46, .26, 2.95, .04), cream, [.16, 3.75, 0], g);
  mesh(box(.5, .08, 2.7, .02), stone, [.16, -.28, 0], g);
  const door = new THREE.Group(); door.position.set(.38, -.2, -1.28); door.rotation.y = .16; g.add(door);
  const paint = mat('#2f7f86', .45), inset = mat('#276c73', .5), glass = new THREE.MeshStandardMaterial({ color: '#cfeefa', roughness: .08, transparent: true, opacity: .45 });
  for (const [px, py, w, h] of [[.12, 1.8, .24, 3.6], [1.98, 1.8, .24, 3.6], [1.05, .14, 1.7, .28], [1.05, 1.5, 1.7, .22], [1.05, 3.48, 1.7, .24]]) mesh(box(w, h, .11, .02), paint, [px, py, 0], door);
  mesh(new THREE.BoxGeometry(1.64, 1.2, .05), inset, [1.05, .83, 0], door);
  for (const px of [.66, 1.44]) mesh(box(.62, .9, .09, .03), paint, [px, .83, 0], door);
  const pane = mesh(new THREE.BoxGeometry(1.64, 1.8, .02), glass, [1.05, 2.48, 0], door); pane.castShadow = false;
  mesh(box(.06, 1.8, .07, .01), paint, [1.05, 2.48, 0], door); mesh(box(1.64, .06, .07, .01), paint, [1.05, 2.48, 0], door);
  mesh(ball, brass, [1.98, 1.5, .12], door, [.075, .075, .075]); mesh(new THREE.CylinderGeometry(.05, .05, .1, 16), brass, [1.98, 1.5, .07], door).rotation.x = Math.PI/2;
  for (const y of [.5, 3.1]) mesh(new THREE.CylinderGeometry(.035, .035, .26, 12), brass, [0, y, .05], door);
  const sign = mesh(new THREE.PlaneGeometry(1.15, .43), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }), [-1.1, 3.75, -3.85], g); sign.castShadow = sign.receiveShadow = false;
  // lantern and ivy on the bricks
  mesh(box(.3, .06, .06, .02), brass, [.5, 2.95, -1.75], g); const lamp = mesh(ball, new THREE.MeshBasicMaterial({ color: '#ffe3ac' }), [.64, 2.72, -1.75], g, [.12, .16, .12]); lamp.castShadow = false; mesh(new THREE.ConeGeometry(.17, .14, 16), brass, [.64, 2.92, -1.75], g);
  const ivy = ['#4c8f3a', '#6aab45', '#3d7a35'], green = new THREE.MeshStandardMaterial({ roughness: .75, side: THREE.DoubleSide });
  scatter(leafGeo, green, 420, g, (d, c) => { const y = 8*Math.pow(rnd(), 1.2) - .5; d.position.set(.38 + rnd()*.1, y, -4.4 + rnd()*(1.2 + .5*Math.sin(y*1.7) + (y > 4 ? 1.2 : 0))); d.rotation.set(spread(-.5, .5), Math.PI/2 + spread(-.6, .6), rnd()*6.3); d.scale.setScalar(spread(.2, .34)); c.set(ivy[Math.floor(rnd()*3)]); });
  // stone step down to the vegetable bed
  mesh(box(1.72, .34, 2.3, .06), stone, [1.2, -.49, 0], g);
  for (const [sx, sz, w, d] of [[.78, -.55, .78, 1.0], [1.62, -.55, .74, 1.0], [.7, .56, .62, 1.0], [1.54, .56, .9, 1.0]]) mesh(box(w, .05, d, .02), mat(['#cbc4b7', '#c0b8aa', '#d3ccc0'][Math.floor(rnd()*3)], .9), [sx, -.335, sz], g);
  for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(.42, .44, .07, 9), stone, [7.9 + k*1.15, -.58, .5 - k*.42 + (k%2)*.3], g).rotation.y = k;
  mesh(box(5, .3, 2.2, .06), timber, [4.62, -.5, 0], g); mesh(box(4.7, .2, 1.9, .06), soil, [4.62, -.42, 0], g);
  for (const px of [2.16, 7.08]) for (const pz of [-1.06, 1.06]) mesh(box(.2, .46, .2, .04), timber, [px, -.44, pz], g);
  scatter(new THREE.IcosahedronGeometry(1, 0), mat('#ffffff', 1), 130, g, (d, c) => { d.position.set(spread(2.4, 6.85), -.32, spread(-.86, .86)); d.scale.setScalar(spread(.02, .055)); d.rotation.set(rnd()*6, rnd()*6, 0); c.set(rnd() < .5 ? '#6d4630' : '#4a2c1a'); });
  // onions already growing here
  const bulbs = ['#c9772b', '#9b2f6a', '#efe6cf'].map(c => mat(c, .4, { map: streaks }));
  for (let i = 0; i < 12; i++) {
    const px = 2.72 + (i % 6)*.77, pz = i < 6 ? -.62 : .62;
    if (Math.abs(px - 4.6) < .5) continue;
    mesh(bulbGeo, bulbs[i % 3], [px, -.43, pz], g, [.4, .34, .4]);
    for (const [a, b, h] of [[-.13, .05, .46], [0, -.03, .62], [.14, .04, .5], [.04, .12, .4]]) tube([[px, -.12, pz], [px + a*.5, -.12 + h*.55, pz + b*.5], [px + a*1.9, -.12 + h, pz + b*2]], .022, g, leaf);
  }
  // picket fence with bushes in front
  const white = mat('#fffaf0', .7), fz = -7.2, picket = new THREE.ExtrudeGeometry(new THREE.Shape([[-.11, 0], [.11, 0], [.11, 1.05], [0, 1.22], [-.11, 1.05]].map(p => new THREE.Vector2(...p))), { depth: .05, bevelEnabled: false });
  scatter(picket, white, 90, g, (d, c, i) => { d.position.set(-2 + i*.36, -.6, fz); });
  for (const y of [-.2, .3]) mesh(new THREE.BoxGeometry(34, .1, .05), white, [14, y, fz - .04], g);
  makeTree(g, 3.4, -5.2, 1.0, { bark: '#7b5233', inner: '#3d7431', leaves: ['#4f9a3a', '#6bb346', '#86c554', '#5aa53d'], fruit: '#d8382c' });
  makeTree(g, 7.9, -4.9, 1.05, { bark: '#6a4a42', inner: '#d987a6', leaves: ['#ffc4d8', '#ffadc8', '#ffe0ea', '#f590b4', '#fff3f6'] });
  makeTree(g, 12.9, -5.6, 1.3, { bark: '#7b5233', inner: '#3f7a35', leaves: ['#5aa53d', '#74bb48', '#93cc58', '#4b9238'] });
  makeTree(g, 18.5, -5.4, 1.15, { bark: '#6a4a42', inner: '#d987a6', leaves: ['#ffc4d8', '#ffadc8', '#ffe0ea', '#f590b4'] });
  scatter(leafGeo, green, 60, g, (d, c) => { d.position.set(7.9 + spread(-2, 2), -.585, -4.7 + spread(-1.4, 1.8)); d.rotation.set(-Math.PI/2, 0, rnd()*6.3); d.scale.setScalar(spread(.12, .2)); c.set(rnd() < .5 ? '#ffc4d8' : '#ffe0ea'); }, false);   // fallen petals
  // grass tufts and flowers, thicker along the fence
  const free = () => { for (;;) { const px = spread(.6, 19), pz = rnd() < .4 ? spread(-6.9, -6) : spread(-5.8, 2.2); if (!(px < 7.6 && pz > -1.5) && !(px < 2.8 && pz > -2)) return [px, pz]; } };
  scatter(bladeGeo, green, 2600, g, (d, c, i) => { if (i % 5 === 0 || !g.spot) g.spot = free(); d.position.set(g.spot[0] + spread(-.07, .07), -.61, g.spot[1] + spread(-.06, .06)); d.rotation.set(spread(-.3, .3), rnd()*6.3, 0); d.scale.setScalar(spread(.7, 1.5)); c.set(['#5fae3c', '#8ccf55', '#4c9634'][Math.floor(rnd()*3)]); }, false);
  const kinds = [['#ffffff', '#f6c232', 8], ['#ff7fa8', '#ffe27a', 6], ['#ffd23f', '#a8601c', 7], ['#a98af0', '#ffe27a', 6], ['#ff6b4a', '#ffd98a', 5]], heads = Array.from({ length: 95 }, () => { const [px, pz] = free(); return { px, pz, h: spread(.2, .48), s: spread(.75, 1.25), k: kinds[Math.floor(rnd()*kinds.length)], tilt: spread(.5, 1.0), lean: spread(-.3, .3) }; });
  scatter(new THREE.CylinderGeometry(.011, .015, 1, 6), leaf, heads.length, g, (d, c, i) => { const f = heads[i]; d.position.set(f.px, -.6 + f.h/2, f.pz); d.scale.y = f.h; });
  scatter(smallBall, mat('#ffffff', .6), heads.length, g, (d, c, i) => { const f = heads[i]; d.position.set(f.px, -.6 + f.h, f.pz + .012); d.scale.set(.038*f.s, .038*f.s, .03); c.set(f.k[1]); });
  const petals = heads.flatMap(f => Array.from({ length: f.k[2] }, (_, k) => [f, k/f.k[2]*Math.PI*2]));
  const face = new THREE.Object3D(), petal = new THREE.Object3D(); face.add(petal);
  scatter(smallBall, mat('#ffffff', .65), petals.length, g, (d, c, i) => { const [f, a] = petals[i]; face.position.set(f.px, -.6 + f.h, f.pz); face.rotation.set(-f.tilt*.6, f.lean, 0); petal.position.set(Math.cos(a)*.068*f.s, Math.sin(a)*.068*f.s, 0); petal.rotation.set(0, 0, a); face.updateMatrixWorld(true); petal.matrixWorld.decompose(d.position, d.quaternion, d.scale); d.scale.set(.052*f.s, (f.k[2] > 6 ? .024 : .036)*f.s, .012); c.set(f.k[0]); }, false);
  // butterflies
  const flies = ['#ff9a3c', '#6db7ff', '#fff2a8'].map((c, i) => {
    const b = new THREE.Group(), wing = new THREE.MeshStandardMaterial({ color: c, roughness: .6, side: THREE.DoubleSide }); g.add(b);
    mesh(new THREE.CapsuleGeometry(.012, .09, 4, 8), mat('#33241f', .6), [0, 0, 0], b).rotation.x = Math.PI/2;
    const wings = [-1, 1].map(k => { const w = new THREE.Group(); b.add(w); for (const [z, r] of [[-.035, .075], [.045, .055]]) { const m = mesh(new THREE.CircleGeometry(r, 16), wing, [k*r*.95, 0, z], w); m.rotation.x = -Math.PI/2; } return w; });
    return { b, wings, i };
  });
  const tick = t => { for (const { b, wings, i } of flies) { const a = t*(.45 + i*.12) + i*2.1; b.position.set(5 + i*2.6 + Math.sin(a)*1.7, .95 + Math.sin(a*2.3)*.3 + i*.12, -2 + Math.cos(a*1.3)*.9); b.rotation.set(.5, a + 1.6, 0); const f = Math.sin(t*17 + i)*.95; wings[0].rotation.z = -f; wings[1].rotation.z = f; } };
  tick(0);
  return { group: g, tick };
}
