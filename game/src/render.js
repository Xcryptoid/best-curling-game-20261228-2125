// All drawing: the lantern-lit mountain rink, ice, house, stones, sweepers,
// HUD (end / hammer / score always on screen during play), title, scoring
// and final overlays. Pure canvas, no images, no fonts beyond system stacks.

import { W, H, SHEET, STONE_R, TEAMS, DIFFICULTIES, ENDS,
         STONES_PER_TEAM, clamp, makeRng } from './config.js';
import { previewPath } from './physics.js';
import { stonesLeft } from './state.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

// Clickable regions, shared with input handling in main.js.
export const UI = {
  difficulty: DIFFICULTIES.map((d, i) => ({ x: 440 + i * 140, y: 512, w: 128, h: 44, id: i })),
  start: { x: 530, y: 576, w: 220, h: 52 },
  nextEnd: { x: 540, y: 560, w: 200, h: 48 },
  restart: { x: 540, y: 566, w: 200, h: 48 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 600, font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(13,26,43,0.92)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(148,197,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}

// ---- backdrop: night sky, pine silhouettes, snow banks, lanterns ---------
const pebbles = (() => {
  const rng = makeRng(4242);
  return Array.from({ length: 900 }, () => ({
    x: SHEET.x + rng() * SHEET.w, y: SHEET.y + rng() * SHEET.h,
    r: 0.7 + rng() * 1.5, a: 0.05 + rng() * 0.16,
  }));
})();
const pines = (() => {
  const rng = makeRng(99);
  const list = [];
  for (let i = 0; i < 46; i++) {
    const left = i % 2 === 0;
    list.push({ x: left ? 6 + rng() * 300 : 974 + rng() * 300,
                y: rng() * H, s: 0.7 + rng() * 1.1, shade: rng() });
  }
  return list;
})();

function drawBackdrop(ctx, g) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1626'); sky.addColorStop(0.55, '#0e2138'); sky.addColorStop(1, '#0a1a2e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Moon + stars.
  const rng = makeRng(13);
  ctx.fillStyle = 'rgba(226,240,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = rng() * W, y = rng() * 300;
    ctx.globalAlpha = 0.25 + rng() * 0.6;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(1186, 64, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#e8f1fb'; ctx.fill();
  ctx.beginPath(); ctx.arc(1174, 56, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#0c1c30'; ctx.fill();
  // Pine silhouettes behind the side panels.
  for (const p of pines) {
    ctx.fillStyle = p.shade > 0.5 ? 'rgba(10,38,34,0.85)' : 'rgba(8,30,28,0.9)';
    for (let tier = 0; tier < 3; tier++) {
      const wTier = (34 - tier * 8) * p.s, yTier = p.y - tier * 22 * p.s;
      ctx.beginPath();
      ctx.moveTo(p.x - wTier / 2, yTier);
      ctx.lineTo(p.x + wTier / 2, yTier);
      ctx.lineTo(p.x, yTier - 34 * p.s);
      ctx.closePath(); ctx.fill();
    }
  }
  // Snow banks flanking the sheet.
  ctx.fillStyle = '#dbeafe';
  rr(ctx, SHEET.x - 26, SHEET.y - 14, SHEET.w + 52, SHEET.h + 28, 26); ctx.fill();
  ctx.fillStyle = 'rgba(147,197,253,0.35)';
  rr(ctx, SHEET.x - 26, SHEET.y + SHEET.h - 6, SHEET.w + 52, 20, 10); ctx.fill();
  // Paper lanterns strung along both sides, warm against the cold.
  for (let i = 0; i < 7; i++) {
    const y = 84 + i * 108;
    for (const x of [SHEET.x - 44, SHEET.x + SHEET.w + 44]) {
      const flicker = 0.85 + 0.15 * Math.sin(g.time * 3.1 + i * 1.7 + x);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
      glow.addColorStop(0, `rgba(251,191,36,${0.5 * flicker})`);
      glow.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y, 11, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#fbbf24' : '#fb923c'; ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,0.65)'; ctx.lineWidth = 1;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y - 13); ctx.lineTo(x + dx, y + 13); ctx.stroke();
      }
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x - 5, y - 17, 10, 4); ctx.fillRect(x - 5, y + 13, 10, 4);
    }
  }
}

// ---- the ice --------------------------------------------------------------
function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(0, SHEET.y, 0, SHEET.y + SHEET.h);
  ice.addColorStop(0, '#eef6fd'); ice.addColorStop(0.5, '#dcecf9'); ice.addColorStop(1, '#cfe4f6');
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save();
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); ctx.clip();
  // Pebbled texture sparkle + faint skate arcs.
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(125,178,230,0.16)'; ctx.lineWidth = 7;
  for (const off of [-150, -70, 80, 160]) {
    ctx.beginPath();
    ctx.moveTo(SHEET.cx + off, SHEET.y + SHEET.h);
    ctx.quadraticCurveTo(SHEET.cx + off * 0.5, SHEET.y + SHEET.h * 0.5, SHEET.cx + off * 0.8, SHEET.y);
    ctx.stroke();
  }
  // House rings: 12-foot blue, 8-foot white, 4-foot red, button.
  const ring = (r, color) => {
    ctx.beginPath(); ctx.arc(SHEET.cx, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  };
  ring(SHEET.houseR, '#2563eb');
  ring(SHEET.houseR * 0.66, '#f8fafc');
  ring(SHEET.houseR * 0.34, '#dc2626');
  ring(15, '#f8fafc');
  ctx.beginPath(); ctx.arc(SHEET.cx, SHEET.houseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#1e3a8a'; ctx.fill();
  // Lines.
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(30,64,175,0.55)';
  ctx.beginPath(); ctx.moveTo(SHEET.cx, SHEET.y); ctx.lineTo(SHEET.cx, SHEET.y + SHEET.h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.x, SHEET.houseY); ctx.lineTo(SHEET.x + SHEET.w, SHEET.houseY); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,38,38,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(SHEET.x, SHEET.hogY); ctx.lineTo(SHEET.x + SHEET.w, SHEET.hogY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.x, SHEET.nearHogY); ctx.lineTo(SHEET.x + SHEET.w, SHEET.nearHogY); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,64,175,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x, SHEET.backY); ctx.lineTo(SHEET.x + SHEET.w, SHEET.backY); ctx.stroke();
  text(ctx, 'HOG LINE', SHEET.x + 14, SHEET.hogY - 16, 12, 'rgba(153,27,27,0.8)', 'left', 700);
  text(ctx, 'BACK LINE', SHEET.x + 14, SHEET.backY - 14, 12, 'rgba(30,64,175,0.75)', 'left', 700);
  // Hack: two footholds at the delivery end.
  for (const dx of [-16, 16]) {
    rr(ctx, SHEET.cx + dx - 13, SHEET.hackY + 14, 26, 12, 5);
    ctx.fillStyle = '#334155'; ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  text(ctx, 'HACK', SHEET.cx + 52, SHEET.hackY + 20, 12, 'rgba(51,65,85,0.8)', 'left', 700);
  ctx.restore();
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16);
  ctx.strokeStyle = 'rgba(96,165,250,0.5)'; ctx.lineWidth = 2; ctx.stroke();
}

// ---- stones, sweepers, brush trail ---------------------------------------
function drawStone(ctx, s, opts = {}) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.globalAlpha = s.out ? 0.25 : 1;
  // Shadow.
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 7, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,80,0.28)'; ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, '#cbd5e1'); body.addColorStop(0.65, '#8fa3b8'); body.addColorStop(1, '#5b7186');
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(30,41,59,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Team band.
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.74, 0, Math.PI * 2);
  ctx.fillStyle = team.main; ctx.fill();
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.74, 0, Math.PI * 2);
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  // Handle, rotated by the stone's turn.
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  rr(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fillStyle = team.dark; ctx.fill();
  rr(ctx, -11, -4.5, 22, 4, 2);
  ctx.fillStyle = team.light; ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 7 + Math.sin(opts.pulse) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5; ctx.stroke();
  }
  if (opts.active) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawSweeper(ctx, x, y, team, phase, flip) {
  // Top-down sweeper: parka body, head, and a broom working the ice ahead.
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(3, 6, 15, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,80,0.25)'; ctx.fill();
  const sway = Math.sin(phase) * 7 * flip;
  // Broom shaft + brush head on the ice in front (toward -y, the house).
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(sway, -34); ctx.stroke();
  ctx.save();
  ctx.translate(sway, -38); ctx.rotate(Math.sin(phase) * 0.35 * flip);
  rr(ctx, -17, -5, 34, 10, 4);
  ctx.fillStyle = TEAMS[team].main; ctx.fill();
  ctx.strokeStyle = TEAMS[team].dark; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
  for (let i = -14; i <= 14; i += 4) {
    ctx.beginPath(); ctx.moveTo(i, 4); ctx.lineTo(i, 9); ctx.stroke();
  }
  ctx.restore();
  // Parka + head.
  ctx.beginPath(); ctx.ellipse(0, 2, 14, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[team].dark; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[team].main; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -6, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c9a0'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -8, 7.5, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#1e293b'; ctx.fill(); // wool hat
  ctx.restore();
}

function drawBrushTrail(ctx, g) {
  for (const t of g.sweep.trail) {
    ctx.save();
    ctx.globalAlpha = clamp(t.life, 0, 1) * 0.75;
    ctx.translate(t.x, t.y); ctx.rotate(t.rot || 0);
    rr(ctx, -22, -8, 44, 16, 8);
    ctx.fillStyle = '#38bdf8'; ctx.fill();
    rr(ctx, -17, -4, 34, 8, 4);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD panels ------------------------------------------------------------
function hammerIcon(ctx, x, y, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#92400e'; ctx.fillRect(-2.5, -2, 5, 22);
  rr(ctx, -11, -13, 22, 12, 3);
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function drawLeftHud(ctx, g) {
  panel(ctx, 20, 20, 296, 760);
  text(ctx, 'LANTERNLIGHT', 168, 52, 25, '#fde68a', 'center', 800, SERIF);
  text(ctx, 'CURLING CLUB', 168, 80, 15, '#93c5fd', 'center', 700);
  ctx.strokeStyle = 'rgba(253,230,138,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(48, 100); ctx.lineTo(288, 100); ctx.stroke();

  // END + HAMMER, always on screen during play.
  text(ctx, 'END', 52, 130, 15, '#93c5fd', 'left', 700);
  text(ctx, `${Math.min(g.end, ENDS)} / ${ENDS}`, 52, 166, 42, '#ffffff', 'left', 800);
  text(ctx, 'HAMMER', 196, 130, 15, '#93c5fd', 'left', 700);
  hammerIcon(ctx, 214, 162, TEAMS[g.hammer].main);
  text(ctx, g.hammer === 0 ? 'YOURS' : "MIRA'S", 238, 166, 21, TEAMS[g.hammer].light, 'left', 800);
  text(ctx, 'last stone', 238, 188, 12, '#94a3b8', 'left', 500);

  // SCORE.
  text(ctx, 'SCORE', 168, 224, 15, '#93c5fd', 'center', 700);
  for (let t = 0; t < 2; t++) {
    const y = 262 + t * 58;
    rr(ctx, 44, y - 24, 248, 48, 10);
    ctx.fillStyle = t === 0 ? 'rgba(245,158,11,0.16)' : 'rgba(20,184,166,0.16)'; ctx.fill();
    ctx.strokeStyle = TEAMS[t].main; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(70, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[t].main; ctx.fill();
    text(ctx, TEAMS[t].name, 94, y - 8, 19, '#ffffff', 'left', 800);
    text(ctx, TEAMS[t].club, 94, y + 13, 12, '#cbd5e1', 'left', 500);
    text(ctx, String(g.total[t]), 268, y, 36, TEAMS[t].light, 'right', 800);
    if (g.turnTeam === t && (g.phase === 'aim' || g.phase === 'aiThink' || g.phase === 'slide')) {
      // Gold dot in the corner marks whose throw it is.
      ctx.beginPath(); ctx.arc(278, y - 13, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fde68a'; ctx.fill();
      ctx.strokeStyle = 'rgba(69,26,3,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // Scoreboard by end.
  text(ctx, 'SCOREBOARD', 52, 402, 14, '#93c5fd', 'left', 700);
  const colW = 44, x0 = 118;
  text(ctx, '', x0, 428, 13, '#fff');
  for (let e = 0; e < ENDS; e++) {
    text(ctx, String(e + 1), x0 + e * colW + colW / 2, 428, 14,
      e === g.end - 1 ? '#fde68a' : '#94a3b8', 'center', 700);
  }
  for (let t = 0; t < 2; t++) {
    const y = 456 + t * 30;
    text(ctx, TEAMS[t].short, 52, y, 14, TEAMS[t].light, 'left', 800);
    for (let e = 0; e < ENDS; e++) {
      const row = g.scoreByEnd[e];
      const v = row ? (t === 0 ? row.a : row.b) : null;
      rr(ctx, x0 + e * colW + 3, y - 13, colW - 6, 26, 6);
      ctx.fillStyle = e === g.end - 1 ? 'rgba(253,230,138,0.14)' : 'rgba(255,255,255,0.05)';
      ctx.fill();
      text(ctx, v === null ? '·' : String(v), x0 + e * colW + colW / 2, y, 16,
        v ? '#ffffff' : '#64748b', 'center', 700);
    }
  }

  // Stones remaining this end.
  text(ctx, 'STONES LEFT THIS END', 52, 540, 14, '#93c5fd', 'left', 700);
  for (let t = 0; t < 2; t++) {
    const y = 572 + t * 36;
    text(ctx, TEAMS[t].name, 52, y, 14, TEAMS[t].light, 'left', 800);
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      const x = 132 + i * 27;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2);
      if (i < stonesLeft(g, t)) {
        ctx.fillStyle = TEAMS[t].main; ctx.fill();
        ctx.beginPath(); ctx.arc(x - 3, y - 3, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(148,163,184,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
  }

  // Turn / status line.
  rr(ctx, 44, 656, 248, 104, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
  const status = g.message || defaultStatus(g);
  wrapText(ctx, status, 60, 682, 218, 19, 15, '#e2e8f0');
}

function defaultStatus(g) {
  if (g.phase === 'aim') return 'Your stone. Aim with the mouse, hold to charge weight, release to deliver.';
  if (g.phase === 'aiThink') return g.aiIntent || 'Mira is reading the house…';
  if (g.phase === 'slide') {
    return g.active && g.active.team === 0
      ? 'Sweep! Hold mouse or SPACE to carry it farther and straighter.'
      : 'Mira\'s stone is sliding. Watch the line.';
  }
  if (g.phase === 'endScore') return 'End scored. Counting stones glow gold.';
  if (g.phase === 'final') return 'Match over. Thanks for playing at Lanternlight.';
  return 'Welcome to the mountain rink.';
}

function wrapText(ctx, str, x, y, maxW, lineH, size, color) {
  ctx.font = `500 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, cy, size, color, 'left', 500);
      line = word; cy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color, 'left', 500);
}

function meter(ctx, x, y, w, h, frac, color, label) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  if (frac > 0.01) {
    rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * clamp(frac, 0, 1)), h - 4, (h - 4) / 2);
    ctx.fillStyle = color; ctx.fill();
  }
  if (label) text(ctx, label, x, y - 14, 13, '#93c5fd', 'left', 700);
}

function drawRightHud(ctx, g) {
  panel(ctx, 964, 20, 296, 760);
  text(ctx, 'SHOT CALL', 1112, 52, 17, '#fde68a', 'center', 800);
  // Power / weight meter with guard-draw-takeout zones.
  text(ctx, 'WEIGHT', 992, 92, 14, '#93c5fd', 'left', 700);
  const px = 992, pw = 240, py = 108;
  const zones = [[0, 0.34, '#38bdf8', 'GUARD'], [0.34, 0.68, '#4ade80', 'DRAW'], [0.68, 1, '#f87171', 'TAKEOUT']];
  for (const [a, b, color, label] of zones) {
    rr(ctx, px + a * pw + 1, py, (b - a) * pw - 2, 26, 6);
    ctx.fillStyle = color; ctx.globalAlpha = 0.32; ctx.fill(); ctx.globalAlpha = 1;
    text(ctx, label, px + (a + b) / 2 * pw, py + 44, 11, color, 'center', 700);
  }
  const markerX = px + clamp(g.aim.power, 0, 1) * pw;
  ctx.beginPath();
  ctx.moveTo(markerX, py - 6); ctx.lineTo(markerX - 8, py - 18); ctx.lineTo(markerX + 8, py - 18);
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.fillRect(markerX - 1.5, py, 3, 26);
  text(ctx, g.phase === 'aim' ? 'hold mouse / SPACE, release to throw' : 'weight of the called shot',
    1112, py + 66, 12, '#94a3b8', 'center', 500);

  // Curl direction.
  text(ctx, 'CURL', 992, 212, 14, '#93c5fd', 'left', 700);
  for (const [turn, label, sub] of [[-1, '◀ IN-TURN', 'curls left'], [1, 'OUT-TURN ▶', 'curls right']]) {
    const x = turn < 0 ? 992 : 1116;
    const selected = g.aim.turn === turn;
    rr(ctx, x, 226, 116, 52, 10);
    ctx.fillStyle = selected ? 'rgba(245,158,11,0.28)' : 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.strokeStyle = selected ? '#f59e0b' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth = selected ? 2.5 : 1.5; ctx.stroke();
    text(ctx, label, x + 58, 244, 14, selected ? '#fde68a' : '#cbd5e1', 'center', 800);
    text(ctx, sub, x + 58, 264, 11, '#94a3b8', 'center', 500);
  }
  text(ctx, 'Q / E or A / D to switch turn', 1112, 296, 12, '#94a3b8', 'center', 500);

  // Sweep heat.
  meter(ctx, 992, 344, 240, 20, g.sweep.heat,
    g.sweep.heat > 0.3 ? '#fbbf24' : '#f87171', 'SWEEP HEAT');
  text(ctx, g.sweep.on ? 'SWEEPING! carry it, carry it…' : 'hold mouse / SPACE while your stone slides',
    1112, 382, 12, g.sweep.on ? '#fde68a' : '#94a3b8', 'center', 600);

  // Mira's called shot.
  rr(ctx, 988, 408, 248, 92, 10);
  ctx.fillStyle = 'rgba(20,184,166,0.12)'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,184,166,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'MIRA, SKIP OF THE TEAL PINES', 1004, 430, 12, '#5eead4', 'left', 700);
  wrapText(ctx, g.aiIntent || '“Nice ice tonight. Your call, friend.”',
    1004, 456, 218, 19, 14, '#e2e8f0');

  // How to play, compact.
  text(ctx, 'HOW TO PLAY', 992, 532, 14, '#93c5fd', 'left', 700);
  const lines = [
    'Mouse — aim the broom line',
    'Hold + release — set weight, deliver',
    'Q / E — in-turn / out-turn curl',
    'Hold while sliding — sweep',
    '← → — fine aim   ·   P — pause',
    'R — restart match',
    '',
    'Closest stone scores; one point',
    'per stone inside the rival\'s best.',
    'Short of the hog line untouched?',
    'Removed. Blank end keeps hammer.',
  ];
  lines.forEach((line, i) => text(ctx, line, 992, 558 + i * 19, 13.5, '#cbd5e1', 'left', 500));
}

// ---- overlays --------------------------------------------------------------
function drawAimGuide(ctx, g, mouse) {
  if (g.phase !== 'aim') return;
  const pts = previewPath(g.aim.angle, g.aim.power, g.aim.turn);
  pts.forEach((p, i) => {
    const fade = 1 - i / pts.length;
    ctx.globalAlpha = 0.25 + fade * 0.65;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b'; ctx.fill();
  });
  ctx.globalAlpha = 1;
  // The stone waiting in the hack + broom marker at the mouse.
  drawStone(ctx, { team: 0, x: SHEET.cx, y: SHEET.hackY, angle: g.aim.turn * 0.5, out: false });
  if (mouse && mouse.y < SHEET.hackY - 30) {
    ctx.strokeStyle = 'rgba(245,158,11,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouse.x - 19, mouse.y); ctx.lineTo(mouse.x - 6, mouse.y);
    ctx.moveTo(mouse.x + 6, mouse.y); ctx.lineTo(mouse.x + 19, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 19); ctx.lineTo(mouse.x, mouse.y - 6);
    ctx.moveTo(mouse.x, mouse.y + 6); ctx.lineTo(mouse.x, mouse.y + 19);
    ctx.stroke();
  }
}

function drawBanner(ctx, g) {
  if (g.bannerT <= 0 || !g.banner) return;
  const alpha = clamp(Math.min(g.bannerT, 0.6) / 0.6, 0, 1);
  ctx.save(); ctx.globalAlpha = alpha;
  rr(ctx, 440, 776 - 34, 400, 40, 20);
  ctx.fillStyle = 'rgba(10,22,38,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(253,230,138,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, g.banner, 640, 762, 17, '#fde68a', 'center', 800);
  ctx.restore();
}

function button(ctx, rect, label, opts = {}) {
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = opts.primary ? '#f59e0b' : (opts.selected ? 'rgba(245,158,11,0.3)' : 'rgba(255,255,255,0.07)');
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#fcd34d' : (opts.selected ? '#f59e0b' : 'rgba(148,163,184,0.5)');
  ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, opts.size || 17,
    opts.primary ? '#451a03' : '#ffffff', 'center', 800);
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(6,15,28,0.62)';
  ctx.fillRect(SHEET.x - 26, 0, SHEET.w + 52, H);
  panel(ctx, 400, 118, 480, 540, 'rgba(10,24,42,0.94)');
  text(ctx, 'LANTERNLIGHT', 640, 176, 46, '#fde68a', 'center', 800, SERIF);
  text(ctx, 'CURLING CLUB', 640, 216, 24, '#93c5fd', 'center', 700);
  text(ctx, 'Four ends under the lanterns against Mira,', 640, 256, 16, '#e2e8f0', 'center', 500);
  text(ctx, 'skip of the Teal Pines. Six stones a side.', 640, 280, 16, '#e2e8f0', 'center', 500);
  const how = [
    '🎯  Aim with the mouse — the dotted line is your broom',
    '💪  Hold to charge weight, release to deliver',
    '🌀  Q / E picks in-turn or out-turn curl',
    '🧹  Hold while it slides to sweep it farther',
    '🏆  Closest to the button scores the end',
  ];
  how.forEach((line, i) => text(ctx, line, 640, 322 + i * 30, 16.5, '#e2e8f0', 'center', 600));
  text(ctx, 'DIFFICULTY', 640, 486, 14, '#93c5fd', 'center', 700);
  UI.difficulty.forEach((rect, i) => {
    button(ctx, rect, DIFFICULTIES[i].label, { selected: g.difficulty === i, size: 14 });
  });
  text(ctx, DIFFICULTIES[g.difficulty].blurb, 640, 565, 12.5, '#94a3b8', 'center', 500);
  button(ctx, UI.start, '▶  TAKE THE ICE', { primary: true, size: 20 });
}

function drawEndScore(ctx, g) {
  const r = g.lastEnd;
  panel(ctx, 430, 300, 420, 320, 'rgba(10,24,42,0.94)');
  text(ctx, `END ${g.end} SCORED`, 640, 344, 30, '#fde68a', 'center', 800, SERIF);
  if (!r || r.scorer === null) {
    text(ctx, 'BLANK END', 640, 400, 34, '#e2e8f0', 'center', 800);
    text(ctx, 'No stone counted. The hammer stays', 640, 440, 16, '#cbd5e1', 'center', 500);
    text(ctx, `with ${g.hammer === 0 ? 'you' : 'Mira'} for end ${g.end + 1}.`, 640, 464, 16, '#cbd5e1', 'center', 500);
  } else {
    const team = TEAMS[r.scorer];
    text(ctx, `${team.name} +${r.points}`, 640, 402, 44, team.light, 'center', 800);
    text(ctx, r.scorer === 0 ? 'Beautiful weight. The lanterns approve.'
      : 'Mira takes the end. Shake it off, skip.',
      640, 446, 16, '#cbd5e1', 'center', 500);
    text(ctx, `Counting stones glow gold · hammer to ${g.hammer === 0 ? 'YOU' : 'MIRA'} next end`,
      640, 476, 13.5, '#94a3b8', 'center', 500);
  }
  text(ctx, `YOU ${g.total[0]} — ${g.total[1]} MIRA`, 640, 516, 22, '#ffffff', 'center', 800);
  button(ctx, UI.nextEnd, `END ${g.end + 1}  ▶`, { primary: true });
}

function drawFinal(ctx, g) {
  ctx.fillStyle = 'rgba(6,15,28,0.45)';
  ctx.fillRect(SHEET.x - 26, 0, SHEET.w + 52, H);
  panel(ctx, 410, 170, 460, 470, 'rgba(10,24,42,0.95)');
  const won = g.winner === 0, tied = g.winner === null;
  text(ctx, tied ? 'A DRAW ON THE MOUNTAIN' : won ? '🏆 YOU WIN THE MATCH' : 'MIRA TAKES THE MATCH',
    640, 232, 34, won ? '#fde68a' : '#e2e8f0', 'center', 800, SERIF);
  text(ctx, `${g.total[0]} — ${g.total[1]}`, 640, 300, 72, '#ffffff', 'center', 800);
  text(ctx, 'YOU            MIRA', 640, 348, 15, '#93c5fd', 'center', 700);
  // Per-end recap.
  g.scoreByEnd.forEach((row, i) => {
    const y = 392 + i * 30;
    text(ctx, `End ${i + 1}`, 520, y, 15, '#94a3b8', 'right', 600);
    text(ctx, `${row.a} — ${row.b}`, 640, y, 17, '#ffffff', 'center', 700);
  });
  text(ctx, won ? 'Hot cider is on the club tonight.'
    : tied ? 'Honours even. The lanterns stay lit for a rematch.'
    : 'Mira bows, broom in hand. Run it back?',
    640, 530, 16, '#cbd5e1', 'center', 500);
  button(ctx, UI.restart, '↻  PLAY AGAIN', { primary: true });
}

// Shot-stone marker: a small gold flag over whichever stone currently sits
// closest to the button, so the state of the end reads at a glance — who is
// counting, and whose stone a takeout would have to remove. Added after the
// first screenshot pass, when the house read well but "who's winning this
// end" took a second look.
function drawShotStoneMarker(ctx, g) {
  if (g.phase === 'title' || g.phase === 'endScore' || g.phase === 'final') return;
  let best = null, bestD = Infinity;
  for (const s of g.stones) {
    if (s.out || s.moving) continue;
    const d = Math.hypot(s.x - SHEET.cx, s.y - SHEET.houseY);
    if (d <= SHEET.houseR + STONE_R && d < bestD) { best = s; bestD = d; }
  }
  if (!best) return;
  const bob = Math.sin(g.time * 3.2) * 2.5;
  const fx = best.x, fy = best.y - STONE_R - 16 + bob;
  ctx.save();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx, fy + 12); ctx.lineTo(fx, fy - 8); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx, fy - 8); ctx.lineTo(fx + 17, fy - 3.5); ctx.lineTo(fx, fy + 1);
  ctx.closePath();
  ctx.fillStyle = TEAMS[best.team].main; ctx.fill();
  ctx.strokeStyle = 'rgba(69,26,3,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  rr(ctx, fx - 21, fy - 27, 42, 15, 7);
  ctx.fillStyle = 'rgba(10,22,38,0.88)'; ctx.fill();
  text(ctx, 'SHOT', fx, fy - 19, 10, '#fde68a', 'center', 800);
  ctx.restore();
}

export function drawScene(ctx, g, mouse) {
  drawBackdrop(ctx, g);
  drawSheet(ctx);
  drawBrushTrail(ctx, g);
  drawAimGuide(ctx, g, mouse);
  const counting = g.lastEnd && (g.phase === 'endScore' || g.phase === 'final')
    ? g.lastEnd.countingIds : null;
  for (const s of g.stones) {
    drawStone(ctx, s, {
      counting: counting ? counting.has(s.id) : false,
      pulse: g.time * 4,
      active: s === g.active && s.moving,
    });
  }
  // Sweepers flank the sliding stone while sweeping (or in the cover shot).
  const s = g.active;
  if (s && s.moving && (g.sweep.on || g.shotMode === 'cover')) {
    const speed = Math.hypot(s.vx, s.vy) || 1;
    const ux = s.vx / speed, uy = s.vy / speed;
    const px = -uy, py = ux;
    for (const side of [-1, 1]) {
      drawSweeper(ctx,
        s.x + px * 44 * side - ux * 6,
        s.y + py * 44 * side - uy * 6,
        s.team, g.time * 16 + (side > 0 ? Math.PI : 0), side);
    }
  }
  drawShotStoneMarker(ctx, g);
  drawLeftHud(ctx, g);
  drawRightHud(ctx, g);
  if (g.phase === 'title') drawTitle(ctx, g);
  if (g.phase === 'endScore') drawEndScore(ctx, g);
  if (g.phase === 'final') drawFinal(ctx, g);
  if (g.paused) {
    ctx.fillStyle = 'rgba(6,15,28,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED', 640, 380, 44, '#ffffff', 'center', 800, SERIF);
    text(ctx, 'Press P to resume · R to restart', 640, 428, 17, '#cbd5e1', 'center', 500);
  }
  drawBanner(ctx, g);
}
