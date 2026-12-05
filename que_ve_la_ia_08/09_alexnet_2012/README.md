# 09 · AlexNet 2012

Export conv1, activaciones y predicciones desde **AlexNet** torchvision (`IMAGENET1K_V1`, 64 filtros en conv1).

## Precompute

```bash
python precompute/export_alexnet.py
```

Salida: `precompute/out/conv1_filters.json`, `activations.json`, `input.jpg`, `meta.json`.

## Web

`alx_01`–`alx_06` · parrilla de filtros y activaciones sobre foto.

## Licencias

- AlexNet pesos: BSD-style (torchvision)
- Foto Cézanne: dominio público (Wikimedia) · `../assets/cc/cezanne_still_life.jpg`