# Umbra Studio by ShadowYield Networks: comprueba las herramientas e instala solo las que faltan.
# Lo llama iniciar.cmd en cada arranque. Si todo está instalado, termina en un momento sin descargar nada.
# Programas: winget (incluido en Windows 10/11). Módulos de Python: pip. Voz rusa de Piper: Hugging Face (rhasspy/piper-voices).
# No toca las credenciales de Claude: iniciar sesión es un paso manual («claude» y luego /login).
param([string]$ArchivoPath = '')

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Actualizar-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  foreach ($d in @("$env:USERPROFILE\.local\bin", "$env:LOCALAPPDATA\Microsoft\WinGet\Links")) {
    if ((Test-Path $d) -and ($env:Path -notlike "*$d*")) { $env:Path += ";$d" }
  }
  # Python de winget puede quedar fuera del PATH: va delante del acceso directo de Microsoft Store.
  $py = "$env:LOCALAPPDATA\Programs\Python\Python312"
  foreach ($d in @("$py\Scripts", $py)) {
    if ((Test-Path $d) -and ($env:Path -notlike "*$d*")) { $env:Path = "$d;$env:Path" }
  }
}

# Deja en el PATH del usuario (permanente) la carpeta de Python y la de sus programas (yt-dlp), si no estaban.
function Fijar-PathPython {
  $dirs = @(& python -c "import sys, sysconfig, os; print(os.path.dirname(sys.executable)); print(sysconfig.get_path('scripts'))" 2>$null)
  $usuario = [Environment]::GetEnvironmentVariable('Path', 'User')
  $global = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + $usuario
  $existentes = @($global.Split(';') | ForEach-Object { $_.TrimEnd('\') })
  $nuevos = @($dirs | Where-Object { $_ -and ($existentes -notcontains $_.TrimEnd('\')) })
  if ($nuevos) {
    [Environment]::SetEnvironmentVariable('Path', (($nuevos + @($usuario)) -join ';').TrimEnd(';'), 'User')
    Write-Host "PATH del usuario: añadido $($nuevos -join ', ')"
  }
}

function Tiene([string]$cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

# «python» puede ser el acceso directo de Microsoft Store (no es un Python real): se comprueba ejecutándolo.
function Tiene-Python {
  $c = Get-Command python -ErrorAction SilentlyContinue
  if (-not $c -or $c.Source -like '*\WindowsApps\*') { return $false }
  & python -c "import sys" 2>$null
  return $LASTEXITCODE -eq 0
}

$programas = @(
  @{ Nombre = 'Node.js';     Id = 'OpenJS.NodeJS.LTS';    Ok = { Tiene node } },
  @{ Nombre = 'Git';         Id = 'Git.Git';              Ok = { Tiene git } },
  @{ Nombre = 'Python 3.12'; Id = 'Python.Python.3.12';   Ok = { Tiene-Python } },
  @{ Nombre = 'FFmpeg';      Id = 'Gyan.FFmpeg';          Ok = { (Tiene ffmpeg) -and (Tiene ffprobe) } },
  @{ Nombre = 'Claude Code'; Id = 'Anthropic.ClaudeCode'; Ok = { Tiene claude } },
  # Dibuja los personajes 3D (Stickman B8 y Animatomía). Unos 400 MB.
  @{ Nombre = 'Blender';     Id = 'BlenderFoundation.Blender'; Ok = { $env:BLENDER -or (Tiene blender) -or (Test-Path "$env:ProgramFiles\Blender Foundation\Blender *\blender.exe") } }
)
# Módulo de Python => paquete de pip
$modulos = [ordered]@{
  yt_dlp = 'yt-dlp[default]'; edge_tts = 'edge-tts'; numpy = 'numpy'; curl_cffi = 'curl_cffi'
  faster_whisper = 'faster-whisper'; piper = 'piper-tts'
}
$vozDir = if ($env:PIPER_VOICES) { $env:PIPER_VOICES } else { Join-Path $env:USERPROFILE 'tools\piper-voices' }
$vozUrl = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/dmitri/medium'
$vozArchivos = @('ru_RU-dmitri-medium.onnx', 'ru_RU-dmitri-medium.onnx.json')

function Modulos-Faltan {
  if (-not (Tiene-Python)) { return @($modulos.Keys) }
  $lista = (& python -c "import importlib.util as u, sys; print(' '.join(m for m in sys.argv[1:] if not u.find_spec(m)))" @($modulos.Keys) 2>$null)
  if ($LASTEXITCODE -ne 0) { return @($modulos.Keys) }
  return @("$lista".Split(' ', [StringSplitOptions]::RemoveEmptyEntries))
}

Actualizar-Path
$faltanProgramas = @($programas | Where-Object { -not (& $_.Ok) })
$faltanModulos = Modulos-Faltan
$faltanVoz = @($vozArchivos | Where-Object { -not (Test-Path (Join-Path $vozDir $_)) })

if (-not $faltanProgramas -and -not $faltanModulos -and -not $faltanVoz) {
  Write-Host 'Herramientas: todo instalado.'
  exit 0
}

Write-Host ''
Write-Host '=== Umbra Studio: instalando lo que falta ===' -ForegroundColor Cyan
$resumen = @()
$claudeNuevo = $false

if ($faltanProgramas) {
  if (-not (Tiene winget)) {
    Write-Host 'No se encontró winget. Instala «Instalador de aplicación» desde Microsoft Store y vuelve a abrir iniciar.cmd.' -ForegroundColor Yellow
    $faltanProgramas | ForEach-Object { $resumen += "✖ $($_.Nombre): falta (sin winget)" }
  } else {
    foreach ($p in $faltanProgramas) {
      Write-Host "`n» Instalando $($p.Nombre)…" -ForegroundColor Cyan
      winget install --id $p.Id --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
      Actualizar-Path
      if (& $p.Ok) {
        $resumen += "✔ $($p.Nombre): instalado"
        if ($p.Id -eq 'Anthropic.ClaudeCode') { $claudeNuevo = $true }
      } else { $resumen += "✖ $($p.Nombre): no se pudo instalar (winget install --id $($p.Id))" }
    }
  }
}

if (Tiene-Python) { Fijar-PathPython }

if ($faltanModulos) {
  if (Tiene-Python) {
    $paquetes = @($faltanModulos | ForEach-Object { $modulos[$_] })
    Write-Host "`n» Instalando con pip: $($paquetes -join ', ')…" -ForegroundColor Cyan
    & python -m pip install --disable-pip-version-check @paquetes
    $siguenFaltando = Modulos-Faltan
    foreach ($m in $faltanModulos) {
      if ($siguenFaltando -contains $m) { $resumen += "✖ $($modulos[$m]): no se pudo instalar (python -m pip install $($modulos[$m]))" }
      else { $resumen += "✔ $($modulos[$m]): instalado" }
    }
  } else {
    $resumen += '✖ Módulos de Python: falta Python, no se pudieron instalar'
  }
}

if ($faltanVoz) {
  Write-Host "`n» Descargando la voz rusa de Piper en $vozDir…" -ForegroundColor Cyan
  New-Item -ItemType Directory -Force $vozDir | Out-Null
  foreach ($a in $faltanVoz) {
    try {
      Invoke-WebRequest "$vozUrl/$a" -OutFile (Join-Path $vozDir "$a.parcial") -UseBasicParsing
      Move-Item -Force (Join-Path $vozDir "$a.parcial") (Join-Path $vozDir $a)
      $resumen += "✔ Voz rusa de Piper: $a"
    } catch { $resumen += "✖ Voz rusa de Piper: no se pudo descargar $a" }
  }
}

Write-Host "`n=== Resumen ===" -ForegroundColor Cyan
$resumen | ForEach-Object { Write-Host $_ -ForegroundColor $(if ($_.StartsWith('✔')) { 'Green' } else { 'Yellow' }) }
if ($claudeNuevo) {
  Write-Host "`n! Falta un paso tuyo: inicia sesión en Claude. Abre una terminal, ejecuta «claude» y usa /login." -ForegroundColor Yellow
}
Write-Host ''

# iniciar.cmd no ve el PATH nuevo por sí solo: se lo deja en un archivo para que lo cargue.
if ($ArchivoPath) { Set-Content -LiteralPath $ArchivoPath -Value $env:Path -Encoding Default }
if ($resumen | Where-Object { $_.StartsWith('✖') }) { exit 1 }
exit 0
