# Abre Umbra sola al iniciar sesion en Windows: minimizada, sin navegador y sin permisos de administrador.
# Poner:  powershell -ExecutionPolicy Bypass -File scripts\inicio_automatico.ps1
# Quitar: powershell -ExecutionPolicy Bypass -File scripts\inicio_automatico.ps1 -Quitar
param([switch]$Quitar)
$ErrorActionPreference = 'Stop'
$acceso = Join-Path ([Environment]::GetFolderPath('Startup')) 'Umbra Studio.lnk'
if ($Quitar) {
  if (Test-Path -LiteralPath $acceso) { Remove-Item -LiteralPath $acceso }
  Write-Host 'Umbra ya no se abre sola con Windows.'
  exit 0
}
$raiz = Split-Path -Parent $PSScriptRoot
$l = (New-Object -ComObject WScript.Shell).CreateShortcut($acceso)
$l.TargetPath = Join-Path $raiz 'iniciar.cmd'
$l.Arguments = 'auto'
$l.WorkingDirectory = $raiz
$l.WindowStyle = 7
$l.Save()
Write-Host "Umbra se abrira sola al iniciar sesion en Windows, minimizada. Acceso directo: $acceso"
