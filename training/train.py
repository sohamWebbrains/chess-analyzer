import argparse
import os
import time

import numpy as np
import torch
import torch.nn.functional as F

from model import SquareNet

BATCH = 256
KEPT_FOR_CHECK = 6000
THREADS = max(1, (os.cpu_count() or 2) // 2)


def to_input(squares):
    return torch.from_numpy(squares).permute(0, 3, 1, 2).float().contiguous(memory_format=torch.channels_last)


def vary(x):
    count = len(x)
    gain = 1 + (torch.rand(count, 1, 1, 1) - .5) * .4
    x = (x - 127.5) * gain + 127.5 + (torch.rand(count, 3, 1, 1) - .5) * 36
    return (x + torch.randn_like(x) * torch.rand(count, 1, 1, 1) * 6).clamp(0, 255)


def load(paths):
    parts = []
    for path in paths:
        with np.load(path) as data:
            parts.append((data['x'], data['y'], data['styles'].tolist()))
    squares, labels = (np.concatenate([part[index] for part in parts]) for index in (0, 1))
    return squares, labels, [style for part in parts for style in part[2]]


def accuracy(model, squares, labels):
    model.eval()
    with torch.inference_mode():
        read = torch.cat([model(to_input(part)).argmax(1) for part in np.array_split(squares, 12)]).numpy()
    model.train()
    return (read == labels).mean()


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--data', nargs='+', default=['train.npz'])
    options.add_argument('--epochs', type=int, default=8)
    options.add_argument('--start')
    options.add_argument('--fastest', type=float, default=4e-3)
    options.add_argument('--out', default='squarenet.pt')
    chosen = options.parse_args()

    torch.set_num_threads(THREADS)
    torch.manual_seed(0)
    rng = np.random.default_rng(0)
    squares, labels, styles = load(chosen.data)
    check, learn = np.split(rng.permutation(len(labels)), [KEPT_FOR_CHECK])
    check_squares, check_labels = squares[check], labels[check]

    model = SquareNet().to(memory_format=torch.channels_last)
    if chosen.start:
        model.load_state_dict(torch.load(chosen.start)['weights'])
    batches = len(learn) // BATCH
    optimizer = torch.optim.AdamW(model.parameters(), 1e-3, weight_decay=1e-2)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, chosen.fastest, total_steps=chosen.epochs * batches)
    print(f'{sum(p.numel() for p in model.parameters())} parameters, {len(learn)} squares, {len(styles)} styles', flush=True)

    start = time.time()
    for epoch in range(chosen.epochs):
        order, total = rng.permutation(learn), 0
        for batch in range(batches):
            picked = np.sort(order[batch * BATCH:(batch + 1) * BATCH])
            scores = model(vary(to_input(squares[picked])))
            loss = F.cross_entropy(scores, torch.from_numpy(labels[picked]).long(), label_smoothing=.02)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            schedule.step()
            total += loss.item()
        checked = accuracy(model, check_squares, check_labels)
        print(f'round {epoch + 1}: {time.time() - start:.0f} s, loss {total / batches:.4f}, checked squares {checked:.3%}', flush=True)
        torch.save({'weights': model.state_dict(), 'styles': styles}, chosen.out)


if __name__ == '__main__':
    main()
