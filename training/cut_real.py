import argparse
import hashlib
import pathlib

import numpy as np

from labelled import cut_squares, load_labelled, to_labels

HERE = pathlib.Path(__file__).parent
COPIES = 6
KEPT_EMPTY = .35
SHIFT = .04
RESIZE = .006


def fingerprints(folder):
    files = pathlib.Path(folder).glob('*') if pathlib.Path(folder).is_dir() else []
    return {hashlib.sha256(file.read_bytes()).hexdigest() for file in files if file.suffix != '.csv'}


def shifted(box, rng):
    square = box['size'] / 8
    return {'x': box['x'] + rng.uniform(-SHIFT, SHIFT) * square, 'y': box['y'] + rng.uniform(-SHIFT, SHIFT) * square,
            'size': box['size'] * (1 + rng.uniform(-RESIZE, RESIZE))}


def main():
    options = argparse.ArgumentParser()
    options.add_argument('folder', nargs='?', default=HERE / 'real/train')
    options.add_argument('--test-folder', default=HERE / 'real/test')
    options.add_argument('--out', default='real.npz')
    chosen = options.parse_args()

    if fingerprints(chosen.folder) & fingerprints(chosen.test_folder):
        raise SystemExit('Some training screenshots are also in the test folder. Remove them from one of the two.')

    rng = np.random.default_rng(0)
    squares, labels, styles, missed = [], [], set(), []
    for entry in load_labelled(chosen.folder):
        if entry['box'] is None:
            missed.append(entry['path'].name)
            continue
        answer = to_labels(entry['pieces'])
        styles.add(entry['style'])
        for _ in range(COPIES):
            kept = (answer != 0) | (rng.random(64) < KEPT_EMPTY)
            squares.append(cut_squares(entry['image'], shifted(entry['box'], rng))[kept])
            labels.append(answer[kept])
    if missed:
        print(f'No board found in: {", ".join(missed)}')
    if not squares:
        raise SystemExit('No squares were cut.')
    np.savez(chosen.out, x=np.concatenate(squares), y=np.concatenate(labels), styles=sorted(styles))
    print(f'{len(squares) // COPIES} screenshots, {sum(map(len, labels))} squares, styles: {", ".join(sorted(styles))}')


if __name__ == '__main__':
    main()
