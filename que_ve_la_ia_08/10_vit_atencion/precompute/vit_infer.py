#!/usr/bin/env python3
"""ViT-Base/16: mapas de atención para visualización web. CC0."""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
import requests
import torch
from PIL import Image
from transformers import ViTForImageClassification, ViTImageProcessor

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
MODEL_ID = "google/vit-base-patch16-224"
PATCH = 16
GRID = 224 // PATCH


def download_image(dest: Path) -> None:
    url = "https://commons.wikimedia.org/wiki/Special:FilePath/Claude_Monet%2C_Impression%2C_soleil_levant.jpg"
    r = requests.get(url, timeout=120, headers={"User-Agent": "CodigoNervioso-EP08/1.0"})
    r.raise_for_status()
    dest.write_bytes(r.content)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    img_path = OUT / "vit_input.jpg"
    try:
        download_image(img_path)
    except Exception as exc:
        print("download failed, synthetic image:", exc)
        arr = np.zeros((224, 224, 3), dtype=np.uint8)
        arr[:, :, 0] = np.linspace(20, 180, 224, dtype=np.uint8)[:, None]
        arr[:, :, 2] = np.linspace(40, 220, 224, dtype=np.uint8)[None, :]
        Image.fromarray(arr).save(img_path)

    pil = Image.open(img_path).convert("RGB")
    proc = ViTImageProcessor.from_pretrained(MODEL_ID)
    model = ViTForImageClassification.from_pretrained(MODEL_ID, output_attentions=True)
    model.eval()

    inputs = proc(images=pil, return_tensors="pt")
    with torch.no_grad():
        out = model(**inputs)

    logits = out.logits[0]
    top5 = torch.topk(logits, 5)
    id2label = model.config.id2label
    def label_for(i: int) -> str:
        return id2label.get(int(i)) or id2label.get(str(int(i))) or f"class_{i}"

    preds = [
        {"id": int(i), "label": label_for(int(i)), "score": float(s)}
        for i, s in zip(top5.indices.tolist(), top5.values.tolist())
    ]

    # última capa, promedio de cabezas → matriz 197×197 (CLS + parches)
    last_att = out.attentions[-1]
    if last_att.dim() == 4:
        att_last = last_att[0].mean(0).cpu().numpy()
    else:
        att_last = torch.stack(last_att[0], dim=0).mean(0).cpu().numpy()
    cls_to_patch = att_last[0, 1:]  # atención del token CLS a cada parche
    patch_grid = cls_to_patch.reshape(GRID, GRID)
    patch_grid = (patch_grid - patch_grid.min()) / (patch_grid.max() - patch_grid.min() + 1e-8)

    # matriz reducida parche↔parche (promedio filas, submuestreo bloques)
    patch_att = att_last[1:, 1:]
    block = 2
    small = []
    for gy in range(0, GRID, block):
        row = []
        for gx in range(0, GRID, block):
            sl = patch_att[gy * GRID : (gy + block) * GRID, gx * GRID : (gx + block) * GRID]
            row.append(float(sl.mean()))
        small.append(row)
    small = np.array(small)
    small = (small - small.min()) / (small.max() - small.min() + 1e-8)

    thumb = pil.resize((224, 224))
    buf = io.BytesIO()
    thumb.save(buf, format="JPEG", quality=85)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    pack = {
        "meta": {
            "model": MODEL_ID,
            "patch_size": PATCH,
            "grid": GRID,
            "cite": "Dosovitskiy et al. (2021) · ViT",
        },
        "image_b64": b64,
        "image_mime": "image/jpeg",
        "predictions": preds,
        "cls_attention": patch_grid.tolist(),
        "patch_matrix": small.tolist(),
        "matrix_labels": GRID // block,
    }
    out_json = OUT / "vit.json"
    out_json.write_text(json.dumps(pack), encoding="utf-8")

    # capas intermedias: energía por cabeza (compacto)
    layer_energy = []
    for li, layer in enumerate(out.attentions):
        mean_ent = float(layer[0].mean().cpu())
        layer_energy.append({"layer": li, "mean": round(mean_ent, 6)})
    (OUT / "vit_layers.json").write_text(json.dumps(layer_energy), encoding="utf-8")
    print("wrote", out_json)


if __name__ == "__main__":
    main()