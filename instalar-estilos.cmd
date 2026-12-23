@echo off
rem Descarga lo que necesitan casi todos los estilos (unos 800 MB, una sola vez). Se puede repetir: hace solo lo que falte.
title Umbra Studio: instalar estilos
cd /d "%~dp0"
where git >nul 2>nul && where python >nul 2>nul
if errorlevel 1 (
  echo Faltan Git o Python. Abre antes iniciar.cmd, que los instala, y vuelve a abrir este archivo.
  pause
  exit /b 1
)
python scripts\instalar_stickman.py
if errorlevel 1 (echo No se pudo terminar. Vuelve a abrir este archivo para seguir.) else (echo Listo. Recarga la pagina de Umbra.)
pause
