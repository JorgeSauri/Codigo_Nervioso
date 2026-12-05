PY ?= python3
PORT ?= 8877
BASE ?= http://127.0.0.1:$(PORT)

SIMS := 01_gancho_cuatro_redes 02_deepdream_pareidolia_red 03_ojo_nilsson_pelger \
	04_retinas_dos_disenos 05_celula_simple_compleja 06_perceptron_ajusta \
	07_neocognitron_1980 08_lenet5_mnist 09_alexnet_2012 10_vit_atencion \
	11_clip_foto_y_frases 12_sam_un_clic 13_ruido_cambia_etiqueta 14_pareidolia_detector

.PHONY: precompute precompute-sim serve capture

precompute:
	$(PY) 08_lenet5_mnist/precompute/train_lenet.py
	$(PY) 09_alexnet_2012/precompute/export_alexnet.py
	$(PY) 02_deepdream_pareidolia_red/precompute/deepdream.py
	$(PY) 01_gancho_cuatro_redes/precompute/gancho.py
	$(PY) 07_neocognitron_1980/precompute/neo_train.py
	$(PY) 10_vit_atencion/precompute/vit_infer.py
	$(PY) 11_clip_foto_y_frases/precompute/clip_infer.py
	$(PY) 12_sam_un_clic/precompute/sam_infer.py
	$(PY) 13_ruido_cambia_etiqueta/precompute/fgsm.py
	$(PY) 14_pareidolia_detector/precompute/blazeface.py

precompute-sim:
	@test -n "$(SIM)" || (echo "SIM=carpeta"; exit 1)
	$(PY) $(SIM)/precompute/*.py

serve:
	$(PY) -m http.server $(PORT)

capture:
	$(PY) capture.py --base-url $(BASE)