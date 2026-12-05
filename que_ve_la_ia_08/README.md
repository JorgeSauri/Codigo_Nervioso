# EP08 · ¿Qué ve la IA?

Simuladores del episodio **«Cómo se inventó (dos veces) el ojo, y qué ve la IA»** (Código Nervioso). Código **CC0 1.0**; pesos y datos de terceros conservan su licencia (véase cada `README.md`).

## Simuladores

| Carpeta | Paper / tipo | Escenas | Prioridad |
| --- | --- | --- | --- |
| `01_gancho_cuatro_redes` | Yang et al. 2024; Kirillov et al. 2023; Carion et al. 2020; AlexNet | `g_*` (13) | P0 |
| `02_deepdream_pareidolia_red` | Mordvintsev, Olah & Tyka 2015; Olah et al. 2017 | `dd_*` (8) | P0 |
| `03_ojo_nilsson_pelger` | Nilsson & Pelger 1994 | `np_*` (11) | P0 |
| `04_retinas_dos_disenos` | Ilustración canal · Nilsson, Johnsen & Warrant 2023 | `ret_*` (9) | P1 |
| `05_celula_simple_compleja` | Modelo inspirado · Hubel & Wiesel 1962 | `hw_*` (6) | P1 |
| `06_perceptron_ajusta` | Rosenblatt 1958 | `per_*` (1) | P2 |
| `07_neocognitron_1980` | Fukushima 1980 (versión reducida) | `neo_*` (2) | P2 |
| `08_lenet5_mnist` | LeCun et al. 1998 | `len_*` (7) | P0 |
| `09_alexnet_2012` | Krizhevsky et al. 2012 | `alx_*` (6) | P0 |
| `10_vit_atencion` | Dosovitskiy et al. 2021 | `vit_*` (3) | P1 |
| `11_clip_foto_y_frases` | Radford et al. 2021 | `clip_*` (4) | P1 |
| `12_sam_un_clic` | Kirillov et al. 2023 | `sam_*` (3) | P1 |
| `13_ruido_cambia_etiqueta` | Goodfellow et al. 2015 (FGSM) | `fgsm_*` (4) | P1 |
| `14_pareidolia_detector` | Experimento original · BlazeFace | `par_*` (3) | P1 |

## Cómo correr un visor

```bash
cd que_ve_la_ia_08
python3 -m http.server 8877
```

Abre por ejemplo:

`http://127.0.0.1:8877/06_perceptron_ajusta/web/index.html?scene=per_01_ajusta_con_datos`

Parámetros: `scene=ID`, `formato=16x9|9x16`, `capture=1` (modo grabación determinista).

## Precomputar

```bash
make precompute
```

(o `make precompute-sim SIM=08_lenet5_mnist`). Los binarios van a `*/precompute/out/` (no se commitean salvo artefactos de desarrollo).

## Captura a MP4

Con el servidor en el puerto 8877:

```bash
make capture
# o una escena:
python3 capture.py --base-url http://127.0.0.1:8877 --sim 06_perceptron_ajusta --scene per_01_ajusta_con_datos
```

Salida: `out/<ID>_16x9.mp4` y copia en `/opt/cursor/artifacts/ep08_<ID>_16x9.mp4`. Las escenas con ★ también generan `9x16`.

## Estructura común

- `common/` — tema, fuentes, `ep08-boot.js`, captura
- `assets/png/` — figuritas de plastilina
- `assets/fonts/` — Space Grotesk, Inter, JetBrains Mono (OFL)
- `assets/cc/` — fotos Wikimedia cacheadas para inferencia

## Video

Pendiente de publicación en el canal.