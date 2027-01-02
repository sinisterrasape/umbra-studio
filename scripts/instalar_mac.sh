#!/bin/bash
# Instala o actualiza Umbra Studio en un Mac con chip de Apple. En Terminal:
#   tar -xOf "$(ls -t ~/Downloads/Umbra-Studio-Mac*.t* | head -1)" Umbra-Studio/scripts/instalar_mac.sh | bash
# Usa el paquete que la persona acaba de descargar de la web de Umbra (solo para cuentas aceptadas). Otro sitio: UMBRA_PAQUETE.
# Todo queda en ~/Umbra (salvo Claude Code, que usa su instalador oficial, y el acceso directo del escritorio).
# No pide la contraseña del Mac. Se puede repetir: actualiza Umbra, hace lo que falte y conserva proyectos y datos.
# No toca credenciales: la IA se elige y se conecta después, en Umbra > Ajustes.

fin() { echo; echo "✖ $1" >&2; exit 1; }
paso() { echo; echo "» $1"; }
bajar() { curl -fL --retry 3 --connect-timeout 20 --progress-bar -o "$2" "$1"; }
huella() { shasum -a 256 "$1" | cut -d' ' -f1; }

# Todo va en una función: si la descarga de este archivo se corta, no se ejecuta nada a medias.
principal() {
  set -uo pipefail
  local paquete="${UMBRA_PAQUETE:-}" destino="${UMBRA_CARPETA:-$HOME/Umbra}" blender=5.3.1 avisos=()
  [ "$(uname -s)" = Darwin ] || fin 'Este instalador es para Mac. En Windows, abre iniciar.cmd.'
  [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || fin 'Este Mac tiene procesador Intel y Umbra necesita un chip de Apple (M1 o posterior).'
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 14 ] || fin 'Hace falta macOS 14 o posterior: actualízalo en Ajustes del Sistema → General → Actualización de software.'
  [ -n "${UMBRA_COMPLEMENTOS:-}" ] || [ "$(df -g "$HOME" | awk 'NR==2 {print $4}')" -ge 12 ] || fin 'Hacen falta 12 GB libres en el disco.'
  [ -z "${UMBRA_COMPLEMENTOS:-}" ] && curl -s -o /dev/null http://localhost:4317/api/salud && fin 'Umbra está abierta: cierra su ventana y vuelve a pegar la línea.'

  tmp="$(mktemp -d)"; trap 'hdiutil detach -quiet "$tmp/disco" 2>/dev/null; rm -rf "$tmp"' EXIT
  # Con UMBRA_COMPLEMENTOS (lo usa scripts/aplicar.mjs) Umbra ya está copiada: solo se ponen al día programas y estilos.
  if [ -z "${UMBRA_COMPLEMENTOS:-}" ]; then
  echo "Umbra Studio by ShadowYield Networks: se instala en $destino"
  echo 'La primera vez descarga unos 3 GB. Deja esta ventana abierta hasta que ponga «Listo».'

  paso 'Preparando Umbra…'
  [ -n "$paquete" ] || paquete="$(ls -t "$HOME"/Downloads/Umbra-Studio-Mac*.t* 2>/dev/null | head -1)"
  [ -f "$paquete" ] || fin 'No se encuentra Umbra en Descargas. Descárgala otra vez desde la web, en «Mi PC», y repite.'
  # Safari puede haberla dejado en .tar: «tar» reconoce los dos.
  mkdir -p "$tmp/umbra" "$destino" && tar -xf "$paquete" -C "$tmp/umbra" --strip-components 1 || fin 'La descarga de Umbra está incompleta. Descárgala otra vez desde la web y repite.'
  [ -e "$destino/.git" ] && fin "$destino es una copia de desarrollo (tiene .git): no la toco."
  if [ -n "$(ls -A "$destino")" ] && [ ! -f "$destino/scripts/instalar_mac.sh" ]; then fin "Ya existe la carpeta $destino con otras cosas: cámbiale el nombre y repite."; fi
  rsync -a --delete --exclude=/datos --exclude=/proyectos --exclude=/.herramientas --exclude=node_modules --exclude=dist "$tmp/umbra/" "$destino/" || fin 'No se pudo copiar Umbra.'
  fi
  cd "$destino" || fin "No se puede abrir $destino"
  mkdir -p datos proyectos .herramientas
  . scripts/entorno_mac.sh

  # Node, Python, FFmpeg y Git de conda-forge, solo para Umbra: sin Homebrew ni permisos de administrador.
  if ! [ -x "$HERRAMIENTAS/entorno/bin/node" ] || ! [ -x "$HERRAMIENTAS/entorno/bin/python" ] || ! [ -x "$HERRAMIENTAS/entorno/bin/ffprobe" ] || ! [ -x "$HERRAMIENTAS/entorno/bin/git" ]; then
    paso 'Instalando Node, Python, FFmpeg y Git…'
    local mm=https://github.com/mamba-org/micromamba-releases/releases/latest/download/micromamba-osx-arm64
    bajar "$mm" "$tmp/micromamba" && bajar "$mm.sha256" "$tmp/micromamba.sha256" || fin 'No se pudieron descargar los programas. Repite.'
    [ "$(huella "$tmp/micromamba")" = "$(grep -oE '[a-f0-9]{64}' "$tmp/micromamba.sha256" | head -1)" ] || fin 'La descarga de los programas llegó dañada. Repite.'
    chmod +x "$tmp/micromamba"; rm -rf "$HERRAMIENTAS/entorno"
    MAMBA_ROOT_PREFIX="$tmp/mamba" "$tmp/micromamba" create -y -q --no-rc --override-channels -c conda-forge -p "$HERRAMIENTAS/entorno" 'nodejs=24' 'python=3.12' pip ffmpeg git </dev/null || fin 'No se pudieron instalar los programas. Repite.'
    hash -r
  fi

  paso 'Instalando las piezas de Umbra…'
  [ -n "${UMBRA_COMPLEMENTOS:-}" ] || npm ci --no-audit --no-fund --loglevel=error </dev/null || fin 'No se pudieron instalar las piezas de Umbra. Repite.'
  python -m pip install -q --disable-pip-version-check -U 'yt-dlp[default]' edge-tts numpy curl_cffi faster-whisper </dev/null || fin 'No se pudieron instalar los módulos de Python. Repite.'
  python -m pip install -q --disable-pip-version-check piper-tts </dev/null || avisos+=('Piper (voz de respaldo, opcional)')

  if [ ! -d '/Applications/Google Chrome.app' ] && [ ! -d '/Applications/Microsoft Edge.app' ]; then
    paso 'Instalando el navegador que dibuja los vídeos…'
    node node_modules/playwright-core/cli.js install chromium </dev/null || fin 'No se pudo descargar el navegador. Repite.'
  fi

  if ! command -v claude >/dev/null; then
    paso 'Instalando Claude Code (instalador oficial)…'
    curl -fsSL https://claude.ai/install.sh -o "$tmp/claude.sh" && bash "$tmp/claude.sh" </dev/null || fin 'No se pudo instalar Claude Code. Repite.'
    hash -r; command -v claude >/dev/null || fin 'Claude Code no ha quedado instalado. Repite.'
  fi

  if [ ! -x "$HERRAMIENTAS/Blender.app/Contents/MacOS/Blender" ]; then
    paso 'Instalando Blender (personajes 3D)…'
    local b="https://download.blender.org/release/Blender${blender%.*}" dmg="blender-$blender-macos-arm64.dmg"
    if bajar "$b/$dmg" "$tmp/$dmg" && bajar "$b/blender-$blender.sha256" "$tmp/blender.sha256" \
      && [ "$(huella "$tmp/$dmg")" = "$(awk -v f="$dmg" '$2 == f || $2 == "*" f {print $1}' "$tmp/blender.sha256")" ] \
      && mkdir -p "$tmp/disco" && hdiutil attach -quiet -nobrowse -readonly -mountpoint "$tmp/disco" "$tmp/$dmg" \
      && rm -rf "$HERRAMIENTAS/Blender.parcial" && cp -R "$tmp/disco/Blender.app" "$HERRAMIENTAS/Blender.parcial" \
      && rm -rf "$HERRAMIENTAS/Blender.app" && mv "$HERRAMIENTAS/Blender.parcial" "$HERRAMIENTAS/Blender.app"; then :
    else avisos+=('Blender (solo para los estilos con personajes 3D)'); fi
    hdiutil detach -quiet "$tmp/disco" 2>/dev/null
  fi

  paso 'Instalando los estilos…'
  python scripts/instalar_stickman.py </dev/null || fin 'No se pudieron instalar los estilos. Repite: sigue por donde iba.'

  local voz="$HOME/tools/piper-voices" f
  mkdir -p "$voz"
  for f in ru_RU-dmitri-medium.onnx ru_RU-dmitri-medium.onnx.json; do
    [ -f "$voz/$f" ] && continue
    bajar "https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/$f" "$voz/$f.parcial" && mv "$voz/$f.parcial" "$voz/$f" || { avisos+=('Voz rusa de respaldo (opcional)'); break; }
  done

  [ -n "${UMBRA_COMPLEMENTOS:-}" ] && return 0

  # Doble clic para abrir Umbra. macOS puede preguntar si Terminal puede usar el escritorio.
  chmod +x iniciar.command scripts/instalar_mac.sh
  local acceso="$HOME/Desktop/Umbra Studio.command"
  printf '#!/bin/bash\nexec %q\n' "$destino/iniciar.command" >"$acceso" 2>/dev/null && chmod +x "$acceso" || acceso="$destino/iniciar.command"

  echo
  if [ ${#avisos[@]} -gt 0 ]; then echo 'No se pudo instalar (repite la línea para volver a intentarlo):'; printf '  - %s\n' "${avisos[@]}"; echo; fi
  echo "✔ Listo. Para abrir Umbra otro día: doble clic en «$(basename "$acceso" .command)»$([ "$acceso" = "$destino/iniciar.command" ] && echo ", en $destino" || echo ', en el escritorio')."
  [ "${UMBRA_ABRIR:-1}" = 1 ] && open "$acceso"
  return 0
}
principal "$@"
