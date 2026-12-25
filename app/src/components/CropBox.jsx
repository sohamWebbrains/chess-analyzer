import { useRef, useState } from 'react';
import { beginDrag, dragTo, nudge } from '../lib/cropGeometry.js';
import { SMALLEST_IMAGE } from '../lib/findBoard.js';

const CORNER_REACH = 24;
const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right'];

const percent = (part, whole) => `${(part / whole) * 100}%`;
const within = (value, limit) => Math.min(limit, Math.max(0, value));

export default function CropBox({ url, start, onRead, onCancel }) {
  const [image, setImage] = useState(null);
  const [box, setBox] = useState(start);
  const drag = useRef(null);

  const locate = (event) => {
    const area = event.currentTarget.getBoundingClientRect();
    const scale = image.width / area.width;
    return {
      point: { x: within((event.clientX - area.left) * scale, image.width), y: within((event.clientY - area.top) * scale, image.height) },
      reach: CORNER_REACH * scale,
    };
  };

  const press = (event) => {
    if (!image || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { point, reach } = locate(event);
    drag.current = { ...beginDrag(box, point, reach), before: box };
  };

  const move = (event) => {
    if (drag.current) setBox(dragTo(drag.current, locate(event).point, image));
  };

  const pressKey = (event) => {
    if (!image || event.ctrlKey || event.metaKey || event.altKey) return;
    const next = nudge(box, event.key, image);
    if (!next) return;
    event.preventDefault();
    setBox(next);
  };

  const release = () => {
    if (drag.current && box?.size < SMALLEST_IMAGE) setBox(drag.current.before);
    drag.current = null;
  };

  return (
    <section className="crop" aria-label="Select the board">
      <div
        className="crop-area"
        role="group"
        aria-label="Square around the board. Arrow keys move it, plus and minus change its size."
        tabIndex={0}
        onKeyDown={pressKey}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <img
          src={url}
          alt="The picture you opened"
          draggable={false}
          onLoad={({ target }) => setImage({ width: target.naturalWidth, height: target.naturalHeight })}
        />
        {image && box && (
          <div
            className="crop-box"
            style={{ left: percent(box.x, image.width), top: percent(box.y, image.height), width: percent(box.size, image.width), height: percent(box.size, image.height) }}
          >
            {CORNERS.map((corner) => <span key={corner} className={`corner ${corner}`} />)}
          </div>
        )}
      </div>
      <div className="actions">
        <button type="button" className="main" disabled={!box} onClick={() => onRead(box)}>Read this square</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  );
}
