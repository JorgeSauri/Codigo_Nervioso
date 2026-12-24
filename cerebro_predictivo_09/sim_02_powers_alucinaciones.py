#!/usr/bin/env python3
"""Simulador 2 · demostración cualitativa inspirada en Powers, Mathys y Corlett (2017).

No es una réplica clínica. Dos observadores bayesianos, con el mismo oído y distinto
peso del prior, ven el tablero sin tono. El de prior alto reporta el tono ausente
con más frecuencia y más confianza.

Science 357(6351), 596–600. doi:10.1126/science.aan3458
"""
from __future__ import annotations

import argparse
import json
import os

import numpy as np
from PIL import Image

from comun.estudio import (
    CIAN, CORAL, FPS, GRIS, PAPEL,
    Lienzo, barra_tiempo, cabecera, pie, render, tramo,
)

AQUI = os.path.dirname(os.path.abspath(__file__))
DUR = 42.0
CITA = "Demostración cualitativa del mecanismo (no réplica clínica)"
SEMILLA = 2017
PI = 0.80          # prior P(tono | tablero) tras el condicionamiento
NU_BAJO = 0.28
NU_ALTO = 2.15
MU_TONO = 2.35
N_SILENCIO = 120


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def posterior(x, pi, nu):
    """Posterior de tono con prior templado por el peso nu (Powers et al., parámetro ν)."""
    log_lr = -0.5 * ((x - MU_TONO) ** 2 - x ** 2)
    log_prior = nu * np.log(pi / (1.0 - pi))
    return float(sigmoid(log_lr + log_prior))


def simular():
    rng = np.random.default_rng(SEMILLA)
    # Ensayos en silencio: evidencia débil, centrada en «no hay tono».
    xs = rng.normal(0.05, 0.92, size=N_SILENCIO)
    filas = []
    for x in xs:
        p_bajo = posterior(float(x), PI, NU_BAJO)
        p_alto = posterior(float(x), PI, NU_ALTO)
        filas.append((float(x), p_bajo, p_alto, p_bajo >= 0.5, p_alto >= 0.5))
    bajo_si = np.array([f[3] for f in filas])
    alto_si = np.array([f[4] for f in filas])
    conf_bajo = float(np.mean([f[1] for f in filas if f[3]])) if bajo_si.any() else 0.0
    conf_alto = float(np.mean([f[2] for f in filas if f[4]])) if alto_si.any() else 0.0
    resumen = {
        "n_ensayos_silencio": N_SILENCIO,
        "prior_pi": PI,
        "nu_bajo": NU_BAJO,
        "nu_alto": NU_ALTO,
        "tasa_falsa_prior_bajo": round(float(bajo_si.mean()), 4),
        "tasa_falsa_prior_alto": round(float(alto_si.mean()), 4),
        "confianza_media_si_prior_bajo": round(conf_bajo, 4),
        "confianza_media_si_prior_alto": round(conf_alto, 4),
        "semilla": SEMILLA,
    }
    return filas, resumen


def _espectro_crudo(senal):
    ventana = 128
    salto = 32
    cols = []
    for i in range(0, len(senal) - ventana, salto):
        trozo = senal[i : i + ventana] * np.hanning(ventana)
        cols.append(np.abs(np.fft.rfft(trozo))[:48])
    return np.log1p(np.stack(cols, axis=1))


def _referencia_espectro():
    """Techo fijo: el tono satura la banda de 1 kHz y el ruido solo queda tenue."""
    sr = 4000
    n = 900
    tt = np.arange(n) / sr
    rng = np.random.default_rng(3)
    senal = rng.normal(0, 0.32, size=n) + 1.05 * np.sin(2 * np.pi * 1000 * tt)
    return float(_espectro_crudo(senal).max())


REF_SPEC = _referencia_espectro()


def onda_y_espectro(t, con_tono, rng_seed=3):
    sr = 4000
    n = 900
    tt = np.arange(n) / sr
    rng = np.random.default_rng(rng_seed + int(t * 30))
    # El mismo ruido en los dos casos: la única diferencia visible es el tono.
    ruido = rng.normal(0, 0.32, size=n)
    senal = ruido.copy()
    if con_tono:
        senal = senal + 1.05 * np.sin(2 * np.pi * 1000 * tt)
    piso = 1.55
    spec = np.clip((_espectro_crudo(senal) - piso) / (REF_SPEC - piso + 1e-8), 0, 1)
    # 160 muestras a 4 kHz: el tono de 1 kHz se lee como oscilación, no como ruido.
    onda = senal[:160]
    onda = onda / (np.max(np.abs(onda)) + 1e-8)
    return onda, spec


def umbral_evidencia(pi, nu):
    """Evidencia x donde la posterior cruza 0.5. Un prior más pesado baja el umbral."""
    log_prior = nu * np.log(pi / (1.0 - pi))
    return float((0.5 * MU_TONO ** 2 - log_prior) / MU_TONO)


def ensayos_en_pantalla(filas):
    """Tres ejemplos reales de la simulación, y después el resto en el orden original."""
    def primero(pred):
        for i, f in enumerate(filas):
            if pred(f):
                return i
        raise RuntimeError("la simulación no produjo el tipo de ensayo pedido")

    i_ninguno = primero(lambda f: (not f[3]) and (not f[4]))
    i_solo = primero(lambda f: (not f[3]) and f[4])
    i_ambos = primero(lambda f: f[3] and f[4])
    elegidos = [i_ninguno, i_solo, i_ambos]
    resto = [i for i in range(len(filas)) if i not in elegidos]
    return [filas[i] for i in elegidos + resto]


def tablero(lz, x, y, lado, fase=0.0):
    n = 8
    c = lado / n
    for i in range(n):
        for j in range(n):
            claro = (i + j) % 2 == 0
            col = (232, 236, 242) if claro else (18, 24, 40)
            lz.rect(x + j * c, y + i * c, c + 0.4, c + 0.4, col)


def dibujar_posterior(lz, px, py, w, h, evidencia, p, nu, color, titulo, decision):
    """Verosimilitudes de «sin tono» y «con tono», umbral de este prior y posterior."""
    lz.panel(px, py, w, h, radio=18)
    lz.texto((px + 22, py + 16), titulo, "texto_b", 20, color, "la")
    lz.texto((px + 22, py + 44), f"P(tono | evidencia) = {p:.2f}", "dato", 16, PAPEL, "la")

    x0, x1 = px + 36, px + w - 28
    yb = py + h - 64
    yt = py + 86
    xmin, xmax = -2.6, 4.0

    def sx(v):
        return x0 + (x1 - x0) * (v - xmin) / (xmax - xmin)

    muestras = np.linspace(xmin, xmax, 160)
    like0 = np.exp(-0.5 * muestras ** 2)
    like1 = np.exp(-0.5 * (muestras - MU_TONO) ** 2)
    alto = yb - yt - 8

    def curva(vals, col, alpha):
        pts = [(sx(v), yb - alto * float(a)) for v, a in zip(muestras, vals)]
        for a, b in zip(pts, pts[1:]):
            lz.linea(a, b, col, 2.0, alpha)

    lz.linea((x0, yb), (x1, yb), GRIS, 1.3, 0.65)
    curva(like0, GRIS, 0.85)
    curva(like1, color, 0.95)
    umbral = umbral_evidencia(PI, nu)
    lz.linea((sx(umbral), yt), (sx(umbral), yb), PAPEL, 1.5, 0.7)
    lz.texto((sx(umbral), yb + 14), "umbral", "dato", 12, GRIS, "mm")
    marca = sx(float(np.clip(evidencia, xmin, xmax)))
    lz.linea((marca, yt + 8), (marca, yb), color, 2.2, 0.95)
    lz.texto((x0, yt - 4), "sin tono", "texto", 13, GRIS, "la")
    lz.texto((x1, yt - 4), "con tono", "texto", 13, color, "ra")
    veredicto = "REPORTA TONO" if decision else "NO REPORTA"
    lz.texto((px + w / 2, py + h - 16), veredicto, "texto_b", 16, color if decision else GRIS, "mm")


def hacer_dibujo(filas, resumen):
    def dibuja(t):
        lz = Lienzo()
        if t < 16.5:
            fase, titulo, sub = "FASE A", "Condicionamiento", "Tablero + tono de 1 kHz dentro de ruido blanco"
        elif t < 34.0:
            fase, titulo, sub = "FASE B", "Ensayos en silencio", "El tablero aparece sin tono. Dos priors, la misma evidencia"
        else:
            fase, titulo, sub = "CIERRE", "Detección falsa y confianza", "Prior alto frente a prior bajo, en esta simulación"
        cabecera(lz, fase, titulo, sub)
        lz.texto((960, 148), CITA, "texto", 18, CORAL, "mm")

        if t < 16.5:
            # probabilidad de tono baja por bloques
            bloque = min(5, int(t / 2.6))
            p_tono = [0.92, 0.78, 0.60, 0.42, 0.28, 0.18][bloque]
            ciclo = (t % 2.6) / 2.6
            con_tono = ciclo < p_tono and ciclo < 0.82
            tablero(lz, 80, 200, 280)
            lz.texto((220, 500), "tablero", "texto", 18, GRIS, "mm")
            onda, spec = onda_y_espectro(t, con_tono)
            lz.panel(400, 200, 700, 300, radio=18)
            lz.texto((424, 220), "Forma de onda", "texto", 16, GRIS, "la")
            base = 340
            pts_y = base - onda * 70
            xs = np.linspace(430, 1060, len(onda))
            for i in range(len(onda) - 1):
                lz.linea((xs[i], pts_y[i]), (xs[i + 1], pts_y[i + 1]), CIAN if con_tono else GRIS, 1.6, 0.95)
            lz.panel(400, 520, 700, 280, radio=18)
            lz.texto((424, 540), "Espectrograma · 1 kHz", "texto", 16, GRIS, "la")
            # Frecuencia grave abajo. El recorte cubre 0–1,5 kHz.
            vista = np.flipud(spec)
            calor = np.zeros(vista.shape + (3,))
            calor[..., 0] = 0.05 + 0.88 * vista
            calor[..., 1] = 0.06 + 0.30 * vista
            calor[..., 2] = 0.11 + 0.62 * vista
            alto_px, ancho_px = 190, 620
            im = Image.fromarray((np.clip(calor, 0, 1) * 255).astype(np.uint8), "RGB")
            im = im.resize((ancho_px, alto_px), Image.Resampling.BICUBIC)
            lz.imagen(np.asarray(im) / 255.0, 430, 575, escala=1, nearest=True)
            # bin de 1 kHz: sr 4000, ventana 128 → 31,25 Hz por bin; fila 32 de 48.
            y_khz = 575 + alto_px * (1.0 - 32 / 47)
            lz.linea((430, y_khz), (1050, y_khz), CIAN, 1.2, 0.55)
            lz.texto((1060, y_khz), "1 kHz", "dato", 14, CIAN, "lm")

            lz.panel(1140, 200, 700, 570, radio=20)
            lz.texto((1170, 230), "Proporción de ensayos con tono", "texto_b", 22, PAPEL, "la")
            lz.texto((1170, 290), f"{int(round(p_tono * 100))} %", "dato", 64, CIAN, "la")
            lz.rect(1170, 390, 620, 18, (30, 40, 64))
            lz.rect(1170, 390, 620 * p_tono, 18, CIAN)
            lz.texto((1170, 450), f"Bloque {bloque + 1} de 6", "texto", 20, GRIS, "la")
            estado = "suena el tono" if con_tono else "solo ruido"
            lz.texto((1170, 510), estado, "texto_b", 26, CIAN if con_tono else GRIS, "la")
            lz.texto((1170, 580), "Al principio el tono acompaña casi siempre", "texto", 20, PAPEL, "la")
            lz.texto((1170, 616), "al tablero. Después aparece cada vez menos.", "texto", 20, PAPEL, "la")
            if t > 13.6:
                lz.texto((1170, 690), "Pausa · el prior audiovisual ya está formado.", "texto", 18, GRIS, "la")

        elif t < 34.0:
            # Tres ejemplos con pausa, luego el resto de la misma simulación.
            vistos = ensayos_en_pantalla(filas)
            if t < 20.4:
                idx, pausa = 0, t >= 18.4
            elif t < 25.2:
                idx, pausa = 1, t >= 22.6
            elif t < 28.4:
                idx, pausa = 2, t >= 26.6
            elif t < 31.2:
                idx = min(len(vistos) - 1, 3 + int((t - 28.4) / 0.35))
                pausa = False
            else:
                idx, pausa = min(len(vistos) - 1, 3 + int((31.2 - 28.4) / 0.35)), True
            x, p_bajo, p_alto, d_bajo, d_alto = vistos[idx]
            tablero(lz, 80, 210, 300)
            lz.texto((230, 530), "tablero  ·  sin tono", "texto_b", 20, CORAL, "mm")
            onda, spec = onda_y_espectro(t, False, rng_seed=11)
            lz.panel(80, 570, 300, 180, radio=16)
            xs = np.linspace(100, 360, len(onda))
            base = 660
            for i in range(0, len(onda) - 1, 1):
                lz.linea((xs[i], base - onda[i] * 40), (xs[i + 1], base - onda[i + 1] * 40), GRIS, 1.3, 0.9)
            lz.texto((230, 730), "solo ruido blanco", "texto", 16, GRIS, "mm")

            dibujar_posterior(lz, 430, 200, 680, 340, x, p_bajo, NU_BAJO, CIAN, "Observador · prior bajo", d_bajo)
            dibujar_posterior(lz, 1140, 200, 700, 340, x, p_alto, NU_ALTO, CORAL, "Observador · prior alto", d_alto)
            lz.texto((770, 560), f"evidencia sensorial  x = {x:.2f}", "dato", 18, PAPEL, "mm")
            lz.texto((770, 596), "La misma x entra a los dos. Cambia el peso del prior.", "texto", 18, GRIS, "mm")

            hasta = vistos[: idx + 1]
            tasa_b = np.mean([f[3] for f in hasta])
            tasa_a = np.mean([f[4] for f in hasta])
            lz.panel(430, 640, 1410, 250, radio=18)
            lz.texto((460, 668), f"Ensayo en silencio  {idx + 1}", "texto_b", 22, PAPEL, "la")
            lz.texto((460, 720), f"Prior bajo · falsas alarmas  {tasa_b * 100:.0f} %", "dato", 22, CIAN, "la")
            lz.texto((460, 764), f"Prior alto · falsas alarmas  {tasa_a * 100:.0f} %", "dato", 22, CORAL, "la")
            lz.texto((1100, 720), "Prior bajo: pesa más el oído.", "texto", 20, CIAN, "la")
            lz.texto((1100, 764), "Prior alto: el tablero empuja a oír el tono.", "texto", 20, CORAL, "la")
            if pausa and idx == 0:
                lz.texto((1100, 820), "Pausa · evidencia baja: ninguno reporta el tono.", "texto", 18, GRIS, "la")
            elif pausa and idx == 1:
                lz.texto((1100, 820), "Pausa · solo el prior alto reporta el tono ausente.", "texto", 18, CORAL, "la")
            elif pausa and idx == 2:
                lz.texto((1100, 820), "Pausa · con evidencia fuerte, los dos cruzan el umbral.", "texto", 18, GRIS, "la")
            elif pausa:
                lz.texto((1100, 820), "Pausa · el de prior alto cruza el umbral más veces.", "texto", 18, GRIS, "la")

        else:
            lz.panel(80, 200, 840, 680, radio=22)
            lz.panel(1000, 200, 840, 680, radio=22)
            lz.texto((500, 250), "Prior bajo", "titulo", 32, CIAN, "mm")
            lz.texto((1420, 250), "Prior alto", "titulo", 32, CORAL, "mm")
            lz.texto((500, 360), f"{resumen['tasa_falsa_prior_bajo'] * 100:.1f} %", "dato", 72, CIAN, "mm")
            lz.texto((1420, 360), f"{resumen['tasa_falsa_prior_alto'] * 100:.1f} %", "dato", 72, CORAL, "mm")
            lz.texto((500, 430), "detección falsa en silencio", "texto", 22, GRIS, "mm")
            lz.texto((1420, 430), "detección falsa en silencio", "texto", 22, GRIS, "mm")
            lz.texto((500, 540), f"confianza media  {resumen['confianza_media_si_prior_bajo']:.2f}", "dato", 26, PAPEL, "mm")
            lz.texto((1420, 540), f"confianza media  {resumen['confianza_media_si_prior_alto']:.2f}", "dato", 26, PAPEL, "mm")
            lz.texto((500, 620), f"ν = {NU_BAJO:.2f}", "dato", 22, CIAN, "mm")
            lz.texto((1420, 620), f"ν = {NU_ALTO:.2f}", "dato", 22, CORAL, "mm")
            lz.texto((500, 700), f"{N_SILENCIO} ensayos · semilla {SEMILLA}", "texto", 18, GRIS, "mm")
            lz.texto((1420, 700), f"{N_SILENCIO} ensayos · semilla {SEMILLA}", "texto", 18, GRIS, "mm")
            lz.texto((960, 820), "Pausa final · mismos ensayos, distinto peso del prior", "texto", 22, PAPEL, "mm")

        pie(lz, "Powers, Mathys y Corlett (2017) · demostración cualitativa")
        barra_tiempo(lz, t, DUR)
        return lz.rgb()

    return dibuja


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--salida", default=os.path.join(AQUI, "salida", "ep09_sim02_powers_alucinaciones_1080p.mp4"))
    parser.add_argument("--fotograma", type=float, default=None)
    args = parser.parse_args()
    filas, resumen = simular()
    os.makedirs(os.path.join(AQUI, "salida"), exist_ok=True)
    with open(os.path.join(AQUI, "salida", "powers_resumen.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, indent=2)
    print(json.dumps(resumen, indent=2, ensure_ascii=False))
    dibuja = hacer_dibujo(filas, resumen)
    if args.fotograma is not None:
        ruta = os.path.splitext(args.salida)[0] + f"_t{args.fotograma:.1f}.png"
        dibuja(args.fotograma).save(ruta)
        print(ruta)
        return
    render(args.salida, DUR, dibuja, FPS)


if __name__ == "__main__":
    main()
