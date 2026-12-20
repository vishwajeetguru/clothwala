/** CSS-pixel frame for the full look, between both mobile Polaroid lanes. */
export function mobileReviewFrame(width: number, height: number, aspect: number) {
  // The card at its widest plus photo gutter, edge margin, and drift clearance.
  const lane = Math.min(80, Math.max(68, width * .18)) + 12;
  const short = height < 440;
  const top = short ? 70 : 93;
  const bottom = short ? 68 : 92;
  const room = Math.max(1, height - top - bottom);
  const modelHeight = Math.min(room, Math.max(1, width - lane * 2) / Math.max(.1, aspect));
  return {h: modelHeight, x: width / 2, feet: top + (room + modelHeight) / 2};
}
