// All canvas painting: generated ice sheet, house, stones, predicted aim path, brush trail and effects.
import {
  W, H, STONE_R, HOUSE_X, HOUSE_Y, RINGS, HACK_X, HACK_Y, HOG_Y, BACK_Y,
  TEAM_RED, TEAM_YELLOW,
} from './physics.mjs';

const TEAM_COLOR = ['#ff6b6b', '#ffd166'];
const TEAM_DARK = ['#9e3333', '#a87c16'];

let iceTex = null;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Procedural, deterministic ice: bright gradient, sheen, pebble speckles, brushed streaks, vignette.
function buildIceTexture() {
  const t = document.createElement('canvas');
  t.width = W; t.height = H;
  const c = t.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#123f5e');
  g.addColorStop(0.42, '#1a567d');
  g.addColorStop(0.78, '#216a95');
  g.addColorStop(1, '#2a7aa6');
  c.fillStyle = g; c.fillRect(0, 0, W, H);

  const rg = c.createRadialGradient(HOUSE_X, HOUSE_Y + 30, 30, HOUSE_X, HOUSE_Y + 50, 460);
  rg.addColorStop(0, 'rgba(175,225,255,0.22)');
  rg.addColorStop(0.5, 'rgba(120,190,235,0.08)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);

  const rnd = mulberry32(20261229);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * W, y = rnd() * H;
    c.fillStyle = `rgba(225,246,255,${(0.04 + rnd() * 0.09).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, 0.5 + rnd() * 1.2, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 1300; i++) {
    const x = rnd() * W, y = rnd() * H;
    c.fillStyle = `rgba(4,24,40,${(0.04 + rnd() * 0.06).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, 0.6 + rnd() * 1.3, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 90; i++) {
    const y = rnd() * H, len = 70 + rnd() * 280, x = rnd() * (W - len);
    c.strokeStyle = `rgba(210,238,255,${(0.03 + rnd() * 0.05).toFixed(3)})`;
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + (rnd() * 2 - 1) * 3); c.stroke();
  }
  const v = c.createRadialGradient(W / 2, H * 0.45, 220, W / 2, H * 0.5, 760);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,12,26,0.30)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  iceTex = t;
}

function drawIce(ctx) {
  if (!iceTex) buildIceTexture();
  ctx.drawImage(iceTex, 0, 0);

  ctx.strokeStyle = 'rgba(200,235,255,0.22)'; ctx.lineWidth = 2;
  roundRect(ctx, 26, 26, W - 52, H - 52, 28); ctx.stroke();

  ctx.strokeStyle = 'rgba(215,240,255,0.26)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(HOUSE_X, BACK_Y); ctx.lineTo(HOUSE_X, HACK_Y + 18); ctx.stroke();

  ctx.strokeStyle = 'rgba(225,244,255,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(44, BACK_Y); ctx.lineTo(W - 44, BACK_Y); ctx.stroke();

  ctx.save();
  ctx.strokeStyle = 'rgba(232,248,255,0.9)'; ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath(); ctx.moveTo(44, HOG_Y); ctx.lineTo(W - 44, HOG_Y); ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,242,255,0.78)';
  ctx.textAlign = 'left';
  ctx.fillText('HOG LINE', 50, HOG_Y - 8);
  ctx.textAlign = 'right';
  ctx.fillText('BACK LINE', W - 50, BACK_Y - 8);
  ctx.restore();

  ctx.fillStyle = 'rgba(225,244,255,0.78)';
  ctx.fillRect(HACK_X - 26, HACK_Y - 4, 52, 8);
  ctx.fillStyle = 'rgba(225,244,255,0.42)';
  ctx.fillRect(HACK_X - 9, HACK_Y + 2, 18, 18);
}

// Standard curling house: blue 12-foot, white 8-foot, red 4-foot, thin gold button ring and dot.
function drawHouse(ctx) {
  const x = HOUSE_X, y = HOUSE_Y;
  ctx.save();
  ctx.fillStyle = 'rgba(20,80,120,0.30)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 6, RINGS[0] + 6, RINGS[0] + 2, 0, 0, Math.PI * 2); ctx.fill();

  const fills = [
    [RINGS[0], 'rgba(58,156,222,0.40)'],
    [RINGS[1], 'rgba(242,249,255,0.24)'],
    [RINGS[2], 'rgba(236,104,104,0.42)'],
    [RINGS[3], 'rgba(255,209,102,0.16)'],
  ];
  for (const [r, col] of fills) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const strokes = [
    [RINGS[0], 'rgba(118,200,245,0.98)', 5],
    [RINGS[1], 'rgba(248,252,255,0.96)', 4],
    [RINGS[2], 'rgba(244,112,112,0.98)', 4],
    [RINGS[3], 'rgba(255,209,102,0.85)', 2],
  ];
  for (const [r, col, w] of strokes) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (!s.alive || !s.trail || s.trail.length < 2) continue;
    const c = s.team === TEAM_RED ? '255,150,150' : '255,225,140';
    const tr = s.trail;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // swept swath: brushed ice, pale cyan-white, widening towards the stone
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i];
      const t = i / tr.length;
      ctx.strokeStyle = `rgba(200,236,255,${(0.30 * t).toFixed(3)})`;
      ctx.lineWidth = 44 * t;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // broom bristle streaks inside the swath
    ctx.setLineDash([6, 5]);
    for (const off of [-11, 0, 11]) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        const t = i / tr.length;
        ctx.strokeStyle = `rgba(242,252,255,${(0.42 * t).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(a.x + off, a.y); ctx.lineTo(b.x + off, b.y); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // team-coloured line along the centre of the path
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i];
      const t = i / tr.length;
      ctx.strokeStyle = `rgba(${c},${(0.88 * t).toFixed(3)})`;
      ctx.lineWidth = 3.5 + 5 * t;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStone(ctx, s) {
  const base = TEAM_COLOR[s.team], dark = TEAM_DARK[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(0,10,20,0.42)';
  ctx.beginPath(); ctx.ellipse(4, 6, s.r * 1.0, s.r * 0.84, 0, 0, Math.PI * 2); ctx.fill();

  const g = ctx.createRadialGradient(-5, -7, 2, -1, -1, s.r * 1.12);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.20, base);
  g.addColorStop(0.72, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, s.r, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(20,6,6,0.5)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, s.r, 0, Math.PI * 2); ctx.stroke();

  const rnd = mulberry32(Math.floor(s.seed || 1));
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, rr = rnd() * s.r * 0.8;
    ctx.fillStyle = `rgba(20,10,10,${(0.12 + rnd() * 0.16).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 0.7 + rnd() * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-s.r * 0.36, -s.r * 0.46, s.r * 0.30, s.r * 0.17, -0.65, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, s.r * 0.82, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, s.r * 0.62, 0, Math.PI * 2); ctx.stroke();

  const hg = ctx.createRadialGradient(-2, -2, 1, 0, 0, s.r * 0.36);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.42, base); hg.addColorStop(1, dark);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, 0, s.r * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Aim guide: power arc around the hack plus the predicted stone path (curl and bounces).
function drawAimGuide(ctx, team, angle, power, trace, showPowerArc) {
  ctx.save();
  if (showPowerArc) {
    const r = 26, a0 = -Math.PI * 0.5 - 1.35, span = 2.7;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8,24,40,0.35)';
    ctx.beginPath(); ctx.arc(HACK_X, HACK_Y, r, a0, a0 + span); ctx.stroke();
    ctx.strokeStyle = TEAM_COLOR[team];
    ctx.beginPath(); ctx.arc(HACK_X, HACK_Y, r, a0, a0 + span * power); ctx.stroke();
  }

  let path = trace && trace.length > 1 ? trace : null;
  if (!path) {
    const len = 46 + power * 200;
    path = [{ x: HACK_X, y: HACK_Y }, { x: HACK_X + Math.cos(angle) * len, y: HACK_Y + Math.sin(angle) * len }];
  }
  const end = path[path.length - 1];
  const prev = path[Math.max(0, path.length - 3)];

  ctx.strokeStyle = TEAM_COLOR[team];
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  ctx.stroke();
  ctx.setLineDash([]);

  // arrow head at the predicted finish
  const ah = Math.atan2(end.y - prev.y, end.x - prev.x);
  ctx.fillStyle = TEAM_COLOR[team];
  ctx.beginPath();
  ctx.moveTo(end.x + Math.cos(ah) * 9, end.y + Math.sin(ah) * 9);
  ctx.lineTo(end.x + Math.cos(ah + 2.5) * 10, end.y + Math.sin(ah + 2.5) * 10);
  ctx.lineTo(end.x + Math.cos(ah - 2.5) * 10, end.y + Math.sin(ah - 2.5) * 10);
  ctx.closePath();
  ctx.fill();

  // ghost ring where the stone is expected to come to rest
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawInHand(ctx, view) {
  const { phase, pointer, aimAngle, aimPower, aiAim, aimTrace } = view;
  if (phase === 'aim' || phase === 'power') {
    drawStone(ctx, { x: HACK_X, y: HACK_Y, r: STONE_R, team: TEAM_RED, seed: 7 });
    drawAimGuide(ctx, TEAM_RED, aimAngle, aimPower, aimTrace, true);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  } else if (phase === 'ai' && aiAim) {
    drawStone(ctx, { x: HACK_X, y: HACK_Y, r: STONE_R, team: TEAM_YELLOW, seed: 9 });
    drawAimGuide(ctx, TEAM_YELLOW, aiAim.angle, aiAim.power, aiAim.trace, false);
  }
}

function drawSweepFx(ctx, view) {
  if (!view.sweepActive || view.phase !== 'moving') return;
  const moving = view.stones.find(s => s.alive && !s.stopped);
  if (!moving) return;
  const t = view.time;
  const x = moving.x, y = moving.y;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 8, x, y, 64);
  g.addColorStop(0, 'rgba(235,250,255,0.26)');
  g.addColorStop(1, 'rgba(235,250,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 64, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const yy = y + (row - 2) * 13 + Math.sin(t * 9 + i) * 3;
    const len = 46 + ((i * 37) % 26);
    const shift = ((t * 420 + i * 29) % 70) - 35;
    const alpha = 0.85 - row * 0.12;
    ctx.strokeStyle = `rgba(240,252,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 5 - row * 0.6;
    ctx.beginPath();
    ctx.moveTo(x + side * 22 + shift * 0.35 - len / 2, yy);
    ctx.quadraticCurveTo(x + side * 22 + shift * 0.35, yy - 4, x + side * 22 + shift * 0.35 + len / 2, yy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'ring') {
      const rr = p.r + (1 - a) * 26;
      ctx.strokeStyle = p.color.replace(/[\d.]+\)$/, (0.75 * a).toFixed(2) + ')');
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = p.color.replace(/[\d.]+\)$/, (0.95 * a).toFixed(2) + ')');
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.7), 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Paint one complete frame from the game's current view state.
export function drawFrame(ctx, view) {
  ctx.clearRect(0, 0, W, H);
  drawIce(ctx);
  drawHouse(ctx);
  drawTrails(ctx, view.stones);
  drawSweepFx(ctx, view);                     // broom strokes lie on the ice, under the stones
  for (const s of view.stones) if (s.alive && s.stopped) drawStone(ctx, s);
  for (const s of view.stones) if (s.alive && !s.stopped) drawStone(ctx, s);
  drawInHand(ctx, view);
  drawParticles(ctx, view.particles);
}
