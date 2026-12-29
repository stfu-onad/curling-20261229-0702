// Stone physics: sliding friction, handle curl, elastic collisions,
// out-of-play rules and end scoring. Pure functions, no DOM, so the
// same code is unit-tested under Node and played in the browser.
import { SHEET, ICE } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
           moving: false, out: false, swept: 0, trail: [] };
}
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone by dt seconds. `sweeping` is true while the
// delivered stone is being brushed: friction drops and the curl
// straightens, exactly what sweeping is for. Returns collision events.
export function stepStones(stones, dt, sweepingId = -1) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / sub;
  for (let n = 0; n < sub; n++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const v = speedOf(s);
      if (v <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const ux = s.vx / v, uy = s.vy / v;
      const swept = s.id === sweepingId;
      const mu = ICE.friction * (swept ? ICE.sweepFactor : 1);
      // Curl grows as the stone slows: the handle bites late.
      const curlAccel = s.spin * ICE.curl * Math.max(0, 1.15 - v / 6.5) * (swept ? 0.45 : 1);
      s.vx += (-ux * mu - uy * curlAccel) * h;
      s.vy += (-uy * mu + ux * curlAccel) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      if (swept) s.swept += h;
      if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR || s.x > SHEET.backX + SHEET.stoneR + 1.6 || s.x < -1) {
        s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
        events.push({ type: 'out', stone: s });
      }
    }
    // Equal-mass elastic collisions with a little energy loss.
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (a.out || b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = SHEET.stoneR * 2;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
        const along = rvx * nx + rvy * ny;
        if (along >= 0) continue;
        const impulse = -(1 + ICE.restitution) / 2 * along;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = speedOf(a) > ICE.stopSpeed;
        b.moving = speedOf(b) > ICE.stopSpeed;
        // A struck stone picks up a whisper of the shooter's rotation.
        b.spin = b.spin * 0.4 + a.spin * 0.25;
        events.push({ type: 'hit', a, b, force: -along });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// After everything stops: stones that never crossed the far hog line,
// or finished fully past the back line / over a sideline, come off.
export function applyRestRules(stones) {
  const removed = [];
  for (const s of stones) {
    if (s.out) continue;
    const shortOfHog = s.x + SHEET.stoneR <= SHEET.farHogX;
    const pastBack = s.x - SHEET.stoneR >= SHEET.backX;
    const overSide = Math.abs(s.y) - SHEET.stoneR >= SHEET.halfWidth;
    if (shortOfHog || pastBack || overSide) { s.out = true; removed.push(s); }
  }
  return removed;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}
export function inHouse(s) {
  return !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}
export function inFreeGuardZone(s) {
  return !s.out && s.x > SHEET.farHogX && s.x < SHEET.teeX && !inHouse(s);
}

// Score an end: the team with the closest stone counts every stone of
// theirs that beats the opponent's best. Blank end scores nobody.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery without collisions: the dotted aim preview and
// the AI's planning both use this, so what you see is what ice does.
export function previewPath(angle, speed, spin, maxPoints = 90) {
  const ghost = makeStone(0, SHEET.hackX, 0);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin; ghost.moving = true;
  const pts = [{ x: ghost.x, y: ghost.y }];
  for (let i = 0; i < 1600 && ghost.moving && !ghost.out; i++) {
    stepStones([ghost], 0.05);
    if (i % 4 === 0 && pts.length < maxPoints) pts.push({ x: ghost.x, y: ghost.y });
  }
  pts.push({ x: ghost.x, y: ghost.y });
  return { pts, rest: { x: ghost.x, y: ghost.y } };
}
