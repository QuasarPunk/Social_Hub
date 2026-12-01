param(
  [ValidateSet('gemini', 'ollama')][string]$Provider = 'gemini',
  [switch]$Polling,
  [switch]$Bridge,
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
    if ($Bridge -and $Provider -ne 'gemini') { throw 'Editorial Bridge requiere Gemini' }
    $env:TELEGRAM_MULTIMODAL = '1'
    $env:TELEGRAM_POLLING = if ($Polling) { '1' } else { '0' }
    $env:EDITORIAL_PROVIDER = $Provider
    $services = @('n8n','transcriber','telegram-relay')
    if ($Provider -eq 'gemini') {
      $composeDev += @('-f','compose.gemini.yml')
      if ($Bridge) {
        $env:SOCIAL_HUB_ALT_PROFILES = Join-Path $env:LOCALAPPDATA 'SocialHub/alt-editorial-profiles'
        foreach ($profile in @('lamat.md','quasarpunk.md')) {
          if (!(Test-Path -LiteralPath (Join-Path $env:SOCIAL_HUB_ALT_PROFILES $profile) -PathType Leaf)) {
            throw "Falta el perfil local $profile"
          }
        }
        $composeDev += @('-f','compose.editorial-alt-dev.yml')
      }
      $keyFile = Join-Path $env:LOCALAPPDATA 'SocialHub/gemini-api-key.dpapi'
      $geminiSecret = Get-Content -LiteralPath $keyFile | ConvertTo-SecureString
      $env:SOCIAL_HUB_GEMINI_SECRET = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
    } else {
      $composeDev += @('--profile','editorial-model')
      $services += 'ollama'
    }
    try {
      docker @composeDev config --quiet
      if ($LASTEXITCODE) { throw 'Configuracion Compose invalida' }
      docker @composeDev up -d --pull never --no-deps @services
      if ($LASTEXITCODE) { throw 'Fallo el arranque de desarrollo' }
      if ($Provider -eq 'gemini') {
        docker @composeDev --profile editorial-model stop ollama
        if ($LASTEXITCODE) { throw 'No se pudo detener Ollama de desarrollo' }
      }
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
