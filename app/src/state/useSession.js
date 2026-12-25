import { useEffect, useReducer, useRef, useState } from 'react';
import { fenOf, issueOf, playMove } from '../lib/boardPosition.js';
import { EMPTY, reduce } from './session.js';

export function useSession({ vision, engine }) {
  const [session, dispatch] = useReducer(reduce, EMPTY);
  const [seconds, setSeconds] = useState(3);
  const lastJob = useRef(0);
  const { image, position } = session;
  const url = image?.url;

  useEffect(() => {
    vision.open();
  }, [vision]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const change = (action) => {
    if (reduce(session, action).job !== session.job) engine.stop();
    dispatch(action);
  };

  async function read(source, drawn = null) {
    const job = ++lastJob.current;
    change({ type: 'readStarted', job, image: { ...source, drawn } });
    try {
      dispatch({ type: 'readFinished', job, reading: await vision.read(source.file, drawn) });
    } catch ({ message, next }) {
      dispatch({ type: 'readFailed', job, message, next });
    }
  }

  async function search(target) {
    const job = ++lastJob.current;
    const onUpdate = (lines) => dispatch({ type: 'searchUpdated', job, lines });
    dispatch({ type: 'searchStarted', job });
    try {
      dispatch({ type: 'searchFinished', job, lines: await engine.analyze(fenOf(target), { ms: seconds * 1000, onUpdate }) });
    } catch ({ message }) {
      dispatch({ type: 'searchFailed', job, message });
    }
  }

  const play = (move) => {
    const next = playMove(position, move);
    change({ type: 'movePlayed', move });
    if (!issueOf(next)) search(next);
  };

  return {
    session,
    seconds,
    setSeconds,
    change,
    play,
    analyze: () => search(position),
    stop: () => engine.stop(),
    openImage: (file) => read({ file, url: URL.createObjectURL(file) }),
    readSquare: (drawn) => read(image, drawn),
    readAgain: () => read(image, image.drawn),
  };
}
