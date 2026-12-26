// AURALIS — Wilds of the Sunken Crown. An open-world ranger tale: cross six
// districts on foot or by dune skimmer, follow the gold route or wander,
// talk, rescue, ring, gather — and raise the crown the lake swallowed.

import { buildWorld, WORLD_W, WORLD_H, LANDMARKS } from './world.js';
import { NPCS, QUESTS } from './quests.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeTerrain, renderScene } from './render.js';
import * as hud from './hud.js';
import { clamp, dist, angleLerp, TAU } from './random.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261224;
const world = buildWorld(seed);
const terrain = makeTerrain(world);
const input = new Input(canvas);
const sound = new SoundBank();

const game = {
  world, terrain, mode: 'title', time: 0, dayT: 0.2, weather: 'clear', weatherT: 55,
  cam: { x: 700, y: 1900, zoom: 1 },
  player: { x: 640, y: 1960, dir: 1, heading: -Math.PI / 2, walk: 0, moving: false, riding: false, swimming: false },
  vehicle: { x: 716, y: 1996, angle: -0.5, speed: 0 },
  npcs: NPCS.map((n) => ({ ...n, homeX: n.x, homeY: n.y, dir: 1, walk: Math.random() * 9, moving: false, tx: n.x, ty: n.y, wait: Math.random() * 3 })),
  questIndex: 0, coins: 35, hearts: 5, stamina: 1,
  shards: 0, bells: 0, motes: 0, hasMedicine: false, hasKeys: false, passenger: false,
  visited: new Set(), district: 'Coral Port', banner: '', bannerT: 0,
  toast: '', toastT: 0, dialog: null, prompt: '',
  route: [], target: null, waypoint: null, routeT: 0,
  particles: [], musicT: 0, stepT: 0, splashT: 0, won: false,
};

const quest = () => QUESTS[game.questIndex] ?? null;
function toast(text) { game.toast = text; game.toastT = 3.4; }
function banner(name) { game.banner = name; game.bannerT = 3.2; }
function burst(x, y, colors, count = 26, speed = 190, size = 5, rect = false) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.9 + Math.random() * 0.8, maxLife: 1.7, size: size * (0.6 + Math.random()),
      color: colors[i % colors.length], rect, rot: Math.random() * TAU,
    });
  }
}
function currentTarget() {
  if (game.waypoint) return game.waypoint;
  const q = quest();
  if (!q) return null;
  if (q.id === 'rescue' && game.passenger) return { x: 3040, y: 2030 };
  if (q.id === 'shards') {
    const left = world.shards.filter((s) => !s.taken)
      .sort((a, b) => dist(game.player.x, game.player.y, a.x, a.y) - dist(game.player.x, game.player.y, b.x, b.y));
    return left[0] ? { x: left[0].x, y: left[0].y } : q.target;
  }
  if (q.id === 'bells') {
    const left = world.bells.filter((b) => !b.rung)
      .sort((a, b) => dist(game.player.x, game.player.y, a.x, a.y) - dist(game.player.x, game.player.y, b.x, b.y));
    return left[0] ? { x: left[0].x, y: left[0].y } : q.target;
  }
  return q.target;
}
function refreshRoute() {
  game.target = currentTarget();
  game.route = game.target
    ? world.routeTo(game.player.x, game.player.y, game.target.x, game.target.y)
    : [];
}
function completeQuest() {
  const q = quest();
  if (!q) return;
  game.coins += q.reward;
  game.questIndex++;
  game.waypoint = null;
  toast(`✦ Task complete: ${q.title}  (+${q.reward} coins)`);
  burst(game.player.x, game.player.y - 40, ['#ffd166', '#ffb703', '#fff3d6', '#7bd88f'], 40, 240, 5, true);
  sound.questDone();
  game.dialog = { name: 'Auralis', text: q.done };
  if (q.id === 'crown') {
    game.won = true;
    game.mode = 'victory';
    sound.fanfare();
    for (let i = 0; i < 5; i++)
      setTimeout(() => burst(game.player.x + (Math.random() - 0.5) * 520, game.player.y - 220 - Math.random() * 160,
        ['#ffd166', '#ff8fab', '#8ecae6', '#c77dff', '#7bd88f'], 46, 280, 5, true), i * 260);
  }
  refreshRoute();
}

function talkTo(npc) {
  sound.talk();
  const q = quest();
  if (npc.id === 'ines' && q?.id === 'harbor') {
    game.hasMedicine = true; game.hasKeys = true;
    completeQuest();
    return;
  }
  if (npc.id === 'saff' && q?.id === 'medicine' && game.hasMedicine) {
    game.hasMedicine = false;
    completeQuest();
    return;
  }
  if (npc.id === 'mira' && q?.id === 'rescue' && !game.passenger) {
    if (game.player.riding) {
      game.passenger = true;
      game.dialog = { name: npc.name, text: 'You came! Hold on to my maps — Ashen Watch, ranger, and step on it!' };
      toast('Mira aboard — drive her to Ashen Watch');
      refreshRoute();
    } else {
      game.dialog = { name: npc.name, text: 'Ranger! My cart is dead. Bring your skimmer — I cannot walk the barrens with these maps.' };
    }
    return;
  }
  const line = npc.lines[Math.floor(Math.random() * npc.lines.length)];
  game.dialog = { name: npc.name, text: line };
}

function nearestInteractable() {
  const p = game.player;
  let best = null;
  const consider = (d, prompt, act) => { if (d < 86 && (!best || d < best.d)) best = { d, prompt, act }; };
  for (const n of game.npcs) {
    if (n.id === 'mira' && game.passenger) continue;
    consider(dist(p.x, p.y, n.x, n.y), `E — Talk to ${n.name}`, () => talkTo(n));
  }
  for (const b of world.bells)
    if (!b.rung) consider(dist(p.x, p.y, b.x, b.y), 'E — Ring the bell tower', () => {
      b.rung = true; game.bells++; sound.bell();
      burst(b.x, b.y - 110, ['#ffd166', '#fff3d6'], 30, 200);
      toast(`🔔 Bell ${game.bells} of 3 rings over Crystal Falls`);
      if (quest()?.id === 'bells' && game.bells >= 3) completeQuest(); else refreshRoute();
    });
  consider(dist(p.x, p.y, 1850, 1245), 'E — Place the sunshards on the altar', () => {
    if (quest()?.id === 'crown' && game.shards >= 5) completeQuest();
    else game.dialog = { name: 'The Altar', text: 'Five shallow sockets wait for five sunshards. The lake holds its breath.' };
  });
  return best;
}

function collide(x, y, r) {
  let px = clamp(x, 70, WORLD_W - 70), py = clamp(y, 80, WORLD_H - 70);
  for (const c of world.colliders) {
    const d = dist(px, py, c.x, c.y), min = r + c.r;
    if (d > 0.01 && d < min) { px = c.x + (px - c.x) / d * min; py = c.y + (py - c.y) / d * min; }
  }
  return { x: px, y: py };
}

function update(dt) {
  game.time += dt;
  if (game.bannerT > 0) game.bannerT -= dt;
  if (game.toastT > 0) game.toastT -= dt;
  game.dayT = (game.dayT + dt / 300) % 1;
  game.weatherT -= dt;
  if (game.weatherT <= 0) {
    game.weather = game.weather === 'clear' && Math.random() < 0.4 ? 'rain' : 'clear';
    game.weatherT = 60 + Math.random() * 50;
    if (game.weather === 'rain') toast('🌧 Rain sweeps the wilds');
  }
  game.musicT -= dt;
  if (game.musicT <= 0 && game.mode === 'play') { sound.musicBar(game.dayT > 0.88); game.musicT = 3.4; }

  const p = game.player, v = game.vehicle;
  const axis = input.axis();

  if (game.mode === 'play') {
    // camera zoom + waypoint click
    const wheel = input.takeWheel();
    if (wheel) game.cam.zoom = clamp(game.cam.zoom * (wheel > 0 ? 0.9 : 1.11), 0.62, 1.5);
    if (input.takeClick() && !game.dialog) {
      const wx = game.cam.x + (input.mouse.x - canvas.width / 2) / game.cam.zoom;
      const wy = game.cam.y + (input.mouse.y - canvas.height / 2) / game.cam.zoom;
      game.waypoint = { x: clamp(wx, 80, WORLD_W - 80), y: clamp(wy, 80, WORLD_H - 80) };
      toast('➤ Waypoint set — gold route updated (X clears)');
      sound.pickup();
      refreshRoute();
    }
    if (input.take('x') && game.waypoint) { game.waypoint = null; refreshRoute(); toast('Waypoint cleared'); }
    if (input.take('m')) game.mode = 'map';
    if (input.take('h')) game.mode = 'help';
    if (input.take('p') || input.take('escape')) game.mode = 'pause';

    // mount / dismount
    if (input.take('f')) {
      if (p.riding) {
        p.riding = false; p.x = v.x + Math.cos(v.angle + Math.PI / 2) * 44; p.y = v.y + Math.sin(v.angle + Math.PI / 2) * 44;
        sound.engine(false);
      } else if (dist(p.x, p.y, v.x, v.y) < 96) {
        if (!game.hasKeys) { game.dialog = { name: 'Dune Skimmer', text: 'Locked. Harbormaster Ines holds the key — speak with her first.' }; }
        else { p.riding = true; sound.engine(true); toast('🏍 Dune skimmer — WASD drive, Shift boost'); }
      }
    }

    if (p.riding) {
      if (shot === 'vehicle') { v.speed = 540; v.angle = 0.03; if (v.x > 2260) v.x = 1990; }
      const want = Math.hypot(axis.x, axis.y) > 0;
      if (want) {
        const desired = Math.atan2(axis.y, axis.x);
        v.angle = angleLerp(v.angle, desired, clamp(dt * 3.4, 0, 1));
        v.speed = clamp(v.speed + dt * (input.sprint ? 560 : 420), 0, input.sprint ? 800 : 600);
      } else v.speed = Math.max(0, v.speed - dt * 520);
      const nx = v.x + Math.cos(v.angle) * v.speed * dt;
      const ny = v.y + Math.sin(v.angle) * v.speed * dt;
      if (world.isWater(nx, ny) && !world.onBridge(nx, ny)) {
        if (v.speed > 60 && game.splashT <= 0) { sound.splash(); toast('The skimmer cannot swim — find a bridge'); game.splashT = 2.5; }
        v.speed = 0;
      } else {
        const c = collide(nx, ny, 24);
        if (dist(c.x, c.y, nx, ny) > 26) v.speed *= 0.4;
        v.x = c.x; v.y = c.y;
      }
      p.x = v.x; p.y = v.y; p.heading = v.angle; p.dir = Math.cos(v.angle) >= 0 ? 1 : -1;
      p.moving = v.speed > 30; p.swimming = false;
      if (v.speed > 160 && Math.random() < 0.75)
        game.particles.push({
          x: v.x - Math.cos(v.angle) * 30, y: v.y - Math.sin(v.angle) * 30 + 8,
          vx: -Math.cos(v.angle) * 60 + (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 40,
          life: 0.55, maxLife: 0.55, size: 5 + Math.random() * 6,
          color: world.biomeAt(v.x, v.y) === 'barrens' ? 'rgba(190,130,90,0.8)' : 'rgba(216,196,150,0.8)',
        });
      if (game.passenger) {
        const mira = game.npcs.find((n) => n.id === 'mira');
        mira.x = v.x - Math.cos(v.angle) * 26; mira.y = v.y - Math.sin(v.angle) * 26 - 6;
        mira.dir = p.dir;
        if (dist(v.x, v.y, 3040, 2030) < 170) {
          game.passenger = false;
          mira.homeX = 3040; mira.homeY = 1985; mira.x = 3010; mira.y = 1995; mira.wander = 55;
          completeQuest();
        }
      }
    } else {
      p.swimming = world.isWater(p.x, p.y) && !world.onBridge(p.x, p.y);
      const sprinting = input.sprint && game.stamina > 0.02 && !p.swimming;
      const speed = p.swimming ? 108 : sprinting ? 352 : 238;
      p.moving = Math.hypot(axis.x, axis.y) > 0;
      if (p.moving) {
        p.heading = Math.atan2(axis.y, axis.x);
        p.dir = axis.x < -0.1 ? -1 : axis.x > 0.1 ? 1 : p.dir;
        p.walk += dt * (sprinting ? 13 : 10);
        const c = collide(p.x + axis.x * speed * dt, p.y + axis.y * speed * dt, 15);
        p.x = c.x; p.y = c.y;
        game.stepT -= dt;
        if (game.stepT <= 0) { sound.footstep(p.swimming); game.stepT = sprinting ? 0.24 : 0.32; }
        if (p.swimming && Math.random() < 0.4)
          game.particles.push({ x: p.x, y: p.y + 6, vx: (Math.random() - 0.5) * 40, vy: -24, life: 0.5, maxLife: 0.5, size: 3.4, color: 'rgba(220,246,255,0.9)' });
      }
      game.stamina = clamp(game.stamina + (sprinting && p.moving ? -dt * 0.32 : dt * 0.22), 0, 1);
    }
    if (game.splashT > 0) game.splashT -= dt;

    // interactions
    const near = nearestInteractable();
    game.prompt = game.dialog ? '' : near ? near.prompt
      : (!p.riding && dist(p.x, p.y, v.x, v.y) < 96 ? 'F — Ride the dune skimmer' : '');
    if (input.take('e')) {
      if (game.dialog) game.dialog = null;
      else if (near) near.act();
    }

    // pickups
    for (const m of world.motes) if (!m.taken && dist(p.x, p.y, m.x, m.y) < 46) {
      m.taken = true; game.motes++; game.coins += 3; sound.pickup();
      burst(m.x, m.y - 22, ['#e0aaff', '#c77dff', '#fff'], 16, 140, 4);
      toast(`◆ Lore mote ${game.motes}/40  (+3 coins)`);
    }
    for (const s of world.shards) if (!s.taken && dist(p.x, p.y, s.x, s.y) < 52) {
      s.taken = true; game.shards++; sound.shard();
      burst(s.x, s.y - 30, ['#ffd166', '#fff3d6'], 30, 210, 5);
      toast(`☀ Sunshard ${game.shards}/5 gathered`);
      if (quest()?.id === 'shards' && game.shards >= 5) completeQuest(); else refreshRoute();
    }
    if (game.waypoint && dist(p.x, p.y, game.waypoint.x, game.waypoint.y) < 56) {
      game.waypoint = null; toast('➤ Waypoint reached'); refreshRoute();
    }

    // discovery + district banner
    for (const l of LANDMARKS) if (!game.visited.has(l.id) && dist(p.x, p.y, l.x, l.y) < 330) {
      game.visited.add(l.id); game.coins += 15;
      banner(l.name); sound.pickup();
      toast(`${l.blurb} (+15 coins)`);
    }
    game.district = world.districtAt(p.x, p.y);

    game.routeT -= dt;
    if (game.routeT <= 0) { refreshRoute(); game.routeT = 1.6; }
  } else if (game.mode === 'map') {
    if (input.take('m') || input.take('escape') || input.takeClick()) game.mode = 'play';
  } else if (game.mode === 'help' || game.mode === 'pause') {
    if (input.take('h') || input.take('p') || input.take('escape') || input.take('enter')) game.mode = 'play';
  } else if (game.mode === 'title') {
    if (input.take('enter') || input.take(' ') || input.takeClick()) {
      sound.unlock(); game.mode = 'play'; refreshRoute();
      banner('Coral Port');
      toast('✦ Speak with Harbormaster Ines — follow the gold route');
    }
  } else if (game.mode === 'victory') {
    if (input.take('enter') || input.takeClick()) game.mode = 'play';
  }
  if (input.pressed.size || input.mouse.clicked) sound.unlock();

  // townsfolk wander their home patch
  for (const n of game.npcs) {
    if (n.id === 'mira' && game.passenger) continue;
    if (!n.wander) { n.moving = false; continue; }
    n.wait -= dt;
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d < 8 || n.wait < -6) {
      n.tx = n.homeX + (Math.random() - 0.5) * 2 * n.wander;
      n.ty = n.homeY + (Math.random() - 0.5) * 2 * n.wander;
      n.wait = 1.5 + Math.random() * 3.5;
      n.moving = false;
    } else if (n.wait <= 0) {
      n.moving = true;
      n.dir = n.tx >= n.x ? 1 : -1;
      n.walk += dt * 8;
      n.x += (n.tx - n.x) / d * 52 * dt;
      n.y += (n.ty - n.y) / d * 52 * dt;
    } else n.moving = false;
  }

  // particles + night fireflies + altar sparkles
  for (const pt of game.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += (pt.rect ? 210 : -14) * dt; pt.rot = (pt.rot || 0) + dt * 6;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  if (game.dayT > 0.86 && Math.random() < 0.5)
    game.particles.push({
      x: game.cam.x + (Math.random() - 0.5) * 1150, y: game.cam.y + (Math.random() - 0.5) * 640,
      vx: (Math.random() - 0.5) * 26, vy: -8 - Math.random() * 16,
      life: 2.2, maxLife: 2.2, size: 2.6, color: 'rgba(255,240,160,0.95)',
    });

  // camera follows with a look-ahead toward travel
  const lookX = game.player.riding ? Math.cos(game.vehicle.angle) * 90 : 0;
  const lookY = game.player.riding ? Math.sin(game.vehicle.angle) * 60 : 0;
  const tx = game.mode === 'title' ? 760 + Math.sin(game.time * 0.07) * 260 : game.player.x + lookX;
  const ty = game.mode === 'title' ? 1830 + Math.cos(game.time * 0.05) * 120 : game.player.y + lookY;
  const k = clamp(dt * 3.2, 0, 1);
  game.cam.x += (tx - game.cam.x) * k;
  game.cam.y += (ty - game.cam.y) * k;
  const vw = canvas.width / game.cam.zoom, vh = canvas.height / game.cam.zoom;
  game.cam.x = clamp(game.cam.x, vw / 2 - 160, WORLD_W - vw / 2 + 160);
  game.cam.y = clamp(game.cam.y, vh / 2 - 160, WORLD_H - vh / 2 + 160);
}

function draw() {
  renderScene(g, game);
  if (game.mode === 'title') { hud.drawTitle(g, game); return; }
  hud.drawQuestCard(g, game);
  hud.drawMinimap(g, game);
  hud.drawCompassClock(g, game);
  hud.drawVitals(g, game);
  hud.drawSatchel(g, game);
  hud.drawBanner(g, game);
  hud.drawToast(g, game);
  hud.drawPrompt(g, game);
  hud.drawDialog(g, game);
  if (game.mode === 'map') hud.drawWorldMap(g, game);
  if (game.mode === 'help') hud.drawHelp(g);
  if (game.mode === 'pause') hud.drawPause(g, game);
  if (game.mode === 'victory') hud.drawVictory(g, game);
}

// Screenshot scenes: staged through the same state the game itself uses.
function stageShot(name) {
  const p = game.player, v = game.vehicle;
  game.mode = 'play';
  game.hasKeys = true;
  if (name === 'cover') {
    game.questIndex = 1; game.hasMedicine = true; game.coins = 55;
    p.x = 712; p.y = 1752; p.heading = -0.9; p.dir = 1; p.moving = true; p.walk = 2.2;
    v.x = 786; v.y = 1814; v.angle = -0.7;
    game.dayT = 0.76; game.visited.add('port');
    banner('Coral Port');
  } else if (name === 'vehicle') {
    game.questIndex = 3; game.shards = 5; game.coins = 215; game.motes = 17;
    world.shards.forEach((s) => { s.taken = true; });
    p.riding = true;
    v.x = 2064; v.y = 1290; v.angle = 0.03; v.speed = 540;
    p.x = v.x; p.y = v.y; p.heading = v.angle;
    game.dayT = 0.34;
    ['port', 'mistwood', 'terrace', 'crown'].forEach((id) => game.visited.add(id));
    toast('🏍 Crossing the east bridge — the barrens road opens ahead');
  } else if (name === 'ruins') {
    game.questIndex = 5; game.shards = 5; game.bells = 3; game.coins = 395; game.motes = 29;
    world.shards.forEach((s) => { s.taken = true; });
    world.bells.forEach((b) => { b.rung = true; });
    p.x = 1850; p.y = 1372; p.heading = -Math.PI / 2; p.dir = 1;
    v.x = 1746; v.y = 1426; v.angle = -0.4;
    game.dayT = 0.9;
    LANDMARKS.forEach((l) => game.visited.add(l.id));
    toast('♛ The altar waits — E to place the five sunshards');
    burst(1850, 1215, ['#ffd166', '#fff3d6', '#8ecae6'], 34, 170, 4);
  } else if (name === 'map') {
    game.questIndex = 4; game.shards = 5; game.bells = 1; game.coins = 305; game.motes = 23;
    world.shards.forEach((s) => { s.taken = true; });
    world.bells[0].rung = true;
    p.x = 1830; p.y = 2130; p.heading = -Math.PI / 2;
    v.x = 1896; v.y = 2178; v.angle = -1.1;
    game.dayT = 0.42;
    ['port', 'mistwood', 'terrace', 'flats', 'crown'].forEach((id) => game.visited.add(id));
    game.mode = 'map';
  }
  game.cam.x = p.x; game.cam.y = p.y;
  game.district = world.districtAt(p.x, p.y);
  refreshRoute();
}
const shot = params.get('shot');
if (shot) stageShot(shot); else refreshRoute();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks: the same state object the loop drives, for headless play-tests.
window.__auralis = { game, world, stageShot, refreshRoute };
