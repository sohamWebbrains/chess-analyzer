import csv
import pathlib
import random
import tempfile
import unittest

import cv2
import numpy as np

from labelled import cut_squares, fen_to_pieces, load_labelled, to_labels
from marks import centre, draw_arrow, draw_ghosts
from render import cut_board, draw_board, load_textures
from skins import draw_ball, draw_cross, is_clear, new_skin, simple_crown
from styles import ART, CLASSES, COPIES_HELD_OUT, HOLDOUT, NO_LICENCE, OPEN, load_style, training_styles

START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'


class FixedChance(random.Random):
    def random(self):
        return .5


class TrainingData(unittest.TestCase):
    def test_fen_is_turned_as_it_appears_in_the_picture(self):
        self.assertEqual(fen_to_pieces(f'{START} w - - 0 1', 'w')[:8], 'rnbqkbnr')
        self.assertEqual(fen_to_pieces(START, 'b')[:8], 'RNBKQBNR')
        with self.assertRaises(ValueError):
            fen_to_pieces('8/8/8', 'w')

    def test_squares_are_cut_in_reading_order(self):
        image = np.zeros((400, 500, 3), np.uint8)
        for square in range(64):
            top, left = 40 + square // 8 * 40, 70 + square % 8 * 40
            image[top:top + 40, left:left + 40] = square * 4
        squares = cut_squares(image, {'x': 70, 'y': 40, 'size': 320})
        self.assertEqual([int(square[16, 16, 0]) for square in squares], [square * 4 for square in range(64)])

    def test_drawn_boards_match_their_labels(self):
        art, textures = load_style('cburnett'), load_textures()
        for seed in range(6):
            rng = random.Random(seed)
            image, letters = draw_board(art, textures, rng, strong=False)
            self.assertEqual(image.shape, (ART * 8, ART * 8, 3))
            contrast = np.array([square.std() for square in cut_board(image, rng, strong=False)])
            filled = to_labels(letters) != 0
            self.assertGreater(contrast[filled].mean(), contrast[~filled].mean())

    def test_arrows_point_at_a_square_with_a_solid_head(self):
        for seed in range(40):
            rng = random.Random(seed)
            start, end = rng.sample(range(64), 2)
            blank = np.full((ART * 8, ART * 8, 3), 250, np.uint8)
            changed = (draw_arrow(blank, start, end, rng) != blank).any(2)
            x, y = centre(end)
            reach = ART // 2
            self.assertGreater(changed[y - reach:y + reach, x - reach:x + reach].mean(), .01, seed)
            self.assertLess(changed.mean(), .2, seed)

    def test_ghost_pieces_are_faint_and_only_on_empty_squares(self):
        art = load_style('cburnett')
        letters = ['p' if square % 2 else '.' for square in range(64)]
        for seed in range(20):
            blank = np.full((ART * 8, ART * 8, 3), 200, np.uint8)
            drawn = blank.copy()
            draw_ghosts(drawn, letters, art, FixedChance(seed))
            changes = np.abs(drawn.astype(int) - blank).max(2).reshape(8, ART, 8, ART).max((1, 3)).reshape(64)
            self.assertTrue(changes.any())
            self.assertFalse(changes[1::2].any())
            self.assertLess(changes.max(), 100)

    def test_white_stays_brighter_than_black_in_every_skin(self):
        arts = {style: load_style(style) for style in training_styles('final')}
        others = list(arts.values())
        for style, art in arts.items():
            for seed in range(4):
                rng = random.Random(f'{style} {seed}')
                skin = new_skin(art, rng, rng.choice(others))
                self.assertEqual(set(skin), set(CLASSES[1:]))
                self.assertTrue(is_clear(skin), f'{style} {seed}')

    def test_simple_crowns_fit_every_style(self):
        for style in training_styles('final'):
            art, rng = load_style(style), random.Random(style)
            for letter in 'QKqk' * 5:
                crowned = simple_crown(art[letter], draw_ball if letter in 'Qq' else draw_cross, rng)
                self.assertGreater((crowned[..., 3] > 0).sum(), .3 * (art[letter][..., 3] > 0).sum(), style)

    def test_styles_kept_out_stay_out(self):
        self.assertFalse(set(training_styles('compare')) & set(HOLDOUT + NO_LICENCE + COPIES_HELD_OUT))
        self.assertFalse(set(training_styles('final')) & set(NO_LICENCE))
        self.assertLessEqual(set(HOLDOUT), set(training_styles('final')))
        self.assertEqual(training_styles('open'), OPEN)

    def test_a_labelled_screenshot_is_found_and_cut(self):
        rng = random.Random(4)
        board, letters = draw_board(load_style('merida'), load_textures(), rng, strong=False)
        page = np.full((700, 1100, 3), 235, np.uint8)
        page[90:570, 300:780] = cv2.resize(board, (480, 480), interpolation=cv2.INTER_AREA)
        rows = [''.join(letters[row * 8:row * 8 + 8]) for row in range(8)]
        for count in range(8, 0, -1):
            rows = [row.replace('.' * count, str(count)) for row in rows]
        with tempfile.TemporaryDirectory() as folder:
            cv2.imwrite(str(pathlib.Path(folder) / 'one.png'), page[..., ::-1])
            with open(pathlib.Path(folder) / 'labels.csv', 'w', newline='') as file:
                csv.writer(file).writerows([['file', 'fen', 'bottom', 'style'], ['one.png', '/'.join(rows), 'w', 'merida']])
            [entry] = load_labelled(folder)
        self.assertEqual(entry['pieces'], ''.join(letters))
        self.assertLess(max(abs(entry['box']['x'] - 300), abs(entry['box']['y'] - 90), abs(entry['box']['size'] - 480)), 4)


if __name__ == '__main__':
    unittest.main()
