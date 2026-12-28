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
