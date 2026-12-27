@echo off
rem Avvia il server Bussola sul PC (mostra anche l'indirizzo da usare sul telefono).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-server.ps1"
pause
