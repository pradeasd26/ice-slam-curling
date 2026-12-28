// Deterministic demo playthroughs used for the screenshots and for automated rule tests.
// Every throw is a real player-style input (angle + power in radians / 0..1) fed through the
// live game flow; nothing is placed by hand. All scripts start a fresh game: end 1, Red throws
// first, Yellow holds the hammer.

// A full 16-stone end that finishes with Red scoring 1 (Red 1 – Yellow 0).
export const FULL_END = [
  { angle: -1.6428, power: 0.74 }, // 1  R draw to the button
  { angle: -1.7397, power: 0.67 }, // 2  Y draw, left
  { angle: -1.5694, power: 0.82 }, // 3  R draw, back of the house
  { angle: -1.5351, power: 0.69 }, // 4  Y draw, right
  { angle: -1.6781, power: 0.86 }, // 5  R draw, top left
  { angle: -1.649, power: 0.6 },   // 6  Y front stone
  { angle: -1.4837, power: 0.94 }, // 7  R draw, right wing
  { angle: -1.7117, power: 0.8 },  // 8  Y draw, left
  { angle: -1.5306, power: 0.67 }, // 9  R
  { angle: -1.8157, power: 0.67 }, // 10 Y
  { angle: -1.5045, power: 0.94 }, // 11 R
  { angle: -1.6235, power: 0.74 }, // 12 Y
  { angle: -1.4546, power: 0.85 }, // 13 R
  { angle: -1.7908, power: 0.61 }, // 14 Y
  { angle: -1.6879, power: 0.58 }, // 15 R
  { angle: -1.4868, power: 0.6 },  // 16 Y hammer
];

// Opening six of end 2: three red stones and two yellow stones around the house plus a yellow
// guard in front of it (Red scored end 1, so Yellow holds the hammer and Red throws first).
export const OPENING_SIX = [
  { angle: -1.6528, power: 0.74 }, // 1 R draw to the button
  { angle: -1.769, power: 0.51 },  // 2 Y front-left, nudged by the next yellow stone
  { angle: -1.5574, power: 0.7 },  // 3 R draw, right of the button
  { angle: -1.7007, power: 0.92 }, // 4 Y draw to the back-left rings
  { angle: -1.5044, power: 0.78 }, // 5 R draw, right wing
  { angle: -1.6653, power: 0.5 },  // 6 Y centre guard in front of the house
];

export const DEMOS = {
  // Cover: end 2 (Red leads 1–0, Yellow has the hammer) with six stones placed and Red's
  // fourth stone sliding into the house while the broom sweeps in front of it.
  cover: {
    throws: [...FULL_END, ...OPENING_SIX],
    action: { type: 'freeze', shot: { angle: -1.4628, power: 0.68 }, atStep: 120, sweepFrom: 24 },
  },
  // Aim: same six-stone opening, Red lines up the next draw with the predicted path shown.
  aim: {
    throws: [...OPENING_SIX],
    action: { type: 'aim', pointer: { x: 390, y: 261 } },
  },
  // Sweep: Red's fourth stone of end 2 is swept towards the open left side of the house.
  sweep: {
    throws: [...OPENING_SIX],
    action: { type: 'freeze', shot: { angle: -1.8108, power: 0.68 }, atStep: 120, sweepFrom: 20 },
  },
  // End: the complete 16-stone end, result popup on screen.
  end: {
    throws: [...FULL_END],
    action: { type: 'rest' },
  },
};
