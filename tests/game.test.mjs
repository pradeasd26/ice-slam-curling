// Automated checks for the curling rules, collision solver, scoring, hammer and demo plans.
// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  W, H, STONE_R, HOUSE_X, HOUSE_Y, HOUSE_R, HACK_X, HACK_Y, HOG_Y, BACK_Y, V_MAX,
  TEAM_RED, TEAM_YELLOW, clamp, distToButton, newStone, stepStones, settleStones,
  separateOverlaps, simulateShot, allStopped, scoreHouse, hammerAfterEnd,
} from '../game/src/physics.mjs';
import { aiChooseShot } from '../game/src/ai.mjs';
import { DEMOS, FULL_END, OPENING_SIX } from '../game/src/demo.mjs';

// ---------- helpers ----------
const stone = (x, y, team, alive = true) => ({ ...newStone(x, y, team, 0, 0), alive, stopped: true });

function minGap(list) {
  let m = Infinity;
  const live = list.filter(s => s.alive);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      m = Math.min(m, Math.hypot(live[i].x - live[j].x, live[i].y - live[j].y) - live[i].r - live[j].r);
    }
  }
  return m;
}

function playThrow(list, team, angle, power, sweep = false) {
  const v = power * V_MAX;
  const s = newStone(HACK_X, HACK_Y, team, Math.cos(angle) * v, Math.sin(angle) * v);
  s.delivered = true;
  list.push(s);
  let n = 0;
  while (!allStopped(list) && n < 6000) { stepStones(list, sweep, null); n++; }
  return s;
}

function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// Replays a demo plan with the same rules as the live game (end scoring, hammer, next end).
function replayPlan(plan) {
  let stones = [];
  let throwCount = 0;
  let hammer = TEAM_YELLOW;
  const endScores = [];
  let total = [0, 0];
  let endNo = 1;
  const history = [];

  const recordEnd = () => {
    const pts = scoreHouse(stones);
    endScores.push(pts);
    total = [total[0] + pts[0], total[1] + pts[1]];
    hammer = hammerAfterEnd(hammer, pts);
    history.push({ endNo, pts, hammer, restGap: minGap(stones) });
  };

  for (let i = 0; i < plan.throws.length; i++) {
    if (throwCount === 16) {         // the previous end is complete: score it, clear the house
      recordEnd();
      stones = []; throwCount = 0; endNo++;
    }
    const th = plan.throws[i];
    const team = throwCount % 2 === 0 ? 1 - hammer : hammer;
    playThrow(stones, team, th.angle, th.power);
    throwCount++;
  }
  if (throwCount === 16) recordEnd(); // plan ended exactly on the last stone of an end

  return {
    stones, throwCount, hammer, endScores, total, endNo, history,
    applyActionShot(shot, steps, sweepFrom) {
      const team = throwCount % 2 === 0 ? 1 - hammer : hammer;
      const v = shot.power * V_MAX;
      const s = newStone(HACK_X, HACK_Y, team, Math.cos(shot.angle) * v, Math.sin(shot.angle) * v);
      s.delivered = true;
      s.trail = [];
      stones.push(s);
      let maxOverlapDuring = 0;
      for (let k = 1; k <= steps; k++) {
        stepStones(stones, k >= sweepFrom, null);
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 90) s.trail.shift();
        maxOverlapDuring = Math.max(maxOverlapDuring, -minGap(stones));
      }
      return { s, maxOverlapDuring };
    },
  };
}

// ---------- scoring ----------
test('scoreHouse: empty house scores nothing', () => {
  assert.deepEqual(scoreHouse([]), [0, 0]);
});

test('scoreHouse: one stone on the button scores one', () => {
  assert.deepEqual(scoreHouse([stone(HOUSE_X, HOUSE_Y, TEAM_RED)]), [1, 0]);
  assert.deepEqual(scoreHouse([stone(HOUSE_X + 4, HOUSE_Y - 3, TEAM_YELLOW)]), [0, 1]);
});

test('scoreHouse: only stones closer than the opponent nearest stone count', () => {
  // Red at radius 10 and 40; Yellow nearest at radius 60 -> Red 2
  const st = [
    stone(HOUSE_X - 10, HOUSE_Y, TEAM_RED),         // red: 10
    stone(HOUSE_X + 60, HOUSE_Y, TEAM_YELLOW),      // yellow nearest: 60
    stone(HOUSE_X, HOUSE_Y - 45, TEAM_RED),         // red: 45
  ];
  assert.deepEqual(scoreHouse(st), [2, 0]);
});

test('scoreHouse: yellow holds the shot and counts every closer stone', () => {
  const st = [
    stone(HOUSE_X, HOUSE_Y - 20, TEAM_RED),         // red nearest: 20
    stone(HOUSE_X + 10, HOUSE_Y, TEAM_YELLOW),      // yellow: 10 (shot)
    stone(HOUSE_X - 15, HOUSE_Y, TEAM_YELLOW),      // yellow: 15
    stone(HOUSE_X, HOUSE_Y + 55, TEAM_YELLOW),      // yellow: 55 (not closer than red 20)
    stone(HOUSE_X + 70, HOUSE_Y, TEAM_RED),
  ];
  assert.deepEqual(scoreHouse(st), [0, 2]);
});

test('scoreHouse: stones outside the house do not score and do not set the limit', () => {
  const outside = HOUSE_R + STONE_R + 8;
  const st = [
    stone(HOUSE_X + outside, HOUSE_Y, TEAM_YELLOW),          // out of the house, but closer than nobody
    stone(HOUSE_X, HOUSE_Y + 30, TEAM_RED),                  // in house
    stone(HOUSE_X - 30, HOUSE_Y, TEAM_RED),                  // in house
    stone(HOUSE_X, HOUSE_Y - outside - 10, TEAM_YELLOW),     // out of the house
  ];
  assert.deepEqual(scoreHouse(st), [2, 0]);
  assert.deepEqual(scoreHouse([stone(HOUSE_X, HOUSE_Y - outside - 1, TEAM_RED)]), [0, 0]);
});

test('scoreHouse: removed (dead) stones are ignored', () => {
  const st = [
    stone(HOUSE_X, HOUSE_Y, TEAM_RED, false),
    stone(HOUSE_X + 20, HOUSE_Y, TEAM_YELLOW, true),
  ];
  assert.deepEqual(scoreHouse(st), [0, 1]);
});

test('scoreHouse: a mixed house gives the shot team only its stones inside the opponent limit', () => {
  const st = [
    stone(480, 215, TEAM_RED),      // d = 5
    stone(455, 210, TEAM_RED),      // d = 25
    stone(510, 190, TEAM_RED),      // d ~ 36
    stone(440, 200, TEAM_YELLOW),   // d ~ 41.2
    stone(540, 240, TEAM_YELLOW),   // d ~ 67
  ];
  assert.deepEqual(scoreHouse(st), [3, 0]);
  // move the nearest yellow inside the third red stone: Red keeps 2
  st[3] = stone(505, 225, TEAM_YELLOW); // d ~ 29
  assert.deepEqual(scoreHouse(st), [2, 0]);
});

// ---------- hammer ----------
test('hammerAfterEnd: scoring team gives up the hammer, blank end keeps it', () => {
  assert.equal(hammerAfterEnd(TEAM_YELLOW, [1, 0]), TEAM_YELLOW);
  assert.equal(hammerAfterEnd(TEAM_RED, [1, 0]), TEAM_YELLOW);
  assert.equal(hammerAfterEnd(TEAM_RED, [0, 2]), TEAM_RED);
  assert.equal(hammerAfterEnd(TEAM_YELLOW, [0, 2]), TEAM_RED);
  assert.equal(hammerAfterEnd(TEAM_YELLOW, [0, 0]), TEAM_YELLOW);
  assert.equal(hammerAfterEnd(TEAM_RED, [0, 0]), TEAM_RED);
});

// ---------- line rules ----------
test('hog line: a delivered stone that stops short is removed', () => {
  const list = [];
  const s = newStone(480, 590, TEAM_RED, 0, -1.0); // slides ~80px, stops near y=525
  s.delivered = true;
  list.push(s);
  let n = 0;
  while (!allStopped(list) && n++ < 2000) stepStones(list, false, null);
  assert.equal(s.stopped, true);
  assert.ok(s.y + s.r >= HOG_Y, 'should have stopped short of clearing the hog line');
  assert.equal(s.alive, false);
});

test('hog line: a delivered stone that fully crosses stays in play', () => {
  const list = [];
  const s = playThrow(list, TEAM_RED, -Math.PI / 2, 0.72);
  assert.equal(s.alive, true);
  assert.ok(s.y + s.r < HOG_Y);
});

test('hog line: an undelivered stone resting short of the hog line is kept', () => {
  const list = [stone(480, 560, TEAM_RED)];
  list[0].delivered = false;
  stepStones(list, false, null);
  assert.equal(list[0].alive, true);
});

test('back line: a stone that slides past the back line is out of play', () => {
  const list = [];
  const s = newStone(480, 150, TEAM_RED, 0, -2.4);
  s.delivered = true;
  list.push(s);
  let n = 0;
  while (!allStopped(list) && n++ < 2000) stepStones(list, false, null);
  assert.equal(s.alive, false);
});

// ---------- collisions: never overlap ----------
test('separateOverlaps: stacked resting stones are pushed apart', () => {
  const list = [stone(480, 210, TEAM_RED), stone(480, 210, TEAM_YELLOW), stone(486, 214, TEAM_RED)];
  assert.ok(minGap(list) < 0);
  settleStones(list);
  assert.ok(minGap(list) >= -1e-9, `gap after settle: ${minGap(list)}`);
  assert.equal(list.every(s => s.stopped), true);
});

test('collision: two stones resolve elastically and rest without overlap', () => {
  const target = stone(480, 210, TEAM_YELLOW);
  const incoming = newStone(480, 320, TEAM_RED, 0, -3.2);
  incoming.delivered = true;
  const list = [target, incoming];
  let worst = 0, n = 0;
  while (!allStopped(list) && n++ < 4000) {
    stepStones(list, false, null);
    worst = Math.max(worst, -minGap(list));
  }
  assert.equal(allStopped(list), true);
  assert.ok(worst <= 1e-6, `overlap during motion: ${worst}`);
  assert.ok(minGap(list) >= -1e-9, `resting gap: ${minGap(list)}`);
  assert.ok(target.y < 210, 'the resting stone should be knocked towards the back line');
  assert.equal(incoming.alive, true);
});

test('collision: a very fast stone never tunnels through a resting stone', () => {
  const target = stone(480, 210, TEAM_YELLOW);
  const incoming = newStone(480, 420, TEAM_RED, 0, -60); // 60 px per step, far above V_MAX
  incoming.delivered = true;
  const list = [target, incoming];
  let worst = 0, n = 0, targetTopSpeed = 0;
  while (!allStopped(list) && n++ < 5000) {
    stepStones(list, false, null);
    worst = Math.max(worst, -minGap(list));
    targetTopSpeed = Math.max(targetTopSpeed, Math.hypot(target.vx, target.vy));
  }
  assert.equal(allStopped(list), true);
  assert.ok(worst <= 1e-6, `overlap during fast motion: ${worst}`);
  assert.ok(targetTopSpeed > 25, `the resting stone must absorb the hit, got ${targetTopSpeed.toFixed(1)} px/step`);
  assert.ok(incoming.y < 420, 'the fast stone must not be left behind its starting point');
});

test('collision: random high-speed clusters always settle with zero overlap', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const rnd = lcg(seed * 7919);
    const list = [];
    for (let i = 0; i < 22; i++) {
      const x = 380 + rnd() * 200, y = 140 + rnd() * 160;
      const s = newStone(x, y, i % 2, (rnd() * 2 - 1) * 28, (rnd() * 2 - 1) * 28);
      s.delivered = true;
      list.push(s);
    }
    let worst = 0, n = 0;
    while (!allStopped(list) && n++ < 6000) {
      stepStones(list, false, null);
      worst = Math.max(worst, -minGap(list));
    }
    assert.equal(allStopped(list), true, `seed ${seed}: did not settle`);
    assert.ok(minGap(list) >= -1e-9, `seed ${seed}: resting gap ${minGap(list)}`);
    assert.ok(worst <= 1.5, `seed ${seed}: worst transient overlap ${worst.toFixed(3)}px`);
    for (const s of list) {
      if (!s.alive) continue;
      assert.ok(s.x >= s.r - 1e-9 && s.x <= W - s.r + 1e-9, 'x inside sheet');
      assert.ok(s.y >= s.r - 1e-9 && s.y <= H - s.r + 1e-9, 'y inside sheet');
    }
  }
});

test('settle: a moving stone stopping against another stone never leaves an overlap', () => {
  const list = [];
  playThrow(list, TEAM_RED, -Math.PI / 2, 0.74);
  // aim a second stone straight at the first; then check the frozen arrangement
  const second = playThrow(list, TEAM_YELLOW, -Math.PI / 2, 0.74);
  assert.equal(second.stopped, true);
  assert.ok(minGap(list) >= -1e-9, `gap ${minGap(list)}`);
});

// ---------- AI ----------
test('AI: medium difficulty finds a shot that finishes in or near the house', () => {
  const stones = [];
  firstOpening(stones);
  const shot = aiChooseShot(stones, TEAM_RED, 'medium');
  assert.ok(Number.isFinite(shot.angle) && shot.power > 0.25 && shot.power <= 1);
  const res = simulateShot(stones, TEAM_RED, shot.angle, shot.power);
  assert.equal(res.alive, true);
  assert.ok(distToButton(res) <= HOUSE_R + STONE_R + 10, `AI ended ${distToButton(res).toFixed(1)}px from the button`);
  function firstOpening(list) {
    OPENING_SIX.forEach((t, i) => playThrow(list, i % 2 === 0 ? TEAM_RED : TEAM_YELLOW, t.angle, t.power));
  }
});

// ---------- demo plans (real playthroughs used for the screenshots) ----------
test('demo end: full 16-stone end scores Red 1, hands the hammer to Yellow, no overlaps', () => {
  const r = replayPlan(DEMOS.end);
  assert.deepEqual(r.endScores, [[1, 0]]);
  assert.deepEqual(r.total, [1, 0]);
  assert.equal(r.hammer, TEAM_YELLOW);
  assert.equal(r.throwCount, 16);
  assert.equal(r.stones.length, 16);
  assert.ok(r.history[0].restGap >= -1e-9, `rest gap ${r.history[0].restGap}`);
  assert.deepEqual(scoreHouse(r.stones), [1, 0]);
  const alive = r.stones.filter(s => s.alive);
  assert.ok(alive.some(s => s.team === TEAM_RED && distToButton(s) < 30), 'a red stone sits near the button');
  assert.ok(alive.some(s => s.team === TEAM_YELLOW && distToButton(s) < HOUSE_R + STONE_R), 'a yellow stone is in the house');
  assert.equal(alive.every(s => s.stopped), true);
});

test('demo cover: end 1 is Red 1-0, end 2 has six stones and a swept red stone frozen mid-slide', () => {
  assert.equal(DEMOS.cover.throws.length, 16 + 6);
  const r = replayPlan(DEMOS.cover);
  assert.deepEqual(r.endScores, [[1, 0]]);
  assert.deepEqual(r.total, [1, 0]);
  assert.equal(r.endNo, 2);
  assert.equal(r.throwCount, 6);
  assert.equal(r.hammer, TEAM_YELLOW, 'Red scored, so Yellow holds the hammer in end 2');
  assert.ok(minGap(r.stones) >= -1e-9, `rest gap before the action: ${minGap(r.stones)}`);

  const { s, maxOverlapDuring } = r.applyActionShot(DEMOS.cover.action.shot, DEMOS.cover.action.atStep, DEMOS.cover.action.sweepFrom);
  assert.equal(s.team, TEAM_RED, 'Red throws the frozen stone');
  assert.equal(s.alive, true);
  assert.equal(s.stopped, false, 'the frozen stone is still sliding');
  assert.ok(s.trail.length >= 40, 'the frozen stone leaves a visible brush trail');
  assert.ok(s.y + s.r < HOG_Y && s.y - s.r > BACK_Y, 'the sliding stone is on the sheet');
  assert.ok(maxOverlapDuring <= 1e-6, `overlap during the slide: ${maxOverlapDuring}`);
  assert.ok(minGap(r.stones) >= -1e-9, 'no stones overlap in the frozen frame');
  const live = r.stones.filter(x => x.alive);
  assert.ok(live.some(x => x.team === TEAM_RED && distToButton(x) < HOUSE_R + STONE_R));
  assert.ok(live.some(x => x.team === TEAM_YELLOW && distToButton(x) < HOUSE_R + STONE_R));
});

test('demo aim: six stones placed and the pointed shot finishes inside the house', () => {
  const r = replayPlan(DEMOS.aim);
  assert.equal(r.throwCount, 6);
  assert.equal(r.endNo, 1);
  assert.deepEqual(r.total, [0, 0]);
  assert.ok(minGap(r.stones) >= -1e-9, `rest gap: ${minGap(r.stones)}`);
  const p = DEMOS.aim.action.pointer;
  const angle = Math.atan2(p.y - HACK_Y, p.x - HACK_X);
  const power = clamp(Math.hypot(p.x - HACK_X, p.y - HACK_Y) / 520, 0.08, 1);
  const trace = [];
  const res = simulateShot(r.stones, TEAM_RED, angle, power, trace);
  assert.equal(res.alive, true, 'the aimed shot stays in play');
  assert.ok(distToButton(res) <= HOUSE_R + STONE_R, `aimed shot ends ${distToButton(res).toFixed(1)}px from the button`);
  assert.ok(trace.length > 20, 'the predicted path has enough points to draw');
});

test('demo sweep: Red fourth stone is frozen mid-slide with a trail and no overlap', () => {
  const r = replayPlan(DEMOS.sweep);
  assert.equal(r.throwCount, 6);
  assert.ok(minGap(r.stones) >= -1e-9);
  const { s, maxOverlapDuring } = r.applyActionShot(DEMOS.sweep.action.shot, DEMOS.sweep.action.atStep, DEMOS.sweep.action.sweepFrom);
  assert.equal(s.team, TEAM_RED);
  assert.equal(s.stopped, false);
  assert.equal(s.alive, true);
  assert.ok(s.trail.length >= 40, 'brush trail present');
  assert.ok(maxOverlapDuring <= 1e-6, `overlap during slide: ${maxOverlapDuring}`);
  assert.ok(minGap(r.stones) >= -1e-9, 'no overlap in the frozen frame');
});

test('current end of every demo has 16 scoring throws available (8 per team)', () => {
  assert.equal(FULL_END.length, 16);
  for (const [name, plan] of Object.entries(DEMOS)) {
    assert.ok(Array.isArray(plan.throws) && plan.throws.length > 0, `${name} has throws`);
    for (const t of [...plan.throws, ...(plan.action.shot ? [plan.action.shot] : [])]) {
      assert.ok(Number.isFinite(t.angle) && t.power > 0 && t.power <= 1, `${name} throw is valid`);
    }
    if (plan.action.type === 'freeze') {
      assert.ok(plan.action.atStep > plan.action.sweepFrom + 10, `${name} sweeps long enough to show a trail`);
    }
  }
});
