param(
  [switch]$Polling,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  docker info --format '{{.ServerVersion}}'
  if ($LASTEXITCODE) { throw 'Docker no responde' }
  $composeDev = @('compose','--env-file','.env.example','-p','social-hub-telegram-dev',
    '-f','compose.telegram-dev.yml','-f','compose.editorial-dev.yml','--profile','multimodal')
  if (!$CheckOnly) {
    $env:TELEGRAM_MULTIMODAL = '1'
    $env:TELEGRAM_POLLING = if ($Polling) { '1' } else { '0' }
    $composeDev += @('-f','compose.gemini.yml','-f','compose.editorial-bridge.yml')
    . (Join-Path $PSScriptRoot 'load-editorial-bridge.ps1')
    try {
      docker @composeDev config --quiet
      if ($LASTEXITCODE) { throw 'Configuracion Compose invalida' }
      docker @composeDev up -d --pull never --no-deps n8n transcriber telegram-relay
      if ($LASTEXITCODE) { throw 'Fallo el arranque de desarrollo' }
    } finally {
      if ($geminiSecret) {
        Remove-Item Env:SOCIAL_HUB_GEMINI_SECRET -ErrorAction SilentlyContinue
        $geminiSecret.Dispose()
      }
    }
  }
  $running = @(docker ps --filter label=com.docker.compose.project=social-hub-telegram-dev --format '{{.Names}}')
  foreach ($name in @('n8n','transcriber','telegram-relay')) {
    if ("social-hub-telegram-dev-${name}-1" -notin $running) { throw "Servicio detenido: $name" }
  }
  $receivers = @(docker ps --format '{{.Names}}' | ForEach-Object {
    $containerName = $_
    docker inspect $containerName --format '{{range .Config.Env}}{{println .}}{{end}}' |
      Where-Object { $_ -eq 'TELEGRAM_EXPECTED_BOT=Test_Social_Hub_bot' }
  })
  if ($receivers.Count -ne 1) { throw 'Se esperaba un solo relay local para el bot de desarrollo' }
  Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'check-telegram-dev.cjs') |
    docker exec -i social-hub-telegram-dev-telegram-relay-1 node -
  if ($LASTEXITCODE) { throw 'Fallo la verificacion de desarrollo' }
  $published = @(docker exec social-hub-telegram-dev-n8n-1 n8n list:workflow --active=true)
  if ($LASTEXITCODE) { throw 'No se pudieron comprobar los workflows publicados' }
  foreach ($stage in @('SH-01','SH-02','SH-03')) {
    if (@($published | Where-Object { $_ -match ('^[^|]+\|' + $stage + ' - ') }).Count -ne 1) {
      throw "Se esperaba un solo workflow publicado para $stage"
    }
  }
} finally {
  Pop-Location
}
