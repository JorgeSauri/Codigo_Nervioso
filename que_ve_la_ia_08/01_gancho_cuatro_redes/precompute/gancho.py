#!/usr/bin/env python3
"""Cuatro redes sobre foto CC: AlexNet, profundidad, SAM, DETR. CC0."""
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

PHOTOS = [
    {
        "id": "primary",
        "image_url": IMAGES["cezanne_still_life"],
        "credit": "Cézanne · Wikimedia Commons · dominio público",
        "url": "https://commons.wikimedia.org/wiki/File:Still_life_with_seven_apples,_by_Paul_C%C3%A9zanne.jpg",
    },
    {
        "id": "secondary",
        "image_url": IMAGES["monet_lilies"],
        "credit": "Monet Nymphéas · Wikimedia Commons · dominio público",
        "url": "https://commons.wikimedia.org/wiki/File:Claude_Monet_-_Seerosen.jpg",
    },
]


def b64_png(pil: Image.Image, max_side: int = 640) -> str:
    pil = pil.convert("RGB")
    w, h = pil.size
    s = min(1.0, max_side / max(w, h))
    if s < 1:
        pil = pil.resize((int(w * s), int(h * s)), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    pil.save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def depth_map(pil: Image.Image) -> tuple[np.ndarray, str]:
    from transformers import AutoImageProcessor, AutoModelForDepthEstimation

    model_id = "depth-anything/Depth-Anything-V2-Small-hf"
    try:
        proc = AutoImageProcessor.from_pretrained(model_id)
        mdl = AutoModelForDepthEstimation.from_pretrained(model_id)
        used = model_id
    except Exception:
        model_id = "Intel/dpt-hybrid-midas"
        proc = AutoImageProcessor.from_pretrained(model_id)
        mdl = AutoModelForDepthEstimation.from_pretrained(model_id)
        used = model_id
    mdl.eval()
    inp = proc(images=pil, return_tensors="pt")
    with torch.no_grad():
        pred = mdl(**inp).predicted_depth
    d = pred.squeeze().cpu().numpy()
    d = (d - d.min()) / (d.max() - d.min() + 1e-8)
    # downsample grid for JSON
    small = Image.fromarray((d * 255).astype(np.uint8)).resize((48, 48), Image.Resampling.BILINEAR)
    grid = (np.array(small) / 255.0).tolist()
    return grid, used


def alexnet_pack(pil: Image.Image) -> dict:
    model = models.alexnet(weights=models.AlexNet_Weights.IMAGENET1K_V1)
    model.eval()
    w = model.features[0].weight.detach().cpu().numpy()
    filters = []
    for i in range(min(64, w.shape[0])):
        f = w[i].transpose(1, 2, 0)
        f = (f - f.min()) / (f.max() - f.min() + 1e-6)
        filters.append(np.round(f, 4).tolist())
    tf = transforms.Compose(
        [
            transforms.Resize(256),
            transforms.CenterCrop(224),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    x = tf(pil.convert("RGB")).unsqueeze(0)
    activs = {}

    def hook(_, __, out):
        activs["conv1"] = out.detach().cpu().numpy()[0]

    h = model.features[0].register_forward_hook(hook)
    with torch.no_grad():
        logits = model(x)
    h.remove()
    maps = activs["conv1"]
    # 8×8 thumbnails of top energy maps
    energy = maps.reshape(maps.shape[0], -1).mean(1)
    top = np.argsort(energy)[-12:][::-1]
    thumb = []
    for i in top:
        m = maps[i]
        m = (m - m.min()) / (m.max() - m.min() + 1e-6)
        thumb.append(np.round(m[::2, ::2], 3).tolist())
    probs = torch.softmax(logits, 1)[0]
    k = int(probs.argmax())
    top5_idx = torch.topk(probs, 5)
    top5 = [
        {"id": int(i), "prob": round(float(p), 4)}
        for i, p in zip(top5_idx.indices.tolist(), top5_idx.values.tolist())
    ]
    return {
        "model": "AlexNet IMAGENET1K_V1 torchvision",
        "top_class": k,
        "top_prob": round(float(probs[k]), 4),
        "top5": top5,
        "conv1_filters": filters[:16],
        "conv1_maps": thumb,
        "map_indices": top.tolist(),
    }


def sam_point(pil: Image.Image) -> dict:
    from transformers import SamModel, SamProcessor

    mid = "facebook/sam-vit-base"
    model = SamModel.from_pretrained(mid)
    proc = SamProcessor.from_pretrained(mid)
    model.eval()
    w, h = pil.size
    pt = [[int(w * 0.52), int(h * 0.48)]]
    inp = proc(pil, input_points=[pt], input_labels=[[1]], return_tensors="pt")
    with torch.no_grad():
        out = model(**inp)
    masks = out.pred_masks.squeeze().cpu().numpy()
    scores = out.iou_scores.squeeze().cpu().numpy()
    best = int(np.argmax(scores))
    mask = masks[best] > 0
    ys, xs = np.where(mask)
    box = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if len(xs) else [0, 0, w, h]
    small = Image.fromarray((mask.astype(np.uint8) * 255)).resize((64, 64), Image.Resampling.NEAREST)
    return {
        "model": mid,
        "point": pt[0],
        "iou": round(float(scores[best]), 4),
        "bbox": box,
        "mask_grid": (np.array(small) > 127).tolist(),
    }


def detr_boxes(pil: Image.Image) -> dict:
    from transformers import DetrForObjectDetection, DetrImageProcessor

    mid = "facebook/detr-resnet-50"
    proc = DetrImageProcessor.from_pretrained(mid)
    model = DetrForObjectDetection.from_pretrained(mid)
    id2label = model.config.id2label
    model.eval()
    inp = proc(images=pil, return_tensors="pt")
    with torch.no_grad():
        out = model(**inp)
    w, h = pil.size
    prob = out.logits.softmax(-1)[0, :, :-1]
    scores, labels = prob.max(-1)
    keep = scores > 0.7
    boxes = []
    for sc, lab, box in zip(scores[keep], labels[keep], out.pred_boxes[0][keep]):
        cx, cy, bw, bh = box.tolist()
        x0 = (cx - bw / 2) * w
        y0 = (cy - bh / 2) * h
        x1 = (cx + bw / 2) * w
        y1 = (cy + bh / 2) * h
        lid = int(lab)
        en = id2label.get(lid) or id2label.get(str(lid)) or f"object_{lid}"
        boxes.append(
            {
                "label_id": lid,
                "label_en": en,
                "score": round(float(sc), 3),
                "bbox": [round(x0), round(y0), round(x1), round(y1)],
            }
        )
    boxes = sorted(boxes, key=lambda b: -b["score"])[:8]
    return {"model": mid, "detections": boxes}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # depth once per photo — fix double call
    results = []
    for spec in PHOTOS:
        raw_dir = OUT / "images"
        raw_dir.mkdir(parents=True, exist_ok=True)
        path = raw_dir / f"{spec['id']}.jpg"
        if not path.is_file() or path.stat().st_size < 1000:
            fetch(spec["image_url"], path)
        pil = Image.open(path).convert("RGB")
        w, h = pil.size
        grid, depth_id = depth_map(pil)
        results.append(
            {
                "id": spec["id"],
                "credit": spec["credit"],
                "url": spec["url"],
                "width": w,
                "height": h,
                "image_b64": b64_png(pil),
                "alexnet": alexnet_pack(pil),
                "depth": {"model_id": depth_id, "grid_h": len(grid), "grid_w": len(grid[0]), "grid": grid},
                "sam": sam_point(pil),
                "detr": detr_boxes(pil),
            }
        )
    pack = {
        "labels_es": {
            "g_01_foto": "Cuatro maneras de mirar la misma foto",
            "g_02_filtros_sobre_foto": "Filtros conv1 sobre la imagen",
            "g_03_parrilla_filtros": "Parrilla de filtros AlexNet",
            "g_04_lo_que_sobrevive": "Mapas que sobreviven el paso conv",
            "g_05_etiqueta": "Una etiqueta ImageNet",
            "g_06_relieve": "Mapa de profundidad",
            "g_07_sam_clic": "Segmentar con un clic (SAM)",
            "g_08_detr_cajas": "Objetos con cajas (DETR)",
            "g_09_camino_filtros": "Del pixel al mapa",
            "g_10_cuatro_redes": "Cuatro redes, cuatro salidas",
            "g_11_otra_foto": "Otra obra, mismas redes",
            "g_12_eco_bordes": "Bordes y mapas",
            "g_13_eco_filtros_final": "Todo encaja",
        },
        "photos": results,
        "licenses": {
            "alexnet": "BSD-style · torchvision",
            "depth": "Apache-2.0 · Depth Anything V2 o Intel DPT",
            "sam": "Apache-2.0 · facebook/sam-vit-base",
            "detr": "Apache-2.0 · facebook/detr-resnet-50",
        },
    }
    (OUT / "gancho.json").write_text(json.dumps(pack, ensure_ascii=False), encoding="utf-8")
    print("photos", len(results), "bytes", (OUT / "gancho.json").stat().st_size)


if __name__ == "__main__":
    main()