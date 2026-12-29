// All drawing: the sheet from above, pebbled ice, painted house,
// granite stones, brush trails, aim preview and the scoreboard.
import { SHEET, TEAMS } from './config.js';
import { scoreEnd, inHouse } from './physics.js';

export function makeView(w, h) {
  // Stylised sheet: the width is stretched so the house, stones and
  // brush work read clearly from above on a desktop screen.
  const top = 112, bottom = 128;
  const scaleX = (w - 36) / 46.5;
  const scaleY = Math.min((h - top - bottom) / 6.4, scaleX * 1.95);
  const cx = w / 2, cy = top + (h - top - bottom) / 2;
  return {
    scale: scaleY, scaleX, scaleY, w, h,
    x: (wx) => cx + (wx - 21.5) * scaleX,
    y: (wy) => cy - wy * scaleY,
    invX: (sx) => (sx - cx) / scaleX + 21.5,
    invY: (sy) => (cy - sy) / scaleY,
  };
}

// Deterministic pebble speckle so the ice never shimmers.
const pebbles = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 2600; i++) pebbles.push({ x: rnd() * 46 - 1.5, y: (rnd() * 2 - 1) * 3.1, r: 0.5 + rnd() * 1.5, a: 0.05 + rnd() * 0.13 });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawArena(ctx, view, time) {
  const { w, h } = view;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0d1b2e'); bg.addColorStop(0.55, '#12283f'); bg.addColorStop(1, '#0a1624');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  // Arena glow + faint crowd dots behind the boards.
  const glow = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.62);
  glow.addColorStop(0, 'rgba(140,200,255,0.16)'); glow.addColorStop(1, 'rgba(140,200,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    const px = (i * 173.3) % w, py = 8 + ((i * 61.7) % 62);
    ctx.fillStyle = `hsla(${(i * 47) % 360},45%,${52 + (i % 5) * 6}%,0.5)`;
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 7); ctx.fill();
  }
  // Boards around the sheet.
  const bx = view.x(-1.7), by = view.y(3.05), bw = 46.4 * view.scaleX, bh = 6.1 * view.scaleY;
  ctx.fillStyle = '#274b6d'; roundRect(ctx, bx - 10, by - 10, bw + 20, bh + 20, 18); ctx.fill();
  ctx.fillStyle = '#f4f8fc'; roundRect(ctx, bx - 4, by - 4, bw + 8, bh + 8, 14); ctx.fill();
  // Ice.
  const ice = ctx.createLinearGradient(bx, by, bx, by + bh);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.5, '#f2f9ff'); ice.addColorStop(1, '#d3e7f7');
  ctx.fillStyle = ice; roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
  ctx.save(); roundRect(ctx, bx, by, bw, bh, 10); ctx.clip();
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(120,165,205,${p.a})`;
    ctx.beginPath(); ctx.arc(view.x(p.x), view.y(p.y), p.r, 0, 7); ctx.fill();
  }
  // Sheen sweeping slowly across the ice.
  const sheenX = bx + ((time * 26) % (bw + 500)) - 250;
  const sheen = ctx.createLinearGradient(sheenX - 130, 0, sheenX + 130, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(bx, by, bw, bh);
  drawMarkings(ctx, view);
  ctx.restore();
}

function line(ctx, view, wx, colour, width, dash = []) {
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(view.x(wx), view.y(SHEET.halfWidth));
  ctx.lineTo(view.x(wx), view.y(-SHEET.halfWidth)); ctx.stroke(); ctx.setLineDash([]);
}

function drawMarkings(ctx, view) {
  // Sidelines and centre line.
  ctx.strokeStyle = 'rgba(30,80,140,0.55)'; ctx.lineWidth = 2;
  for (const sy of [SHEET.halfWidth, -SHEET.halfWidth]) {
    ctx.beginPath(); ctx.moveTo(view.x(-1.2), view.y(sy)); ctx.lineTo(view.x(43.4), view.y(sy)); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,80,140,0.30)'; ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.moveTo(view.x(-1.2), view.y(0)); ctx.lineTo(view.x(43.4), view.y(0)); ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, view, SHEET.nearHogX, 'rgba(215,38,61,0.75)', 5);
  line(ctx, view, SHEET.farHogX, 'rgba(215,38,61,0.9)', 6);
  line(ctx, view, SHEET.teeX, 'rgba(30,80,140,0.5)', 2.5);
  line(ctx, view, SHEET.backX, 'rgba(30,80,140,0.65)', 3);
  // The house: blue, white, red, button.
  const cx = view.x(SHEET.teeX), cy = view.y(0);
  const ringCols = ['#2b6cb0', '#ffffff', '#d7263d', '#ffffff'];
  SHEET.rings.forEach((r, i) => {
    ctx.fillStyle = ringCols[i];
    ctx.beginPath(); ctx.ellipse(cx, cy, r * view.scaleX, r * view.scaleY, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.ellipse(cx, cy, 0.055 * view.scaleX, 0.055 * view.scaleY, 0, 0, 7); ctx.fill();
  // Hack: two footholds at the delivery end.
  ctx.fillStyle = '#33506e';
  for (const dy of [-0.16, 0.16]) {
    roundRect(ctx, view.x(SHEET.hackX) - 4, view.y(dy) - 13, 9, 26, 4); ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,80,140,0.75)';
  ctx.font = `700 ${Math.max(11, view.scale * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', view.x(SHEET.farHogX), view.y(SHEET.halfWidth) - 8);
  ctx.fillText('HOUSE', cx, view.y(SHEET.halfWidth) - 8);
  ctx.fillText('HACK', view.x(SHEET.hackX), view.y(SHEET.halfWidth) - 8);
}

// Frosty brush trail left where sweepers have worked the ice.
export function drawBrushTrails(ctx, view, trails) {
  ctx.lineCap = 'round';
  for (const trail of trails) {
    if (trail.length < 2) continue;
    for (const [width, alpha] of [[0.42, 0.28], [0.26, 0.38], [0.13, 0.5]]) {
      ctx.strokeStyle = `rgba(190,225,250,${alpha})`;
      ctx.lineWidth = width * view.scale;
      ctx.beginPath();
      trail.forEach((p, i) => i ? ctx.lineTo(view.x(p.x), view.y(p.y)) : ctx.moveTo(view.x(p.x), view.y(p.y)));
      ctx.stroke();
    }
    // Bristle streaks across the swept path.
    ctx.strokeStyle = 'rgba(90,150,205,0.55)'; ctx.lineWidth = 1.8;
    for (let i = 2; i < trail.length; i += 2) {
      const p = trail[i];
      ctx.beginPath();
      ctx.moveTo(view.x(p.x), view.y(p.y - 0.17));
      ctx.lineTo(view.x(p.x + 0.12), view.y(p.y + 0.17));
      ctx.stroke();
    }
  }
}

export function drawStone(ctx, view, s, opts = {}) {
  const x = view.x(s.x), y = view.y(s.y), r = SHEET.stoneR * view.scale * 1.3;
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(25,55,90,0.30)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.16, y + r * 0.34, r * 1.02, r * 0.9, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, '#c9d4de'); body.addColorStop(0.55, '#7e8fa0'); body.addColorStop(1, '#46586a');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,35,55,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Granite speckle + running band.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 7; i++) {
    const a = s.id * 2.3 + i * 1.71;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.09, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(235,245,255,0.65)'; ctx.lineWidth = r * 0.13;
  ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, 7); ctx.stroke();
  // Handle: coloured gooseneck that turns with the stone's rotation.
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, 7); ctx.fill();
  const hg = ctx.createLinearGradient(-r * 0.5, 0, r * 0.6, 0);
  hg.addColorStop(0, team.dark); hg.addColorStop(0.5, team.handle); hg.addColorStop(1, team.light);
  ctx.fillStyle = hg;
  roundRect(ctx, -r * 0.55, -r * 0.17, r * 1.18, r * 0.34, r * 0.17); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(r * 0.42, 0, r * 0.1, 0, 7); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.strokeStyle = 'rgba(255,190,40,0.95)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.32, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  if (opts.label) {
    ctx.fillStyle = '#12314f'; ctx.font = `800 ${Math.max(11, r * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(opts.label, x, y - r * 1.55);
  }
}

// A sweeper's brush working just ahead of the stone.
export function drawBrush(ctx, view, stone, time) {
  const v = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / v, uy = stone.vy / v;
  const wag = Math.sin(time * 26) * 0.16;
  const bx = stone.x + ux * 0.42 - uy * wag, by = stone.y + uy * 0.42 + ux * wag;
  const x = view.x(bx), y = view.y(by);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = Math.max(3, view.scale * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x - ux * view.scale * 1.15 + uy * view.scale * 0.55,
             y + uy * view.scale * 1.15 + ux * view.scale * 0.55);
  ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(-uy, ux));
  ctx.fillStyle = '#f2b705';
  roundRect(ctx, -view.scale * 0.09, -view.scale * 0.3, view.scale * 0.18, view.scale * 0.6, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,0,0.6)'; ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(view.scale * 0.09, i * view.scale * 0.075);
    ctx.lineTo(view.scale * 0.2, i * view.scale * 0.085); ctx.stroke();
  }
  ctx.restore();
  // Ice spray.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 8; i++) {
    const a = time * 13 + i * 2.4;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * view.scale * 0.22, y + Math.sin(a) * view.scale * 0.2, 2, 0, 7);
    ctx.fill();
  }
}

export function drawAimPreview(ctx, view, pts, team) {
  ctx.fillStyle = TEAMS[team].handle;
  pts.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.25 + 0.6 * (i / pts.length);
    ctx.beginPath(); ctx.arc(view.x(p.x), view.y(p.y), 3.4, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const rest = pts[pts.length - 1];
  if (rest) {
    ctx.strokeStyle = TEAMS[team].handle; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(view.x(rest.x), view.y(rest.y), SHEET.stoneR * view.scaleX, SHEET.stoneR * view.scaleY, 0, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(view.x(rest.x) - 7, view.y(rest.y)); ctx.lineTo(view.x(rest.x) + 7, view.y(rest.y));
    ctx.moveTo(view.x(rest.x), view.y(rest.y) - 7); ctx.lineTo(view.x(rest.x), view.y(rest.y) + 7);
    ctx.stroke();
  }
}

// Top scoreboard: ends, per-end scores, hammer, stones in hand.
export function drawScoreboard(ctx, view, g) {
  const { w } = view;
  const bw = Math.min(880, w - 32), bx = (w - bw) / 2, by = 8, bh = 90;
  ctx.fillStyle = 'rgba(8,22,38,0.88)'; roundRect(ctx, bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf4ff'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('HOUSE & HAMMER', bx + 18, by + 30);
  ctx.fillStyle = '#9fc6e8'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(g.modeLabel, bx + 18, by + 52);
  const ends = g.totalEnds;
  const cellW = Math.min(34, (bw - 330) / (ends + 1));
  const gx = bx + bw - (ends + 1) * cellW - 16;
  ctx.textAlign = 'center'; ctx.font = '700 12px system-ui, sans-serif';
  for (let e = 0; e < ends; e++) {
    ctx.fillStyle = e === g.end - 1 ? '#ffd94d' : '#9fc6e8';
    ctx.fillText(String(e + 1), gx + e * cellW + cellW / 2, by + 20);
  }
  ctx.fillStyle = '#ffd94d'; ctx.fillText('Σ', gx + ends * cellW + cellW / 2, by + 20);
  TEAMS.forEach((team, t) => {
    const ry = by + 40 + t * 24;
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(bx + 238, ry - 5, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#eaf4ff'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(g.teamNames[t], bx + 252, ry);
    if (g.hammer === t) {
      ctx.fillStyle = '#ffd94d'; ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('🔨', bx + 252 + ctx.measureText(g.teamNames[t]).width + 8, ry);
    }
    ctx.textAlign = 'center'; ctx.font = '700 15px system-ui, sans-serif';
    for (let e = 0; e < ends; e++) {
      const v = g.endScores[e] ? g.endScores[e][t] : null;
      ctx.fillStyle = v ? '#ffffff' : 'rgba(159,198,232,0.55)';
      ctx.fillText(v === null ? '·' : String(v), gx + e * cellW + cellW / 2, ry);
    }
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(String(g.totals[t]), gx + ends * cellW + cellW / 2, ry);
  });
  // Stones still in hand for this end.
  const shot = scoreEnd(g.stones);
  ctx.textAlign = 'left'; ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6e8';
  const status = g.phase === 'menu' ? '' :
    `End ${g.end} of ${g.totalEnds}` +
    (shot.points ? ` · ${g.teamNames[shot.team]} lie ${shot.points}` : ' · blank so far');
  ctx.fillText(status, bx + 18, by + 82);
  ctx.fillStyle = '#9fc6e8'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('in hand', bx + bw - 308, by + 82);
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < g.stonesLeft[t] ? TEAMS[t].handle : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(bx + bw - 252 + t * 118 + i * 13, by + 78, 5, 0, 7); ctx.fill();
    }
  }
}

export function drawBanner(ctx, view, text, sub) {
  if (!text) return;
  const { w, h } = view;
  ctx.fillStyle = 'rgba(8,22,38,0.82)';
  const bw = Math.min(720, w - 60);
  roundRect(ctx, (w - bw) / 2, h / 2 - 64, bw, sub ? 104 : 76, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(text, w / 2, h / 2 - 16);
  if (sub) {
    ctx.fillStyle = '#cfe6fa'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(sub, w / 2, h / 2 + 20);
  }
}
export { roundRect, inHouse };
