#!/usr/bin/env python3
"""Genera scenes.json por simulador (EP08). CC0."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

SPECS = {
    "02_deepdream_pareidolia_red": [
        ("dd_00_flash", 4.1, True),
        ("dd_01_foto_entrada", 3.8, False),
        ("dd_02_primera_iteracion", 2.0, False),
        ("dd_03_iteraciones", 9.6, True),
        ("dd_04_octavas", 6.3, False),
        ("dd_05_horizonte", 7.1, True),
        ("dd_06_pareidolia_de_la_red", 10.3, True),
        ("dd_07_neurona_optimizada", 10.3, True),
    ],
    "01_gancho_cuatro_redes": [
        ("g_01_foto", 3.5, True),
        ("g_02_filtros_sobre_foto", 4.1, True),
        ("g_03_parrilla_filtros", 3.4, True),
        ("g_04_lo_que_sobrevive", 3.5, True),
        ("g_05_etiqueta", 2.5, True),
        ("g_06_relieve", 4.5, True),
        ("g_07_sam_clic", 5.5, True),
        ("g_08_detr_cajas", 4.5, True),
        ("g_09_camino_filtros", 7.3, True),
        ("g_10_cuatro_redes", 6.4, True),
        ("g_11_otra_foto", 5.4, False),
        ("g_12_eco_bordes", 4.0, False),
        ("g_13_eco_filtros_final", 8.4, True),
    ],
    "03_ojo_nilsson_pelger": [
        ("np_01_parche", 5.3, False),
        ("np_02_informacion_espacial", 6.3, False),
        ("np_03_ruta", 2.4, False),
        ("np_04_copa", 5.7, False),
        ("np_05_apertura", 3.2, False),
        ("np_06_lente", 3.4, False),
        ("np_07_resultado", 4.7, True),
        ("np_08_una_generacion", 7.2, False),
        ("np_09_mil_ochocientos_pasos", 11.0, True),
        ("np_10_cronometro", 6.5, False),
        ("np_11_escena_gradual", 8.3, False),
    ],
    "04_retinas_dos_disenos": [
        ("ret_01_dos_camaras", 4.4, False),
        ("ret_02_vertebrado_luz", 6.1, False),
        ("ret_03_nervio_sale", 6.2, False),
        ("ret_04_punto_ciego", 2.3, False),
        ("ret_05_cefalopodo", 5.5, False),
        ("ret_06_capa_transparente", 3.5, False),
        ("ret_07_campo_visual", 4.6, False),
        ("ret_08_dos_ojos", 6.5, False),
        ("ret_09_prueba_punto_ciego", 6.2, False),
    ],
    "05_celula_simple_compleja": [
        ("hw_01_celula_simple", 9.2, False),
        ("hw_02_compleja_orientacion", 6.0, False),
        ("hw_03_compleja_posicion", 6.1, False),
        ("hw_04_mancha_vs_rendija", 7.4, False),
        ("hw_05_el_gato_en_el_conjunto", 4.3, True),
        ("hw_06_gabor_guardalo", 12.2, False),
    ],
    "06_perceptron_ajusta": [("per_01_ajusta_con_datos", 4.2, False)],
    "07_neocognitron_1980": [
        ("neo_01_desplazamiento", 5.5, False),
        ("neo_02_sin_maestro", 4.3, False),
    ],
    "08_lenet5_mnist": [
        ("len_01_arquitectura", 7.6, False),
        ("len_02_mnist_mosaico", 8.2, False),
        ("len_03_curva_error", 3.0, False),
        ("len_04_convolucion", 5.4, False),
        ("len_05_pooling_y_capas", 4.4, False),
        ("len_06_dibujo_en_vivo", 11.7, True),
        ("len_07_jerarquia_de_mapas", 4.5, False),
    ],
    "09_alexnet_2012": [
        ("alx_01_arquitectura", 8.6, False),
        ("alx_02_profundidad", 2.9, False),
        ("alx_03_conv1_parrilla", 5.3, True),
        ("alx_04_conv1_orientaciones", 5.5, False),
        ("alx_05_conv1_color", 5.5, False),
        ("alx_06_foto_pisos", 9.5, True),
    ],
    "10_vit_atencion": [
        ("vit_01_parches", 8.0, False),
        ("vit_02_atencion_entre_parches", 5.5, False),
        ("vit_03_mapa_atencion", 6.2, True),
    ],
    "11_clip_foto_y_frases": [
        ("clip_01_espacio_comun", 8.5, False),
        ("clip_02_lista_de_frases", 8.3, False),
        ("clip_03_cuatro_frases", 4.4, True),
        ("clip_04_calcula_parecido", 7.5, False),
    ],
    "12_sam_un_clic": [
        ("sam_01_recorta_sin_nombrar", 6.9, False),
        ("sam_02_punto_y_caja", 2.7, False),
        ("sam_03_un_clic", 2.5, True),
    ],
    "13_ruido_cambia_etiqueta": [
        ("fgsm_01_concepto", 5.9, False),
        ("fgsm_02_nuestro_modelo", 6.0, False),
        ("fgsm_03_ruido_amplificado", 5.8, True),
        ("fgsm_04_barrido_epsilon", 6.0, True),
    ],
    "14_pareidolia_detector": [
        ("par_01_tablero_intro", 4.4, False),
        ("par_02_detector_humano", 5.1, True),
        ("par_03_humano_vs_detector", 6.0, True),
    ],
}

for folder, scenes in SPECS.items():
    path = ROOT / folder / "scenes.json"
    data = {
        "sim": folder,
        "scenes": [{"id": sid, "dur": dur, "vertical": vert} for sid, dur, vert in scenes],
    }
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print("wrote", path)