import torch
from torch import nn


def conv(inputs, outputs, stride=1):
    return nn.Sequential(nn.Conv2d(inputs, outputs, 3, stride, 1, bias=False), nn.BatchNorm2d(outputs), nn.ReLU())


class Residual(nn.Module):
    def __init__(self, width):
        super().__init__()
        self.first = conv(width, width)
        self.second = nn.Sequential(nn.Conv2d(width, width, 3, 1, 1, bias=False), nn.BatchNorm2d(width))

    def forward(self, x):
        return torch.relu(x + self.second(self.first(x)))


class SquareNet(nn.Module):
    def __init__(self, width=16):
        super().__init__()
        self.net = nn.Sequential(
            conv(3, width), conv(width, 2 * width, 2), conv(2 * width, 2 * width), conv(2 * width, 4 * width, 2),
            Residual(4 * width), conv(4 * width, 5 * width, 2),
            nn.Flatten(), nn.Dropout(0.3), nn.Linear(5 * width * 16, 13))

    def forward(self, x):
        return self.net((x - 127.5) / 64)
