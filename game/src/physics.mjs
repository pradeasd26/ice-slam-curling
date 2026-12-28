// Sheet geometry and stone physics shared by the live game, the AI simulation and scoring.
export const W = 960, H = 640;
export const STONE_R = 16;
export const HOUSE_X = 480, HOUSE_Y = 210, HOUSE_R = 110;
export const RINGS = [110, 80, 50, 12];
export const HACK_X = 480, HACK_Y = 610;
export const HOG_Y = 410;
export const BACK_Y = 100;

export const V_MAX = 6.6;
export const V_STOP = 0.045;
export const FRICTION = 0.988;
export const SWEEP_FRICTION = 0.9908;
export const CURL = 0.0028;
export const SWEEP_CURL = 0.0009;
export const STEP = 1 / 60;

export const TEAM_RED = 0, TEAM_YELLOW = 1;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const distToButton = (s) => Math.hypot(s.x - HOUSE_X, s.y - HOUSE_Y);

export function newStone(x, y, team, vx, vy) {
  return {
    x, y, vx: vx || 0, vy: vy || 0, r: STONE_R, team,
    alive: true, stopped: !(vx || vy), delivered: false,
    seed: Math.random() * 1000, trail: null,
  };
}

// Positional-only overlap removal: pushes every overlapping pair of live stones apart along
// their centre line and keeps them on the sheet. Repeats until nothing overlaps (or maxRounds).
export function separateOverlaps(list, maxRounds) {
  const rounds = maxRounds || 32;
  for (let round = 0; round < rounds; round++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (d >= minD) continue;
        let nx, ny;
        if (d < 1e-6) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
        const push = (minD - d) / 2 + 0.01;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        moved = true;
      }
    }
    // keep every stone inside the sheet before checking whether the pile has settled
    for (const s of list) {
      if (!s.alive) continue;
      const cx = clamp(s.x, s.r, W - s.r), cy = clamp(s.y, s.r, H - s.r);
      if (cx !== s.x || cy !== s.y) { s.x = cx; s.y = cy; moved = true; }
    }
    if (!moved) break;
  }
  return list;
}

// Bring every stone to rest and guarantee the resting arrangement has no overlaps.
export function settleStones(list) {
  for (const s of list) {
    if (s.alive) { s.vx = 0; s.vy = 0; s.stopped = true; }
  }
  separateOverlaps(list, 48);
}

// Advance all stones one 1/60 s step: friction, curl, cushions, elastic stone-to-stone
// collisions, then the hog-line and back-line rulings once a stone comes to rest.
// Fast stones are sub-stepped so they can never tunnel through one another.
// onHit(impactSpeed, x, y) is optional and fires for audible/visible collisions.
export function stepStones(list, sweep, onHit) {
  let maxSpeed = 0;
  for (const s of list) if (s.alive && !s.stopped) maxSpeed = Math.max(maxSpeed, Math.hypot(s.vx, s.vy));
  if (maxSpeed === 0) return;
  const sub = Math.max(1, Math.ceil(maxSpeed / (STONE_R * 0.5)));

  for (const s of list) {
    if (s.stopped || !s.alive) continue;
    const fric = sweep ? SWEEP_FRICTION : FRICTION;
    s.vx *= fric; s.vy *= fric;
    const spd = Math.hypot(s.vx, s.vy);
    if (spd > V_STOP) {
      const curlAmt = (sweep ? SWEEP_CURL : CURL) * (1 - Math.min(spd / V_MAX, 1));
      const ux = s.vx / spd, uy = s.vy / spd;
      s.vx += (-uy) * curlAmt * spd * 0.5;
      s.vy += (ux) * curlAmt * spd * 0.5;
    }
    for (let k = 0; k < sub; k++) {
      s.x += s.vx / sub; s.y += s.vy / sub;
    }
    if (s.x - s.r < 0) { s.x = s.r; s.vx = Math.abs(s.vx) * 0.35; }
    if (s.x + s.r > W) { s.x = W - s.r; s.vx = -Math.abs(s.vx) * 0.35; }
    if (s.y - s.r < 0) { s.y = s.r; s.vy = Math.abs(s.vy) * 0.35; }
    if (s.y + s.r > H) { s.y = H - s.r; s.vy = -Math.abs(s.vy) * 0.35; }
    if (Math.hypot(s.vx, s.vy) < V_STOP) {
      s.vx = 0; s.vy = 0; s.stopped = true;
    }
  }

  // elastic collisions: several passes so chains of touching stones settle without overlap
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (d >= minD) continue;
        let nx, ny;
        if (d < 1e-6) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
        const overlap = minD - d;
        a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
        const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
        const velN = rvx * nx + rvy * ny;
        if (velN < 0) {
          const e = 0.6;
          const jimp = -(1 + e) * velN / 2;
          a.vx += jimp * nx; a.vy += jimp * ny;
          b.vx -= jimp * nx; b.vy -= jimp * ny;
          if (Math.hypot(a.vx, a.vy) > V_STOP) a.stopped = false;
          if (Math.hypot(b.vx, b.vy) > V_STOP) b.stopped = false;
          if (pass === 0 && onHit && Math.abs(velN) > 0.22) {
            onHit(Math.abs(velN), (a.x + b.x) / 2, (a.y + b.y) / 2);
          }
        }
      }
    }
  }

  // positionally resolve any leftover squeeze (dense piles, walls), then apply line rulings
  separateOverlaps(list, 10);
  for (const s of list) {
    if (!s.alive) continue;
    s.x = clamp(s.x, s.r, W - s.r);
    s.y = clamp(s.y, s.r, H - s.r);
  }
  for (const s of list) {
    if (!s.alive) continue;
    // A delivered stone that stops without fully crossing the hog line is removed.
    if (s.stopped && s.delivered && s.y + s.r >= HOG_Y) { s.alive = false; continue; }
    // A stone wholly past the back line is out of play.
    if (s.y + s.r <= BACK_Y) s.alive = false;
  }
  // resting stones must never be left overlapping, even by a fraction of a pixel
  if (allStopped(list)) {
    settleStones(list);
    for (const s of list) {
      if (s.alive && s.y + s.r <= BACK_Y) s.alive = false;
    }
  }
}

export function allStopped(list) {
  return !list.some(s => s.alive && !s.stopped);
}

// Dry-run a throw on a copy of the live stones; returns the delivered stone's resting place.
// If a trace array is given, the stone's path (and any knock-on bounces) is recorded in it.
export function simulateShot(stones, team, angle, power, trace) {
  const list = stones.filter(s => s.alive).map(s => { const c = { ...s }; c.trail = null; return c; });
  const v = clamp(power, 0.05, 1) * V_MAX;
  const cand = newStone(HACK_X, HACK_Y, team, Math.cos(angle) * v, Math.sin(angle) * v);
  cand.delivered = true;
  list.push(cand);
  let guard = 0;
  if (trace) trace.push({ x: cand.x, y: cand.y });
  while (guard++ < 5000) {
    if (allStopped(list)) break;
    const wasMoving = !cand.stopped && cand.alive;
    stepStones(list, false, null);
    if (trace && wasMoving && !cand.stopped && cand.alive) trace.push({ x: cand.x, y: cand.y });
  }
  if (trace) trace.push({ x: cand.x, y: cand.y });
  return cand;
}

// Curling scoring: only stones in the house count; the team holding the shot scores one point
// per stone that lies closer to the button than the opponent's nearest stone.
export function scoreHouse(stones) {
  const inHouse = stones.filter(s => s.alive && distToButton(s) <= HOUSE_R + STONE_R);
  const pts = [0, 0];
  if (inHouse.length === 0) return pts;
  inHouse.sort((a, b) => distToButton(a) - distToButton(b));
  const winner = inHouse[0].team;
  const opp = inHouse.find(s => s.team !== winner);
  const limit = opp ? distToButton(opp) : Infinity;
  pts[winner] = inHouse.filter(s => s.team === winner && distToButton(s) < limit).length;
  return pts;
}

// Hammer rule: a team that scores gives up the hammer; a blank end keeps it with the holder.
export function hammerAfterEnd(hammerTeam, pts) {
  if (pts[0] > pts[1]) return TEAM_YELLOW;
  if (pts[1] > pts[0]) return TEAM_RED;
  return hammerTeam;
}
