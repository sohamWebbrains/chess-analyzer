# Offline chess move finder

Reads a chessboard screenshot and shows the best move. Runs fully in the browser, with no server, internet or AI key.
Works on computers and phones, by touch, mouse or keyboard, in light and dark mode.

**Fair play:** use it for finished games, puzzles and study. Getting engine help during a live game is cheating and breaks the
rules of Lichess, Chess.com and every other chess site.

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

`npm run build` writes the whole site to `app/dist`. Any static host works, also in a sub-folder such as `example.com/chess/`. The
host must use HTTPS, or offline mode and installing stay off.

On Cloudflare Pages, inside `app`:

    npx wrangler login
    npm run build
    npx wrangler pages project create chess-move-finder --production-branch main
    npx wrangler pages deploy dist --project-name chess-move-finder --branch main

The first and third lines are needed only once. Then test the live address, as shown in the next section.

`app/public/_headers` holds the security and caching rules. Cloudflare Pages and Netlify apply this file when the app is at the root of
the site. On another host, or in a sub-folder, set the same headers there. The app also works without them, but then nothing stops a
page from loading files of other sites.

- The security header only allows the app's own files.
- Browsers keep the engine and the board reader for a year. Their addresses contain a code that changes with the file, so a new version
  is always picked up.

## Check the code

Run these inside `app`:

    npm run lint
    npm test
    npx playwright install
    npm run e2e

`npm run e2e` builds the app and tests it in Chromium, Firefox and WebKit, the engine of Safari. The `playwright install` line is
needed once per Playwright version. For one browser only, use `npm run e2e -- --project=firefox`.

To test a site that is already online, give its address:

    SITE_URL=https://example.com npm run e2e

GitHub runs the same checks after every push, see `.github/workflows/check.yml`. The real screenshots are not in git, so check those
on your own computer.

The app icons are drawn from `app/public/icon.svg`. After changing it, run `node scripts/make-icons.mjs`.

`npm run dev` and `npm run build` first copy the Stockfish files from the `stockfish` package into `app/public/engine`, and write
`app/public/licences.txt` from `CREDITS.txt` and the licences of the packages.

## Measure the board reading

First set up the training folder, as in the next section. Then, inside `app`:

    node scripts/make-shots.mjs --count 120 --seed 1
    node scripts/check-shots.mjs

The first line draws full-page screenshots with known answers into `app/tests/shots`. The second reads them in the real app
and reports accuracy and speed. The small set in `app/tests/fixtures/shots` uses openly licensed pieces only and runs with
`npm run e2e`.

To see the accuracy per piece style and the most common mix-ups, run this inside `training`:

    .venv/bin/python evaluate.py

### Use your own screenshots

Drawn screenshots can flatter the result, so real ones decide. Take them by hand: Chess.com does not allow automated copying of
its pages, and Lichess asks people not to use browser automation.

1. Put at least 40 screenshots in `training/real/test`. Mix sites, piece styles, desktop and phone.
2. Add a file `labels.csv` in the same folder, with one line per screenshot:

        file,fen,bottom,style
        lichess-1.png,r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3,w,lichess cburnett
        chesscom-phone-1.png,6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1,b,chess.com neo

   `bottom` is `w` or `b`. `style` is any name, and results are grouped by it. Copy the FEN from the site's analysis page, or open the
   screenshot in this app, fix it, and press Copy FEN.
3. Inside `app`, run `node scripts/check-shots.mjs ../training/real/test`. Add `BROWSER=firefox` or `BROWSER=webkit` in front to use
   another browser.

These screenshots are for testing only and stay out of git, because they can show names and artwork.

## Train the model again

A trained model is already in `app/public/model`, with its weights in `training/squarenet.pt`. Retrain when you add piece styles.
It needs Python 3.12, Node.js, about 3 GB of disk, and no graphics card.

    cd training
    python3 -m venv .venv
    .venv/bin/pip install --index-url https://download.pytorch.org/whl/cpu torch
    .venv/bin/pip install -r requirements.txt
    git clone --depth 1 --filter=blob:none --sparse https://github.com/lichess-org/lila.git
    git -C lila sparse-checkout set public/piece public/images/board
    git clone --depth 1 --filter=blob:none --sparse https://github.com/lukasmonk/lucaschessR2.git lucaschess
    git -C lucaschess sparse-checkout set --no-cone '/Resources/Pieces/*' /LICENSE
    .venv/bin/python -m unittest
    .venv/bin/python make_data.py
    .venv/bin/python train.py
    .venv/bin/python export.py

`export.py` stops if the browser file and the trained weights give different answers. CairoSVG needs the Cairo library. On Windows,
running the training inside WSL is the simplest way to get it.

- Drawing the data takes a few minutes. Training from scratch takes one to two hours on an 8-core laptop. The shipped model was trained
  in several rounds, so a single run may score a little differently. To improve the shipped model
  instead, use `train.py --start squarenet.pt --fastest 2e-3 --epochs 4`, which takes about half an hour. The weights are saved
  after every round.
- To compare two versions fairly, use `make_data.py --styles compare`. It leaves five styles out of training, and `evaluate.py` reports
  them as "held out".
- To train on openly licensed Lichess styles only, use `make_data.py --styles open`.
- To add a Lichess-like style, put 12 SVG files (`wK.svg`, `bP.svg` and so on) in a new folder under `lila/public/piece`.
- To add a style you only have screenshots of, put them with a `labels.csv` in `training/real/train`, run `cut_real.py`, then
  `train.py --data train.npz real.npz`. Never reuse the test screenshots: `cut_real.py` refuses them. Check first that the site's
  terms allow it. Chess.com's terms do not allow automated collection of its content to build AI models.

## Limits

- Reads flat digital boards, not photos of a real board.
- Tested on 209 real screenshots that people had posted on GitHub, labelled by eye and never used for training. The board was found
  in all of them, and every piece was read right in 198. Without 7 pictures in piece styles the app is not made for, that is
  195 of 202 (96.5%). The misreads seen in development are part of these pictures, so new ones may do slightly worse.
- What it still misreads: faint see-through pieces that a site draws as a hint, pieces drawn to look 3D, and chess symbols from a
  text font shown in one colour for both sides.
- The side at the bottom is a guess from where the pieces stand. It was right in 201 of the 209 pictures. With few pieces left
  it can be wrong, so check "At the bottom" in endgames.
- Most reliable for the 55 piece styles it was trained on. Five Lichess styles kept out of a trial version still read 99.7% of
  squares right.
- Chess.com's own pieces were not used for training, because its terms do not allow it. On 320 drawn boards with Chess.com-like
  pieces, 97% were read fully right.
- An unusual drawing of a piece can still be misread, sometimes without an orange mark. The known case is a very slim bishop, as in
  the DejaVu font, read as a pawn. Compare the board with your picture before you trust the moves.
- The Lichess styles riohacha and reillycraig state no licence, so they were left out of training. In the last check, riohacha read
  fully right on only 47% of drawn boards.
- The side to move comes from the highlighted last move or a check. Without either, you choose it.
- Tested in browser engines with phone settings, not yet on a real Android phone or iPhone.

## Licences

The code is licensed under GPL-3.0, see `LICENSE`. The app includes Stockfish 19, which has the same licence. Its source is at
https://github.com/nmrugg/stockfish.js/tree/v19.0.2.

`CREDITS.txt` names the piece artists and everything else the app is made from. The app shows it under "Licences and credits".

The included model was trained on 36 Lichess piece styles and 19 piece sets from Lucas Chess. Several of the Lichess styles are for
non-commercial use only (CC BY-NC-SA). Before any commercial use, retrain from scratch with `make_data.py --styles open`, which uses
only the 13 openly licensed Lichess styles.
