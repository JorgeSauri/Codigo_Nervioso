# 13 · El ruido cambia la etiqueta (FGSM)

Ataque **FGSM** sobre **ResNet50** (`torchvision` IMAGENET1K_V1) con foto CC.

## Precompute

```bash
python precompute/fgsm.py
```

Salida: `precompute/out/fgsm.json` (imágenes base64: limpia, adversaria, ruido, barrido ε).

## Web

`fgsm_01`–`fgsm_04` · `?scene=fgsm_03_ruido_amplificado&capture=1`

## Licencias

- ResNet50 pesos: BSD-style (torchvision)
- Foto Cézanne: dominio público (Wikimedia) · `../assets/cc/cezanne_still_life.jpg`