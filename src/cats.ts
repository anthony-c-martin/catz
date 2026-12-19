// Belly center, vertical radius and string attachment for each balloon pose.
export const poses = {
  3: [.46, .28, .35, .64],
  4: [.69, .33, .5, .98],
  5: [.68, .33, .48, .98],
  6: [.65, .33, .52, .98],
  7: [.63, .36, .48, .97],
  8: [.64, .34, .76, .98],
  9: [.64, .32, .52, .96],
  10: [.63, .34, .49, .98],
  11: [.69, .32, .47, .98],
  12: [.6, .25, .56, .75],
  14: [.68, .29, .45, .82],
} as const;

export const balloons = [3,4,5,6,7,8,9,10,11,12,14] as const;
export const bodies = [...balloons,13] as const;
export const portraits = [5,6,7,11,14] as const;

// Mouth centers in the original, uncropped photo sprites.
export const mouths = [
  [.68,.55],[.46,.28],[.34,.33],[.22,.23],[.28,.52],
  [.4,.44],[.51,.63],[.37,.26],[.64,.24],[.74,.34],
  [.31,.3],[.48,.41],[.65,.42],[.76,.53],[.34,.37]
];

export function cast<T>(pool: readonly T[], count = pool.length) {
  const choices = [...pool];
  return Array.from({length:count}, () =>
    choices.splice(Math.floor(Math.random()*choices.length),1)[0]);
}
