#!/usr/bin/env python3
"""Exporta un 7 de MNIST que esta LeNet clasifica como 7, con mapas. CC0."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import datasets, transforms

OUT = Path(__file__).resolve().parents[1] / "precompute/out"


class LeNet5(nn.Module):
    def __init__(self):
        super().__init__()
        self.c1 = nn.Conv2d(1, 6, 5)
        self.c3 = nn.Conv2d(6, 16, 5)
        self.c5 = nn.Conv2d(16, 120, 5)
        self.f6 = nn.Linear(120, 84)
        self.out = nn.Linear(84, 10)

    def forward(self, x):
        c1 = F.max_pool2d(F.tanh(self.c1(x)), 2)
        c3 = F.max_pool2d(F.tanh(self.c3(c1)), 2)
        c5 = F.tanh(self.c5(c3))
        v = c5.view(c5.size(0), -1)
        f6 = 1.7159 * torch.tanh(2 * self.f6(v) / 3)
        return self.out(f6), c1, c3


def main() -> None:
    weights = json.loads((OUT / "weights.json").read_text(encoding="utf-8"))
    model = LeNet5()
    model.load_state_dict({k: torch.tensor(v) for k, v in weights.items()})
    model.eval()
    tx = transforms.Compose([transforms.Pad(2), transforms.ToTensor()])
    ds = datasets.MNIST(root=str(OUT / "mnist_cache"), train=False, download=False, transform=tx)
    im, lab = ds[0]
    if int(lab) != 7:
        raise SystemExit(f"MNIST test[0] ya no es 7 (es {lab})")
    with torch.no_grad():
        logits, c1, c3 = model(im.unsqueeze(0))
        prob = torch.softmax(logits, -1)[0].cpu().numpy()
    if int(prob.argmax()) != 7:
        raise SystemExit(f"el modelo no predice 7: {prob.argmax()}")
    inner = im[0].numpy()[2:30, 2:30]
    ink = np.argwhere(inner > 0.18)
    ys = ink[:, 0]
    cut = np.percentile(ys, 28)
    bar = ink[ys <= cut]
    stem = ink[ys > cut]
    bar = bar[np.argsort(bar[:, 1])]
    end = bar[-1]
    dist = (stem[:, 0] - end[0]) ** 2 + (stem[:, 1] - end[1]) ** 2
    stem = stem[np.argsort(dist + stem[:, 0] * 8)]
    order = np.concatenate([bar, stem], 0)
    step = max(1, len(order) // 90)
    stamps = [[int(y), int(x)] for y, x in order[::step]]
    pack = {
        "pred": int(prob.argmax()),
        "probs": [round(float(p), 6) for p in prob],
        "grid": 28,
        "pixels": inner.round(4).tolist(),
        "stamps": stamps,
        "c1": c1[0].cpu().numpy().round(4).tolist(),
        "c3": c3[0].cpu().numpy().round(4).tolist(),
        "source": "MNIST test idx 0 · etiqueta 7 · entrada con Pad(2) como el entrenamiento",
    }
    path = OUT / "digit7_live.json"
    path.write_text(json.dumps(pack), encoding="utf-8")
    print("pred", pack["pred"], "p7", pack["probs"][7], "->", path)


if __name__ == "__main__":
    main()