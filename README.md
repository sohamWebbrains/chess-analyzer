# Offline chess move finder

Reads a chessboard screenshot and shows the best move. Runs fully in the browser, with no server, internet or AI key.
Works on computers and phones, by touch, mouse or keyboard, in light and dark mode.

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

For development use `npm run dev` (offline mode is active only in the built version).

## Use it without internet

The first visit downloads about 17 MB. Wait for the line "Saved on this device" at the bottom of the page. After that the
app needs no internet. When a new version is ready the app asks first, because updating clears the board.

To install it, open the app's address over HTTPS:

- Android, in Chrome: menu, then Add to Home screen or Install app.
- iPhone, in Safari: Share, then Add to Home Screen. Open the installed app once while online, because it may keep its own
  copy of the files.

Needs iOS 16.4 or newer on an iPhone, or a current Chrome, Edge, Firefox or Safari.

## Use the keyboard

Tab reaches the board as one stop. Each square is read out with its piece.

| Keys | What they do |
|---|---|
| Arrow keys, Home, End, Page Up, Page Down | Move around the board |
| Enter | Choose a square, or play to it |
| K Q R B N P | Put a White piece on the square (capital letters) |
| k q r b n p | Put a Black piece on the square (small letters) |
| Delete | Empty the square |
| Left and Right | Step through a suggested line |
| Escape | Let go of the chosen piece, or leave a suggested line |

When you select the board in a picture, the arrow keys move the square, and plus and minus change its size.

## Put it on a site

Copy everything in `app/dist` to any static host. It works from a sub-folder too, such as `example.com/chess/`. The host must
use HTTPS, or offline mode and installing stay off.

## Check the code

Run these inside `app`:

    npm run lint
    npm test
    npx playwright install chromium
    npm run e2e

`npm run e2e` builds the app and opens it in Chromium. The `playwright install` line is needed once per Playwright version.

The app icons are drawn from `app/public/icon.svg`. After changing it, run `node scripts/make-icons.mjs`.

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
- Tested in browser engines with phone settings, not yet on a real Android phone or iPhone.

## Licences

The app includes Stockfish 19 (GPL-3.0). The included model was trained on Lichess piece styles, several of which are
licensed for non-commercial use only (CC BY-NC-SA). Check https://github.com/lichess-org/lila/blob/master/COPYING.md
before any commercial use, and retrain on permissive styles if needed.
