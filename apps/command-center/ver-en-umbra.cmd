@echo off
rem Maqueta: la oficina dentro de Umbra, con proyectos simulados. Cierra esta ventana para apagarla.
title Maqueta: la oficina dentro de Umbra
cd /d "%~dp0"
start "" /min cmd /c "timeout /t 8 >nul & start http://localhost:4329"
node umbra\maqueta.mjs
pause
