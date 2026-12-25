# Offline chess move finder

Reads a chessboard screenshot and shows the best move. Runs fully in the browser, with no server, internet or AI key.

## Run the app

Needs Node.js 22 (22.13 or newer) or 24.

    cd app
    npm install
    npm run build
    npm run preview

Open the address it prints, then:

1. Paste, drop or choose a screenshot, or load a FEN.
2. Compare the board with your picture. To fix a square, tap it and pick the right piece. Orange squares are unsure.
3. If the wrong area was read, or no board was found, drag a square around the board.
4. Choose who is to move and press Best move. You get the top 3 moves with scores, and arrows on the board. Stop ends a
   long search early and keeps its moves.
5. Tap any move in a suggested line to see it on the board, then step with Previous and Next.
6. Switch the board to Play moves to try a move by tapping or dragging. The new position is analyzed at once, and Undo
   takes the move back.

After the first visit the app also works offline. For development use `npm run dev`
(offline mode is active only in the built version).

## Check the code

Run these inside `app`:

    npm run lint
    npm test
    npx playwright install chromium
    npm run e2e

`npm run e2e` builds the app and opens it in Chromium. The `playwright install` line is needed once per Playwright version.

`npm run dev` and `npm run build` first copy the Stockfish files from the `stockfish` package into `app/public/engine`.

## Measure the board reading

This needs the Lichess pieces: do the `git clone` and `sparse-checkout` steps from the next section first. Python is not needed.
Then, inside `app`:

    node scripts/make-shots.mjs --count 120 --seed 1
    node scripts/check-shots.mjs

The first line draws full-page screenshots with known answers into `app/tests/shots`. The second reads them and reports
accuracy and speed. The small set in `app/tests/fixtures/shots` uses openly licensed pieces only and runs with `npm run e2e`.

## Train the model again

A trained model is already in `app/public/model`. Retrain when you add piece styles.

    cd training
    pip install -r requirements.txt
    git clone --depth 1 --filter=blob:none --sparse https://github.com/lichess-org/lila.git
    cd lila && git sparse-checkout set public/piece public/images/board && cd ..
    python make_data.py
    python train.py
    python export.py

CairoSVG needs the Cairo library. On Windows, running the training inside WSL is the simplest way to get it.

To add a piece style, put 12 SVG files (`wK.svg`, `bP.svg` and so on) in a new folder under `lila/public/piece`.

## Limits

- Reads flat digital boards, not photos of a real board.
- Reliable only for piece styles in the training data. Chess.com styles are not included yet.
- The side to move comes from the highlighted last move or a check. Without either, you choose it.
- Tested on generated screenshots, not on real ones.

## Licences

The app includes Stockfish 19 (GPL-3.0). The included model was trained on Lichess piece styles, several of which are
licensed for non-commercial use only (CC BY-NC-SA). Check https://github.com/lichess-org/lila/blob/master/COPYING.md
before any commercial use, and retrain on permissive styles if needed.
