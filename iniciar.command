#!/bin/bash
# Arranca Umbra en Mac y abre el navegador. Cerrar esta ventana la apaga (no se pierde nada).
# Con «auto» (al volver de una actualización) no abre otra pestaña: la que hay se recarga sola.
# Todo va en una función: este archivo puede cambiar mientras se usa.
principal() {
  cd "$(dirname "$0")" || exit 1
  . scripts/entorno_mac.sh
  local yo="$PWD/iniciar.command" act=datos/actualizacion
  printf '\033]0;Umbra Studio by ShadowYield Networks\007'
  if curl -s -o /dev/null http://localhost:4317/api/salud; then open http://localhost:4317; exit 0; fi
  [ -f "$act/probando.json" ] && node scripts/aplicar.mjs arranque
  if ! command -v node >/dev/null || [ ! -d node_modules/playwright-core ]; then
    echo 'La instalación de Umbra no está completa: vuelve a pegar en Terminal la línea que da la web en «Mi PC».'
    exit 1
  fi
  [ "${1:-}" = auto ] || node apps/server/scripts/abrir-navegador.mjs &
  # caffeinate: el Mac no se duerme solo mientras Umbra está abierta.
  UMBRA_LANZADOR=1 caffeinate -i npm start
  local cierre=$?
  # Umbra se ha cerrado para actualizarse o volver a abrirse.
  if [ -f "$act/lista.json" ]; then node "$act/nueva/scripts/aplicar.mjs" aplicar; rm -f "$act/lista.json"; exec bash "$yo" auto; fi
  if [ -f "$act/probando.json" ]; then node scripts/aplicar.mjs revertir; rm -f "$act/probando.json"; exec bash "$yo" auto; fi
  if [ -f "$act/reiniciar" ]; then rm -f "$act/reiniciar"; node scripts/gemini_api.mjs; exec bash "$yo" auto; fi
  # Si se cerró por un fallo interno, lo anota y la vuelve a abrir (pocas veces seguidas).
  if node scripts/cierre.mjs "$cierre"; then exec bash "$yo" auto; fi
}
principal "$@"; exit
