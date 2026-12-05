#!/usr/bin/env python3
"""Exporta AlexNet torchvision + activaciones; intenta etiquetar variante. CC0."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import sys
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "common"))
from commons_fetch import IMAGES, fetch
import torchvision.models as models
from PIL import Image
from torchvision import transforms

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
SEED = 2012


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    model = models.alexnet(weights=models.AlexNet_Weights.IMAGENET1K_V1)
    model.eval()
    conv1 = model.features[0].weight.detach().cpu().numpy()
    n_filters = conv1.shape[0]
    label = (
        "AlexNet pesos IMAGENET1K_V1 (torchvision) · variante con "
        f"{n_filters} filtros en conv1 (no BVLC 96)"
    )
    meta = {
        "label": label,
        "cite": "Krizhevsky, Sutskever y Hinton (2012)",
        "conv1_shape": list(conv1.shape),
        "params": sum(p.numel() for p in model.parameters()),
    }
    # normalize filters for viz
    filters = []
    for i in range(n_filters):
        f = conv1[i].transpose(1, 2, 0)
        f = f - f.min()
        if f.max() > 1e-6:
            f = f / f.max()
        filters.append(f.tolist())
    (OUT / "conv1_filters.json").write_text(json.dumps(filters), encoding="utf-8")

    img_path = OUT / "input.jpg"
    try:
        fetch(IMAGES["cezanne_still_life"], img_path)
    except Exception:
        img_path.write_bytes(b"")  # placeholder
    credit = {
        "file": "Still life with seven apples — Paul Cézanne (Wikimedia Commons, dominio público)",
        "url": "https://commons.wikimedia.org/wiki/File:Still_life_with_seven_apples,_by_Paul_C%C3%A9zanne.jpg",
    }
    if img_path.stat().st_size > 0:
        tf = transforms.Compose(
            [
                transforms.Resize(256),
                transforms.CenterCrop(224),
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ]
        )
        x = tf(Image.open(img_path).convert("RGB")).unsqueeze(0)
        activs = {}
        hooks = []
        names = ["conv1", "conv2", "conv3", "conv4", "conv5"]

        def save(name):
            def hook(_, __, out):
                activs[name] = out.detach().cpu().numpy()[0]

            return hook

        idx = 0
        layer_map = [0, 3, 6, 8, 10]
        for nm, li in zip(names, layer_map):
            hooks.append(model.features[li].register_forward_hook(save(nm)))
        with torch.no_grad():
            logits = model(x)
        for h in hooks:
            h.remove()
        top5 = torch.topk(logits, 5)
        meta["top5"] = [
            {"idx": int(i), "prob": float(p)}
            for i, p in zip(top5.indices[0].tolist(), top5.values.softmax(0)[0].tolist())
        ]
        act_json = {}
        for k, v in activs.items():
            # downsample for JSON size
            t = torch.tensor(v).mean(0) if v.ndim == 4 else torch.tensor(v)
            if t.ndim == 3:
                maps = [t[i].numpy() for i in range(min(16, t.shape[0]))]
            else:
                maps = [t.numpy()]
            act_json[k] = np.array(maps).tolist()
        (OUT / "activations.json").write_text(json.dumps(act_json), encoding="utf-8")

    (OUT / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUT / "credit_photo.json").write_text(json.dumps(credit, indent=2), encoding="utf-8")
    print("conv1", n_filters, "params", meta["params"])


if __name__ == "__main__":
    main()