"""Instala el motor de voces clonadas (VoxCPM2, licencia Apache 2.0) en datos/voces. No va a git: unos 10 GB.

  python scripts/instalar_clonacion.py

Necesita una tarjeta NVIDIA de 8 GB. Crea un entorno de Python propio, sin tocar el del PC, y descarga el modelo de
Hugging Face y PyTorch de pytorch.org. Se puede repetir: solo hace lo que falte.
"""
import os, subprocess, sys
from pathlib import Path

MODELO = 'openbmb/VoxCPM2'; VERSION = '7936080b41163874f38610f46f438e2c0757f9fd'
TORCH = ['torch==2.8.0+cu128', 'torchaudio==2.8.0+cu128']
LIBRERIAS = ['voxcpm==2.0.3', 'transformers==5.27.1', 'faster-whisper==1.2.1', 'soundfile==0.14.0']
BASE = Path(os.environ.get('PLATAFORMA_DATOS') or Path(__file__).resolve().parents[1] / 'datos') / 'voces'


def correr(*a):
    print('>', *map(str, a), flush=True); subprocess.run([str(x) for x in a], check=True)


def main():
    if sys.version_info[:2] not in ((3, 10), (3, 11), (3, 12)): sys.exit('ERROR: hace falta Python 3.10, 3.11 o 3.12')
    if subprocess.run('nvidia-smi', capture_output=True, shell=True).returncode: sys.exit('ERROR: no encuentro una tarjeta NVIDIA')
    BASE.mkdir(parents=True, exist_ok=True); entorno = BASE / 'entorno'
    py = entorno / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if not py.exists(): correr(sys.executable, '-m', 'venv', entorno)
    listo = subprocess.run([str(py), '-c', 'import torch, voxcpm, faster_whisper; assert torch.cuda.is_available()'], capture_output=True).returncode == 0
    if not listo:
        correr(py, '-m', 'pip', 'install', '--disable-pip-version-check', *TORCH, '--index-url', 'https://download.pytorch.org/whl/cu128')
        correr(py, '-m', 'pip', 'install', '--disable-pip-version-check', *TORCH, *LIBRERIAS, '--extra-index-url', 'https://download.pytorch.org/whl/cu128')
    # config.json llega el último: una descarga a medias nunca parece instalada.
    codigo = f"from huggingface_hub import snapshot_download as d; import sys; k = dict(repo_id='{MODELO}', revision='{VERSION}', local_dir=sys.argv[1]); d(ignore_patterns=['config.json'], **k); d(**k)"
    correr(py, '-X', 'utf8', '-c', codigo, BASE / 'voxcpm2')
    correr(py, '-c', 'import torch, voxcpm; assert torch.cuda.is_available(); print("Motor listo en", torch.cuda.get_device_name(0))')


main()
