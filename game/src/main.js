// House & Hammer: match flow, input, sweeping, AI turns and the
// screenshot scenes. Physics lives in physics.js, drawing in render.js.
import { SHEET, TEAMS, WEIGHTS } from './config.js';
import { makeStone, stepStones, anyMoving, applyRestRules, scoreEnd,
         previewPath, inFreeGuardZone, distToButton, speedOf } from './physics.js';
import { planShot, suggestCall, DIFFICULTIES } from './ai.js';
import { makeView, drawArena, drawBrushTrails, drawStone, drawBrush,
         drawAimPreview, drawScoreboard, drawBanner } from './render.js';
import { initAudio, updateSlide, clack, chime, click, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const g = {
  phase: 'menu', mode: 'match', modeLabel: 'Match vs Rival · Pro',
  stones: [], trails: [], end: 1, totalEnds: 8, hammer: 0,
  totals: [0, 0], endScores: [], stonesLeft: [8, 8], turn: 0,
  teamNames: ['You', 'Rival'], difficulty: 1,
  aimAngle: 0, weight: 6.12, spin: 1, delivered: null, sweeping: false,
  banner: '', bannerSub: '', bannerUntil: 0, call: '', practiceScore: 0,
  practiceLeft: 8, snapshot: null, thrownThisEnd: 0, aiTimer: 0, time: 0,
};
let view = makeView(innerWidth, innerHeight);
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = makeView(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

function say(text) { $('status').textContent = text; }
function banner(text, sub = '', secs = 2.6) {
  g.banner = text; g.bannerSub = sub; g.bannerUntil = g.time + secs;
}
function isHumanTurn() {
  return g.mode === 'practice' || g.mode === '2p' || g.turn === 0;
}
function weightName(speed) {
  let name = WEIGHTS[0].name;
  for (const w of WEIGHTS) if (speed >= w.speed - 0.28) name = w.name;
  return name;
}
function refreshControls() {
  const human = g.phase === 'aim' && isHumanTurn();
  $('controls').classList.toggle('hidden', g.phase === 'menu');
  $('deliver').disabled = !human;
  $('weight').disabled = !human;
  $('weight-name').textContent = weightName(g.weight);
  $('spin-in').classList.toggle('on', g.spin > 0);
  $('spin-out').classList.toggle('on', g.spin < 0);
  $('call').textContent = g.phase === 'sliding'
    ? (isHumanTurn() ? 'SWEEP! Hold Space / mouse — carry it farther, straighten the curl'
                     : g.call)
    : g.call;
}

function startMatch(mode, ends) {
  initAudio(); click();
  g.mode = mode; g.totalEnds = ends;
  g.teamNames = mode === '2p' ? ['Red', 'Yellow'] : mode === 'practice' ? ['You', '—'] : ['You', 'Rival'];
  g.modeLabel = mode === 'practice' ? 'Practice draws · 8 stones, ring points'
    : mode === '2p' ? `2 players · ${ends} ends`
    : `Match vs Rival · ${DIFFICULTIES[g.difficulty].name} · ${ends} ends`;
  g.totals = [0, 0]; g.endScores = []; g.end = 1;
  g.hammer = mode === 'practice' ? 0 : (Math.random() < 0.5 ? 0 : 1);
  g.practiceScore = 0; g.practiceLeft = 8;
  $('menu').classList.add('hidden');
  startEnd();
  banner(mode === 'practice' ? 'Practice draws' : `End 1`,
    mode === 'practice' ? 'Land in the rings: button 5 · red 3 · white 2 · blue 1'
      : `${g.teamNames[g.hammer]} have the hammer 🔨`, 2.4);
}
function startEnd() {
  g.stones = []; g.trails = []; g.stonesLeft = [8, 8]; g.thrownThisEnd = 0;
  g.turn = g.mode === 'practice' ? 0 : 1 - g.hammer;
  g.phase = 'aim'; g.delivered = null; g.sweeping = false;
  nextAim();
}
function nextAim() {
  g.aimAngle = 0; g.weight = 6.12; g.spin = 1;
  $('weight').value = g.weight;
  if (g.mode === 'practice') {
    g.call = `Practice stone ${9 - g.practiceLeft} of 8 · score ${g.practiceScore}`;
  } else if (isHumanTurn()) {
    const who = g.mode === '2p' ? `${g.teamNames[g.turn]} to throw · ` : '';
    g.call = who + suggestCall(g.stones, g.turn, g.stonesLeft[g.turn]);
  } else {
    g.call = 'Rival skip is reading the house…';
    g.aiTimer = g.time + 1.15;
  }
  refreshControls();
}

function deliver(angle, speed, spin, callText) {
  g.snapshot = g.stones.map((s) => ({ s, x: s.x, y: s.y, out: s.out }));
  const stone = makeStone(g.turn, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true;
  g.stones.push(stone);
  g.delivered = stone;
  g.trails.push(stone.trail);
  if (g.mode !== 'practice') g.stonesLeft[g.turn]--;
  else g.practiceLeft--;
  g.thrownThisEnd++;
  g.phase = 'sliding';
  if (callText) g.call = callText;
  say(`${g.teamNames[g.turn]} delivers: ${weightName(speed)} weight`);
  refreshControls();
}

function finishShot() {
  const shooter = g.delivered;
  // Free-guard zone: before the sixth stone, an opponent guard in the
  // zone may not be removed — restore the house, shooter comes off.
  let fgzViolation = false;
  if (g.mode !== 'practice' && g.thrownThisEnd <= 5 && g.snapshot) {
    for (const snap of g.snapshot) {
      if (snap.s.team !== shooter.team && !snap.out &&
          inFreeGuardZone({ ...snap.s, x: snap.x, y: snap.y, out: false }) &&
          (snap.s.out || snap.s.x < SHEET.farHogX)) fgzViolation = true;
    }
  }
  if (fgzViolation) {
    for (const snap of g.snapshot) { snap.s.x = snap.x; snap.s.y = snap.y; snap.s.out = snap.out; }
    shooter.out = true;
    banner('Free-guard zone!', 'Guard restored, shooter removed', 2.6);
    chime(false);
  } else {
    applyRestRules(g.stones);
  }
  updateSlide(0, false);
  g.delivered = null; g.sweeping = false;

  if (g.mode === 'practice') {
    const d = distToButton(shooter);
    const pts = shooter.out ? 0 : d <= 0.15 ? 5 : d <= 0.61 ? 3 : d <= 1.22 ? 2 : d <= SHEET.houseR + SHEET.stoneR ? 1 : 0;
    g.practiceScore += pts;
    banner(pts ? `+${pts} ${pts === 5 ? '· ON THE BUTTON!' : ''}` : 'No score',
      `${g.practiceLeft} stones left · total ${g.practiceScore}`, 1.8);
    chime(pts >= 3);
    if (g.practiceLeft <= 0) return gameOver();
    g.phase = 'aim'; nextAim(); return;
  }
  if (g.stonesLeft[0] + g.stonesLeft[1] <= 0) return finishEnd();
  g.turn = 1 - g.turn;
  g.phase = 'aim';
  const shot = scoreEnd(g.stones);
  say(shot.points ? `${g.teamNames[shot.team]} lie ${shot.points}` : 'Blank so far');
  nextAim();
}

function finishEnd() {
  const result = scoreEnd(g.stones);
  const row = [0, 0];
  if (result.team >= 0) { row[result.team] = result.points; g.totals[result.team] += result.points; }
  g.endScores[g.end - 1] = row;
  g.phase = 'endScore';
  const label = result.team < 0 ? 'Blank end'
    : `${g.teamNames[result.team]} score ${result.points}`;
  banner(label, `End ${g.end} · ${g.teamNames[0]} ${g.totals[0]} — ${g.totals[1]} ${g.teamNames[1]}`,
    3.4);
  chime(result.team === 0);
  say(label);
  refreshControls();
  setTimeout(() => {
    if (g.phase !== 'endScore') return;
    if (result.team >= 0) g.hammer = 1 - result.team; // blank: hammer stays
    if (g.end >= g.totalEnds) {
      if (g.totals[0] === g.totals[1]) { g.totalEnds++; banner('Tied — extra end!', 'Hammer decides it', 2.4); }
      else return gameOver();
    }
    g.end++; startEnd();
    banner(`End ${g.end}`, `${g.teamNames[g.hammer]} have the hammer 🔨`, 2.2);
  }, 3400);
}

function gameOver() {
  g.phase = 'over';
  if (g.mode === 'practice') {
    banner(`Practice: ${g.practiceScore} / 40`,
      g.practiceScore >= 24 ? 'World-class touch!' : g.practiceScore >= 14 ? 'Solid club curling' : 'The ice is tricky — sweep more!', 6);
  } else {
    const winner = g.totals[0] > g.totals[1] ? 0 : 1;
    banner(`${g.teamNames[winner]} win ${g.totals[winner]}–${g.totals[1 - winner]}!`,
      g.mode === '2p' ? 'Shake hands — good curling!' : winner === 0 ? 'You out-skipped the rival 🥌' : 'The rival takes it — rematch?', 6);
    chime(winner === 0);
  }
  refreshControls();
  setTimeout(() => { if (g.phase === 'over') showMenu(); }, 6500);
}
function showMenu() {
  g.phase = 'menu';
  $('menu').classList.remove('hidden');
  refreshControls();
}

// ---- input -------------------------------------------------------------
canvas.addEventListener('mousemove', (e) => {
  if (g.phase !== 'aim' || !isHumanTurn()) return;
  const wx = view.invX(e.clientX), wy = view.invY(e.clientY);
  if (wx > SHEET.hackX + 2) {
    g.aimAngle = Math.max(-0.1, Math.min(0.1, Math.atan2(wy, wx - SHEET.hackX)));
  }
});
let mouseDown = false;
canvas.addEventListener('mousedown', () => { initAudio(); mouseDown = true; });
addEventListener('mouseup', () => { mouseDown = false; });
$('weight').addEventListener('input', (e) => { g.weight = +e.target.value; refreshControls(); });
$('spin-in').onclick = () => { g.spin = 1; click(); refreshControls(); };
$('spin-out').onclick = () => { g.spin = -1; click(); refreshControls(); };
$('deliver').onclick = () => {
  if (g.phase === 'aim' && isHumanTurn()) { initAudio(); deliver(g.aimAngle, g.weight, g.spin); }
};
let spaceDown = false;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault(); initAudio();
    if (!spaceDown && g.phase === 'aim' && isHumanTurn() && g.phase !== 'menu') {
      deliver(g.aimAngle, g.weight, g.spin);
    }
    spaceDown = true;
  }
  if (g.phase !== 'aim' || !isHumanTurn()) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') g.aimAngle = Math.min(0.1, g.aimAngle + 0.0016);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') g.aimAngle = Math.max(-0.1, g.aimAngle - 0.0016);
  if (e.code === 'KeyW' || e.code === 'ArrowUp') { g.weight = Math.min(9.4, g.weight + 0.06); $('weight').value = g.weight; }
  if (e.code === 'KeyS' || e.code === 'ArrowDown') { g.weight = Math.max(4.7, g.weight - 0.06); $('weight').value = g.weight; }
  if (e.code === 'KeyQ') g.spin = 1;
  if (e.code === 'KeyE') g.spin = -1;
  refreshControls();
});
addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
$('diff-row').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-diff]'); if (!b) return;
  g.difficulty = +b.dataset.diff; initAudio(); click();
  document.querySelectorAll('#diff-row button').forEach((x) => x.classList.toggle('on', x === b));
});
$('btn-match').onclick = () => startMatch('match', 8);
$('btn-quick').onclick = () => startMatch('match', 4);
$('btn-2p').onclick = () => startMatch('2p', 8);
$('btn-practice').onclick = () => startMatch('practice', 1);
$('btn-menu').onclick = () => { click(); showMenu(); };
$('btn-sound').onclick = () => {
  initAudio(); setMuted(!isMuted());
  $('btn-sound').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
};

// ---- screenshot scenes: real game state, posed mid-action --------------
function poseStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; g.stones.push(s); return s;
}
function fakeTrail(x0, y0, x1, y1, bend) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend });
  }
  g.trails.push(pts);
}
function setupShot(kind) {
  $('menu').classList.add('hidden');
  g.mode = 'match'; g.modeLabel = 'Match vs Rival · Pro · 8 ends';
  g.teamNames = ['You', 'Rival']; g.end = 6; g.totalEnds = 8; g.hammer = 0;
  g.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0]];
  g.totals = [5, 3]; g.stonesLeft = [3, 3]; g.turn = 0;
  // A lived-in house: counters, a guard, a corner stone, brush trails.
  poseStone(1, SHEET.teeX + 0.32, 0.42, 2.1);
  poseStone(0, SHEET.teeX - 0.18, -0.28, 0.4);
  poseStone(0, SHEET.teeX + 0.95, -0.85, 1.2);
  poseStone(1, SHEET.teeX - 1.35, 0.95, 2.8);
  poseStone(0, SHEET.teeX - 3.3, 0.35, 0.9);           // guard
  poseStone(1, SHEET.teeX - 2.6, -1.15, 1.7);
  poseStone(1, SHEET.teeX + 1.55, 0.75, 0.2);
  fakeTrail(4, 0.1, SHEET.teeX - 0.2, -0.28, -0.55);
  fakeTrail(4, -0.15, SHEET.teeX + 0.3, 0.42, 0.5);
  fakeTrail(4, 0.3, SHEET.teeX - 3.3, 0.35, -0.3);
  if (kind === 'cover') {
    g.phase = 'aim';
    g.aimAngle = -0.024; g.weight = 6.15; g.spin = 1;
    g.call = 'You lie 1 · draw a second counter — hold Space to sweep it home';
    $('weight').value = g.weight;
  } else if (kind === 'play') {
    g.phase = 'sliding'; g.stonesLeft = [2, 3];
    const s = poseStone(0, 26.5, -0.62, 1.1);
    s.vx = 3.4; s.vy = 0.32; s.spin = 1; s.moving = true;
    g.delivered = s; g.sweeping = true;
    fakeTrail(3, 0.05, 26.4, -0.6, -0.75);
    g.call = 'SWEEP! Hold Space / mouse — carry it farther, straighten the curl';
  } else if (kind === 'end') {
    g.phase = 'endScore'; g.stonesLeft = [0, 0]; g.end = 6;
    g.endScores[5] = [3, 0]; g.totals = [8, 3];
    poseStone(0, SHEET.teeX + 0.55, 0.18, 1.9);
    banner('You score 3', 'End 6 · You 8 — 3 Rival · Rival take the hammer', 999);
  } else { // menu
    g.phase = 'menu';
    $('menu').classList.remove('hidden');
  }
  refreshControls();
  if (kind === 'play') $('controls').classList.remove('hidden');
}

// ---- main loop ----------------------------------------------------------
let last = performance.now(), frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  g.time += dt;

  if (g.phase === 'aim' && !isHumanTurn() && g.time >= g.aiTimer && !shotMode) {
    const plan = planShot(
      { stones: g.stones, team: g.turn, stonesLeft: g.stonesLeft[g.turn], hammerTeam: g.hammer },
      DIFFICULTIES[g.difficulty]);
    deliver(plan.angle, plan.speed, plan.spin, `Rival call: ${plan.call}`);
  }
  if (g.phase === 'sliding' && g.delivered) {
    const s = g.delivered;
    if (isHumanTurn()) g.sweeping = spaceDown || mouseDown;
    else { // rival sweepers judge the weight
      const need = Math.sqrt(2 * 0.55 * Math.max(0, SHEET.teeX - s.x));
      g.sweeping = s.x > SHEET.farHogX - 6 && speedOf(s) < need * 0.97 && speedOf(s) > 0.5;
    }
    if (g.sweeping && s.moving) {
      const lastPt = s.trail[s.trail.length - 1];
      if (!lastPt || Math.hypot(s.x - lastPt.x, s.y - lastPt.y) > 0.35) {
        s.trail.push({ x: s.x, y: s.y });
      }
    }
    const events = stepStones(g.stones, dt, g.sweeping ? s.id : -1);
    for (const ev of events) if (ev.type === 'hit') clack(ev.force);
    updateSlide(speedOf(s), g.sweeping);
    if (!anyMoving(g.stones) && !shotMode) finishShot();
  }

  drawArena(ctx, view, g.time);
  drawBrushTrails(ctx, view, g.trails);
  if (g.phase === 'aim' && isHumanTurn()) {
    const preview = previewPath(g.aimAngle, g.weight, g.spin);
    drawAimPreview(ctx, view, preview.pts, g.turn);
    const ready = makeStone(g.turn, SHEET.hackX, 0);
    ready.angle = g.spin > 0 ? 0.5 : 2.6;
    drawStone(ctx, view, ready, { label: TEAMS[g.turn].short });
  }
  const counting = (g.phase === 'endScore' || g.phase === 'over')
    ? new Set(scoreEnd(g.stones).counting.map((s) => s.id)) : new Set();
  const sorted = [...g.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, view, s, { counting: counting.has(s.id) });
  if (g.phase === 'sliding' && g.delivered && g.sweeping && g.delivered.moving) {
    drawBrush(ctx, view, g.delivered, g.time);
  }
  if (g.phase !== 'menu') drawScoreboard(ctx, view, g);
  if (g.banner && g.time < g.bannerUntil) drawBanner(ctx, view, g.banner, g.bannerSub);

  if (shotMode && ++frames === 12) window.__shotReady = true;
}
if (shotMode) setupShot(shotMode);
refreshControls();
requestAnimationFrame(frame);
