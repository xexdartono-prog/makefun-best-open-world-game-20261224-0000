// Rendering Auralis: a pre-painted continent canvas (biomes, roads, bridges),
// then each frame the living layer — water sparkle, depth-sorted props and
// people, the gold route line, particles, weather and the day's light.

import { WORLD_W, WORLD_H, LANDMARKS } from './world.js';
import { clamp, lerp, TAU } from './random.js';

const BIOME_COLORS = {
  water: ['#1d7a9c', '#16617f'], beach: ['#eed9a3', '#e3c98d'], town: ['#d3bd8d', '#c2ab78'],
  meadow: ['#71ba58', '#5da84c'], mistwood: ['#43855f', '#356f4e'], highlands: ['#93c46c', '#7db25c'],
  falls: ['#54ab6e', '#43955d'], barrens: ['#54404a', '#46343f'], savanna: ['#dcb95e', '#cda94e'],
  ruins: ['#a3ad92', '#8f9a7d'],
};
const hexMix = (a, b, t) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
};

export function makeTerrain(world) {
  const S = 0.5, tile = 24;
  const c = document.createElement('canvas');
  c.width = WORLD_W * S; c.height = WORLD_H * S;
  const g = c.getContext('2d');
  for (let y = 0; y < WORLD_H; y += tile) {
    for (let x = 0; x < WORLD_W; x += tile) {
      const b = world.biomeAt(x + tile / 2, y + tile / 2);
      const [c1, c2] = BIOME_COLORS[b];
      const n = world.noise(x, y, 190) * 0.65 + world.noise(x, y, 57) * 0.35;
      g.fillStyle = hexMix(c1, c2, clamp(n, 0, 1));
      g.fillRect(x * S, y * S, tile * S + 1, tile * S + 1);
      if (b === 'highlands' && world.noise(x, y, 130) > 0.72) { g.fillStyle = '#8d9291'; g.fillRect(x * S, y * S, tile * S + 1, tile * S + 1); }
      if (b === 'barrens' && world.noise(x, y, 150) > 0.68) { g.fillStyle = '#7c4f3d'; g.fillRect(x * S, y * S, tile * S + 1, tile * S + 1); }
      if (y < 110 || x > WORLD_W - 110) { g.fillStyle = 'rgba(90,96,104,0.85)'; g.fillRect(x * S, y * S, tile * S + 1, tile * S + 1); }
    }
  }
  // Shoreline foam where land meets water.
  g.fillStyle = 'rgba(255,252,235,0.75)';
  for (let y = 0; y < WORLD_H; y += tile) for (let x = 0; x < WORLD_W; x += tile) {
    if (!world.isWater(x + 12, y + 12) &&
        (world.isWater(x - 12, y + 12) || world.isWater(x + 36, y + 12) || world.isWater(x + 12, y - 12) || world.isWater(x + 12, y + 36)))
      g.fillRect(x * S, y * S, tile * S + 1, 3);
  }
  // Dirt roads with a darker worn edge.
  const strokeRoad = (width, style) => {
    g.strokeStyle = style; g.lineWidth = width * S; g.lineJoin = 'round'; g.lineCap = 'round';
    for (const line of world.roadLines) {
      g.beginPath();
      line.forEach(([x, y], i) => (i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S)));
      g.stroke();
    }
  };
  strokeRoad(34, 'rgba(122,94,58,0.55)');
  strokeRoad(26, '#c9a86a');
  strokeRoad(17, '#d8bc82');
  // Plank bridges and the stone causeway wherever a road crosses water.
  for (const line of world.roadLines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay), steps = Math.floor(len / 17);
      for (let s = 0; s <= steps; s++) {
        const x = lerp(ax, bx, s / steps), y = lerp(ay, by, s / steps);
        if (!world.isWater(x, y)) continue;
        const ang = Math.atan2(by - ay, bx - ax);
        g.save(); g.translate(x * S, y * S); g.rotate(ang);
        g.fillStyle = '#8a6844'; g.fillRect(-9 * S, -19 * S, 18 * S, 38 * S);
        g.fillStyle = '#a37c50'; g.fillRect(-7 * S, -17 * S, 14 * S, 34 * S);
        g.fillStyle = 'rgba(70,48,26,0.6)'; g.fillRect(-1.5 * S, -19 * S, 3 * S, 38 * S);
        g.restore();
      }
    }
  }
  // Waterfall streaks below Crystal Falls.
  g.strokeStyle = 'rgba(220,246,255,0.8)'; g.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    g.beginPath(); g.moveTo((2880 + i * 26) * S, 520 * S);
    g.quadraticCurveTo((2890 + i * 26) * S, 600 * S, (2860 + i * 30) * S, 690 * S); g.stroke();
  }
  return c;
}

// ---- prop painting ---------------------------------------------------------
function shadow(g, x, y, rx, ry) {
  g.fillStyle = 'rgba(20,40,30,0.28)';
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
}
function treeCanopy(g, x, y, s, colors, phase, t) {
  const sway = Math.sin(t * 0.9 + phase) * 2.2 * s;
  shadow(g, x + 6 * s, y + 4 * s, 30 * s, 10 * s);
  g.strokeStyle = '#6b4a2f'; g.lineWidth = 7 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sway * 0.4, y - 26 * s, x + sway, y - 44 * s); g.stroke();
  const blobs = [[0, -62, 34], [-24, -46, 24], [24, -48, 25], [0, -84, 24]];
  blobs.forEach(([bx, by, r], i) => {
    g.fillStyle = colors[i % colors.length];
    g.beginPath(); g.arc(x + bx * s + sway, y + by * s, r * s, 0, TAU); g.fill();
  });
  g.fillStyle = 'rgba(255,255,220,0.20)';
  g.beginPath(); g.arc(x - 10 * s + sway, y - 76 * s, 15 * s, 0, TAU); g.fill();
}
const HOUSE_STYLES = {
  coralhouse: ['#fff3e0', '#e86a5e'], mossyhouse: ['#eef3df', '#4e7d5a'], stonehouse: ['#e8e4da', '#7a7f8c'],
  crystalhouse: ['#eaf6ff', '#7a5fd0'], adobehouse: ['#f3e2c7', '#b06a44'], farmhouse: ['#fff6e3', '#c98a3d'],
};
function drawHouse(g, p, t) {
  const [wall, roof] = HOUSE_STYLES[p.kind];
  const s = p.s, x = p.x, y = p.y;
  shadow(g, x + 8 * s, y + 6 * s, 52 * s, 15 * s);
  g.fillStyle = wall; g.fillRect(x - 40 * s, y - 44 * s, 80 * s, 46 * s);
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x - 40 * s, y - 10 * s, 80 * s, 12 * s);
  g.fillStyle = roof;
  g.beginPath(); g.moveTo(x - 50 * s, y - 42 * s); g.lineTo(x, y - 82 * s); g.lineTo(x + 50 * s, y - 42 * s); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(x - 50 * s, y - 42 * s); g.lineTo(x, y - 82 * s); g.lineTo(x, y - 42 * s); g.closePath(); g.fill();
  g.fillStyle = '#6b4a2f'; g.fillRect(x - 9 * s, y - 30 * s, 18 * s, 32 * s);
  const lit = 0.55 + 0.45 * Math.sin(t * 2 + p.phase);
  g.fillStyle = `rgba(255,${190 + Math.floor(lit * 40)},90,0.95)`;
  g.fillRect(x - 30 * s, y - 34 * s, 13 * s, 13 * s); g.fillRect(x + 17 * s, y - 34 * s, 13 * s, 13 * s);
  g.strokeStyle = '#6b4a2f'; g.lineWidth = 2 * s;
  g.strokeRect(x - 30 * s, y - 34 * s, 13 * s, 13 * s); g.strokeRect(x + 17 * s, y - 34 * s, 13 * s, 13 * s);
}
function drawProp(g, p, t) {
  const { x, y, s } = p;
  switch (p.kind) {
    case 'oak': treeCanopy(g, x, y, s, ['#3f9142', '#4fae4e', '#357f3a', '#5cbf57'], p.phase, t); break;
    case 'misttree': treeCanopy(g, x, y, s, ['#2e6f5e', '#3a8570', '#275e50', '#48957c'], p.phase, t); break;
    case 'acacia': treeCanopy(g, x, y, s * 1.05, ['#7fae3f', '#93c04c', '#6f9c36', '#a5cc5c'], p.phase, t); break;
    case 'pine': {
      shadow(g, x + 5 * s, y + 3 * s, 24 * s, 8 * s);
      g.fillStyle = '#5d4028'; g.fillRect(x - 3 * s, y - 16 * s, 6 * s, 16 * s);
      ['#2c6e4f', '#357f5c', '#3f9168'].forEach((col, i) => {
        const w = (34 - i * 8) * s, top = y - (34 + i * 26) * s;
        g.fillStyle = col;
        g.beginPath(); g.moveTo(x - w, y - 12 * s - i * 22 * s); g.lineTo(x, top); g.lineTo(x + w, y - 12 * s - i * 22 * s); g.closePath(); g.fill();
      });
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.moveTo(x - 7 * s, y - 92 * s); g.lineTo(x, y - 106 * s); g.lineTo(x + 7 * s, y - 92 * s); g.closePath(); g.fill();
      break;
    }
    case 'palm': {
      shadow(g, x + 8 * s, y + 3 * s, 26 * s, 8 * s);
      const lean = Math.sin(p.phase) * 14 * s;
      g.strokeStyle = '#8a6844'; g.lineWidth = 6 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.4, y - 40 * s, x + lean, y - 68 * s); g.stroke();
      g.strokeStyle = '#3da35d'; g.lineWidth = 5 * s;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.sin(t + p.phase) * 0.05;
        g.beginPath(); g.moveTo(x + lean, y - 68 * s);
        g.quadraticCurveTo(x + lean + Math.cos(a) * 30 * s, y - 68 * s + Math.sin(a) * 12 * s - 14 * s,
                           x + lean + Math.cos(a) * 44 * s, y - 68 * s + Math.sin(a) * 20 * s + 8 * s);
        g.stroke();
      }
      break;
    }
    case 'cactus': {
      shadow(g, x + 4 * s, y + 3 * s, 18 * s, 6 * s);
      g.fillStyle = '#3e8e5a';
      const rr = (a, b, w, h) => { g.beginPath(); g.roundRect(a, b, w, h, 8 * s); g.fill(); };
      rr(x - 8 * s, y - 58 * s, 16 * s, 58 * s); rr(x - 24 * s, y - 42 * s, 12 * s, 26 * s); rr(x + 12 * s, y - 48 * s, 12 * s, 30 * s);
      g.fillStyle = '#ff8fab'; g.beginPath(); g.arc(x, y - 60 * s, 5 * s, 0, TAU); g.fill();
      break;
    }
    case 'crystal': case 'obsidian': {
      const cols = p.kind === 'crystal' ? ['#9be7ff', '#5fc7e8', '#c9f4ff'] : ['#3a2f42', '#241c2e', '#57456b'];
      shadow(g, x + 4 * s, y + 3 * s, 22 * s, 7 * s);
      [[0, 62, 15], [-16, 40, 11], [15, 46, 12]].forEach(([ox, h, w], i) => {
        g.fillStyle = cols[i];
        g.beginPath(); g.moveTo(x + (ox - w) * s, y); g.lineTo(x + ox * s, y - h * s); g.lineTo(x + (ox + w) * s, y); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath(); g.moveTo(x + ox * s, y - h * s); g.lineTo(x + (ox + w) * s, y); g.lineTo(x + ox * s, y); g.closePath(); g.fill();
      });
      break;
    }
    case 'rock': {
      shadow(g, x + 4 * s, y + 3 * s, 22 * s, 7 * s);
      g.fillStyle = '#8d9291';
      g.beginPath(); g.moveTo(x - 22 * s, y); g.lineTo(x - 12 * s, y - 20 * s); g.lineTo(x + 6 * s, y - 27 * s);
      g.lineTo(x + 22 * s, y - 8 * s); g.lineTo(x + 20 * s, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath(); g.moveTo(x - 12 * s, y - 20 * s); g.lineTo(x + 6 * s, y - 27 * s); g.lineTo(x + 4 * s, y - 6 * s); g.closePath(); g.fill();
      break;
    }
    case 'pillar': {
      shadow(g, x + 5 * s, y + 3 * s, 18 * s, 6 * s);
      g.fillStyle = '#cfd4c2'; g.fillRect(x - 9 * s, y - 66 * s, 18 * s, 66 * s);
      g.fillStyle = '#aeb69c'; g.fillRect(x + 2 * s, y - 66 * s, 7 * s, 66 * s);
      g.fillStyle = '#e4e8d6'; g.fillRect(x - 13 * s, y - 74 * s, 26 * s, 9 * s); g.fillRect(x - 13 * s, y - 6 * s, 26 * s, 7 * s);
      g.strokeStyle = 'rgba(90,110,80,0.7)'; g.lineWidth = 2.4 * s;
      g.beginPath(); g.moveTo(x - 9 * s, y - 8 * s); g.quadraticCurveTo(x + 12 * s, y - 34 * s, x - 6 * s, y - 58 * s); g.stroke();
      break;
    }
    case 'flowers': {
      const cols = ['#ff8fab', '#ffd166', '#c77dff', '#ff6b6b', '#ffffff'];
      for (let i = 0; i < 7; i++) {
        const fx = x + Math.sin(p.phase * 7 + i * 2.4) * 20 * s, fy = y + Math.cos(p.phase * 5 + i * 1.9) * 9 * s;
        g.fillStyle = cols[(i + Math.floor(p.hue * 5)) % 5];
        g.beginPath(); g.arc(fx, fy, 3.4 * s, 0, TAU); g.fill();
        g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(fx, fy, 1.4 * s, 0, TAU); g.fill();
      }
      break;
    }
    case 'grass': {
      g.strokeStyle = 'rgba(46,110,52,0.75)'; g.lineWidth = 2 * s; g.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(t * 1.6 + p.phase + i) * 3 * s;
        g.beginPath(); g.moveTo(x + i * 5 * s, y);
        g.quadraticCurveTo(x + i * 5 * s + sway, y - 9 * s, x + i * 6 * s + sway * 1.6, y - 15 * s); g.stroke();
      }
      break;
    }
    case 'lighthouse': {
      shadow(g, x + 8 * s, y + 5 * s, 34 * s, 11 * s);
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e86a5e' : '#fff6ea'; const w = (30 - i * 3.4) * s; g.fillRect(x - w / 2, y - (i + 1) * 34 * s, w, 34 * s); }
      g.fillStyle = '#31435c'; g.fillRect(x - 15 * s, y - 196 * s, 30 * s, 22 * s);
      const glow = 0.5 + 0.5 * Math.sin(t * 1.4);
      g.fillStyle = `rgba(255,230,140,${0.55 + glow * 0.45})`;
      g.beginPath(); g.arc(x, y - 185 * s, 9 * s, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,230,140,0.16)';
      g.beginPath(); g.moveTo(x, y - 185 * s);
      g.lineTo(x + Math.cos(t * 0.5) * 340 * s, y - 185 * s + Math.sin(t * 0.5) * 90 * s - 46 * s);
      g.lineTo(x + Math.cos(t * 0.5) * 340 * s, y - 185 * s + Math.sin(t * 0.5) * 90 * s + 46 * s);
      g.closePath(); g.fill();
      break;
    }
    case 'windmill': {
      shadow(g, x + 10 * s, y + 6 * s, 46 * s, 14 * s);
      g.fillStyle = '#f3e2c7';
      g.beginPath(); g.moveTo(x - 34 * s, y); g.lineTo(x - 18 * s, y - 120 * s); g.lineTo(x + 18 * s, y - 120 * s); g.lineTo(x + 34 * s, y); g.closePath(); g.fill();
      g.fillStyle = '#b06a44';
      g.beginPath(); g.moveTo(x - 26 * s, y - 118 * s); g.lineTo(x, y - 152 * s); g.lineTo(x + 26 * s, y - 118 * s); g.closePath(); g.fill();
      g.fillStyle = '#6b4a2f'; g.fillRect(x - 9 * s, y - 34 * s, 18 * s, 34 * s);
      g.save(); g.translate(x, y - 128 * s); g.rotate(t * 0.55);
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = 'rgba(255,250,235,0.95)';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(10 * s, -14 * s); g.lineTo(12 * s, -74 * s); g.lineTo(-3 * s, -74 * s); g.closePath(); g.fill();
        g.strokeStyle = '#8a6844'; g.lineWidth = 2.4 * s; g.stroke();
      }
      g.restore();
      g.fillStyle = '#6b4a2f'; g.beginPath(); g.arc(x, y - 128 * s, 6 * s, 0, TAU); g.fill();
      break;
    }
    case 'altar': {
      shadow(g, x, y + 6 * s, 56 * s, 16 * s);
      g.fillStyle = '#b9c0a8'; g.beginPath(); g.ellipse(x, y, 54 * s, 20 * s, 0, 0, TAU); g.fill();
      g.fillStyle = '#d6dcC6'; g.beginPath(); g.ellipse(x, y - 8 * s, 42 * s, 15 * s, 0, 0, TAU); g.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        const sx = x + Math.cos(a) * 27 * s, sy = y - 10 * s + Math.sin(a) * 9 * s;
        g.fillStyle = '#8f9a7d'; g.beginPath(); g.arc(sx, sy, 6 * s, 0, TAU); g.fill();
      }
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
      g.fillStyle = `rgba(255,214,110,${0.35 + pulse * 0.4})`;
      g.beginPath(); g.arc(x, y - 26 * s, (9 + pulse * 4) * s, 0, TAU); g.fill();
      break;
    }
    case 'throne': {
      shadow(g, x, y + 6 * s, 44 * s, 13 * s);
      g.fillStyle = '#9aa58e'; g.fillRect(x - 30 * s, y - 20 * s, 60 * s, 20 * s);
      g.fillStyle = '#7e8a74';
      g.beginPath(); g.moveTo(x - 26 * s, y - 18 * s); g.lineTo(x - 26 * s, y - 88 * s); g.lineTo(x - 12 * s, y - 64 * s);
      g.lineTo(x, y - 102 * s); g.lineTo(x + 12 * s, y - 64 * s); g.lineTo(x + 26 * s, y - 88 * s); g.lineTo(x + 26 * s, y - 18 * s);
      g.closePath(); g.fill();
      g.fillStyle = '#ffd166';
      g.beginPath(); g.arc(x, y - 52 * s, 8 * s, 0, TAU); g.fill();
      break;
    }
    case 'belltower': {
      shadow(g, x + 7 * s, y + 5 * s, 34 * s, 11 * s);
      g.fillStyle = '#8a7f9e'; g.fillRect(x - 20 * s, y - 108 * s, 40 * s, 108 * s);
      g.fillStyle = '#6f6486'; g.fillRect(x + 6 * s, y - 108 * s, 14 * s, 108 * s);
      g.fillStyle = '#4a3f63';
      g.beginPath(); g.moveTo(x - 28 * s, y - 106 * s); g.lineTo(x, y - 148 * s); g.lineTo(x + 28 * s, y - 106 * s); g.closePath(); g.fill();
      const swing = Math.sin(t * 2 + p.phase) * 0.16;
      g.save(); g.translate(x, y - 104 * s); g.rotate(swing);
      g.fillStyle = '#e8b64c';
      g.beginPath(); g.moveTo(-13 * s, 26 * s); g.quadraticCurveTo(-12 * s, 2 * s, 0, 0);
      g.quadraticCurveTo(12 * s, 2 * s, 13 * s, 26 * s); g.closePath(); g.fill();
      g.fillStyle = '#c9932f'; g.fillRect(-14 * s, 24 * s, 28 * s, 5 * s);
      g.restore();
      break;
    }
    case 'dock': {
      g.fillStyle = '#8a6844'; g.fillRect(x - 70 * s, y - 12 * s, 110 * s, 24 * s);
      g.fillStyle = '#a37c50';
      for (let i = 0; i < 7; i++) g.fillRect(x + (-66 + i * 16) * s, y - 12 * s, 12 * s, 24 * s);
      g.fillStyle = '#e86a5e';
      g.beginPath(); g.moveTo(x - 52 * s, y + 26 * s); g.lineTo(x - 8 * s, y + 26 * s); g.lineTo(x - 20 * s, y + 42 * s); g.lineTo(x - 42 * s, y + 42 * s); g.closePath(); g.fill();
      g.strokeStyle = '#6b4a2f'; g.lineWidth = 3 * s;
      g.beginPath(); g.moveTo(x - 30 * s, y + 26 * s); g.lineTo(x - 30 * s, y - 16 * s); g.stroke();
      g.fillStyle = '#fff6ea';
      g.beginPath(); g.moveTo(x - 30 * s, y - 16 * s); g.lineTo(x - 30 * s, y + 20 * s); g.lineTo(x - 6 * s, y + 20 * s); g.closePath(); g.fill();
      break;
    }
    case 'crates': {
      shadow(g, x, y + 3 * s, 26 * s, 8 * s);
      g.fillStyle = '#b98a52'; g.fillRect(x - 22 * s, y - 24 * s, 24 * s, 24 * s); g.fillRect(x + 0 * s, y - 20 * s, 20 * s, 20 * s);
      g.fillStyle = '#a1763f'; g.fillRect(x - 12 * s, y - 44 * s, 22 * s, 22 * s);
      g.strokeStyle = 'rgba(90,60,30,0.7)'; g.lineWidth = 2 * s;
      g.strokeRect(x - 22 * s, y - 24 * s, 24 * s, 24 * s); g.strokeRect(x - 12 * s, y - 44 * s, 22 * s, 22 * s);
      g.fillStyle = '#7a5fd0'; g.beginPath(); g.ellipse(x + 16 * s, y - 8 * s, 9 * s, 12 * s, 0, 0, TAU); g.fill();
      break;
    }
    case 'lamp': {
      g.strokeStyle = '#31435c'; g.lineWidth = 3.4 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 46 * s); g.stroke();
      const glow = 0.6 + 0.4 * Math.sin(t * 3 + p.phase);
      g.fillStyle = `rgba(255,214,110,${0.25 * glow})`;
      g.beginPath(); g.arc(x, y - 50 * s, 17 * s, 0, TAU); g.fill();
      g.fillStyle = '#ffd97a'; g.beginPath(); g.arc(x, y - 50 * s, 6 * s, 0, TAU); g.fill();
      break;
    }
    case 'banner': {
      g.strokeStyle = '#6b4a2f'; g.lineWidth = 3.4 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 66 * s); g.stroke();
      const wave = Math.sin(t * 2.4 + p.phase) * 4 * s;
      g.fillStyle = ['#e86a5e', '#3fa7a0', '#e8b64c', '#7a5fd0'][Math.floor(p.hue * 4)];
      g.beginPath(); g.moveTo(x, y - 66 * s);
      g.quadraticCurveTo(x + 20 * s, y - 62 * s + wave, x + 38 * s, y - 56 * s + wave);
      g.quadraticCurveTo(x + 20 * s, y - 48 * s + wave, x, y - 44 * s); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.beginPath(); g.arc(x + 13 * s, y - 55 * s + wave * 0.5, 4 * s, 0, TAU); g.fill();
      break;
    }
    default: if (HOUSE_STYLES[p.kind]) drawHouse(g, p, t);
  }
}

export function drawPerson(g, x, y, opts) {
  const { hue, dir, walk, moving, swimming, player, ghost } = opts;
  const bob = moving ? Math.abs(Math.sin(walk)) * 3.4 : Math.sin(walk * 0.4) * 0.8;
  const squash = swimming ? 0.55 : 1;
  shadow(g, x, y + 3, 15, 5.5);
  if (swimming) {
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(x, y + 2, 19 + Math.sin(walk * 2) * 3, 7, 0, 0, TAU); g.stroke();
  }
  g.save();
  g.translate(x, y - bob);
  g.scale(dir < 0 ? -1 : 1, squash);
  if (ghost) g.globalAlpha = 0.72;
  const cloak = ghost ? '#bfe9ff' : `hsl(${hue * 360}, 62%, 46%)`;
  const trim = ghost ? '#ffffff' : `hsl(${(hue * 360 + 42) % 360}, 85%, 62%)`;
  // legs
  if (!swimming) {
    g.strokeStyle = '#3d4457'; g.lineWidth = 6; g.lineCap = 'round';
    const step = moving ? Math.sin(walk) * 8 : 0;
    g.beginPath(); g.moveTo(-3, -12); g.lineTo(-3 + step, 0); g.stroke();
    g.beginPath(); g.moveTo(4, -12); g.lineTo(4 - step, 0); g.stroke();
  }
  // cloak body
  g.fillStyle = cloak;
  g.beginPath();
  g.moveTo(-11, -8); g.quadraticCurveTo(-13, -30, -6, -38);
  g.lineTo(7, -38); g.quadraticCurveTo(13, -28, 11, -8);
  g.quadraticCurveTo(0, -3, -11, -8); g.closePath(); g.fill();
  g.fillStyle = trim; g.fillRect(-11, -13, 22, 4);
  // backpack / satchel
  g.fillStyle = '#8a6844'; g.beginPath(); g.roundRect(-15, -34, 9, 16, 3); g.fill();
  // arm swing
  g.strokeStyle = cloak; g.lineWidth = 6;
  const arm = moving ? Math.sin(walk) * 7 : 2;
  g.beginPath(); g.moveTo(7, -34); g.lineTo(12, -20 + arm * 0.6); g.stroke();
  g.fillStyle = '#f2c49b'; g.beginPath(); g.arc(12, -19 + arm * 0.6, 3.6, 0, TAU); g.fill();
  // head
  g.fillStyle = ghost ? '#e8f8ff' : '#f2c49b';
  g.beginPath(); g.arc(1, -46, 9.5, 0, TAU); g.fill();
  g.fillStyle = '#2c3444';
  g.beginPath(); g.arc(4.5, -47, 1.7, 0, TAU); g.fill();
  if (player) { // ranger hat + scarf
    g.fillStyle = '#e8b64c';
    g.beginPath(); g.ellipse(0, -53, 15, 4.6, -0.08, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -54, 9, Math.PI, 0); g.fill();
    g.fillStyle = '#c95f4a'; g.fillRect(-9, -56, 18, 3.6);
    g.strokeStyle = '#e86a5e'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-6, -38); g.quadraticCurveTo(-16 - (moving ? 6 : 0), -30 + Math.sin(walk * 1.4) * 2.4, -19 - (moving ? 8 : 0), -20); g.stroke();
  } else {
    g.fillStyle = `hsl(${hue * 360}, 45%, 30%)`;
    g.beginPath(); g.arc(0, -49, 9.5, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    g.fillRect(-9.5, -50, 4, 12);
  }
  g.restore();
}

export function drawSkimmer(g, v, t) {
  const { x, y, angle, speed } = v;
  shadow(g, x, y + 8, 34, 11);
  g.save(); g.translate(x, y); g.rotate(angle);
  // dust-side wheels
  g.fillStyle = '#2c3444';
  for (const [wx, wy] of [[16, -15], [16, 15], [-18, 0]]) {
    g.beginPath(); g.ellipse(wx, wy, 10, 6.4, 0, 0, TAU); g.fill();
    g.fillStyle = '#e8b64c'; g.beginPath(); g.arc(wx, wy, 3.2, 0, TAU); g.fill();
    g.fillStyle = '#2c3444';
  }
  // hull
  const grad = g.createLinearGradient(-30, 0, 34, 0);
  grad.addColorStop(0, '#c95f4a'); grad.addColorStop(0.55, '#e86a5e'); grad.addColorStop(1, '#f2997a');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(-30, -11); g.quadraticCurveTo(6, -17, 30, -6); g.quadraticCurveTo(38, 0, 30, 6);
  g.quadraticCurveTo(6, 17, -30, 11); g.quadraticCurveTo(-36, 0, -30, -11); g.closePath(); g.fill();
  g.fillStyle = '#fff3e0';
  g.beginPath(); g.ellipse(2, 0, 17, 9.5, 0, 0, TAU); g.fill();
  g.fillStyle = '#31435c';
  g.beginPath(); g.ellipse(-4, 0, 11, 7.5, 0, 0, TAU); g.fill(); // seat
  // windscreen + cargo
  g.fillStyle = 'rgba(155,231,255,0.75)';
  g.beginPath(); g.ellipse(15, 0, 6, 9, 0, -1.2, 1.2); g.fill();
  g.fillStyle = '#8a6844'; g.fillRect(-30, -8, 11, 16);
  g.strokeStyle = 'rgba(90,60,30,0.8)'; g.lineWidth = 1.6; g.strokeRect(-30, -8, 11, 16);
  // headlamp beam
  if (Math.abs(speed) > 4) {
    g.fillStyle = 'rgba(255,233,160,0.20)';
    g.beginPath(); g.moveTo(34, 0); g.lineTo(120, -26); g.lineTo(120, 26); g.closePath(); g.fill();
  }
  g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(33, 0, 4, 0, TAU); g.fill();
  g.restore();
}

// ---- the frame -------------------------------------------------------------
export function renderScene(g, game) {
  const { world, terrain, cam, player, vehicle, npcs, route, target, particles, time, dayT, weather } = game;
  const W = g.canvas.width, H = g.canvas.height;
  const zoom = cam.zoom;
  const viewW = W / zoom, viewH = H / zoom;
  const left = cam.x - viewW / 2, top = cam.y - viewH / 2;

  g.fillStyle = '#16617f'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-cam.x, -cam.y);
  g.drawImage(terrain, 0, 0, WORLD_W, WORLD_H);

  // Animated water sparkle on a coarse grid inside the view.
  g.strokeStyle = 'rgba(220,246,255,0.5)'; g.lineWidth = 2 / zoom + 0.6; g.lineCap = 'round';
  const step = 64;
  for (let y = Math.floor(top / step) * step; y < top + viewH; y += step)
    for (let x = Math.floor(left / step) * step; x < left + viewW; x += step) {
      if (!world.isWater(x, y) || world.onBridge(x, y)) continue;
      const ph = Math.sin(time * 1.7 + (x * 0.11 + y * 0.07));
      if (ph < 0.25) continue;
      g.beginPath();
      g.moveTo(x - 13, y + ph * 3);
      g.quadraticCurveTo(x, y - 4 + ph * 3, x + 13, y + ph * 3);
      g.stroke();
    }

  // Gold route line with a white casing and marching dashes.
  if (route && route.length > 1) {
    const trace = () => {
      g.beginPath();
      route.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    };
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 9; g.setLineDash([]);
    trace(); g.stroke();
    g.strokeStyle = '#ffb703'; g.lineWidth = 5.5;
    g.setLineDash([16, 12]); g.lineDashOffset = -time * 46;
    trace(); g.stroke();
    g.setLineDash([]);
  }
  if (target) {
    const bounce = Math.sin(time * 3.2) * 7;
    g.fillStyle = 'rgba(255,183,3,0.16)';
    g.beginPath(); g.ellipse(target.x, target.y, 30, 11, 0, 0, TAU); g.fill();
    const beam = g.createLinearGradient(0, target.y - 190, 0, target.y);
    beam.addColorStop(0, 'rgba(255,214,110,0)'); beam.addColorStop(1, 'rgba(255,214,110,0.5)');
    g.fillStyle = beam; g.fillRect(target.x - 7, target.y - 190, 14, 190);
    g.save(); g.translate(target.x, target.y - 64 + bounce); g.rotate(Math.PI / 4);
    g.fillStyle = '#ffb703'; g.fillRect(-13, -13, 26, 26);
    g.fillStyle = '#fff3d6'; g.fillRect(-7, -7, 14, 14);
    g.restore();
  }

  // Collectibles glow above the ground layer.
  for (const m of world.motes) {
    if (m.taken || m.x < left - 40 || m.x > left + viewW + 40 || m.y < top - 40 || m.y > top + viewH + 40) continue;
    const bobY = Math.sin(time * 2.4 + m.phase) * 5;
    g.fillStyle = 'rgba(199,125,255,0.28)';
    g.beginPath(); g.arc(m.x, m.y - 22 + bobY, 13, 0, TAU); g.fill();
    g.fillStyle = '#e0aaff';
    g.save(); g.translate(m.x, m.y - 22 + bobY); g.rotate(time * 1.8 + m.phase);
    g.fillRect(-4.6, -4.6, 9.2, 9.2); g.restore();
  }
  for (const s of world.shards) {
    if (s.taken) continue;
    const bobY = Math.sin(time * 2 + s.phase) * 6;
    g.fillStyle = 'rgba(255,214,110,0.3)';
    g.beginPath(); g.arc(s.x, s.y - 30 + bobY, 20, 0, TAU); g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.moveTo(s.x, s.y - 52 + bobY); g.lineTo(s.x + 10, s.y - 26 + bobY);
    g.lineTo(s.x, s.y - 12 + bobY); g.lineTo(s.x - 10, s.y - 26 + bobY); g.closePath(); g.fill();
    g.fillStyle = '#fff3d6';
    g.beginPath(); g.moveTo(s.x, s.y - 52 + bobY); g.lineTo(s.x + 10, s.y - 26 + bobY); g.lineTo(s.x, s.y - 26 + bobY); g.closePath(); g.fill();
  }

  // Depth-sorted living layer.
  const drawables = [];
  for (const p of world.props) {
    if (p.x < left - 130 || p.x > left + viewW + 130 || p.y < top - 190 || p.y > top + viewH + 90) continue;
    drawables.push({ y: p.y, draw: () => drawProp(g, p, time) });
  }
  for (const n of npcs) drawables.push({
    y: n.y,
    draw: () => drawPerson(g, n.x, n.y, { hue: n.hue, dir: n.dir, walk: n.walk, moving: n.moving, ghost: n.id === 'queen' }),
  });
  drawables.push({ y: vehicle.y + 2, draw: () => drawSkimmer(g, vehicle, time) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());
  // The ranger always reads clearly: gold ring underfoot, drawn last.
  g.strokeStyle = 'rgba(255,183,3,0.9)'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(player.x, player.y + 4, 19, 7.5, 0, 0, TAU); g.stroke();
  if (!player.riding) drawPerson(g, player.x, player.y, {
    hue: 0.47, dir: player.dir, walk: player.walk, moving: player.moving,
    swimming: player.swimming, player: true,
  });
  else drawPerson(g, vehicle.x - Math.cos(vehicle.angle) * 4, vehicle.y - 16, {
    hue: 0.47, dir: Math.cos(vehicle.angle) >= 0 ? 1 : -1, walk: 0, moving: false, player: true,
  });

  // Particles: dust, splashes, sparkles, confetti.
  for (const p of particles) {
    g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    g.fillStyle = p.color;
    if (p.rect) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); g.restore(); }
    else { g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;

  // Landmark name pills when close enough to read.
  g.textAlign = 'center'; g.font = '700 17px Georgia, serif';
  for (const l of LANDMARKS) {
    const d = Math.hypot(l.x - player.x, l.y - player.y);
    if (d > 780) continue;
    const label = `${l.icon} ${l.name}`;
    const w = g.measureText(label).width + 22;
    g.fillStyle = 'rgba(16,34,48,0.62)';
    g.beginPath(); g.roundRect(l.x - w / 2, l.y - 128, w, 27, 13); g.fill();
    g.fillStyle = '#ffeec2'; g.fillText(label, l.x, l.y - 109);
  }
  g.restore();

  // Day light: dawn gold, noon clear, dusk amber, night indigo.
  const sun = Math.sin(dayT * Math.PI);            // 0 at dawn/dusk edges
  const dusk = clamp(1 - Math.abs(dayT - 0.82) * 6, 0, 1) + clamp(1 - Math.abs(dayT - 0.06) * 7, 0, 1);
  const night = clamp((0.24 - sun) * 3.2, 0, 0.62);
  if (night > 0.01) { g.fillStyle = `rgba(18,24,64,${night})`; g.fillRect(0, 0, W, H); }
  if (dusk > 0.01) { g.fillStyle = `rgba(255,140,60,${dusk * 0.16})`; g.fillRect(0, 0, W, H); }
  if (weather === 'rain') {
    g.fillStyle = 'rgba(70,90,120,0.18)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(200,225,255,0.55)'; g.lineWidth = 1.4; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 173 + time * 620) % (W + 80)) - 40;
      const ry = ((i * 271 + time * 980) % (H + 60)) - 30;
      g.moveTo(rx, ry); g.lineTo(rx - 5, ry + 15);
    }
    g.stroke();
  }
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(8,18,28,0.34)');
  g.fillStyle = vig; g.fillRect(0, 0, W, H);
}
