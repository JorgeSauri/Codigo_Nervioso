"""Réplica del modelo jerárquico de Rao y Ballard (1999).

Nature Neuroscience 2(1), 79–87. doi:10.1038/4580

Arquitectura del artículo (Methods, simulaciones de endstopping):
- 3 módulos de nivel 1, cada uno con 32 neuronas y un parche 16×16
- parches solapados con desplazamiento horizontal de 5 px → campo 16×26
- 1 módulo de nivel 2 con 128 neuronas
- modelo generativo lineal, prior gaussiano
- k1=0.5, σ²=1, σ_td²=10, α=1 (nivel 1) y 0.05 (nivel 2), λ=0.02

Las imágenes naturales se generan con semilla fija: no hace falta descargar nada.
"""
from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
from scipy.ndimage import gaussian_filter

AQUI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(AQUI, "salida", "rao_ballard_pesos.npz")
PESOS_DATOS = os.path.join(AQUI, "datos", "rao_ballard_pesos.npz")

# Recorte fijo de la escena 2: la neurona de error muestra la curva de la Fig. 5.
FONDO_IMAGEN = 1
FONDO_Y = 90
FONDO_X = 40

# Parámetros publicados en Rao y Ballard (1999), sección Simulations.
K1 = 0.5
SIGMA2 = 1.0
SIGMA2_TD = 10.0
ALPHA_L1 = 1.0
ALPHA_L2 = 0.05
LAMBDA = 0.02
N_L1 = 32
N_L2 = 128
PARCHE = 16
ANCHO_L2 = 26  # 16 + 5 + 5
DESPLAZAMIENTO = 5
SEMILLA = 1999


def _rng(semilla=SEMILLA):
    return np.random.default_rng(semilla)


def imagen_natural(alto, ancho, semilla, estilo):
    """Imagen en escala de grises con estadística de escena natural (1/f + contornos largos).

    Las cinco semillas y los cinco estilos son fijos: la misma llamada produce
    siempre los mismos píxeles, sin descargar fotografías.
    """
    rng = _rng(semilla)
    fy = np.fft.fftfreq(alto)[:, None]
    fx = np.fft.fftfreq(ancho)[None, :]
    radio = np.sqrt(fy * fy + fx * fx)
    radio[0, 0] = 1.0
    espectro = (rng.normal(size=(alto, ancho)) + 1j * rng.normal(size=(alto, ancho))) / (radio ** 1.15)
    base = np.fft.ifft2(espectro).real
    base = (base - base.mean()) / (base.std() + 1e-8)

    yy, xx = np.mgrid[0:alto, 0:ancho]
    campo = 0.42 * base
    # Orientación dominante de cada escena: troncos, estratos, diagonal, horizonte, madera.
    orient = [np.pi / 2, 0.0, np.pi / 4, 0.12, np.pi / 2 + 0.28][estilo]
    n_trazos = 46 if estilo != 3 else 28
    for _ in range(n_trazos):
        x0 = rng.uniform(0, ancho)
        y0 = rng.uniform(0, alto)
        largo = rng.uniform(48, 150)
        grosor = rng.uniform(1.1, 3.0)
        ang = orient + rng.normal(0, 0.16)
        xr = (xx - x0) * np.cos(ang) + (yy - y0) * np.sin(ang)
        yr = -(xx - x0) * np.sin(ang) + (yy - y0) * np.cos(ang)
        signo = rng.choice([-1.0, 1.0])
        campo += signo * 0.95 * np.exp(-0.5 * (yr / grosor) ** 2) * (np.abs(xr) < largo / 2)
    if estilo == 3:
        horizonte = int(alto * 0.48)
        campo[:horizonte] *= 0.72
        campo[horizonte:] += 0.18 * np.sin(xx[horizonte:] / 10.0)

    campo = gaussian_filter(campo, 0.55)
    campo = (campo - campo.min()) / (campo.max() - campo.min() + 1e-8)
    return campo.astype(np.float64)


def cinco_imagenes(lado=256):
    return [imagen_natural(lado, lado, SEMILLA + 17 * i, i) for i in range(5)]


def dog(imagen, sigma_c=1.0, sigma_s=1.8):
    """Diferencia de gaussianas centro-entorno, como el preprocesado LGN del artículo."""
    return gaussian_filter(imagen, sigma_c) - gaussian_filter(imagen, sigma_s)


def mascara_gaussiana(n=PARCHE, sigma=5.0):
    y, x = np.mgrid[0:n, 0:n]
    c = (n - 1) / 2.0
    m = np.exp(-((x - c) ** 2 + (y - c) ** 2) / (2.0 * sigma ** 2))
    return m / m.max()


MASCARA = mascara_gaussiana()


def extraer_tripletas(imagen_dog, rng):
    alto, ancho = imagen_dog.shape
    y0 = int(rng.integers(0, alto - PARCHE))
    x0 = int(rng.integers(0, ancho - ANCHO_L2))
    region = imagen_dog[y0 : y0 + PARCHE, x0 : x0 + ANCHO_L2]
    parches = []
    for k in range(3):
        p = region[:, k * DESPLAZAMIENTO : k * DESPLAZAMIENTO + PARCHE] * MASCARA
        v = p.reshape(-1)
        v = (v - v.mean()) * 8.0
        parches.append(v)
    return np.stack(parches, axis=0), region


def barra_en_fondo(fondo, longitud, contraste=-0.85, grosor=2):
    """Barra horizontal oscura centrada sobre un recorte natural 16×26."""
    img = fondo.copy()
    cy, cx = PARCHE // 2, ANCHO_L2 // 2
    mitad = max(1, int(round(longitud)))
    x1 = max(0, cx - mitad // 2)
    x2 = min(ANCHO_L2, x1 + mitad)
    y1 = max(0, cy - grosor // 2)
    y2 = min(PARCHE, y1 + grosor)
    # Barra oscura, pero no un hueco negro: se sigue leyendo el fondo natural.
    img[y1:y2, x1:x2] = 0.10 + 0.22 * img[y1:y2, x1:x2]
    return img


def region_a_entradas(region):
    parches = []
    for k in range(3):
        p = region[:, k * DESPLAZAMIENTO : k * DESPLAZAMIENTO + PARCHE] * MASCARA
        v = p.reshape(-1)
        v = (v - v.mean()) * 8.0
        parches.append(v)
    return np.stack(parches, axis=0)


@dataclass
class Estado:
    r: np.ndarray  # (3, 32)
    rh: np.ndarray  # (128,)
    err0: np.ndarray  # (3, 256)  I - U r
    err1: np.ndarray  # (3, 32)   r - r_td
    pred: np.ndarray  # (3, 256)
    r_td: np.ndarray  # (3, 32)


class RaoBallard1999:
    def __init__(self, semilla=SEMILLA):
        rng = _rng(semilla)
        self.U = [rng.normal(0, 0.08, size=(PARCHE * PARCHE, N_L1)) for _ in range(3)]
        self.Uh = rng.normal(0, 0.08, size=(3 * N_L1, N_L2))
        self.k2 = 1.0
        self._normalizar()

    def _normalizar(self):
        for i in range(3):
            n = np.linalg.norm(self.U[i], axis=0, keepdims=True) + 1e-8
            self.U[i] = self.U[i] / n
        n = np.linalg.norm(self.Uh, axis=0, keepdims=True) + 1e-8
        self.Uh = self.Uh / n

    def inferir(self, entradas, feedback=True, pasos=60, dt=0.12):
        r = np.stack([entradas[i] @ self.U[i] for i in range(3)], axis=0)
        rh = self.Uh.T @ r.reshape(-1)
        inv_s = 1.0 / SIGMA2
        inv_td = 1.0 / SIGMA2_TD
        for _ in range(pasos):
            pred = np.stack([self.U[i] @ r[i] for i in range(3)], axis=0)
            err0 = entradas - pred
            r_td_vec = self.Uh @ rh
            r_td = r_td_vec.reshape(3, N_L1)
            err1 = r - r_td
            for i in range(3):
                # g(r) = α Σ r²  →  g'(r) = 2 α r;  (k1/2) g'(r) = k1 α r
                dr = inv_s * (err0[i] @ self.U[i]) - ALPHA_L1 * r[i]
                if feedback:
                    dr = dr + inv_td * (r_td[i] - r[i])
                r[i] = r[i] + dt * K1 * dr
            err1_vec = (r - r_td).reshape(-1) if feedback else r.reshape(-1)
            if feedback:
                drh = inv_td * (self.Uh.T @ err1_vec) - ALPHA_L2 * rh
            else:
                # Sin retroalimentación, el nivel 2 sigue estimando r pero no corrige el nivel 1.
                drh = inv_td * (self.Uh.T @ (r.reshape(-1) - r_td_vec)) - ALPHA_L2 * rh
            rh = rh + dt * K1 * drh
        pred = np.stack([self.U[i] @ r[i] for i in range(3)], axis=0)
        err0 = entradas - pred
        r_td = (self.Uh @ rh).reshape(3, N_L1)
        err1 = r - r_td if feedback else r.copy()
        return Estado(r=r, rh=rh, err0=err0, err1=err1, pred=pred, r_td=r_td)

    def aprender(self, entradas, estado):
        inv_s = 1.0 / SIGMA2
        inv_td = 1.0 / SIGMA2_TD
        for i in range(3):
            dU = inv_s * np.outer(estado.err0[i], estado.r[i]) - LAMBDA * self.U[i]
            self.U[i] = self.U[i] + self.k2 * dU
        err1 = (estado.r - estado.r_td).reshape(-1)
        dUh = inv_td * np.outer(err1, estado.rh) - LAMBDA * self.Uh
        self.Uh = self.Uh + self.k2 * dUh
        self._normalizar()

    def guardar(self, ruta=CACHE):
        os.makedirs(os.path.dirname(ruta), exist_ok=True)
        np.savez_compressed(ruta, U0=self.U[0], U1=self.U[1], U2=self.U[2], Uh=self.Uh, k2=self.k2)

    def cargar(self, ruta=CACHE):
        z = np.load(ruta)
        self.U = [z["U0"], z["U1"], z["U2"]]
        self.Uh = z["Uh"]
        self.k2 = float(z["k2"])


def entrenar(n_iter=4500, verbose=True, guardar=True):
    imagenes = [dog(im) for im in cinco_imagenes()]
    modelo = RaoBallard1999()
    rng = _rng(SEMILLA + 3)
    errores = []
    for t in range(n_iter):
        img = imagenes[int(rng.integers(0, 5))]
        entradas, _ = extraer_tripletas(img, rng)
        estado = modelo.inferir(entradas, feedback=True, pasos=50, dt=0.12)
        modelo.aprender(entradas, estado)
        errores.append(float(np.mean(estado.err0 ** 2)))
        if (t + 1) % 40 == 0:
            modelo.k2 /= 1.015
        if verbose and (t + 1) % 500 == 0:
            print(f"  iter {t+1}/{n_iter}  mse={np.mean(errores[-500:]):.4f}  k2={modelo.k2:.3f}")
    if guardar:
        modelo.guardar()
    return modelo, imagenes, errores


def fondo_endstopping():
    """Recorte 16×26 reproducible sobre el que se mide la curva de end-stopping."""
    im = cinco_imagenes()[FONDO_IMAGEN]
    return im[FONDO_Y : FONDO_Y + PARCHE, FONDO_X : FONDO_X + ANCHO_L2]


def cargar_o_entrenar(n_iter=4500, forzar=False):
    modelo = RaoBallard1999()
    imagenes = [dog(im) for im in cinco_imagenes()]
    if not forzar:
        for ruta in (CACHE, PESOS_DATOS):
            if os.path.isfile(ruta):
                modelo.cargar(ruta)
                return modelo, imagenes
    modelo, imagenes, _ = entrenar(n_iter=n_iter)
    return modelo, imagenes


def curva_endstopping(modelo, fondo, feedback=True, longitudes=None):
    if longitudes is None:
        longitudes = np.arange(1, 27)
    respuestas = []
    errores_medios = []
    estados = []
    for L in longitudes:
        region = barra_en_fondo(fondo, int(L))
        region = dog(region)
        entradas = region_a_entradas(region)
        est = modelo.inferir(entradas, feedback=feedback, pasos=70, dt=0.12)
        # Neuronas detectoras de error del módulo central (Fig. 3 y Fig. 5).
        resp = np.abs(est.err1[1])
        respuestas.append(resp)
        errores_medios.append(float(np.mean(resp)))
        estados.append(est)
    respuestas = np.stack(respuestas, axis=0)  # (nL, 32)
    return longitudes, respuestas, np.array(errores_medios), estados


def indice_endstopping(curva):
    """(pico − meseta) / pico × 100, meseta = media para longitudes > 18 px (artículo)."""
    pico = float(np.max(curva))
    if pico < 1e-9:
        return 0.0
    meseta = float(np.mean(curva[18:])) if len(curva) > 18 else float(curva[-1])
    return max(0.0, (pico - meseta) / pico * 100.0)


def resumen_endstopping(modelo, fondo):
    longitudes, resp_fb, err_fb, _ = curva_endstopping(modelo, fondo, feedback=True)
    _, resp_no, err_no, _ = curva_endstopping(modelo, fondo, feedback=False)
    grados_fb = np.array([indice_endstopping(resp_fb[:, j]) for j in range(N_L1)])
    grados_no = np.array([indice_endstopping(resp_no[:, j]) for j in range(N_L1)])
    # Unidad de la Fig. 5: pico temprano, caída con feedback y meseta alta sin feedback.
    puntajes = []
    for j in range(N_L1):
        cf = resp_fb[:, j] / (resp_fb[:, j].max() + 1e-9)
        cn = resp_no[:, j] / (resp_no[:, j].max() + 1e-9)
        pico = int(np.argmax(cf))
        temprano = 1.0 if pico <= 10 else 0.35
        puntajes.append(temprano * ((cf[:8].max() - cf[18:].mean()) + 0.75 * (cn[18:].mean() - 0.45)))
    j = int(np.argmax(puntajes))
    curva_fb = resp_fb[:, j]
    curva_no = resp_no[:, j]
    curva_fb_n = curva_fb / (curva_fb.max() + 1e-9)
    curva_no_n = curva_no / (curva_no.max() + 1e-9)
    return {
        "longitudes": longitudes,
        "unidad": j,
        "curva_fb": curva_fb_n,
        "curva_no": curva_no_n,
        "error_fb": err_fb,
        "error_no": err_no,
        "n_endstop_fb": int(np.sum(grados_fb > 50.0)),
        "n_endstop_no": int(np.sum(grados_no > 50.0)),
        "grado_fb": grados_fb,
        "grado_no": grados_no,
        "resp_fb": resp_fb,
        "resp_no": resp_no,
    }


if __name__ == "__main__":
    print("Entrenando Rao y Ballard (1999)…")
    modelo, imagenes, errores = entrenar(n_iter=4500)
    fondo = fondo_endstopping()
    resumen = resumen_endstopping(modelo, fondo)
    print("unidad", resumen["unidad"])
    print("endstopped feedback", resumen["n_endstop_fb"], "/ 32")
    print("endstopped sin feedback", resumen["n_endstop_no"], "/ 32")
    print("curva fb", np.round(resumen["curva_fb"], 3))
    print("curva no", np.round(resumen["curva_no"], 3))
    print("error medio fb corto/largo", resumen["error_fb"][2], resumen["error_fb"][-1])
