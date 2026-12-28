"""Motor de los estilos Stickman. Uso, desde la carpeta de trabajo:  python motor/motor.py <orden>

  preparar --estilo RUTA   (lo llama Umbra al crear el proyecto)
  voz                      genera la voz de guion.json, mide los tiempos y escribe guion_para_aprobar.md
  lista                    estilos con imágenes: imagenes.json → prompts completos para el usuario
  imagen --id X --archivo F   revisa y recorta una imagen subida por el usuario (lo llama Umbra)
  muestrario               revision/imagenes.png con todas las imágenes, su nombre y su pose
  hoja --formato horizontal|vertical [--t 1,2.5,8]   hoja de fotogramas en revision/ para mirar escenas.py
  render --calidad baja|alta --formato F             vídeo completo con sonido en out/
  retocar --formato F --desde S --hasta S            rehace solo esos segundos de la prueba en baja (o --rangos 3-5,8-9)
  montar --formato F       pone al día la prueba con lo cambiado en el editor (edicion/montaje.json)
  volver --formato F       deshace en la imagen el último «retocar --comparar»
  doblar                   doblajes de los idiomas adicionales
  empaquetar               out/Entrega_Final.zip
  verificar                comprueba lo entregado

Este archivo solo busca el Python propio de Stickman (con Pillow) y le pasa la orden a nucleo.py.
"""
import json, os, subprocess, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent


def datos():
    cfg = AQUI / 'config.json'
    if cfg.exists(): return Path(json.loads(cfg.read_text(encoding='utf8'))['datos'])
    if os.environ.get('PLATAFORMA_DATOS'): return Path(os.environ['PLATAFORMA_DATOS']).resolve()
    if '--estilo' in sys.argv: return Path(sys.argv[sys.argv.index('--estilo') + 1]).resolve().parents[1] / 'datos'
    sys.exit('Falta motor/config.json: ejecuta «preparar»')


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help'): print(__doc__); sys.exit(0)
    d = datos(); base = d / 'skills' / 'stickman'
    py = base / 'venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if not py.exists(): sys.exit('Falta la skill de Stickman. En la carpeta de Umbra, ejecuta: python scripts/instalar_stickman.py')
    env = {**os.environ, 'PYTHONUTF8': '1', 'PYTHONDONTWRITEBYTECODE': '1', 'STICKMAN_DATOS': str(d)}
    sys.exit(subprocess.run([str(py), str(AQUI / ('externo.py' if (AQUI / 'externo.py').exists() else 'nucleo.py')), *sys.argv[1:]], env=env).returncode)
