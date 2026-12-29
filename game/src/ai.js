// The rival skip: reads the house, calls a shot (draw, guard, raise,
// takeout or peel), then delivers it with human-sized error. It plans
// with the same preview physics the player's aim line uses.
import { SHEET, speedToStopAt } from './config.js';
import { previewPath, scoreEnd, inHouse, distToButton } from './physics.js';

export const DIFFICULTIES = [
  { name: 'Club', angleErr: 0.011, speedErr: 0.16, brains: 0.45 },
  { name: 'Pro', angleErr: 0.006, speedErr: 0.09, brains: 0.75 },
  { name: 'World', angleErr: 0.0032, speedErr: 0.05, brains: 1 },
];

function gauss(rng) {
  let u = 0, v = 0;
  while (!u) u = rng();
  while (!v) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Find angle/speed/spin whose preview rest lands nearest the target.
export function solveDraw(target, spin) {
  let best = null;
  for (let a = -0.055; a <= 0.055; a += 0.004) {
    for (let sp = 5.2; sp <= 6.9; sp += 0.07) {
      const { rest } = previewPath(a, sp, spin, 2);
      const err = Math.hypot(rest.x - target.x, rest.y - target.y);
      if (!best || err < best.err) best = { angle: a, speed: sp, spin, err };
    }
  }
  // One refinement pass around the winner.
  for (let a = best.angle - 0.004; a <= best.angle + 0.004; a += 0.0008) {
    for (let sp = best.speed - 0.07; sp <= best.speed + 0.07; sp += 0.014) {
      const { rest } = previewPath(a, sp, spin, 2);
      const err = Math.hypot(rest.x - target.x, rest.y - target.y);
      if (err < best.err) best = { angle: a, speed: sp, spin, err };
    }
  }
  return best;
}

// Decide the rival's shot. state: {stones, team, stonesLeft, hammerTeam}
export function planShot(state, diff, rng = Math.random) {
  const mine = state.stones.filter((s) => !s.out && s.team === state.team);
  const theirs = state.stones.filter((s) => !s.out && s.team !== state.team);
  const house = state.stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const shot = scoreEnd(state.stones);
  const iAmShot = shot.team === state.team;
  const spin = rng() < 0.5 ? 1 : -1;
  const smart = rng() < diff.brains;
  let call, plan;

  const theirShot = house.find((s) => s.team !== state.team);
  const guardInFront = theirs.find((s) => s.x > SHEET.farHogX && s.x < SHEET.teeX - 1.2 && Math.abs(s.y) < 0.8);
  const lastStone = state.stonesLeft <= 1;

  if (smart && theirShot && !iAmShot && (lastStone || house.length >= 2 || distToButton(theirShot) < 0.7)) {
    // Takeout: hit their shot stone half-to-full, roll stays useful.
    call = lastStone ? 'Takeout for the point' : 'Takeout';
    const aimY = theirShot.y - spin * 0.55; // allow for curl into the stone
    plan = {
      angle: Math.atan2(aimY, theirShot.x - SHEET.hackX),
      speed: speedToStopAt(theirShot.x - SHEET.hackX) + 1.55,
      spin,
    };
  } else if (smart && iAmShot && mine.length && !guardInFront && state.stonesLeft > 2 && rng() < 0.6) {
    call = 'Guard the shot stone';
    plan = solveDraw({ x: SHEET.teeX - 3.4, y: house[0].y * 0.55 }, spin);
  } else if (smart && guardInFront && theirShot && rng() < 0.5) {
    call = 'Draw around the guard';
    plan = solveDraw({ x: SHEET.teeX + 0.25, y: (guardInFront.y > 0 ? -0.75 : 0.75) }, -Math.sign(guardInFront.y || 1));
  } else {
    call = house.length ? 'Draw to the button' : 'Draw to the button';
    const offset = smart ? 0 : (rng() - 0.5) * 0.9;
    plan = solveDraw({ x: SHEET.teeX + offset * 0.4, y: offset }, spin);
  }
  plan.angle += gauss(rng) * diff.angleErr;
  plan.speed += gauss(rng) * diff.speedErr;
  plan.call = call;
  return plan;
}

// A plain-English call for the player's own shot, shown as a hint.
export function suggestCall(stones, team, stonesLeft) {
  const house = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const shot = scoreEnd(stones);
  if (!house.length) return 'Draw to the button — first stone sets the end';
  if (shot.team === team) {
    return stonesLeft > 2 ? 'You lie shot: guard it, or draw a second counter'
      : 'You lie shot: protect it with the last stones';
  }
  const best = house[0];
  return distToButton(best) < 0.65
    ? 'They lie shot on the button: takeout weight, hit and roll'
    : 'They lie shot: draw inside it, or take it out';
}
