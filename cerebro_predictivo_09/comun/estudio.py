"""Lienzo 1920×1080 del episodio 9: paleta coral/cian, tipografía y escritor MP4. CC0."""
from __future__ import annotations

import math
import os
import subprocess

import cairocffi as cairo
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1920, 1080, 30

NAVY = (7, 11, 22)
NAVY2 = (14, 20, 38)
PANEL = (16, 24, 42)
CORAL = (255, 107, 107)
CORAL_H = (255, 90, 95)
CIAN = (0, 229, 255)
CIAN_H = (34, 211, 238)
PAPEL = (244, 247, 251)
GRIS = (154, 164, 184)
GRIS2 = (92, 104, 128)
LINEA = (42, 54, 82)

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, "..", "fonts")
_CACHE = {}


def fuente(tipo, tam):
    clave = (tipo, tam)
    if clave not in _CACHE:
        archivo = {
            "titulo": "SpaceGrotesk-Bold.ttf",
            "texto": "Inter-Medium.ttf",
            "texto_b": "Inter-Bold.ttf",
            "dato": "JetBrainsMono-SemiBold.ttf",
        }[tipo]
        _CACHE[clave] = ImageFont.truetype(os.path.join(FUENTES, archivo), tam)
    return _CACHE[clave]


def suave(x):
    x = 0.0 if x < 0 else 1.0 if x > 1 else float(x)
    return x * x * (3.0 - 2.0 * x)


def tramo(t, a, b):
    if b <= a:
        return 1.0 if t >= a else 0.0
    return suave((t - a) / (b - a))


def mezcla(c1, c2, t):
    t = 0.0 if t < 0 else 1.0 if t > 1 else float(t)
    return tuple(int(a + (b - a) * t) for a, b in zip(c1, c2))


def rgba(color, a=1.0):
    return (color[0] / 255, color[1] / 255, color[2] / 255, a)


class Lienzo:
    def __init__(self):
        self.surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        self.ctx = cairo.Context(self.surf)
        self._fondo()
        self.im = None
        self.draw = None
        self._textos = []
        self._imagenes_pil = []

    def _fondo(self):
        ctx = self.ctx
        g = cairo.RadialGradient(W * 0.5, H * 0.42, 80, W * 0.5, H * 0.5, 980)
        g.add_color_stop_rgb(0, 16 / 255, 24 / 255, 46 / 255)
        g.add_color_stop_rgb(1, 6 / 255, 9 / 255, 18 / 255)
        ctx.set_source(g)
        ctx.paint()
        ctx.set_source_rgba(1, 1, 1, 0.025)
        ctx.set_line_width(1)
        for x in range(0, W, 80):
            ctx.move_to(x + 0.5, 0)
            ctx.line_to(x + 0.5, H)
        for y in range(0, H, 80):
            ctx.move_to(0, y + 0.5)
            ctx.line_to(W, y + 0.5)
        ctx.stroke()

    def panel(self, x, y, w, h, radio=22, fill=PANEL, borde=LINEA, alpha=0.92):
        ctx = self.ctx
        self._redondeado(x, y, w, h, radio)
        ctx.set_source_rgba(fill[0] / 255, fill[1] / 255, fill[2] / 255, alpha)
        ctx.fill_preserve()
        ctx.set_source_rgba(borde[0] / 255, borde[1] / 255, borde[2] / 255, 0.9)
        ctx.set_line_width(1.4)
        ctx.stroke()

    def _redondeado(self, x, y, w, h, r):
        ctx = self.ctx
        ctx.new_path()
        ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
        ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
        ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
        ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
        ctx.close_path()

    def linea(self, a, b, color, ancho=2.0, alpha=1.0):
        ctx = self.ctx
        ctx.set_source_rgba(*rgba(color, alpha))
        ctx.set_line_width(ancho)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(*a)
        ctx.line_to(*b)
        ctx.stroke()

    def flecha(self, a, b, color, ancho=3.0, alpha=1.0, punta=14):
        self.linea(a, b, color, ancho, alpha)
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        ctx = self.ctx
        ctx.set_source_rgba(*rgba(color, alpha))
        ctx.move_to(*b)
        ctx.line_to(b[0] - punta * math.cos(ang - 0.42), b[1] - punta * math.sin(ang - 0.42))
        ctx.line_to(b[0] - punta * math.cos(ang + 0.42), b[1] - punta * math.sin(ang + 0.42))
        ctx.close_path()
        ctx.fill()

    def circulo(self, c, r, color, alpha=1.0, relleno=True, ancho=2.0):
        ctx = self.ctx
        ctx.set_source_rgba(*rgba(color, alpha))
        ctx.arc(c[0], c[1], r, 0, 2 * math.pi)
        if relleno:
            ctx.fill()
        else:
            ctx.set_line_width(ancho)
            ctx.stroke()

    def rect(self, x, y, w, h, color, alpha=1.0):
        ctx = self.ctx
        ctx.set_source_rgba(*rgba(color, alpha))
        ctx.rectangle(x, y, w, h)
        ctx.fill()

    def poligono(self, pts, color, alpha=1.0):
        ctx = self.ctx
        ctx.set_source_rgba(*rgba(color, alpha))
        ctx.move_to(*pts[0])
        for p in pts[1:]:
            ctx.line_to(*p)
        ctx.close_path()
        ctx.fill()

    def imagen(self, arr, x, y, escala=1, nearest=True):
        """Pinta un array 2D [0,1] o RGB float/uint8 sobre el lienzo cairo."""
        a = np.asarray(arr)
        if a.ndim == 2:
            v = np.clip(a, 0, 1)
            rgb = np.dstack([v, v, v])
        else:
            rgb = a.astype(np.float64)
            if rgb.max() > 1.5:
                rgb = rgb / 255.0
            rgb = np.clip(rgb, 0, 1)
        im = Image.fromarray((rgb * 255).astype(np.uint8), "RGB")
        if escala != 1:
            resample = Image.Resampling.NEAREST if nearest else Image.Resampling.BICUBIC
            im = im.resize((max(1, int(im.width * escala)), max(1, int(im.height * escala))), resample)
        rgba = im.convert("RGBA")
        datos = np.array(rgba)
        # cairo ARGB32 en little-endian espera BGRA
        bgra = np.ascontiguousarray(datos[:, :, [2, 1, 0, 3]])
        alto, ancho = bgra.shape[:2]
        stride = cairo.ImageSurface.format_stride_for_width(cairo.FORMAT_ARGB32, ancho)
        lienzo = np.zeros((alto, stride // 4, 4), dtype=np.uint8)
        lienzo[:, :ancho, :] = bgra
        surf = cairo.ImageSurface.create_for_data(lienzo, cairo.FORMAT_ARGB32, ancho, alto, stride)
        self.ctx.set_source_surface(surf, int(x), int(y))
        self.ctx.paint()
        self._keepalive = getattr(self, "_keepalive", [])
        self._keepalive.append((lienzo, surf))

    def _asegurar_pil(self):
        if self.im is None:
            self.surf.flush()
            buf = np.ndarray(shape=(H, W, 4), dtype=np.uint8, buffer=self.surf.get_data())
            rgba_im = buf[:, :, [2, 1, 0, 3]].copy()
            self.im = Image.fromarray(rgba_im, "RGBA").convert("RGB")
            self.draw = ImageDraw.Draw(self.im)

    def texto(self, xy, s, tipo="texto", tam=28, color=PAPEL, ancla="la"):
        self._textos.append((xy, s, tipo, tam, color, ancla))

    def glow_punto(self, c, r, color, alpha=0.55):
        self._asegurar_pil()
        capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(capa)
        x, y = c
        d.ellipse((x - r, y - r, x + r, y + r), fill=color + (int(255 * alpha),))
        capa = capa.filter(ImageFilter.GaussianBlur(radius=max(2, r * 0.45)))
        self.im = Image.alpha_composite(self.im.convert("RGBA"), capa).convert("RGB")
        self.draw = ImageDraw.Draw(self.im)

    def rgb(self):
        self._asegurar_pil()
        for xy, s, tipo, tam, color, ancla in self._textos:
            self.draw.text(xy, s, font=fuente(tipo, tam), fill=color, anchor=ancla)
        self._textos = []
        return self.im


def cabecera(lz, fase, titulo, subtitulo=""):
    lz.texto((64, 42), "EP09  ·  CEREBRO PREDICTIVO", "dato", 18, CIAN, "la")
    lz.texto((64, 78), titulo, "titulo", 40, PAPEL, "la")
    if subtitulo:
        lz.texto((64, 124), subtitulo, "texto", 22, GRIS, "la")
    lz.panel(W - 280, 40, 216, 46, radio=16, fill=(20, 30, 52))
    lz.texto((W - 172, 63), fase, "dato", 18, CORAL, "mm")


def pie(lz, cita):
    lz.texto((W - 56, H - 36), cita, "texto", 18, GRIS2, "rd")
    lz.texto((64, H - 36), "Código Nervioso", "texto", 18, GRIS2, "ld")


def barra_tiempo(lz, t, dur):
    lz.rect(64, H - 58, W - 128, 3, LINEA, 1)
    lz.rect(64, H - 58, (W - 128) * min(1, t / dur), 3, CIAN, 0.9)


class Video:
    def __init__(self, ruta, fps=FPS):
        os.makedirs(os.path.dirname(os.path.abspath(ruta)) or ".", exist_ok=True)
        self.ruta = ruta
        self.fps = fps
        self.p = subprocess.Popen(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                "-r", str(fps), "-i", "-",
                "-c:v", "libx264", "-preset", "medium", "-crf", "17",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart", ruta,
            ],
            stdin=subprocess.PIPE,
        )
        self.n = 0

    def cuadro(self, im):
        if not isinstance(im, np.ndarray):
            im = np.asarray(im.convert("RGB"))
        self.p.stdin.write(im.tobytes())
        self.n += 1

    def cierra(self):
        self.p.stdin.close()
        rc = self.p.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg falló al escribir {self.ruta}")
        return self.n


def render(ruta, dur, dibuja, fps=FPS):
    video = Video(ruta, fps)
    n = int(round(dur * fps))
    for i in range(n):
        t = i / fps
        im = dibuja(t)
        if not isinstance(im, Image.Image):
            im = Image.fromarray(im)
        k = min(1.0, t / 0.45, (dur - t) / 0.55)
        if k < 1:
            im = Image.blend(Image.new("RGB", (W, H), NAVY), im.convert("RGB"), max(0.0, k))
        video.cuadro(im)
        if i % 90 == 0:
            print(f"  {os.path.basename(ruta)}  {i}/{n}", flush=True)
    video.cierra()
    print("OK", ruta, n, "cuadros", f"{n / fps:.1f}s")
    return ruta


def mapa_divergente(v):
    """Azul-cian / negro / coral para pesos y errores con signo."""
    v = np.clip(v, -1, 1)
    out = np.zeros(v.shape + (3,), dtype=np.float64)
    pos = np.clip(v, 0, 1)
    neg = np.clip(-v, 0, 1)
    out[..., 0] = 0.08 + 0.92 * pos
    out[..., 1] = 0.10 + 0.55 * pos + 0.80 * neg
    out[..., 2] = 0.14 + 0.86 * neg
    return out
