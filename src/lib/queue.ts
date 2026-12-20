// The depth queue. Slot 0 is the look at the front, left of centre with its head
// near the top; slots 1…6 recede diagonally to the back-RIGHT, smaller,
// softer and hazier. Slot −1 is the exit: the front look slides out left,
// under the product rail.
//
// Values are fractions of the stage (x of its width, the rest of its
// height). Between slots they're Catmull-Rom interpolated so every figure
// travels a smooth curve, not a polyline.

const S0 = -1; // first slot in the tables
//               s = -1     0      1      2      3      4      5      6
const X =      [-0.24, 0.32,  0.555, 0.69,  0.79,  0.862, 0.925, 0.975];
const FEET =   [0.965, 0.905, 0.805, 0.728, 0.692, 0.672, 0.662, 0.656];
const H =      [0.92,  0.82,  0.548, 0.39,  0.325, 0.296, 0.28,  0.27];
const BLUR =   [0,     0,     1.1,   2.6,   7,     11,    14.5,  17];
const HAZE =   [0,     0,     0.03,  0.1,   0.28,  0.44,  0.58,  0.7];
const ALPHA =  [1,     1,     1,     1,     0.96,  0.82,  0.52,  0];

function sample(tab: number[], s: number) {
  const f = s - S0;
  const n = tab.length;
  if (f <= 0) return tab[0] + (tab[1] - tab[0]) * f; // extrapolate past the exit
  if (f >= n - 1) return tab[n - 1];
  const i = Math.floor(f);
  const t = f - i;
  const p0 = tab[Math.max(0, i - 1)];
  const p1 = tab[i];
  const p2 = tab[i + 1];
  const p3 = tab[Math.min(n - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export interface Slot {
  x: number;
  feet: number;
  h: number;
  /** Blur radius at a 900 px tall stage; scale by stage height. */
  blur: number;
  haze: number;
  alpha: number;
}

export function slot(s: number): Slot {
  return {
    x: sample(X, s),
    feet: sample(FEET, s),
    h: sample(H, s),
    blur: Math.max(0, sample(BLUR, s)),
    haze: Math.min(1, Math.max(0, sample(HAZE, s))),
    alpha: Math.min(1, Math.max(0, sample(ALPHA, s))),
  };
}

/** Furthest slot still drawn. */
export const LAST_SLOT = X.length + S0 - 1;
