import numpy as np, torch, time, torch.nn.functional as F
from model import SquareNet
torch.set_num_threads(2); torch.manual_seed(0); rng = np.random.default_rng(0)
def load(n): d = np.load(f'{n}.npz'); return d['x'], d['y']
X, Y = load('train'); X = X.reshape(-1, 32, 32, 3); Y = Y.reshape(-1)
keep = (Y != 0) | (rng.random(len(Y)) < .35); X, Y = X[keep], Y[keep]      # thin out empty squares
m = SquareNet().to(memory_format=torch.channels_last); print('params', sum(p.numel() for p in m.parameters()), 'squares', len(Y), flush=True)
EP, B = 7, 256; steps = EP * (len(Y)//B); opt = torch.optim.AdamW(m.parameters(), 1e-3, weight_decay=1e-2); sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=steps)
T = lambda a: torch.from_numpy(a).permute(0, 3, 1, 2).float().contiguous(memory_format=torch.channels_last)
def test(n):
    x, y = load(n); m.eval()
    with torch.no_grad(): p = torch.cat([m(T(b)).argmax(1) for b in np.array_split(x.reshape(-1, 32, 32, 3), 60)]).numpy().reshape(y.shape)
    ok = p == y; m.train(); return f'{n}: square {ok.mean():.4%} board {ok.all(1).mean():.1%} within-1 {(ok.sum(1)>=63).mean():.1%}'
t = time.time()
for e in range(EP):
    idx = rng.permutation(len(Y))
    for i in range(len(Y)//B):
        j = np.sort(idx[i*B:(i+1)*B]); x = T(X[j]); gain = 1 + (torch.rand(B, 1, 1, 1)-.5)*.4; x = ((x-127.5)*gain + 127.5 + (torch.rand(B, 3, 1, 1)-.5)*36).clamp(0, 255)
        loss = F.cross_entropy(m(x), torch.from_numpy(Y[j]).long(), label_smoothing=.02); opt.zero_grad(set_to_none=True); loss.backward(); opt.step(); sch.step()
    print(e+1, round(time.time()-t), 's', round(loss.item(), 4), test('seen'), '|', test('unseen'), flush=True)
torch.save(m.state_dict(), 'squarenet.pt')
