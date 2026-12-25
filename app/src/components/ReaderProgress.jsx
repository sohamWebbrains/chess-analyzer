import { useReaderProgress } from '../state/useReader.js';

export default function ReaderProgress({ vision }) {
  const share = useReaderProgress(vision);
  if (share === null) return null;
  const percent = Math.round(share * 100);
  return (
    <div className="notice">
      <label htmlFor="reader-progress">Getting the board reader ready: {percent}%. This is only needed once.</label>
      <progress id="reader-progress" max="100" value={percent} />
    </div>
  );
}
