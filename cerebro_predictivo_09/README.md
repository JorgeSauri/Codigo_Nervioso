# Cerebro predictivo · simuladores del episodio 9

Código del episodio **«Cerebro predictivo: alucinar con control»** del canal [Código Nervioso](https://www.youtube.com/@CodigoNervioso).

Cuatro piezas en Python dibujan, a 1920×1080, modelos y esquemas del episodio. Sirven para volver a grabar las tomas. Los números que salen en pantalla los calcula cada programa; no son mediciones nuevas de corteza.

| Archivo | Qué muestra |
| --- | --- |
| `sim_01_rao_ballard.py` | Réplica del modelo jerárquico de Rao y Ballard (1999). |
| `sim_02_powers_alucinaciones.py` | Demostración cualitativa inspirada en Powers, Mathys y Corlett (2017). |
| `anim_03_keller_raton_bola.py` | Esquema del experimento de Keller, Bonhoeffer y Hübener (2012). |
| `anim_04_prednet_arquitectura.py` | Esquema de PredNet, Lotter, Kreiman y Cox (2017). |

## Qué muestra cada pieza

### 1. Rao y Ballard (1999) · `sim_01_rao_ballard.py`

Modelo de codificación predictiva con tres módulos de nivel 1 (parche 16×16, 32 neuronas cada uno) y un módulo de nivel 2 (128 neuronas). Los parches se solapan 5 px, así que el nivel 2 ve un campo 16×26.

El video dura 46 s y va en tres fases:

- **Fase A.** Cinco escenas naturales generadas con semilla fija, los 32 filtros aprendidos del módulo central y la jerarquía: la predicción baja en coral y el error sube en cian.
- **Fase B.** Una barra crece sobre un recorte natural. En la barra corta el error de la neurona elegida está alto; al alargarse, el nivel 2 predice la continuación y la respuesta cae. La curva se construye en vivo, al estilo de la figura 5 del artículo.
- **Fase C.** Se corta la retroalimentación del nivel 2 y se repite el barrido. Sin esa predicción, la curva de end-stopping desaparece. El cierre compara las dos curvas.

En esta corrida, con los pesos incluidos y el recorte fijo de la escena 2:

| Condición | Respuesta relativa L5 | Respuesta relativa L26 | \|error\| L5 | \|error\| L26 |
| --- | --- | --- | --- | --- |
| Con feedback del nivel 2 | 1.00 | 0.05 | 0.058 | 0.003 |
| Sin feedback del nivel 2 | 0.71 | 0.93 | 0.138 | 0.181 |

Con el índice del artículo, (pico − meseta) / pico > 50 % para longitudes mayores de 18 px, quedan 14 de 32 unidades con feedback y 5 de 32 sin feedback. El artículo reportó 28 de 32 y 5 de 32. Esta réplica usa imágenes naturales procedurales, no las fotografías del trabajo original, y el video se centra en la neurona de error cuya curva sí muestra el efecto. La etiqueta en pantalla dice **modelo computacional**: no es una prueba directa en corteza.

Parámetros publicados que usa el modelo: k1 = 0.5, σ² = 1, σ_td² = 10, α = 1 en el nivel 1 y 0.05 en el nivel 2, λ = 0.02. Antes de la red, cada imagen pasa por una diferencia de gaussianas y por una ventana gaussiana, como el preprocesado del artículo.

### 2. Powers, Mathys y Corlett (2017) · `sim_02_powers_alucinaciones.py`

Demostración cualitativa del mecanismo, **no una réplica clínica**. Dura 42 s.

- **Fase A.** Un tablero se empareja con un tono de 1 kHz dentro de ruido blanco. La proporción de ensayos con tono baja por bloques: 92 %, 78 %, 60 %, 42 %, 28 % y 18 %.
- **Fase B.** El tablero aparece sin tono. Dos observadores bayesianos reciben la misma evidencia sensorial y solo cambia el peso del prior ν. Se ven las verosimilitudes, el umbral de cada prior, la posterior y si cada uno reporta el tono. Los tres primeros ensayos en pantalla son ejemplos reales de esa simulación: evidencia baja, evidencia que solo cruza el prior alto, y evidencia fuerte.
- **Cierre.** Tasas de detección falsa y confianza media de esta simulación.

Parámetros de la demostración: prior π = 0.80, ν bajo = 0.28, ν alto = 2.15, 120 ensayos en silencio, semilla 2017. En esa corrida el prior bajo detecta en falso el 17.5 % y el prior alto el 55.8 %; la confianza media cuando reportan tono es 0.66 y 0.81. Esas cifras salen de este modelo reducido. No reproducen las tasas del experimento con personas.

### 3. Keller, Bonhoeffer y Hübener (2012) · `anim_03_keller_raton_bola.py`

Esquema de 40 s. Un ratón con la cabeza fija corre sobre una bola de poliestireno sostenida por aire, frente a dos pantallas con rejillas verticales. La traza de capa 2/3 de V1 es esquemática: ilustra el promedio descrito en el artículo y no es un registro crudo.

- **Fase 1, bucle cerrado.** La rejilla fluye al ritmo de la carrera. Un frenazo visual de 1 s detiene la vista mientras el ratón sigue. La traza sube. El artículo contó respuesta de mismatch en unas 208 de 1 598 neuronas de capa 2/3 de V1, cerca del 13 %.
- **Fase 2, reproducción pasiva.** El ratón está quieto y mira el mismo frenazo. La traza media no muestra ese pico.
- **Cierre.** Las dos condiciones, lado a lado.

### 4. PredNet · `anim_04_prednet_arquitectura.py`

Esquema de 38 s inspirado en Rao y Ballard (1999) y en Lotter, Kreiman y Cox (2017). Una calle sintética avanza cuadro a cuadro. La pila muestra la representación recurrente R, la predicción Â que baja, el cuadro real A y el error E+ / E− que sube.

Al principio la predicción copia el cuadro anterior. Al final, el movimiento se estima solo con los dos cuadros ya vistos y se aplica al último. En esta escena, el error cuadrático medio pasa de 0.01526 al copiar a 0.00084 al compensar el movimiento, una bajada del 94.5 %. No hay etiquetas humanas. No es el entrenamiento de PredNet: es el diagrama de su paso de predicción y corrección.

## Instalación

Hace falta Python 3, la biblioteca cairo del sistema y ffmpeg para escribir el MP4.

```bash
cd cerebro_predictivo_09
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

En Debian o Ubuntu, cairo suele venir en `python3-cairo` o en el paquete de desarrollo `libcairo2-dev`, según cómo se instale `cairocffi`.

## Uso

Cada programa escribe el MP4 en `salida/` y, al terminar Rao y Ballard o Powers, deja un resumen JSON en esa misma carpeta. `salida/` no se sube al repositorio.

```bash
python3 sim_01_rao_ballard.py
python3 sim_02_powers_alucinaciones.py
python3 anim_03_keller_raton_bola.py
python3 anim_04_prednet_arquitectura.py
```

Para revisar un solo fotograma, sin renderizar el video:

```bash
python3 sim_01_rao_ballard.py --fotograma 26
```

`--salida` cambia la ruta del MP4. `--fotograma` guarda un PNG junto a esa ruta.

La primera ejecución de Rao y Ballard carga los pesos de `datos/rao_ballard_pesos.npz`. Si no están, entrena 4500 iteraciones sobre las cinco escenas procedurales y guarda el resultado. Las imágenes, el entrenamiento y las curvas son deterministas con la semilla 1999.

No hay controles en vivo: cada pieza es una toma con fases y pausas ya marcadas. Los parámetros están en la cabecera de cada archivo (`DUR`, semillas, `NU_BAJO`, `NU_ALTO`, longitudes de la barra).

## Referencias

- Rao, R. P. N. y Ballard, D. H. (1999). Predictive coding in the visual cortex: a functional interpretation of some extra-classical receptive-field effects. *Nature Neuroscience*, 2(1), 79–87. https://doi.org/10.1038/4580
- Powers, A. R., Mathys, C. y Corlett, P. R. (2017). Pavlovian conditioning–induced hallucinations result from overweighting of perceptual priors. *Science*, 357(6351), 596–600. https://doi.org/10.1126/science.aan3458
- Keller, G. B., Bonhoeffer, T. y Hübener, M. (2012). Sensorimotor mismatch signals in primary visual cortex of the behaving mouse. *Neuron*, 74(5), 809–815. https://doi.org/10.1016/j.neuron.2012.03.040
- Lotter, W., Kreiman, G. y Cox, D. (2017). Deep predictive coding networks for video prediction and unsupervised learning. ICLR 2017. https://arxiv.org/abs/1605.08104

## Licencia

El código es CC0 1.0. Las fuentes Inter, Space Grotesk y JetBrains Mono, en `fonts/`, siguen la SIL Open Font License 1.1. El texto de cada licencia está junto a los archivos.
