import chess
import cv2
import numpy as np

from marks import centre, draw_ghosts, draw_marks
from skins import new_skin, random_colour
from styles import ART, CLASSES, PUBLIC

SIDE = ART * 8
SQUARE = 32
NOT_BOARDS = ('horsey', 'move', 'orig', 'select', 'thumb')
THEMES = [((240, 217, 181), (181, 136, 99)), ((235, 236, 208), (115, 149, 82)), ((222, 227, 230), (140, 162, 173)),
          ((255, 255, 255), (170, 170, 170)), ((232, 235, 239), (125, 135, 150)), ((236, 236, 236), (90, 90, 90))]
HIGHLIGHTS = [(255, 255, 50), (155, 199, 0), (100, 180, 255), (235, 97, 80), (20, 85, 30), (255, 170, 0)]
ARROWS = [(21, 120, 27), (255, 170, 0), (136, 32, 32), (0, 48, 136), (155, 199, 0)]
BADGES = [(27, 172, 166), (149, 183, 118), (247, 198, 49), (229, 143, 42), (202, 52, 49), (92, 139, 176)]


def load_textures():
    paths = [path for path in sorted((PUBLIC / 'images/board').glob('*.*')) if not any(word in path.name for word in NOT_BOARDS)]
    return [cv2.resize(cv2.imread(str(path))[..., ::-1], (SIDE, SIDE), interpolation=cv2.INTER_AREA) for path in paths]


def cell(image, square):
    top, left = (square // 8) * ART, (square % 8) * ART
    return image[top:top + ART, left:left + ART]


def played_position(rng):
    board = chess.Board()
    for _ in range(rng.randrange(0, 90)):
        moves = list(board.legal_moves)
        if not moves:
            break
        board.push(rng.choice(moves))
    pieces = [board.piece_at(chess.square(square % 8, 7 - square // 8)) for square in range(64)]
    letters = [piece.symbol() if piece else '.' for piece in pieces]
    return letters if rng.random() < .5 else letters[::-1]


def random_position(rng):
    if rng.random() < .5:
        return played_position(rng)
    return [rng.choice(CLASSES[1:]) if rng.random() < .6 else '.' for _ in range(64)]


def random_theme(rng):
    if rng.random() < .5:
        return rng.choice(THEMES)
    hue, light, dark = rng.randrange(180), rng.randrange(215, 256), rng.randrange(95, 185)
    pair = np.uint8([[[hue, rng.randrange(0, 60), light], [(hue + rng.randrange(-12, 13)) % 180, rng.randrange(20, 150), dark]]])
    return cv2.cvtColor(pair, cv2.COLOR_HSV2RGB)[0]


def vary_texture(surface, rng):
    surface = np.rot90(surface, rng.randrange(4))
    if rng.random() < .5:
        surface = surface[:, ::-1]
    surface = np.ascontiguousarray(surface)
    if rng.random() < .4:
        surface = cv2.cvtColor(surface, cv2.COLOR_RGB2HSV)
        surface[..., 0] = (surface[..., 0].astype(int) + rng.randrange(180)) % 180
        surface = cv2.cvtColor(surface, cv2.COLOR_HSV2RGB)
    if rng.random() < .4:
        surface = (surface * rng.uniform(.6, 1.1)).clip(0, 255).astype(np.uint8)
    return surface


def draw_surface(textures, rng, strong):
    if rng.random() < .35:
        surface = rng.choice(textures).copy()
        return vary_texture(surface, rng) if strong else surface
    if strong and rng.random() < .35:
        light, dark = random_colour(rng, .7, 1) * 255, random_colour(rng, .28, .62) * 255
    else:
        light, dark = random_theme(rng)
    surface = np.empty((SIDE, SIDE, 3), np.uint8)
    for square in range(64):
        cell(surface, square)[:] = dark if (square // 8 + square) % 2 else light
    if strong and rng.random() < .1:
        slope = np.linspace(1 - rng.uniform(0, .25), 1 + rng.uniform(0, .25), ART, dtype=np.float32)
        surface = (surface * np.tile(slope, 8)[:, None, None]).clip(0, 255).astype(np.uint8)
    return surface


def rough_pattern(rng):
    noise = np.random.default_rng(rng.getrandbits(32))
    kind = rng.choice(['stone', 'grain', 'hatch'])
    if kind == 'hatch':
        side = np.arange(SIDE, dtype=np.float32)
        angle, width = rng.choice([0, .785, 1.571, 2.356, rng.uniform(0, 3.14)]), rng.uniform(6, 22)
        return np.sin((side[None] * np.cos(angle) + side[:, None] * np.sin(angle)) * 6.283 / width)
    rows, columns = (SIDE // 40, SIDE // 3) if kind == 'grain' else (SIDE // 4, SIDE // 4)
    fine = cv2.resize(noise.normal(size=(rows, columns)).astype(np.float32), (SIDE, SIDE), interpolation=cv2.INTER_LINEAR)
    broad = cv2.resize(noise.normal(size=(24, 24)).astype(np.float32), (SIDE, SIDE), interpolation=cv2.INTER_CUBIC)
    pattern = fine * rng.uniform(.3, 1) + broad * rng.uniform(0, 1)
    return pattern.T if kind == 'grain' and rng.random() < .5 else pattern


def roughen(surface, rng):
    pattern = rough_pattern(rng) * rng.uniform(5, 45)
    chosen = rng.choice(['all', 'light', 'dark'])
    if chosen != 'all':
        cells = np.add.outer(np.arange(8), np.arange(8)) % 2 == (chosen == 'dark')
        pattern = pattern * np.kron(cells, np.ones((ART, ART), np.float32))
    return (surface + pattern[..., None]).clip(0, 255).astype(np.uint8)


def draw_cell_edges(surface, rng):
    shift, width = rng.uniform(-60, 60), rng.randrange(1, 5)
    inside = np.zeros((ART, ART), np.float32)
    inside[width:-width, width:-width] = 1
    return (surface + (1 - np.tile(inside, (8, 8)))[..., None] * shift).clip(0, 255).astype(np.uint8)


def blend(target, colour, share):
    target[:] = (target * (1 - share) + np.float32(colour) * share).astype(np.uint8)


def highlight(image, rng, strong):
    if rng.random() < .7:
        colour = rng.choice(HIGHLIGHTS)
        if strong and rng.random() < .4:
            colour = random_colour(rng, .15, .95) * 255
        share = rng.uniform(.25, .85) if strong else rng.uniform(.3, .6)
        for square in rng.sample(range(64), 2):
            blend(cell(image, square), colour, share)
    if strong and rng.random() < .15:
        colour, share = rng.choice(HIGHLIGHTS), rng.uniform(.5, .85)
        for square in rng.sample(range(64), rng.randrange(1, 7)):
            blend(cell(image, square), colour, share)


def check_glow(image, square):
    side = np.linspace(-1, 1, ART, dtype=np.float32)
    distance = np.hypot(*np.meshgrid(side, side)) / 1.4142
    share = np.interp(distance, [0, .25, .89, 1], [1, 1, 0, 0])[..., None]
    target = cell(image, square)
    target[:] = (target * (1 - share) + np.float32([235, 0, 0]) * share).astype(np.uint8)


def draw_coordinates(image, rng, strong):
    if rng.random() >= .7:
        return
    size = rng.uniform(.45, .8)
    ink = rng.choice([(80, 80, 80), (250, 250, 250), (40, 70, 40)])
    if strong and rng.random() < .5:
        ink = tuple(map(int, random_colour(rng, 0, 1) * 255))
    face = rng.choice([cv2.FONT_HERSHEY_SIMPLEX, cv2.FONT_HERSHEY_DUPLEX, cv2.FONT_HERSHEY_COMPLEX]) if strong else 0
    on_left, thickness = size > .6, 1 + (size > .65)
    letters, digits = ('abcdefgh', '87654321') if rng.random() < .5 else ('hgfedcba', '12345678')
    for place in range(8):
        rank_cell, file_cell = cell(image, place * 8 + (0 if on_left else 7)), cell(image, 56 + place)
        rank_spot, file_spot = (3 if on_left else ART - 17, 21), (ART - 17 if on_left else 3, ART - 6)
        for target, text, spot in ((rank_cell, digits[place], rank_spot), (file_cell, letters[place], file_spot)):
            drawn = target.copy()
            cv2.putText(drawn, text, spot, face, size, ink, thickness, cv2.LINE_AA)
            target[:] = drawn


def place_piece(target, piece, shift, shadow):
    height, width = piece.shape[:2]
    top, left = (ART - height) // 2 + shift, (ART - width) // 2
    skip_top, skip_left = max(0, -top), max(0, -left)
    top, left = max(0, top), max(0, left)
    part = piece[skip_top:skip_top + ART - top, skip_left:skip_left + ART - left]
    area = target[top:top + part.shape[0], left:left + part.shape[1]]
    alpha = part[..., 3:].astype(np.uint16)
    if shadow:
        dark = np.roll(cv2.GaussianBlur(part[..., 3], (0, 0), shadow['blur']), shadow['offset'], (0, 1))[..., None]
        area[:] = (area * (1 - dark / 255 * shadow['share'])).astype(np.uint8)
    area[:] = (part[..., :3] * alpha + area * (255 - alpha)) // 255


def draw_pieces(image, letters, skin, rng, strong):
    width = rng.uniform(.74, 1.04) if strong else rng.uniform(.84, 1)
    height = width * (rng.uniform(.94, 1.06) if strong else 1)
    shift = rng.randrange(-4, 5) if strong else 0
    shadow = None
    if strong and rng.random() < .2:
        offset = (rng.randrange(0, 6), rng.randrange(-4, 5))
        shadow = {'blur': rng.uniform(1, 4), 'offset': offset, 'share': rng.uniform(.2, .6)}
    size = (int(ART * width), int(ART * height))
    sized = {letter: cv2.resize(skin[letter], size, interpolation=cv2.INTER_AREA) for letter in set(letters) - {'.'}}
    for square, letter in enumerate(letters):
        if letter != '.':
            place_piece(cell(image, square), sized[letter], shift, shadow)


def draw_move_hints(image, letters, rng, strong):
    if strong and rng.random() < .5:
        return
    for square, letter in enumerate(letters):
        if letter == '.' and rng.random() < .06:
            target = cell(image, square)
            colour = tuple(int(value * .75) for value in target[ART // 2, 8])
            dot = target.copy()
            cv2.circle(dot, (ART // 2, ART // 2), int(ART * rng.uniform(.12, .17)), colour, -1, cv2.LINE_AA)
            target[:] = dot
        elif strong and letter != '.' and rng.random() < .04:
            ring = cell(image, square).copy()
            cv2.circle(ring, (ART // 2, ART // 2), int(ART * .45), tuple(int(value * .7) for value in ring[2, 2]), int(ART * .08), cv2.LINE_AA)
            blend(cell(image, square), ring, .8)


def draw_thin_arrow(image, rng):
    if rng.random() >= .15:
        return image
    drawn = image.copy()
    start, end = (centre(rng.randrange(64)) for _ in range(2))
    cv2.arrowedLine(drawn, start, end, rng.choice(ARROWS), 14, cv2.LINE_AA, tipLength=.15)
    return cv2.addWeighted(drawn, .65, image, .35, 0)


def draw_badge(image, rng):
    x, y = centre(rng.randrange(64))
    spot = (x + int(ART * rng.uniform(.3, .5)), y - int(ART * rng.uniform(.3, .5)))
    cv2.circle(image, spot, int(ART * rng.uniform(.15, .22)), rng.choice(BADGES), -1, cv2.LINE_AA)
    cv2.putText(image, rng.choice(['!', '?', '!!', '??', '+']), (spot[0] - 9, spot[1] + 8), 0, .7, (255, 255, 255), 2, cv2.LINE_AA)


def draw_board(art, textures, rng, strong=True, other=None):
    letters = random_position(rng)
    image = draw_surface(textures, rng, strong)
    if strong and rng.random() < .3:
        image = roughen(image, rng)
    if strong and rng.random() < .08:
        image = draw_cell_edges(image, rng)
    highlight(image, rng, strong)
    if strong and rng.random() < .15:
        kings = [square for square, letter in enumerate(letters) if letter in 'Kk']
        check_glow(image, rng.choice(kings or range(64)))
    draw_coordinates(image, rng, strong)
    skin = new_skin(art, rng, other) if strong else art
    draw_pieces(image, letters, skin, rng, strong)
    if strong and rng.random() < .08:
        draw_ghosts(image, letters, skin, rng)
    draw_move_hints(image, letters, rng, strong)
    image = np.ascontiguousarray(draw_marks(image, letters, rng) if strong else draw_thin_arrow(image, rng))
    if strong and rng.random() < .15:
        draw_badge(image, rng)
    return image, letters


def wear(image, rng):
    if rng.random() < .3:
        image = cv2.GaussianBlur(image, (0, 0), rng.uniform(.3, .035 * image.shape[0] / 8))
    if rng.random() < .35:
        contrast, light = rng.uniform(.65, 1.3), rng.uniform(-30, 30)
        image = ((image.astype(np.float32) - 127.5) * contrast + 127.5 + light).clip(0, 255).astype(np.uint8)
    if rng.random() < .08:
        image = cv2.cvtColor(cv2.cvtColor(image, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
    return image


def cut_board(image, rng, strong=True, jitter=.04):
    size = rng.randrange(20 if strong else 24, ART + 1)
    image = cv2.resize(image, (size * 8, size * 8), interpolation=cv2.INTER_AREA)
    if strong:
        image = wear(image, rng)
    if rng.random() < .5:
        quality = rng.randrange(35 if strong else 45, 95)
        image = cv2.imdecode(cv2.imencode('.jpg', image, [cv2.IMWRITE_JPEG_QUALITY, quality])[1], cv2.IMREAD_COLOR)
    zoom = SQUARE / size * (1 + rng.uniform(-.006, .006))
    move = np.float32([[zoom, 0, rng.uniform(-jitter, jitter) * size], [0, zoom, rng.uniform(-jitter, jitter) * size]])
    smoothing = cv2.INTER_AREA if size > SQUARE else cv2.INTER_LINEAR
    board = cv2.warpAffine(image, move, (SQUARE * 8, SQUARE * 8), flags=smoothing, borderMode=cv2.BORDER_REPLICATE)
    return board.reshape(8, SQUARE, 8, SQUARE, 3).transpose(0, 2, 1, 3, 4).reshape(64, SQUARE, SQUARE, 3)
