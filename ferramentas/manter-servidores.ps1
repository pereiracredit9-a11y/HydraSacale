# Mantém os servidores locais de pé sem depender da janela que os abriu.
#   HydraScale   127.0.0.1:4747  (node server.mjs)
#   VexaSpam     127.0.0.1:8080  (painel) + 8000 (SaaS) + 8765 (motor do Criador)
# Chamado pelo Agendador de Tarefas ("HydraScale - servidores locais"), que roda
# a cada 5 minutos: o que estiver fora volta sozinho, o que já está de pé fica.
$ErrorActionPreference = 'SilentlyContinue'

function TestaPorta([int]$porta) {
  try {
    $c = New-Object Net.Sockets.TcpClient
    $c.Connect('127.0.0.1', $porta)
    $c.Close()
    return $true
  } catch {
    return $false
  }
}

$raizHydra = 'C:\Users\devzxx\Documents\SEUESTUDIO-novo'

# ── HydraScale (site + API + Companion) ──────────────────────────────────
if (-not (TestaPorta 4747)) {
  $env:ESTUDIO_DEV_HOT = '1'
  $env:ESTUDIO_SEM_SUPABASE = '1'
  $env:NAO_ABRIR = '1'
  Start-Process -FilePath 'C:\Program Files\nodejs\node.exe' `
    -ArgumentList 'server.mjs' `
    -WorkingDirectory $raizHydra `
    -WindowStyle Hidden
  Start-Sleep -Seconds 3
}

# ── VexaSpam (painel 8080, SaaS 8000, motor do Criador 8765) ─────────────
if (-not (TestaPorta 8080)) {
  $dir = 'C:\Users\devzxx\AppData\Local\Programs\VexaSpam'
  if (Test-Path (Join-Path $dir 'run.py')) {
    $env:Path = "$dir\php;$dir\saas_instagram\bin;$dir\browsers\ms-playwright;$env:Path"
    $env:PLAYWRIGHT_BROWSERS_PATH = "$dir\browsers\ms-playwright"
    $env:PYTHONIOENCODING = 'utf-8'
    $env:PYTHONUTF8 = '1'
    $python = Join-Path $dir 'python\python.exe'
    if (-not (Test-Path $python)) { $python = 'python' }
    Start-Process -FilePath $python `
      -ArgumentList 'run.py', '--no-browser' `
      -WorkingDirectory $dir `
      -WindowStyle Hidden
  }
}

# ── Post Easy Creator (app desktop, sem porta própria) ───────────────────
if (-not (Get-Process -Name 'Post Easy Creator' -ErrorAction SilentlyContinue)) {
  $exe = 'C:\Users\devzxx\AppData\Local\Programs\Post Easy Creator\Post Easy Creator.exe'
  if (Test-Path $exe) { Start-Process -FilePath $exe }
}
