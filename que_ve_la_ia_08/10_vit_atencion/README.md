# 10 · ViT y atención

Inferencia con `google/vit-base-patch16-224`; mapas de atención para las escenas.

## Precompute

```bash
python precompute/vit_infer.py
```

Salida: `precompute/out/vit.json`, `precompute/out/vit_layers.json`

## Web

`?scene=vit_01_parches&capture=1` · carga JSON desde `../precompute/out/`.