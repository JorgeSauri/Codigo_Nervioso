#!/usr/bin/env python3
"""SAM ViT-Base: máscaras con prompt de punto. CC0."""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import SamModel, SamProcessor

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
MODEL_ID = "facebook/sam-vit-base"
ROOT = Path(__file__).resolve().parents[2]


def mask_to_rle(mask: np.ndarray) -> dict:
    flat = mask.flatten(order="F").astype(np.uint8)
    counts = []
    prev = 0
    run = 0
    for v in flat:
        if v == prev:
            run += 1
        else:
            counts.append(run)
            run = 1
            prev = v
    counts.append(run)
    return {"size": [mask.shape[0], mask.shape[1]], "counts": counts}


def b64_img(pil: Image.Image) -> str:
    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    img_path = ROOT / "assets/png/clay_gato_perfil.png"
    if not img_path.is_file():
        img_path = ROOT / "assets/png/clay_perro.png"
    pil = Image.open(img_path).convert("RGB")
    w, h = pil.size

    model = SamModel.from_pretrained(MODEL_ID)
    proc = SamProcessor.from_pretrained(MODEL_ID)
    model.eval()

    # prompts en coordenadas de imagen (centro del sujeto + punto fondo)
    prompts = [
        {"id": "fg", "label": "primer plano", "points": [[int(w * 0.55), int(h * 0.45)]], "labels": [1]},
        {"id": "fg2", "label": "refuerzo", "points": [[int(w * 0.45), int(h * 0.55)]], "labels": [1]},
        {"id": "bg", "label": "fondo", "points": [[int(w * 0.15), int(h * 0.2)]], "labels": [0]},
    ]

    results = []
    for pr in prompts:
        inp = proc(
            pil,
            input_points=[pr["points"]],
            input_labels=[pr["labels"]],
            return_tensors="pt",
        )
        with torch.no_grad():
            out = model(**inp)
        masks = out.pred_masks.squeeze().cpu().numpy()
        scores = out.iou_scores.squeeze().cpu().numpy()
        if masks.ndim == 3:
            best = int(np.argmax(scores))
            mask = masks[best] > 0
            score = float(scores[best])
        else:
            mask = masks > 0
            score = float(scores)
        # bbox
        ys, xs = np.where(mask)
        if len(xs):
            box = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
        else:
            box = [0, 0, w - 1, h - 1]
        results.append(
            {
                "id": pr["id"],
                "label": pr["label"],
                "points": pr["points"],
                "point_labels": pr["labels"],
                "iou": round(score, 4),
                "bbox": box,
                "mask_rle": mask_to_rle(mask.astype(np.uint8)),
            }
        )

    pack = {
        "meta": {
            "model": MODEL_ID,
            "cite": "Kirillov et al. (2023) · SAM",
            "source": img_path.name,
            "width": w,
            "height": h,
        },
        "image_b64": b64_img(pil),
        "masks": results,
        "primary": results[0],
    }
    out_path = OUT / "sam.json"
    out_path.write_text(json.dumps(pack), encoding="utf-8")
    print("wrote", out_path)


if __name__ == "__main__":
    main()