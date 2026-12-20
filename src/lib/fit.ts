import type {ProductKind} from '../content';

export const FIT_SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
export type FitSize = typeof FIT_SIZES[number];
export type FitUnit = 'cm' | 'in';
export const hasFitGuide = (kind: ProductKind) => kind !== 'boots' && kind !== 'shoes' && kind !== 'belt' && kind !== 'hat';

// Editorial sample body/length references, not manufacturer measurements or a fitting guarantee.
const LENGTH_M = [108, 114, 112, 111, 105, 106, 120, 121];
const DRAPE = [
  'A closer line through shoulders and waist, with less room for layering.',
  'A neat shoulder line with soft ease through the waist.',
  'Fluid, intentional ease through the shoulders and a natural drape over the waist.',
  'More room through the body, with a relaxed line for layering.',
  'The most ease through shoulders and hips, with a looser drop.',
];

export function fitMeasurements(lookIndex: number, size: FitSize) {
  const index = FIT_SIZES.indexOf(size);
  const grade = index - 2;
  return {
    shoulders: 39.5 + grade * 1.5,
    bust: 92 + grade * 4,
    waist: 74 + grade * 4,
    hips: 98 + grade * 4,
    length: (LENGTH_M[lookIndex] ?? 120) + grade * 1.5,
    drop: 2.5 + grade * 0.25,
    modelHeight: 175,
    drape: DRAPE[index],
  };
}

export function formatFit(value: number, unit: FitUnit) {
  if (unit === 'in') return `${(value / 2.54).toFixed(1)} in`;
  return `${Number(value.toFixed(1))} cm`;
}
