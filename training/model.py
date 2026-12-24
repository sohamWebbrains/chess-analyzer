import torch.nn as nn

def conv(i, o, stride=1):
    return nn.Sequential(nn.Conv2d(i, o, 3, stride, 1, bias=False), nn.BatchNorm2d(o), nn.ReLU())

class SquareNet(nn.Module):
    """One 32x32 RGB square in (values 0-255), 13 class scores out."""
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            conv(3, 16), conv(16, 32, 2), conv(32, 48), conv(48, 64, 2), conv(64, 96), nn.MaxPool2d(2),
            nn.Flatten(), nn.Dropout(0.3), nn.Linear(96 * 4 * 4, 13))
    def forward(self, x):
        return self.net((x - 127.5) / 64)
