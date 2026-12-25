const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const cornersOf = ({ x, y, size }) => [
  { corner: { x, y }, opposite: { x: x + size, y: y + size } },
  { corner: { x: x + size, y }, opposite: { x, y: y + size } },
  { corner: { x, y: y + size }, opposite: { x: x + size, y } },
  { corner: { x: x + size, y: y + size }, opposite: { x, y } },
];

const isInside = ({ x, y, size }, point) => point.x >= x && point.x <= x + size && point.y >= y && point.y <= y + size;

export function beginDrag(box, point, reach) {
  if (!box) return { anchor: point };
  const near = cornersOf(box).find(({ corner }) => Math.hypot(corner.x - point.x, corner.y - point.y) <= reach);
  if (near) return { anchor: near.opposite };
  if (isInside(box, point)) return { size: box.size, offset: { x: point.x - box.x, y: point.y - box.y } };
  return { anchor: point };
}

function squareFrom(anchor, point, image) {
  const goesRight = point.x >= anchor.x;
  const goesDown = point.y >= anchor.y;
  const size = Math.min(
    Math.max(Math.abs(point.x - anchor.x), Math.abs(point.y - anchor.y)),
    goesRight ? image.width - anchor.x : anchor.x,
    goesDown ? image.height - anchor.y : anchor.y,
  );
  return { x: goesRight ? anchor.x : anchor.x - size, y: goesDown ? anchor.y : anchor.y - size, size };
}

export function dragTo({ anchor, offset, size }, point, image) {
  if (anchor) return squareFrom(anchor, point, image);
  return {
    x: clamp(point.x - offset.x, 0, image.width - size),
    y: clamp(point.y - offset.y, 0, image.height - size),
    size,
  };
}
