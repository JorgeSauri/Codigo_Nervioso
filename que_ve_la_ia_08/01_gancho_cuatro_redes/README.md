# 01 · Gancho: cuatro redes

Una foto CC alimenta cuatro modelos reales:

| Red | Modelo |
|-----|--------|
| Filtros / etiqueta | AlexNet `IMAGENET1K_V1` (torchvision) |
| Profundidad | `depth-anything/Depth-Anything-V2-Small-hf` (fallback `Intel/dpt-hybrid-midas`) |
| Segmentación | `facebook/sam-vit-base` |
| Detección | `facebook/detr-resnet-50` |

## Precompute

```bash
python precompute/gancho.py
```

Salida: `precompute/out/gancho.json` (+ `precompute/out/images/`).

## Web

Escenas `g_01`–`g_13` · etiquetas en español desde JSON.

## Licencias

- Torchvision AlexNet: BSD-style
- Depth Anything V2 / DPT: Apache-2.0 (Hugging Face)
- SAM / DETR: Apache-2.0 (Meta / Facebook)
- Fotos: Cézanne y Monet, Wikimedia Commons (dominio público) · `../assets/cc/`