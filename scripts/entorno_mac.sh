# Programas de Umbra en Mac: están todos en la carpeta .herramientas. Lo cargan iniciar.command e instalar_mac.sh.
UMBRA="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HERRAMIENTAS="$UMBRA/.herramientas"
export PATH="$HERRAMIENTAS/entorno/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export LANG="${LANG:-es_ES.UTF-8}" PYTHONUTF8=1 PYTHONNOUSERSITE=1
export PLAYWRIGHT_BROWSERS_PATH="$HERRAMIENTAS/navegador"
[ -x "$HERRAMIENTAS/Blender.app/Contents/MacOS/Blender" ] && export BLENDER="$HERRAMIENTAS/Blender.app/Contents/MacOS/Blender"
true
