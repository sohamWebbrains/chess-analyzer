import { describe, expect, test } from 'vitest';
import { fenOf } from '../../src/lib/boardPosition.js';
import { fromFen } from '../../src/lib/position.js';
import { EMPTY, reduce } from '../../src/state/session.js';
import { statusText } from '../../src/state/statusText.js';

const MATE = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1';
const LINES = [{ rank: 1, moves: ['h5f7'], cp: null, mate: 1, depth: 20 }];
const IMAGE = { file: 'file', url: 'blob:1', drawn: null };
const BOX = { x: 10, y: 20, size: 300, score: 30 };

const play = (state, ...actions) => actions.reduce(reduce, state);
const reading = (fen, turn) => ({
  squares: fromFen(fen).pieces.map((piece) => ({ piece, confidence: 0.99 })),
  bottom: 'w',
  turn,
  box: BOX,
  image: { width: 800, height: 600 },
});
const readStarted = (job) => ({ type: 'readStarted', job, image: IMAGE });
const readFinished = (job, fen = MATE, turn = 'w') => ({ type: 'readFinished', job, reading: reading(fen, turn) });
const fromImage = play(EMPTY, readStarted(1), readFinished(1));
const fromText = play(EMPTY, { type: 'fenLoaded', parsed: fromFen(MATE) });
const thinking = play(fromImage, { type: 'searchStarted', job: 2 });
const searchFinished = (job) => ({ type: 'searchFinished', job, lines: LINES });

describe('reading', () => {
  test('goes from empty through reading to review', () => {
    const started = play(EMPTY, readStarted(1));
    expect(started).toMatchObject({ status: 'reading', position: null, image: IMAGE });
    expect(statusText(started).text).toBe('Reading the board…');
    expect(fromImage).toMatchObject({ status: 'review', image: { url: 'blob:1', width: 800, height: 600, box: BOX } });
    expect(fenOf(fromImage.position)).toBe(MATE);
    expect(statusText(fromImage).text).toMatch(/^Board read\..*press Best move/);
  });

  test('ignores the answer for an earlier picture', () => {
    const second = play(EMPTY, readStarted(1), readStarted(2));
    expect(play(second, readFinished(1))).toBe(second);
    expect(play(second, { type: 'readFailed', job: 1, message: 'Old', next: 'retry' })).toBe(second);
    expect(play(second, readFinished(2)).status).toBe('review');
  });

  test('a new picture forgets the old position, side to move and undo steps', () => {
    const next = play(fromImage, { type: 'boardCleared' }, readStarted(3), readFinished(3, MATE, null));
    expect(next.position.turn).toBe('');
    expect(next.history).toEqual([]);
    expect(statusText(next).text).toMatch(/choose who is to move/);
  });

  test('offers the crop only when no board was found', () => {
    const failed = (next) => play(EMPTY, readStarted(1), { type: 'readFailed', job: 1, message: 'Do this next.', next });
    expect(failed('crop')).toMatchObject({ status: 'error', isCropping: true, image: IMAGE });
    expect(failed('choose')).toMatchObject({ status: 'error', isCropping: false });
    expect(statusText(failed('choose'))).toEqual({ text: 'Do this next.', isProblem: true });
  });
});

describe('analysing', () => {
  test('shows the best move when it arrives', () => {
    const done = play(thinking, searchFinished(2));
    expect(done).toMatchObject({ status: 'done', lines: LINES });
    expect(statusText(done)).toEqual({ text: 'Best move: Qxf7# (White mates in 1, depth 20)', isProblem: false });
  });

  test.each([
    ['a piece', { type: 'piecePlaced', square: 0, piece: '.' }],
    ['the side to move', { type: 'turnChosen', turn: 'b' }],
    ['the side at the bottom', { type: 'bottomChosen', bottom: 'b' }],
    ['castling', { type: 'castlingToggled', right: 'K' }],
    ['the whole board', { type: 'boardCleared' }],
    ['the picture area', { type: 'cropOpened' }],
    ['the position by FEN', { type: 'fenLoaded', parsed: fromFen(MATE) }],
  ])('changing %s while the engine thinks drops the old move', (_, action) => {
    const changed = play(thinking, action);
    expect(changed.status).toBe('review');
    expect(play(changed, searchFinished(2))).toBe(changed);
    expect(play(changed, { type: 'searchFailed', job: 2, message: 'Old' })).toBe(changed);
  });

  test('an edit after the search removes the move that was shown', () => {
    expect(play(thinking, searchFinished(2), { type: 'turnChosen', turn: 'b' })).toMatchObject({ status: 'review', lines: [] });
  });

  test('a failed search keeps the board', () => {
    const failed = play(thinking, { type: 'searchFailed', job: 2, message: 'The engine took too long. Try again.' });
    expect(failed).toMatchObject({ status: 'error', position: fromImage.position });
    expect(play(failed, { type: 'searchStarted', job: 3 })).toMatchObject({ status: 'analyzing', problem: null });
  });
});

describe('while the engine thinks', () => {
  const update = (job, depth) => ({ type: 'searchUpdated', job, lines: [{ ...LINES[0], depth }] });

  test('shows the moves found so far', () => {
    expect(play(thinking, update(2, 4), update(2, 5))).toMatchObject({ status: 'analyzing', lines: [{ depth: 5 }] });
  });

  test('ignores moves found for an earlier position', () => {
    const changed = play(thinking, update(2, 4), { type: 'turnChosen', turn: 'b' });
    expect(changed.lines).toEqual([]);
    expect(play(changed, update(2, 5))).toBe(changed);
    const again = play(changed, { type: 'searchStarted', job: 3 });
    expect(play(again, update(2, 6), searchFinished(2))).toBe(again);
  });

  test('stopping before the first move returns to the board', () => {
    expect(play(thinking, { type: 'searchFinished', job: 2, lines: [] })).toMatchObject({ status: 'review', lines: [] });
  });

  test('turning the board around or confirming a square keeps the search', () => {
    const searching = play(fromText, { type: 'searchStarted', job: 2 }, update(2, 4));
    const turned = play(searching, { type: 'bottomChosen', bottom: 'b' });
    expect(turned).toMatchObject({ status: 'analyzing', job: 2, lines: [{ depth: 4 }], position: { bottom: 'b' } });
    expect(play(turned, { type: 'undone' })).toMatchObject({ job: 2, position: { bottom: 'w' }, history: [] });
    expect(play(thinking, { type: 'piecePlaced', square: 0, piece: 'r' }).job).toBe(2);
  });
});

describe('playing moves', () => {
  test('replaces the analysis with the new position, and undo returns', () => {
    const played = play(thinking, searchFinished(2), { type: 'movePlayed', move: 'g1f3' });
    expect(played).toMatchObject({ status: 'review', lines: [], position: { turn: 'b' } });
    expect(play(played, searchFinished(2))).toBe(played);
    expect(play(played, { type: 'undone' }).position).toBe(fromImage.position);
  });

  test('turns the board around, not the squares, once a move was played on a picture', () => {
    const played = play(fromImage, { type: 'movePlayed', move: 'g1f3' });
    const turned = play(played, { type: 'bottomChosen', bottom: 'b' });
    expect(fenOf(turned.position)).toBe(fenOf(played.position));
    expect(play(turned, { type: 'undone' }, { type: 'undone' }, { type: 'bottomChosen', bottom: 'b' }).position.pieces).toEqual(fromImage.position.pieces);
  });
});

describe('looking at a suggested line', () => {
  const looking = play(thinking, searchFinished(2), { type: 'linePreviewed', line: LINES[0], step: 1 });

  test('leaves the position and the analysis alone', () => {
    expect(looking).toMatchObject({ status: 'done', lines: LINES, preview: { line: LINES[0], step: 1 }, position: fromImage.position });
    expect(play(looking, { type: 'previewClosed' })).toMatchObject({ status: 'done', lines: LINES, preview: null });
  });

  test('closes when the position changes or a new search starts', () => {
    expect(play(looking, { type: 'turnChosen', turn: 'b' }).preview).toBeNull();
    expect(play(looking, { type: 'searchStarted', job: 3 }).preview).toBeNull();
  });
});

describe('editing', () => {
  test('undo walks back one change at a time', () => {
    const edited = play(fromImage, { type: 'piecePlaced', square: 0, piece: '.' }, { type: 'boardCleared' });
    expect(edited.history).toHaveLength(2);
    expect(play(edited, { type: 'undone' }, { type: 'undone' }).position).toBe(fromImage.position);
    expect(play(fromImage, { type: 'undone' })).toBe(fromImage);
  });

  test('a change that changes nothing adds no undo step', () => {
    expect(play(fromText, { type: 'turnChosen', turn: 'w' }, { type: 'bottomChosen', bottom: 'w' })).toBe(fromText);
  });

  test('the side at the bottom relabels a picture but only turns a FEN around', () => {
    const flip = { type: 'bottomChosen', bottom: 'b' };
    expect(play(fromImage, flip).position.pieces).toEqual(fromImage.position.pieces);
    expect(fenOf(play(fromText, flip).position)).toBe(MATE);
  });

  test('explains an impossible board at once', () => {
    const { pieces } = fromImage.position;
    const broken = play(fromImage, { type: 'piecePlaced', square: pieces.indexOf('K'), piece: '.' });
    expect(statusText(broken)).toEqual({ text: 'White has no king. Add it to the board.', isProblem: true });
  });

  test('cancelling the crop returns to the board', () => {
    const cropping = play(fromImage, { type: 'cropOpened' });
    expect(cropping.isCropping).toBe(true);
    expect(play(cropping, { type: 'cropClosed' })).toMatchObject({ status: 'review', isCropping: false, position: fromImage.position });
  });
});
