#!/usr/bin/env python3
"""Exporta imagenet_1k.json con nombres EN + ES legibles. CC0."""
from __future__ import annotations

import json
import re
from pathlib import Path

from torchvision.models import AlexNet_Weights

OUT = Path(__file__).resolve().parent / "data" / "imagenet_1k.json"

WORD_ES = {
    "apple": "manzana",
    "orange": "naranja",
    "dog": "perro",
    "cat": "gato",
    "tray": "bandeja",
    "bakery": "panadería",
    "dough": "masa",
    "barn": "granero",
    "drilling": "perforación",
    "platform": "plataforma",
    "vase": "jarrón",
    "pot": "maceta",
    "bell": "campana",
    "pepper": "pimiento",
    "French": "francés",
    "loaf": "hogaza",
    "sea": "mar",
    "slug": "babosa",
    "brain": "cerebro",
    "coral": "coral",
    " reef": " arrecife",
}


def gloss_en(en: str) -> str:
    s = en
    for en_w, es_w in WORD_ES.items():
        s = re.sub(rf"\b{re.escape(en_w)}\b", es_w, s, flags=re.I)
    if s == en:
        return en
    return s[0].upper() + s[1:] if s else en


def main():
    cats = AlexNet_Weights.IMAGENET1K_V1.meta["categories"]
    rows = [{"id": i, "en": en, "es": gloss_en(en)} for i, en in enumerate(cats)]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    print("wrote", OUT, "sample 961", rows[961])


if __name__ == "__main__":
    main()