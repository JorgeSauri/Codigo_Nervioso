# 02 · DeepDream y pareidolia

DeepDream con **GoogLeNet** (`torchvision`, pesos IMAGENET1K_V1) y visualización de canal (estilo Olah/Distill) para `dd_07`.

## Precompute

```bash
python precompute/deepdream.py
```

Salida: `precompute/out/meta.json`, `manifest.json`, `frames/*.png`, `input_preview.jpg`.

## Web

Escenas `dd_00`–`dd_07` · `?scene=dd_03_iteraciones&capture=1`

## Licencias

- Pesos GoogLeNet: BSD-style (torchvision / PyTorch)
- Foto: *Still life with seven apples* — Paul Cézanne, Wikimedia Commons (dominio público), copia en `../assets/cc/`