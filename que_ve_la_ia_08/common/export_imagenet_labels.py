#!/usr/bin/env python3
"""Exporta imagenet_1k.json con nombres EN + ES (manual + caché si existe). CC0."""
from __future__ import annotations

import json
from pathlib import Path

from torchvision.models import AlexNet_Weights

OUT = Path(__file__).resolve().parent / "data" / "imagenet_1k.json"
CACHE = Path(__file__).resolve().parent / "data" / "imagenet_es_translate_cache.json"

MANUAL_ES = {
    "custard apple": "chirimoya",
    "teddy": "osito de peluche",
    "dough": "masa",
    "bakery": "panadería",
    "tray": "bandeja",
    "fig": "higo",
    "bagel": "bagel",
    "brain coral": "coral cerebro",
    "bottlecap": "tapa de botella",
    "pillow": "almohada",
    "hair slide": "pasador para el pelo",
    "drilling platform": "plataforma petrolífera",
    "pirate": "barco pirata",
    "wreck": "naufragio",
    "schooner": "goleta",
    "boathouse": "cobertizo para botes",
    "orange": "naranja",
    "pot": "maceta",
    "vase": "jarrón",
    "French loaf": "baguette",
    "hot pot": "olla caliente",
    "meat loaf": "rollo de carne",
    "bell pepper": "pimiento morrón",
    "slug": "babosa",
    "sea slug": "babosa marina",
    "sea snake": "serpiente marina",
    "sea lion": "león marino",
    "goldfish": "pez dorado",
    "tench": "tenca",
}


def main() -> None:
    cats = list(AlexNet_Weights.IMAGENET1K_V1.meta["categories"])
    cache: dict[str, str] = {}
    if CACHE.is_file():
        cache = json.loads(CACHE.read_text(encoding="utf-8"))
    rows = []
    for i, en in enumerate(cats):
        if en in MANUAL_ES:
            es = MANUAL_ES[en]
        elif en in cache:
            es = cache[en]
        else:
            es = en
        rows.append({"id": i, "en": en, "es": es})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    print("wrote", OUT, "cache entries", len(cache))


if __name__ == "__main__":
    main()