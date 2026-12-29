import math

import cv2
import numpy as np

from styles import ART

COLOURS = [(21, 120, 27), (255, 170, 0), (136, 32, 32), (0, 48, 136), (155, 199, 0), (90, 90, 90), (40, 40, 40), (200, 200, 200),
           (82, 176, 220), (220, 60, 50), (66, 135, 245), (0, 200, 110)]
KNIGHT_MOVES = {(1, 2), (2, 1)}


def centre(square):
    return (square % 8) * ART + ART // 2, (square // 8) * ART + ART // 2


def near_square(start, rng):
    row, column = divmod(start, 8)
    while True:
        end_row, end_column = row + rng.randrange(-3, 4), column + rng.randrange(-3, 4)
        if (end_row, end_column) != (row, column) and 0 <= end_row < 8 and 0 <= end_column < 8:
            return end_row * 8 + end_column


def choose_move(letters, rng):
    filled = [square for square, letter in enumerate(letters) if letter != '.']
    start = rng.choice(filled) if filled and rng.random() < .85 else rng.randrange(64)
    return start, near_square(start, rng) if rng.random() < .8 else rng.choice([square for square in range(64) if square != start])


def arrow_path(start, end, bent):
    (x, y), (goal_x, goal_y) = centre(start), centre(end)
    if not bent:
        return [(x, y), (goal_x, goal_y)]
    corner = (x, goal_y) if abs(goal_y - y) > abs(goal_x - x) else (goal_x, y)
    return [(x, y), corner, (goal_x, goal_y)]


def along(point, towards, distance):
    length = math.dist(point, towards)
    return tuple(a + (b - a) / length * distance for a, b in zip(point, towards))


def arrow_mask(path, width, head_length, head_width, tail_gap, tip_shift):
    mask = np.zeros((ART * 8, ART * 8), np.uint8)
    before, goal = path[-2], path[-1]
    tip = along(goal, before, -tip_shift)
    base = along(tip, before, head_length)
    points = np.int32([along(path[0], path[1], tail_gap), *path[1:-1], base])
    cv2.polylines(mask, [points], False, 255, max(1, round(width)), cv2.LINE_AA)
    side = np.array([tip[1] - base[1], base[0] - tip[0]]) / head_length * head_width / 2
    cv2.fillPoly(mask, [np.int32([tip, base + side, base - side])], 255, cv2.LINE_AA)
    return mask


def tint(image, mask, colour, share):
    weight = (mask.astype(np.float32) / 255 * share)[..., None]
    return (image * (1 - weight) + np.float32(colour) * weight).astype(np.uint8)


def draw_arrow(image, start, end, rng):
    rows, columns = abs(start // 8 - end // 8), abs(start % 8 - end % 8)
    bent = (rows, columns) in KNIGHT_MOVES and rng.random() < .4
    width = ART * rng.uniform(.06, .28)
    head_width = max(ART * rng.uniform(.25, .7), width * 1.4)
    mask = arrow_mask(arrow_path(start, end, bent), width, ART * rng.uniform(.25, .6), head_width,
                      ART * rng.uniform(0, .4), ART * rng.uniform(-.35, .2))
    return tint(image, mask, rng.choice(COLOURS), rng.uniform(.18, .95))


def draw_ring(image, square, rng):
    mask = np.zeros(image.shape[:2], np.uint8)
    cv2.circle(mask, centre(square), int(ART * rng.uniform(.22, .47)), 255, max(1, int(ART * rng.uniform(.02, .08))), cv2.LINE_AA)
    return tint(image, mask, rng.choice(COLOURS), rng.uniform(.4, 1))


def draw_frame(image, square, rng):
    mask, (x, y), half = np.zeros(image.shape[:2], np.uint8), centre(square), ART // 2 - 2
    cv2.rectangle(mask, (x - half, y - half), (x + half, y + half), 255, max(1, int(ART * rng.uniform(.02, .07))))
    return tint(image, mask, rng.choice(COLOURS), rng.uniform(.4, 1))


def draw_ghost(image, square, piece, share):
    x, y = centre(square)
    half = ART // 2
    area = image[y - half:y + half, x - half:x + half]
    area[:] = tint(area, cv2.resize(piece[..., 3], (ART, ART)), cv2.resize(piece[..., :3], (ART, ART)), share)


def draw_ghosts(image, letters, skin, rng):
    empty = [square for square, letter in enumerate(letters) if letter == '.']
    for square in rng.sample(empty, min(len(empty), rng.randrange(1, 5))):
        draw_ghost(image, square, skin[rng.choice(sorted(skin))], rng.uniform(.12, .38))
        if rng.random() < .4:
            image[:] = draw_ring(image, square, rng)


def draw_marks(image, letters, rng):
    if rng.random() < .4:
        for _ in range(rng.randrange(1, 6)):
            image = draw_arrow(image, *choose_move(letters, rng), rng)
    if rng.random() < .1:
        image = draw_ring(image, rng.randrange(64), rng)
    if rng.random() < .06:
        image = draw_frame(image, rng.randrange(64), rng)
    return image
