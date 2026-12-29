// Deterministic screenshot scenes (?shot=cover|title|aim|score&seed=N).
// Each scene is built from the game's own state constructors with fixed
// stone placements, so the four dossier screenshots are real renders of
// this code and reproduce byte-for-byte on any machine.

import { SHEET } from './config.js';
import { makeStone, scoreEnd } from './state.js';

function place(g, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.delivered = true;
  s.crossedHog = true;
  s.touched = true;
  g.stones.push(s);
  return s;
}

// A believable mid-end house: amber shot stone near the button, teal
// counting second, guards out front, stones scattered through the rings.
function populateHouse(g) {
  place(g, 0, SHEET.cx - 18, SHEET.houseY + 14, 0.7);          // amber, shot
  place(g, 1, SHEET.cx + 42, SHEET.houseY - 30, 2.1);          // teal, second
  place(g, 0, SHEET.cx + 78, SHEET.houseY + 52, 1.2);          // amber, 8-foot
  place(g, 1, SHEET.cx - 84, SHEET.houseY - 44, 2.8);          // teal, 8-foot
  place(g, 1, SHEET.cx + 8, SHEET.houseY + 108, 0.2);          // teal, top 12
  place(g, 0, SHEET.cx - 118, SHEET.houseY + 66, 1.9);         // amber, edge
  place(g, 0, SHEET.cx - 30, SHEET.houseY + 196, 0.5);         // amber guard
  place(g, 1, SHEET.cx + 56, SHEET.houseY + 238, 2.4);         // teal guard
}

export function applyShot(g, shot) {
  g.shotMode = shot;
  g.time = 12.5;
  if (shot === 'title') {
    g.phase = 'title';
    g.end = 1; g.hammer = 0; g.turnTeam = 1;
    populateHouse(g);
    g.thrown = [4, 4];
    return;
  }
  if (shot === 'cover') {
    // Mid-end, end 2, hammer with the player, amber stone sliding in with
    // both sweepers working and a fresh brush trail behind the brooms.
    g.end = 3; g.hammer = 0;
    g.scoreByEnd = [{ a: 2, b: 0 }, { a: 0, b: 1 }];
    g.total = [2, 1];
    g.thrown = [4, 4];
    g.turnTeam = 0;
    populateHouse(g);
    const s = place(g, 0, SHEET.cx - 52, SHEET.houseY + 292, 0.9);
    s.moving = true; s.vx = 26; s.vy = -168; s.turn = 1;
    g.active = s;
    g.phase = 'slide';
    g.sweep.on = true;
    g.sweep.heat = 0.72;
    g.aim.power = 0.55;
    g.aiIntent = 'DRAW — Mira to the button';
    g.message = 'Sweep! Hold mouse or SPACE to carry it farther and straighter.';
    g.sweep.trail = [];
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      g.sweep.trail.push({
        x: s.x - 14 + Math.sin(t * 9) * 16 - t * 6,
        y: s.y - 34 + t * 150,
        rot: Math.sin(t * 9) * 0.4,
        life: 1 - t * 0.85,
      });
      g.sweep.trail.push({
        x: s.x + 62 + Math.cos(t * 9) * 16 - t * 6,
        y: s.y - 34 + t * 150,
        rot: Math.cos(t * 9) * 0.4,
        life: 1 - t * 0.85,
      });
    }
    g.banner = 'END 3 — YOUR HAMMER';
    g.bannerT = 2;
    return;
  }
  if (shot === 'aim') {
    // Player aiming a draw around the guard, weight in the green zone.
    g.end = 3; g.hammer = 1;
    g.scoreByEnd = [{ a: 2, b: 0 }, { a: 0, b: 1 }];
    g.total = [2, 1];
    g.thrown = [3, 4];
    g.turnTeam = 0;
    populateHouse(g);
    g.phase = 'aim';
    g.aim.angle = -Math.PI / 2 + 0.055;
    g.aim.power = 0.57;
    g.aim.turn = -1;
    g.aiIntent = 'GUARD — Mira covers her shot stone';
    g.message = 'Your stone. Aim with the mouse, hold to charge weight, release to deliver.';
    return;
  }
  if (shot === 'score') {
    // End just scored: amber counts two, gold rings on counting stones.
    g.end = 2; g.hammer = 1;
    g.scoreByEnd = [{ a: 2, b: 0 }];
    g.total = [2, 0];
    g.thrown = [6, 6];
    g.turnTeam = 1;
    place(g, 0, SHEET.cx - 14, SHEET.houseY + 10, 0.7);
    place(g, 0, SHEET.cx + 34, SHEET.houseY + 34, 1.4);
    place(g, 1, SHEET.cx + 72, SHEET.houseY - 38, 2.2);
    place(g, 1, SHEET.cx - 88, SHEET.houseY - 30, 2.9);
    place(g, 0, SHEET.cx - 30, SHEET.houseY + 196, 0.5);
    place(g, 1, SHEET.cx + 56, SHEET.houseY + 238, 2.4);
    const result = scoreEnd(g);
    g.lastEnd = result;
    if (result.scorer !== null) {
      g.total[result.scorer] += result.points;
      g.scoreByEnd.push(result.scorer === 0
        ? { a: result.points, b: 0 } : { a: 0, b: result.points });
    }
    g.phase = 'endScore';
    g.aiIntent = 'TAKEOUT — Mira calls the hit on your shot stone';
    return;
  }
  g.phase = 'title';
}
