import argparse
import collections
import os
import pathlib
import random
from multiprocessing import Pool

import cv2
import numpy as np
import onnxruntime

from labelled import cut_squares, load_labelled, to_labels
from render import cut_board, draw_board, load_textures
from styles import CLASSES, HOLDOUT, NO_LICENCE, all_styles, load_style

APP_MODEL = pathlib.Path(__file__).parent.parent / 'app/public/model/squarenet.onnx'
WORKERS = max(1, (os.cpu_count() or 2) - 2)


def onnx_reader(path):
    session = onnxruntime.InferenceSession(str(path))
    return lambda squares: session.run(None, {'squares': squares.transpose(0, 3, 1, 2).astype(np.float32)})[0].argmax(1)


def draw_style(job):
    style, boards, seed = job
    cv2.setNumThreads(1)
    rng, art, textures = random.Random(f'{style}-{seed}'), load_style(style), load_textures()
    drawn = [draw_board(art, textures, rng, strong=False) for _ in range(boards)]
    return style, [(cut_board(image, rng, strong=False), to_labels(letters)) for image, letters in drawn]


def drawn_boards(boards, seed):
    with Pool(WORKERS) as pool:
        return dict(pool.map(draw_style, [(style, boards, seed) for style in all_styles()], chunksize=1))


def labelled_boards(folder):
    groups, missed = collections.defaultdict(list), []
    for entry in load_labelled(folder):
        if entry['box'] is None:
            missed.append(entry['path'].name)
            continue
        groups[entry['style']].append((cut_squares(entry['image'], entry['box']), to_labels(entry['pieces'])))
    print(f'Boards not found: {len(missed)} {" ".join(missed[:8])}')
    return groups


def judge(read, groups):
    return {style: np.stack([np.stack([read(squares), labels]) for squares, labels in boards]) for style, boards in groups.items()}


def summarise(results):
    right = results[:, 0] == results[:, 1]
    return f'squares {right.mean():8.3%}   boards {right.all(1).mean():6.1%}   within one square {(right.sum(1) >= 63).mean():6.1%}'


def print_report(results, wanted):
    for style, result in sorted(results.items(), key=lambda item: (item[1][:, 0] == item[1][:, 1]).mean()):
        print(f'{style:18}{summarise(result)}')
    for name, styles in wanted.items():
        chosen = [results[style] for style in styles if style in results]
        if chosen:
            print(f'{name.upper():18}{summarise(np.concatenate(chosen))}')
    everything = np.concatenate(list(results.values()))
    read, labels = everything[:, 0].ravel(), everything[:, 1].ravel()
    mixed = collections.Counter((CLASSES[real], CLASSES[seen]) for seen, real in zip(read, labels) if seen != real)
    print('Most common mix-ups:', ', '.join(f'{real} read as {seen} x{count}' for (real, seen), count in mixed.most_common(10)) or 'none')


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--model', default=APP_MODEL)
    options.add_argument('--boards', type=int, default=60)
    options.add_argument('--seed', type=int, default=1)
    options.add_argument('--folder')
    chosen = options.parse_args()

    groups = labelled_boards(chosen.folder) if chosen.folder else drawn_boards(chosen.boards, chosen.seed)
    others = [style for style in all_styles() if style not in HOLDOUT + NO_LICENCE]
    print_report(judge(onnx_reader(chosen.model), groups), {'held out': HOLDOUT, 'no licence': NO_LICENCE, 'others': others})


if __name__ == '__main__':
    main()
