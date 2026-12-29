// Stone physics: friction, curl, sweeping, collisions, and the sheet rules
// (hog line, back line, side lines). Fixed-substep integration keeps the
// slide stable at any frame rate and makes seeded shots reproducible.

import { SHEET, STONE_R, FRICTION, SWEPT_FRICTION, CURL_BASE,
         RESTITUTION, MIN_SPEED, POWER_MIN, POWER_MAX, clamp } from './config.js';
import { makeStone } from './state.js';

export function powerToSpeed(power) {
  return POWER_MIN + clamp(power, 0, 1) * (POWER_MAX - POWER_MIN);
}
// Inverse: the power fraction that stops a stone after `distance` pixels of
// unswept ice (v^2 = 2*a*d). The AI and the aim guide both think in weight.
export function speedForDistance(distance) {
  return Math.sqrt(2 * FRICTION * Math.max(0, distance));
}

export function deliver(g, team, angle, power, turn) {
  const s = makeStone(team, SHEET.cx, SHEET.hackY);
  const speed = powerToSpeed(power);
  s.vx = Math.cos(angle) * speed;
  s.vy = Math.sin(angle) * speed;
  s.turn = turn;
  s.moving = true;
  s.delivered = true;
  g.stones.push(s);
  g.thrown[team] += 1;
  g.active = s;
  g.phase = 'slide';
  g.sweep.heat = 1;
  return s;
}

function stepStone(g, s, dt, events) {
  if (!s.moving || s.out) return;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed <= MIN_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;

  // Sweeping only helps the delivered stone, and only while heat remains.
  const swept = g.sweep.on && s === g.active && g.sweep.heat > 0;
  const friction = FRICTION * (swept ? SWEPT_FRICTION : 1);

  // Curl: lateral acceleration grows as the stone slows, like real ice.
  // Sweeping straightens the line a little as well as extending travel.
  const curlMag = CURL_BASE * (150 / (speed + 70)) * (swept ? 0.55 : 1);
  const px = -uy * s.turn, py = ux * s.turn; // perpendicular, turn side

  s.vx += (px * curlMag - ux * friction) * dt;
  s.vy += (py * curlMag - uy * friction) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.turn * dt * (0.6 + speed / 260);

  if (s.y < SHEET.hogY) s.crossedHog = true;

  // Sheet boundaries: side lines and the back line remove a stone at once.
  if (s.x < SHEET.x + STONE_R * 0.4 || s.x > SHEET.x + SHEET.w - STONE_R * 0.4 ||
      s.y < SHEET.backY - STONE_R) {
    if (!s.out) { s.out = true; s.moving = false; events.push({ type: 'out', stone: s }); }
  }
}

function collide(a, b, events) {
  if (a.out || b.out) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const min = STONE_R * 2;
  if (d2 >= min * min || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  // Separate the overlap evenly.
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  // Equal-mass elastic exchange along the normal, with a little loss.
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  if (along >= 0) return;
  const impulse = -(1 + RESTITUTION) * along / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  const impact = Math.abs(along);
  for (const s of [a, b]) {
    s.touched = true;
    if (Math.hypot(s.vx, s.vy) > MIN_SPEED) s.moving = true;
  }
  if (impact > 18) events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, impact });
}

// Advance the slide. Returns events (clacks, stones out, hog-line removal)
// for sound and messages. `allRest` tells the caller the turn is over.
export function stepPhysics(g, dt) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of g.stones) stepStone(g, s, h, events);
    for (let a = 0; a < g.stones.length; a++) {
      for (let b = a + 1; b < g.stones.length; b++) {
        collide(g.stones[a], g.stones[b], events);
      }
    }
  }
  // Hog-line rule: a delivered stone that stops short of the far hog line
  // without touching another stone is removed from play.
  const active = g.active;
  if (active && !active.moving && !active.out && !active.crossedHog && !active.touched) {
    active.out = true;
    events.push({ type: 'hogged', stone: active });
  }
  const allRest = g.stones.every((s) => !s.moving || s.out);
  return { events, allRest };
}

// Predict where a delivery at this angle/power/turn would stop on empty ice.
// Used for the player's aim guide (a dotted preview that fades before the
// house, so reading weight is still a skill) — no collisions simulated.
export function previewPath(angle, power, turn, steps = 90) {
  const pts = [];
  let x = SHEET.cx, y = SHEET.hackY;
  const speed0 = powerToSpeed(power);
  let vx = Math.cos(angle) * speed0, vy = Math.sin(angle) * speed0;
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed <= MIN_SPEED) break;
    const ux = vx / speed, uy = vy / speed;
    const curlMag = CURL_BASE * (150 / (speed + 70));
    vx += (-uy * turn * curlMag - ux * FRICTION) * dt;
    vy += (ux * turn * curlMag - uy * FRICTION) * dt;
    x += vx * dt; y += vy * dt;
    if (i % 3 === 0) pts.push({ x, y });
    if (y < SHEET.backY || x < SHEET.x || x > SHEET.x + SHEET.w) break;
  }
  return pts;
}
