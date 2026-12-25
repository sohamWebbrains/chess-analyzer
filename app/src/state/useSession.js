import { useEffect, useReducer, useRef } from 'react';
import { fenOf } from '../lib/boardPosition.js';
import { EMPTY, reduce } from './session.js';

const THINK_TIME = 3000;

export function useSession({ vision, engine }) {
  const [session, dispatch] = useReducer(reduce, EMPTY);
  const lastJob = useRef(0);
  const { image, position } = session;
  const url = image?.url;

  useEffect(() => vision.open(), [vision]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const change = (action) => {
    engine.stop();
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

  async function analyze() {
    const job = ++lastJob.current;
    dispatch({ type: 'searchStarted', job });
    try {
      dispatch({ type: 'searchFinished', job, lines: await engine.analyze(fenOf(position), { ms: THINK_TIME }) });
    } catch ({ message }) {
      dispatch({ type: 'searchFailed', job, message });
    }
  }

  return {
    session,
    change,
    analyze,
    openImage: (file) => read({ file, url: URL.createObjectURL(file) }),
    readSquare: (drawn) => read(image, drawn),
    readAgain: () => read(image, image.drawn),
  };
}
