#!/usr/bin/env python3
"""Neocognitron reducido (capas S/C) en trazos sintéticos 19×19. Exporta neo.json. CC0."""
from __future__ import annotations

import json
import random
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[1] / "precompute/out"
GRID = 19
SEED = 1980
N_S0 = 8
N_S1 = 12
K = 5


def mulberry(a: int):
    state = a

    def rnd():
        nonlocal state
        state = (state + 0x6D2B79F5) & 0xFFFFFFFF
        t = ((state ^ (state >> 15)) * (state | 1)) & 0xFFFFFFFF
        t = (t + ((t ^ (t >> 7)) * (t | 61))) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0

    return rnd


def stroke_digit(d: int, rnd) -> np.ndarray:
    """Trazo binario 19×19 por dígito (sintético, estilo MNIST reducido)."""
    img = np.zeros((GRID, GRID), dtype=np.float32)
    cx, cy = GRID * 0.5, GRID * 0.52

    def line(x0, y0, x1, y1, w=1.2):
        steps = int(max(abs(x1 - x0), abs(y1 - y0), 1) * 6)
        for t in np.linspace(0, 1, steps):
            x = x0 + (x1 - x0) * t + (rnd() - 0.5) * 0.35
            y = y0 + (y1 - y0) * t + (rnd() - 0.5) * 0.35
            ix, iy = int(round(x)), int(round(y))
            for dy in range(-1, 2):
                for dx in range(-1, 2):
                    if 0 <= ix + dx < GRID and 0 <= iy + dy < GRID:
                        if dx * dx + dy * dy <= w * w:
                            img[iy + dy, ix + dx] = 1.0

    if d == 0:
        for a in np.linspace(0, 2 * np.pi, 40):
            line(cx + 5 * np.cos(a), cy + 6 * np.sin(a), cx + 5 * np.cos(a + 0.2), cy + 6 * np.sin(a + 0.2))
    elif d == 1:
        line(cx, cy - 7, cx, cy + 7)
        line(cx - 2, cy - 5, cx, cy - 7)
    elif d == 2:
        line(cx - 4, cy - 5, cx + 4, cy - 5)
        line(cx + 4, cy - 5, cx + 4, cy)
        line(cx + 4, cy, cx - 4, cy)
        line(cx - 4, cy, cx - 4, cy + 5)
        line(cx - 4, cy + 5, cx + 4, cy + 5)
    elif d == 3:
        line(cx - 3, cy - 6, cx + 4, cy - 6)
        line(cx + 4, cy - 6, cx + 4, cy + 6)
        line(cx - 3, cy, cx + 4, cy)
        line(cx - 2, cy + 6, cx + 4, cy + 6)
    elif d == 4:
        line(cx + 3, cy - 7, cx + 3, cy + 7)
        line(cx - 4, cy - 1, cx + 4, cy - 1)
        line(cx - 4, cy - 6, cx - 4, cy - 1)
    elif d == 5:
        line(cx + 4, cy - 6, cx - 4, cy - 6)
        line(cx - 4, cy - 6, cx - 4, cy)
        line(cx - 4, cy, cx + 4, cy)
        line(cx + 4, cy, cx + 4, cy + 6)
        line(cx - 4, cy + 6, cx + 4, cy + 6)
    elif d == 6:
        line(cx + 4, cy - 6, cx - 3, cy - 6)
        line(cx - 4, cy - 6, cx - 4, cy + 6)
        line(cx - 4, cy, cx + 3, cy)
        line(cx - 4, cy + 6, cx + 4, cy + 6)
        line(cx + 4, cy + 6, cx + 4, cy)
    elif d == 7:
        line(cx - 4, cy - 6, cx + 4, cy - 6)
        line(cx + 4, cy - 6, cx, cy + 6)
    elif d == 8:
        line(cx - 4, cy - 6, cx + 4, cy - 6)
        line(cx - 4, cy + 6, cx + 4, cy + 6)
        line(cx - 4, cy - 6, cx - 4, cy + 6)
        line(cx + 4, cy - 6, cx + 4, cy + 6)
        line(cx - 4, cy, cx + 4, cy)
    else:
        line(cx - 3, cy - 6, cx + 4, cy - 6)
        line(cx + 4, cy - 6, cx + 4, cy + 6)
        line(cx - 3, cy + 6, cx + 4, cy + 6)
        line(cx - 4, cy, cx + 3, cy)

    thick = img.copy()
    for y in range(1, GRID - 1):
        for x in range(1, GRID - 1):
            thick[y, x] = max(img[y - 1 : y + 2, x - 1 : x + 2].max(), thick[y, x])
    return np.clip(thick, 0, 1)


def shift_img(img: np.ndarray, dx: int, dy: int) -> np.ndarray:
    out = np.zeros_like(img)
    xs = slice(max(0, dx), min(GRID, GRID + dx))
    ys = slice(max(0, dy), min(GRID, GRID + dy))
    xs2 = slice(max(0, -dx), min(GRID, GRID - dx))
    ys2 = slice(max(0, -dy), min(GRID, GRID - dy))
    out[ys, xs] = img[ys2, xs2]
    return out


def conv_valid(img: np.ndarray, kernels: np.ndarray) -> np.ndarray:
    """kernels: (n, k, k) → maps (n, h', w')."""
    n, _, _ = kernels.shape
    h = GRID - K + 1
    maps = np.zeros((n, h, h), dtype=np.float32)
    for fi in range(n):
        for y in range(h):
            for x in range(h):
                patch = img[y : y + K, x : x + K]
                maps[fi, y, x] = np.sum(patch * kernels[fi])
    return np.maximum(maps, 0)


def pool_c(maps: np.ndarray, size: int = 3) -> np.ndarray:
    """C-células: máximo local (invariancia espacial parcial)."""
    out = np.zeros_like(maps)
    h = maps.shape[1]
    for fi in range(maps.shape[0]):
        for y in range(h):
            for x in range(h):
                y0, y1 = max(0, y - size // 2), min(h, y + size // 2 + 1)
                x0, x1 = max(0, x - size // 2), min(h, x + size // 2 + 1)
                out[fi, y, x] = maps[fi, y0:y1, x0:x1].max()
    return out


def train_s_layer(patterns: list[np.ndarray], n_planes: int, epochs: int, eta: float) -> np.ndarray:
    rnd = random.random
    kernels = np.random.randn(n_planes, K, K).astype(np.float32) * 0.15
    for _ in range(epochs):
        for img in patterns:
            resp = conv_valid(img, kernels)
            for fi in range(n_planes):
                flat = resp[fi]
                if flat.max() < 1e-6:
                    continue
                iy, ix = np.unravel_index(flat.argmax(), flat.shape)
                patch = img[iy : iy + K, ix : ix + K]
                kernels[fi] += eta * (patch - kernels[fi])
                kernels[fi] *= 1.0 / (np.linalg.norm(kernels[fi]) + 1e-6)
    kernels = np.clip(kernels, -1, 1)
    return kernels


def forward(img: np.ndarray, k0: np.ndarray, k1: np.ndarray) -> dict:
    s0 = conv_valid(img, k0)
    c0 = pool_c(s0, 3)
    # replicar cada mapa C0 en ventana para S1 (simplificado)
    h1 = c0.shape[1] - K + 1
    if h1 < 1:
        s1 = np.zeros((k1.shape[0], 1, 1), dtype=np.float32)
        c1 = s1
    else:
        stacked = []
        for fi in range(c0.shape[0]):
            stacked.append(c0[fi])
        # usar promedio de canales C0 como entrada escalar por posición
        fused = np.mean(c0, axis=0)
        fused_p = np.pad(fused, ((K // 2, K // 2), (K // 2, K // 2)), mode="constant")
        s1_maps = []
        for fi in range(k1.shape[0]):
            m = np.zeros((h1, h1), dtype=np.float32)
            for y in range(h1):
                for x in range(h1):
                    m[y, x] = np.sum(fused_p[y : y + K, x : x + K] * k1[fi])
            s1_maps.append(np.maximum(m, 0))
        s1 = np.stack(s1_maps, axis=0)
        c1 = pool_c(s1, 3)
    return {
        "s0_energy": float(s0.sum()),
        "c0_energy": float(c0.sum()),
        "c0_peak": float(c0.max()),
        "c1_peak": float(c1.max()),
        "s0": s0,
        "c0": c0,
        "c1": c1,
    }


def main():
    random.seed(SEED)
    np.random.seed(SEED)
    OUT.mkdir(parents=True, exist_ok=True)
    rnd = mulberry(SEED)

    patterns = []
    labels = []
    for d in range(10):
        for _ in range(12):
            patterns.append(stroke_digit(d, rnd))
            labels.append(d)

    k0 = train_s_layer(patterns, N_S0, epochs=40, eta=0.12)
    k1 = train_s_layer(patterns[:80], N_S1, epochs=25, eta=0.08)

    demo_digit = 3
    base = stroke_digit(demo_digit, mulberry(42))
    shifts = []
    for dx in range(-4, 5):
        shifted = shift_img(base, dx, 0)
        fwd = forward(shifted, k0, k1)
        shifts.append(
            {
                "dx": dx,
                "pixels": shifted.tolist(),
                "s0_energy": round(fwd["s0_energy"], 4),
                "c0_peak": round(fwd["c0_peak"], 4),
                "c1_peak": round(fwd["c1_peak"], 4),
            }
        )

    unsup_curve = []
    k_track = k0.copy()
    for step in range(30):
        img = patterns[step % len(patterns)]
        resp = conv_valid(img, k_track)
        winner = int(np.argmax([r.max() for r in resp]))
        flat = resp[winner]
        iy, ix = np.unravel_index(flat.argmax(), flat.shape)
        patch = img[iy : iy + K, ix : ix + K]
        k_track[winner] += 0.15 * (patch - k_track[winner])
        k_track[winner] /= np.linalg.norm(k_track[winner]) + 1e-6
        unsup_curve.append({"step": step + 1, "winner": winner, "activation": float(flat.max())})

    pack = {
        "meta": {
            "grid": GRID,
            "kernel": K,
            "n_s0": N_S0,
            "n_s1": N_S1,
            "cite": "Fukushima (1980) · Neocognitron · capas S/C reducidas",
            "seed": SEED,
        },
        "kernels_s0": k0.tolist(),
        "kernels_s1": k1.tolist(),
        "demo_digit": demo_digit,
        "base_stroke": base.tolist(),
        "shift_curve": shifts,
        "unsup_curve": unsup_curve,
        "sample_digits": [
            {"label": labels[i], "pixels": patterns[i].tolist()} for i in range(20)
        ],
    }
    out_path = OUT / "neo.json"
    out_path.write_text(json.dumps(pack), encoding="utf-8")
    print("wrote", out_path, "size", out_path.stat().st_size)


if __name__ == "__main__":
    main()