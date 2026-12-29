// Honest local tests: draw weight, curl, sweeping, collisions,
// scoring and the AI's shot solver, all against the shipped physics.
import { SHEET } from '../game/src/config.js';
import { makeStone, stepStones, anyMoving, applyRestRules, scoreEnd,
         previewPath, distToButton } from '../game/src/physics.js';
import { solveDraw, planShot, DIFFICULTIES } from '../game/src/ai.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);
  ok ? pass++ : fail++;
};
function deliver(angle, speed, spin, sweep = false, others = []) {
  const s = makeStone(0, SHEET.hackX, 0);
  s.vx = Math.cos(angle) * speed; s.vy = Math.sin(angle) * speed;
  s.spin = spin; s.moving = true;
  const all = [s, ...others];
  for (let i = 0; i < 4000 && anyMoving(all); i++) stepStones(all, 1 / 60, sweep ? s.id : -1);
  return s;
}
// Draw weight stops in the house.
const draw = deliver(0, 6.12, 0);
check('draw weight reaches house', Math.abs(draw.x - SHEET.teeX) < 1.2, `rest x=${draw.x.toFixed(2)}`);
// Curl bends the stone sideways, sign follows the handle.
const curlR = deliver(0, 6.12, 1), curlL = deliver(0, 6.12, -1);
check('in-turn curls one way', curlR.y > 0.25, `y=${curlR.y.toFixed(2)}`);
check('out-turn curls the other', curlL.y < -0.25, `y=${curlL.y.toFixed(2)}`);
// Sweeping carries farther and straightens.
const plain = deliver(0, 5.9, 1), swept = deliver(0, 5.9, 1, true);
check('sweeping carries farther', swept.x > plain.x + 1.5, `${plain.x.toFixed(1)} -> ${swept.x.toFixed(1)}`);
check('sweeping straightens curl', Math.abs(swept.y) < Math.abs(plain.y), `${plain.y.toFixed(2)} -> ${swept.y.toFixed(2)}`);
// Takeout: shooter removes the target from the house.
const target = makeStone(1, SHEET.teeX, 0);
const shooter = deliver(0, 7.9, 0, false, [target]);
check('takeout removes target', distToButton(target) > SHEET.houseR + 0.4,
  `target now ${distToButton(target).toFixed(2)}m from button, shooter x=${shooter.x.toFixed(1)}`);
// Short stone is hogged off.
const short = deliver(0, 5.0, 0);
const removed = applyRestRules([short]);
check('short of hog line removed', removed.length === 1 && short.out, `rest x=${short.x.toFixed(1)}`);
// Scoring: closest team counts until opponent's best.
const stones = [
  makeStone(0, SHEET.teeX + 0.2, 0), makeStone(0, SHEET.teeX - 0.5, 0.3),
  makeStone(1, SHEET.teeX + 0.9, -0.4), makeStone(0, SHEET.teeX + 1.5, 0.5),
  makeStone(1, SHEET.teeX - 4, 0), // guard, not in house
];
const scored = scoreEnd(stones);
check('score counts 2 for red', scored.team === 0 && scored.points === 2, JSON.stringify({ t: scored.team, p: scored.points }));
check('blank end', scoreEnd([makeStone(0, 30, 0)]).points === 0);
// Preview matches a real delivery (same physics).
const prev = previewPath(0.01, 6.2, 1);
const real = deliver(0.01, 6.2, 1);
check('aim preview matches delivery',
  Math.hypot(prev.rest.x - real.x, prev.rest.y - real.y) < 0.05,
  `preview (${prev.rest.x.toFixed(2)},${prev.rest.y.toFixed(2)}) real (${real.x.toFixed(2)},${real.y.toFixed(2)})`);
// AI solver lands a draw near the button; AI plans legal shots.
const solved = solveDraw({ x: SHEET.teeX, y: 0 }, 1);
check('AI draw solver accurate', solved.err < 0.12, `err=${solved.err.toFixed(3)}m`);
let aiOk = 0;
for (let i = 0; i < 60; i++) {
  const plan = planShot({ stones, team: 1, stonesLeft: 3, hammerTeam: 0 }, DIFFICULTIES[2]);
  if (plan.speed > 4.5 && plan.speed < 10 && Math.abs(plan.angle) < 0.12) aiOk++;
}
check('AI plans 60 legal shots', aiOk === 60, `${aiOk}/60`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
