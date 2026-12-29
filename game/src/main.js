// Lanternlight Curling Club — entry point. Wires input, the game loop, AI
// turns, sweeping and sound together. Mouse aims, hold-and-release sets
// weight, Q/E picks curl, holding during the slide sweeps.

import { W, H, SHEET, clamp } from './config.js';
import { newMatch, startEnd, settleTurn, advanceAfterEndScore, setBanner } from './state.js';
import { deliver, stepPhysics } from './physics.js';
import { planAiShot, aiShouldSweep } from './ai.js';
import { drawScene, UI } from './render.js';
import { audio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
let g = newMatch(seed, 1);
const shot = params.get('shot');
if (shot) applyShot(g, shot);

const mouse = { x: SHEET.cx, y: SHEET.houseY, down: false };
let chargeDir = 1;
let restTimer = 0;

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
addEventListener('resize', resize);
resize();

function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function announce(msg) {
  g.message = msg;
  if (statusEl) statusEl.textContent = msg;
}

function startMatch() {
  const difficulty = g.difficulty;
  g = newMatch(seed + Math.floor(Math.random() * 100000), difficulty);
  g.hammer = 0; // player throws last in end 1; hammer flips by scoring
  startEnd(g);
  announce('End 1. Mira throws first — you hold the hammer.');
  audio.ui();
}

canvas.addEventListener('pointermove', (e) => {
  const p = toGame(e);
  mouse.x = p.x; mouse.y = p.y;
  if (g.phase === 'aim' && !g.paused) {
    // Aim from the hack toward the mouse, clamped to sane delivery angles.
    const angle = Math.atan2(p.y - SHEET.hackY, p.x - SHEET.cx);
    g.aim.angle = clamp(angle, -Math.PI / 2 - 0.32, -Math.PI / 2 + 0.32);
  }
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const p = toGame(e);
  mouse.down = true;
  if (g.paused) return;
  if (g.phase === 'title') {
    for (const rect of UI.difficulty) {
      if (inRect(p, rect)) { g.difficulty = rect.id; audio.ui(); return; }
    }
    if (inRect(p, UI.start)) startMatch();
    return;
  }
  if (g.phase === 'endScore' && inRect(p, UI.nextEnd)) {
    advanceAfterEndScore(g);
    announce(`End ${g.end}. ${g.hammer === 0 ? 'Your hammer.' : "Mira's hammer."}`);
    audio.ui();
    return;
  }
  if (g.phase === 'final' && inRect(p, UI.restart)) { startMatch(); return; }
  if (g.phase === 'aim') {
    g.aim.charging = true;
    chargeDir = 1;
    g.aim.power = 0.05;
  }
});

addEventListener('pointerup', () => {
  mouse.down = false;
  if (g.phase === 'aim' && g.aim.charging && !g.paused) {
    g.aim.charging = false;
    deliver(g, 0, g.aim.angle, g.aim.power, g.aim.turn);
    audio.release();
    announce('Away she goes — sweep with mouse or SPACE if it looks light!');
  }
});

addEventListener('keydown', (e) => {
  audio.unlock();
  const key = e.key.toLowerCase();
  if (key === 'p' || key === 'escape') { g.paused = !g.paused; return; }
  if (key === 'r') { startMatch(); return; }
  if (g.paused) return;
  if (key === 'q' || key === 'a') g.aim.turn = -1;
  if (key === 'e' || key === 'd') g.aim.turn = 1;
  if (key === 'arrowleft') g.aim.angle = clamp(g.aim.angle - 0.004, -Math.PI / 2 - 0.32, -Math.PI / 2 + 0.32);
  if (key === 'arrowright') g.aim.angle = clamp(g.aim.angle + 0.004, -Math.PI / 2 - 0.32, -Math.PI / 2 + 0.32);
  if (key === ' ' && !e.repeat) {
    e.preventDefault();
    if (g.phase === 'title') startMatch();
    else if (g.phase === 'aim' && !g.aim.charging) {
      g.aim.charging = true; chargeDir = 1; g.aim.power = 0.05;
    } else if (g.phase === 'endScore') advanceAfterEndScore(g);
    else if (g.phase === 'final') startMatch();
  }
  if (key === 'enter') {
    if (g.phase === 'title' || g.phase === 'final') startMatch();
    else if (g.phase === 'endScore') advanceAfterEndScore(g);
  }
});

addEventListener('keyup', (e) => {
  if (e.key === ' ' && g.phase === 'aim' && g.aim.charging && !g.paused) {
    g.aim.charging = false;
    deliver(g, 0, g.aim.angle, g.aim.power, g.aim.turn);
    audio.release();
    announce('Away she goes — sweep with mouse or SPACE if it looks light!');
  }
});

let spaceDown = false;
addEventListener('keydown', (e) => { if (e.key === ' ') spaceDown = true; });
addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'clack') audio.clack(ev.impact);
    if (ev.type === 'hogged') {
      announce(ev.stone.team === 0
        ? 'Hogged! Short of the hog line untouched — stone removed.'
        : 'Mira hogged it — stone removed.');
    }
    if (ev.type === 'out' && ev.stone === g.active) {
      announce(ev.stone.team === 0 ? 'Through the house and out the back.' : 'Mira\'s stone sails out.');
    }
  }
}

function update(dt) {
  g.time += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  // Brush trail fades.
  for (const t of g.sweep.trail) t.life -= dt * 0.55;
  g.sweep.trail = g.sweep.trail.filter((t) => t.life > 0);
  if (g.paused || g.shotMode) return;

  if (g.phase === 'aim' && g.aim.charging) {
    g.aim.power += chargeDir * dt * 0.75;
    if (g.aim.power >= 1) { g.aim.power = 1; chargeDir = -1; }
    if (g.aim.power <= 0.02) { g.aim.power = 0.02; chargeDir = 1; }
  }

  if (g.phase === 'aiThink') {
    if (!g.aiPlan) {
      g.aiPlan = planAiShot(g);
      g.aiIntent = g.aiPlan.intent;
      g.aim.power = g.aiPlan.power;
      g.aim.turn = g.aiPlan.turn;
      announce(g.aiIntent);
    }
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) {
      const plan = g.aiPlan;
      g.aiPlan = null;
      deliver(g, 1, plan.angle, plan.power, plan.turn);
      audio.release();
    }
  }

  if (g.phase === 'slide') {
    const s = g.active;
    const playerStone = s && s.team === 0;
    const wantSweep = playerStone ? (mouse.down || spaceDown) : aiShouldSweep(g);
    g.sweep.on = Boolean(wantSweep && s && s.moving && g.sweep.heat > 0);
    if (g.sweep.on) {
      g.sweep.heat = Math.max(0, g.sweep.heat - dt * 0.34);
      // Lay brush marks on the ice ahead of the stone, both sides.
      const speed = Math.hypot(s.vx, s.vy) || 1;
      const ux = s.vx / speed, uy = s.vy / speed;
      for (const side of [-1, 1]) {
        g.sweep.trail.push({
          x: s.x - uy * 44 * side + ux * 26 + Math.sin(g.time * 16 + side) * 8,
          y: s.y + ux * 44 * side + uy * 26,
          rot: Math.atan2(uy, ux) + Math.PI / 2,
          life: 0.9,
        });
      }
      if (g.sweep.trail.length > 220) g.sweep.trail.splice(0, g.sweep.trail.length - 220);
    } else {
      g.sweep.heat = Math.min(1, g.sweep.heat + dt * 0.1);
    }
    const { events, allRest } = stepPhysics(g, dt);
    handleEvents(events);
    const speed = s && !s.out ? Math.hypot(s.vx, s.vy) : 0;
    audio.setSlide(s && s.moving ? speed : 0, g.sweep.on);
    if (allRest) {
      restTimer += dt;
      if (restTimer > 0.55) {
        restTimer = 0;
        audio.setSlide(0, false);
        const wasPhase = g.phase;
        settleTurn(g);
        if (g.phase === 'endScore' || g.phase === 'final') {
          const r = g.lastEnd;
          if (r && r.scorer !== null) audio.chime(r.scorer === 0);
          if (g.phase === 'final') {
            setBanner(g, g.winner === 0 ? 'YOU WIN THE MATCH' : g.winner === null ? 'MATCH DRAWN' : 'MIRA WINS', 4);
          }
        } else if (wasPhase === 'slide') {
          announce(g.turnTeam === 0 ? 'Your stone.' : g.aiIntent || 'Mira to throw.');
        }
      }
    } else restTimer = 0;
  } else {
    audio.setSlide(0, false);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  update(dt);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  drawScene(ctx, g, mouse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
