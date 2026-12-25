const ring = (colour) => ({ boxShadow: `inset 0 0 0 4px ${colour}` });

export const UNSURE = ring('#e08a00');
export const CHOSEN = ring('#1a5fb4');
export const REACHABLE = { backgroundImage: 'radial-gradient(circle, rgb(26 95 180 / 75%) 20%, transparent 22%)' };
export const MOVED = { backgroundColor: 'rgb(255 214 10 / 50%)' };

export const styleSquares = (squares, style) => Object.fromEntries(squares.map((square) => [square, style]));
