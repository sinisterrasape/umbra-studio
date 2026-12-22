"""Instala la skill compartida de los estilos Stickman en datos/skills/stickman (no va a git: ~800 MB).

  python scripts/instalar_stickman.py                 descarga la versión fijada de GitHub
  python scripts/instalar_stickman.py --desde RUTA    copia una carpeta directing-stickman-videos ya descargada

Crea también un entorno de Python propio (venv) con las librerías de dibujo, sin tocar el Python del PC.
Se puede repetir: solo hace lo que falte.
"""
import argparse, os, shutil, stat, subprocess, sys
from pathlib import Path

REPO = 'https://github.com/doorlessai/stickman-video-director.git'
COMMIT = 'fe587eb7ffb79d36af65e1d264fb1878eefe3f0a'
NOMBRE = 'directing-stickman-videos'
LIBRERIAS = ['pillow==13.0.0', 'numpy==2.5.5', 'edge-tts==7.4.2', 'uharfbuzz==0.57.0']
DATOS = Path(os.environ.get('PLATAFORMA_DATOS') or Path(__file__).resolve().parents[1] / 'datos')


def correr(*a, cwd=None):
    print('>', *map(str, a), flush=True)
    subprocess.run([str(x) for x in a], cwd=cwd, check=True)


def borrar(d):
    def forzar(f, p, _):
        os.chmod(p, stat.S_IWRITE); f(p)
    if d.exists():
        shutil.rmtree(d, onexc=forzar) if sys.version_info >= (3, 12) else shutil.rmtree(d, onerror=forzar)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--desde'); o = ap.parse_args()
    base = DATOS / 'skills' / 'stickman'; destino = base / NOMBRE; base.mkdir(parents=True, exist_ok=True)
    if (destino / 'SKILL.md').exists():
        print('La skill ya está instalada:', destino)
    else:
        tmp = base / 'descarga'; borrar(tmp)
        if o.desde:
            if not (Path(o.desde) / 'SKILL.md').exists(): sys.exit(f'No es la carpeta de la skill: {o.desde}')
            shutil.copytree(o.desde, tmp / NOMBRE, ignore=shutil.ignore_patterns('node_modules', '.git', '__pycache__'))
            origen = tmp / NOMBRE
        else:
            tmp.mkdir()
            correr('git', 'init', '-q', cwd=tmp); correr('git', 'remote', 'add', 'origin', REPO, cwd=tmp)
            correr('git', 'sparse-checkout', 'set', f'skills/{NOMBRE}', cwd=tmp)
            correr('git', 'fetch', '--depth', '1', '--filter=blob:none', 'origin', COMMIT, cwd=tmp)
            correr('git', 'checkout', '-q', 'FETCH_HEAD', cwd=tmp)
            origen = tmp / 'skills' / NOMBRE
        origen.rename(destino)  # al final: una descarga a medias nunca parece instalada
        borrar(tmp)
    py = base / 'venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if not py.exists(): correr(sys.executable, '-m', 'venv', base / 'venv')
    correr(py, '-m', 'pip', 'install', '-q', '--disable-pip-version-check', *LIBRERIAS)
    correr(py, '-c', 'import PIL, numpy, edge_tts, uharfbuzz; print("Librerías listas")')
    print('Stickman instalado en', base)


main()
