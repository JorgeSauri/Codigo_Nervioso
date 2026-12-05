# 07 · Neocognitron (1980)

Capas S/C reducidas entrenadas en trazos sintéticos 19×19.

## Precompute

```bash
python precompute/neo_train.py
```

Salida: `precompute/out/neo.json`

## Web

Servir desde `que_ve_la_ia_08` (HTTP) para `fetch` en modo captura:

```bash
python -m http.server 8765
```

`web/index.html?scene=neo_01_desplazamiento&capture=1`