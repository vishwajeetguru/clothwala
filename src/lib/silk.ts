export const SILK_LOOK = 2;
export const SILK_PRODUCT = 0;
export const SILK_ID = `${SILK_LOOK}-${SILK_PRODUCT}`;
export const SILK_COLOURS = ['chalk', 'espresso', 'sage'] as const;
export type SilkColour = typeof SILK_COLOURS[number];
export function silkLabel(colour: SilkColour) {
  return colour.charAt(0).toUpperCase() + colour.slice(1);
}
