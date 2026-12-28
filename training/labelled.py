import csv
import json
import pathlib
import subprocess
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

from styles import CLASSES

FINDER = pathlib.Path(__file__).parent.parent / 'app/scripts/find-board.mjs'
FINDERS_AT_ONCE = 5
SQUARE = 32


def fen_to_pieces(fen, bottom):
    rows = fen.split()[0].split('/')
    pieces = ''.join('.' * int(letter) if letter.isdigit() else letter for row in rows for letter in row)
    if len(rows) != 8 or len(pieces) != 64 or set(pieces) - set(CLASSES):
        raise ValueError(f'Not a full board: {fen}')
    return pieces if bottom == 'w' else pieces[::-1]


def read_labels(folder):
    with open(pathlib.Path(folder) / 'labels.csv', newline='') as file:
        rows = list(csv.DictReader(file))
    return [{'path': pathlib.Path(folder) / row['file'], 'style': row.get('style') or 'unknown',
             'pieces': fen_to_pieces(row['fen'], row.get('bottom') or 'w')} for row in rows]


def open_image(path):
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError(f'Not an image: {path}')
    return cv2.cvtColor(image, cv2.COLOR_BGR2RGB)


def find_board(image):
    height, width = image.shape[:2]
    pixels = cv2.cvtColor(image, cv2.COLOR_RGB2RGBA).tobytes()
    answer = subprocess.run(['node', FINDER, str(width), str(height)], input=pixels, capture_output=True, check=True)
    return json.loads(answer.stdout)


def cut_squares(image, box, side=SQUARE):
    scale = side * 8 / box['size']
    smoothing = cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR
    left, top = max(0, round(box['x'])), max(0, round(box['y']))
    right, bottom = round(box['x'] + box['size']), round(box['y'] + box['size'])
    board = cv2.resize(image[top:bottom, left:right], (side * 8, side * 8), interpolation=smoothing)
    return board.reshape(8, side, 8, side, 3).transpose(0, 2, 1, 3, 4).reshape(64, side, side, 3)


def load_labelled(folder):
    entries = read_labels(folder)

    def load(entry):
        image = open_image(entry['path'])
        box = find_board(image)
        return {**entry, 'image': image, 'box': box if box['found'] else None}

    with ThreadPoolExecutor(FINDERS_AT_ONCE) as pool:
        return list(pool.map(load, entries))


def to_labels(pieces):
    return np.uint8([CLASSES.index(piece) for piece in pieces])
