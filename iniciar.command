#!/bin/bash
# Arranca Umbra en Mac y abre el navegador. Cerrar esta ventana la apaga (no se pierde nada).
cd "$(dirname "$0")" || exit 1
. scripts/entorno_mac.sh
printf '\033]0;Umbra Studio by ShadowYield Networks\007'
if curl -s -o /dev/null http://localhost:4317/api/salud; then open http://localhost:4317; exit 0; fi
if ! command -v node >/dev/null || [ ! -d node_modules/playwright-core ]; then
  echo 'La instalación de Umbra no está completa: vuelve a pegar en Terminal la línea que da la web en «Mi PC».'
  exit 1
fi
node apps/server/scripts/abrir-navegador.mjs &
# caffeinate: el Mac no se duerme solo mientras Umbra está abierta.
caffeinate -i npm start
