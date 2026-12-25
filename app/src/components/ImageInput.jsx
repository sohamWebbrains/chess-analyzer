import { useEffect, useEffectEvent, useState } from 'react';
import { fromFen } from '../lib/position.js';

const NOTHING_PASTED = 'There is no picture or FEN on the clipboard. Copy a screenshot, then paste again.';
const NOTHING_DROPPED = 'That was not a file. Save the picture first, then drop the file here.';

const allowDrop = (event) => event.preventDefault();
const isTyping = ({ target }) => Boolean(target.closest?.('input[type="text"]'));

export default function ImageInput({ onImage, onFen }) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');

  const openFile = (file, missing) => {
    setProblem(file ? '' : missing);
    if (file) onImage(file);
  };

  const openFen = (fen) => {
    try {
      onFen(fromFen(fen));
      setText('');
      setProblem('');
    } catch (error) {
      setProblem(error.message);
    }
  };

  const paste = useEffectEvent((event) => {
    const [file] = event.clipboardData.files;
    if (!file && isTyping(event)) return;
    event.preventDefault();
    const pasted = event.clipboardData.getData('text');
    if (!file && pasted.includes('/')) openFen(pasted);
    else openFile(file, NOTHING_PASTED);
  });

  const drop = useEffectEvent((event) => {
    event.preventDefault();
    openFile(event.dataTransfer.files[0], NOTHING_DROPPED);
  });

  useEffect(() => {
    const onPaste = (event) => paste(event);
    const onDrop = (event) => drop(event);
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', allowDrop);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', allowDrop);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  const choose = ({ target }) => {
    const [file] = target.files;
    if (file) openFile(file);
    target.value = '';
  };

  const submit = (event) => {
    event.preventDefault();
    openFen(text);
  };

  return (
    <section className="input">
      <div className="picker">
        <label>
          <input type="file" accept="image/*" onChange={choose} />
          <span>Choose a screenshot</span>
        </label>
        <p>or paste it, or drop it here</p>
      </div>
      <form className="fen-form" onSubmit={submit}>
        <label htmlFor="fen-input">Or a FEN</label>
        <input id="fen-input" type="text" value={text} placeholder="Paste a FEN here" autoComplete="off" spellCheck="false" onChange={(event) => setText(event.target.value)} />
        <button type="submit" disabled={!text.trim()}>Load</button>
      </form>
      {problem && <p role="alert" className="problem">{problem}</p>}
    </section>
  );
}
