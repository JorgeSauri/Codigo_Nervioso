# 08 · LeNet-5 en MNIST

Reentrenamiento LeNet-5 (~**0.99%** error test) y inferencia en el navegador desde `weights.json`.

## Precompute (ya ejecutado)

```bash
python precompute/train_lenet.py
```

Salida: `precompute/out/weights.json`, `meta.json`, `samples.json`, `digit7_path.json`.

## Web

`len_01`–`len_07` · carga pesos y ejecuta forward en JS.

## Licencias

- MNIST: CC BY-SA 3.0 (descarga vía torchvision)