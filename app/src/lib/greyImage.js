export function toGrey({ data, width, height }) {
  const values = new Float32Array(width * height);
  for (let index = 0, at = 0; index < values.length; index++, at += 4) {
    values[index] = data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11;
  }
  return { values, width, height };
}

export function shrink(image, factor) {
  const width = Math.floor(image.width / factor);
  const height = Math.floor(image.height / factor);
  const columns = Uint32Array.from({ length: image.width }, (_, x) => Math.min(width - 1, Math.floor(x / factor)));
  const totals = new Float32Array(width * height);
  const counts = new Uint32Array(width * height);
  for (let y = 0; y < image.height; y++) {
    const row = Math.min(height - 1, Math.floor(y / factor)) * width;
    for (let x = 0; x < image.width; x++) {
      totals[row + columns[x]] += image.values[y * image.width + x];
      counts[row + columns[x]]++;
    }
  }
  return { values: totals.map((total, index) => total / counts[index]), width, height };
}
