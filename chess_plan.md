# Chess Analyzer: implementation plan (chess_plan.md)

## 1. What we are building

A web app that reads a chessboard screenshot, lets you correct the position, and shows the best moves. Everything runs in the browser: no server, no account, no AI key, and it works offline after the first visit.

**In version 1:** paste, drop or choose a screenshot; automatic board reading; manual correction; top 3 moves with evaluation; paste or copy a FEN (the standard one-line text for a position); installable on desktop and phone.

**Not in version 1:** full game review from PGN, photos of real boards, user accounts, live screen capture.

## 2. Where the folder stands today

There is already a small working prototype. I built and ran a copy in Chrome with 24 generated screenshots (no real ones yet).

- Board finding works: 24 of 24 boards located, within about 2 pixels on the 4 I measured.
- Reading works for piece styles the model knows: 12 of 12 boards exact.
- Reading is weak for new styles: 3 of 12 exact, the other 9 each wrong by one square. On a larger run of 300 boards, 44% were fully right. **This is the main risk in the project.**
- Best move and offline mode both work.
- Finding the board takes 0.7 to 2.2 s and freezes the page while it runs.

Bugs to fix:
- A file that is not an image leaves the app stuck on "Reading the board…".
- Changing the position while the engine is thinking shows the old position's move.
- The page is wider than a phone screen, because the FEN text does not wrap.
- "To move" is not detected, and keeps its value from the previous screenshot.
- Engine and model paths only work when the site is hosted at the root of a domain.

Also missing: git, tests, phone icons, and the trained weights file (`squarenet.pt`), so retraining starts from zero.

## 3. Approach

Build a clean app structure from scratch, but port the parts that already work (board finder, piece reader, position rules, engine worker) instead of reinventing them. The prototype stays available as a git tag.

**Stack (already chosen and building):** React 19, Vite 8, chess.js 1.4, react-chessboard 5, onnxruntime-web 1.31, Stockfish 19 lite, vite-plugin-pwa 2. Training uses Python 3.12 and PyTorch. New: Vitest, Playwright, ESLint.

**How data flows:** screenshot → find board → cut into 64 squares → model names each piece → chess rules fix obvious misreads → you confirm → Stockfish → moves on the board.

**Folder layout**

    chess_plan.md  README.md  LICENSE  .gitignore
    app/
      public/engine/  public/model/  public/icons/
      scripts/copy-engine.mjs
      src/main.jsx  src/App.jsx  src/styles.css
      src/state/session.js
      src/components/  ImageInput  CropBox  BoardEditor  PiecePalette
                       PositionControls  AnalysisPanel  EvalBar
      src/lib/         image  findBoard  readBoard  boardRules
                       lastMove  position  uci  engine
      src/workers/vision.worker.js
      tests/unit/  tests/e2e/  tests/fixtures/
    training/
      render.py  make_data.py  make_shots.py  cut_real.py
      model.py  train.py  evaluate.py  export.py

**Shared formats, fixed from day one so phases can run in parallel**
- Piece letters, in model output order: `.PNBRQKpnbrqk` (`.` is empty, capitals are White).
- Board: 64 letters as seen in the image, top-left first, plus `bottom` (`w` or `b`).
- Finder result: `{ x, y, size, score }` in image pixels. Below score 12 means "not found".
- Reader result: 64 × `{ piece, confidence }`.
- Model: input `squares`, 64×3×32×32, values 0 to 255; output `scores`, 64×13.
- Engine result: list of `{ rank, moves, cp, mate, depth }`, scores from White's side.

**Coding rules:** no comments in code, small files with one job, every bug fix comes with a test.

## 4. Phases

Order: 0 → (1 and 2 together) → 3 → 4 → 6 → 7. Phase 5 (model) runs beside 3 and 4, because a new model is just a file swap. **The app is usable end to end after Phase 4.**

### Phase 0: Setup
1. Save this plan as `chess_plan.md` in the project root.
2. `git init`, commit the folder as it is, then `git tag prototype`.
3. `.gitignore`: `node_modules`, `dist`, `training/lila`, `*.npz`, `.venv`.
4. In `app/`: `npm install`, then `npm install -D vitest @playwright/test eslint`. (From an empty folder: `npm create vite@latest app -- --template react`, then install the packages in section 3.)
5. Create the folder layout above and scripts: `dev`, `build`, `preview`, `lint`, `test`, `e2e`.
6. Make `stockfish` a dev dependency. `copy-engine.mjs` copies only the lite engine and its licence into `public/engine` (the full package is 196 MB).

**Done when:** build, lint and one sample test pass on a fresh clone.

### Phase 1: Position rules and engine
1. `position.js`: port `toFen`, `possibleCastling` and `problem`. Add `fromFen`.
2. New checks: no more than 8 pawns a side, and no more extra pieces than missing pawns allow. Impossible positions can crash Stockfish.
3. En passant: list the possible squares so the user can pick one (a screenshot cannot show this).
4. `uci.js`: turn one engine output line into a result; skip `lowerbound` and `upperbound` lines.
5. `engine.js`: start-up handshake (`uci`, `isready`), `MultiPV 3`, live updates, cancel through `stop`, a hard time limit, and automatic restart after a crash.

**Done when:** unit tests cover both board directions, all castling cases, missing king, checkmate, stalemate, mate scores, cancel and crash recovery.

### Phase 2: Reading the screenshot
1. `image.js`: decode the file, reject bad files with a clear message, shrink very large images.
2. Move finding and reading into `vision.worker.js` so the page never freezes.
3. Speed up `findBoard`: search a half-size copy first, then refine only the best few matches.
4. `boardRules.js`: enforce exactly one king per side by choosing the best-scoring square. This should fix about half of the misreads I saw.
5. `lastMove.js`: find the two highlighted squares; the piece standing on one of them just moved, so the other side is to move. If unclear, ask.
6. `make_shots.py`: generate full-page test screenshots with known answers (desktop, phone, light, dark).

**Done when:** all generated screenshots are located, familiar styles read exactly, and a 1920×1080 image takes under 1 s on this machine.

### Phase 3: Main screen
1. `session.js`: one reducer with states `empty`, `reading`, `review`, `analyzing`, `done`, `error`. Every job gets an id, and results from an old id are ignored. This fixes the stale-move bug.
2. `ImageInput`: paste, drop, file picker, and a FEN text box.
3. `CropBox`: if no board is found, drag a square around it by hand.
4. `BoardEditor` and `PiecePalette`: pick a piece, then tap squares. Unsure squares are marked. Undo and clear.
5. `PositionControls`: side to move, side at the bottom, castling, en passant.
6. Show the original crop beside the read board so mistakes are easy to spot.

**Done when:** any misread can be fixed in a few taps, and every error shows a message with a next step.

### Phase 4: Analysis
1. `AnalysisPanel`: top 3 moves in normal notation, score, depth, and the moves that follow.
2. `EvalBar` beside the board; arrows for the top moves, strongest one most visible.
3. Step forward and back through a suggested line on the board.
4. Think-time choice (1, 3, 10 s), plus Stop and Analyze again.
5. Play a move on the board and analyze the new position.

**Done when:** screenshot to best move works in one flow, and editing mid-search never shows an old result.

### Phase 5: Better piece recognition
1. Set up: `python3 -m venv .venv`, install `requirements.txt`, fetch the Lichess pieces as in the README.
2. Collect at least 40 real screenshots with their FEN (Lichess and Chess.com, desktop and phone). These are for testing only, never training.
3. `evaluate.py`: report accuracy per piece style and the most common mix-ups. Record today's numbers first.
4. `cut_real.py`: turn separate labelled screenshots into training squares. This is how Chess.com styles get added.
5. Stronger variety in `render.py`: piece size, recolouring, blur, contrast, greyscale, more highlight colours.
6. Use more CPU: data and training are fixed to 2 processes and 2 threads, and this machine has 8 cores and no GPU. Run one training round first to measure the time.
7. Compare versions on the 5 held-out styles, then train the final model on every permitted style.
8. Export, confirm ONNX and PyTorch agree, and commit `squarenet.pt` this time.

**Done when:** at least 95% of real screenshots in supported styles read fully right, and held-out styles reach 99% of squares (97.6% today).

### Phase 6: Offline, phones, accessibility
1. Use the site's base path for engine and model files.
2. PNG icons (192, 512, maskable, Apple) and an "Update ready" button instead of silent updates.
3. Show progress on first load: the app is about 17 MB before compression.
4. Phone layout from 360 px wide, with large tap targets and no sideways scrolling.
5. Keyboard control, screen-reader labels, dark mode.

**Done when:** it installs and works in airplane mode on Android and iPhone.

### Phase 7: Final testing and release
1. Playwright tests: full flow, bad file, no board, edit during search, offline, phone width.
2. Run them in Chrome, Firefox and Safari's engine, plus the real-screenshot set.
3. GitHub Actions: lint, unit tests, build and browser tests as parallel jobs.
4. Licences: include Stockfish's GPL-3.0 text and source link, and credit the piece artists.
5. Security header that only allows the app's own files; long-term caching for engine and model.
6. Deploy as a static site, test the live address, update the README, tag `v1.0.0`.

**Done when:** all tests pass and the live site works on a clean device, online then offline.

## 5. Main risks
- **Unfamiliar piece styles:** handled by Phase 5, rule checks, and quick correction by hand.
- **Generated images may flatter the results:** the real screenshots decide, so start collecting them in Phase 0.
- **Licences:** many Lichess styles are non-commercial. 13 have clear open licences: cburnett, merida, chessnut, pirouetti, rhosgfx, fantasy, spatial, celtic, kiwen-suwi, mpchess, firi, totoy, papercut.
- **Fair play:** using this during a live game breaks chess site rules. The README will say it is for finished games and puzzles.

## 6. Decisions I need from you
1. **Personal or commercial use?** I assume personal. Commercial means retraining on the 13 open styles only and following Stockfish's GPL terms.
2. **Which sites matter most?** I assume Lichess and Chess.com. Can you supply the 40 or more screenshots?
3. **Is PGN game review needed in version 1?** I assume no; it would be the first addition afterwards.
4. **Where will it be hosted?** I assume a free static host such as Cloudflare Pages.
