import sys, random, numpy as np, time
from multiprocessing import Pool
import render as R
def job(a):
    names, n, seed = a; r = random.Random(seed); P = {s: R.load(s) for s in names}; X = []; Y = []
    for _ in range(n):
        img, g = R.board(P[r.choice(names)], r); X.append(R.squares(img, r)); Y.append([R.CLASSES.index(c) for c in g])
    return np.stack(X), np.uint8(Y)
if __name__ == '__main__':
    t = time.time()
    with Pool(2) as p:
        for name, sets, n in [('train', R.TRAIN, 6000), ('seen', R.TRAIN, 600), ('unseen', R.HOLDOUT, 600)]:
            o = p.map(job, [(sets, n//8, len(name)*1000 + i) for i in range(8)])
            np.savez(f'{name}.npz', x=np.concatenate([a for a, _ in o]), y=np.concatenate([b for _, b in o])); print(name, n, 'boards', round(time.time()-t), 's', flush=True)
