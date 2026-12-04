@echo off
rem Arranca la plataforma: instala dependencias si faltan, compila la interfaz y abre el navegador.
cd /d "%~dp0"
if not exist node_modules call npm install
start "" http://localhost:4317
call npm start
