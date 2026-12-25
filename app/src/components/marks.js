const ring = (colour) => ({ boxShadow: `inset 0 0 0 4px ${colour}` });

export const UNSURE = { style: ring('#e08a00'), note: 'unsure' };
export const CHOSEN = { style: ring('#1a5fb4'), note: 'chosen' };
export const REACHABLE = {
  style: { backgroundImage: 'radial-gradient(circle, rgb(26 95 180 / 75%) 20%, transparent 22%)' },
  note: 'can go here',
};
export const MOVED = { style: { backgroundColor: 'rgb(255 214 10 / 50%)' }, note: 'last move' };

export const markSquares = (squares, mark) => Object.fromEntries(squares.map((square) => [square, mark]));

export const stylesOf = (marks) => Object.fromEntries(Object.entries(marks).map(([square, { style }]) => [square, style]));
