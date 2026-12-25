const FILES = 'abcdefgh';

const seenFrom = (index, bottom) => (bottom === 'w' ? index : 63 - index);

export function squareIndex(name, bottom) {
  return seenFrom((8 - Number(name[1])) * 8 + FILES.indexOf(name[0]), bottom);
}

export function squareName(index, bottom) {
  const square = seenFrom(index, bottom);
  return `${FILES[square % 8]}${8 - Math.floor(square / 8)}`;
}
