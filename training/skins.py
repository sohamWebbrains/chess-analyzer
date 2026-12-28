import colorsys

import cv2
import numpy as np

from styles import ART

BRIGHTNESS = np.float32([.3, .59, .11])
SOLID = 200
LARGEST_CHANGE = .2
SMALLEST_FILL = .6
SMALLEST_GAP = .08
TRIES = 6
LOWEST_SHARED_SEAM = .6
SAME_BODY = {'K': 'Q', 'Q': 'K', 'k': 'q', 'q': 'k'}


def random_colour(rng, darkest, lightest, strongest=1.0):
    colour = np.float32(colorsys.hsv_to_rgb(rng.random(), rng.uniform(0, strongest), 1))
    brightness, target = float(colour @ BRIGHTNESS), rng.uniform(darkest, lightest)
    if brightness > target:
        return colour * target / brightness
    return colour + (1 - colour) * (target - brightness) / (1 - brightness + 1e-6)


def fill_brightness(art, letters):
    values = [(art[letter][..., :3] @ BRIGHTNESS / 255)[art[letter][..., 3] > SOLID] for letter in letters]
    return float(np.median(np.concatenate(values)))


def random_warp(rng):
    side = np.arange(ART, dtype=np.float32) - ART / 2
    x, y = np.meshgrid(side, side)
    noise = np.random.default_rng(rng.getrandbits(32)).normal(size=(2, 5, 5)).astype(np.float32)
    strength = rng.uniform(0, .022) * ART
    bend_x, bend_y = (cv2.resize(part, (ART, ART), interpolation=cv2.INTER_CUBIC) * strength for part in noise)
    lean, taper = rng.uniform(-.07, .07), rng.uniform(-.18, .18)
    map_x = x * (rng.uniform(.88, 1.15) + taper * y / ART) + y * lean + bend_x + ART / 2
    map_y = y * rng.uniform(.92, 1.1) + bend_y + ART / 2
    return map_x.astype(np.float32), map_y.astype(np.float32)


def brightness(piece):
    solid = piece[..., 3] > SOLID
    return float((piece[..., :3][solid] @ BRIGHTNESS).mean()) / 255 if solid.any() else 0


def change_line_weight(piece, weight):
    before = brightness(piece)
    for size in range(abs(weight), 0, -1):
        kernel = np.ones((size + 1, size + 1), np.uint8)
        colour = cv2.erode(piece[..., :3], kernel) if weight > 0 else cv2.dilate(piece[..., :3], kernel)
        alpha = cv2.dilate(piece[..., 3], kernel) if weight > 0 else piece[..., 3]
        changed = np.dstack([colour, alpha])
        if abs(brightness(changed) - before) < LARGEST_CHANGE:
            return changed
    return piece


def paint(piece, at_dark, at_light, invert):
    level = (piece[..., :3] @ BRIGHTNESS / 255)[..., None]
    level = 1 - level if invert else level
    colour = (at_dark + (at_light - at_dark) * level) * 255
    return np.dstack([colour.clip(0, 255).astype(np.uint8), piece[..., 3]])


def choose_sticker(rng):
    white = {'fill': random_colour(rng, .8, 1, .7), 'line': random_colour(rng, 0, .35)}
    black = {'fill': random_colour(rng, 0, .3), 'line': random_colour(rng, .55, 1)}
    if rng.random() < .65:
        black = {'fill': random_colour(rng, .1, .5), 'line': random_colour(rng, 0, .08)}
    return {'white': white, 'black': black, 'width': rng.randrange(2, 7), 'detail': rng.choice([0, 0, rng.uniform(.2, .7)])}


def inside_of(piece, width):
    solid = (piece[..., 3] > SOLID).astype(np.uint8)
    inside = solid
    for _ in range(width):
        smaller = cv2.erode(inside, np.ones((3, 3), np.uint8))
        if smaller.sum() < SMALLEST_FILL * solid.sum():
            break
        inside = smaller
    return cv2.GaussianBlur(inside.astype(np.float32), (0, 0), .8)[..., None]


def sticker(piece, letter, look):
    colours = look['white' if letter.isupper() else 'black']
    inside = inside_of(piece, look['width'])
    colour = (colours['line'] * (1 - inside) + colours['fill'] * inside) * 255
    detail = look['detail'] * inside
    return np.dstack([(colour * (1 - detail) + piece[..., :3] * detail).clip(0, 255).astype(np.uint8), piece[..., 3]])


def fill_kind(art):
    return fill_brightness(art, 'PNBRQK') > .6, fill_brightness(art, 'pnbrqk') < .25


def choose_paint(art, rng):
    white_is_light, black_is_dark = fill_kind(art)
    if not white_is_light and not black_is_dark:
        return None
    from_black = black_is_dark and (not white_is_light or rng.random() < .15)
    from_white = white_is_light and (not black_is_dark or rng.random() < .45)
    white = {'at_dark': random_colour(rng, 0, .3), 'at_light': random_colour(rng, .8, 1, .7), 'invert': from_black}
    black = {'at_dark': random_colour(rng, 0, .4), 'at_light': random_colour(rng, .45, 1), 'invert': False}
    if from_white:
        black = {'at_dark': random_colour(rng, 0, .12), 'at_light': random_colour(rng, .14, .52), 'invert': False}
    return {'white': white, 'black': black, 'swap_white': from_black, 'swap_black': from_white}


def paint_letter(art, letter, paints):
    side = 'white' if letter.isupper() else 'black'
    source = art[letter.swapcase()] if paints[f'swap_{side}'] else art[letter]
    return paint(source, **paints[side])


def shade(piece, tilt, strength, volume):
    side = np.linspace(-1, 1, ART, dtype=np.float32)
    x, y = np.meshgrid(side, side)
    light = 1 + strength * (x * np.cos(tilt) + y * np.sin(tilt))
    if volume:
        depth = cv2.GaussianBlur(cv2.distanceTransform((piece[..., 3] > SOLID).astype(np.uint8), cv2.DIST_L2, 3), (0, 0), 2)
        light = light + volume * (cv2.Sobel(depth, cv2.CV_32F, 1, 0) * np.cos(tilt) + cv2.Sobel(depth, cv2.CV_32F, 0, 1) * np.sin(tilt)) / 8
    return np.dstack([(piece[..., :3] * light[..., None]).clip(0, 255).astype(np.uint8), piece[..., 3]])


def join(head, base, height):
    share = np.clip((np.arange(ART, dtype=np.float32) - height * ART) / 3 + .5, 0, 1)[:, None, None]
    alpha = head[..., 3:] * (1 - share) + base[..., 3:] * share
    colour = head[..., :3] * (1 - share) + base[..., :3] * share
    return np.dstack([colour, alpha]).clip(0, 255).astype(np.uint8)


def draw_ball(alpha, x, y, height, rng):
    radius = height * rng.uniform(.07, .13)
    cv2.circle(alpha, (int(x), int(y - radius * rng.uniform(.4, .9))), int(radius), 255, -1, cv2.LINE_AA)


def draw_cross(alpha, x, y, height, rng):
    tall, wide, thick = height * rng.uniform(.14, .26), height * rng.uniform(.13, .28), max(3, height * rng.uniform(.05, .11))
    bar = y - tall * rng.uniform(.45, .7)
    cv2.rectangle(alpha, (int(x - thick / 2), int(y - tall)), (int(x + thick / 2), int(y + 2)), 255, -1)
    cv2.rectangle(alpha, (int(x - wide / 2), int(bar - thick / 2)), (int(x + wide / 2), int(bar + thick / 2)), 255, -1)


def simple_crown(body, draw_top, rng):
    alpha = body[..., 3].copy()
    rows = np.flatnonzero((alpha > SOLID).any(1))
    height = rows[-1] - rows[0]
    cut = rows[np.searchsorted(rows, rows[0] + height * rng.uniform(.26, .42))]
    columns = np.flatnonzero(alpha[cut] > 0)
    alpha[:cut] = 0
    x, width, dome = (columns[0] + columns[-1]) / 2, (columns[-1] - columns[0]) / 2, height * rng.uniform(.02, .16)
    cv2.ellipse(alpha, (int(x), cut + 1), (int(width * rng.uniform(.6, 1)), int(dome) + 1), 0, 180, 360, 255, -1, cv2.LINE_AA)
    draw_top(alpha, x, cut - dome, height, rng)
    return np.dstack([body[..., :3], alpha])


def base_letter(letter, seam, rng):
    if seam > LOWEST_SHARED_SEAM and rng.random() < .6:
        base = rng.choice('PNBRQK')
        return base if letter.isupper() else base.lower()
    if seam > .42 and rng.random() < .3:
        return SAME_BODY.get(letter, letter)
    return letter


def is_clear(skin):
    white, black = (np.mean([brightness(skin[letter]) for letter in letters]) for letters in ('PNBRQK', 'pnbrqk'))
    return white - black > SMALLEST_GAP


def new_skin(art, rng, other=None):
    if rng.random() < .25:
        return art
    for _ in range(TRIES):
        skin = change_skin(art, rng, other)
        if is_clear(skin):
            return skin
    return art


def change_skin(art, rng, other):
    paints = choose_paint(art, rng) if rng.random() < .55 else None
    joined = bool(other and paints) and rng.random() < .65 and fill_kind(art) == fill_kind(other)
    look = choose_sticker(rng) if not joined and rng.random() < .3 else None
    crowned = bool(look) and rng.random() < .5
    if crowned:
        look['detail'] = 0
    seam = rng.uniform(.3, .78)
    mirrored = rng.random() < .3
    weight = rng.choice([-4, -3, -2, -1, 0, 0, 0, 0, 1, 2, 3, 4])
    tilt, strength = rng.uniform(0, 6.28), rng.uniform(0, .3) if rng.random() < .4 else 0
    volume = rng.uniform(.1, .6) if rng.random() < .2 else 0
    warp = random_warp(rng) if rng.random() < .7 else None
    skin = {}
    for letter in art:
        piece = paint_letter(art, letter, paints) if paints else art[letter]
        if joined:
            piece = join(piece, paint_letter(other, base_letter(letter, seam, rng), paints), seam)
        if crowned and letter in SAME_BODY:
            body = art[rng.choice([letter, SAME_BODY[letter]])]
            piece = simple_crown(body, draw_ball if letter in 'Qq' else draw_cross, rng)
        piece = sticker(piece, letter, look) if look else change_line_weight(piece, weight)
        piece = np.ascontiguousarray(piece[:, ::-1]) if mirrored else piece
        if warp:
            piece = cv2.remap(piece, *warp, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        skin[letter] = shade(piece, tilt, strength, volume) if strength or volume else piece
    return skin
