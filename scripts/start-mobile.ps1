# Script de arranque móvil (Wi-Fi / Ethernet / Tailscale) para Triathlon 5150 Tracker
$ErrorActionPreference = "SilentlyContinue"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor DarkGray
Write-Host "  5150 TRACKER · ARRANQUE PARA IPHONE (LAN / TAILSCALE)   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor DarkGray
Write-Host ""

# 1. Detectar direcciones IPv4 activas (Wi-Fi, Ethernet, Tailscale)
$ips = Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.IPAddress -ne "127.0.0.1" -and
    $_.IPAddress -notlike "169.254.*" -and
    $_.InterfaceAlias -notlike "*vEthernet*" -and
    $_.InterfaceAlias -notlike "*WSL*" -and
    $_.InterfaceAlias -notlike "*Loopback*"
} | Select-Object InterfaceAlias, IPAddress

Write-Host "URLs disponibles para abrir en Safari (iPhone):" -ForegroundColor Yellow
Write-Host "  - Local PC : http://localhost:3000" -ForegroundColor Gray

if ($ips) {
    foreach ($entry in $ips) {
        $tag = if ($entry.InterfaceAlias -like "*Tailscale*") { "Tailscale" } else { $entry.InterfaceAlias }
        Write-Host ("  - {0,-16}: http://{1}:3000" -f $tag, $entry.IPAddress) -ForegroundColor Green
    }
} else {
    Write-Host "  (No se detectaron interfaces IPv4 activas adicionales)" -ForegroundColor DarkYellow
}

Write-Host ""

# 2. Verificar regla de Firewall de Windows para TCP 3000
$port3000Rule = Get-NetFirewallPortFilter -Protocol TCP | Where-Object { $_.LocalPort -eq "3000" } | ForEach-Object {
    Get-NetFirewallRule -AssociatedNetFirewallPortFilter $_ | Where-Object { $_.Enabled -eq "True" -and $_.Direction -eq "Inbound" -and $_.Action -eq "Allow" }
}

if ($port3000Rule) {
    Write-Host "[OK] Regla de Firewall para TCP 3000 activa." -ForegroundColor Green
} else {
    Write-Host "[AVISO] No se detecto regla de Firewall entrante para el puerto TCP 3000." -ForegroundColor Red
    Write-Host "Si tu iPhone no logra conectar, ejecuta PowerShell como Administrador y corre:" -ForegroundColor Yellow
    Write-Host '  New-NetFirewallRule -DisplayName "Triathlon 5150 Tracker (TCP 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow' -ForegroundColor White
}

Write-Host ""
Write-Host "Iniciando Next.js en 0.0.0.0:3000..." -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Continue"
npm run dev
