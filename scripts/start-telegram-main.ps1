param(
  [ValidateSet('gemini', 'ollama', 'capture')][string]$Provider = 'gemini'
)

$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $composeMain = @('compose','--env-file','.env','-p','social_hub',
    '-f','docker-compose.yml','-f','compose.telegram-main.yml','-f','compose.telegram-multimodal-main.yml',
    '--profile','multimodal')
  $env:TELEGRAM_EXPECTED_BOT = 'YourSocialHub_bot'
  $env:TELEGRAM_MULTIMODAL = '1'
  $env:TELEGRAM_POLLING = '1'
  $env:EDITORIAL_PROVIDER = $Provider
  $services = @('telegram-relay')
  if ($Provider -ne 'capture') { $composeMain += @('-f','compose.editorial-main.yml') }
  if ($Provider -eq 'ollama') {
    $composeMain += @('--profile','editorial-model')
    $services += 'ollama'
  }
  if ($Provider -eq 'gemini') {
    $composeMain += @('-f','compose.gemini.yml')
    $keyFile = Join-Path $env:LOCALAPPDATA 'SocialHub/gemini-api-key.dpapi'
    $geminiSecret = Get-Content -LiteralPath $keyFile | ConvertTo-SecureString
    $env:SOCIAL_HUB_GEMINI_SECRET = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
  }
  docker @composeMain config --quiet
  if ($LASTEXITCODE) { throw 'Configuracion de produccion invalida' }
  docker @composeMain up -d --pull never --no-deps @services
  if ($LASTEXITCODE) { throw 'Fallo el arranque del relay principal' }
  if ($Provider -eq 'gemini') {
    $local = docker ps -q --filter label=com.docker.compose.project=social_hub --filter label=com.docker.compose.service=ollama
    if ($local) {
      docker @composeMain --profile editorial-model stop ollama
      if ($LASTEXITCODE) { throw 'No se pudo detener Ollama principal' }
    }
  }
} finally {
  if ($geminiSecret) {
    Remove-Item Env:SOCIAL_HUB_GEMINI_SECRET -ErrorAction SilentlyContinue
    $geminiSecret.Dispose()
  }
  Pop-Location
}
