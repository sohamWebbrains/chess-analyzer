const STEEPNESS = 0.00368208;

export function whiteShare({ cp, mate }) {
  if (mate !== null) return mate > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-STEEPNESS * cp));
}
