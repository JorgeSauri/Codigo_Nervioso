#!/usr/bin/env python3
"""FGSM sobre ResNet50 (torchvision). CC0."""
from __future__ import annotations

import base64
import io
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
EPSILON = 0.012
CREDIT = {
    "file": "Still life with seven apples — Cézanne (Wikimedia Commons, dominio público)",
    "url": "https://commons.wikimedia.org/wiki/File:Still_life_with_seven_apples,_by_Paul_C%C3%A9zanne.jpg",
}


def b64(arr: np.ndarray) -> str:
    pil = Image.fromarray(arr.astype(np.uint8))
    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def fgsm_attack(model, x, y, eps: float) -> torch.Tensor:
    x = x.clone().detach().requires_grad_(True)
    logits = model(x)
    loss = torch.nn.functional.cross_entropy(logits, y)
    model.zero_grad()
    loss.backward()
    grad_sign = x.grad.sign()
    return (x + eps * grad_sign).detach()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    img_path = OUT / "input.jpg"
    if not img_path.is_file() or img_path.stat().st_size < 1000:
        fetch(IMAGES["cezanne_still_life"], img_path)
    pil = Image.open(img_path).convert("RGB")

    tf = transforms.Compose(
        [
            transforms.Resize(256),
            transforms.CenterCrop(224),
            transforms.ToTensor(),
        ]
    )
    x = tf(pil).unsqueeze(0)
    mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    x_norm = (x - mean) / std

    model = models.resnet50(weights=models.ResNet50_Weights.IMAGENET1K_V1)
    model.eval()

    def top5_pack(logits):
        p = torch.softmax(logits, 1)[0]
        t = torch.topk(p, 5)
        return [{"id": int(i), "prob": round(float(v), 4)} for i, v in zip(t.indices, t.values)]

    with torch.no_grad():
        logits0 = model(x_norm)
        pred0 = int(logits0.argmax(1))
        top5_clean = top5_pack(logits0)
    y = torch.tensor([pred0])
    x_adv = fgsm_attack(model, x_norm, y, EPSILON)
    with torch.no_grad():
        logits1 = model(x_adv)
        pred1 = int(logits1.argmax(1))
        top5_adv = top5_pack(logits1)
    noise = (x_adv - x_norm).squeeze(0).permute(1, 2, 0).detach().cpu().numpy()
    noise_vis = np.clip((noise - noise.min()) / (noise.max() - noise.min() + 1e-8) * 255, 0, 255)

    def tensor_img(t):
        t = t.squeeze(0).cpu() * std.squeeze(0).view(3, 1, 1) + mean.squeeze(0).view(3, 1, 1)
        t = t.clamp(0, 1).permute(1, 2, 0).numpy()
        return (t * 255).astype(np.uint8)

    sweep = []
    for eps in [0.0, 0.004, 0.008, 0.012, 0.018, 0.024]:
        xa = fgsm_attack(model, x_norm, y, eps) if eps > 0 else x_norm
        with torch.no_grad():
            lg = model(xa)
            pr = int(lg.argmax(1))
            conf = float(torch.softmax(lg, 1)[0, pr])
        sweep.append({"epsilon": eps, "pred_class": pr, "confidence": round(conf, 4)})

    pack = {
        "model": "resnet50 IMAGENET1K_V1 torchvision",
        "cite": "FGSM · Goodfellow, Shlens y Szegedy (2015)",
        "credit": CREDIT,
        "epsilon_default": EPSILON,
        "pred_clean": pred0,
        "pred_adv": pred1,
        "top5_clean": top5_clean,
        "top5_adv": top5_adv,
        "image_clean_b64": b64(tensor_img(x_norm)),
        "image_adv_b64": b64(tensor_img(x_adv)),
        "noise_b64": b64(noise_vis),
        "sweep": sweep,
        "labels_es": {
            "fgsm_01_concepto": "Pequeña perturbación, gran cambio",
            "fgsm_02_nuestro_modelo": "ResNet50 sobre foto real",
            "fgsm_03_ruido_amplificado": "El ruido adversario amplificado",
            "fgsm_04_barrido_epsilon": "Barrido de ε",
        },
        "license": "BSD-style pesos torchvision",
    }
    (OUT / "fgsm.json").write_text(json.dumps(pack, ensure_ascii=False), encoding="utf-8")
    print("pred", pred0, "->", pred1)


if __name__ == "__main__":
    main()