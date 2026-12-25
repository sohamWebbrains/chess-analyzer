const STEPS = {
  ArrowUp: (row, column) => [row - 1, column],
  ArrowDown: (row, column) => [row + 1, column],
  ArrowLeft: (row, column) => [row, column - 1],
  ArrowRight: (row, column) => [row, column + 1],
  Home: (row) => [row, 0],
  End: (row) => [row, 7],
  PageUp: (row, column) => [0, column],
  PageDown: (row, column) => [7, column],
};

const isOnBoard = (value) => value >= 0 && value < 8;

export function moveCursor(square, key) {
  if (!Object.hasOwn(STEPS, key)) return null;
  const [row, column] = STEPS[key](Math.floor(square / 8), square % 8);
  return isOnBoard(row) && isOnBoard(column) ? row * 8 + column : square;
}
