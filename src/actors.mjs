// 漫途市 Mini：旅人、旅伴與通關禮物（MIT）
// 所有角色朝向正 Z，腳底 y=0；幾何與材質由模組共用，反覆建立不會累積。
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI, { sin, cos, min, max } = Math;
const INK = '#3a2a2a', CREAM = '#fff1d8', SKIN = '#f6c9a4', AMBER = '#c9792f', LEATHER = '#8a5638', GOLD = '#d9a94e', BLUSH = '#f0988a';

// ── 共用快取與積木 ───────────────────────────────────
const cache = new Map();
function shared(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
const paint = c => c.isMaterial ? c : shared(`m${c}`, () => new T.MeshStandardMaterial({
  color: c, roughness: c === GOLD ? .4 : .85, metalness: c === GOLD ? .3 : 0,
}));
const shine = (c, power = 1) => shared(`g${c}${power}`, () => new T.MeshStandardMaterial({
  color: c, emissive: c, emissiveIntensity: power, roughness: .6,
}));
const mist = () => shared('mist', () => new T.MeshBasicMaterial({
  color: '#fffaf0', transparent: true, opacity: .45, depthWrite: false,
}));

function put(g, geometry, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new T.Mesh(geometry, paint(c));
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  m.castShadow = m.receiveShadow = !m.material.transparent;
  g.add(m);
  return m;
}
const ball = (g, size, p, c, s = [1, 1, 1], r) =>
  put(g, shared('ball', () => new T.SphereGeometry(1, 24, 16)), c, p, r, s.map(v => v * size));
const box = (g, [w, h, d], p, c, r, q = .025) =>
  put(g, shared(`b${[w, h, d, q]}`, () => new RoundedBoxGeometry(w, h, d, 3, q)), c, p, r);
const cyl = (g, [top, bottom, h], p, c, r, s) =>
  put(g, shared(`c${[top, bottom, h]}`, () => new T.CylinderGeometry(top, bottom, h, 28)), c, p, r, s);
const pill = (g, [radius, h], p, c, r) =>
  put(g, shared(`p${[radius, h]}`, () => new T.CapsuleGeometry(radius, h, 6, 16)), c, p, r);
const ring = (g, [R, tube, arc = PI * 2], p, c, r, s) =>
  put(g, shared(`r${[R, tube, arc]}`, () => new T.TorusGeometry(R, tube, 10, 32, arc)), c, p, r, s);
const lathe = (g, pts, p, c, r) =>
  put(g, shared(`l${pts}`, () => new T.LatheGeometry(pts.map(v => new T.Vector2(...v)), 32)), c, p, r);
const cord = (g, pts, radius, c, p, r) =>
  put(g, shared(`t${radius}:${pts}`, () => new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), 32, radius, 8)), c, p, r);
const star = (g, size, p, c, r) => put(g, shared('star', () => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = i * PI / 5, q = i % 2 ? .5 : 1;
    return new T.Vector2(sin(a) * q, cos(a) * q);
  });
  return new T.ExtrudeGeometry(new T.Shape(pts), { depth: .2, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }).translate(0, 0, -.1);
}), c, p, r, [size, size, size]);
// 兩點之間拉一根桿子
function rod(g, a, b, radius, c) {
  const from = new T.Vector3(...a), way = new T.Vector3(...b).sub(from), length = way.length();
  const m = cyl(g, [1, 1, 1], from.addScaledVector(way, .5).toArray(), c, undefined, [radius, length, radius]);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize());
  return m;
}
function group(parent, p = [0, 0, 0]) {
  const g = new T.Group();
  g.position.set(...p);
  parent.add(g);
  return g;
}
// 眼睛是獨立群組，壓扁高度就是眨眼
function eye(g, size, p) {
  const e = group(g, p);
  ball(e, size, [0, 0, 0], INK, [.78, 1.15, .45]);
  ball(e, size * .32, [size * .25, size * .45, size * .4], shine('#ffffff', .6), [1, 1, .5]);
  return e;
}
const blink = (t, offset = 0) => {
  const k = (t + offset) % 3.8;
  return k < .13 || (k > .28 && k < .38) ? .1 : 1;
};

// ── 旅人：含帽約 1.4 高 ───────────────────────────────
export function makeGuest(hex = '#267b72') {
  const root = new T.Group(), body = group(root);
  const cloth = new T.MeshStandardMaterial({ color: hex, roughness: .88 }); // 每位旅人可獨立換色

  const legs = [-1, 1].map(k => {
    const g = group(root, [k * .092, .36, 0]);
    pill(g, [.07, .12], [0, -.12, 0], '#655046');
    cyl(g, [.083, .083, .045], [0, -.215, 0], CREAM);
    cyl(g, [.075, .08, .09], [0, -.265, 0], LEATHER);
    ball(g, .088, [0, -.3, .045], LEATHER, [.95, .6, 1.35]);
    box(g, [.16, .035, .235], [0, -.3425, .04], INK, undefined, .016);
    return g;
  });

  // 外套、圍巾、口袋
  lathe(body, [[0, .3], [.195, .3], [.215, .34], [.202, .46], [.177, .58], [.135, .68], [.08, .735], [0, .74]], undefined, cloth);
  ring(body, [.207, .018], [0, .335, 0], CREAM, [PI / 2, 0, 0]);
  for (const k of [-1, 1]) box(body, [.09, .075, .025], [k * .115, .405, .172], cloth, [0, k * .55, 0], .011);
  ring(body, [.115, .052], [0, .725, .01], '#e9a94d', [PI / 2, 0, 0], [1, 1, .85]);
  box(body, [.075, .19, .04], [-.105, .61, .155], '#e9a94d', [-.2, -.35, -.08], .018);
  box(body, [.08, .03, .044], [-.112, .53, .176], CREAM, [-.2, -.35, -.08], .012);

  // 胸前相機
  cord(body, [[-.1, .69, .08], [-.065, .57, .19], [0, .535, .215], [.065, .57, .19], [.1, .69, .08]], .009, LEATHER);
  box(body, [.145, .095, .06], [.015, .49, .222], INK, undefined, .02);
  box(body, [.05, .025, .04], [-.02, .545, .222], GOLD, undefined, .01);
  cyl(body, [.034, .037, .04], [.02, .488, .265], CREAM, [PI / 2, 0, 0]);
  ball(body, .025, [.02, .488, .283], '#6fa9b5', [1, 1, .35]);

  // 背包與睡墊
  box(body, [.31, .33, .17], [0, .525, -.245], LEATHER, undefined, .055);
  box(body, [.29, .13, .185], [0, .635, -.248], '#a96d45', undefined, .05);
  box(body, [.2, .12, .06], [0, .455, -.34], '#a96d45', undefined, .025);
  box(body, [.04, .05, .02], [0, .575, -.345], GOLD, undefined, .008);
  pill(body, [.058, .25], [0, .735, -.26], '#e8c98f', [0, 0, PI / 2]);
  for (const k of [-1, 1]) {
    ring(body, [.058, .009], [k * .085, .735, -.26], LEATHER, [0, PI / 2, 0]);
    cord(body, [[k * .115, .42, .17], [k * .12, .57, .142], [k * .11, .69, .03], [k * .11, .65, -.17]], .019, LEATHER);
  }

  const arms = [-1, 1].map(k => {
    const g = group(body, [k * .155, .66, 0]);
    pill(g, [.058, .17], [0, -.115, 0], cloth);
    cyl(g, [.062, .066, .04], [0, -.225, 0], CREAM);
    ball(g, .058, [0, -.285, .004], SKIN, [.9, 1.05, .9]);
    ball(g, .024, [-k * .035, -.27, .035], SKIN, [.8, 1.3, .8]);
    return g;
  });

  // 頭、琥珀色頭髮、笑臉
  const head = group(body, [0, .98, 0]);
  ball(head, .27, [0, 0, 0], SKIN, [1, .94, .95]);
  ball(head, .285, [0, .03, -.045], AMBER);
  for (const [x, y, z, a] of [[-.155, .125, .172, -.75], [-.055, .15, .212, -.35], [.055, .152, .212, .3], [.155, .125, .172, .75]])
    ball(head, .075, [x, y, z], AMBER, [.95, .62, .42], [-.35, x * 2.4, a]);
  for (const k of [-1, 1]) ball(head, .085, [k * .235, -.06, .035], AMBER, [.48, 1.3, .8], [0, 0, k * .12]);
  const eyes = [-1, 1].map(k => eye(head, .035, [k * .1, -.012, .237]));
  for (const k of [-1, 1]) {
    pill(head, [.007, .032], [k * .102, .057, .235], '#9a5b2c', [0, 0, PI / 2 + k * .18]);
    ball(head, .036, [k * .155, -.083, .194], BLUSH, [1, .62, .3], [0, k * .65, 0]);
  }
  ball(head, .018, [0, -.045, .256], '#eeb08a', [1, .8, .7]);
  ring(head, [.043, .0085, PI], [0, -.083, .242], '#a34e45', [.2, 0, PI]);

  const hat = group(head, [0, .175, -.02]);
  hat.rotation.x = -.13;
  lathe(hat, [[0, 0], [.34, -.018], [.355, 0], [.34, .02], [.24, .035], [0, .035]], undefined, cloth);
  lathe(hat, [[.258, .01], [.252, .11], [.215, .185], [.125, .222], [0, .228]], undefined, cloth);
  ring(hat, [.253, .018], [0, .055, 0], CREAM, [PI / 2, 0, 0], [1, 1, 1.3]);
  star(hat, .038, [.12, .075, .24], GOLD, [0, .45, .15]);

  let left = 0, phase = 0;
  const WAVE = 1.7;
  const tick = (t, dt = 0, speed = 0) => {
    const go = min(1, max(0, speed));
    phase += dt * go * 10;
    left = max(0, left - dt);
    const step = sin(phase) * go, raise = left ? T.MathUtils.smoothstep(min((WAVE - left) / .25, left / .3), 0, 1) : 0;
    legs[0].rotation.x = step * .6;
    legs[1].rotation.x = -step * .6;
    body.position.y = Math.abs(cos(phase)) * .025 * go + sin(t * 2) * .003;
    body.rotation.z = step * .025;
    arms[0].rotation.set(-step * .55, 0, -.36);
    arms[1].rotation.set(step * .55 * (1 - raise), 0, T.MathUtils.lerp(.36, 2.3 + sin(t * 13) * .2, raise));
    head.rotation.set(sin(t * 1.4) * .02, sin(t * .6) * .07 * (1 - go), -raise * .09 + sin(t * .9) * .018);
    for (const e of eyes) e.scale.y = blink(t);
  };
  tick(0);
  return { root, color: value => { cloth.color.set(value); }, wave: () => { left = WAVE; }, tick };
}

// ── 旅伴：0 小柴、1 白狐、2 花貓，高 0.54 ─────────────────
const pets = [
  { fur: '#d98b45', belly: CREAM, ear: '#f3c39b', paw: CREAM, scarf: '#b9574a', earSize: [.055, .12] },
  { fur: '#fbf4ea', belly: '#ffffff', ear: '#a9cfca', paw: '#d8e6e1', scarf: '#4f9f9a', earSize: [.06, .15] },
  { fur: '#fff3df', belly: '#ffffff', ear: '#f2aaa0', paw: '#ffffff', scarf: '#d9a445', earSize: [.058, .12] },
];
export function makePet(kind = 0) {
  const id = pets[kind] ? Number(kind) : 0, look = pets[id];
  const root = new T.Group(), body = group(root);
  ball(body, .13, [0, .215, -.045], look.fur, [.92, .9, 1.3]);
  ball(body, .098, [0, .215, .062], look.belly, [.9, 1.05, .72]);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
    const g = group(root, [x * .068, .15, z > 0 ? .06 : -.135]);
    pill(g, [.036, .07], [0, -.06, 0], look.fur);
    ball(g, .045, [0, -.123, .012], look.paw, [.95, .6, 1.2]);
    return g;
  });

  const head = group(body, [0, .36, .105]);
  ball(head, .135, [0, 0, 0], look.fur, [1.06, .95, .95]);
  ball(head, .062, [0, -.04, .096], look.belly, [1.15, .75, .85]);
  ball(head, .018, [0, -.017, .147], id === 2 ? '#d98076' : INK, [1.15, .8, .7]);
  for (const k of [-1, 1]) {
    ring(head, [.015, .0045, PI], [k * .015, -.043, .148], INK, [.15, 0, PI]);
    ball(head, .02, [k * .092, -.028, .094], BLUSH, [1, .65, .35], [0, k * .75, 0]);
    const h = look.earSize[1], ear = group(head, [k * .083, .176 - h / 2, -.01]);
    ear.rotation.z = -k * .2;
    cyl(ear, [.008, look.earSize[0], h], [0, 0, 0], id === 2 && k > 0 ? '#66504a' : look.fur, undefined, [1, 1, .65]);
    cyl(ear, [.005, look.earSize[0] * .62, h * .7], [0, -.006, .018], look.ear, undefined, [1, 1, .55]);
  }
  const eyes = [-1, 1].map(k => eye(head, .021, [k * .055, .015, .119]));
  ring(body, [.083, .021], [0, .272, .068], look.scarf, [PI / 2 - .3, 0, 0]);
  ball(body, .022, [0, .237, .155], GOLD);

  const tail = group(body, [0, .25, -.185]);
  if (id === 0) {
    ring(tail, [.055, .034, PI * 1.5], [0, .05, 0], look.fur, [0, PI / 2, 0]);
    ball(tail, .035, [0, .05, -.055], CREAM);
    for (const k of [-1, 1]) {
      ball(head, .014, [k * .047, .061, .108], CREAM, [1.2, .7, .5]);
      ball(head, .055, [k * .092, -.04, .045], CREAM, [.65, .85, .85]);
    }
  } else if (id === 1) {
    ball(tail, .082, [0, .055, -.095], look.fur, [.95, .95, 1.75], [.55, 0, 0]);
    ball(tail, .056, [0, .12, -.2], look.ear, [.9, .9, 1.25], [.55, 0, 0]);
    for (const k of [-1, 1]) ball(head, .055, [k * .098, -.045, .035], '#ffffff', [.85, .75, .8], [0, 0, k * .4]);
    star(head, .02, [0, .072, .108], look.ear, [-.5, 0, 0]);
  } else {
    cord(tail, [[0, -.02, .02], [0, .02, -.06], [0, .11, -.085], [0, .18, -.045]], .024, '#d9904d');
    ball(tail, .027, [0, .18, -.045], '#66504a');
    ball(head, .062, [-.062, .068, .045], '#d9904d', [1, .75, 1], [0, 0, .5]);
    ball(body, .07, [.063, .275, -.09], '#d9904d', [.85, .7, 1.1]);
    ball(body, .06, [-.066, .262, -.15], '#66504a', [.8, .85, 1]);
    for (const k of [-1, 1]) for (const y of [0, 1])
      rod(head, [k * .06, -.035 - y * .015, .125], [k * .15, -.02 - y * .035, .115], .0025, LEATHER);
  }

  let phase = 0;
  const tick = (t, dt = 0, speed = 0) => {
    const go = min(1, max(0, speed));
    phase += dt * go * 13;
    legs.forEach((g, i) => { g.rotation.x = sin(phase + (i === 0 || i === 3 ? 0 : PI)) * .6 * go; });
    body.position.y = Math.abs(sin(phase)) * .018 * go;
    body.scale.y = 1 + sin(t * 2.4) * .008;
    tail.rotation.y = sin(t * (id === 0 ? 9 : 3.2) + phase * .3) * (id === 0 ? .32 : .22);
    head.rotation.z = sin(t * 1.1 + id) * .06 * (1 - go);
    head.rotation.x = sin(phase * 2) * .035 * go;
    for (const e of eyes) e.scale.y = blink(t, 1.3 + id * .8);
  };
  tick(0);
  return { root, tick };
}

// ── 禮物一：山湖摩天輪 ────────────────────────────────
function ferris(root) {
  const teal = '#4f9f9a', red = '#c4674f';
  cyl(root, [.38, .42, .06], [0, .03, 0], LEATHER);
  cyl(root, [.36, .37, .025], [0, .07, 0], '#a9c19a');
  for (const z of [-1, 1]) for (const x of [-1, 1]) rod(root, [x * .23, .07, z * .16], [0, .55, z * .105], .017, CREAM);
  cyl(root, [.026, .026, .27], [0, .55, 0], GOLD, [PI / 2, 0, 0]);
  star(root, .055, [0, .55, .145], GOLD);
  for (const [x, z] of [[-.29, -.1], [.29, -.08]]) {
    cyl(root, [.004, .06, .12], [x, .14, z], '#5f8a70');
    cyl(root, [.004, .045, .1], [x, .205, z], '#7ba284');
  }
  const wheel = group(root, [0, .55, 0]);
  for (const z of [-.068, .068]) {
    ring(wheel, [.33, .013], [0, 0, z], teal);
    for (let i = 0; i < 4; i++) {
      const x = cos(i * PI / 4) * .33, y = sin(i * PI / 4) * .33;
      rod(wheel, [-x, -y, z], [x, y, z], .006, CREAM);
    }
  }
  const cabins = Array.from({ length: 8 }, (_, i) => {
    const a = i * PI / 4, g = group(wheel, [cos(a) * .33, sin(a) * .33, 0]);
    box(g, [.1, .075, .09], [0, -.075, 0], [red, '#e6b058', teal, '#eadbb9'][i % 4], undefined, .022);
    cyl(g, [.012, .066, .04], [0, -.018, 0], CREAM);
    ball(wheel, .016, [cos(a) * .33, sin(a) * .33, .085], shine('#ffd27a', 1.2));
    return g;
  });
  return t => {
    wheel.rotation.z = t * .4;
    cabins.forEach((g, i) => { g.rotation.z = -t * .4 + sin(t * 1.8 + i) * .06; });
  };
}

// ── 禮物二：雙人下午茶 ───────────────────────────────
function teaTime(root) {
  const red = '#bd604c', mint = '#94b8a4', oval = [1, 1, .76];
  cyl(root, [.41, .38, .045], [0, .0225, 0], '#b77c4a', undefined, oval);
  ring(root, [.405, .02], [0, .055, 0], LEATHER, [PI / 2, 0, 0], [1, .76, 1]);
  cyl(root, [.33, .33, .008], [0, .049, 0], CREAM, undefined, oval);
  for (const k of [-1, 1]) ring(root, [.075, .016, PI], [k * .39, .065, 0], GOLD, [PI / 2, 0, -k * PI / 2]);

  const puffs = [];
  for (const k of [-1, 1]) {
    const g = group(root, [k * .22, .053, .115]), c = k < 0 ? red : mint;
    cyl(g, [.105, .075, .018], [0, .009, 0], CREAM);
    lathe(g, [[0, .018], [.045, .018], [.066, .045], [.077, .12], [.069, .12], [0, .11]], undefined, c);
    cyl(g, [.069, .069, .006], [0, .111, 0], '#8a5638');
    ring(g, [.029, .009], [k * .087, .073, 0], c);
    for (const h of [-1, 1]) ball(g, .017, [h * .011, .115, .006], CREAM, [.75, .15, 1.3], [0, h * .6, 0]);
    for (let i = 0; i < 3; i++) puffs.push({ mesh: ball(g, .02, [0, .14, 0], mist()), i, k });
  }
  // 肉桂捲：餅皮以一條螺旋管盤起
  cyl(root, [.145, .1, .02], [0, .064, .13], '#f6d9b5');
  const swirl = Array.from({ length: 22 }, (_, i) => [cos(i * .72) * (.008 + i * .0024), 0, sin(i * .72) * (.008 + i * .0024)]);
  for (const [x, z] of [[-.062, .155], [.066, .1]]) {
    cyl(root, [.059, .064, .05], [x, .099, z], '#b87439');
    cord(root, swirl, .009, '#e0a965', [x, .125, z]);
    for (const k of [-1, 1]) pill(root, [.006, .055], [x + k * .017, .135, z], CREAM, [PI / 2, 0, .5]);
  }
  // 圓胖茶壺與小花瓶
  const pot = group(root, [-.04, .055, -.13]);
  ball(pot, .115, [0, .1, 0], CREAM, [1, .87, 1]);
  cyl(pot, [.055, .066, .018], [0, .197, 0], red);
  ball(pot, .021, [0, .222, 0], GOLD);
  cord(pot, [[-.09, .08, 0], [-.145, .105, 0], [-.165, .175, 0]], .019, CREAM);
  ring(pot, [.052, .013], [.12, .11, 0], red);
  lathe(root, [[0, 0], [.03, 0], [.04, .035], [.02, .085], [.025, .1]], [.2, .053, -.11], mint);
  rod(root, [.2, .12, -.11], [.205, .24, -.11], .005, '#6f8f62');
  for (let i = 0; i < 5; i++) ball(root, .022, [.205 + cos(i * 1.257) * .026, .26 + sin(i * 1.257) * .026, -.11], '#f2aa98', [1, 1, .55]);
  ball(root, .016, [.205, .26, -.097], GOLD);
  return t => puffs.forEach(({ mesh, i, k }) => {
    const p = (t * .32 + i / 3 + (k > 0 ? .15 : 0)) % 1;
    mesh.position.set(sin(t * 1.4 + i * 2 + k) * .018, .13 + p * .23, 0);
    mesh.scale.setScalar(.004 + sin(p * PI) * .025);
  });
}

// ── 禮物三：發光故事書 ───────────────────────────────
function storyBook(root) {
  const green = '#376653', page = shine('#ffe7b0', .45), starlight = shine('#ffd36b', 1.3);
  const curve = x => .025 + .065 * sin(PI * (.1 + .8 * x / .34)); // 書頁自然隆起
  ball(root, .4, [0, .065, 0], '#8f4a49', [1.08, .16, .86]);
  ring(root, [.385, .013], [0, .065, 0], GOLD, [PI / 2, 0, 0], [1.08, .86, 1]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) ball(root, .027, [x * .315, .055, z * .245], GOLD);

  const book = group(root, [0, .19, 0]);
  book.rotation.x = .3;
  const sheet = shared('sheet', () => {
    const top = Array.from({ length: 13 }, (_, i) => new T.Vector2(i * .34 / 12, curve(i * .34 / 12)));
    return new T.ExtrudeGeometry(new T.Shape([new T.Vector2(0, 0), new T.Vector2(.34, 0), ...top.reverse()]),
      { depth: .44, bevelEnabled: false }).translate(0, 0, -.22);
  });
  const line = Array.from({ length: 7 }, (_, i) => {
    const x = .065 + i * .035;
    return [x, curve(x) + .001, 0];
  });
  cyl(book, [.02, .02, .49], [0, -.012, 0], green, [PI / 2, 0, 0]);
  for (const k of [0, 1]) {
    const half = group(book);
    half.rotation.y = k * PI;
    box(half, [.37, .025, .49], [.186, -.014, 0], green, undefined, .011);
    put(half, sheet, page);
    for (let i = 0; i < 4; i++) cord(half, line, .0032, '#b48a56', [0, 0, -.13 + i * .085]);
    for (const z of [-1, 1]) ball(half, .024, [.355, -.008, z * .23], GOLD, [1, .75, 1]);
  }
  box(book, [.026, .008, .52], [0, .053, .025], '#c4674f', undefined, .003);

  const big = star(root, .095, [0, .58, 0], starlight);
  const small = Array.from({ length: 7 }, (_, i) => star(root, .03, [0, .5, 0], i % 2 ? starlight : shine('#bfe6d5', .8)));
  const dust = Array.from({ length: 8 }, () => ball(root, .01, [0, .4, 0], starlight));
  return t => {
    big.position.y = .6 + sin(t * 1.8) * .025;
    big.rotation.y = sin(t * .9) * .65;
    small.forEach((m, i) => {
      const a = t * .55 + i * PI * 2 / 7;
      m.position.set(cos(a) * .3, .57 + sin(t * 1.3 + i * 1.7) * .12, sin(a) * .22);
      m.rotation.set(0, sin(t + i) * .6, t * .5 + i);
      m.scale.setScalar(.028 + sin(t * 2.5 + i * 2) * .006);
    });
    dust.forEach((m, i) => {
      const p = (t * .22 + i / 8) % 1;
      m.position.set(sin(i * 2.4 + t * .4) * (.06 + p * .16), .28 + p * .5, cos(i * 2.4) * .1);
      m.scale.setScalar(.001 + sin(p * PI) * .011);
    });
  };
}

const prizes = { lodge: ferris, cafe: teaTime, library: storyBook };
export function makePrize(id) {
  if (!Object.hasOwn(prizes, id)) throw new Error(`未知的禮物：${id}`);
  const root = new T.Group();
  root.name = `prize-${id}`;
  const animate = prizes[id](root);
  const tick = (t, dt = 0) => animate(t, dt);
  tick(0);
  return { root, tick };
}
