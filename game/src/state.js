// Match state: ends, hammer, turn order, scoring, and the shot lifecycle.
// Phases: 'title' -> 'aim' (player) / 'aiThink' -> 'slide' -> next turn,
// 'endScore' overlay between ends, 'final' at match end. 'paused' overlays.

import { SHEET, STONES_PER_TEAM, ENDS, makeRng } from './config.js';

let stoneSeq = 0;
export function makeStone(team, x, y) {
  return {
    id: ++stoneSeq, team, x, y, vx: 0, vy: 0,
    turn: 1,            // +1 curls right (in-turn), -1 curls left
    angle: 0,            // handle rotation, purely cosmetic
    moving: false, out: false, touched: false, delivered: false,
    crossedHog: false, trail: [],
  };
}

export function newMatch(seed = 7, difficulty = 1) {
  const g = {
    rng: makeRng(seed),
    seed, difficulty,
    phase: 'title',
    paused: false,
    end: 1,                       // current end, 1-based
    hammer: 0,                    // team throwing last this end
    stones: [],                   // stones in play this end
    thrown: [0, 0],               // stones delivered per team this end
    turnTeam: 1,                  // who throws next
    scoreByEnd: [],               // [{a, b}] per completed end
    total: [0, 0],
    active: null,                 // stone currently sliding
    aim: { angle: -Math.PI / 2, power: 0.52, turn: 1, charging: false },
    sweep: { on: false, heat: 1, x: 0, y: 0, t: 0, trail: [] },
    banner: '', bannerT: 0,
    message: '',
    aiIntent: '', aiTimer: 0, aiPlan: null,
    lastEnd: null,                // {scorer, points, countingIds:Set}
    winner: null,
    time: 0,
    shotMode: null,               // deterministic screenshot scene, if any
    stats: { takeouts: 0, drawsInHouse: 0, guards: 0 },
  };
  return g;
}

// Non-hammer throws first, teams alternate, hammer throws the last stone.
export function nextTurnTeam(g) {
  const totalThrown = g.thrown[0] + g.thrown[1];
  if (totalThrown >= STONES_PER_TEAM * 2) return null;
  const first = 1 - g.hammer;
  return totalThrown % 2 === 0 ? first : g.hammer;
}

export function startEnd(g) {
  g.stones = [];
  g.thrown = [0, 0];
  g.active = null;
  g.lastEnd = null;
  g.turnTeam = nextTurnTeam(g);
  g.phase = g.turnTeam === 0 ? 'aim' : 'aiThink';
  g.aiTimer = 1.1;
  g.aiPlan = null;
  g.aiIntent = '';
  resetAim(g);
  setBanner(g, `END ${g.end} OF ${ENDS} — ${g.hammer === 0 ? 'YOUR HAMMER' : "MIRA'S HAMMER"}`);
}

export function resetAim(g) {
  g.aim.angle = -Math.PI / 2;
  g.aim.power = 0.52;
  g.aim.turn = 1;
  g.aim.charging = false;
  g.sweep.heat = 1;
  g.sweep.on = false;
}

export function setBanner(g, text, seconds = 2.4) {
  g.banner = text;
  g.bannerT = seconds;
}

// Distance from the button; only stones in/near the house can count, and a
// stone counts if any part of it is inside the 12-foot ring.
export function stoneDist(s) {
  return Math.hypot(s.x - SHEET.cx, s.y - SHEET.houseY);
}
export function inHouse(s) {
  return !s.out && stoneDist(s) <= SHEET.houseR + 19;
}

// Classic end scoring: the team with the closest stone scores one point for
// every stone of theirs closer than the opponent's best. Blank end: no
// points and the hammer stays where it is.
export function scoreEnd(g) {
  const live = g.stones.filter((s) => !s.out && inHouse(s));
  const best = [Infinity, Infinity];
  for (const s of live) best[s.team] = Math.min(best[s.team], stoneDist(s));
  if (best[0] === Infinity && best[1] === Infinity) {
    return { scorer: null, points: 0, countingIds: new Set() };
  }
  const scorer = best[0] < best[1] ? 0 : 1;
  const oppBest = best[1 - scorer];
  const counting = live.filter((s) => s.team === scorer && stoneDist(s) < oppBest);
  return { scorer, points: counting.length, countingIds: new Set(counting.map((s) => s.id)) };
}

export function finishEnd(g) {
  const result = scoreEnd(g);
  g.lastEnd = result;
  const row = { a: 0, b: 0 };
  if (result.scorer !== null) {
    if (result.scorer === 0) row.a = result.points; else row.b = result.points;
    g.total[result.scorer] += result.points;
    // Hammer passes to the team that did not score.
    g.hammer = 1 - result.scorer;
  }
  g.scoreByEnd.push(row);
  if (g.end >= ENDS) {
    g.phase = 'final';
    g.winner = g.total[0] === g.total[1] ? null : (g.total[0] > g.total[1] ? 0 : 1);
  } else {
    g.phase = 'endScore';
  }
  return result;
}

export function advanceAfterEndScore(g) {
  g.end += 1;
  startEnd(g);
}

// Called when every stone has come to rest after a delivery.
export function settleTurn(g) {
  g.active = null;
  g.sweep.on = false;
  const next = nextTurnTeam(g);
  if (next === null) return finishEnd(g);
  g.turnTeam = next;
  resetAim(g);
  if (next === 0) {
    g.phase = 'aim';
    g.aiIntent = '';
  } else {
    g.phase = 'aiThink';
    g.aiTimer = 1.15;
    g.aiPlan = null;
  }
  return null;
}

export function stonesLeft(g, team) {
  return STONES_PER_TEAM - g.thrown[team];
}
