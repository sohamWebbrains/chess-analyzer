import { useState } from 'react';

const COPIED = 'Copied.';
const NOT_COPIED = 'Copying is blocked here. Select the text and copy it yourself.';

export default function FenText({ fen, canCopy }) {
  const [result, setResult] = useState(null);
  const copy = async () => {
    const text = await navigator.clipboard.writeText(fen).then(() => COPIED, () => NOT_COPIED);
    setResult({ fen, text });
  };
  return (
    <div className="fen">
      <code id="fen">{fen}</code>
      <button type="button" disabled={!canCopy} onClick={copy}>Copy FEN</button>
      {result?.fen === fen && <span role="status">{result.text}</span>}
    </div>
  );
}
