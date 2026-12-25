export default function UpdateNotice({ onUpdate, onPostpone }) {
  return (
    <div className="notice">
      <p role="status">Update ready. Updating reloads the page and clears the board.</p>
      <div className="actions">
        <button type="button" className="main" onClick={onUpdate}>Update now</button>
        <button type="button" onClick={onPostpone}>Later</button>
      </div>
    </div>
  );
}
