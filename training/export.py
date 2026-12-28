import argparse
import pathlib

import numpy as np
import onnxruntime
import torch

from model import SquareNet

APP_MODEL = pathlib.Path(__file__).parent.parent / 'app/public/model/squarenet.onnx'
LARGEST_DIFFERENCE = 1e-3
BOARDS = 40


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--weights', default='squarenet.pt')
    options.add_argument('--data', default='train.npz')
    options.add_argument('--out', default=APP_MODEL)
    chosen = options.parse_args()

    model = SquareNet()
    model.load_state_dict(torch.load(chosen.weights)['weights'])
    model.eval()
    with np.load(chosen.data) as data:
        squares = data['x'][:BOARDS * 64].transpose(0, 3, 1, 2).astype(np.float32)

    torch.onnx.export(model, (torch.from_numpy(squares[:64]),), str(chosen.out), input_names=['squares'],
                      output_names=['scores'], dynamo=True, external_data=False)
    session = onnxruntime.InferenceSession(str(chosen.out))
    onnx_scores = np.concatenate([session.run(None, {'squares': board})[0] for board in np.split(squares, BOARDS)])
    with torch.inference_mode():
        torch_scores = model(torch.from_numpy(squares)).numpy()
    difference = np.abs(onnx_scores - torch_scores).max()
    print(f'{pathlib.Path(chosen.out).stat().st_size / 1024:.0f} KB, largest difference {difference:.6f}')
    if difference > LARGEST_DIFFERENCE:
        raise SystemExit('The ONNX file and the PyTorch model do not agree.')


if __name__ == '__main__':
    main()
