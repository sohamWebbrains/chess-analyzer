const SPOTS = { check: 'radial-gradient(ellipse at center, rgb(255,0,0) 0%, rgb(231,0,0) 25%, rgba(169,0,0,0) 89%, rgba(158,0,0,0) 100%)' };

const place = (index) => `left:${(index % 8) * 12.5}%;top:${Math.floor(index / 8) * 12.5}%`;

function coordinateLabels({ bottom, colours, coordinates }) {
  if (coordinates === 'none') return '';
  const ranks = bottom === 'w' ? [...'87654321'] : [...'12345678'];
  const files = bottom === 'w' ? [...'abcdefgh'] : [...'hgfedcba'];
  const rankColumn = coordinates === 'left' ? 0 : 7;
  const ink = (row, column) => ((row + column) % 2 ? colours.light : colours.dark);
  return [
    ...ranks.map((rank, row) => `<i style="${place(row * 8 + rankColumn)};color:${ink(row, rankColumn)}"><b class="rank-${coordinates}">${rank}</b></i>`),
    ...files.map((file, column) => `<i style="${place(56 + column)};color:${ink(7, column)}"><b class="file-${coordinates}">${file}</b></i>`),
  ].join('');
}

const middle = (index) => ({ x: index % 8 + 0.5, y: Math.floor(index / 8) + 0.5 });

function arrowMarkup({ from, to, colour, width, opacity }, index) {
  const [start, end] = [middle(from), middle(to)];
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const reach = 1 - (width * 1.6) / length;
  const [x, y] = [start.x + (end.x - start.x) * reach, start.y + (end.y - start.y) * reach];
  return `<g opacity="${opacity}"><marker id="head${index}" orient="auto" overflow="visible" markerWidth="4" markerHeight="4" refX="2.05" refY="2"><path d="M0,0 V4 L3,2 Z" fill="${colour}"/></marker>`
    + `<line x1="${start.x}" y1="${start.y}" x2="${x}" y2="${y}" stroke="${colour}" stroke-width="${width}" marker-end="url(#head${index})"/></g>`;
}

function boardMarkup(shot, art) {
  const { pieces, colours, texture, highlighted, highlightColour, checkedSquare } = shot;
  const squares = pieces.map((_, index) => {
    const isDark = (index % 8 + Math.floor(index / 8)) % 2 === 1;
    return `<i style="${place(index)};background:${isDark ? colours.dark : colours.light}"></i>`;
  }).join('');
  const marks = highlighted.map((index) => `<i style="${place(index)};background:${highlightColour}"></i>`).join('');
  const check = checkedSquare === null ? '' : `<i style="${place(checkedSquare)};background:${SPOTS.check}"></i>`;
  const men = pieces.map((piece, index) => (piece === '.' ? '' : `<i style="${place(index)};background:url(${art[piece]}) center/${shot.pieceScale}% no-repeat"></i>`)).join('');
  const arrows = `<svg viewBox="0 0 8 8">${shot.arrows.map(arrowMarkup).join('')}</svg>`;
  const surface = texture ? `<img src="${texture}" alt="">` : squares;
  return `<div id="board" style="width:${shot.boardSize}px;height:${shot.boardSize}px">${surface}${marks}${check}${coordinateLabels(shot)}${men}${arrows}</div>`;
}

const player = (name, clock) => `<div class="player"><span class="face"></span><b>${name}</b><span class="clock">${clock}</span></div>`;

function moveList(history) {
  const rows = [];
  for (let index = 0; index < history.length; index += 2) {
    rows.push(`<tr><td>${index / 2 + 1}.</td><td>${history[index]}</td><td>${history[index + 1] ?? ''}</td></tr>`);
  }
  return `<table>${rows.slice(-14).join('')}</table>`;
}

const STYLE = `
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px "Segoe UI", system-ui, sans-serif; overflow: hidden; }
  .light { background: #edebe9; color: #4d4d4d; } .dark { background: #161512; color: #bababa; }
  .light .card { background: #fff; } .dark .card { background: #262421; }
  header { height: 52px; display: flex; gap: 22px; align-items: center; padding: 0 20px; }
  .desktop { display: flex; gap: 24px; justify-content: center; padding-top: 12px; }
  .card { padding: 14px; border-radius: 6px; } aside.card { width: 240px; height: 420px; overflow: hidden; }
  .player { display: flex; gap: 10px; align-items: center; height: 44px; }
  .face { width: 32px; height: 32px; background: #7a8b6f; } .clock { margin-left: auto; padding: 4px 12px; background: #8884; }
  td { padding: 3px 10px; } button { padding: 8px 16px; margin: 6px; }
  #board { position: relative; overflow: hidden; } #board img { width: 100%; height: 100%; display: block; }
  #board svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  #board i { position: absolute; width: 12.5%; height: 12.5%; font: 600 12px "Segoe UI", sans-serif; }
  #board b { position: absolute; } .rank-left { left: 3px; top: 2px; } .file-left { right: 4px; bottom: 1px; }
  .rank-right { right: 2px; top: 1px; } .file-right { left: 3px; bottom: 0; }
`;

export function shotPage(shot, art) {
  const board = `${player('Guest_4821', '4:12')}${boardMarkup(shot, art)}${player('Rookie_77', '3:58')}`;
  const nav = '<b>Chess</b><span>Play</span><span>Puzzles</span><span>Learn</span>';
  const tools = '<div class="card"><button>Undo</button><button>Flip</button><button>Next</button></div>';
  const body = shot.isPhone
    ? `<header>${nav}</header><div style="padding:0 ${shot.margin}px">${board}</div>${tools}<div class="card">${moveList(shot.history)}</div>`
    : `<header>${nav}</header><div class="desktop"><aside class="card"><h3>Casual game</h3><p>Rated, 5 minutes</p>${tools}</aside><div>${board}</div><aside class="card">${moveList(shot.history)}</aside></div>`;
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><body class="${shot.isDark ? 'dark' : 'light'}">${body}`;
}
