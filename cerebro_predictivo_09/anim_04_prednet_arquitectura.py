#!/usr/bin/env python3
"""Animación 4 · esquema de PredNet, Lotter, Kreiman y Cox (2017).

Escena urbana sintética cuadro a cuadro, conectada a la pila R / Â / A / E+ E−.
La predicción del siguiente cuadro mejora con un predictor de movimiento
estimado solo con los cuadros anteriores: no hay etiquetas humanas.

arXiv:1605.08104 · ICLR 2017
"""
from __future__ import annotations

import argparse
import os

import numpy as np

from comun.estudio import (
    CIAN, CORAL, FPS, GRIS, PAPEL,
    Lienzo, barra_tiempo, cabecera, pie, render,
)

AQUI = os.path.dirname(os.path.abspath(__file__))
DUR = 38.0
CITA = "Inspirada en Rao y Ballard (1999) · Lotter et al. (2017)"
FW, FH = 160, 96


PAN_W = 520


def _panorama():
    """Calle ancha. Cada cuadro es una ventana que se desplaza a velocidad constante."""
    img = np.zeros((FH, PAN_W, 3), dtype=np.float64)
    for y in range(FH):
        if y < 36:
            img[y, :] = (0.09, 0.14, 0.26)
        elif y < 58:
            img[y, :] = (0.15, 0.17, 0.22)
        else:
            img[y, :] = (0.11, 0.12, 0.15)
    for i, x0 in enumerate(range(0, PAN_W, 26)):
        alto = 16 + (i * 5) % 14
        img[36 - alto : 36, x0 : min(PAN_W, x0 + 16)] = (0.20, 0.26, 0.38)
        for wy in range(38 - alto, 34, 5):
            for wx in range(x0 + 3, min(PAN_W - 1, x0 + 13), 5):
                if wy >= 0:
                    img[wy : wy + 2, wx : wx + 2] = (0.95, 0.74, 0.40)
    for x in range(0, PAN_W, 18):
        img[74:78, x : min(PAN_W, x + 8)] = (0.86, 0.86, 0.78)
    # coche fijo en el panorama: al desplazar la ventana, cruza el cuadro
    cx, cy = 210, 66
    img[cy : cy + 9, cx - 15 : cx + 15] = (0.86, 0.30, 0.32)
    img[cy - 5 : cy, cx - 9 : cx + 9] = (0.74, 0.22, 0.24)
    img[cy + 7 : min(FH, cy + 11), cx - 13 : cx - 7] = (0.05, 0.05, 0.06)
    img[cy + 7 : min(FH, cy + 11), cx + 7 : cx + 13] = (0.05, 0.05, 0.06)
    return img


PANORAMA = _panorama()


def escena(t):
    """Ventana 160×96 que avanza 3 px por cuadro de la secuencia."""
    x = int(round(t * 24)) % (PAN_W - FW)
    return PANORAMA[:, x : x + FW].copy()


def desplazar(img, d):
    """Desplaza en horizontal y rellena el borde con el píxel del extremo."""
    if d == 0:
        return img.copy()
    out = np.empty_like(img)
    if d > 0:
        out[:, d:] = img[:, :-d]
        out[:, :d] = img[:, :1]
    else:
        out[:, :d] = img[:, -d:]
        out[:, d:] = img[:, -1:]
    return out


def mejor_desplazamiento(prev, actual):
    g0 = prev.mean(axis=2)
    g1 = actual.mean(axis=2)
    mejor, desp = 1e9, 0
    for d in range(-8, 9):
        if d < 0:
            a, b = g0[:, :d], g1[:, -d:]
        elif d > 0:
            a, b = g0[:, d:], g1[:, :-d]
        else:
            a, b = g0, g1
        err = float(np.mean((a - b) ** 2))
        if err < mejor:
            mejor, desp = err, d
    return desp


def predecir_copia(previo):
    return previo.copy()


def predecir_movimiento(anterior, previo):
    """Estima el movimiento con los dos cuadros ya vistos y lo aplica al último."""
    d = mejor_desplazamiento(anterior, previo)
    # La búsqueda devuelve el desfase con el signo contrario al de desplazar().
    return desplazar(previo, -d)


def _realzar(mapa):
    """Máximo local 3×3 para que un borde de un píxel se vea a 1080p."""
    alto, ancho = mapa.shape
    out = mapa.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            ys = slice(max(0, dy), alto + min(0, dy))
            xs = slice(max(0, dx), ancho + min(0, dx))
            yd = slice(max(0, -dy), alto + min(0, -dy))
            xd = slice(max(0, -dx), ancho + min(0, -dx))
            out[yd, xd] = np.maximum(out[yd, xd], mapa[ys, xs])
    return out


def error_pm(actual, pred):
    d = actual - pred
    pos = np.clip(d, 0, 1).mean(axis=2)
    neg = np.clip(-d, 0, 1).mean(axis=2)
    return pos, neg, float(np.mean(d ** 2))


def capa(lz, x, y, w, h, nombre, color, activa=False):
    fill = (28, 36, 62) if activa else (18, 26, 46)
    lz.panel(x, y, w, h, radio=12, fill=fill)
    lz.texto((x + w / 2, y + h / 2), nombre, "dato", 18, color, "mm")


def hacer_dibujo():
    ts = np.linspace(0, 8, 64)
    cuadros = [escena(float(t)) for t in ts]
    mses_copia, mses_mov = [], []
    for i in range(2, len(cuadros)):
        _, _, e0 = error_pm(cuadros[i], predecir_copia(cuadros[i - 1]))
        _, _, e1 = error_pm(cuadros[i], predecir_movimiento(cuadros[i - 2], cuadros[i - 1]))
        mses_copia.append(e0)
        mses_mov.append(e1)
    mse_copia = float(np.mean(mses_copia))
    mse_mov = float(np.mean(mses_mov))
    mejora = 100.0 * (1.0 - mse_mov / (mse_copia + 1e-12))

    def dibuja(t):
        lz = Lienzo()
        if t < 10:
            fase, titulo, sub = "PASO 1", "La escena avanza", "Un cuadro real A entra por la base de la pila"
            activo = 1
        elif t < 20:
            fase, titulo, sub = "PASO 2", "La predicción baja", "R, la representación recurrente, genera Â"
            activo = 2
        elif t < 30:
            fase, titulo, sub = "PASO 3", "El error sube", "E+ y E− miden lo que Â no acertó"
            activo = 3
        else:
            fase, titulo, sub = "PASO 4", "Corregir sin etiquetas", "El siguiente cuadro se predice mejor; nadie dijo qué había en la calle"
            activo = 4
        cabecera(lz, fase, titulo, sub)

        t_esc = 0.3 + t * 0.16
        idx = int(np.clip(t_esc / 8 * (len(cuadros) - 1), 2, len(cuadros) - 1))
        actual = cuadros[idx]
        previo = cuadros[idx - 1]
        anterior = cuadros[idx - 2]
        if activo < 4:
            pred = predecir_copia(previo)
        else:
            pred = predecir_movimiento(anterior, previo)
        epos, eneg, mse = error_pm(actual, pred)

        # Columna izquierda: A, Â y errores, sin solaparse.
        lz.panel(48, 168, 760, 300, radio=18)
        lz.texto((72, 186), "A   ·   cuadro real", "texto_b", 18, PAPEL, "la")
        lz.imagen(actual, 236, 220, escala=2.4, nearest=False)

        lz.panel(48, 484, 372, 250, radio=18)
        lz.texto((68, 502), "Â   ·   predicción", "texto_b", 18, CORAL, "la")
        lz.imagen(pred, 78, 532, escala=1.9, nearest=False)

        lz.panel(436, 484, 372, 250, radio=18)
        lz.texto((456, 502), "E+          E−", "texto_b", 18, CIAN, "la")
        # Escala fija y un realce de 3 px: los bordes que se movieron se leen en video.
        escala_e = 0.42
        # El borde se rellena al desplazar; no forma parte del error de la escena.
        epos_v = epos.copy()
        eneg_v = eneg.copy()
        epos_v[:, :4] = 0
        epos_v[:, -4:] = 0
        eneg_v[:, :4] = 0
        eneg_v[:, -4:] = 0
        vp = np.clip(_realzar(epos_v) / escala_e, 0, 1) ** 0.62
        vn = np.clip(_realzar(eneg_v) / escala_e, 0, 1) ** 0.62
        calor_p = np.dstack([0.10 + 0.90 * vp, 0.05 + 0.28 * vp, 0.07 + 0.18 * vp])
        calor_n = np.dstack([0.05 + 0.18 * vn, 0.08 + 0.48 * vn, 0.12 + 0.88 * vn])
        lz.imagen(calor_p, 452, 534, escala=1.05, nearest=False)
        lz.imagen(calor_n, 628, 534, escala=1.05, nearest=False)
        lz.texto((452, 724), "E+", "dato", 15, CORAL, "la")
        lz.texto((628, 724), "E−", "dato", 15, CIAN, "la")

        lz.panel(48, 752, 760, 228, radio=18)
        lz.texto((72, 774), f"Error cuadrático medio    {mse:.4f}", "dato", 22, PAPEL, "la")
        if activo == 1:
            lz.texto((72, 820), "Entra A, el cuadro real de la calle.", "texto", 20, PAPEL, "la")
            lz.texto((72, 856), "Â todavía copia el cuadro anterior.", "texto", 20, GRIS, "la")
            lz.texto((72, 900), "Nadie etiquetó el coche ni los edificios.", "texto", 20, PAPEL, "la")
        elif activo == 2:
            lz.texto((72, 820), "R propone Â y la predicción baja.", "texto", 20, PAPEL, "la")
            lz.texto((72, 856), "El coche de Â va un paso atrás del real.", "texto", 20, GRIS, "la")
            lz.texto((72, 900), "Nadie etiquetó el coche ni los edificios.", "texto", 20, PAPEL, "la")
        elif activo == 3:
            lz.texto((72, 820), "E+ y E− se encienden en los bordes que se movieron.", "texto", 20, PAPEL, "la")
            lz.texto((72, 856), "Ese error es la única señal de corrección.", "texto", 20, GRIS, "la")
            lz.texto((72, 900), "Nadie etiquetó el coche ni los edificios.", "texto", 20, PAPEL, "la")
        else:
            lz.texto((72, 820), "El movimiento se estima con los cuadros ya vistos.", "texto", 20, PAPEL, "la")
            lz.texto((72, 856), f"Copia  {mse_copia:.4f}      movimiento  {mse_mov:.4f}", "dato", 20, CIAN, "la")
            lz.texto((72, 900), f"El error medio baja  {mejora:.0f} %   ·   sin etiquetas humanas", "texto", 20, CORAL, "la")
        if (8.0 <= t < 10) or (18.0 <= t < 20) or (28.0 <= t < 30) or t >= 35:
            lz.texto((72, 942), "Pausa", "texto_b", 16, CORAL, "la")

        # Pila jerárquica a la derecha.
        filas = [
            ("R3", "Â3", "A3"),
            ("R2", "Â2", "A2"),
            ("R1", "Â1", "A1"),
            ("R0", "Â0", "A0"),
        ]
        for i, (r, ah, a) in enumerate(filas):
            y = 176 + i * 145
            capa(lz, 860, y, 130, 64, r, CIAN, activa=(activo == 2))
            capa(lz, 1040, y, 130, 64, ah, CORAL, activa=(activo == 2))
            capa(lz, 1220, y, 130, 64, a, PAPEL, activa=(activo == 1))
            capa(lz, 1400, y, 180, 64, "E+ / E−", CIAN, activa=(activo == 3))
            lz.flecha((990, y + 32), (1040, y + 32), CORAL, 2.2, 0.9 if activo == 2 else 0.45)
            lz.flecha((1170, y + 32), (1220, y + 32), PAPEL, 2.0, 0.55)
            lz.flecha((1350, y + 32), (1400, y + 32), CIAN, 2.2, 0.9 if activo == 3 else 0.45)
            if i < 3:
                lz.flecha((1490, y + 72), (1490, y + 136), CIAN, 2.4, 0.85 if activo == 3 else 0.4)
                lz.flecha((1105, y + 136), (1105, y + 72), CORAL, 2.4, 0.85 if activo == 2 else 0.4)

        lz.texto((860, 760), "Coral baja: predicción Â", "texto", 18, CORAL, "la")
        lz.texto((860, 792), "Cian sube: error E+ / E−", "texto", 18, CIAN, "la")
        lz.texto((860, 828), "R guarda el estado y propone el siguiente cuadro.", "texto", 18, GRIS, "la")
        if activo == 1:
            lz.texto((860, 872), "Ahora entra A, el cuadro real.", "texto", 18, PAPEL, "la")
        elif activo == 2:
            lz.texto((860, 872), "Ahora baja la predicción desde R.", "texto", 18, PAPEL, "la")
        elif activo == 3:
            lz.texto((860, 872), "Ahora sube solo lo que no coincidió.", "texto", 18, PAPEL, "la")
        else:
            lz.texto((860, 872), "El error corrige la predicción siguiente.", "texto", 18, PAPEL, "la")

        pie(lz, CITA)
        barra_tiempo(lz, t, DUR)
        return lz.rgb()

    return dibuja, {"mse_copia": mse_copia, "mse_mov": mse_mov, "mejora_pct": mejora}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--salida", default=os.path.join(AQUI, "salida", "ep09_anim04_prednet_1080p.mp4"))
    parser.add_argument("--fotograma", type=float, default=None)
    args = parser.parse_args()
    dibuja, nums = hacer_dibujo()
    print(
        f"PredNet esquema: MSE copia={nums['mse_copia']:.5f}  "
        f"movimiento={nums['mse_mov']:.5f}  mejora={nums['mejora_pct']:.1f}%"
    )
    if args.fotograma is not None:
        ruta = os.path.splitext(args.salida)[0] + f"_t{args.fotograma:.1f}.png"
        dibuja(args.fotograma).save(ruta)
        print(ruta)
        return
    render(args.salida, DUR, dibuja, FPS)


if __name__ == "__main__":
    main()
