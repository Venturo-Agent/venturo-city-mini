// 漫途市 Mini：三間手作模型房間（MIT）
// 座標：Y 向上，地面 0；x=-4..4、z=-3..3；後牆 z=-3、左牆 x=-4。
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ── 共用幾何與材質：同樣的東西只建立一次 ──────────────────
const geos = new Map(), mats = new Map();
const { lerp } = T.MathUtils;
const PI = Math.PI;
const BRASS = '#c79a4b', IRON = '#3d3a3a', CREAM = '#fbf0d9';

function cached(map, key, make) {
  if (!map.has(key)) map.set(key, make());
  return map.get(key);
}
// 一律轉成無索引幾何，主控合併時格式才會一致
const geo = (key, make) => cached(geos, key, () => {
  const g = make();
  return g.index ? g.toNonIndexed() : g;
});
const paint = c => c.isMaterial ? c : cached(mats, c, () => new T.MeshStandardMaterial({
  color: c, roughness: c === BRASS ? .38 : .82, metalness: c === BRASS ? .35 : 0,
}));
const glass = () => cached(mats, 'glass', () => new T.MeshStandardMaterial({
  color: '#dff3ef', transparent: true, opacity: .2, roughness: .12, depthWrite: false,
}));
// 固定種子亂數：每次開房，書和木板的排列都相同
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// ── 積木：box 與 cyl 的 y 是底部，其餘形狀的 y 是中心 ──────
function put(g, geometry, color, p, r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new T.Mesh(geometry, paint(color));
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  m.castShadow = m.receiveShadow = !m.material.transparent && !m.material.isMeshBasicMaterial;
  g.add(m);
  return m;
}
function box(g, [w, h, d], [x, y, z], c, r, round) {
  const min = Math.min(w, h, d), q = round ?? (min > .07 ? Math.min(.05, min * .3) : 0);
  const at = [x, y + h / 2, z];
  if (!q) return put(g, geo('box', () => new T.BoxGeometry(1, 1, 1)), c, at, r, [w, h, d]);
  return put(g, geo(`rb${[w, h, d, q]}`, () => new RoundedBoxGeometry(w, h, d, 2, q)), c, at, r);
}
const cyl = (g, [top, bottom, h], [x, y, z], c, r, seg = 20) =>
  put(g, geo(`cy${[top, bottom, h, seg]}`, () => new T.CylinderGeometry(top, bottom, h, seg)), c, [x, y + h / 2, z], r);
const ball = (g, size, p, c, s = [1, 1, 1], r) =>
  put(g, geo('ball', () => new T.SphereGeometry(1, 18, 12)), c, p, r, s.map(v => v * size));
const ring = (g, [R, tube, arc = PI * 2], p, c, r) =>
  put(g, geo(`ri${[R, tube, arc]}`, () => new T.TorusGeometry(R, tube, 8, 28, arc)), c, p, r);
const disc = (g, radius, p, c, r) =>
  put(g, geo('disc', () => new T.CircleGeometry(1, 32)), c, p, r, [radius, radius, 1]);
const flat = (g, pts, p, c, r) =>
  put(g, geo(`fl${pts}`, () => new T.ShapeGeometry(new T.Shape(pts.map(v => new T.Vector2(...v))))), c, p, r);
const tube = (g, pts, radius, c) =>
  put(g, geo(`tu${radius}:${pts}`, () => new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), 24, radius, 7)), c, [0, 0, 0]);

function group(parent, p = [0, 0, 0], ry = 0) {
  const g = new T.Group();
  g.position.set(...p); g.rotation.y = ry;
  parent.add(g);
  return g;
}
// 會動或會變色的子樹，標記後主控就不會合併
function live(parent, p, ry) {
  const g = group(parent, p, ry);
  g.userData.moving = true;
  return g;
}
// 牆面群組：x 沿牆、z 是離牆距離；左牆的 x 等於世界座標的 -z
const backWall = root => group(root, [0, 0, -3]);
const leftWall = root => group(root, [-4, 0, 0], PI / 2);

// ── 日夜與動態效果 ────────────────────────────────────
function glow(ctx, color, day = .35, night = 1.8) {
  const m = new T.MeshStandardMaterial({ color, emissive: color, roughness: .6 });
  ctx.ticks.push((s, n) => { m.emissiveIntensity = lerp(day, night, n); });
  return m;
}
function scenery(ctx, day, night) {
  const m = new T.MeshBasicMaterial({ color: day }), a = new T.Color(day), b = new T.Color(night);
  ctx.ticks.push((s, n) => m.color.lerpColors(a, b, n));
  return m;
}
function lamp(ctx, p, color, day, night, flicker = 0) {
  const light = new T.PointLight(color, day, 6, 2);
  light.position.set(...p);
  live(ctx.root).add(light);
  ctx.ticks.push((s, n) => {
    light.intensity = lerp(day, night, n) * (1 + flicker * (Math.sin(s * 9) + Math.sin(s * 14.7)) / 2);
  });
}
function steam(ctx, p, size = 1) {
  const g = live(ctx.root, p);
  const m = new T.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .4, depthWrite: false });
  const puffs = [0, 1, 2].map(() => ball(g, .05, [0, 0, 0], m));
  ctx.ticks.push(s => puffs.forEach((o, i) => {
    const t = (s * .3 + i / 3) % 1;
    o.position.set(Math.sin(s + i * 2 + t * 4) * .035 * size, t * .45 * size, 0);
    o.scale.setScalar((.012 + Math.sin(t * PI) * .05) * size);
  }));
}

// ── 房屋外殼：地台、錯縫木地板、兩面牆 ───────────────────
function shell(root, o) {
  const rnd = seeded(o.seed);
  box(root, [8.22, .26, 6.22], [-.05, -.34, -.05], o.base);
  for (let i = 0; i < 20; i++) {
    const a = [-1.6, .2, -2.4, -.6][i % 4], cuts = [-4, a, a + 2.8, 4];
    for (let j = 0; j < 3; j++) {
      const w = cuts[j + 1] - cuts[j];
      box(root, [w - .012, .08, .288], [cuts[j] + w / 2, -.08, -2.85 + i * .3], pick(o.planks, rnd), undefined, 0);
    }
  }
  box(root, [8.16, 3.68, .16], [-.08, -.08, -3.08], o.wall);
  box(root, [.16, 3.68, 6], [-4.08, -.08, 0], o.side ?? o.wall);
  box(root, [8.28, .12, .26], [-.06, 3.56, -3.06], o.trim);
  box(root, [.26, .12, 6.1], [-4.06, 3.56, 0], o.trim);
  for (const [g, w] of [[backWall(root), 8], [leftWall(root), 6]]) {
    if (o.panel) {
      for (let x = -w / 2 + .2; x < w / 2; x += .4) box(g, [.385, 1, .04], [x, .1, .02], o.panel);
      box(g, [w, .08, .1], [0, 1.08, .05], o.trim);
    }
    box(g, [w, .16, .07], [0, 0, .035], o.trim);
  }
}

// ── 共用小道具 ───────────────────────────────────────
function plant(g, p, pot, size = 1, leaf = '#6f8f62') {
  const q = group(g, p);
  q.scale.setScalar(size);
  cyl(q, [.2, .14, .3], [0, 0, 0], pot);
  ring(q, [.195, .025], [0, .3, 0], pot, [PI / 2, 0, 0]);
  cyl(q, [.17, .17, .02], [0, .29, 0], '#5a4030');
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = .08 + (i % 3) * .07;
    ball(q, .15, [Math.cos(a) * r, .48 + (i % 4) * .11, Math.sin(a) * r], i % 3 ? leaf : '#8fa873',
      [.42, 1.15, .25], [Math.sin(a) * .5, -a, -Math.cos(a) * .5]);
  }
}
function mug(g, p, c, drink = '#6b4028') {
  const q = group(g, p);
  cyl(q, [.075, .06, .12], [0, 0, 0], c);
  cyl(q, [.062, .062, .006], [0, .118, 0], drink);
  ring(q, [.04, .012], [.082, .06, 0], c);
}
function frame(g, [w, h], [x, y, z], c, inside) {
  box(g, [w, h, .04], [x, y, z], c);
  box(g, [w - .1, h - .1, .02], [x, y + .05, z + .025], inside);
}
function pillow(g, p, c, r, s = .22) { ball(g, s, p, c, [1, .78, .36], r); }
function books(g, x0, x1, y, z, depth, maxH, rnd) {
  const colors = ['#a65345', '#d0a354', '#5c7f73', '#e4d3ad', '#506780', '#8a5a6b', '#7c8b58', '#c17a4c'];
  for (let x = x0; x < x1 - .06;) {
    const w = Math.min(.06 + rnd() * .07, x1 - x), h = maxH * (.68 + rnd() * .3);
    if (rnd() < .06) { x += .09; continue; }                       // 留一點呼吸的空隙
    box(g, [w - .008, h, depth], [x + w / 2, y, z], pick(colors, rnd), undefined, 0);
    if (rnd() < .45) box(g, [w - .006, .018, .01], [x + w / 2, y + h * .74, z + depth / 2], BRASS);
    x += w;
  }
}
function bookPile(g, p, count = 3) {
  const colors = ['#a65345', '#d0a354', '#506780', '#7c8b58'];
  for (let i = 0; i < count; i++) {
    const q = group(g, [p[0], p[1] + i * .075, p[2]], (i % 2 ? .22 : -.16));
    box(q, [.4, .07, .29], [0, 0, 0], colors[i % 4], undefined, 0);
    box(q, [.39, .046, .28], [.012, .012, .012], CREAM, undefined, 0);
  }
}

// ── 1. 山窗旅舍 ─────────────────────────────────────
function lodge(ctx) {
  const { root } = ctx, rnd = seeded(71), wood = '#a56d42', dark = '#704630', teal = '#4f9f9a';
  shell(root, { seed: 17, base: dark, planks: ['#bd8450', '#b57a48', '#c58d59', '#ad7444'], wall: '#ecd8b4', trim: dark, panel: '#b98352' });
  const back = backWall(root), left = leftWall(root);
  for (const x of [-3.9, -1.65, 1.85, 3.9]) box(back, [.16, 3.55, .13], [x, 0, .06], dark);

  // 雪山湖景：薄層堆疊，天色隨夜晚改變
  const v = live(back, [.1, 2.08, 0]);
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  flat(v, rect(-1.35, -.82, 1.35, .82), [0, 0, .012], scenery(ctx, '#a9dcdf', '#263c5c'));
  disc(v, .13, [-.35, .57, .016], scenery(ctx, '#fff0b8', '#f8f1d4'));
  flat(v, [[-1.35, -.3], [-1.35, 0], [-.85, .4], [-.5, .15], [.05, .62], [.5, .1], [.85, .35], [1.35, -.05], [1.35, -.3]],
    [0, 0, .02], scenery(ctx, '#7296a5', '#3d5270'));
  const snow = scenery(ctx, '#ffffff', '#b8c9df');
  flat(v, [[-.17, .432], [.05, .62], [.23, .412], [.12, .46], [.04, .38], [-.06, .47]], [0, 0, .025], snow);
  flat(v, [[-1.02, .264], [-.85, .4], [-.7, .293], [-.79, .3], [-.87, .22], [-.94, .29]], [0, 0, .025], snow);
  flat(v, [[.7, .243], [.85, .35], [1, .23], [.9, .25], [.84, .19], [.78, .25]], [0, 0, .025], snow);
  flat(v, [[-1.35, -.32], [-1.35, -.12], [-.8, -.02], [-.2, -.2], [.5, -.08], [1.35, -.2], [1.35, -.32]],
    [0, 0, .03], scenery(ctx, '#5d8b78', '#2c4a50'));
  flat(v, rect(-1.35, -.82, 1.35, -.3), [0, 0, .035], scenery(ctx, '#54b3b5', '#285a72'));
  const shine = scenery(ctx, '#b5e6df', '#7ba6ba');
  const ripples = [0, 1, 2, 3, 4].map(i => flat(v, rect(-.2, -.008, .2, .008), [0, -.38 - i * .075, .04], shine));
  const pine = scenery(ctx, '#3f6e5c', '#1e3a40');
  for (const [x, h] of [[-1.2, .55], [-1, .4], [-.83, .28], [.92, .32], [1.1, .48], [1.24, .36]])
    for (let i = 0; i < 3; i++) flat(v, [[-.1, 0], [.1, 0], [0, h * .5]], [x, -.8 + i * h * .25, .045 + i * .002], pine);
  const flakes = Array.from({ length: 14 }, () => ball(v, .014, [0, 0, .07], snow));
  ctx.ticks.push(s => {
    ripples.forEach((o, i) => { o.position.x = Math.sin(s * .5 + i * 1.9) * .55; });
    flakes.forEach((o, i) => o.position.set(
      ((i * .618) % 1 - .5) * 2.4 + Math.sin(s * .7 + i) * .08, .78 - ((s * .09 + i * .137) % 1) * 1.55, .07));
  });
  // 松石格窗與窗臺
  for (const y of [1.17, 2.84]) box(back, [2.94, .13, .16], [.1, y, .08], teal);
  for (const x of [-1.31, 1.51]) box(back, [.13, 1.78, .16], [x, 1.18, .08], teal);
  for (const x of [-.35, .55]) box(back, [.055, 1.6, .06], [x, 1.26, .11], teal);
  box(back, [2.7, .055, .06], [.1, 2.18, .11], teal);
  box(back, [3.1, .07, .3], [.1, 1.12, .15], wood);

  // 窗邊臥榻
  box(root, [2.8, .46, .78], [.1, 0, -2.58], wood);
  for (const x of [-.82, .1, 1.02]) {
    box(root, [.82, .28, .04], [x, .09, -2.18], '#bd8753');
    ball(root, .03, [x, .23, -2.14], BRASS);
  }
  box(root, [2.72, .13, .74], [.1, .46, -2.57], '#e8d7b8');
  pillow(root, [-.98, .76, -2.7], teal, [-.25, .3, 0]);
  pillow(root, [-.65, .74, -2.62], '#d9984a', [-.3, -.1, .1], .18);
  pillow(root, [1.18, .76, -2.7], '#b9604a', [-.25, -.25, 0]);
  box(root, [.52, .03, .34], [.1, .59, -2.5], dark);
  mug(root, [.22, .62, -2.48], teal);
  box(root, [.2, .012, .15], [-.02, .62, -2.48], CREAM, [0, .3, 0]);

  // 石砌火爐（左牆，中心位於世界座標 z=-.5）
  const f = group(left, [.5, 0, 0]), stones = ['#b7a690', '#a39480', '#c6b59c', '#94877a'];
  box(f, [1.95, .14, .95], [0, 0, .48], '#8b7d70');
  box(f, [1, 1.05, .08], [0, .14, .06], '#33292a');
  for (let i = 0; i < 5; i++) for (const x of [-.7, .7]) {
    const w = i % 2 ? .4 : .48;
    box(f, [w, .195, .62 + rnd() * .06], [x, .14 + i * .2, .33], pick(stones, rnd), undefined, .05);
  }
  for (let i = 0; i < 5; i++) box(f, [.35, .24, .66], [-.72 + i * .36, 1.13, .33], stones[i % 4], [0, 0, (i - 2) * -.04], .05);
  box(f, [2.05, .13, .84], [0, 1.37, .42], dark);
  box(f, [1.2, 2.06, .36], [0, 1.5, .18], '#a39480');
  for (let i = 0; i < 24; i++)
    box(f, [.3 + rnd() * .1, .2, .08], [-.4 + (i % 3) * .4, 1.62 + Math.floor(i / 3) * .24, .37], pick(stones, rnd), undefined, .035);
  for (const [x, r] of [[-.15, .12], [.13, -.12], [0, 0]]) cyl(f, [.075, .075, .65], [x, r ? -.08 : .06, .36], dark, [0, r, PI / 2]);
  for (const x of [-.4, -.2, 0, .2, .4]) cyl(f, [.014, .014, .3], [x, .14, .7], IRON);
  box(f, [.95, .025, .03], [0, .43, .7], IRON);
  const fire = live(f, [0, .3, .38]);
  const hot = ['#ee7c32', '#ffad42', '#ffe08a'].map(color => new T.MeshBasicMaterial({ color }));
  const flames = [[-.2, .4, 0], [.2, .36, 0], [0, .58, 0], [-.09, .36, 1], [.11, .4, 1], [0, .26, 2]].map(([x, h, c]) => {
    const q = group(fire, [x, 0, c * .06]);
    cyl(q, [0, .13 - c * .025, h], [0, .03, 0], hot[c], undefined, 12);
    ball(q, .125 - c * .025, [0, .04, 0], hot[c], [1, .8, 1]);
    return q;
  });
  const sparks = [0, 1, 2, 3].map(() => ball(fire, .014, [0, 0, .15], hot[1]));
  ctx.ticks.push(s => {
    flames.forEach((o, i) => {
      o.scale.set(1, 1 + Math.sin(s * (7 + i) + i * 2) * .17, 1);
      o.rotation.z = Math.sin(s * 5 + i) * .1;
    });
    sparks.forEach((o, i) => {
      const t = (s * .6 + i / 4) % 1;
      o.position.set(Math.sin(i * 4 + s * 2) * .2, .1 + t * .65, .15);
      o.scale.setScalar(.016 * (1 - t));
    });
  });
  lamp(ctx, [-2.95, .85, -.5], '#ff9a48', 4, 10, .14);
  frame(f, [.5, .4], [-.28, 1.51, .5], BRASS, '#83b5b1');
  flat(f, [[-.17, 0], [0, .2], [.17, 0]], [-.28, 1.6, .54], CREAM);
  for (const [x, h] of [[.35, .24], [.52, .16]]) {
    cyl(f, [.05, .055, h], [x, 1.5, .55], CREAM);
    ball(live(f), .025, [x, 1.54 + h, .55], glow(ctx, '#ffc45e', .7, 2.2), [.7, 1.5, .7]);
  }

  // 旅行箱（目標一）
  const suitcase = (p, [w, h, d], c, ry) => {
    const q = group(root, p, ry);
    box(q, [w, h, d], [0, 0, 0], c, undefined, .07);
    box(q, [w + .015, .025, d + .015], [0, h * .55, 0], dark);
    for (const x of [-w * .3, w * .3]) {
      box(q, [.075, h + .025, d + .03], [x, -.005, 0], '#d2a064');
      box(q, [.11, .08, .03], [x, h * .5, d / 2 + .02], BRASS);
    }
    ring(q, [.1, .022, PI], [0, h * .5, d / 2 + .025], dark, [PI / 2, 0, 0]);
  };
  suitcase([-3.15, 0, 1.45], [1.05, .38, .74], teal, PI / 2 - .08);
  suitcase([-3.18, .39, 1.45], [.84, .3, .58], '#c4784b', PI / 2 + .13);
  cyl(root, [.25, .27, .025], [-3.18, .7, 1.45], '#e6cc91');
  cyl(root, [.13, .16, .13], [-3.18, .72, 1.45], '#e6cc91');
  ring(root, [.155, .018], [-3.18, .75, 1.45], '#b9604a', [PI / 2, 0, 0]);

  // 柴堆、滑雪板、外套與會擺動的小木鐘
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const x = -3.6 + row * .13 + i * .26, y = .13 + row * .225;
    cyl(root, [.125, .125, .75], [x, y - .375, -2.45], i % 2 ? '#875537' : dark, [PI / 2, 0, 0], 14);
    disc(root, .1, [x, y, -2.07], '#dfb77f');
    disc(root, .045, [x, y, -2.065], '#c18f59');
  }
  for (const x of [-2.02, -1.85]) {
    box(root, [.11, 1.9, .035], [x, .06, -2.77], teal, [-.12, 0, 0]);
    box(root, [.115, .14, .045], [x, .85, -2.76], '#e5b05a', [-.12, 0, 0]);
  }
  box(back, [.95, .1, .05], [-2.75, 1.72, .05], dark);
  for (const x of [-3.05, -2.72, -2.4]) cyl(back, [.022, .022, .14], [x, 1.7, .12], BRASS, [PI / 2, 0, 0]);
  box(back, [.36, .62, .12], [-3.05, 1.08, .15], '#b9604a');
  box(back, [.1, .65, .05], [-2.4, 1.06, .13], '#e2ae57');
  const clock = group(back, [-2.72, 2.4, .1]);
  box(clock, [.42, .46, .18], [0, 0, 0], wood);
  for (const k of [-1, 1]) box(clock, [.36, .055, .28], [k * .14, .5, .02], dark, [0, 0, -k * .6]);
  disc(clock, .15, [0, .23, .095], CREAM);
  box(clock, [.018, .11, .01], [0, .23, .1], IRON);
  box(clock, [.08, .018, .01], [.035, .22, .1], IRON);
  const swing = live(clock, [0, 0, .04]);
  cyl(swing, [.008, .008, .27], [0, -.27, 0], BRASS);
  ball(swing, .055, [0, -.28, 0], BRASS, [1, 1, .4]);
  ctx.ticks.push(s => { swing.rotation.z = Math.sin(s * 3) * .28; });

  // 拼布床、枕頭與床頭燈
  box(root, [1.55, .24, 1.88], [3.05, .13, -2.01], wood);
  box(root, [1.6, 1.12, .12], [3.05, .1, -2.88], dark);
  for (const x of [2.3, 3.8]) {
    cyl(root, [.065, .065, 1.3], [x, 0, -2.86], wood);
    ball(root, .09, [x, 1.34, -2.86], teal);
    cyl(root, [.065, .065, .58], [x, 0, -1.12], wood);
  }
  box(root, [1.46, .25, 1.78], [3.05, .36, -2.02], CREAM, undefined, .08);
  for (const x of [2.7, 3.4]) ball(root, .3, [x, .72, -2.6], '#fffaf0', [1, .38, .65], [.25, 0, 0]);
  const patches = [teal, '#e6c784', '#c27354', '#f2e3c4', '#80aaa0'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
    box(root, [.37, .07, .315], [2.495 + i * .37, .59, -2.19 + j * .32], patches[(i * 2 + j) % 5], undefined, .025);
  box(root, [.48, .6, .48], [1.88, 0, -2.68], wood);
  box(root, [.38, .2, .03], [1.88, .3, -2.43], '#bd8753');
  cyl(root, [.05, .09, .22], [1.88, .6, -2.68], teal);
  cyl(live(root), [.11, .19, .23], [1.88, .82, -2.68], glow(ctx, '#ffd58d'));

  // 明信片書桌（目標三）與圓凳、雪靴
  box(root, [1.12, .09, 1.5], [3.22, .7, .72], wood);
  for (const x of [2.78, 3.66]) for (const z of [.1, 1.34]) cyl(root, [.055, .04, .71], [x, 0, z], dark);
  box(root, [.68, .012, .8], [3.12, .795, .8], '#efe0b8', [0, .12, 0]);
  for (let i = 0; i < 6; i++) box(root, [.05, .008, .025], [2.94 + i * .07, .81, .62 + Math.sin(i) * .12], '#b9604a', [0, i, 0]);
  for (let i = 0; i < 3; i++) box(root, [.23, .012, .16], [3.45, .8 + i * .013, 1.15], [teal, '#e7b25f', CREAM][i], [0, i * .25, 0]);
  mug(root, [3.45, .79, .72], '#b9604a');
  steam(ctx, [3.45, .94, .72]);
  cyl(root, [.13, .15, .05], [3.42, .79, .25], IRON);
  cyl(live(root), [.085, .085, .22], [3.42, .84, .25], glow(ctx, '#ffca70', .5, 2));
  cyl(root, [.04, .14, .1], [3.42, 1.06, .25], IRON);
  ring(root, [.075, .012], [3.42, 1.21, .25], BRASS);
  cyl(root, [.27, .27, .1], [3.12, .4, 1.95], teal);
  for (let i = 0; i < 3; i++) cyl(root, [.035, .03, .4], [3.12 + Math.cos(i * 2.1) * .17, 0, 1.95 + Math.sin(i * 2.1) * .17], dark);
  for (const x of [3.55, 3.76]) {
    cyl(root, [.085, .08, .28], [x, .06, 2.5], '#a96440');
    ball(root, .1, [x, .08, 2.57], '#a96440', [.85, .75, 1.4]);
    ring(root, [.08, .035], [x, .35, 2.5], CREAM, [PI / 2, 0, 0]);
  }

  // 圓織毯與山屋燈串
  ['#b9604a', '#f0dfba', teal, '#f0dfba', '#d99b50', '#f0dfba'].forEach((c, i) =>
    cyl(root, [1.5 - i * .23, 1.5 - i * .23, .004 + i * .003], [0, 0, .72], c, undefined, 48));
  const sag = x => 3.38 - Math.cos((x % 2) * PI / 2) ** 2 * .16;
  tube(back, Array.from({ length: 17 }, (_, i) => [-3.8 + i * .475, sag(-3.8 + i * .475), .15]), .012, dark);
  const bulbs = live(back), warm = glow(ctx, '#ffd27a', .5, 2.3);
  for (let x = -3.6; x < 3.8; x += .6) ball(bulbs, .05, [x, sag(x) - .055, .15], warm, [1, 1.3, 1]);

  return [
    { x: -3.18, y: 1.25, z: 1.45, tx: -2, tz: 1.45 },
    { x: .1, y: 1.12, z: -2.45, tx: .1, tz: -.8 },
    { x: 3.12, y: 1.42, z: .78, tx: 2, tz: .8 },
  ];
}

// ── 2. 角落咖啡 ─────────────────────────────────────
function cafe(ctx) {
  const { root } = ctx, red = '#b95742', butter = '#f7e2b1', wood = '#bd8450', mint = '#94b8a4';
  shell(root, { seed: 29, base: '#8d4a39', planks: ['#dcae76', '#d5a56d', '#e2b782'], wall: butter, trim: CREAM, panel: red });
  const back = backWall(root), left = leftWall(root);
  // 中央花磚鑲地
  box(root, [4.32, .006, 3.12], [0, 0, .65], red);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++)
    box(root, [.585, .012, .585], [-1.8 + i * .6, 0, -.55 + j * .6], (i + j) % 2 ? CREAM : '#d58b6d');

  // 吧檯與條紋遮棚
  box(root, [4, .9, .78], [.2, 0, -2.56], red);
  for (let i = 0; i < 8; i++) {
    box(root, [.43, .62, .04], [-1.55 + i * .5, .14, -2.16], '#cc705a');
    box(root, [.3, .46, .03], [-1.55 + i * .5, .22, -2.13], red);
  }
  box(root, [4.14, .09, .92], [.2, .9, -2.53], CREAM);
  for (let i = 0; i < 11; i++) {
    const c = i % 2 ? CREAM : red, x = -1.8 + i * .4;
    box(back, [.398, .05, .95], [x, 3, .43], c, [.5, 0, 0], 0);
    cyl(back, [.198, .198, .04], [x, 2.77, .85], c, [PI / 2, 0, 0]);
  }
  tube(back, [[-2, 2.79, .88], [.2, 2.79, .88], [2.4, 2.79, .88]], .018, BRASS);
  const bulbs = live(back), warm = glow(ctx, '#ffd88f', .45, 2);
  for (const x of [-1.4, .2, 1.8]) {
    cyl(back, [.01, .01, .22], [x, 2.5, .72], IRON);
    ball(bulbs, .11, [x, 2.43, .72], warm);
  }
  lamp(ctx, [.2, 2.2, -1.5], '#ffc578', 2, 9);

  // 咖啡機（目標二）、磨豆機、杯架與收銀機
  const m = group(root, [.2, .99, -2.53]);
  box(m, [1.05, .16, .56], [0, .03, 0], IRON);
  box(m, [1.05, .34, .34], [0, .16, -.1], mint);
  box(m, [1.1, .17, .56], [0, .43, 0], CREAM);
  box(m, [1.02, .025, .5], [0, .6, 0], BRASS);
  for (const x of [-.27, .27]) {
    cyl(m, [.085, .07, .09], [x, .35, .16], '#c9c4b9');
    cyl(m, [.024, .03, .2], [x, .26, .3], '#6b4028', [PI / 2, 0, 0]);
    mug(m, [x, .19, .17], '#fffaf0');
  }
  for (const x of [-.12, .12]) {
    disc(m, .065, [x, .515, .284], '#fffaf0');
    ring(m, [.065, .012], [x, .515, .286], BRASS);
    box(m, [.01, .045, .006], [x, .515, .29], red, [0, 0, x * 5]);
  }
  tube(m, [[.48, .45, .2], [.55, .38, .27], [.52, .2, .28]], .016, '#c9c4b9');
  for (const x of [-.36, -.18, 0, .18, .36]) mug(m, [x, .625, -.05], x % .36 ? butter : red);
  steam(ctx, [.47, 1.35, -2.32], 1.2);
  cyl(root, [.11, .13, .28], [-.8, .99, -2.55], IRON);
  cyl(root, [.16, .08, .22], [-.8, 1.27, -2.55], '#9d6a46');
  cyl(root, [.165, .165, .035], [-.8, 1.49, -2.55], IRON);
  for (const [i, c] of ['#6b4028', '#d5a15a', '#8fa873'].entries()) {
    cyl(root, [.105, .105, .25], [-1.55 + i * .24, .99, -2.62], c);
    cyl(root, [.09, .09, .05], [-1.55 + i * .24, 1.24, -2.62], wood);
  }
  box(root, [.48, .18, .42], [1.65, .99, -2.52], mint);
  box(root, [.42, .24, .08], [1.65, 1.17, -2.58], mint, [-.3, 0, 0]);
  box(root, [.3, .13, .02], [1.65, 1.23, -2.52], '#36584e', [-.3, 0, 0]);
  for (let i = 0; i < 9; i++) box(root, [.055, .025, .045], [1.57 + (i % 3) * .08, 1.17, -2.45 + Math.floor(i / 3) * .055], CREAM);
  box(back, [3.7, .07, .28], [.2, 1.8, .15], wood);
  for (let i = 0; i < 9; i++) if (i % 4 !== 3) mug(back, [-1.4 + i * .4, 1.87, .16], [red, CREAM, mint][i % 3]);

  // 甜點：肉桂捲有盤旋餅皮和糖霜
  const roll = (g, p, s = 1) => {
    const q = group(g, p);
    q.scale.setScalar(s);
    cyl(q, [.125, .14, .1], [0, 0, 0], '#c98545');
    ring(q, [.105, .025], [0, .1, 0], '#dda35f', [PI / 2, 0, 0]);
    ring(q, [.055, .022], [0, .11, 0], '#9d572e', [PI / 2, 0, 0]);
    ball(q, .035, [0, .11, 0], '#dda35f', [1, .6, 1]);
    for (let i = 0; i < 3; i++) box(q, [.2, .012, .022], [0, .128, -.055 + i * .055], '#fff5df', [0, .35, 0]);
  };
  const cake = (g, p, c) => {
    cyl(g, [.12, .12, .1], p, '#e7bd79');
    cyl(g, [.125, .125, .05], [p[0], p[1] + .1, p[2]], c);
    ball(g, .04, [p[0], p[1] + .18, p[2]], '#c8423d');
  };
  const stand = (g, [x, y, z], r = .28) => {
    cyl(g, [.04, .13, .16], [x, y, z], CREAM);
    cyl(g, [r, r, .035], [x, y + .16, z], CREAM, undefined, 28);
  };

  // 左側玻璃烘焙櫃（目標一）
  const show = group(left, [-.1, 0, .58]);
  box(show, [2.05, .52, .98], [0, 0, 0], red);
  for (let i = 0; i < 5; i++) box(show, [.33, .34, .035], [-.76 + i * .38, .09, .49], '#cc705a');
  box(show, [2.12, .07, 1.04], [0, .52, 0], CREAM);
  box(show, [1.92, .035, .7], [0, .92, -.08], '#e6d3ae');
  for (const x of [-1, 1]) for (const z of [-.46, .46]) cyl(show, [.025, .025, .75], [x, .59, z], BRASS);
  box(show, [2.12, .07, 1.04], [0, 1.31, 0], wood);
  box(show, [1.98, .72, .015], [0, .59, .47], glass());
  box(show, [.015, .72, .92], [-.99, .59, 0], glass());
  for (let i = 0; i < 6; i++) {
    roll(show, [-.8 + i * .32, .59, .2], .95);
    if (i % 2) cake(show, [-.8 + i * .32, .955, .06], '#f0a798');
    else ball(show, .14, [-.8 + i * .32, 1.02, .06], '#d99a50', [1, .55, .7]);
  }
  stand(show, [.05, 1.38, 0], .34);
  for (const [x, z] of [[-.1, .1], [.2, .1], [.05, -.15]]) roll(show, [x, 1.575, z], .9);
  roll(show, [.05, 1.68, .02], .9);

  // 黑板菜單：線條代替文字
  frame(left, [1.75, 1.12], [-.1, 2.12, .04], wood, '#38564c');
  for (let i = 0; i < 4; i++) {
    box(left, [.55 + (i % 2) * .16, .025, .01], [-.42, 2.9 - i * .18, .08], CREAM);
    box(left, [.14, .025, .01], [.08, 2.9 - i * .18, .08], '#efb775');
  }
  cyl(left, [.13, .09, .15], [.43, 2.55, .06], CREAM, undefined, 16);
  ring(left, [.06, .015], [.57, 2.63, .08], CREAM);
  for (const x of [.38, .47]) tube(left, [[x, 2.75, .08], [x + .03, 2.82, .08], [x, 2.9, .08]], .01, CREAM);

  // 圓形咖啡招牌、麵粉袋、牛奶罐
  cyl(back, [.52, .52, .07], [-3, 2.35, .06], red, [PI / 2, 0, 0], 36);
  ring(back, [.46, .025], [-3, 2.385, .11], butter);
  ball(back, .22, [-3.03, 2.38, .11], CREAM, [1, .9, .25]);
  box(back, [.5, .13, .07], [-3.03, 2.45, .12], CREAM);
  ring(back, [.09, .03], [-2.79, 2.4, .12], CREAM);
  for (const [x, z, c] of [[-3.5, -2.5, '#ead8b5'], [-3, -2.6, '#dcc398']]) {
    ball(root, .33, [x, .34, z], c, [.8, 1.05, .65]);
    cyl(root, [.17, .1, .16], [x, .64, z], c);
    ring(root, [.105, .02], [x, .66, z], red, [PI / 2, 0, 0]);
    disc(root, .1, [x, .36, z + .22], '#c98545');
  }
  cyl(root, [.17, .2, .45], [-2.38, 0, -2.55], '#d6d8cf');
  cyl(root, [.1, .17, .12], [-2.38, .45, -2.55], '#d6d8cf');
  cyl(root, [.13, .13, .06], [-2.38, .57, -2.55], mint);

  // 麵包烤爐
  const oven = glow(ctx, '#ff9d45', .7, 1.6), fire = live(root);
  box(root, [1.42, 1.48, .92], [3.08, 0, -2.48], CREAM, undefined, .08);
  for (const y of [.16, .82]) {
    box(root, [1.16, .54, .05], [3.08, y, -2.02], red);
    box(fire, [.88, .27, .025], [3.08, y + .08, -1.985], oven);
    for (const x of [2.86, 3.08, 3.3]) ball(root, .09, [x, y + .16, -1.965], '#a9602f', [1, .65, .25]);
    cyl(root, [.02, .02, .86], [3.08, y + .01, -1.95], BRASS, [0, 0, PI / 2]);
  }
  box(root, [1.5, .07, .98], [3.08, 1.48, -2.48], wood);
  for (let i = 0; i < 3; i++) {
    ball(root, .2, [2.66 + i * .42, 1.65, -2.4], '#cf8b48', [.8, .55, 1.25]);
    for (const z of [-2.5, -2.38, -2.26]) box(root, [.17, .014, .025], [2.66 + i * .42, 1.75, z], '#f0ca86', [0, .3, 0]);
  }
  frame(back, [.62, .72], [3.08, 2.35, .04], wood, mint);
  cake(back, [3.08, 2.55, .11], CREAM);

  // 窗邊圓桌與椅子（目標三）
  cyl(root, [.52, .52, .07], [3.1, .7, .52], CREAM, undefined, 36);
  ring(root, [.52, .025], [3.1, .735, .52], red, [PI / 2, 0, 0]);
  cyl(root, [.05, .05, .68], [3.1, .04, .52], IRON);
  cyl(root, [.12, .32, .06], [3.1, 0, .52], IRON);
  for (const [z, ry] of [[-.48, 0], [1.52, PI]]) {
    const q = group(root, [3.1, 0, z], ry);
    cyl(q, [.29, .27, .08], [0, .42, 0], mint);
    for (const x of [-.18, .18]) for (const k of [-.18, .18]) cyl(q, [.025, .025, .43], [x, 0, k], wood);
    tube(q, [[-.24, .45, -.18], [-.23, .85, -.25], [0, 1.02, -.27], [.23, .85, -.25], [.24, .45, -.18]], .03, wood);
    for (const x of [-.09, .09]) cyl(q, [.018, .018, .48], [x, .48, -.24], wood, [-.08, 0, 0]);
  }
  stand(root, [3.12, .77, .36], .23);
  roll(root, [3.12, .965, .36], 1.1);
  mug(root, [2.84, .79, .64], red);
  cyl(root, [.13, .13, .015], [2.84, .775, .64], CREAM);
  steam(ctx, [2.84, .94, .64]);
  ball(root, .13, [3.3, .89, .72], mint, [1, .9, 1]);
  ball(root, .03, [3.3, 1.02, .72], BRASS);
  tube(root, [[3.18, .87, .72], [3.1, .9, .72], [3.06, .98, .72]], .022, mint);
  ring(root, [.075, .016], [3.44, .9, .72], mint);

  // 綠植與花箱
  plant(root, [-3.35, 0, 1.92], red, 1.5);
  box(root, [1.15, .3, .34], [3.15, 0, 2.55], wood);
  for (let i = 0; i < 7; i++) {
    const x = 2.7 + i * .15, y = .4 + (i % 3) * .06;
    ball(root, .1, [x, .33, 2.55], '#7f9b68');
    ball(root, .055, [x, y + .04, 2.58], ['#f3b1a0', CREAM, '#e4a94d'][i % 3], [1, .7, 1]);
  }
  return [
    { x: -3.42, y: 2.08, z: .1, tx: -2.02, tz: .1 },
    { x: .2, y: 2.02, z: -2.4, tx: .2, tz: -.8 },
    { x: 3.12, y: 1.5, z: .45, tx: 2, tz: .5 },
  ];
}

// ── 3. 漫途書房 ─────────────────────────────────────
function library(ctx) {
  const { root } = ctx, rnd = seeded(97), wood = '#65412f', dark = '#432d28', green = '#375d4d', wine = '#8a4141';
  shell(root, { seed: 43, base: dark, planks: ['#80563c', '#77503a', '#895e42'], wall: '#2d4b40', side: '#345747', trim: dark });
  const back = backWall(root), left = leftWall(root);

  // 滿牆書櫃：四個格櫃，第三格上半留給圓窗
  for (let i = 0; i < 5; i++) box(back, [.09, 3.5, .5], [-3.94 + i * 1.97, 0, .25], wood);
  for (let bay = 0; bay < 4; bay++) for (let row = 0; row < 7; row++) {
    const x = -2.955 + bay * 1.97, y = .1 + row * .48;
    if (bay === 2 && row > 3) continue;
    box(back, [1.9, .05, .48], [x, y, .24], wood);
    if (bay === 0 && row < 3) continue;                              // 被樓梯平臺遮住，不擺書
    if (bay === 2 && row === 3) continue;                           // 窗臺另擺小物
    books(back, x - .87, x + .87, y + .05, .27, .3, .4, rnd);
  }
  box(back, [8, .13, .6], [0, 3.43, .29], dark);
  for (let i = 0; i < 5; i++) ball(back, .055, [-3.94 + i * 1.97, 3.5, .58], BRASS);

  // 圓形星空窗
  const sky = live(back, [.985, 2.52, 0]);
  disc(sky, .74, [0, 0, .02], scenery(ctx, '#a9cbbd', '#1d3353'));
  disc(sky, .19, [.24, .25, .03], scenery(ctx, '#f5e9bd', '#ffe9a6'));
  const starMat = scenery(ctx, '#c3dcca', '#fff4c8');
  const stars = Array.from({ length: 9 }, (_, i) =>
    ball(sky, .02, [Math.cos(i * 2.4) * (.2 + i * .045), Math.sin(i * 2.4) * (.2 + i * .045), .035], starMat));
  ctx.ticks.push((s, n) => stars.forEach((o, i) => o.scale.setScalar(.008 + n * (.012 + Math.sin(s * 2 + i * 2) * .006))));
  ring(back, [.76, .075], [.985, 2.52, .08], BRASS);
  box(back, [.045, 1.46, .05], [.985, 1.79, .08], wood);
  box(back, [1.46, .045, .05], [.985, 2.5, .08], wood);
  plant(back, [.35, 1.59, .28], '#b87955', .48);
  bookPile(back, [1.52, 1.59, .28], 2);

  // 靠牆長梯
  const ladder = group(root, [-.95, 0, -2.05]);
  ladder.rotation.x = -.14;
  for (const x of [-.25, .25]) cyl(ladder, [.035, .035, 2.8], [x, 0, 0], '#ad764b');
  for (let i = 0; i < 9; i++) box(ladder, [.5, .045, .1], [0, .24 + i * .29, 0], '#c08b57');
  tube(back, [[-1.9, 2.78, .57], [0, 2.78, .57]], .025, BRASS);

  // 書階樓梯（目標一）：側面也是書架
  const side = group(root, [-2.95, 0, 0], PI / 2);
  const steps = Array.from({ length: 6 }, (_, i) => ({ h: .25 * (i + 1), z: .8 - i * .4, d: .4 }));
  steps.push({ h: 1.5, z: -1.93, d: 1.06 });
  steps.forEach(({ h, z, d }, i) => {
    box(root, [1, h - .05, d], [-3.45, 0, z], wood, undefined, 0);
    box(root, [1.08, .06, d + .035], [-3.43, h - .06, z], '#a26d47');
    if (i < 6) box(root, [.6, .012, d], [-3.45, h, z], wine);
    for (let y = .06; y + .3 < h; y += .42) {
      const tall = Math.min(.36, h - y - .12);
      box(side, [d - .05, tall + .02, .02], [-z, y, .004], dark);
      books(side, -z - d / 2 + .04, -z + d / 2 - .04, y, .025, .06, tall, rnd);
    }
  });
  const rail = [[-2.98, .87, .8], [-2.98, 1.42, 0], [-2.98, 2.1, -1.2], [-2.98, 2.12, -2.38]];
  tube(root, rail, .035, BRASS);
  for (const [x, y, z] of rail) {
    const floor = z > .5 ? .25 : z > -.5 ? .75 : 1.5;
    cyl(root, [.025, .025, y - floor], [x, floor, z], BRASS);
  }
  ball(root, .065, [-2.98, .91, .8], BRASS);
  bookPile(root, [-3.45, .515, .4], 3);

  // 平臺上熟睡的橘貓，身體隨呼吸起伏
  cyl(root, [.38, .4, .09], [-3.45, 1.5, -1.92], wine);
  const cat = live(root, [-3.45, 1.6, -1.92], -.4), fur = '#d99655';
  ball(cat, .23, [0, .11, 0], fur, [1.2, .65, .9]);
  ball(cat, .13, [.2, .12, .13], fur);
  for (const x of [.13, .27]) cyl(cat, [0, .045, .08], [x, .21, .13], fur, undefined, 8);
  ball(cat, .035, [.21, .1, .25], CREAM, [1.2, .7, .6]);
  ring(cat, [.22, .04, PI * 1.2], [0, .04, .04], '#bd7643', [PI / 2, 0, .2]);
  ctx.ticks.push(s => { cat.scale.y = 1 + Math.sin(s * 1.7) * .045; });

  // 左牆畫作與手繪地圖
  frame(left, [1.15, .8], [-.55, 2.25, .04], BRASS, '#dcc99b');
  for (const [x, y, w, h] of [[-.8, 2.72, .2, .12], [-.5, 2.62, .15, .2], [-.28, 2.77, .16, .1]])
    ball(left, 1, [x, y, .08], '#779078', [w, h, .008]);
  tube(left, [[-.92, 2.48, .09], [-.65, 2.55, .09], [-.42, 2.5, .09], [-.2, 2.74, .09]], .009, wine);
  for (const [x, y, c] of [[-1.65, 2.55, '#b98956'], [-2.3, 2.25, '#6f8f82']]) {
    frame(left, [.48, .6], [x, y, .04], dark, CREAM);
    ball(left, .12, [x, y + .3, .075], c, [1, 1.2, .08]);
  }
  plant(root, [-3.45, 0, 1.55], '#b87955', 1.45, '#587d5d');
  bookPile(root, [-2.85, 0, 2.25], 4);

  // 展書臺（目標二）
  const desk = group(root, [.55, 0, -1.72]);
  cyl(desk, [.25, .32, .08], [0, 0, 0], dark);
  cyl(desk, [.065, .1, .78], [0, .06, 0], wood);
  ring(desk, [.085, .025], [0, .42, 0], BRASS, [PI / 2, 0, 0]);
  const slope = group(desk, [0, .87, 0]);
  slope.rotation.x = .35;
  box(slope, [.88, .06, .58], [0, 0, 0], wood);
  box(slope, [.88, .07, .04], [0, .03, .28], BRASS);
  for (const k of [-1, 1]) {
    box(slope, [.34, .035, .43], [k * .17, .075, 0], CREAM, [0, 0, k * .08]);
    for (let i = 0; i < 5; i++) box(slope, [.23, .005, .012], [k * .18, .118, -.14 + i * .065], '#9c8871', [0, 0, k * .08]);
  }
  box(slope, [.035, .012, .5], [.03, .12, .03], wine);

  // 會慢慢轉的地球儀
  const world = group(root, [3.12, 0, -1.55]);
  cyl(world, [.1, .32, .1], [0, 0, 0], dark);
  cyl(world, [.045, .07, .5], [0, .08, 0], wood);
  ring(world, [.45, .025], [0, 1.02, 0], BRASS, [0, 0, .3]);
  ring(world, [.47, .035], [0, 1.02, 0], '#ad764b', [PI / 2, 0, 0]);
  const axis = group(world, [0, 1.02, 0]);
  axis.rotation.z = -.35;
  const globe = live(axis);
  ball(globe, .4, [0, 0, 0], '#5f9190');
  for (const [lon, lat, w, h] of [[0, .4, .2, .13], [.5, -.25, .11, .18], [1.8, .3, .17, .19], [2.2, -.45, .1, .11], [3.3, .45, .24, .13], [4.2, -.35, .13, .09], [5.2, .1, .1, .17]]) {
    const p = [Math.sin(lon) * Math.cos(lat) * .385, Math.sin(lat) * .385, Math.cos(lon) * Math.cos(lat) * .385];
    ball(globe, 1, p, '#d2b875', [w, h, .025], [0, lon, 0]).lookAt(new T.Vector3(...p).multiplyScalar(2));
  }
  ctx.ticks.push(s => { globe.rotation.y = s * .18; });

  // 邊桌與檯燈
  cyl(root, [.34, .34, .06], [3.35, .6, -.15], wood);
  cyl(root, [.045, .045, .56], [3.35, .05, -.15], dark);
  cyl(root, [.1, .25, .06], [3.35, 0, -.15], dark);
  cyl(root, [.05, .14, .08], [3.42, .66, -.2], BRASS);
  cyl(root, [.022, .022, .4], [3.42, .7, -.2], BRASS);
  cyl(live(root), [.15, .28, .28], [3.42, 1.05, -.2], glow(ctx, '#f3cc7c', .4, 1.7));
  mug(root, [3.15, .66, -.06], CREAM);
  steam(ctx, [3.15, .81, -.06], .8);
  lamp(ctx, [3.05, 1.35, .1], '#ffc873', 2.5, 9);

  // 扶手椅與腳凳（目標三）
  const chair = group(root, [3.2, 0, 1.12], -.53);
  for (const x of [-.32, .32]) for (const z of [-.27, .28]) cyl(chair, [.045, .03, .16], [x, 0, z], dark);
  box(chair, [.88, .25, .78], [0, .14, 0], wine, undefined, .08);
  box(chair, [.6, .16, .62], [0, .37, .06], '#a75550', undefined, .07);
  box(chair, [.8, .82, .2], [0, .35, -.32], wine, [-.1, 0, 0], .09);
  for (const x of [-.39, .39]) {
    box(chair, [.19, .46, .72], [x, .17, .02], wine, undefined, .08);
    ball(chair, .035, [x, .5, .38], BRASS);
  }
  for (const x of [-.2, 0, .2]) for (const y of [.8, 1]) ball(chair, .025, [x, y, -.2 - (y - .8) * .1], BRASS);
  pillow(chair, [-.16, .7, -.1], '#d0a354', [-.25, .15, .15], .19);
  bookPile(chair, [.08, .53, .14], 1);
  cyl(root, [.27, .29, .23], [2.95, .08, 2.18], '#a75550');
  ring(root, [.275, .02], [2.95, .3, 2.18], BRASS, [PI / 2, 0, 0]);

  // 古典長毯
  [[4.1, 2.8, wine], [3.86, 2.56, '#d4b16d'], [3.74, 2.44, green], [2.95, 1.7, '#d4b16d'], [2.87, 1.62, wine]]
    .forEach(([w, d, c], i) => box(root, [w, .004 + i * .003, d], [0, 0, .67], c));
  for (const [x, z] of [[0, .67], [-.8, .67], [.8, .67]]) {
    cyl(root, [.27, .27, .019], [x, 0, z], '#d4b16d', undefined, 4);
    cyl(root, [.17, .17, .022], [x, 0, z], green, undefined, 4);
  }
  for (let i = 0; i < 18; i++) for (const x of [-2.1, 2.1]) box(root, [.09, .006, .025], [x, 0, -.64 + i * .154], CREAM);

  // 燈下漂浮的金色微塵
  const dust = live(root), gold = new T.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, depthWrite: false });
  const motes = Array.from({ length: 16 }, () => ball(dust, .014, [0, 0, 0], gold));
  ctx.ticks.push((s, n) => {
    gold.opacity = .25 + n * .55;
    motes.forEach((o, i) => o.position.set(
      ((i * .618) % 1 - .5) * 6 + Math.sin(s * .25 + i) * .25,
      .7 + ((i * .37 + s * .018) % 1) * 2.2,
      -1.9 + ((i * .73) % 1) * 3 + Math.cos(s * .2 + i) * .2));
  });
  return [
    { x: -3.42, y: 1.25, z: .42, tx: -2.02, tz: .45 },
    { x: .55, y: 1.52, z: -1.68, tx: .55, tz: -.75 },
    { x: 3.18, y: 1.6, z: 1.15, tx: 2, tz: 1.15 },
  ];
}

// ── 對外入口 ─────────────────────────────────────────
const rooms = { lodge, cafe, library };

export function buildRoom(id) {
  if (!Object.hasOwn(rooms, id)) throw new Error(`未知的房間：${id}`);
  const root = new T.Group();
  root.name = `room-${id}`;
  const ctx = { root, ticks: [] };
  const targets = rooms[id](ctx);
  const tick = (seconds, night = 0) => {
    const n = T.MathUtils.clamp(night, 0, 1);
    for (const update of ctx.ticks) update(seconds, n);
  };
  tick(0, 0);
  return { root, targets, tick };
}
