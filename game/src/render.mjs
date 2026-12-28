// Canvas painting: night lake festival curling rink seen from above, drawn horizontally
// (stones are thrown from the left hack to the big house on the right).
// The physics module works in its own sheet coordinates; CAM maps them to the screen:
//   screen_x = W/2 + (midY - world_y) * s      (world y: hack 610 -> back line 100, rightwards)
//   screen_y = H/2 + (world_x - HOUSE_X) * s   (world x: lateral across the sheet, downwards)
import {
  STONE_R, HOUSE_X, HOUSE_Y, RINGS, HACK_X, HACK_Y, HOG_Y, BACK_Y,
  TEAM_RED, TEAM_YELLOW, distToButton,
} from './physics.mjs';

const TEAM_COLOR = ['#ff6b6b', '#ffd166'];
const TEAM_DARK = ['#9e3333', '#a87c16'];

export const CAM = { s: 1.6, iceHalf: 172, midY: 355, logicalH: 800 };

export function makeView(cssW, cssH) {
  const w = Math.max(900, Math.round((cssW / cssH) * CAM.logicalH));
  return { w, h: CAM.logicalH, s: CAM.s };
}
export function worldToScreen(V, x, y) {
  return { x: V.w / 2 + (CAM.midY - y) * V.s, y: V.h / 2 + (x - HOUSE_X) * V.s };
}
export function screenToWorld(V, sx, sy) {
  return { x: HOUSE_X + (sy - V.h / 2) / V.s, y: CAM.midY - (sx - V.w / 2) / V.s };
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Run a drawing callback in world (sheet) coordinates, mapped to the logical screen.
function withWorld(ctx, V, fn) {
  ctx.save();
  const s = V.s;
  ctx.transform(0, s, -s, 0, V.w / 2 + CAM.midY * s, V.h / 2 - HOUSE_X * s);
  fn();
  ctx.restore();
}

// ---------- ice ----------
let iceCache = { key: '', canvas: null };

function buildIce(V) {
  const t = document.createElement('canvas');
  t.width = V.w; t.height = V.h;
  const c = t.getContext('2d');
  const top = V.h / 2 - CAM.iceHalf * V.s, bot = V.h / 2 + CAM.iceHalf * V.s;
  const g = c.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#2f83b4');
  g.addColorStop(0.35, '#3f9bcc');
  g.addColorStop(0.68, '#4fb0dd');
  g.addColorStop(1, '#3a92c2');
  c.fillStyle = g;
  rrect(c, 10, top, V.w - 20, bot - top, 30);
  c.fill();

  c.save();
  rrect(c, 10, top, V.w - 20, bot - top, 30);
  c.clip();
  const rnd = mulberry32(20261229);
  // fine scratches across the ice
  for (let i = 0; i < 260; i++) {
    const x = rnd() * V.w, y = top + rnd() * (bot - top);
    const len = 40 + rnd() * 190, a = (rnd() * 2 - 1) * 0.28;
    c.strokeStyle = `rgba(225,248,255,${(0.05 + rnd() * 0.10).toFixed(3)})`;
    c.lineWidth = 0.6 + rnd() * 0.9;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
  }
  // pebble specks and frost
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * V.w, y = top + rnd() * (bot - top);
    c.fillStyle = rnd() < 0.6 ? `rgba(235,250,255,${(0.06 + rnd() * 0.14).toFixed(3)})` : `rgba(8,40,66,${(0.05 + rnd() * 0.08).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, 0.5 + rnd() * 1.1, 0, Math.PI * 2); c.fill();
  }
  // soft sheen bands
  for (let i = 0; i < 4; i++) {
    const x = (i + 0.4) * V.w / 4 + (rnd() - 0.5) * 80;
    const sg = c.createLinearGradient(x - 90, 0, x + 90, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg;
    c.save(); c.translate(x, (top + bot) / 2); c.rotate(-0.35); c.fillRect(-90, -(bot - top), 180, (bot - top) * 2); c.restore();
  }
  c.restore();
  return t;
}

function drawIce(ctx, V) {
  const key = V.w + 'x' + V.h;
  if (iceCache.key !== key) { iceCache = { key, canvas: buildIce(V) }; }
  ctx.drawImage(iceCache.canvas, 0, 0);
}

// ---------- sheet markings ----------
function drawMarkings(ctx, V) {
  withWorld(ctx, V, () => {
    const lat0 = HOUSE_X - 160, lat1 = HOUSE_X + 160;
    // centre line
    ctx.strokeStyle = 'rgba(215,242,255,0.30)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(HOUSE_X, BACK_Y); ctx.lineTo(HOUSE_X, HACK_Y + 20); ctx.stroke();
    // tee line through the house centre
    ctx.strokeStyle = 'rgba(225,244,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lat0, HOUSE_Y); ctx.lineTo(lat1, HOUSE_Y); ctx.stroke();
    // back line
    ctx.strokeStyle = 'rgba(235,248,255,0.72)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lat0, BACK_Y); ctx.lineTo(lat1, BACK_Y); ctx.stroke();
    // hog line
    ctx.save();
    ctx.strokeStyle = 'rgba(238,251,255,0.92)'; ctx.lineWidth = 4.2;
    ctx.setLineDash([16, 11]);
    ctx.beginPath(); ctx.moveTo(lat0, HOG_Y); ctx.lineTo(lat1, HOG_Y); ctx.stroke();
    ctx.restore();
    // hack
    ctx.fillStyle = 'rgba(232,247,255,0.85)';
    ctx.fillRect(HACK_X - 4, HACK_Y - 14, 8, 28);
    ctx.fillStyle = 'rgba(232,247,255,0.45)';
    ctx.fillRect(HACK_X - 12, HACK_Y - 7, 24, 14);
  });
  // labels in screen space, beside the lines
  ctx.save();
  ctx.font = '800 10px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(228,246,255,0.85)';
  const iceTop = V.h / 2 - CAM.iceHalf * V.s, iceBot = V.h / 2 + CAM.iceHalf * V.s;
  let p = worldToScreen(V, HOUSE_X, HOG_Y);
  ctx.textAlign = 'right';
  ctx.fillText('HOG LINE', p.x - 10, iceTop + 20);
  p = worldToScreen(V, HOUSE_X, BACK_Y);
  ctx.textAlign = 'left';
  ctx.fillText('BACK LINE', p.x + 10, iceBot - 12);
  ctx.restore();
}

// ---------- festival night backdrop: aurora, mountains, lanterns, spectators (all drawn in code) ----------
const AURORA = [
  { base: 46, amp: 13, phase: 0.4, col: '70,255,196', thick: 66 },
  { base: 60, amp: 10, phase: 2.1, col: '138,122,255', thick: 44 },
  { base: 34, amp: 9, phase: 4.3, col: '86,214,255', thick: 34 },
];

function drawSky(ctx, V, time) {
  const iceTop = V.h / 2 - CAM.iceHalf * V.s;
  const sky = ctx.createLinearGradient(0, 0, 0, iceTop + 6);
  sky.addColorStop(0, '#030917');
  sky.addColorStop(0.45, '#0a1d3d');
  sky.addColorStop(0.8, '#143a63');
  sky.addColorStop(1, '#1d4f7c');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, V.w, iceTop + 6);

  const rnd = mulberry32(4711);
  for (let i = 0; i < 150; i++) {
    const x = rnd() * V.w, y = rnd() * (iceTop - 16), r = 0.5 + rnd() * 1.1;
    const tw = 0.55 + 0.45 * Math.sin(time * (0.8 + rnd() * 1.7) + rnd() * 6.28);
    ctx.fillStyle = `rgba(225,242,255,${(0.25 + rnd() * 0.55 * tw).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAurora(ctx, V, time) {
  const iceTop = V.h / 2 - CAM.iceHalf * V.s;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, V.w, iceTop + 3); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const a of AURORA) {
    for (const [wf, al] of [[1, 0.085], [0.6, 0.13], [0.27, 0.19]]) {
      const breathe = 0.8 + 0.2 * Math.sin(time * 0.6 + a.phase);
      ctx.strokeStyle = `rgba(${a.col},${(al * breathe).toFixed(3)})`;
      ctx.lineWidth = a.thick * wf;
      ctx.beginPath();
      for (let x = -20; x <= V.w + 20; x += 14) {
        const y = a.base + a.amp * Math.sin(x * 0.0052 + a.phase + time * 0.11)
          + a.amp * 0.45 * Math.sin(x * 0.0135 + a.phase * 1.7 - time * 0.08);
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // soft vertical rays falling from the ribbons
  for (let i = 0; i < 26; i++) {
    const x = (i + 0.5) * V.w / 26 + Math.sin(time * 0.3 + i) * 8;
    let y = 44 + 12 * Math.sin(x * 0.0052 + 0.4 + time * 0.11);
    const g = ctx.createLinearGradient(0, y, 0, y + 58);
    g.addColorStop(0, `rgba(120,255,214,${(0.05 + 0.04 * Math.sin(time * 0.9 + i * 1.3)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(120,255,214,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 5 + (i % 3) * 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y + 58); ctx.stroke();
  }
  ctx.restore();
}

function drawMoon(ctx, V) {
  const x = V.w * 0.5 + 360, y = 44;
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 96);
  glow.addColorStop(0, 'rgba(210,236,255,0.42)');
  glow.addColorStop(0.35, 'rgba(150,200,255,0.16)');
  glow.addColorStop(1, 'rgba(150,200,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 96, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eef6ff';
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(178,204,232,0.55)';
  ctx.beginPath(); ctx.arc(x - 5, y - 4, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4, y + 5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 6, y - 6, 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawFlyingLanterns(ctx, V, time) {
  const iceTop = V.h / 2 - CAM.iceHalf * V.s;
  ctx.save();
  const rnd = mulberry32(90210);
  for (let i = 0; i < 8; i++) {
    const bx = rnd() * V.w, baseY = 30 + rnd() * 46, sp = 0.25 + rnd() * 0.35, sz = 4.5 + rnd() * 3.5;
    const span = iceTop - 14;
    const y = ((baseY - time * sp * 9) % (span + 30) + (span + 30)) % (span + 30) - 10;
    const x = bx + Math.sin(time * 0.4 + i * 2.1) * 12 + time * sp * 3 % 40;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, sz * 4.2);
    glow.addColorStop(0, 'rgba(255,190,96,0.5)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, sz * 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc56b';
    rrect(ctx, x - sz * 0.62, y - sz, sz * 1.24, sz * 1.75, sz * 0.4); ctx.fill();
    ctx.fillStyle = 'rgba(255,244,200,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y + sz * 0.35, sz * 0.34, sz * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawRidge(ctx, V, baseY, topMin, topMax, step, col, seed, snow) {
  const rnd = mulberry32(seed);
  const pts = [];
  for (let x = -30; x <= V.w + 30; x += step) {
    const t = (x + 30) / (V.w + 60);
    const h = topMin + (topMax - topMin) * (0.55 + 0.45 * Math.sin(t * 17 + seed) * Math.sin(t * 5.3 + seed * 0.7));
    const jitter = (rnd() - 0.5) * (topMax - topMin) * 0.28;
    pts.push({ x, y: baseY - Math.max(4, h + jitter) });
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, baseY + 8);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1].x, baseY + 8);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  if (snow) {
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      if (b.y < a.y && b.y < c.y) {
        const span = Math.min(step * 0.9, 26), drop = Math.max(8, (baseY - b.y) * 0.32);
        ctx.fillStyle = snow;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + span * 0.5, b.y + drop);
        ctx.lineTo(b.x + span * 0.14, b.y + drop * 0.72);
        ctx.lineTo(b.x, b.y + drop * 1.05);
        ctx.lineTo(b.x - span * 0.2, b.y + drop * 0.66);
        ctx.lineTo(b.x - span * 0.5, b.y + drop);
        ctx.closePath(); ctx.fill();
      }
    }
    // aurora light kissing the snow line
    const g = ctx.createLinearGradient(0, baseY - 40, 0, baseY);
    g.addColorStop(0, 'rgba(110,235,220,0)');
    g.addColorStop(1, 'rgba(110,235,220,0.14)');
    ctx.fillStyle = g; ctx.fillRect(0, baseY - 40, V.w, 40);
  }
  ctx.restore();
}

function drawPine(ctx, x, baseY, h, col) {
  ctx.fillStyle = col;
  const w = h * 0.42;
  for (let k = 0; k < 3; k++) {
    const y0 = baseY - h * (0.3 + k * 0.3), y1 = y0 - h * 0.42, ww = w * (1 - k * 0.22);
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + ww, y0); ctx.lineTo(x - ww, y0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(214,236,255,0.5)';
  ctx.beginPath(); ctx.moveTo(x, baseY - h * 1.02); ctx.lineTo(x + w * 0.22, baseY - h * 0.82); ctx.lineTo(x - w * 0.2, baseY - h * 0.82); ctx.closePath(); ctx.fill();
  ctx.fillStyle = col; ctx.fillRect(x - 2, baseY - h * 0.12, 4, h * 0.12 + 2);
}

function lanternString(ctx, x0, x1, y0, y1, sag, n, size, time) {
  // cord
  ctx.strokeStyle = 'rgba(10,16,30,0.75)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
    const flick = 0.82 + 0.18 * Math.sin(time * 2.3 + i * 1.7);
    const s = size * (0.88 + 0.16 * ((i * 5) % 3) / 2);
    ctx.strokeStyle = 'rgba(12,16,28,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 5); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y + 5 + s, 1, x, y + 5 + s, s * 4.4);
    glow.addColorStop(0, `rgba(255,176,84,${(0.5 * flick).toFixed(3)})`);
    glow.addColorStop(0.4, `rgba(255,140,60,${(0.18 * flick).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y + 5 + s, s * 4.4, 0, Math.PI * 2); ctx.fill();
    const body = ctx.createLinearGradient(x - s, 0, x + s, 0);
    body.addColorStop(0, '#e8653c'); body.addColorStop(0.5, '#ffb45e'); body.addColorStop(1, '#e8653c');
    ctx.fillStyle = body;
    rrect(ctx, x - s * 0.8, y + 5, s * 1.6, s * 2.05, s * 0.62); ctx.fill();
    ctx.fillStyle = 'rgba(20,14,12,0.8)';
    ctx.fillRect(x - s * 0.42, y + 4, s * 0.84, 2.2);
    ctx.fillRect(x - s * 0.34, y + 5 + s * 2.02, s * 0.68, 2);
  }
}

function drawFarShore(ctx, V, time) {
  const iceTop = V.h / 2 - CAM.iceHalf * V.s;
  // mountain ranges
  drawRidge(ctx, V, iceTop - 6, 30, 74, 34, '#1c3766', 17, 'rgba(196,224,250,0.62)');
  drawRidge(ctx, V, iceTop + 2, 12, 44, 26, '#0e2445', 41, 'rgba(150,190,228,0.35)');
  // far shore snow
  const g = ctx.createLinearGradient(0, iceTop - 14, 0, iceTop + 3);
  g.addColorStop(0, '#c6def3'); g.addColorStop(1, '#8fb4d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, iceTop - 12, V.w, 14);
  // pines and tiny crowd on the far bank
  const rnd = mulberry32(1337);
  for (let x = 14; x < V.w; x += 42 + rnd() * 46) {
    const h = 16 + rnd() * 20;
    drawPine(ctx, x, iceTop - 8, h, '#0a1c35');
  }
  for (let i = 0; i < Math.floor(V.w / 16); i++) {
    const x = rnd() * V.w, y = iceTop - 6 - rnd() * 5, r = 2.6 + rnd() * 2.2;
    ctx.fillStyle = `rgba(${20 + Math.floor(rnd() * 40)},${26 + Math.floor(rnd() * 30)},${54 + Math.floor(rnd() * 40)},0.95)`;
    ctx.beginPath(); ctx.arc(x, y - r, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - r * 1.2, y - r * 0.4, r * 2.4, r * 2.2);
  }
  // post-and-rope with lanterns along the far bank
  lanternString(ctx, 40, V.w - 40, 26, 30, 78, Math.max(8, Math.round(V.w / 95)), 8.5, time);
}

function drawTent(ctx, x, baseY, w, h, c1, c2) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, baseY - h * 0.3, 4, x, baseY - h * 0.3, w * 1.3);
  glow.addColorStop(0, 'rgba(255,186,96,0.42)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, baseY - h * 0.3, w * 1.3, 0, Math.PI * 2); ctx.fill();
  // glowing stall front
  ctx.fillStyle = '#ffcf87';
  ctx.beginPath(); ctx.moveTo(x - w * 0.62, baseY); ctx.lineTo(x - w * 0.5, baseY - h * 0.52); ctx.lineTo(x + w * 0.5, baseY - h * 0.52); ctx.lineTo(x + w * 0.62, baseY); ctx.closePath(); ctx.fill();
  // striped canopy
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x, baseY - h); ctx.lineTo(x + w, baseY - h * 0.44); ctx.lineTo(x - w, baseY - h * 0.44); ctx.closePath();
  ctx.clip();
  ctx.fillStyle = c1; ctx.fillRect(x - w, baseY - h, w * 2, h);
  ctx.fillStyle = c2;
  for (let i = -4; i <= 4; i++) {
    const x0 = x + i * w * 0.34;
    ctx.beginPath(); ctx.moveTo(x0, baseY - h); ctx.lineTo(x0 + w * 0.17, baseY - h); ctx.lineTo(x0 + w * 0.17 + w * 0.4, baseY); ctx.lineTo(x0 + w * 0.4, baseY); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(12,18,32,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x, baseY - h); ctx.lineTo(x, baseY - h - 10); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, baseY - h - 12, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawForeground(ctx, V, time) {
  const iceBot = V.h / 2 + CAM.iceHalf * V.s;
  const g = ctx.createLinearGradient(0, iceBot - 2, 0, V.h);
  g.addColorStop(0, '#c9e0f4');
  g.addColorStop(0.35, '#9dbfdd');
  g.addColorStop(1, '#5d7fa6');
  ctx.fillStyle = g;
  ctx.fillRect(0, iceBot, V.w, V.h - iceBot);
  // snow drift highlights
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 14; i++) {
    const x = (i + 0.5) * V.w / 14 + Math.sin(i * 2.3) * 26;
    ctx.beginPath(); ctx.ellipse(x, iceBot + 8 + (i % 3) * 5, 46, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // rink rope posts along the ice edge
  ctx.fillStyle = '#1b2d46';
  for (let x = 34; x < V.w; x += 92) { ctx.fillRect(x - 3, iceBot - 8, 6, 16); }
  ctx.strokeStyle = 'rgba(236,246,255,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(28, iceBot - 4); ctx.lineTo(V.w - 28, iceBot - 4); ctx.stroke();

  // tents and pines at the corners
  drawTent(ctx, 88, V.h - 4, 78, 78, '#e2574c', '#fff1d6');
  drawTent(ctx, V.w - 88, V.h - 4, 78, 78, '#f2b84b', '#fff1d6');
  const rnd = mulberry32(555);
  for (const [x0, x1] of [[20, 44], [V.w - 44, V.w - 20]]) {
    for (let x = x0; x <= x1; x += 16) drawPine(ctx, x, V.h - 2, 56 + rnd() * 26, '#0c2338');
  }

  // spectators along the near bank (kept clear of the stall tents at the corners)
  const cx0 = 156, cx1 = V.w - 156;
  const crowdN = Math.max(20, Math.round((cx1 - cx0) / 24));
  for (let i = 0; i < crowdN; i++) {
    const x = cx0 + (i + 0.5) * (cx1 - cx0) / crowdN + (rnd() - 0.5) * 10;
    const baseY = iceBot + 42 + rnd() * 14;
    const r = 6 + rnd() * 3.4, bodyH = 22 + rnd() * 12, bodyW = 15 + rnd() * 9;
    const pal = ['#1c2c52', '#2a2244', '#3b2430', '#143042', '#2d3a5a', '#3d2f1e', '#22334f'];
    const col = pal[Math.floor(rnd() * pal.length)];
    ctx.fillStyle = col;
    rrect(ctx, x - bodyW / 2, baseY - bodyH, bodyW, bodyH + 20, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, baseY - bodyH - r * 0.55, r, 0, Math.PI * 2); ctx.fill();
    // hats / scarves
    if (rnd() < 0.55) {
      ctx.fillStyle = rnd() < 0.5 ? '#d9554e' : '#e7b84b';
      ctx.beginPath(); ctx.arc(x, baseY - bodyH - r * 1.25, r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    if (rnd() < 0.35) {
      ctx.fillStyle = 'rgba(255,205,130,0.9)';
      ctx.beginPath(); ctx.arc(x + bodyW * 0.7, baseY - bodyH * 0.1, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // rim light from the rink
    ctx.fillStyle = 'rgba(190,226,255,0.28)';
    ctx.beginPath(); ctx.arc(x - r * 0.25, baseY - bodyH - r * 0.8, r * 0.42, 0, Math.PI * 2); ctx.fill();
  }

  // lantern posts on both sides of the near bank
  for (const [px, dir] of [[46, 1], [V.w - 46, -1]]) {
    ctx.strokeStyle = '#24344c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, V.h - 6); ctx.lineTo(px, V.h - 108); ctx.quadraticCurveTo(px, V.h - 122, px + dir * 18, V.h - 122); ctx.stroke();
    const lx = px + dir * 18, ly = V.h - 104;
    const flick = 0.85 + 0.15 * Math.sin(time * 2.6 + px);
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 64);
    glow.addColorStop(0, `rgba(255,186,96,${(0.62 * flick).toFixed(3)})`);
    glow.addColorStop(0.4, `rgba(255,150,70,${(0.22 * flick).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 64, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a2338'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(lx, V.h - 122); ctx.lineTo(lx, ly - 14); ctx.stroke();
    const body = ctx.createLinearGradient(lx - 11, 0, lx + 11, 0);
    body.addColorStop(0, '#e25c38'); body.addColorStop(0.5, '#ffbe68'); body.addColorStop(1, '#e25c38');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(lx, ly, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1420';
    ctx.fillRect(lx - 6, ly - 16, 12, 3); ctx.fillRect(lx - 5, ly + 13, 10, 3);
    ctx.strokeStyle = 'rgba(255,214,120,0.5)'; ctx.lineWidth = 1;
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(lx + k * 4, ly - 12); ctx.lineTo(lx + k * 4, ly + 12); ctx.stroke(); }
    // tassel
    ctx.strokeStyle = '#d9a04a'; ctx.beginPath(); ctx.moveTo(lx, ly + 16); ctx.lineTo(lx, ly + 24); ctx.stroke();
  }
}

function drawWarmReflections(ctx, V, time) {
  // lantern light spilling onto the ice edge (screen space)
  const iceTop = V.h / 2 - CAM.iceHalf * V.s, iceBot = V.h / 2 + CAM.iceHalf * V.s;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col] of [[90, iceBot + 4, 170, '255,160,80'], [V.w - 90, iceBot + 4, 170, '255,170,90'], [V.w * 0.3, iceTop - 2, 150, '255,160,80'], [V.w * 0.7, iceTop - 2, 150, '255,170,90']]) {
    const fl = 0.85 + 0.15 * Math.sin(time * 1.8 + x);
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${col},${(0.16 * fl).toFixed(3)})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y + (y < V.h / 2 ? 14 : -14), r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // aurora glow reflected on the far side of the ice
  const g = ctx.createLinearGradient(0, iceTop, 0, iceTop + 90);
  g.addColorStop(0, `rgba(96,236,206,${(0.15 + 0.04 * Math.sin(time * 0.7)).toFixed(3)})`);
  g.addColorStop(0.5, 'rgba(120,150,255,0.07)');
  g.addColorStop(1, 'rgba(120,150,255,0)');
  ctx.fillStyle = g;
  rrect(ctx, 10, iceTop, V.w - 20, 96, 0); ctx.fill();
  ctx.restore();
}

// ---------- house ----------
function drawHouse(ctx) {
  const x = HOUSE_X, y = HOUSE_Y, f = 1 / 16 * 18;
  ctx.save();
  ctx.fillStyle = 'rgba(12,62,98,0.32)';
  ctx.beginPath(); ctx.arc(x + 2, y + 3, RINGS[0] + 6, 0, Math.PI * 2); ctx.fill();

  const fills = [
    [RINGS[0], 'rgba(46,140,208,0.50)'],
    [RINGS[1], 'rgba(244,251,255,0.42)'],
    [RINGS[2], 'rgba(238,96,96,0.58)'],
    [RINGS[3], 'rgba(255,213,110,0.24)'],
  ];
  for (const [r, col] of fills) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const strokes = [
    [RINGS[0], 'rgba(140,212,250,0.98)', 5],
    [RINGS[1], 'rgba(250,253,255,0.97)', 4],
    [RINGS[2], 'rgba(246,112,112,0.98)', 4],
    [RINGS[3], 'rgba(255,213,110,0.9)', 2],
  ];
  for (const [r, col, w] of strokes) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - 30, y - 34, 10, x, y, RINGS[0]);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(6,34,58,0.14)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, RINGS[0], 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- trails ----------
function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (!s.alive || !s.trail || s.trail.length < 2) continue;
    const c = s.team === TEAM_RED ? '255,150,150' : '255,225,140';
    const tr = s.trail;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i], t = i / tr.length;
      ctx.strokeStyle = `rgba(205,240,255,${(0.32 * t).toFixed(3)})`;
      ctx.lineWidth = 42 * t;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.setLineDash([6, 5]);
    for (const off of [-10, 0, 10]) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i], t = i / tr.length;
        ctx.strokeStyle = `rgba(244,253,255,${(0.45 * t).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y + off); ctx.lineTo(b.x, b.y + off); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i], t = i / tr.length;
      ctx.strokeStyle = `rgba(${c},${(0.9 * t).toFixed(3)})`;
      ctx.lineWidth = 3.2 + 4.6 * t;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- stones ----------
// Granite body (cold grey with seeded speckles), team-coloured striking band and handle, cast shadow.
function drawStone(ctx, s) {
  const r = (s.r || STONE_R) * 1.13;
  const col = TEAM_COLOR[s.team], dark = TEAM_DARK[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  // light comes from the upper-left of the screen = world (-x, +y)
  const hx = -0.32 * r, hy = 0.36 * r;

  // cast shadow
  const sh = ctx.createRadialGradient(3.6, -3.3, r * 0.4, 3.6, -3.3, r * 1.3);
  sh.addColorStop(0, 'rgba(0,10,24,0.5)');
  sh.addColorStop(0.68, 'rgba(0,10,24,0.24)');
  sh.addColorStop(1, 'rgba(0,10,24,0)');
  ctx.fillStyle = sh;
  ctx.beginPath(); ctx.ellipse(3.6, -3.3, r * 1.2, r * 1.08, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,8,20,0.4)';
  ctx.beginPath(); ctx.arc(3.2, -2.9, r * 0.99, 0, Math.PI * 2); ctx.fill();

  // coloured striking band
  const band = ctx.createRadialGradient(hx, hy, r * 0.15, 0, 0, r * 1.14);
  band.addColorStop(0, '#ffffff');
  band.addColorStop(0.22, col);
  band.addColorStop(0.72, col);
  band.addColorStop(1, dark);
  ctx.fillStyle = band;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(12,8,12,0.55)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

  // granite disc
  const rg = r * 0.77;
  const gran = ctx.createRadialGradient(hx, hy, rg * 0.1, 0, 0, rg * 1.25);
  gran.addColorStop(0, '#f2f6fa');
  gran.addColorStop(0.3, '#c2ccd6');
  gran.addColorStop(0.68, '#95a1ae');
  gran.addColorStop(1, '#6a7683');
  ctx.fillStyle = gran;
  ctx.beginPath(); ctx.arc(0, 0, rg, 0, Math.PI * 2); ctx.fill();

  const rnd = mulberry32(Math.floor(s.seed || 1));
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, rg, 0, Math.PI * 2); ctx.clip();
  // mottled dark grains
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * rg * 0.94, sz = 0.5 + rnd() * 1.5;
    ctx.fillStyle = `rgba(38,46,58,${(0.16 + rnd() * 0.30).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, sz, 0, Math.PI * 2); ctx.fill();
  }
  // bright quartz flecks
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * rg * 0.95, sz = 0.35 + rnd() * 0.95;
    ctx.fillStyle = `rgba(246,251,255,${(0.28 + rnd() * 0.5).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, sz, 0, Math.PI * 2); ctx.fill();
  }
  // subtle inner rim shading
  const rim = ctx.createRadialGradient(0, 0, rg * 0.62, 0, 0, rg);
  rim.addColorStop(0, 'rgba(10,16,26,0)');
  rim.addColorStop(1, 'rgba(10,16,26,0.38)');
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.arc(0, 0, rg, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(16,20,28,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, rg, 0, Math.PI * 2); ctx.stroke();

  // coloured handle (cap) on top of the granite
  const hr = r * 0.5;
  const handle = ctx.createRadialGradient(hx * 0.8, hy * 0.8, hr * 0.08, 0, 0, hr * 1.12);
  handle.addColorStop(0, '#ffffff');
  handle.addColorStop(0.24, col);
  handle.addColorStop(0.76, col);
  handle.addColorStop(1, dark);
  ctx.fillStyle = handle;
  ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(256,256,256,0.55)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, hr * 0.9, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(24,10,10,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.stroke();
  // grip knob + bolt
  const knob = ctx.createRadialGradient(hx * 0.5, hy * 0.5, 1, 0, 0, hr * 0.5);
  knob.addColorStop(0, '#ffffff'); knob.addColorStop(0.35, col); knob.addColorStop(1, dark);
  ctx.fillStyle = knob;
  ctx.beginPath(); ctx.arc(0, 0, hr * 0.46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(28,20,20,0.65)';
  ctx.beginPath(); ctx.arc(0, 0, 1.3, 0, Math.PI * 2); ctx.fill();

  // glossy highlight on the upper-left
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.ellipse(hx * 0.9, hy * 0.9, rg * 0.34, rg * 0.18, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- sweeping crew ----------
// Two sweepers (top-down figures) run ahead of the sliding stone, brooms brushing the ice.
function drawSweeper(ctx, x, y, team, side, sweeping, time, seed, reach) {
  const col = TEAM_COLOR[team], dark = TEAM_DARK[team];
  const amp = sweeping ? 10 : 2.5, freq = sweeping ? 15 : 4.5;
  const stroke = Math.sin(time * freq + seed) * amp;
  const stride = Math.sin(time * (sweeping ? 13 : 8) + seed) * (sweeping ? 3 : 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.38, 1.38);

  // ground shadow, offset down-right (light from upper-left)
  ctx.fillStyle = 'rgba(0,14,30,0.30)';
  ctx.beginPath(); ctx.ellipse(2.5, 3.5, 15, 14.5, 0, 0, Math.PI * 2); ctx.fill();

  // legs + boots (walking behind the body towards +y)
  ctx.strokeStyle = '#1d2c44'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4.6, 5.5); ctx.lineTo(-5.4, 11 + stride); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4.6, 5.5); ctx.lineTo(5.4, 11 - stride); ctx.stroke();
  for (const b of [[-5.4, 12.2 + stride], [5.4, 12.2 - stride]]) {
    ctx.fillStyle = '#101a2a';
    ctx.beginPath(); ctx.ellipse(b[0], b[1], 3.2, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(150,190,225,0.32)';
    ctx.beginPath(); ctx.ellipse(b[0], b[1] - 1.6, 2.1, 1.9, 0, 0, Math.PI * 2); ctx.fill();
  }

  // broom shaft from the hands to the brush head ahead (-y)
  const rc = reach || 33;
  const bx = stroke, by = -rc;
  const gx = stroke * 0.3, gy = -11.5;
  ctx.strokeStyle = '#c59a63'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx, gy + 2); ctx.lineTo(bx, by); ctx.stroke();
  // brush head (wide, warm bristles)
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-stroke * 0.035 + side * 0.1);
  ctx.fillStyle = '#6b4a2a';
  rrect(ctx, -14, -4.2, 28, 4, 2); ctx.fill();
  ctx.fillStyle = sweeping ? '#fbe7ae' : '#e6ca8a';
  rrect(ctx, -14, -0.8, 28, 7.2, 2.6); ctx.fill();
  ctx.strokeStyle = 'rgba(110,78,36,0.65)'; ctx.lineWidth = 0.9;
  for (let i = -11; i <= 11; i += 3.7) { ctx.beginPath(); ctx.moveTo(i, 0.4); ctx.lineTo(i + i * 0.06, 6); ctx.stroke(); }
  ctx.restore();

  // shoulders / jacket: wider across (x), short front-to-back
  const jacket = ctx.createLinearGradient(-13, -7, 11, 9);
  jacket.addColorStop(0, '#ffe0e0');
  jacket.addColorStop(0.22, col); jacket.addColorStop(0.7, col); jacket.addColorStop(1, dark);
  ctx.fillStyle = jacket;
  ctx.beginPath(); ctx.ellipse(0, 0.5, 13.2, 8.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(16,10,14,0.55)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.ellipse(0, 0.5, 13.2, 8.4, 0, 0, Math.PI * 2); ctx.stroke();
  // reflective stripes across both shoulders
  ctx.strokeStyle = 'rgba(255,246,224,0.78)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9.6, 4.4); ctx.lineTo(-6.4, 7.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9.6, 4.4); ctx.lineTo(6.4, 7.4); ctx.stroke();

  // arms: upper arm + forearm reaching forward to the broom handle, with gloves
  for (const k of [-1, 1]) {
    const sx0 = 11.2 * k, sy0 = 0.2;
    const ex = gx + 3.8 * k, ey = gy + 1.4;
    const mx = (sx0 + ex) / 2 + 2.6 * k, my = (sy0 + ey) / 2 + 0.8;
    ctx.strokeStyle = k < 0 ? dark : col; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(mx, my); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#243550';
    ctx.beginPath(); ctx.arc(ex, ey, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,24,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(ex, ey, 2.7, 0, Math.PI * 2); ctx.stroke();
  }

  // head seen from above (sits ahead of the shoulders, follows the broom a little)
  const hx = stroke * 0.16, hy = -4.8;
  const dome = ctx.createRadialGradient(hx - 1.5, hy - 2, 0.6, hx, hy, 5.8);
  dome.addColorStop(0, '#fff0c8'); dome.addColorStop(0.45, col); dome.addColorStop(1, dark);
  ctx.fillStyle = dome;
  ctx.beginPath(); ctx.arc(hx, hy, 5.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(12,10,18,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(hx, hy, 5.3, 0, Math.PI * 2); ctx.stroke();
  // knit ribs
  ctx.strokeStyle = 'rgba(20,12,18,0.22)'; ctx.lineWidth = 0.9;
  for (let a = 0; a < 8; a++) {
    const ang = a * Math.PI / 4 + 0.35;
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * 1.8, hy + Math.sin(ang) * 1.8);
    ctx.lineTo(hx + Math.cos(ang) * 4.8, hy + Math.sin(ang) * 4.8); ctx.stroke();
  }
  // white fold of the beanie at the back (+y) and the pompom on top
  ctx.strokeStyle = 'rgba(250,252,255,0.92)'; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.arc(hx, hy, 4.3, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,100,70,0.5)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, Math.PI * 2); ctx.stroke();
  // nose tip peeking out at the front (-y) so the facing direction reads
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.ellipse(hx, hy - 5.6, 1.5, 1.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSweepers(ctx, view) {
  const moving = view.stones.find(s => s.alive && !s.stopped && s.delivered);
  if (!moving) return;
  if (moving.y > HOG_Y + 60 || moving.y < BACK_Y - 20) return;
  const sp = Math.hypot(moving.vx, moving.vy) || 1;
  const ux = moving.vx / sp, uy = moving.vy / sp;
  const px = -uy, py = ux;
  const lead = 4, side = 30, clear = 24;
  const sweeping = !!view.sweepActive;
  const others = view.stones.filter(s => s.alive && s.delivered && s !== moving);
  const pos = [];
  for (const k of [-1, 1]) {
    let x = moving.x + ux * lead + px * side * k;
    let y = moving.y + uy * lead + py * side * k;
    // keep the sweepers clear of every other stone and of each other
    for (let it = 0; it < 14; it++) {
      let moved = false;
      for (const o of others) {
        const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 0.001;
        if (d < clear) { x += (dx / d) * (clear - d); y += (dy / d) * (clear - d); moved = true; }
      }
      for (const p of pos) {
        const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 0.001;
        if (d < clear + 4) { x += (dx / d) * (clear + 4 - d); y += (dy / d) * (clear + 4 - d); moved = true; }
      }
      if (!moved) break;
    }
    pos.push({ x, y, k });
  }
  for (const p of pos) {
    // shorten the broom stroke if another stone sits right in front of the sweeper
    let reach = 33;
    for (const o of others) {
      const dx = o.x - p.x, dy = o.y - p.y;
      if (dy < 0 && Math.abs(dx) < 18) reach = Math.min(reach, Math.max(16, -dy - 11));
    }
    drawSweeper(ctx, p.x, p.y, moving.team, p.k, sweeping, view.time, p.k > 0 ? 1.9 : 0.3, reach);
  }
}

// ---------- aim guide ----------
function drawAimGuide(ctx, team, angle, power, trace, showPowerArc) {
  ctx.save();
  if (showPowerArc) {
    const r = 24, a0 = Math.PI - 1.2, span = 2.4;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,24,40,0.4)';
    ctx.beginPath(); ctx.arc(HACK_X, HACK_Y, r, a0, a0 + span); ctx.stroke();
    ctx.strokeStyle = TEAM_COLOR[team];
    ctx.beginPath(); ctx.arc(HACK_X, HACK_Y, r, a0, a0 + span * power); ctx.stroke();
  }
  let path = trace && trace.length > 1 ? trace : null;
  if (!path) {
    const len = 46 + power * 200;
    path = [{ x: HACK_X, y: HACK_Y }, { x: HACK_X + Math.cos(angle) * len, y: HACK_Y + Math.sin(angle) * len }];
  }
  const end = path[path.length - 1], prev = path[Math.max(0, path.length - 3)];
  ctx.strokeStyle = TEAM_COLOR[team];
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  ctx.stroke();
  ctx.setLineDash([]);
  const ah = Math.atan2(end.y - prev.y, end.x - prev.x);
  ctx.fillStyle = TEAM_COLOR[team];
  ctx.beginPath();
  ctx.moveTo(end.x + Math.cos(ah) * 11, end.y + Math.sin(ah) * 11);
  ctx.lineTo(end.x + Math.cos(ah + 2.5) * 10, end.y + Math.sin(ah + 2.5) * 10);
  ctx.lineTo(end.x + Math.cos(ah - 2.5) * 10, end.y + Math.sin(ah - 2.5) * 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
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
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.setLineDash([4, 6]); ctx.lineWidth = 2.4;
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
  const t = view.time, x = moving.x, y = moving.y;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 8, x, y, 64);
  g.addColorStop(0, 'rgba(235,250,255,0.24)');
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
    const alpha = 0.8 - row * 0.12;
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

// ---------- HUD: top scoreboard ----------
const CM_PER_UNIT = 183 / 110;   // house radius is 110 world units = 1.83 m in real curling
function shotDistText(d) {
  const cm = d * CM_PER_UNIT;
  return cm < 1 ? 'di tombol!' : Math.round(cm) + ' cm dari tombol';
}

function miniStone(ctx, x, y, r, team) {
  const col = TEAM_COLOR[team], dark = TEAM_DARK[team];
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, col); g.addColorStop(0.75, col); g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,246,252,0.9)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.56, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawScoreboard(ctx, V) {
  const w = Math.min(880, V.w - 40), h = 62, x = (V.w - w) / 2, y = 9;
  const cx = V.w / 2;
  ctx.save();
  // panel
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, 'rgba(10,24,46,0.88)');
  bg.addColorStop(1, 'rgba(6,15,30,0.88)');
  ctx.fillStyle = bg;
  rrect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(150,205,245,0.34)'; ctx.lineWidth = 1.5;
  rrect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
  rrect(ctx, x + 3, y + 3, w - 6, h - 6, 11); ctx.stroke();

  const hist = V.endHistory || [];
  const total = V.totalScore || [0, 0];
  const ends = V.totalEnds || 3;
  const curEnd = Math.min(V.endNo || 1, ends);
  const doneEnds = hist.length;

  // one team block (side = -1 red/left, +1 yellow/right)
  function teamBlock(team, side) {
    const col = team === TEAM_RED ? '#ff8d8d' : '#ffd97a';
    const label = team === TEAM_RED ? 'MERAH' : 'KUNING';
    const tag = team === TEAM_RED ? 'KAMU' : 'AI';
    const colW = 232;
    const bx = side < 0 ? x + 16 : x + w - 16 - colW;
    // big total
    const tx = side < 0 ? bx + 2 : bx + colW - 2;
    ctx.textAlign = side < 0 ? 'left' : 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '900 36px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = col;
    ctx.fillText(String(total[team]), tx, y + 47);
    const scoreW = ctx.measureText(String(total[team])).width;
    const nx = side < 0 ? tx + Math.max(24, scoreW + 10) : tx - Math.max(24, scoreW + 10);
    ctx.textAlign = side < 0 ? 'left' : 'right';
    ctx.font = '800 11px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = col;
    ctx.fillText(label, nx, y + 25);
    // tag pill
    const nameW = ctx.measureText(label).width;
    ctx.font = '800 8px system-ui, -apple-system, sans-serif';
    const tagW = ctx.measureText(tag).width + 10;
    const tagX = side < 0 ? nx + nameW + 6 : nx - nameW - 6 - tagW;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rrect(ctx, tagX, y + 14, tagW, 14, 7); ctx.fill();
    ctx.fillStyle = '#cfe6f7'; ctx.textAlign = 'center';
    ctx.fillText(tag, tagX + tagW / 2, y + 24);
    // hammer badge next to the name row
    const hasHammer = V.hammerTeam === team;
    ctx.textAlign = side < 0 ? 'left' : 'right';
    if (hasHammer) {
      ctx.font = '900 8px system-ui, -apple-system, sans-serif';
      const hw = ctx.measureText('HAMMER').width + 12;
      const hx = side < 0 ? nx : nx - hw;
      const hg = ctx.createLinearGradient(0, y + 33, 0, y + 48);
      hg.addColorStop(0, '#ffe08a'); hg.addColorStop(1, '#ffd166');
      ctx.fillStyle = hg;
      rrect(ctx, hx, y + 34, hw, 14, 7); ctx.fill();
      ctx.fillStyle = '#1a1205'; ctx.textAlign = 'center';
      ctx.fillText('HAMMER', hx + hw / 2, y + 44.5);
    } else {
      ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(185,214,238,0.6)';
      ctx.fillText('tanpa hammer', nx, y + 45);
    }
    // per-end cells
    const cellW = 24, gap = 4, gridX = side < 0 ? bx + colW - (ends * cellW + (ends - 1) * gap) : bx;
    for (let i = 0; i < ends; i++) {
      const cx0 = gridX + i * (cellW + gap);
      ctx.font = '800 8px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(190,216,240,0.7)';
      ctx.fillText('E' + (i + 1), cx0 + cellW / 2, y + 15);
      const active = i === curEnd - 1 && doneEnds < ends;
      ctx.fillStyle = active ? 'rgba(120,200,250,0.20)' : 'rgba(255,255,255,0.06)';
      rrect(ctx, cx0, y + 20, cellW, 26, 6); ctx.fill();
      ctx.strokeStyle = active ? 'rgba(140,215,255,0.75)' : 'rgba(160,205,240,0.22)';
      ctx.lineWidth = active ? 1.5 : 1;
      rrect(ctx, cx0, y + 20, cellW, 26, 6); ctx.stroke();
      const val = i < hist.length ? hist[i][team] : null;
      ctx.font = '900 14px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = val === null ? 'rgba(190,216,240,0.35)' : (val > 0 ? col : 'rgba(214,232,246,0.8)');
      ctx.fillText(val === null ? '·' : String(val), cx0 + cellW / 2, y + 38);
    }
  }
  teamBlock(TEAM_RED, -1);
  teamBlock(TEAM_YELLOW, 1);

  // centre: end, hammer, turn, stones left
  ctx.textAlign = 'center';
  ctx.font = '800 10px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#9fc4e6';
  ctx.fillText('END ' + curEnd + ' / ' + ends, cx, y + 19);
  // turn line
  let turnText, turnCol;
  if (V.turn && V.turn.startsWith('Giliran')) {
    turnText = V.turn; turnCol = V.currentTeam === TEAM_RED ? '#ff8d8d' : '#ffd97a';
  } else {
    turnText = V.turn || 'Siap bermain'; turnCol = '#e3eefb';
  }
  ctx.font = '800 14px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = turnCol;
  ctx.fillText(turnText, cx, y + 36);
  // stones left
  const sl = V.stonesLeft || [8, 8];
  ctx.font = '800 9px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(190,218,244,0.85)';
  const slText = 'SISA BATU  MERAH ' + sl[0] + ' · KUNING ' + sl[1];
  ctx.fillText(slText, cx, y + 52);
  ctx.restore();
}

// ---------- HUD: bottom panel (power, curl, shot) ----------
function drawBottomPanel(ctx, V) {
  const w = Math.min(920, V.w - 40), h = 72, x = (V.w - w) / 2, y = V.h - h - 10;
  ctx.save();
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, 'rgba(10,24,46,0.90)');
  bg.addColorStop(1, 'rgba(6,15,30,0.90)');
  ctx.fillStyle = bg;
  rrect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(150,205,245,0.34)'; ctx.lineWidth = 1.5;
  rrect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
  rrect(ctx, x + 3, y + 3, w - 6, h - 6, 11); ctx.stroke();

  const label = (t, lx, ly, col) => {
    ctx.font = '800 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = col || 'rgba(159,196,230,0.9)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(t, lx, ly);
  };
  const divider = (dx) => {
    ctx.strokeStyle = 'rgba(150,205,245,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(dx, y + 14); ctx.lineTo(dx, y + h - 14); ctx.stroke();
  };

  // --- power meter ---
  const power = Math.max(0, Math.min(1, V.aimPower || 0));
  label('KEKUATAN LEMPARAN', x + 18, y + 21);
  const bx = x + 18, by = y + 32, bw = Math.min(190, w * 0.24), bh = 14;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rrect(ctx, bx, by, bw, bh, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(160,205,240,0.30)'; ctx.lineWidth = 1;
  rrect(ctx, bx, by, bw, bh, 7); ctx.stroke();
  if (power > 0.01) {
    ctx.save();
    rrect(ctx, bx, by, bw, bh, 7); ctx.clip();
    const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, '#4fc6ff'); pg.addColorStop(0.5, '#ffe066'); pg.addColorStop(1, '#ff6f52');
    ctx.fillStyle = pg;
    ctx.fillRect(bx, by, bw * power, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(bx, by, bw * power, bh * 0.45);
    ctx.restore();
    ctx.strokeStyle = 'rgba(4,12,24,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx + bw * power, by - 3); ctx.lineTo(bx + bw * power, by + bh + 3); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(bx + bw * power, by - 3); ctx.lineTo(bx + bw * power, by + bh + 3); ctx.stroke();
  }
  for (const t of [0.25, 0.5, 0.75]) {
    ctx.strokeStyle = 'rgba(4,12,24,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(bx + bw * t, by + 1); ctx.lineTo(bx + bw * t, by + bh - 1); ctx.stroke();
  }
  const pctCol = power < 0.34 ? '#8fe0ff' : power < 0.67 ? '#ffe066' : '#ff9070';
  ctx.font = '900 17px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = pctCol; ctx.textAlign = 'left';
  ctx.fillText(Math.round(power * 100) + '%', bx + bw + 10, by + 13);

  const dx1 = x + 316;
  divider(dx1);
  // --- curl direction ---
  const cxx = dx1 + 14;
  label('ARAH CURL', cxx, y + 21);
  ctx.strokeStyle = '#8fe0ff'; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cxx + 4, y + 35);
  ctx.bezierCurveTo(cxx + 30, y + 35, cxx + 46, y + 40, cxx + 44, y + 55);
  ctx.stroke();
  // arrowhead pointing down-right
  ctx.fillStyle = '#8fe0ff';
  ctx.beginPath();
  ctx.moveTo(cxx + 44, y + 59);
  ctx.lineTo(cxx + 37.5, y + 49.5);
  ctx.lineTo(cxx + 50, y + 48.5);
  ctx.closePath(); ctx.fill();
  // little stone at the start of the arc
  miniStone(ctx, cxx + 4, y + 35, 5.5, V.currentTeam === TEAM_YELLOW ? TEAM_YELLOW : TEAM_RED);
  ctx.textAlign = 'left';
  ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#dcecfb';
  ctx.fillText('melengkung ke bawah', cxx + 62, y + 39);
  ctx.font = '700 9px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(159,196,230,0.85)';
  ctx.fillText('saat melambat', cxx + 62, y + 53);

  const dx2 = dx1 + 248;
  divider(dx2);
  // --- shot marker readout ---
  const sx = dx2 + 14;
  label('SHOT', sx, y + 21);
  if (V.shot && V.phase !== 'menu') {
    const col = V.shot.team === TEAM_RED ? '#ff8d8d' : '#ffd97a';
    const name = V.shot.team === TEAM_RED ? 'MERAH' : 'KUNING';
    miniStone(ctx, sx + 9, y + 37, 8, V.shot.team);
    ctx.textAlign = 'left';
    ctx.font = '800 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = col;
    ctx.fillText(name, sx + 23, y + 41);
    const nw = ctx.measureText(name).width;
    const d = V.shot.dist;
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#dcecfb';
    const dt = shotDistText(d);
    ctx.fillText(dt === 'di tombol!' ? '· ' + dt : '· ' + dt, sx + 23 + nw + 5, y + 41);
  } else {
    ctx.textAlign = 'left';
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(159,196,230,0.8)';
    ctx.fillText(V.phase === 'menu' ? 'belum ada lemparan' : 'belum ada batu di house', sx, y + 40);
  }
  ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(190,218,244,0.6)';
  ctx.textAlign = 'left';
  ctx.fillText('S = sapu (kurangi curl)', sx, y + 57);
  // status at right edge
  if (V.status) {
    ctx.textAlign = 'right';
    ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = V.sweepActive ? '#ffe066' : 'rgba(190,218,244,0.85)';
    ctx.fillText(V.status, x + w - 18, y + 21);
  }
  if (V.muted) {
    ctx.textAlign = 'right';
    ctx.font = '800 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(255,160,150,0.9)';
    ctx.fillText('SUARA: MATI (M)', x + w - 18, y + 57);
  }
  ctx.restore();
}

function drawShotMarker(ctx, V) {
  if (!V.shot || V.phase === 'menu') return;
  const p = worldToScreen(V, V.shot.x, V.shot.y);
  const rad = STONE_R * 1.13 * V.s;
  const col = V.shot.team === TEAM_RED ? '#ff8d8d' : '#ffd97a';
  const bob = Math.sin(V.time * 4) * 1.5;
  ctx.save();
  // pulsing ring around the shot stone
  const pulse = 0.55 + 0.45 * Math.sin(V.time * 5);
  ctx.strokeStyle = 'rgba(255,224,138,' + (0.55 + 0.35 * pulse) + ')';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(p.x, p.y, rad + 5 + pulse * 2.5, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // tag
  const tw = 46, th = 17;
  const ty = p.y - rad - 15 + bob;
  ctx.fillStyle = 'rgba(6,15,30,0.55)';
  rrect(ctx, p.x - tw / 2, ty - th / 2 + 1.5, tw, th, 8.5); ctx.fill();
  const g = ctx.createLinearGradient(0, ty - th / 2, 0, ty + th / 2);
  g.addColorStop(0, '#ffe9a6'); g.addColorStop(1, '#ffd166');
  ctx.fillStyle = g;
  rrect(ctx, p.x - tw / 2, ty - th / 2, tw, th, 8.5); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.5;
  rrect(ctx, p.x - tw / 2, ty - th / 2, tw, th, 8.5); ctx.stroke();
  // pointer notch
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(p.x - 5, ty + th / 2 - 0.5);
  ctx.lineTo(p.x, ty + th / 2 + 5.5);
  ctx.lineTo(p.x + 5, ty + th / 2 - 0.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a1205';
  ctx.font = '900 9px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHOT', p.x, ty + 0.5);
  ctx.restore();
}

// ---------- frame ----------
export function drawFrame(ctx, pxScale, view) {
  const V = view;
  ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);
  ctx.clearRect(0, 0, V.w, V.h);

  ctx.fillStyle = '#07152b'; ctx.fillRect(0, 0, V.w, V.h);
  drawSky(ctx, V, view.time);
  drawAurora(ctx, V, view.time);
  drawMoon(ctx, V);
  drawFlyingLanterns(ctx, V, view.time);
  drawFarShore(ctx, V, view.time);

  drawIce(ctx, V);
  drawWarmReflections(ctx, V, view.time);
  withWorld(ctx, V, () => drawHouse(ctx));
  drawMarkings(ctx, V);
  withWorld(ctx, V, () => {
    drawTrails(ctx, view.stones);
    drawSweepFx(ctx, view);
    drawSweepers(ctx, view);
    for (const s of view.stones) if (s.alive && s.stopped) drawStone(ctx, s);
    for (const s of view.stones) if (s.alive && !s.stopped) drawStone(ctx, s);
    drawInHand(ctx, view);
    drawParticles(ctx, view.particles);
  });
  drawForeground(ctx, V, view.time);
  drawShotMarker(ctx, view);
  drawScoreboard(ctx, view);
  drawBottomPanel(ctx, view);
}
