// Heads-up display: quest card, circular minimap with the gold route,
// compass and clock, vitals, satchel, dialog, district banners, the full
// world map, and the title / help / pause / victory screens.

import { WORLD_W, WORLD_H, LANDMARKS } from './world.js';
import { QUESTS, SIDE_GOALS } from './quests.js';
import { clamp, TAU } from './random.js';

const PANEL = 'rgba(13,30,44,0.78)';
const EDGE = 'rgba(255,214,140,0.55)';
const INK = '#fff6e3';
const DIM = '#cfe3ee';
const GOLD = '#ffb703';

function panel(g, x, y, w, h, r = 12) {
  g.fillStyle = PANEL;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = EDGE; g.lineWidth = 1.6; g.stroke();
}
function wrap(g, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (g.measureText(`${line} ${word}`).width > maxW && line) { g.fillText(line, x, yy); line = word; yy += lineH; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) g.fillText(line, x, yy);
  return yy;
}

export function drawQuestCard(g, game) {
  const q = QUESTS[game.questIndex];
  panel(g, 18, 18, 348, q ? 118 : 92);
  g.textAlign = 'left';
  g.fillStyle = GOLD; g.font = '800 13px Verdana, sans-serif';
  g.fillText(q ? `✦ TASK ${game.questIndex + 1} OF ${QUESTS.length}` : '✦ AURALIS RESTORED', 36, 44);
  g.fillStyle = INK; g.font = '700 21px Georgia, serif';
  g.fillText(q ? q.title : 'Free roam the wilds', 36, 70);
  g.fillStyle = DIM; g.font = '15px Verdana, sans-serif';
  if (q) {
    let text = q.text;
    if (q.counter === 'shards') text += `  (${game.shards}/5)`;
    if (q.counter === 'bells') text += `  (${game.bells}/3)`;
    wrap(g, text, 36, 94, 312, 19);
    const d = Math.round(Math.hypot(q.target.x - game.player.x, q.target.y - game.player.y) / 10);
    g.fillStyle = GOLD; g.font = '700 14px Verdana, sans-serif';
    g.fillText(`➤ ${d} m   ·   reward ${q.reward} coins`, 36, 126);
  } else {
    wrap(g, 'The crown shines again. Motes, landmarks and open roads remain.', 36, 94, 312, 19);
  }
}

export function drawMinimap(g, game) {
  const cx = g.canvas.width - 118, cy = 118, r = 96;
  const scale = r / 620; // world units shown around the player
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
  g.fillStyle = '#1d7a9c'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  const px = (wx) => cx + (wx - game.player.x) * scale;
  const py = (wy) => cy + (wy - game.player.y) * scale;
  g.drawImage(game.terrain, 0, 0, game.terrain.width, game.terrain.height,
    px(0), py(0), WORLD_W * scale, WORLD_H * scale);
  if (game.route?.length > 1) {
    g.strokeStyle = GOLD; g.lineWidth = 3.4; g.lineJoin = 'round';
    g.setLineDash([7, 5]); g.lineDashOffset = -game.time * 22;
    g.beginPath();
    game.route.forEach((p, i) => (i ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y))));
    g.stroke(); g.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    const x = px(l.x), y = py(l.y);
    if (Math.hypot(x - cx, y - cy) > r - 6) continue;
    g.fillStyle = '#fff6e3'; g.beginPath(); g.arc(x, y, 4.4, 0, TAU); g.fill();
    g.strokeStyle = '#31435c'; g.lineWidth = 1.6; g.stroke();
  }
  for (const n of game.npcs) {
    g.fillStyle = '#8ecae6'; g.beginPath(); g.arc(px(n.x), py(n.y), 3, 0, TAU); g.fill();
  }
  if (game.target) {
    const x = clamp(px(game.target.x), cx - r + 12, cx + r - 12);
    const y = clamp(py(game.target.y), cy - r + 12, cy + r - 12);
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
    g.fillStyle = GOLD; g.fillRect(-6, -6, 12, 12); g.restore();
  }
  g.restore();
  g.strokeStyle = EDGE; g.lineWidth = 2.4;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  g.fillStyle = PANEL; g.beginPath(); g.arc(cx, cy - r, 13, 0, TAU); g.fill();
  g.fillStyle = GOLD; g.font = '800 14px Verdana, sans-serif'; g.textAlign = 'center';
  g.fillText('N', cx, cy - r + 5);
  // player arrow
  g.save(); g.translate(cx, cy); g.rotate(game.player.heading + Math.PI / 2);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill();
  g.strokeStyle = '#31435c'; g.lineWidth = 1.6; g.stroke();
  g.restore();
  g.fillStyle = DIM; g.font = '600 12.5px Verdana, sans-serif';
  g.fillText(`${game.district} · M map`, cx, cy + r + 20);
}

export function drawCompassClock(g, game) {
  const W = g.canvas.width;
  panel(g, W / 2 - 190, 16, 380, 40, 20);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const heading = ((game.player.heading + Math.PI / 2) % TAU + TAU) % TAU; // 0 = north
  g.textAlign = 'center'; g.font = '700 14px Verdana, sans-serif';
  for (let i = -4; i <= 4; i++) {
    const idx = ((Math.round(heading / (Math.PI / 4)) + i) % 8 + 8) % 8;
    const off = (idx * Math.PI / 4 - heading + Math.PI * 3) % TAU - Math.PI;
    const x = W / 2 + off * 150;
    if (Math.abs(off) > 1.15) continue;
    g.fillStyle = i === 0 ? GOLD : DIM;
    g.fillText(dirs[idx], x, 41);
  }
  g.fillStyle = GOLD;
  g.beginPath(); g.moveTo(W / 2 - 6, 18); g.lineTo(W / 2 + 6, 18); g.lineTo(W / 2, 27); g.closePath(); g.fill();
  const hours = 6 + game.dayT * 14; // 06:00 dawn to 20:00 dusk, then night wraps
  const hh = Math.floor(hours) % 24, mm = Math.floor((hours % 1) * 60);
  const phase = game.dayT < 0.12 ? '☀ Dawn' : game.dayT < 0.62 ? '☀ Day' : game.dayT < 0.88 ? '☀ Golden hour' : '☾ Night';
  panel(g, W / 2 - 92, 64, 184, 30, 15);
  g.fillStyle = INK; g.font = '700 14px Verdana, sans-serif';
  g.fillText(`${phase}  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${game.weather === 'rain' ? '  ·  rain' : ''}`, W / 2, 84);
}

export function drawVitals(g, game) {
  const H = g.canvas.height;
  panel(g, 18, H - 112, 300, 94);
  g.textAlign = 'left';
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i < game.hearts ? '#ff6b81' : 'rgba(255,255,255,0.22)';
    const x = 44 + i * 30, y = H - 80;
    g.beginPath();
    g.moveTo(x, y + 8);
    g.bezierCurveTo(x - 13, y - 4, x - 6, y - 15, x, y - 6);
    g.bezierCurveTo(x + 6, y - 15, x + 13, y - 4, x, y + 8);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.roundRect(36, H - 60, 190, 12, 6); g.fill();
  g.fillStyle = '#7bd88f';
  g.beginPath(); g.roundRect(36, H - 60, 190 * clamp(game.stamina, 0, 1), 12, 6); g.fill();
  g.fillStyle = DIM; g.font = '600 12px Verdana, sans-serif';
  g.fillText('STAMINA', 234, H - 50);
  g.fillStyle = GOLD; g.font = '800 16px Verdana, sans-serif';
  g.fillText(`● ${game.coins}`, 36, H - 26);
  g.fillStyle = '#e0aaff';
  g.fillText(`◆ motes ${game.motes}/40`, 118, H - 26);
  g.fillStyle = '#ffd166';
  g.fillText(`✦ shards ${game.shards}/5`, 232, H - 26);
}

export function drawSatchel(g, game) {
  const W = g.canvas.width, H = g.canvas.height;
  const items = [
    ['◎', 'Map', 'M'], ['✚', game.hasMedicine ? 'Medicine' : '—', ''],
    ['⚑', game.hasKeys ? 'Skimmer key' : '—', 'F'], ['☀', `Shards ${game.shards}`, ''],
    ['♪', `Bells ${game.bells}/3`, 'E'],
  ];
  const w = items.length * 74 + 16;
  panel(g, W / 2 - w / 2, H - 92, w, 74);
  items.forEach(([icon, label, key], i) => {
    const x = W / 2 - w / 2 + 12 + i * 74;
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.roundRect(x, H - 84, 64, 58, 9); g.fill();
    g.textAlign = 'center'; g.font = '26px Verdana, sans-serif'; g.fillStyle = '#ffe9a0';
    g.fillText(icon, x + 32, H - 52);
    g.fillStyle = DIM; g.font = '600 10.5px Verdana, sans-serif';
    g.fillText(label, x + 32, H - 34);
    if (key) { g.fillStyle = GOLD; g.font = '800 11px Verdana, sans-serif'; g.fillText(key, x + 56, H - 72); }
  });
  g.fillStyle = 'rgba(255,246,227,0.85)'; g.font = '600 13px Verdana, sans-serif';
  const hint = game.player.riding
    ? 'W A S D drive · Shift boost · F step off · M map · click waypoint'
    : 'W A S D move · Shift sprint · E talk / use · F ride skimmer · M map · wheel zoom · click waypoint';
  g.fillText(hint, W / 2, H - 104);
  if (game.player.riding) {
    panel(g, W - 196, H - 104, 178, 86);
    g.fillStyle = DIM; g.font = '700 12px Verdana, sans-serif'; g.textAlign = 'center';
    g.fillText('DUNE SKIMMER', W - 107, H - 78);
    g.fillStyle = INK; g.font = '800 34px Georgia, serif';
    g.fillText(`${Math.abs(Math.round(game.vehicle.speed * 0.16))}`, W - 107, H - 42);
    g.fillStyle = DIM; g.font = '600 12px Verdana, sans-serif';
    g.fillText('km/h', W - 107, H - 26);
  }
}

export function drawPrompt(g, game) {
  if (!game.prompt) return;
  const W = g.canvas.width, H = g.canvas.height;
  g.font = '700 16px Verdana, sans-serif';
  const w = g.measureText(game.prompt).width + 44;
  panel(g, W / 2 - w / 2, H - 196, w, 38, 19);
  g.fillStyle = INK; g.textAlign = 'center';
  g.fillText(game.prompt, W / 2, H - 172);
}

export function drawDialog(g, game) {
  if (!game.dialog) return;
  const W = g.canvas.width, H = g.canvas.height;
  panel(g, W / 2 - 430, H - 216, 860, 104, 16);
  g.textAlign = 'left';
  g.fillStyle = GOLD; g.font = '800 15px Verdana, sans-serif';
  g.fillText(game.dialog.name.toUpperCase(), W / 2 - 396, H - 186);
  g.fillStyle = INK; g.font = '19px Georgia, serif';
  wrap(g, `“${game.dialog.text}”`, W / 2 - 396, H - 156, 790, 25);
  g.fillStyle = DIM; g.font = '600 13px Verdana, sans-serif'; g.textAlign = 'right';
  g.fillText('E ▸', W / 2 + 396, H - 128);
}

export function drawBanner(g, game) {
  if (game.bannerT <= 0) return;
  const W = g.canvas.width;
  const a = clamp(game.bannerT, 0, 1);
  g.save(); g.globalAlpha = a; g.textAlign = 'center';
  g.fillStyle = 'rgba(13,30,44,0.55)';
  g.beginPath(); g.roundRect(W / 2 - 300, 118, 600, 84, 16); g.fill();
  g.fillStyle = GOLD; g.font = '800 13px Verdana, sans-serif';
  g.fillText('✦  D I S C O V E R E D  ✦', W / 2, 146);
  g.fillStyle = INK; g.font = '700 38px Georgia, serif';
  g.fillText(game.banner, W / 2, 188);
  g.restore();
}

export function drawToast(g, game) {
  if (game.toastT <= 0) return;
  const W = g.canvas.width;
  g.save(); g.globalAlpha = clamp(game.toastT, 0, 1);
  g.font = '700 17px Verdana, sans-serif';
  const w = g.measureText(game.toast).width + 48;
  panel(g, W / 2 - w / 2, 216, w, 42, 21);
  g.fillStyle = '#ffe9a0'; g.textAlign = 'center';
  g.fillText(game.toast, W / 2, 243);
  g.restore();
}

export function drawWorldMap(g, game) {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = 'rgba(8,20,32,0.88)'; g.fillRect(0, 0, W, H);
  const mw = 856, mh = mw * WORLD_H / WORLD_W;
  const mx = (W - mw) / 2, my = 58;
  const px = (wx) => mx + wx / WORLD_W * mw;
  const py = (wy) => my + wy / WORLD_H * mh;
  panel(g, mx - 18, my - 52, mw + 36, mh + 92, 18);
  g.textAlign = 'center';
  g.fillStyle = INK; g.font = '700 30px Georgia, serif';
  g.fillText('◎  AURALIS — Wilds of the Sunken Crown', W / 2, my - 18);
  g.save();
  g.beginPath(); g.roundRect(mx, my, mw, mh, 12); g.clip();
  g.drawImage(game.terrain, mx, my, mw, mh);
  if (game.route?.length > 1) {
    g.strokeStyle = GOLD; g.lineWidth = 4; g.lineJoin = 'round';
    g.setLineDash([10, 7]); g.lineDashOffset = -game.time * 30;
    g.beginPath();
    game.route.forEach((p, i) => (i ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y))));
    g.stroke(); g.setLineDash([]);
  }
  g.restore();
  g.font = '700 15px Verdana, sans-serif';
  for (const l of LANDMARKS) {
    const seen = game.visited.has(l.id);
    g.fillStyle = seen ? '#fff6e3' : 'rgba(255,246,227,0.45)';
    g.beginPath(); g.arc(px(l.x), py(l.y), 6, 0, TAU); g.fill();
    g.strokeStyle = '#31435c'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(13,30,44,0.75)';
    const label = `${l.icon} ${l.name}`;
    const w = g.measureText(label).width + 16;
    g.beginPath(); g.roundRect(px(l.x) - w / 2, py(l.y) - 34, w, 23, 11); g.fill();
    g.fillStyle = seen ? '#ffeec2' : 'rgba(255,238,194,0.55)';
    g.fillText(label, px(l.x), py(l.y) - 18);
  }
  if (game.target) {
    g.save(); g.translate(px(game.target.x), py(game.target.y)); g.rotate(Math.PI / 4);
    g.fillStyle = GOLD; g.fillRect(-8, -8, 16, 16);
    g.fillStyle = '#fff3d6'; g.fillRect(-4, -4, 8, 8); g.restore();
  }
  g.save(); g.translate(px(game.player.x), py(game.player.y));
  g.rotate(game.player.heading + Math.PI / 2);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.fill();
  g.strokeStyle = '#31435c'; g.lineWidth = 2; g.stroke();
  g.restore();
  g.fillStyle = DIM; g.font = '600 14.5px Verdana, sans-serif';
  const q = QUESTS[game.questIndex];
  g.fillText(q ? `Task: ${q.text}   ·   gold route = safest road   ·   M / Esc close` : 'Free roam   ·   M / Esc close',
    W / 2, my + mh + 26);
}

function overlay(g, title, subtitle, lines, footer) {
  const W = g.canvas.width, H = g.canvas.height;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(10,26,44,0.42)');
  grad.addColorStop(0.55, 'rgba(10,26,44,0.66)');
  grad.addColorStop(1, 'rgba(8,20,34,0.9)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.fillStyle = GOLD; g.font = '800 16px Verdana, sans-serif';
  g.fillText('✦  A N   O P E N   W O R L D   ✦', W / 2, 128);
  g.fillStyle = INK; g.font = '700 92px Georgia, serif';
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 22; g.shadowOffsetY = 5;
  g.fillText(title, W / 2, 222);
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.fillStyle = '#ffe9a0'; g.font = 'italic 700 27px Georgia, serif';
  g.fillText(subtitle, W / 2, 266);
  g.fillStyle = DIM; g.font = '17px Verdana, sans-serif';
  lines.forEach((line, i) => g.fillText(line, W / 2, 330 + i * 30));
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() / 380);
  g.save(); g.globalAlpha = pulse;
  panel(g, W / 2 - 230, H - 168, 460, 56, 28);
  g.fillStyle = INK; g.font = '800 21px Verdana, sans-serif';
  g.fillText(footer, W / 2, H - 132);
  g.restore();
}

export function drawTitle(g, game) {
  overlay(g, 'AURALIS', 'Wilds of the Sunken Crown', [
    'Six districts. One drowned crown. A whole continent to cross —',
    'on foot through the Mistwood, by skimmer over the barrens,',
    'along gold routes to landmarks the tide tried to forget.',
    '',
    'W A S D move · Shift sprint · E talk / use · F ride · M map · click waypoint',
  ], '▶  Press ENTER or click to begin');
}

export function drawHelp(g) {
  overlay(g, 'Ranger’s Handbook', 'How to cross Auralis', [
    'Follow the gold route, or ignore it — every district is open from the first step.',
    'Talk to townsfolk (E). Ring bells, gather sunshards, rescue the stranded.',
    'Swimming is slow; bridges and the lake causeway are fast. The skimmer cannot swim.',
    'Click anywhere to drop a waypoint. Wheel zooms the camera. Night brings fireflies.',
    ...SIDE_GOALS.map((s) => `Side goal: ${s}`),
  ], 'Press H or Esc to return');
}

export function drawPause(g, game) {
  overlay(g, 'Paused', `${game.district} · task ${Math.min(game.questIndex + 1, QUESTS.length)} of ${QUESTS.length}`, [
    `Coins ${game.coins} · lore motes ${game.motes}/40 · sunshards ${game.shards}/5 · bells ${game.bells}/3`,
    `Landmarks discovered ${game.visited.size}/7`,
  ], 'Press P or Esc to resume');
}

export function drawVictory(g, game) {
  overlay(g, '♛', 'The Crown Shines Again', [
    'Light pours up from Lake Auralis and every tide-bell rings true.',
    `Coins ${game.coins} · lore motes ${game.motes}/40 · landmarks ${game.visited.size}/7`,
    'The wilds remain open: finish the side goals, or simply ride into the golden hour.',
  ], 'Press ENTER to keep exploring');
}
