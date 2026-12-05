@echo off
rem Arranca la plataforma en esta ventana y abre el navegador cuando esta lista.
rem Si ya estaba abierta, solo abre el navegador. Cerrar esta ventana apaga la plataforma (no se pierde nada).
title Umbra Studio by ShadowYield Networks
cd /d "%~dp0"
curl.exe -s -o nul http://localhost:4317/api/salud
if %errorlevel%==0 (
  start "" http://localhost:4317
  exit /b 0
)
if not exist node_modules call npm install
start "" /b node apps\server\scripts\abrir-navegador.mjs
call npm start
echo.
echo La plataforma se ha detenido. Pulsa una tecla para cerrar esta ventana.
pause >nul
