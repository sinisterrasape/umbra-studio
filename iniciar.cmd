@echo off
rem Arranca la plataforma en esta ventana y abre el navegador cuando esta lista.
rem Si ya estaba abierta, solo abre el navegador. Cerrar esta ventana apaga la plataforma (no se pierde nada).
rem Con "auto" (inicio con Windows, scripts\inicio_automatico.ps1) no abre el navegador.
rem Antes de arrancar comprueba las herramientas e instala solo las que falten (scripts\instalar.ps1).
title Umbra Studio by ShadowYield Networks
cd /d "%~dp0"
curl.exe -s -o nul http://localhost:4317/api/salud
if %errorlevel%==0 (
  if not "%~1"=="auto" start "" http://localhost:4317
  exit /b 0
)
set "UMBRA_PATH=%TEMP%\umbra-path.txt"
if exist "%UMBRA_PATH%" del "%UMBRA_PATH%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar.ps1" -ArchivoPath "%UMBRA_PATH%"
if errorlevel 1 echo Algunas herramientas no se pudieron instalar: revisa la pagina Ajustes de la plataforma.
if exist "%UMBRA_PATH%" (
  for /f "usebackq delims=" %%p in ("%UMBRA_PATH%") do set "PATH=%%p"
  del "%UMBRA_PATH%"
)
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Cierra esta ventana y vuelve a abrir iniciar.cmd.
  pause >nul
  exit /b 1
)
if not exist node_modules\playwright-core call npm install
if not "%~1"=="auto" start "" /b node apps\server\scripts\abrir-navegador.mjs
call npm start
echo.
echo La plataforma se ha detenido. Pulsa una tecla para cerrar esta ventana.
pause >nul
