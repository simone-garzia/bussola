@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Bussola - server locale (lascia aperta questa finestra)
echo.
echo  Avvio del server Bussola per PC e telefono...
echo  Lascia questa finestra APERTA mentre usi l'app sul telefono.
echo  Per fermare il server: chiudi la finestra o premi Ctrl+C.
echo.
call npm run server
echo.
echo  Il server Bussola si e' fermato. Premi un tasto per chiudere.
pause >nul
