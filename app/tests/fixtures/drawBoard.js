const LIGHT = [240, 217, 181];
const DARK = [181, 136, 99];

export function drawBoard({ width, height, box, page = [22, 21, 18], light = LIGHT, dark = DARK, tints = {} }) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const column = Math.floor(((x + 0.5 - box.x) / box.size) * 8);
      const row = Math.floor(((y + 0.5 - box.y) / box.size) * 8);
      const isInside = column >= 0 && column < 8 && row >= 0 && row < 8;
      const colour = isInside ? tints[row * 8 + column] ?? ((row + column) % 2 ? dark : light) : page;
      data.set([...colour, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}
