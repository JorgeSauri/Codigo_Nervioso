#!/usr/bin/env python3
"""DeepDream GoogLeNet (torchvision) + visualización de canal (estilo Olah). CC0."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import sys
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "common"))
from commons_fetch import IMAGES, fetch
import torch.nn.functional as F
import torchvision.models as models
from PIL import Image
from torchvision import transforms

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
FRAMES = OUT / "frames"
MODEL_NOTE = "googlenet IMAGENET1K_V1 · torchvision"
CREDIT = {
    "file": "Still life with seven apples — Paul Cézanne (Wikimedia Commons, dominio público)",
    "url": "https://commons.wikimedia.org/wiki/File:Still_life_with_seven_apples,_by_Paul_C%C3%A9zanne.jpg",
    "license": "Public domain",
}


def dream_step(model, x, layer, channel: int | None = None) -> torch.Tensor:
    act_holder = {}
    h = layer.register_forward_hook(lambda _, __, out: act_holder.update(v=out))
    x = x.detach().requires_grad_(True)
    model.zero_grad()
    model(x)
    h.remove()
    out = act_holder["v"]
    loss = out.norm() if channel is None else out[0, channel].mean()
    loss.backward()
    grad = x.grad.data
    x = x + 0.09 * grad / (grad.std() + 1e-8)
    return torch.clamp(x, -2.5, 2.5).detach()


def tensor_to_pil(x: torch.Tensor, mean, std) -> Image.Image:
    t = x.detach().cpu()[0].clone()
    for c in range(3):
        t[c] = t[c] * std[c] + mean[c]
    t = t.clamp(0, 1)
    arr = (t.permute(1, 2, 0).numpy() * 255).astype(np.uint8)
    return Image.fromarray(arr)


def run_deepdream(pil: Image.Image, model, layer, n_iter: int, channel: int | None, size: int):
    mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    tf = transforms.Compose(
        [
            transforms.Resize(size),
            transforms.CenterCrop(size),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    base = tf(pil.convert("RGB")).unsqueeze(0).requires_grad_(True)
    frames = []
    x = base
    for i in range(n_iter):
        x = dream_step(model, x.requires_grad_(True), layer, channel)
        if i == 0 or (i + 1) % max(1, n_iter // 24) == 0 or i == n_iter - 1:
            frames.append(tensor_to_pil(x, mean[0], std[0]))
    return frames


def channel_optimize(model, layer, out_ch: int, steps: int = 120, size: int = 224) -> Image.Image:
    """Imagen entrada que maximiza un canal (visualización tipo Distill / Olah)."""
    mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    x = (torch.randn(1, 3, size, size) * 0.2).requires_grad_(True)
    opt = torch.optim.Adam([x], lr=0.04)
    act_holder = {}

    def hook(_, __, out):
        act_holder["v"] = out

    h = layer.register_forward_hook(hook)
    try:
        for _ in range(steps):
            opt.zero_grad()
            act_holder.clear()
            model(x)
            act = act_holder.get("v")
            if act is None:
                break
            loss = -act[0, out_ch].mean()
            loss.backward()
            opt.step()
            with torch.no_grad():
                x.clamp_(-2.5, 2.5)
    finally:
        h.remove()
    return tensor_to_pil(x, mean[0], std[0])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    FRAMES.mkdir(parents=True, exist_ok=True)
    model = models.googlenet(weights=models.GoogLeNet_Weights.IMAGENET1K_V1)
    model.eval()
    layer = model.inception4a

    img_path = OUT / "input.jpg"
    if not img_path.is_file() or img_path.stat().st_size < 1000:
        fetch(IMAGES["cezanne_still_life"], img_path)
    pil = Image.open(img_path).convert("RGB")

    # secuencias
    seq_short = run_deepdream(pil, model, layer, n_iter=12, channel=None, size=224)
    seq_long = run_deepdream(pil, model, layer, n_iter=48, channel=None, size=224)
    manifest = {"sequences": {}}

    def save_seq(key: str, frames: list[Image.Image], prefix: str):
        names = []
        for i, im in enumerate(frames):
            fn = f"{prefix}_{i:03d}.png"
            im.save(FRAMES / fn, optimize=True)
            names.append(f"frames/{fn}")
        manifest["sequences"][key] = names

    save_seq("dd_02", seq_short[:3], "dd_02")
    save_seq("dd_03", seq_long, "dd_03")
    seq_short[-1].save(FRAMES / "dd_06_final.png")
    manifest["sequences"]["dd_06"] = ["frames/dd_06_final.png"]

    # octavas (resize base)
    oct_frames = []
    for scale in [0.5, 0.75, 1.0, 1.25]:
        sz = int(224 * scale)
        fr = run_deepdream(pil, model, layer, n_iter=8, channel=None, size=sz)[-1]
        fn = f"dd_04_oct_{scale:.2f}.png"
        fr.save(FRAMES / fn)
        oct_frames.append(f"frames/{fn}")
    manifest["sequences"]["dd_04"] = oct_frames

    # horizonte: dream con crop inferior
    w, h = pil.size
    crop = pil.crop((0, int(h * 0.55), w, h))
    hz = run_deepdream(crop, model, layer, n_iter=20, channel=None, size=224)
    save_seq("dd_05", hz[::2] + [hz[-1]], "dd_05")

    act_holder = {}

    def _cnt(_, __, out):
        act_holder["n"] = out.shape[1]

    hh = layer.register_forward_hook(_cnt)
    with torch.no_grad():
        model(torch.zeros(1, 3, 224, 224))
    hh.remove()
    n_ch = act_holder.get("n", 192)
    ch_idx = 42 % n_ch
    ch_img = channel_optimize(model, layer, ch_idx)
    ch_img.save(FRAMES / "dd_07_channel.png")
    manifest["sequences"]["dd_07"] = ["frames/dd_07_channel.png"]

    pil.resize((448, 448)).save(OUT / "input_preview.jpg", quality=88)

    meta = {
        "model": MODEL_NOTE,
        "cite": "DeepDream · Mordvintsev, Olah y Tyka (2015)",
        "channel_viz_cite": "Feature visualization · Olah et al. / Distill (2017)",
        "layer": "inception4a",
        "channel_index": ch_idx,
        "credit": CREDIT,
        "labels_es": {
            "dd_00_flash": "¿Y si la red soñara con lo que ya aprendió?",
            "dd_01_foto_entrada": "Partimos de una foto real",
            "dd_02_primera_iteracion": "Un paso de gradiente sobre la imagen",
            "dd_03_iteraciones": "Iterar: la textura emerge",
            "dd_04_octavas": "Varias escalas (octavas)",
            "dd_05_horizonte": "El horizonte también alucina",
            "dd_06_pareidolia_de_la_red": "Pareidolia: vemos ojos y formas",
            "dd_07_neurona_optimizada": "¿Qué busca un canal concreto?",
        },
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("frames", len(list(FRAMES.glob("*.png"))))


if __name__ == "__main__":
    main()