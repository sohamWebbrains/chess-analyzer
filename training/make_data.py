import argparse
import os
import random
import time
from multiprocessing import Pool

import cv2
import numpy as np

from labelled import to_labels
from render import cut_board, draw_board, load_textures
from styles import load_style, training_styles

WORKERS = max(1, (os.cpu_count() or 2) - 2)
BOARDS_PER_JOB = 100
KEPT_EMPTY = .35


def prepare(styles):
    global arts, textures
    cv2.setNumThreads(1)
    arts = [load_style(style) for style in styles]
    textures = load_textures()


def draw_job(seed):
    rng = random.Random(seed)
    squares, labels = [], []
    for _ in range(BOARDS_PER_JOB):
        image, letters = draw_board(rng.choice(arts), textures, rng, other=rng.choice(arts))
        answer = to_labels(letters)
        kept = (answer != 0) | np.array([rng.random() < KEPT_EMPTY for _ in range(64)])
        squares.append(cut_board(image, rng)[kept])
        labels.append(answer[kept])
    return np.concatenate(squares), np.concatenate(labels)


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--styles', choices=['compare', 'final', 'open'], default='final')
    options.add_argument('--boards', type=int, default=12000)
    options.add_argument('--seed', type=int, default=1)
    options.add_argument('--out', default='train.npz')
    chosen = options.parse_args()

    start = time.time()
    styles = training_styles(chosen.styles)
    seeds = [chosen.seed * 1_000_000 + job for job in range(chosen.boards // BOARDS_PER_JOB)]
    with Pool(WORKERS, prepare, (styles,)) as pool:
        parts = pool.map(draw_job, seeds, chunksize=1)
    squares = np.concatenate([part for part, _ in parts])
    np.savez(chosen.out, x=squares, y=np.concatenate([part for _, part in parts]), styles=styles)
    print(f'{len(styles)} styles, {chosen.boards} boards, {len(squares)} squares in {time.time() - start:.0f} s')


if __name__ == '__main__':
    main()
