"""Instala o actualiza el motor de voces clonadas (VoxCPM2, licencia Apache 2.0) en datos/voces, fuera de git.

Normalmente lo lanza Umbra con el botón de Voces → Clonar mi voz. A mano: python scripts/instalar_clonacion.py

Mira en qué ordenador está y descarga solo lo suyo:
  Windows o Linux  tarjeta NVIDIA de 8 GB: PyTorch con CUDA y el modelo original (unos 14 GB)
  Mac              chip de Apple y macOS 14: MLX y el modelo adaptado a Apple (unos 4 GB; con menos de 12 GB de memoria, la versión ligera)
Crea un entorno de Python propio, sin tocar el del ordenador. Se puede repetir: solo hace lo que falte y sigue las descargas a medias.
Al cambiar aquí un paquete o un modelo, hay que subir el número de ese sistema en clonacion.json: así Umbra ofrece «Actualizar clonación».
"""
import json, os, platform, shutil, subprocess, sys, threading
from pathlib import Path

BASE = Path(os.environ.get('UMBRA_CLONACION') or Path(os.environ.get('PLATAFORMA_DATOS') or Path(__file__).resolve().parents[1] / 'datos') / 'voces')
MAC = sys.platform == 'darwin'
COMUNES = ['transformers==5.27.1', 'faster-whisper==1.2.1', 'soundfile==0.14.0']
# Repositorio, versión y bytes de cada modelo.
ORIGINAL = ('openbmb/VoxCPM2', '7936080b41163874f38610f46f438e2c0757f9fd', 4_970_000_000)
APPLE = ('mlx-community/VoxCPM2-8bit', 'd52725898a0675703f7f9ddc5a4d1a3cdbb99032', 3_230_000_000)
APPLE_LIGERO = ('mlx-community/VoxCPM2-4bit', 'dc9e5c187858da5f4a13dc4c247e297339216381', 2_300_000_000)
VERSION = json.loads(Path(__file__).with_name('clonacion.json').read_text(encoding='utf8'))['mac' if MAC else 'windows']
PASOS = 4
ahora = ''


def avance(n, texto, fraccion=None):
    """Una línea para la persona y, si lo lanza Umbra, otra para la barra."""
    global ahora; ahora = texto
    if fraccion is None: print(f'[{n}/{PASOS}] {texto}', flush=True)
    if os.environ.get('UMBRA_AVANCE'): print('@@' + json.dumps({'paso': n, 'pasos': PASOS, 'texto': texto, 'fraccion': fraccion}), flush=True)


def correr(*a): subprocess.run([str(x) for x in a], check=True, stdin=subprocess.DEVNULL)
def pesa(d):
    t = 0
    for r, _, fs in os.walk(d):
        for f in fs:
            try: t += os.stat(os.path.join(r, f)).st_size
            except OSError: pass        # un temporal que acaba de desaparecer
    return t


def bajar_modelo(py, repo, version, bytes_, destino):
    texto = 'Descargando la voz'; avance(4, texto); fin = threading.Event()
    def mirar():
        while not fin.wait(1): avance(4, texto, round(min(.99, pesa(destino) / bytes_), 3))
    threading.Thread(target=mirar, daemon=True).start()
    # config.json llega el último: una descarga a medias nunca parece instalada.
    codigo = 'from huggingface_hub import snapshot_download as d; import sys; k = dict(repo_id=sys.argv[1], revision=sys.argv[2], local_dir=sys.argv[3]); d(ignore_patterns=["config.json", "*.wav"], **k); d(allow_patterns=["config.json"], **k)'
    try: correr(py, '-X', 'utf8', '-c', codigo, repo, version, destino)
    finally: fin.set()


def main():
    if not (3, 10 + MAC) <= sys.version_info[:2] <= (3, 12): sys.exit(f'ERROR: hace falta Python {"3.11" if MAC else "3.10, 3.11"} o 3.12')
    if MAC:
        if platform.machine() != 'arm64': sys.exit('ERROR: hace falta un Mac con chip de Apple (M1 o posterior)')
        memoria = int(subprocess.run(['sysctl', '-n', 'hw.memsize'], capture_output=True, text=True).stdout)
        modelo, carpeta = (APPLE_LIGERO if memoria < 12 * 2**30 else APPLE), 'voxcpm2-mac'
        # mlx 0.32.5 es la última que admite macOS 14.
        paquetes = [['mlx-audio==0.6.13', 'mlx==0.32.5', *COMUNES]]
        prueba = 'import mlx.core as mx, mlx_audio, faster_whisper, soundfile; assert mx.metal.is_available()'
    else:
        if subprocess.run('nvidia-smi', capture_output=True, shell=True).returncode: sys.exit('ERROR: no encuentro una tarjeta NVIDIA')
        modelo, carpeta = ORIGINAL, 'voxcpm2'
        torch = ['torch==2.8.0+cu128', 'torchaudio==2.8.0+cu128']; indice = 'https://download.pytorch.org/whl/cu128'
        paquetes = [[*torch, '--index-url', indice], [*torch, 'voxcpm==2.0.3', *COMUNES, '--extra-index-url', indice]]
        prueba = 'import torch, voxcpm, faster_whisper, soundfile; assert torch.cuda.is_available()'
    BASE.mkdir(parents=True, exist_ok=True); entorno = BASE / 'entorno'; destino = BASE / carpeta
    # Qué hay puesto. Las instalaciones anteriores a esta ficha son la versión 1.
    ficha = BASE / 'motor.json'; hay = json.loads(ficha.read_text(encoding='utf8')) if ficha.exists() else {'version': 1, 'modelo': modelo[1] if VERSION == 1 else ''}
    def anotar(completa): ficha.write_text(json.dumps({'version': VERSION, 'modelo': modelo[1], 'completa': completa}), encoding='utf8')
    completo = (destino / 'config.json').exists() and hay['modelo'] == modelo[1] and hay.get('completa', True); py = entorno / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    sirve = lambda: py.exists() and subprocess.run([str(py), '-c', prueba], capture_output=True).returncode == 0
    listo = hay['version'] == VERSION and hay.get('completa', True) and sirve()

    falta = (0 if completo else max(0, modelo[2] - pesa(destino))) + (0 if listo or py.exists() else 2e9 if MAC else 9.5e9); libre = shutil.disk_usage(BASE).free
    if falta and libre < falta + 1e9: sys.exit(f'ERROR: hacen falta {(falta + 1e9) / 1e9:.0f} GB libres en el disco y quedan {libre / 1e9:.0f}')

    # Desde aquí y hasta el final no se puede usar: si se corta, hay que terminar.
    if not (listo and completo): anotar(False)
    avance(1, 'Preparando el espacio')
    # Si el entorno se quedó a medias, se crea otra vez.
    if not listo and (not py.exists() or subprocess.run([str(py), '-m', 'pip', '--version'], capture_output=True).returncode): correr(sys.executable, '-m', 'venv', '--clear', entorno)
    avance(2, 'Instalando los programas')
    if not listo:
        # El pip que trae Python 3.12 no entiende los requisitos de mlx-audio.
        correr(py, '-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', '-q', 'pip==26.3.1')
        for p in paquetes: correr(py, '-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', *p)
        if not sirve(): sys.exit('ERROR: los programas se han instalado, pero no funcionan en este ordenador')
    avance(3, 'Descargando el oído que comprueba cada frase')
    correr(py, '-X', 'utf8', '-c', 'from faster_whisper import download_model as d; d("small")')
    if not completo: bajar_modelo(py, *modelo, destino)
    anotar(True)
    print('Motor de voces clonadas listo.', flush=True)


try: main()
except subprocess.CalledProcessError: sys.exit(f'ERROR: ha fallado el paso «{ahora}». Comprueba la conexión y repite: sigue por donde iba')
