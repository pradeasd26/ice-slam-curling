// Computer opponent: searches a grid of draw angles and weights with the real physics,
// picks the shot that finishes nearest the button, then adds human-like error by difficulty.
import { HOUSE_X, HOUSE_Y, HACK_X, HACK_Y, clamp, simulateShot } from './physics.mjs';

const ANGLE_OFFSETS = [-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18];
const POWERS = [0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96];

export function aiChooseShot(stones, team, difficulty) {
  const easy = difficulty === 'easy';
  const tx = HOUSE_X + (Math.random() * 2 - 1) * (easy ? 26 : 10);
  const ty = HOUSE_Y + (Math.random() * 2 - 1) * (easy ? 26 : 10);
  const baseAngle = Math.atan2(ty - HACK_Y, tx - HACK_X);

  let best = null;
  for (const ao of ANGLE_OFFSETS) {
    for (const pw of POWERS) {
      const res = simulateShot(stones, team, baseAngle + ao, pw);
      const err = res.alive ? Math.hypot(res.x - tx, res.y - ty) : 1e9;
      if (!best || err < best.err) best = { err, angle: baseAngle + ao, power: pw };
    }
  }

  const angNoise = easy ? 0.055 : 0.016;
  const powNoise = easy ? 0.07 : 0.028;
  return {
    angle: best.angle + (Math.random() * 2 - 1) * angNoise,
    power: clamp(best.power + (Math.random() * 2 - 1) * powNoise, 0.3, 1),
  };
}
