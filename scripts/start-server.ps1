# Avvia il server Bussola sul PC e mostra gli indirizzi da usare sul telefono.
# Doppio clic su "Avvia server Bussola.cmd" nella cartella del progetto, oppure:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-server.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host ''
Write-Host '  Bussola - avvio del server' -ForegroundColor Cyan
Write-Host '  ------------------------------------------------'
$ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Sort-Object InterfaceAlias |
  Select-Object -ExpandProperty IPAddress -Unique)

if ($ips.Count -gt 0) {
  Write-Host '  In Impostazioni dell''app (telefono sulla STESSA Wi-Fi del PC) metti:'
  foreach ($ip in $ips) {
    Write-Host "     http://${ip}:8787" -ForegroundColor Green
  }
  Write-Host '  (se hai piu'' indirizzi, usa quello della Wi-Fi a cui e'' collegato il telefono)'
} else {
  Write-Host '  Nessun indirizzo di rete trovato: controlla la connessione Wi-Fi.'
}
Write-Host '  Su questo PC: http://localhost:8787'
Write-Host '  Lascia questa finestra aperta mentre usi l''app; Ctrl+C per fermare.'
Write-Host '  ------------------------------------------------'
Write-Host ''

& cmd /c 'npm run server'
