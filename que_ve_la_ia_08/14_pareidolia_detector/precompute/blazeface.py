#!/usr/bin/env python3
"""BlazeFace (MediaPipe) en imágenes CC + figurilla pareidolia. CC0."""
from __future__ import annotations

import base64
import io
import json
import shutil
from pathlib import Path

import mediapipe as mp
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
ROOT = Path(__file__).resolve().parents[2]

sys_path = ROOT / "common"
import sys

sys.path.insert(0, str(sys_path))
from commons_fetch import IMAGES, fetch  # noqa: E402

SAMPLES = [
    {
        "id": "pareidolia_clay",
        "local": ROOT / "assets/png/clay_carita.png",
        "credit": "Figurilla del canal · pareidolia",
        "pareidolia_note": "Vemos una carita; el detector no está entrenado en arcilla",
    },
    {
        "id": "lincoln",
        "remote": IMAGES["lincoln_portrait"],
        "credit": "Abraham Lincoln (Wikimedia Commons, dominio público)",
        "url": "https://commons.wikimedia.org/wiki/File:Abraham_Lincoln_O-77_matte_collodion_print.jpg",
        "pareidolia_note": "Rostro fotográfico real",
    },
]


def b64_png(pil: Image.Image, max_side: int = 720) -> str:
    w, h = pil.size
    s = min(1.0, max_side / max(w, h))
    if s < 1:
        pil = pil.resize((int(w * s), int(h * s)), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    pil.convert("RGB").save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def detect_faces(rgb: np.ndarray) -> list[dict]:
    with mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.45) as fd:
        res = fd.process(rgb)
    faces = []
    if res.detections:
        h, w = rgb.shape[:2]
        for det in res.detections:
            box = det.location_data.relative_bounding_box
            faces.append(
                {
                    "score": round(float(det.score[0]), 3),
                    "bbox_rel": [
                        round(float(box.xmin), 4),
                        round(float(box.ymin), 4),
                        round(float(box.width), 4),
                        round(float(box.height), 4),
                    ],
                    "bbox_px": [
                        int(box.xmin * w),
                        int(box.ymin * h),
                        int((box.xmin + box.width) * w),
                        int((box.ymin + box.height) * h),
                    ],
                }
            )
    return faces


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    img_dir = OUT / "images"
    img_dir.mkdir(parents=True, exist_ok=True)
    items = []
    for spec in SAMPLES:
        path = img_dir / f"{spec['id']}.jpg"
        if spec.get("local"):
            shutil.copy(spec["local"], path)
        else:
            fetch(spec["remote"], path)
        pil = Image.open(path).convert("RGB")
        w, h = pil.size
        rgb = np.array(pil)
        faces = detect_faces(rgb)
        items.append(
            {
                "id": spec["id"],
                "credit": spec["credit"],
                "pareidolia_note": spec["pareidolia_note"],
                "url": spec.get("url"),
                "width": w,
                "height": h,
                "image_b64": b64_png(pil),
                "faces": faces,
                "face_count": len(faces),
            }
        )
    pack = {
        "model": "MediaPipe BlazeFace (Face Detection)",
        "cite": "BlazeFace · Bazarevsky et al.",
        "license_model": "Apache-2.0 · MediaPipe",
        "labels_es": {
            "par_01_tablero_intro": "¿Dónde vemos caras que no están?",
            "par_02_detector_humano": "Detector entrenado en rostros reales",
            "par_03_humano_vs_detector": "Pareidolia vs. detector",
        },
        "items": items,
    }
    (OUT / "pareidolia.json").write_text(json.dumps(pack, ensure_ascii=False), encoding="utf-8")
    print("items", len(items), "faces", sum(i["face_count"] for i in items))


if __name__ == "__main__":
    main()