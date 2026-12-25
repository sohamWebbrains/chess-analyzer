const KEYS = [
  ['Arrow keys', 'move around the board'],
  ['Enter', 'choose a square, or play to it'],
  ['K Q R B N P', 'put a White piece on the square (capital letters)'],
  ['k q r b n p', 'put a Black piece on the square (small letters)'],
  ['Delete', 'empty the square'],
  ['Escape', 'let go of the chosen piece, or leave a suggested line'],
  ['Left and Right', 'step through a suggested line'],
];

export default function KeyboardHelp() {
  return (
    <details className="help">
      <summary>Keyboard shortcuts</summary>
      <dl>
        {KEYS.map(([keys, action]) => (
          <div key={keys}>
            <dt>{keys}</dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
