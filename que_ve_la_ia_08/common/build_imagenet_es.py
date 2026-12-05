#!/usr/bin/env python3
"""Genera traducciones ES para ImageNet (lento, una sola vez). CC0."""
from __future__ import annotations

import json
import time
from pathlib import Path

from torchvision.models import AlexNet_Weights

OUT = Path(__file__).resolve().parent / "data" / "imagenet_1k.json"
CACHE = Path(__file__).resolve().parent / "data" / "imagenet_es_translate_cache.json"

# Correcciones humanas (clases del episodio y errores frecuentes)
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
    "lionfish": "pez león",
    "goldfish": "pez dorado",
    "tench": "tenca",
}


def translate_all(categories: list[str]) -> list[str]:
    from deep_translator import GoogleTranslator

    tr = GoogleTranslator(source="en", target="es")
    cache: dict[str, str] = {}
    if CACHE.is_file():
        cache = json.loads(CACHE.read_text(encoding="utf-8"))
    out: list[str] = []
    for i, en in enumerate(categories):
        if en in MANUAL_ES:
            es = MANUAL_ES[en]
        elif en in cache:
            es = cache[en]
        else:
            time.sleep(0.45)
            try:
                es = tr.translate(en)
            except Exception:
                es = en
            cache[en] = es
            if i % 20 == 0:
                CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
        out.append(es)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
    return out


def main() -> None:
    cats = list(AlexNet_Weights.IMAGENET1K_V1.meta["categories"])
    es_list = translate_all(cats)
    rows = []
    for i, en in enumerate(cats):
        es = MANUAL_ES.get(en, es_list[i])
        rows.append({"id": i, "en": en, "es": es})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    print("wrote", OUT, "sample 724", rows[724], "956", rows[956])


if __name__ == "__main__":
    main()