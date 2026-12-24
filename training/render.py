"""Draw random chessboards the way websites do, and cut them into labelled squares."""
import io, random, pathlib, chess, numpy as np, cairosvg, cv2
from PIL import Image
ROOT = pathlib.Path(__file__).parent/'lila/public'                          # see README, step 1
CLASSES = ['.', 'P','N','B','R','Q','K','p','n','b','r','q','k']          # index = model output
SKIP = {'disguised','mono','horsey','letter','shapes','xkcd','pixel','icpieces','monarchy','shahi-ivory-brown'}
HOLDOUT = ['staunty','chessnut','california','leipzig','rhosgfx']          # never seen in training
SETS = [p.name for p in sorted((ROOT/'piece').iterdir()) if p.name not in SKIP]
TRAIN = [s for s in SETS if s not in HOLDOUT]
PX = 96
def load(s):
    out = {}
    for c in CLASSES[1:]:
        f = ROOT/'piece'/s/f"{'w' if c.isupper() else 'b'}{c.upper()}.svg"
        im = Image.open(io.BytesIO(cairosvg.svg2png(url=str(f), output_width=PX, output_height=PX))).convert('RGBA').resize((PX, PX))
        out[c] = np.asarray(im)
    return out
TEX = [cv2.resize(cv2.imread(str(p))[:, :, ::-1], (PX*8, PX*8), interpolation=cv2.INTER_AREA)
       for p in sorted((ROOT/'images/board').glob('*.*'))
       if not any(k in p.name for k in ('thumb','orig','horsey','move','select'))]
THEMES = [((240,217,181),(181,136,99)),((235,236,208),(115,149,82)),((222,227,230),(140,162,173)),((255,255,255),(170,170,170))]
def colours(r):
    if r.random() < .5: return THEMES[r.randrange(len(THEMES))]
    h = r.randrange(180); a = np.uint8([[[h, r.randrange(0,60), r.randrange(215,256)], [(h+r.randrange(-12,13))%180, r.randrange(20,150), r.randrange(95,185)]]])
    b = cv2.cvtColor(a, cv2.COLOR_HSV2RGB)[0]; return tuple(map(int,b[0])), tuple(map(int,b[1]))
def position(r):
    if r.random() < .5:                                                   # real-looking: random legal play
        b = chess.Board()
        for _ in range(r.randrange(0, 90)):
            m = list(b.legal_moves)
            if not m: break
            b.push(r.choice(m))
        g = [(b.piece_at(chess.square(f, 7-k)).symbol() if b.piece_at(chess.square(f, 7-k)) else '.') for k in range(8) for f in range(8)]
        return g if r.random() < .5 else g[::-1]
    return [r.choice(CLASSES[1:]) if r.random() < .6 else '.' for _ in range(64)]   # balanced: rare pieces too
def board(pieces, r, grid=None):
    if r.random() < .35: img = TEX[r.randrange(len(TEX))].copy()
    else:
        l, d = colours(r); img = np.empty((PX*8, PX*8, 3), np.uint8)
        for k in range(64): y, x = divmod(k, 8); img[y*PX:(y+1)*PX, x*PX:(x+1)*PX] = l if (x+y) % 2 == 0 else d
    grid = grid or position(r); hl = set(r.sample(range(64), 2)) if r.random() < .7 else set()
    tint = np.array(r.choice([(255,255,50),(155,199,0),(100,180,255),(235,97,80)])); al = r.uniform(.3,.6); sc = r.uniform(.84, 1.0)
    fs = r.uniform(.45,.8); coords = r.random() < .7; ink = r.choice([(80,80,80),(250,250,250),(40,70,40)])
    n = int(PX*sc); off = (PX-n)//2; cache = {}
    for k, c in enumerate(grid):
        y, x = divmod(k, 8); s = img[y*PX:(y+1)*PX, x*PX:(x+1)*PX]
        if k in hl: s[:] = (s*(1-al) + tint*al).astype(np.uint8)
        if coords and x == (0 if fs > .6 else 7): cv2.putText(s, str(8-y), (3 if fs > .6 else PX-17, 21), 0, fs, ink, 1+(fs>.65), cv2.LINE_AA)
        if coords and y == 7: cv2.putText(s, 'abcdefgh'[x], (PX-17 if fs > .6 else 3, PX-6), 0, fs, ink, 1+(fs>.65), cv2.LINE_AA)
        if c != '.':
            if c not in cache: cache[c] = cv2.resize(pieces[c], (n, n), interpolation=cv2.INTER_AREA)
            p = cache[c]; a = p[:, :, 3:].astype(np.uint16); t = s[off:off+n, off:off+n]; t[:] = (p[:, :, :3]*a + t*(255-a))//255
        elif r.random() < .06: cv2.circle(s, (PX//2, PX//2), int(PX*r.uniform(.12,.17)), tuple(int(v*.75) for v in s[PX//2, 8]), -1, cv2.LINE_AA)   # legal-move dot
    if r.random() < .15:                                                  # analysis arrow
        a, b = [(r.randrange(8)*PX+PX//2, r.randrange(8)*PX+PX//2) for _ in 'ab']; o = img.copy()
        cv2.arrowedLine(o, a, b, r.choice([(20,120,30),(240,160,30),(200,30,30)]), 14, cv2.LINE_AA, tipLength=.15); img = cv2.addWeighted(o, .65, img, .35, 0)
    return img, grid
def squares(img, r, size=32, jitter=.04):
    q = r.randrange(24, PX+1); im = cv2.resize(img, (q*8, q*8), interpolation=cv2.INTER_AREA)
    if r.random() < .5: im = cv2.imdecode(cv2.imencode('.jpg', im, [1, r.randrange(45, 95)])[1], 1)
    dx, dy = r.uniform(-jitter, jitter)*q, r.uniform(-jitter, jitter)*q; z = 1 + r.uniform(-.006, .006)
    M = np.float32([[size/q*z, 0, dx], [0, size/q*z, dy]]); out = cv2.warpAffine(im, M, (size*8, size*8), flags=cv2.INTER_AREA if q > size else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return out.reshape(8, size, 8, size, 3).transpose(0, 2, 1, 3, 4).reshape(64, size, size, 3)
