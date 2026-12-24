"""Turn the trained model into one ONNX file for the browser, then check both give the same answers."""
import numpy as np, onnxruntime, torch
from model import SquareNet
m = SquareNet(); m.load_state_dict(torch.load('squarenet.pt')); m.eval()
OUT = '../app/public/model/squarenet.onnx'
torch.onnx.export(m, (torch.rand(64, 3, 32, 32) * 255,), OUT, input_names=['squares'], output_names=['scores'], dynamo=True, external_data=False)
x = np.load('seen.npz')['x'][0].transpose(0, 3, 1, 2).astype(np.float32)
a = onnxruntime.InferenceSession(OUT).run(None, {'squares': x})[0]
print('largest difference', np.abs(a - m(torch.from_numpy(x)).detach().numpy()).max())
