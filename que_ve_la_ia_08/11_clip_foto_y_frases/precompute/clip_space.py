#!/usr/bin/env python3
"""Proyección 2D real de CLIP con miniaturas CC0 dibujadas aquí. Añade `space` a clip.json."""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageDraw
from transformers import CLIPModel, CLIPProcessor

OUT = Path(__file__).resolve().parents[1] / "precompute/out/clip.json"
MODEL_ID = "openai/clip-vit-base-patch32"

# (tema, es, en, dibujo)
PAIRS = [
    ("animales", "un gato naranja", "an orange cat", "cat"),
    ("animales", "un perro marrón", "a brown dog", "dog"),
    ("animales", "un pez azul", "a blue fish", "fish"),
    ("animales", "un pájaro rojo", "a red bird", "bird"),
    ("comida", "un taco", "a taco", "taco"),
    ("comida", "una manzana", "an apple", "apple"),
    ("comida", "una pizza", "a pizza", "pizza"),
    ("comida", "una rebanada de pan", "a slice of bread", "bread"),
    ("vehículos", "un barco", "a boat", "boat"),
    ("vehículos", "un coche", "a car", "car"),
    ("vehículos", "un avión", "an airplane", "plane"),
    ("vehículos", "una bicicleta", "a bicycle", "bike"),
    ("naturaleza", "un sol", "a sun", "sun"),
    ("naturaleza", "un árbol", "a tree", "tree"),
    ("naturaleza", "una montaña", "a mountain", "mountain"),
    ("naturaleza", "una ola", "a wave", "wave"),
]


def draw_icon(kind: str) -> Image.Image:
    im = Image.new("RGB", (224, 224), (18, 28, 48))
    d = ImageDraw.Draw(im)
    if kind == "cat":
        d.ellipse((60, 70, 164, 170), fill=(232, 140, 60))
        d.polygon([(70, 80), (90, 40), (110, 80)], fill=(232, 140, 60))
        d.polygon([(114, 80), (134, 40), (154, 80)], fill=(232, 140, 60))
        d.ellipse((88, 100, 108, 120), fill=(20, 20, 20))
        d.ellipse((120, 100, 140, 120), fill=(20, 20, 20))
    elif kind == "dog":
        d.ellipse((50, 90, 180, 180), fill=(140, 90, 50))
        d.ellipse((40, 50, 90, 120), fill=(120, 70, 40))
        d.ellipse((140, 50, 190, 120), fill=(120, 70, 40))
        d.ellipse((95, 120, 115, 140), fill=(20, 20, 20))
        d.ellipse((125, 120, 145, 140), fill=(20, 20, 20))
    elif kind == "fish":
        d.ellipse((40, 80, 170, 150), fill=(40, 140, 210))
        d.polygon([(160, 115), (210, 70), (210, 160)], fill=(40, 140, 210))
        d.ellipse((70, 100, 90, 120), fill=(10, 20, 30))
    elif kind == "bird":
        d.ellipse((70, 90, 160, 160), fill=(200, 50, 60))
        d.polygon([(150, 110), (200, 90), (160, 130)], fill=(230, 180, 60))
        d.ellipse((90, 110, 110, 130), fill=(10, 10, 10))
    elif kind == "taco":
        d.polygon([(40, 140), (112, 60), (184, 140)], fill=(214, 170, 70))
        d.ellipse((70, 100, 160, 145), fill=(60, 140, 70))
    elif kind == "apple":
        d.ellipse((70, 60, 160, 170), fill=(190, 40, 50))
        d.rectangle((108, 40, 118, 70), fill=(90, 60, 30))
    elif kind == "pizza":
        d.polygon([(40, 170), (112, 40), (184, 170)], fill=(220, 170, 70))
        d.ellipse((90, 90, 120, 120), fill=(180, 40, 40))
        d.ellipse((120, 120, 145, 145), fill=(180, 40, 40))
    elif kind == "bread":
        d.rounded_rectangle((40, 80, 184, 155), radius=30, fill=(210, 160, 90))
    elif kind == "boat":
        d.polygon([(40, 130), (112, 170), (184, 130)], fill=(180, 90, 50))
        d.polygon([(112, 40), (112, 130), (170, 130)], fill=(230, 230, 230))
        d.rectangle((0, 165, 224, 224), fill=(30, 90, 140))
    elif kind == "car":
        d.rounded_rectangle((30, 110, 194, 160), radius=12, fill=(200, 50, 50))
        d.polygon([(70, 110), (90, 70), (150, 70), (170, 110)], fill=(80, 160, 200))
        d.ellipse((50, 145, 85, 180), fill=(20, 20, 20))
        d.ellipse((140, 145, 175, 180), fill=(20, 20, 20))
    elif kind == "plane":
        d.polygon([(20, 120), (180, 90), (200, 110), (40, 140)], fill=(210, 210, 220))
        d.polygon([(100, 70), (120, 110), (90, 120)], fill=(180, 180, 190))
    elif kind == "bike":
        d.ellipse((30, 90, 100, 160), outline=(230, 230, 230), width=6)
        d.ellipse((124, 90, 194, 160), outline=(230, 230, 230), width=6)
        d.line((65, 125, 150, 80, 159, 125, 65, 125), fill=(0, 200, 180), width=5)
    elif kind == "sun":
        d.ellipse((70, 70, 154, 154), fill=(240, 190, 40))
        for a in range(8):
            ang = a * np.pi / 4
            x0, y0 = 112 + np.cos(ang) * 55, 112 + np.sin(ang) * 55
            x1, y1 = 112 + np.cos(ang) * 90, 112 + np.sin(ang) * 90
            d.line((x0, y0, x1, y1), fill=(240, 190, 40), width=6)
    elif kind == "tree":
        d.rectangle((100, 130, 124, 190), fill=(110, 70, 40))
        d.ellipse((50, 40, 174, 150), fill=(40, 140, 70))
    elif kind == "mountain":
        d.polygon([(10, 180), (80, 50), (140, 180)], fill=(90, 110, 130))
        d.polygon([(90, 180), (160, 70), (214, 180)], fill=(70, 90, 110))
        d.polygon([(70, 80), (80, 50), (95, 80)], fill=(240, 240, 245))
    elif kind == "wave":
        d.rectangle((0, 100, 224, 224), fill=(20, 80, 140))
        d.polygon([(0, 120), (40, 80), (80, 120), (120, 70), (170, 120), (224, 90), (224, 160), (0, 160)], fill=(80, 180, 210))
    return im


def b64_small(im: Image.Image) -> str:
    thumb = im.resize((96, 96), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    thumb.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def main() -> None:
    model = CLIPModel.from_pretrained(MODEL_ID)
    proc = CLIPProcessor.from_pretrained(MODEL_ID)
    model.eval()
    images = [draw_icon(k) for *_, k in PAIRS]
    texts_en = [en for _, _, en, _ in PAIRS]
    with torch.no_grad():
        inp = proc(images=images, return_tensors="pt")
        ivec = model.get_image_features(**inp)
        if not isinstance(ivec, torch.Tensor):
            ivec = ivec.pooler_output
        ivec = ivec / ivec.norm(dim=-1, keepdim=True)
        tok = proc(text=texts_en, return_tensors="pt", padding=True, truncation=True)
        tvec = model.get_text_features(**tok)
        if not isinstance(tvec, torch.Tensor):
            tvec = tvec.pooler_output
        tvec = tvec / tvec.norm(dim=-1, keepdim=True)
    img_np = ivec.cpu().numpy()
    txt_np = tvec.cpu().numpy()
    # El primer eje de CLIP es el hueco imagen/texto. Se centra cada modalidad
    # para que la PCA muestre el espacio compartido (temas y parejas).
    img_np = img_np - img_np.mean(0, keepdims=True)
    txt_np = txt_np - txt_np.mean(0, keepdims=True)
    all_e = np.concatenate([img_np, txt_np], axis=0)
    _, _, vt = np.linalg.svd(all_e, full_matrices=False)
    proj = all_e @ vt[:2].T
    scale = np.abs(proj).max() + 1e-6
    proj = proj / scale
    n = len(PAIRS)
    items = []
    for i, (topic, es, en, _) in enumerate(PAIRS):
        items.append(
            {
                "kind": "image",
                "topic": topic,
                "es": es,
                "en": en,
                "x": float(proj[i, 0]),
                "y": float(proj[i, 1]),
                "pair": i,
                "thumb_b64": b64_small(images[i]),
            }
        )
        items.append(
            {
                "kind": "text",
                "topic": topic,
                "es": es,
                "en": en,
                "x": float(proj[n + i, 0]),
                "y": float(proj[n + i, 1]),
                "pair": i,
            }
        )
    pack = json.loads(OUT.read_text(encoding="utf-8")) if OUT.is_file() else {}
    pack["space"] = {
        "model": MODEL_ID,
        "method": "PCA de embeddings CLIP tras centrar cada modalidad (espacio compartido)",
        "items": items,
    }
    OUT.write_text(json.dumps(pack), encoding="utf-8")
    print("space items", len(items), "->", OUT)


if __name__ == "__main__":
    main()