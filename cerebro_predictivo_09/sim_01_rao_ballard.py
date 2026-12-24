#!/usr/bin/env python3
"""Simulador 1 · Rao y Ballard (1999). Réplica del modelo jerárquico de codificación predictiva.

Salida por omisión: salida/ep09_sim01_rao_ballard_1080p.mp4
"""
from __future__ import annotations

import argparse
import json
import os

import numpy as np

from comun.estudio import (
    CIAN, CORAL, FPS, GRIS, H, NAVY, PAPEL, W,
    Lienzo, barra_tiempo, cabecera, mapa_divergente, pie, render, tramo,
)
from rao_ballard import (
    ANCHO_L2, DESPLAZAMIENTO, PARCHE, barra_en_fondo, cargar_o_entrenar,
    cinco_imagenes, dog, fondo_endstopping, region_a_entradas, resumen_endstopping,
)

AQUI = os.path.dirname(os.path.abspath(__file__))
DUR = 46.0
CITA = "Rao y Ballard (1999) · Modelo computacional"


def _norm01(a):
    a = np.asarray(a, dtype=np.float64)
    lo, hi = np.percentile(a, 2), np.percentile(a, 98)
    return np.clip((a - lo) / (hi - lo + 1e-8), 0, 1)


def _ver_estimulo(img, fondo):
    """Muestra el fondo natural y deja la barra oscura, sin aplastarla a negro puro."""
    lo = min(float(np.min(fondo)), float(np.min(img)))
    hi = max(float(np.max(fondo)), float(np.max(img)))
    vis = (img - lo) / (hi - lo + 1e-8)
    # El modelo recibe la barra oscura; en pantalla se aclara un poco para que se lea el fondo.
    return np.clip(0.22 + 0.78 * vis, 0, 1)


def preparar():
    print("Preparando Rao y Ballard (1999)…")
    modelo, _ = cargar_o_entrenar()
    naturales = cinco_imagenes()
    fondo = fondo_endstopping()
    resumen = resumen_endstopping(modelo, fondo)
    j = resumen["unidad"]
    estados_fb, estados_no, regiones = [], [], []
    for L in range(1, 27):
        region = dog(barra_en_fondo(fondo, L))
        entradas = region_a_entradas(region)
        regiones.append(region)
        estados_fb.append(modelo.inferir(entradas, feedback=True, pasos=70, dt=0.12))
        estados_no.append(modelo.inferir(entradas, feedback=False, pasos=70, dt=0.12))
    filtros = [modelo.U[1][:, k].reshape(PARCHE, PARCHE) for k in range(32)]
    datos = {
        "modelo": modelo,
        "naturales": naturales,
        "fondo": fondo,
        "resumen": resumen,
        "unidad": j,
        "estados_fb": estados_fb,
        "estados_no": estados_no,
        "regiones": regiones,
        "filtros": filtros,
        "vmax_fb": max(float(np.max(np.abs(est.err1[1]))) for est in estados_fb),
        "vmax_no": max(float(np.max(np.abs(est.err1[1]))) for est in estados_no),
    }
    os.makedirs(os.path.join(AQUI, "salida"), exist_ok=True)
    with open(os.path.join(AQUI, "salida", "rao_ballard_resumen.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "unidad": int(j),
                "endstopped_con_feedback": resumen["n_endstop_fb"],
                "endstopped_sin_feedback": resumen["n_endstop_no"],
                "curva_con_feedback": [round(float(x), 4) for x in resumen["curva_fb"]],
                "curva_sin_feedback": [round(float(x), 4) for x in resumen["curva_no"]],
                "respuesta_L5_con_feedback": round(float(resumen["curva_fb"][4]), 4),
                "respuesta_L26_con_feedback": round(float(resumen["curva_fb"][-1]), 4),
                "respuesta_L5_sin_feedback": round(float(resumen["curva_no"][4]), 4),
                "respuesta_L26_sin_feedback": round(float(resumen["curva_no"][-1]), 4),
                "error_abs_L5_con_feedback": round(float(resumen["resp_fb"][4, resumen["unidad"]]), 4),
                "error_abs_L26_con_feedback": round(float(resumen["resp_fb"][-1, resumen["unidad"]]), 4),
                "error_abs_L5_sin_feedback": round(float(resumen["resp_no"][4, resumen["unidad"]]), 4),
                "error_abs_L26_sin_feedback": round(float(resumen["resp_no"][-1, resumen["unidad"]]), 4),
            },
            f,
            indent=2,
        )
    print(
        f"Unidad {j}: error relativo L5={resumen['curva_fb'][4]:.3f}  "
        f"L26={resumen['curva_fb'][-1]:.3f}  "
        f"endstop {resumen['n_endstop_fb']}/32 vs {resumen['n_endstop_no']}/32"
    )
    return datos


def _estado_en(datos, longitud, feedback):
    L = int(np.clip(round(longitud), 1, 26))
    estados = datos["estados_fb"] if feedback else datos["estados_no"]
    return datos["regiones"][L - 1], estados[L - 1], L


def _curva_hasta(curva, longitud):
    n = len(curva)
    xs = np.linspace(0, 1, n)
    corte = np.clip((longitud - 1) / 25.0, 0, 1)
    return xs, curva, corte


def dibujar_curva(lz, x, y, w, h, curva, longitud, color, titulo):
    lz.panel(x, y, w, h, radio=18)
    lz.texto((x + 22, y + 18), titulo, "texto", 18, GRIS, "la")
    # ejes
    x0, y0 = x + 48, y + h - 36
    x1, y1 = x + w - 24, y + 52
    lz.linea((x0, y0), (x1, y0), GRIS, 1.4, 0.7)
    lz.linea((x0, y0), (x0, y1), GRIS, 1.4, 0.7)
    lz.texto((x0 - 8, y1), "1", "dato", 14, GRIS, "rm")
    lz.texto((x0 - 8, y0), "0", "dato", 14, GRIS, "rm")
    lz.texto(((x0 + x1) / 2, y0 + 16), "longitud de la barra (px)", "texto", 14, GRIS, "mm")
    pts = []
    n = len(curva)
    visibles = max(1, int(round(np.clip((longitud - 1) / 25.0, 0, 1) * (n - 1))) + 1)
    for i in range(visibles):
        px = x0 + (x1 - x0) * i / (n - 1)
        py = y0 - (y0 - y1) * float(np.clip(curva[i], 0, 1))
        pts.append((px, py))
    for a, b in zip(pts, pts[1:]):
        lz.linea(a, b, color, 3.2, 0.95)
    if pts:
        lz.circulo(pts[-1], 5.5, color)


def dibujar_jerarquia(lz, t, feedback, alpha=1.0, origen=(1370, 300), escala=1.0):
    # Tres módulos nivel 1 y un nivel 2. Predicción coral baja; error cian sube.
    ox, oy = origen
    bases = [(ox - 190 * escala, oy + 170 * escala), (ox, oy + 170 * escala), (ox + 190 * escala, oy + 170 * escala)]
    top = (ox, oy)
    pulso = 0.5 + 0.5 * np.sin(t * 3.2)
    lz.panel(ox - 60 * escala, oy - 36 * escala, 120 * escala, 72 * escala, radio=16, fill=(28, 22, 40))
    lz.texto((ox, oy), "nivel 2", "texto_b", int(18 * escala) if escala > 0.9 else 16, PAPEL, "mm")
    for i, (x, y) in enumerate(bases):
        lz.panel(x - 70 * escala, y - 36 * escala, 140 * escala, 72 * escala, radio=16)
        lz.texto((x, y), f"nivel 1 · {i+1}", "texto", 16 if escala > 0.85 else 14, PAPEL, "mm")
        if feedback:
            lz.flecha(
                (top[0] - 40 * escala + i * 40 * escala, top[1] + 40 * escala),
                (x, y - 40 * escala),
                CORAL, 3.0, alpha * (0.35 + 0.55 * pulso),
            )
        lz.flecha(
            (x, y - 40 * escala),
            (top[0] - 40 * escala + i * 40 * escala, top[1] + 44 * escala),
            CIAN, 3.0, 0.35 + 0.55 * (1 - pulso),
        )
    if escala >= 0.9:
        lz.texto((ox - 150 * escala, oy + 70 * escala), "predicción", "texto", 16, CORAL, "mm")
        lz.texto((ox + 170 * escala, oy + 70 * escala), "error", "texto", 16, CIAN, "mm")
        if not feedback:
            lz.texto((ox, oy + 78 * escala), "retroalimentación cortada", "texto_b", 16, CORAL, "mm")


def hacer_dibujo(datos):
    resumen = datos["resumen"]
    unidad = datos["unidad"]

    def dibuja(t):
        lz = Lienzo()
        # Fases
        if t < 12.0:
            fase, titulo, sub = "FASE A", "Filtros aprendidos y jerarquía", "Tres módulos 16×16 y un nivel 2 que abarca 16×26"
        elif t < 28.5:
            fase, titulo, sub = "FASE B", "La barra crece sobre fondo natural", "El error del nivel 1 baja cuando el nivel 2 puede predecir la continuación"
        elif t < 40.5:
            fase, titulo, sub = "FASE C", "Control: se corta la retroalimentación", "Sin predicción del nivel 2, la curva de end-stopping desaparece"
        else:
            fase, titulo, sub = "CIERRE", "Con feedback y sin feedback", "La misma neurona de error, las dos condiciones"
        cabecera(lz, fase, titulo, sub)

        if t < 12.0:
            # Galería de imágenes y filtros
            for i, im in enumerate(datos["naturales"]):
                lz.panel(64 + i * 168, 168, 156, 120, radio=14)
                lz.imagen(_norm01(im), 74 + i * 168, 178, escala=0.42, nearest=False)
            lz.texto((64, 300), "Cinco escenas naturales generadas con semilla fija", "texto", 16, GRIS, "la")

            lz.texto((64, 348), "Nivel 1 · módulo central · 32 filtros", "texto_b", 20, PAPEL, "la")
            for k, rf in enumerate(datos["filtros"]):
                col, fil = k % 8, k // 8
                vis = mapa_divergente(rf / (np.max(np.abs(rf)) + 1e-8))
                x = 64 + col * 72
                y = 384 + fil * 72
                if tramo(t, 2.0 + k * 0.08, 2.4 + k * 0.08) > 0:
                    lz.imagen(vis, x, y, escala=4, nearest=True)

            dibujar_jerarquia(lz, t, feedback=True, origen=(1370, 300))
            lz.panel(1040, 620, 816, 300, radio=18)
            lz.texto((1070, 652), "Qué viaja por cada cable", "texto_b", 22, PAPEL, "la")
            lz.texto((1070, 704), "Coral, hacia abajo: predicción.", "texto", 22, CORAL, "la")
            lz.texto((1070, 748), "Cian, hacia arriba: error residual.", "texto", 22, CIAN, "la")
            lz.texto((1070, 800), "Nivel 1: 16×16.  Nivel 2: 16×26.", "texto", 20, GRIS, "la")
            if t >= 9.2:
                lz.texto((1070, 848), "Pausa · la jerarquía queda quieta.", "texto", 18, GRIS, "la")

        elif t < 40.5:
            feedback = t < 28.5
            if t < 28.5:
                # 12.0-15.2 entra; 15.2-18.4 pausa barra corta; 18.4-24.2 crece; 24.2-28.5 pausa larga
                if t < 15.2:
                    longitud = 1 + 4 * tramo(t, 12.2, 15.2)
                elif t < 18.4:
                    longitud = 5
                elif t < 24.2:
                    longitud = 5 + 21 * tramo(t, 18.4, 24.2)
                else:
                    longitud = 26
            else:
                # corte 28.5-31.2; barrido 31.2-37.2; pausa 37.2-40.5
                if t < 31.2:
                    longitud = 5
                elif t < 37.2:
                    longitud = 5 + 21 * tramo(t, 31.2, 37.2)
                else:
                    longitud = 26

            region, estado, L = _estado_en(datos, longitud, feedback)
            visible = barra_en_fondo(datos["fondo"], L)
            # Estímulo
            lz.panel(64, 168, 520, 430, radio=20)
            lz.texto((88, 188), "Estímulo 16×26", "texto", 18, GRIS, "la")
            lz.imagen(_ver_estimulo(visible, datos["fondo"]), 96, 228, escala=16, nearest=True)
            # Campo del módulo central: 16×16, desplazado 5 px dentro del 16×26.
            x_rf = 96 + DESPLAZAMIENTO * 16
            lz.linea((x_rf, 224), (x_rf, 228 + 16 * 16 + 4), CIAN, 1.6, 0.85)
            lz.linea((x_rf + 16 * 16, 224), (x_rf + 16 * 16, 228 + 16 * 16 + 4), CIAN, 1.6, 0.85)
            lz.texto((96, 500), "cian: campo 16×16 del módulo central", "texto", 15, GRIS, "la")
            # cajas RF
            lz.texto((96, 660), f"barra  {L:02d} px", "dato", 22, PAPEL, "la")
            err_u = abs(float(estado.err1[1, unidad]))
            lz.texto((300, 660), f"error u{unidad}  {err_u:.3f}", "dato", 22, CIAN, "la")

            # Predicción y error del centro
            lz.panel(64, 710, 520, 280, radio=18)
            pred = estado.pred[1].reshape(PARCHE, PARCHE)
            err = estado.err0[1].reshape(PARCHE, PARCHE)
            lz.texto((88, 728), "Predicción nivel 1", "texto", 16, CORAL, "la")
            lz.texto((320, 728), "Error de píxel", "texto", 16, CIAN, "la")
            lz.imagen(_norm01(pred), 96, 762, escala=8, nearest=True)
            lz.imagen(mapa_divergente(err / (np.max(np.abs(err)) + 1e-8)), 328, 762, escala=8, nearest=True)

            # Barras de error de las 32 neuronas
            lz.panel(610, 168, 620, 430, radio=20)
            lz.texto((634, 188), "32 neuronas de error · módulo central", "texto", 18, GRIS, "la")
            vals = np.abs(estado.err1[1])
            vmax = max(0.04, float(datos["vmax_fb"] if feedback else datos["vmax_no"]))
            base_y = 520
            for k, v in enumerate(vals):
                x = 640 + k * 17
                alto = 250 * float(v) / vmax
                color = CORAL if k == unidad else CIAN
                lz.rect(x, base_y - alto, 12, max(2, alto), color, 0.92)
            lz.linea((630, base_y), (1200, base_y), GRIS, 1.2, 0.6)
            lz.texto((634, 560), "Altura: |error|   ·   coral: la neurona de la curva", "texto", 16, GRIS, "la")

            curva = resumen["curva_fb"] if feedback else resumen["curva_no"]
            color = CIAN if feedback else CORAL
            titulo_c = "End-stopping · con feedback" if feedback else "Sin feedback del nivel 2"
            dibujar_curva(lz, 1260, 168, 596, 430, curva, L, color, titulo_c)

            if feedback and 15.2 <= t < 18.4:
                lz.panel(610, 620, 1246, 360, radio=18, fill=(28, 22, 36))
                lz.texto((640, 652), "Pausa · barra corta", "texto_b", 24, CORAL, "la")
                lz.texto((640, 700), "La barra cabe en el campo 16×16. El nivel 2 todavía no ve", "texto", 22, PAPEL, "la")
                lz.texto((640, 736), "la continuación, y el error de esta neurona se queda alto.", "texto", 22, PAPEL, "la")
                lz.texto((640, 790), f"Respuesta relativa  {float(resumen['curva_fb'][L-1]):.2f}", "dato", 22, CIAN, "la")
                lz.texto((640, 830), f"|error|  {err_u:.3f}", "dato", 22, PAPEL, "la")
            elif feedback and t >= 24.2:
                lz.panel(610, 620, 1246, 360, radio=18, fill=(16, 32, 40))
                lz.texto((640, 652), "Pausa · barra larga", "texto_b", 24, CIAN, "la")
                lz.texto((640, 700), "La barra sigue en los flancos 16×26. El nivel 2 predice", "texto", 22, PAPEL, "la")
                lz.texto((640, 736), "la continuación y el error de esa neurona cae casi a cero.", "texto", 22, PAPEL, "la")
                lz.texto((640, 790), f"Respuesta relativa  {float(resumen['curva_fb'][L-1]):.2f}", "dato", 22, CIAN, "la")
                lz.texto((640, 830), f"|error|  {err_u:.3f}", "dato", 22, PAPEL, "la")
            elif (not feedback) and t < 31.2:
                lz.panel(610, 620, 1246, 360, radio=18, fill=(36, 20, 28))
                lz.texto((640, 648), "Pausa · se corta la retroalimentación", "texto_b", 24, CORAL, "la")
                lz.texto((640, 692), "Las flechas coral del nivel 2 se apagan.", "texto", 20, PAPEL, "la")
                lz.texto((640, 724), "El nivel 1 deja de recibir esa predicción.", "texto", 20, PAPEL, "la")
                fade = 1.0 - tramo(t, 28.5, 30.4)
                dibujar_jerarquia(lz, t, feedback=fade > 0.15, alpha=max(0.08, fade), origen=(1280, 800), escala=0.72)
            elif (not feedback) and t >= 37.2:
                lz.panel(610, 620, 1246, 360, radio=18, fill=(36, 20, 28))
                lz.texto((640, 652), "Pausa · misma barra larga, sin feedback", "texto_b", 24, CORAL, "la")
                lz.texto((640, 700), "La respuesta ya no cae. Sin la predicción del nivel 2,", "texto", 22, PAPEL, "la")
                lz.texto((640, 736), "alargar la barra no apaga a la neurona de error.", "texto", 22, PAPEL, "la")
                lz.texto((640, 790), f"Respuesta relativa  {float(resumen['curva_no'][L-1]):.2f}", "dato", 22, CORAL, "la")
                lz.texto((640, 830), f"|error|  {err_u:.3f}", "dato", 22, PAPEL, "la")
            else:
                lz.panel(610, 620, 1246, 360, radio=18)
                estado_txt = "Feedback del nivel 2 activo" if feedback else "Feedback del nivel 2 cortado"
                lz.texto((640, 668), estado_txt, "texto_b", 24, CIAN if feedback else CORAL, "la")
                lz.texto((640, 716), "La curva se construye con la respuesta de la neurona de error mientras crece la barra.", "texto", 20, GRIS, "la")
                lz.texto((640, 760), f"barra {L:02d} px    respuesta relativa  {float((resumen['curva_fb'] if feedback else resumen['curva_no'])[L-1]):.2f}", "dato", 20, PAPEL, "la")
        else:
            lz.panel(64, 180, 860, 760, radio=22)
            lz.panel(996, 180, 860, 760, radio=22)
            lz.texto((494, 220), "Con feedback del nivel 2", "titulo", 28, CIAN, "mm")
            lz.texto((1426, 220), "Sin feedback del nivel 2", "titulo", 28, CORAL, "mm")
            dibujar_curva(lz, 110, 280, 760, 420, resumen["curva_fb"], 26, CIAN, "Respuesta relativa")
            dibujar_curva(lz, 1042, 280, 760, 420, resumen["curva_no"], 26, CORAL, "Respuesta relativa")
            lz.texto((494, 760), f"L5  {resumen['curva_fb'][4]:.2f}     L26  {resumen['curva_fb'][-1]:.2f}", "dato", 22, PAPEL, "mm")
            lz.texto((1426, 760), f"L5  {resumen['curva_no'][4]:.2f}     L26  {resumen['curva_no'][-1]:.2f}", "dato", 22, PAPEL, "mm")
            lz.texto((494, 820), "La curva baja: end-stopping", "texto", 22, GRIS, "mm")
            lz.texto((1426, 820), "La curva se queda alta", "texto", 22, GRIS, "mm")
            lz.texto((960, 920), "Pausa final · las dos curvas, lado a lado", "texto", 22, PAPEL, "mm")

        pie(lz, CITA)
        barra_tiempo(lz, t, DUR)
        return lz.rgb()

    return dibuja


def main():
    parser = argparse.ArgumentParser(description="Rao y Ballard (1999) · EP09")
    parser.add_argument("--salida", default=os.path.join(AQUI, "salida", "ep09_sim01_rao_ballard_1080p.mp4"))
    parser.add_argument("--fotograma", type=float, default=None, help="Si se indica, guarda un PNG en ese segundo")
    args = parser.parse_args()
    datos = preparar()
    dibuja = hacer_dibujo(datos)
    if args.fotograma is not None:
        ruta = os.path.splitext(args.salida)[0] + f"_t{args.fotograma:.1f}.png"
        dibuja(args.fotograma).save(ruta)
        print(ruta)
        return
    render(args.salida, DUR, dibuja, FPS)


if __name__ == "__main__":
    main()
