#!/usr/bin/env python3
"""Exporta AlexNet: intenta BVLC ONNX (96 conv1) o torchvision. CC0."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import requests
import sys
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "common"))
from commons_fetch import IMAGES, fetch
import torchvision.models as models
from PIL import Image
from torchvision import transforms

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
ONNX_URLS = [
    "https://github.com/onnx/models/raw/main/validated/vision/classification/alexnet/model/bvlc_alexnet-9.onnx",
    "https://media.githubusercontent.com/media/onnx/models/main/validated/vision/classification/alexnet/model/bvlc_alexnet-9.onnx",
]


def try_bvlc_conv1() -> tuple[np.ndarray | None, str]:
    try:
        import onnx
        from onnx import numpy_helper

        dest = OUT / "bvlc_alexnet-9.onnx"
        if not dest.is_file() or dest.stat().st_size < 1000:
            last_err = None
            for url in ONNX_URLS:
                try:
                    r = requests.get(url, timeout=120, headers={"User-Agent": "CodigoNervioso-EP08/1.0"}, allow_redirects=True)
                    r.raise_for_status()
                    dest.write_bytes(r.content)
                    break
                except Exception as e:
                    last_err = e
            else:
                raise last_err
        m = onnx.load(dest)
        for init in m.graph.initializer:
            if init.name == "conv1_w" or "conv1" in init.name and "w" in init.name.lower():
                w = numpy_helper.to_array(init)
                if w.ndim == 4 and w.shape[0] == 96:
                    return w, "BVLC AlexNet ONNX (96 filtros conv1)"
        for init in m.graph.initializer:
            w = numpy_helper.to_array(init)
            if w.ndim == 4 and w.shape[0] == 96 and w.shape[1] == 3:
                return w, "BVLC AlexNet ONNX (96 filtros conv1)"
    except Exception as exc:
        print("BVLC ONNX no disponible:", exc)
    return None, ""


def torchvision_pack() -> tuple[torch.nn.Module, str, np.ndarray]:
    model = models.alexnet(weights=models.AlexNet_Weights.IMAGENET1K_V1)
    model.eval()
    w = model.features[0].weight.detach().cpu().numpy()
    label = f"AlexNet IMAGENET1K_V1 (torchvision) · {w.shape[0]} filtros conv1 (variante)"
    return model, label, w


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    bvlc_w, bvlc_label = try_bvlc_conv1()
    if bvlc_w is not None:
        conv1 = bvlc_w
        label = bvlc_label
        model, tv_label, _ = torchvision_pack()
        meta_source = "activaciones vía torchvision; filtros conv1 desde BVLC ONNX"
    else:
        model, label, conv1 = torchvision_pack()
        meta_source = "torchvision únicamente"

    n_filters = conv1.shape[0]
    meta = {
        "label": label,
        "source_note": meta_source,
        "cite": "Krizhevsky, Sutskever y Hinton (2012)",
        "conv1_shape": list(conv1.shape),
        "params": sum(p.numel() for p in model.parameters()),
    }
    filters = []
    for i in range(n_filters):
        f = conv1[i].transpose(1, 2, 0) if conv1.shape[1] == 3 else conv1[i]
        if f.ndim == 2:
            f = np.stack([f] * 3, axis=-1)
        f = f - f.min()
        if f.max() > 1e-6:
            f = f / f.max()
        filters.append(f.tolist())
    (OUT / "conv1_filters.json").write_text(json.dumps(filters), encoding="utf-8")

    img_path = OUT / "input.jpg"
    fetch(IMAGES["cezanne_still_life"], img_path)
    credit = {
        "file": "Still life with seven apples — Cézanne (Wikimedia Commons, dominio público)",
        "url": "https://commons.wikimedia.org/wiki/File:Still_life_with_seven_apples,_by_Paul_C%C3%A9zanne.jpg",
    }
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
    layer_map = [0, 3, 6, 8, 10]
    names = ["conv1", "conv2", "conv3", "conv4", "conv5"]
    hooks = []
    for nm, li in zip(names, layer_map):

        def save(name):
            def hook(_, __, out):
                activs[name] = out.detach().cpu().numpy()[0]

            return hook

        hooks.append(model.features[li].register_forward_hook(save(nm)))
    with torch.no_grad():
        logits = model(x)
    for h in hooks:
        h.remove()
    probs = torch.softmax(logits, 1)[0]
    top5 = torch.topk(probs, 5)
    meta["top5"] = [
        {"id": int(i), "prob": round(float(p), 4)}
        for i, p in zip(top5.indices.tolist(), top5.values.tolist())
    ]
    act_json = {}
    for k, v in activs.items():
        t = torch.tensor(v).mean(0) if v.ndim == 4 else torch.tensor(v)
        maps = [t[i].numpy() for i in range(min(16, t.shape[0]))] if t.ndim == 3 else [t.numpy()]
        act_json[k] = np.array(maps).tolist()
    (OUT / "activations.json").write_text(json.dumps(act_json), encoding="utf-8")
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUT / "credit_photo.json").write_text(json.dumps(credit, indent=2), encoding="utf-8")
    print("conv1", n_filters, meta["label"][:60])


if __name__ == "__main__":
    main()