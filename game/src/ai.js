// Mira, skip of the Teal Pines. She reads the house, calls her shot out loud
// (draw / takeout / guard / freeze), then throws with honest human error
// scaled by difficulty — so club night is winnable and championship is not
// a formality. She also sweeps her own stones when they look light.

import { SHEET, DIFFICULTIES, POWER_MIN, POWER_MAX, clamp } from './config.js';
import { speedForDistance } from './physics.js';
import { stoneDist, inHouse } from './state.js';

const AI = 1, HUMAN = 0;

function speedToPower(speed) {
  return clamp((speed - POWER_MIN) / (POWER_MAX - POWER_MIN), 0.02, 1);
}

// Choose a target point + weight, then convert to angle/power. Curl bends
// the stone toward its turn side late in the slide, so aim off-line by a
// broom width opposite the turn, like a real skip holding the broom.
function shotAt(g, tx, ty, extraSpeed, turn, intent) {
  const dx = tx - SHEET.cx, dy = ty - SHEET.hackY;
  const distance = Math.hypot(dx, dy);
  const aimX = tx - turn * 26; // hold the broom off the line; curl brings it back
  const angle = Math.atan2(ty - SHEET.hackY, aimX - SHEET.cx);
  const speed = speedForDistance(distance) + extraSpeed;
  return { angle, power: speedToPower(speed), turn, intent };
}

export function planAiShot(g) {
  const diff = DIFFICULTIES[g.difficulty];
  const live = g.stones.filter((s) => !s.out);
  const house = live.filter(inHouse).sort((a, b) => stoneDist(a) - stoneDist(b));
  const bestHuman = house.find((s) => s.team === HUMAN);
  const bestAi = house.find((s) => s.team === AI);
  const guards = live.filter((s) => !inHouse(s) && s.y > SHEET.houseY && s.y < SHEET.hogY);
  const lastStone = g.thrown[AI] === 5 && g.hammer === AI;
  const rng = g.rng;
  let plan;

  if (bestHuman && (!bestAi || stoneDist(bestHuman) < stoneDist(bestAi))) {
    // Losing the house: take out the shot stone if it is reachable, else
    // draw around the guard and try to out-count.
    const blocked = guards.some((s) => Math.abs(s.x - bestHuman.x) < 34 && s.y > bestHuman.y);
    if (!blocked && rng() < 0.82) {
      plan = shotAt(g, bestHuman.x, bestHuman.y, 95, bestHuman.x < SHEET.cx ? 1 : -1,
        'TAKEOUT — Mira calls the hit on your shot stone');
    } else {
      const side = bestHuman.x < SHEET.cx ? 1 : -1;
      plan = shotAt(g, SHEET.cx + side * 46, SHEET.houseY - 18, 0, side,
        'DRAW — Mira curls around the guard');
    }
  } else if (bestAi && stoneDist(bestAi) < 52 && guards.length === 0 && rng() < 0.7) {
    // Sitting pretty: protect it with a centre guard.
    plan = shotAt(g, SHEET.cx + (rng() - 0.5) * 30, SHEET.houseY + 168, -6,
      rng() < 0.5 ? 1 : -1, 'GUARD — Mira covers her shot stone');
  } else if (bestAi && rng() < 0.45) {
    // Freeze onto her own stone to build a wall.
    plan = shotAt(g, bestAi.x, bestAi.y + 40, -4, bestAi.x < SHEET.cx ? -1 : 1,
      'FREEZE — Mira taps up behind her own');
  } else {
    // Open house: draw to the button, or to a corner of the four-foot.
    const tx = SHEET.cx + (rng() - 0.5) * (lastStone ? 24 : 88);
    const ty = SHEET.houseY + (rng() - 0.5) * 44;
    plan = shotAt(g, tx, ty, 0, tx < SHEET.cx ? -1 : 1,
      lastStone ? 'HAMMER DRAW — Mira for the point' : 'DRAW — Mira to the button');
  }

  // Human error, scaled by difficulty. Aiming error is angular; weight
  // error is proportional, so heavy takeouts wander more than soft draws.
  plan.angle += (rng() * 2 - 1) * diff.aimErr;
  plan.power = clamp(plan.power * (1 + (rng() * 2 - 1) * diff.powerErr), 0.02, 1);
  return plan;
}

// Mira sweeps when her stone is slowing short of the house and still has
// heat; she lays off once it is clearly through or has hit something.
export function aiShouldSweep(g) {
  const s = g.active;
  if (!s || s.team !== AI || s.touched) return false;
  const speed = Math.hypot(s.vx, s.vy);
  const remaining = s.y - SHEET.houseY;
  return remaining > 40 && speed < 165 && g.sweep.heat > 0.08;
}
