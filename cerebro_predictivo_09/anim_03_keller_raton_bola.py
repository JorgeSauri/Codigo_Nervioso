#!/usr/bin/env python3
"""Animación 3 · esquema de Keller, Bonhoeffer y Hübener (2012).

Ratón con cabeza fija sobre bola de poliestireno, dos pantallas curvas y
trazas esquemáticas de capa 2/3 de V1. Las cifras 208 / 1 598 (~13 %) salen
del artículo. Las trazas ilustran el promedio descrito; no son registros crudos.

Neuron 74(5), 809–815. doi:10.1016/j.neuron.2012.03.040
"""
from __future__ import annotations

import argparse
import math
import os

import numpy as np

from comun.estudio import (
    CIAN, CORAL, FPS, GRIS, PAPEL,
    Lienzo, barra_tiempo, cabecera, pie, render, tramo,
)

AQUI = os.path.dirname(os.path.abspath(__file__))
DUR = 40.0
CITA = "Keller, Bonhoeffer y Hübener (2012) · esquema"


def pantalla_curva(lz, x, y, w, h, fase, quieta=False):
    """Pantalla curva: el marco se arquea y la rejilla sigue esa curvatura."""
    ctx = lz.ctx
    ctx.save()
    lz._redondeado(x, y, w, h, 36)
    ctx.clip()
    lz.rect(x, y, w, h, (8, 14, 28), 1)
    n = 16
    desplazamiento = 0.0 if quieta else (fase % 1.0)
    for i in range(n + 3):
        u = ((i + desplazamiento) % (n + 1)) / n
        px = x + 16 + u * (w - 32)
        arco = 28 * math.sin(u * math.pi)
        lz.linea((px, y + 18 + arco), (px, y + h - 18 - arco), CIAN, 3.2, 0.72)
    ctx.restore()
    # marco curvo
    ctx.set_source_rgba(0.55, 0.64, 0.78, 0.9)
    ctx.set_line_width(2.2)
    lz._redondeado(x, y, w, h, 36)
    ctx.stroke()
    # labio interior para leer la curvatura
    lz.linea((x + 28, y + 16), (x + w - 28, y + 16), (70, 86, 116), 1.4, 0.7)


def raton(lz, cx, cy, corre, t):
    # silueta de perfil, cabeza fija
    lz.circulo((cx - 6, cy + 4), 30, (214, 206, 196))
    lz.circulo((cx + 26, cy - 4), 20, (226, 218, 208))
    lz.circulo((cx + 40, cy - 6), 3.4, (28, 28, 34))
    lz.circulo((cx + 16, cy - 22), 8, (232, 170, 170))
    lz.circulo((cx + 30, cy - 24), 7, (232, 170, 170))
    lz.linea((cx - 32, cy + 10), (cx - 64, cy + 22 + 5 * math.sin(t * 5)), (190, 180, 170), 3.2)
    paso = math.sin(t * 11) if corre else 0.0
    lz.linea((cx - 10, cy + 28), (cx - 18, cy + 48 + 5 * paso), (86, 74, 68), 3.2)
    lz.linea((cx + 8, cy + 28), (cx + 16, cy + 48 - 5 * paso), (86, 74, 68), 3.2)
    lz.rect(cx + 4, cy - 46, 40, 7, (132, 142, 162))
    lz.linea((cx + 24, cy - 46), (cx + 24, cy - 82), (132, 142, 162), 3)


def bola(lz, cx, cy, ang):
    lz.circulo((cx, cy), 78, (226, 230, 236))
    lz.circulo((cx, cy), 78, (160, 170, 186), relleno=False, ancho=2)
    for k in range(6):
        a = ang + k * math.pi / 3
        lz.linea(
            (cx + 20 * math.cos(a), cy + 12 * math.sin(a)),
            (cx + 62 * math.cos(a), cy + 36 * math.sin(a)),
            (170, 180, 196),
            2,
            0.8,
        )
    # chorro de aire
    lz.poligono([(cx - 16, cy + 86), (cx + 16, cy + 86), (cx + 8, cy + 118), (cx - 8, cy + 118)], (70, 90, 120))
    lz.texto((cx, cy + 136), "aire", "texto", 14, GRIS, "mm")


def traza(lz, x, y, w, h, senal, color, titulo, marca=None):
    lz.panel(x, y, w, h, radio=16)
    lz.texto((x + 18, y + 14), titulo, "texto", 16, GRIS, "la")
    n = len(senal)
    if n < 2:
        return
    x0, x1 = x + 24, x + w - 20
    y0, y1 = y + h - 28, y + 48
    pts = []
    for i, v in enumerate(senal):
        px = x0 + (x1 - x0) * i / (n - 1)
        py = y0 - (y0 - y1) * float(np.clip(v, 0, 1.15))
        pts.append((px, py))
    for a, b in zip(pts, pts[1:]):
        lz.linea(a, b, color, 2.4, 0.95)
    if marca is not None:
        mx = x0 + (x1 - x0) * marca
        lz.linea((mx, y + 40), (mx, y + h - 22), CORAL, 1.6, 0.7)


def senal_cerrado(n, i_freno, largo_freno):
    rng = np.random.default_rng(2012)
    s = 0.22 + 0.04 * rng.normal(size=n)
    # respuesta de mismatch durante el frenazo
    for k in range(largo_freno):
        j = i_freno + k
        if 0 <= j < n:
            env = math.sin(math.pi * k / max(1, largo_freno - 1))
            s[j] += 0.72 * env
    return np.clip(s, 0, 1.2)


def senal_playback(n, i_freno, largo_freno):
    rng = np.random.default_rng(2013)
    s = 0.18 + 0.035 * rng.normal(size=n)
    # sin respuesta promedio al mismo frenazo visual
    return np.clip(s, 0, 1.2)


def hacer_dibujo():
    n = 240
    i_freno = 110
    largo = 30  # 1 s a 30 fps de la traza interna
    s1 = senal_cerrado(n, i_freno, largo)
    s2 = senal_playback(n, i_freno, largo)

    def dibuja(t):
        lz = Lienzo()
        if t < 20.5:
            fase, titulo, sub = "FASE 1", "Bucle cerrado", "La rejilla fluye al ritmo de la carrera. Luego, un frenazo de 1 s"
            cerrado = True
        elif t < 34.0:
            fase, titulo, sub = "FASE 2", "Reproducción pasiva", "El ratón está quieto y mira exactamente el mismo frenazo"
            cerrado = False
        else:
            fase, titulo, sub = "CIERRE", "Las dos condiciones", "Mismatch solo cuando la carrera y la vista se contradicen"
            cerrado = True
        cabecera(lz, fase, titulo, sub)

        # tiempo local de cada fase
        if t < 20.5:
            u = t
            # 0-8 carrera; 8-9 frenazo; 9-12.5 pausa; 12.5-20.5 sigue y se asienta
            if u < 8.0:
                corre, flujo, freno = True, True, False
                fase_rej = u * 0.85
                ang = u * 2.4
            elif u < 9.0:
                # El ratón sigue corriendo; solo se detiene el flujo visual.
                corre, flujo, freno = True, False, True
                fase_rej = 8.0 * 0.85
                ang = u * 2.4
            else:
                corre, flujo, freno = u < 12.5, u >= 12.5, False
                fase_rej = 8.0 * 0.85 + max(0, u - 12.5) * 0.85
                ang = 8.0 * 2.4 + max(0.0, u - 12.5) * 2.4
            progreso = np.clip(u / 16.0, 0, 1)
        elif t < 34.0:
            u = t - 20.5
            corre = False
            # 0-5.2 película; 5.2-6.2 frenazo; 6.2-9.4 pausa con la traza plana; luego sigue
            if u < 5.2:
                flujo, freno = True, False
                fase_rej = u * 0.85
            elif u < 6.2:
                flujo, freno = False, True
                fase_rej = 5.2 * 0.85
            elif u < 9.4:
                # La pausa deja la vista detenida, igual que durante el frenazo.
                flujo, freno = False, True
                fase_rej = 5.2 * 0.85
            else:
                flujo, freno = True, False
                fase_rej = 5.2 * 0.85 + (u - 9.4) * 0.85
            ang = 0.0
            fin_freno = (i_freno + largo) / (n - 1)
            if u < 6.2:
                progreso = np.clip(u / 6.2, 0, 1) * fin_freno
            elif u < 9.4:
                progreso = fin_freno
            else:
                progreso = fin_freno + (1.0 - fin_freno) * np.clip((u - 9.4) / 4.1, 0, 1)
        else:
            corre, flujo, freno = False, False, False
            fase_rej = 0.2
            ang = 0.4
            progreso = 1.0

        pantalla_curva(lz, 70, 190, 420, 280, fase_rej, quieta=not flujo)
        pantalla_curva(lz, 1430, 190, 420, 280, fase_rej, quieta=not flujo)
        bola(lz, 960, 430, ang)
        raton(lz, 960, 318, corre, t)

        if freno:
            lz.panel(760, 168, 400, 46, radio=14, fill=(48, 22, 28))
            lz.texto((960, 191), "FRENAZO VISUAL · 1 s", "texto_b", 20, CORAL, "mm")

        # trazas
        m = int(progreso * (n - 1))
        if t < 20.5:
            traza(lz, 70, 620, 860, 300, s1[: m + 1], CIAN, "Capa 2/3 V1 · bucle cerrado", marca=i_freno / (n - 1))
            lz.panel(980, 620, 870, 300, radio=16)
            lz.texto((1010, 650), "Qué se está midiendo", "texto_b", 22, PAPEL, "la")
            lz.texto((1010, 700), "Carrera normal: la rejilla acompaña a la bola.", "texto", 20, GRIS, "la")
            lz.texto((1010, 740), "Frenazo de 1 s: la vista se detiene y el ratón sigue.", "texto", 20, PAPEL, "la")
            lz.texto((1010, 790), "~13 % · 208 de 1 598 neuronas", "dato", 22, CORAL, "la")
            lz.texto((1010, 826), "en capa 2/3 de V1  ·  Keller et al. (2012)", "texto", 18, GRIS, "la")
            lz.texto((1010, 862), "Traza esquemática del promedio descrito; no es un registro crudo.", "texto", 16, GRIS, "la")
            if 9.0 <= t < 12.5:
                lz.texto((1010, 898), "Pausa · disparo de mismatch.", "texto", 18, CORAL, "la")
        elif t < 34.0:
            traza(lz, 70, 620, 860, 300, s2[: m + 1], GRIS, "Capa 2/3 V1 · reproducción pasiva", marca=i_freno / (n - 1))
            lz.panel(980, 620, 870, 300, radio=16)
            lz.texto((1010, 650), "Misma película, sin carrera", "texto_b", 22, PAPEL, "la")
            lz.texto((1010, 710), "El frenazo visual ocurre igual.", "texto", 20, PAPEL, "la")
            lz.texto((1010, 754), "Sin movimiento propio, la traza media", "texto", 20, GRIS, "la")
            lz.texto((1010, 794), "no muestra el pico del bucle cerrado.", "texto", 20, GRIS, "la")
            if 26.7 <= t < 29.9:
                lz.texto((1010, 860), "Pausa · mismo frenazo, traza plana.", "texto", 18, GRIS, "la")
            elif t > 31.2:
                lz.texto((1010, 860), "Pausa · comparar con la fase anterior.", "texto", 18, GRIS, "la")
        else:
            traza(lz, 70, 600, 860, 320, s1, CIAN, "Bucle cerrado · respuesta al frenazo", marca=i_freno / (n - 1))
            traza(lz, 980, 600, 870, 320, s2, GRIS, "Playback · sin respuesta promedio", marca=i_freno / (n - 1))
            lz.texto((960, 948), "Pausa final · ~13 % · 208 de 1 598 neuronas en capa 2/3 V1", "texto", 20, PAPEL, "mm")

        pie(lz, CITA)
        barra_tiempo(lz, t, DUR)
        return lz.rgb()

    return dibuja


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--salida", default=os.path.join(AQUI, "salida", "ep09_anim03_keller_raton_1080p.mp4"))
    parser.add_argument("--fotograma", type=float, default=None)
    args = parser.parse_args()
    dibuja = hacer_dibujo()
    if args.fotograma is not None:
        ruta = os.path.splitext(args.salida)[0] + f"_t{args.fotograma:.1f}.png"
        dibuja(args.fotograma).save(ruta)
        print(ruta)
        return
    render(args.salida, DUR, dibuja, FPS)


if __name__ == "__main__":
    main()
