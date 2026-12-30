@echo off
rem Oficina de prueba: solo mira tu Umbra. Cierra esta ventana para apagarla.
title Oficina de Umbra (prueba)
cd /d "%~dp0"
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:4327"
node servidor.mjs
pause
