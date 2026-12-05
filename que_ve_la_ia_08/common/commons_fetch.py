#!/usr/bin/env python3
"""Copias locales CC + descarga opcional (curl). CC0."""
from __future__ import annotations

import subprocess
from pathlib import Path

CC_DIR = Path(__file__).resolve().parents[1] / "assets/cc"

IMAGES = {
    "cezanne_still_life": "https://upload.wikimedia.org/wikipedia/commons/1/1e/Still_life_with_seven_apples%2C_by_Paul_C%C3%A9zanne.jpg",
    "monet_lilies": "https://upload.wikimedia.org/wikipedia/commons/e/e1/Claude_Monet_-_Seerosen.jpg",
    "lincoln_portrait": "https://upload.wikimedia.org/wikipedia/commons/a/ab/Abraham_Lincoln_O-77_matte_collodion_print.jpg",
}

LOCAL_NAMES = {
    "cezanne_still_life": "cezanne_still_life.jpg",
    "monet_lilies": "monet_lilies.jpg",
    "lincoln_portrait": "lincoln_portrait.jpg",
}


def fetch(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_file() and dest.stat().st_size > 5000:
        return
    key = None
    for k, u in IMAGES.items():
        if u.split("?")[0] == url.split("?")[0]:
            key = k
            break
    if key:
        bundled = CC_DIR / LOCAL_NAMES[key]
        if bundled.is_file() and bundled.stat().st_size > 5000:
            dest.write_bytes(bundled.read_bytes())
            return
    cmd = [
        "curl",
        "-fsSL",
        "-A",
        "CodigoNervioso-EP08/1.0",
        "-o",
        str(dest),
        url.split("?")[0],
    ]
    subprocess.run(cmd, check=True)