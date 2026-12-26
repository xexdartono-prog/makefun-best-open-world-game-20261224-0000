// The continent of Auralis: six districts around a drowned crown, grown from
// one seed. Terrain classification, the road graph the route line follows,
// and every prop, house and collectible the renderer draws.

import { Rng, makeNoise, clamp, dist } from './random.js';

export const WORLD_W = 3600;
export const WORLD_H = 2600;

export const LANDMARKS = [
  { id: 'port',    name: 'Coral Port',        x: 560,  y: 2020, icon: '⚓', blurb: 'Fishing town of coral roofs and tide-bells.' },
  { id: 'mistwood',name: 'Mistwood Hollow',   x: 980,  y: 1220, icon: '♣', blurb: 'Herbalists under a permanent silver mist.' },
  { id: 'terrace', name: 'Skyroot Terrace',   x: 820,  y: 430,  icon: '▲', blurb: 'Jade highlands where sunshards fall.' },
  { id: 'falls',   name: 'Crystal Falls',     x: 2930, y: 470,  icon: '◆', blurb: 'Singing crystals and three bell towers.' },
  { id: 'watch',   name: 'Ashen Watch',       x: 3040, y: 2030, icon: '✦', blurb: 'Obsidian barrens outpost, half buried.' },
  { id: 'crown',   name: 'Sunken Crown',      x: 1850, y: 1290, icon: '♛', blurb: 'The drowned throne of the first tide-queen.' },
  { id: 'flats',   name: 'Windmill Flats',    x: 1830, y: 2160, icon: '✿', blurb: 'Golden savanna, grain, and one great mill.' },
];

export const DISTRICTS = [
  { name: 'Coral Port',      x: 560,  y: 2020, r: 430 },
  { name: 'Mistwood Hollow', x: 980,  y: 1220, r: 460 },
  { name: 'Jade Highlands',  x: 820,  y: 430,  r: 560 },
  { name: 'Crystal Falls',   x: 2930, y: 470,  r: 560 },
  { name: 'Obsidian Barrens',x: 3040, y: 2030, r: 620 },
  { name: 'Lake Auralis',    x: 1850, y: 1290, r: 560 },
  { name: 'Windmill Flats',  x: 1830, y: 2160, r: 520 },
  { name: 'Verdant Reach',   x: 1850, y: 900,  r: 700 },
];

// Road graph: junctions plus landmark doors. Edges carry the scenic waypoints
// the stamped dirt road (and the player's route line) actually follows.
const NODES = {
  port: [560, 2020], mistwood: [980, 1220], terrace: [820, 430], falls: [2930, 470],
  watch: [3040, 2030], crown: [1850, 1290], flats: [1830, 2160],
  j1: [760, 1640], j2: [1280, 1080], j3: [900, 800], j4: [1850, 760],
  j5: [2450, 900], j6: [2480, 1640], j7: [1300, 1900], j8: [1850, 1760],
  crownW: [1400, 1290], crownE: [2300, 1290],
};
const EDGES = [
  ['port', 'j1', [[640, 1840], [700, 1740]]],
  ['j1', 'mistwood', [[830, 1460], [900, 1330]]],
  ['j1', 'j7', [[980, 1720], [1150, 1830]]],
  ['j7', 'flats', [[1520, 2020], [1680, 2110]]],
  ['flats', 'j8', [[1840, 1980]]],
  ['j8', 'crown', [[1850, 1560], [1850, 1430]]],           // causeway over the lake
  ['mistwood', 'j2', [[1130, 1160]]],
  ['j2', 'crownW', [[1330, 1240]]],
  ['crownW', 'crown', [[1560, 1290], [1700, 1290]]],       // west bridge
  ['crown', 'crownE', [[2000, 1290], [2150, 1290]]],       // east bridge
  ['crownE', 'j5', [[2400, 1120]]],
  ['mistwood', 'j3', [[940, 1010]]],
  ['j3', 'terrace', [[860, 620]]],
  ['j3', 'j4', [[1250, 760], [1550, 750]]],
  ['j4', 'falls', [[2220, 640], [2580, 540]]],
  ['j4', 'j5', [[2180, 820]]],
  ['j5', 'falls', [[2720, 700]]],
  ['crownE', 'j6', [[2420, 1480]]],
  ['j6', 'watch', [[2740, 1860], [2910, 1970]]],
  ['flats', 'j6', [[2160, 2050], [2340, 1880]]],
  ['j7', 'j8', [[1560, 1840]]],
  ['j2', 'j4', [[1560, 920]]],
];

const RIVER = [[2930, 560], [2780, 760], [2620, 980], [2400, 1180], [2280, 1260]];
const LAKE = { x: 1850, y: 1290, rx: 540, ry: 400 };
const ISLAND = { x: 1850, y: 1290, rx: 285, ry: 205 };

export function buildWorld(seed = 20261224) {
  const rng = new Rng(seed);
  const noise = makeNoise(seed);

  const roadLines = EDGES.map(([a, b, mid]) => [NODES[a], ...mid, NODES[b]]);
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return dist(px, py, ax + dx * t, ay + dy * t);
  };
  const lineDist = (px, py, line) => {
    let m = 1e9;
    for (let i = 0; i < line.length - 1; i++)
      m = Math.min(m, segDist(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
    return m;
  };
  const roadDist = (px, py) => Math.min(...roadLines.map((l) => lineDist(px, py, l)));

  function isWater(x, y) {
    const shore = 250 + noise(x, y, 420) * 130;                    // west sea
    if (x < shore) return true;
    if (y > 2400 + noise(x, y, 500) * 90) return true;             // south sea
    const dl = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
    const di = ((x - ISLAND.x) / ISLAND.rx) ** 2 + ((y - ISLAND.y) / ISLAND.ry) ** 2;
    if (dl < 1 && di >= 1) return true;                            // lake ring
    if (lineDist(x, y, RIVER) < 46) return true;                   // falls river
    return false;
  }
  const onBridge = (x, y) => isWater(x, y) && roadDist(x, y) < 34;

  function biomeAt(x, y) {
    if (isWater(x, y)) return 'water';
    const n = noise(x, y, 360);
    const dLake = dist(x, y, LAKE.x, LAKE.y);
    if (dLake < 620 && dist(x, y, ISLAND.x, ISLAND.y) < 330) return 'ruins';
    if (x < 430 + n * 90 || y > 2320) return 'beach';
    if (x + (n - 0.5) * 560 > 2620 && y + (noise(x, y, 210) - 0.5) * 340 > 1560) return 'barrens';
    if (y - (n - 0.5) * 420 < 640 && x + (noise(x, y, 230) - 0.5) * 360 < 1720) return 'highlands';
    if (dist(x, y, 980, 1220) < 520 + n * 120) return 'mistwood';
    if (x + (n - 0.5) * 420 > 2520 && y - (noise(x, y, 200) - 0.5) * 320 < 980) return 'falls';
    if (y - (n - 0.5) * 380 > 1930 && x > 1180 && x + (noise(x, y, 220) - 0.5) * 380 < 2620) return 'savanna';
    if (dist(x, y, 560, 2020) < 360) return 'town';
    return 'meadow';
  }

  // ---- props -------------------------------------------------------------
  const props = [];       // {kind,x,y,s,hue,phase}
  const colliders = [];   // {x,y,r}
  const addProp = (kind, x, y, s = 1, collide = 0) => {
    props.push({ kind, x, y, s, phase: rng.next() * 6.28, hue: rng.next() });
    if (collide) colliders.push({ x, y, r: collide });
  };
  const clearOfRoads = (x, y, pad = 52) => roadDist(x, y) > pad;
  const clearOfTowns = (x, y) => LANDMARKS.every((l) => dist(x, y, l.x, l.y) > 150);

  for (let i = 0; i < 5200; i++) {
    const x = rng.range(60, WORLD_W - 60), y = rng.range(60, WORLD_H - 60);
    const b = biomeAt(x, y);
    if (b === 'water' || !clearOfRoads(x, y)) continue;
    const roll = rng.next();
    if (b === 'mistwood' && roll < 0.62 && clearOfTowns(x, y)) addProp('misttree', x, y, rng.range(0.9, 1.5), 12);
    else if (b === 'highlands' && roll < 0.5 && clearOfTowns(x, y)) addProp('pine', x, y, rng.range(0.9, 1.6), 11);
    else if (b === 'meadow' && roll < 0.3 && clearOfTowns(x, y)) addProp('oak', x, y, rng.range(0.9, 1.5), 12);
    else if (b === 'falls' && roll < 0.34 && clearOfTowns(x, y)) addProp(rng.chance(0.45) ? 'crystal' : 'oak', x, y, rng.range(0.8, 1.5), 11);
    else if (b === 'beach' && roll < 0.3) addProp('palm', x, y, rng.range(0.9, 1.4), 10);
    else if (b === 'barrens' && roll < 0.3 && clearOfTowns(x, y)) addProp(rng.chance(0.5) ? 'cactus' : 'obsidian', x, y, rng.range(0.8, 1.5), 12);
    else if (b === 'savanna' && roll < 0.16 && clearOfTowns(x, y)) addProp('acacia', x, y, rng.range(0.9, 1.4), 11);
    else if (b === 'ruins' && roll < 0.2) addProp('pillar', x, y, rng.range(0.7, 1.3), 13);
    else if (roll < 0.1) addProp('rock', x, y, rng.range(0.6, 1.3), 12);
    else if (roll < 0.34 && b !== 'barrens') addProp('flowers', x, y, rng.range(0.7, 1.3));
    else if (roll < 0.44) addProp('grass', x, y, rng.range(0.7, 1.4));
  }

  // Towns: hand-placed houses around each landmark door.
  const house = (x, y, style) => addProp(style, x, y, rng.range(0.95, 1.15), 40);
  const townRing = (cx, cy, style, count, radius) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const x = cx + Math.cos(a) * radius * rng.range(0.85, 1.25);
      const y = cy + Math.sin(a) * radius * rng.range(0.7, 1.0);
      if (!isWater(x, y) && clearOfRoads(x, y, 66)) house(x, y, style);
    }
  };
  townRing(560, 2020, 'coralhouse', 9, 185);
  townRing(980, 1220, 'mossyhouse', 7, 165);
  townRing(820, 430, 'stonehouse', 6, 170);
  townRing(2930, 470, 'crystalhouse', 6, 175);
  townRing(3040, 2030, 'adobehouse', 6, 175);
  townRing(1830, 2160, 'farmhouse', 6, 180);
  addProp('lighthouse', 372, 1880, 1.25, 30);
  addProp('windmill', 1965, 2075, 1.3, 34);
  addProp('altar', 1850, 1245, 1.2, 30);
  addProp('throne', 1850, 1155, 1.25, 26);
  for (let i = 0; i < 12; i++) { // crown colonnade, gaps where bridges land
    const a = (i / 12) * Math.PI * 2;
    if (Math.abs(Math.cos(a)) > 0.86 || Math.sin(a) > 0.86) continue;
    addProp('pillar', 1850 + Math.cos(a) * 195, 1290 + Math.sin(a) * 140, 1.25, 13);
  }
  for (const [x, y] of [[430, 2100], [400, 2180], [470, 1960]]) addProp('dock', x, y, 1);
  for (const l of LANDMARKS) { // market crates + lamps at every door
    addProp('crates', l.x + 74, l.y + 40, 1, 16);
    addProp('lamp', l.x - 66, l.y + 26, 1, 8);
    addProp('lamp', l.x + 66, l.y - 30, 1, 8);
    addProp('banner', l.x - 44, l.y - 52, 1, 8);
  }
  // Bell towers for the falls quest, spread across the north-east.
  const bells = [
    { x: 2620, y: 330, rung: false }, { x: 2930, y: 300, rung: false }, { x: 3240, y: 560, rung: false },
  ];
  for (const b of bells) addProp('belltower', b.x, b.y, 1.15, 24);

  // Collectibles: lore motes everywhere, sunshards in the highlands.
  const motes = [];
  while (motes.length < 40) {
    const x = rng.range(200, WORLD_W - 200), y = rng.range(160, WORLD_H - 160);
    if (!isWater(x, y)) motes.push({ x, y, taken: false, phase: rng.next() * 6.28 });
  }
  const shards = [[640, 300], [980, 250], [1120, 520], [700, 620], [1240, 330]]
    .map(([x, y]) => ({ x, y, taken: false, phase: rng.next() * 6.28 }));

  // ---- routing -----------------------------------------------------------
  const adjacency = new Map(Object.keys(NODES).map((k) => [k, []]));
  for (const [a, b, mid] of EDGES) {
    const line = [NODES[a], ...mid, NODES[b]];
    let len = 0;
    for (let i = 0; i < line.length - 1; i++) len += dist(...line[i], ...line[i + 1]);
    adjacency.get(a).push({ to: b, line, len });
    adjacency.get(b).push({ to: a, line: [...line].reverse(), len });
  }
  const nearestNode = (x, y) => Object.entries(NODES)
    .sort((p, q) => dist(x, y, ...p[1]) - dist(x, y, ...q[1]))[0][0];

  function routeTo(fx, fy, tx, ty) {
    const start = nearestNode(fx, fy), goal = nearestNode(tx, ty);
    const cost = new Map([[start, 0]]), prev = new Map(), open = [start];
    while (open.length) {
      open.sort((a, b) => (cost.get(a) ?? 1e18) - (cost.get(b) ?? 1e18));
      const cur = open.shift();
      if (cur === goal) break;
      for (const e of adjacency.get(cur)) {
        const c = cost.get(cur) + e.len;
        if (c < (cost.get(e.to) ?? 1e18)) { cost.set(e.to, c); prev.set(e.to, { from: cur, line: e.line }); open.push(e.to); }
      }
    }
    const legs = [];
    for (let cur = goal; cur !== start && prev.has(cur); cur = prev.get(cur).from) legs.unshift(prev.get(cur).line);
    const pts = [{ x: fx, y: fy }];
    if (!legs.length && start === goal) pts.push({ x: NODES[start][0], y: NODES[start][1] });
    for (const line of legs) for (const [x, y] of line) pts.push({ x, y });
    pts.push({ x: tx, y: ty });
    return pts.filter((p, i) => i === 0 || dist(p.x, p.y, pts[i - 1].x, pts[i - 1].y) > 24);
  }

  const districtAt = (x, y) => DISTRICTS
    .filter((d) => dist(x, y, d.x, d.y) < d.r)
    .sort((a, b) => dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y))[0]?.name ?? 'The Wilds';

  return {
    rng, noise, props, colliders, motes, shards, bells, roadLines, river: RIVER,
    isWater, onBridge, biomeAt, roadDist, routeTo, districtAt,
    lake: LAKE, island: ISLAND,
  };
}
