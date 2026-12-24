const MAX_CONTRAST = 40;
const INNER_LINES = [1, 2, 3, 4, 5, 6, 7];
const CLEAR_OF_PIECES = [0.06, 0.94];
const CLEAR_OF_NEIGHBOURS = [0.14, 0.86];
const CENTRE_STEPS = 24;
const SIZE_STEPS = 16;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function lineProfiles({ values, width, height }, { across, along, square }, { isVertical, reach, parts }) {
  const [step, alongStep, limit, alongLimit] = isVertical ? [1, width, width, height] : [width, 1, height, width];
  return INNER_LINES.map((line) => {
    const start = Math.round(across + line * square) - reach;
    const contrast = new Float32Array(2 * reach + 1);
    for (let cell = 0; cell < 8; cell++) {
      const sign = (line + cell) % 2 ? 1 : -1;
      for (const part of parts) {
        const base = clamp(Math.round(along + (cell + part) * square), 0, alongLimit - 1) * alongStep;
        for (let index = 0; index < contrast.length; index++) {
          const position = clamp(start + index, 1, limit - 1);
          const change = values[base + (position - 1) * step] - values[base + position * step];
          contrast[index] += clamp(sign * change, -MAX_CONTRAST, MAX_CONTRAST);
        }
      }
    }
    return { start, contrast };
  });
}

function strengthNear({ start, contrast }, position, blur) {
  const first = Math.max(0, Math.ceil(position - blur - start));
  const last = Math.min(contrast.length - 1, Math.floor(position + blur - start));
  let total = 0;
  for (let index = first; index <= last; index++) {
    const distance = (start + index - position) / blur;
    total += contrast[index] * (1 - distance * distance);
  }
  return total;
}

function bestCentre(profiles, centre, square, blur, reach) {
  let best = { centre, strength: -Infinity };
  for (let step = -CENTRE_STEPS; step <= CENTRE_STEPS; step++) {
    const candidate = centre + (step / CENTRE_STEPS) * reach;
    const strength = profiles.reduce((sum, profile, index) => sum + strengthNear(profile, candidate + (INNER_LINES[index] - 4) * square, blur), 0);
    if (strength > best.strength) best = { centre: candidate, strength };
  }
  return best;
}

function alignOnce(image, { x, y, square }, { blur, reach, parts = CLEAR_OF_PIECES }) {
  const sampling = { reach: Math.ceil(2 * reach + blur), parts };
  const vertical = lineProfiles(image, { across: x, along: y, square }, { ...sampling, isVertical: true });
  const horizontal = lineProfiles(image, { across: y, along: x, square }, { ...sampling, isVertical: false });
  let best = { strength: -Infinity };
  for (let step = -SIZE_STEPS; step <= SIZE_STEPS; step++) {
    const candidate = square + ((step / SIZE_STEPS) * reach) / 3;
    const column = bestCentre(vertical, x + 4 * square, candidate, blur, reach);
    const row = bestCentre(horizontal, y + 4 * square, candidate, blur, reach);
    const strength = column.strength + row.strength;
    if (strength > best.strength) {
      best = { x: column.centre - 4 * candidate, y: row.centre - 4 * candidate, square: candidate, strength };
    }
  }
  return best;
}

export function alignBoard(image, rough) {
  const near = alignOnce(image, rough, { blur: 0.08 * rough.square, reach: 0.12 * rough.square, parts: CLEAR_OF_NEIGHBOURS });
  const small = Math.max(2, 0.02 * rough.square);
  const nearer = alignOnce(image, near, { blur: small, reach: small });
  return alignOnce(image, nearer, { blur: 2, reach: 1 });
}
