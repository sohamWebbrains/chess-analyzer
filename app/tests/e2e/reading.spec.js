import { expect, test } from '@playwright/test';
import { possibleCastling, toFen } from '../../src/lib/position.js';
import { button, fen, openPicture, shotPath, shots, side, SLOW, status } from './screen.js';

const familiar = shots.filter((shot) => shot.familiar);

test.beforeEach(({ page }) => page.goto('/'));

for (const shot of familiar) {
  test(`reads ${shot.file} at ${shot.width}x${shot.height}`, async ({ page }) => {
    await openPicture(page, shotPath(shot));

    await expect(status(page)).toContainText('Board read', SLOW);
    const pieces = [...shot.pieces];
    const turn = shot.showsTurn ? shot.turn : '';
    const castling = possibleCastling(pieces, shot.bottom);
    await expect(fen(page)).toHaveText(toFen(pieces, { bottom: shot.bottom, turn: turn || 'w', castling }));
    await expect(side(page, 'At the bottom', shot.bottom === 'w' ? 'White' : 'Black')).toBeChecked();
    await expect(side(page, 'To move', 'White')).toBeChecked({ checked: turn === 'w' });
    await expect(side(page, 'To move', 'Black')).toBeChecked({ checked: turn === 'b' });
    await expect(button(page, 'Best move')).toBeEnabled({ enabled: shot.showsTurn });
    await expect(button(page, 'Copy FEN')).toBeEnabled({ enabled: shot.showsTurn });
  });
}

test('explains a file that is not an image, then reads the next one', async ({ page }) => {
  await openPicture(page, { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(status(page)).toHaveText('That file is not an image this app can open. Use a PNG, JPG or WebP screenshot.');

  await openPicture(page, shotPath(shots[0]));
  await expect(status(page)).toContainText('Board read', SLOW);
});

test('forgets the side to move of the previous screenshot', async ({ page }) => {
  await openPicture(page, shotPath(familiar.find(({ showsTurn }) => showsTurn)));
  await expect(status(page)).toContainText('press Best move', SLOW);

  await openPicture(page, shotPath(familiar.find(({ showsTurn }) => !showsTurn)));
  await expect(status(page)).toContainText('choose who is to move', SLOW);
  await expect(side(page, 'To move', 'White')).not.toBeChecked();
  await expect(side(page, 'To move', 'Black')).not.toBeChecked();
});

test.describe('when the reader does not load', () => {
  test.use({ serviceWorkers: 'block' });

  test('offers to try the same picture again', async ({ page }) => {
    await page.route('**/squarenet.onnx', (route) => route.abort());
    await page.reload();
    await openPicture(page, shotPath(shots[0]));
    await expect(status(page)).toContainText('The board reader did not load.', SLOW);

    await page.unroute('**/squarenet.onnx');
    await button(page, 'Try again').click();
    await expect(status(page)).toContainText('Board read', SLOW);
  });
});
