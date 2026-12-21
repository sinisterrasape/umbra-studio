"""Genera una pista instrumental con ACE-Step 1.5 (local, GPU) sin el modelo de lenguaje (menos VRAM y tiempo).

Uso: python musica_ace.py --ace <carpeta ACE-Step> --texto "<descripción en inglés>" --segundos 190 --salida musica.wav [--semilla N]
Lo lanza scripts/musica.mjs con el Python del entorno de ACE-Step (datos/ace-step/.venv).
"""
import argparse
import glob
import os
import shutil
import sys
import time

a = argparse.ArgumentParser()
a.add_argument("--ace", required=True)
a.add_argument("--texto", required=True)
a.add_argument("--segundos", type=float, default=190)
a.add_argument("--salida", required=True)
a.add_argument("--semilla", type=int, default=-1)
o = a.parse_args()

ace = os.path.abspath(o.ace)
sys.path.insert(0, ace)
os.chdir(ace)  # ACE-Step busca checkpoints/ desde su carpeta

from acestep.handler import AceStepHandler  # noqa: E402
from acestep.inference import GenerationConfig, GenerationParams, generate_music  # noqa: E402

t0 = time.time()
dit = AceStepHandler()
msg, ok = dit.initialize_service(project_root=ace, config_path="acestep-v15-turbo", device="auto", offload_to_cpu=True)
if not ok:
    sys.exit(f"ACE-Step no pudo cargar el modelo: {msg}")
print(f"Modelo cargado en {time.time() - t0:.0f} s", flush=True)

tmp = os.path.join(ace, "output", "umbra")
shutil.rmtree(tmp, ignore_errors=True)
os.makedirs(tmp, exist_ok=True)
params = GenerationParams(
    task_type="text2music", caption=o.texto[:500], lyrics="[Instrumental]", instrumental=True,
    duration=o.segundos, seed=o.semilla, thinking=False,
    use_cot_metas=False, use_cot_caption=False, use_cot_language=False,
)
config = GenerationConfig(batch_size=1, audio_format="wav", use_random_seed=o.semilla < 0, seeds=None if o.semilla < 0 else [o.semilla])
t1 = time.time()
r = generate_music(dit, None, params, config, save_dir=tmp)
if not r.success or not r.audios:
    sys.exit(f"ACE-Step falló: {getattr(r, 'error', None) or getattr(r, 'status_message', '')}")
origen = r.audios[0].get("path") or (glob.glob(os.path.join(tmp, "*.wav")) or [None])[0]
if not origen:
    sys.exit("ACE-Step no dejó ningún archivo")
shutil.copyfile(origen, o.salida)
semilla = r.audios[0].get("params", {}).get("seed", o.semilla)
with open(os.path.join(tmp, "semilla.json"), "w", encoding="utf-8") as f:
    f.write('{"semilla": %d}' % int(semilla if str(semilla).lstrip("-").isdigit() else -1))
print(f"Música generada en {time.time() - t1:.0f} s (semilla {semilla}) -> {o.salida}", flush=True)
