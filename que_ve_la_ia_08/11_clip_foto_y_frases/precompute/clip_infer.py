#!/usr/bin/env python3
"""CLIP ViT-B/32: embeddings imagen + frases. CC0."""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
MODEL_ID = "openai/clip-vit-base-patch32"
ROOT = Path(__file__).resolve().parents[2]

TEXTS_ES = [
    "un gato atigrado",
    "un perro jugando",
    "un taco mexicano",
    "una torre de procesamiento",
    "un pez tropical",
    "una cara sonriente de arcilla",
    "un pulpo de arcilla",
    "electricidad y un enchufe",
    "una mosca",
    "un atardecer en el mar",
]

IMAGE_CANDIDATES = [
    (ROOT / "assets/png/clay_gato_perfil.png", "un gato atigrado"),
    (ROOT / "assets/png/clay_perro.png", "un perro jugando"),
    (ROOT / "assets/png/clay_taco.png", "un taco mexicano"),
    (ROOT / "assets/png/clay_gpu.png", "una torre de procesamiento"),
    (ROOT / "assets/png/clay_pez.png", "un pez tropical"),
    (ROOT / "assets/png/clay_carita.png", "una cara sonriente de arcilla"),
]


def img_to_b64(pil: Image.Image) -> str:
    buf = io.BytesIO()
    pil.convert("RGB").save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    model = CLIPModel.from_pretrained(MODEL_ID)
    proc = CLIPProcessor.from_pretrained(MODEL_ID)
    model.eval()

    pairs = []
    for p, caption in IMAGE_CANDIDATES:
        if p.is_file():
            pairs.append((p, caption))

    if not pairs:
        synth = Image.new("RGB", (224, 224), (40, 60, 90))
        pairs = [(Path("synthetic.png"), synth, "un gato atigrado")]

    images_meta = []
    image_embs = []
    for item in pairs:
        if len(item) == 3:
            path, img, cap = item
            path_str = path.name if hasattr(path, "name") else "synthetic"
        else:
            path, cap = item
            img = Image.open(path).convert("RGB")
            path_str = str(path.name)

        with torch.no_grad():
            inp = proc(images=img, return_tensors="pt")
            vec = model.get_image_features(**inp)
            if not isinstance(vec, torch.Tensor):
                vec = vec.pooler_output if hasattr(vec, "pooler_output") else vec[0]
            vec = vec / vec.norm(dim=-1, keepdim=True)
        image_embs.append(vec[0].cpu().numpy())
        images_meta.append(
            {
                "file": path_str,
                "prompt_match": cap,
                "image_b64": img_to_b64(img),
                "embedding": vec[0].cpu().numpy().tolist(),
            }
        )

    with torch.no_grad():
        tok = proc(text=TEXTS_ES, return_tensors="pt", padding=True, truncation=True)
        text_vec = model.get_text_features(**tok)
        if not isinstance(text_vec, torch.Tensor):
            text_vec = text_vec.pooler_output if hasattr(text_vec, "pooler_output") else text_vec[0]
        text_vec = text_vec / text_vec.norm(dim=-1, keepdim=True)

    text_embs = text_vec.cpu().numpy()
    # proyección 2D PCA simple para la escena espacio común
    all_e = np.concatenate([np.stack(image_embs), text_embs], axis=0)
    all_e = all_e - all_e.mean(0, keepdims=True)
    u, s, vt = np.linalg.svd(all_e, full_matrices=False)
    proj = all_e @ vt[:2].T
    proj = proj / (np.abs(proj).max() + 1e-6)

    n_img = len(image_embs)
    points = []
    for i, meta in enumerate(images_meta):
        points.append(
            {
                "kind": "image",
                "label": meta["prompt_match"],
                "x": float(proj[i, 0]),
                "y": float(proj[i, 1]),
            }
        )
    for j, txt in enumerate(TEXTS_ES):
        points.append(
            {
                "kind": "text",
                "label": txt,
                "x": float(proj[n_img + j, 0]),
                "y": float(proj[n_img + j, 1]),
            }
        )

    # similitud imagen principal vs todas las frases
    main_emb = image_embs[0]
    sims = (text_embs @ main_emb).tolist()
    ranked = sorted(
        [{"text": t, "cosine": round(float(s), 4)} for t, s in zip(TEXTS_ES, sims)],
        key=lambda x: -x["cosine"],
    )

    pack = {
        "meta": {"model": MODEL_ID, "cite": "Radford et al. (2021) · CLIP"},
        "texts": TEXTS_ES,
        "text_embeddings": text_embs.tolist(),
        "images": images_meta,
        "points_2d": points,
        "main_similarities": ranked,
        "top4": ranked[:4],
    }
    out_path = OUT / "clip.json"
    out_path.write_text(json.dumps(pack), encoding="utf-8")
    print("wrote", out_path, "images", len(images_meta))


if __name__ == "__main__":
    main()