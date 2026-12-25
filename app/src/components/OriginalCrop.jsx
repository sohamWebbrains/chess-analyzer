const percent = (part, whole) => `${(part / whole) * 100}%`;

export default function OriginalCrop({ image: { url, width, box }, onSelect }) {
  return (
    <figure className="original">
      <div className="original-view">
        <img
          src={url}
          alt="The board in your picture"
          style={{ width: percent(width, box.size), left: percent(-box.x, box.size), top: percent(-box.y, box.size) }}
        />
      </div>
      <figcaption>Your picture</figcaption>
      <button type="button" onClick={onSelect}>Wrong area? Select the board</button>
    </figure>
  );
}
