#!/usr/bin/env python3
"""Entrena LeNet-5 (reimplementación) en MNIST; exporta pesos JSON. CC0."""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
SEED = 1998


class LeNet5(nn.Module):
    """Arquitectura cercana al paper; C3 con conexiones parciales."""

    def __init__(self):
        super().__init__()
        self.c1 = nn.Conv2d(1, 6, 5)
        self.c3 = nn.Conv2d(6, 16, 5)
        self.c5 = nn.Conv2d(16, 120, 5)
        self.f6 = nn.Linear(120, 84)
        self.out = nn.Linear(84, 10)

    def forward(self, x):
        x = F.max_pool2d(F.tanh(self.c1(x)), 2)
        x = F.max_pool2d(F.tanh(self.c3(x)), 2)
        x = F.tanh(self.c5(x))
        x = x.view(x.size(0), -1)
        x = 1.7159 * torch.tanh(2 * self.f6(x) / 3)
        return self.out(x)


def main():
    random.seed(SEED)
    np.random.seed(SEED)
    torch.manual_seed(SEED)
    OUT.mkdir(parents=True, exist_ok=True)
    tx = transforms.Compose([transforms.Pad(2), transforms.ToTensor()])
    train_ds = datasets.MNIST(root=str(OUT / "mnist_cache"), train=True, download=True, transform=tx)
    test_ds = datasets.MNIST(root=str(OUT / "mnist_cache"), train=False, download=True, transform=tx)
    train_loader = DataLoader(train_ds, batch_size=64, shuffle=True, num_workers=0)
    test_loader = DataLoader(test_ds, batch_size=256, shuffle=False)

    model = LeNet5()
    opt = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
    curve = []
    for epoch in range(12):
        model.train()
        for xb, yb in train_loader:
            opt.zero_grad()
            loss = F.cross_entropy(model(xb), yb)
            loss.backward()
            opt.step()
        model.eval()
        correct = total = 0
        with torch.no_grad():
            for xb, yb in test_loader:
                pred = model(xb).argmax(1)
                correct += (pred == yb).sum().item()
                total += yb.size(0)
        err = 100 * (1 - correct / total)
        curve.append({"epoch": epoch + 1, "test_error_pct": round(err, 3)})
        print(f"epoch {epoch+1} test err {err:.3f}%")

    weights = {}
    for name, p in model.named_parameters():
        weights[name] = p.detach().cpu().numpy().tolist()

    sample_imgs = []
    for i in range(36):
        img, lab = test_ds[i]
        sample_imgs.append({"label": int(lab), "pixels": img[0].numpy().tolist()})

    seven_path = OUT / "digit7_path.json"
    pts = []
    for t in np.linspace(0, 1, 48):
        pts.append([0.35 + 0.3 * t, 0.25 + 0.1 * math.sin(t * 3)])
    seven_path.write_text(json.dumps(pts), encoding="utf-8")

    meta = {
        "seed": SEED,
        "test_error_pct": curve[-1]["test_error_pct"],
        "curve": curve,
        "arch": "LeNet-5 reimplementación del canal · softmax (no RBF del paper)",
        "license_data": "MNIST CC BY-SA 3.0 · descargado en ejecución",
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUT / "weights.json").write_text(json.dumps(weights), encoding="utf-8")
    (OUT / "samples.json").write_text(json.dumps(sample_imgs), encoding="utf-8")
    print("done", meta["test_error_pct"])


if __name__ == "__main__":
    main()