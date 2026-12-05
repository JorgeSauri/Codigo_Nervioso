# 11 · CLIP foto y frases

Embeddings con `openai/clip-vit-base-patch32` sobre figuritas del episodio.

## Precompute

```bash
python precompute/clip_infer.py
```

Salida: `precompute/out/clip.json`

## Web

Escenas `clip_01`–`clip_04`; requiere `precompute/out/clip.json` vía `fetch`.