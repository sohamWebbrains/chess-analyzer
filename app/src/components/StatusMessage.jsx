export default function StatusMessage({ text, isProblem }) {
  return <p role="status" className={isProblem ? 'status problem' : 'status'}>{text}</p>;
}
