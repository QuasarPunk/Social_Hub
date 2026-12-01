$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $composeMain = @('compose','--env-file','.env','-p','social_hub',
    '-f','docker-compose.yml','-f','compose.telegram-main.yml','-f','compose.telegram-multimodal-main.yml',
    '-f','compose.editorial-main.yml','-f','compose.gemini.yml','-f','compose.editorial-bridge.yml','--profile','multimodal')
  $env:TELEGRAM_EXPECTED_BOT = 'YourSocialHub_bot'
  $env:TELEGRAM_MULTIMODAL = '1'
  $env:TELEGRAM_POLLING = '1'
  . (Join-Path $PSScriptRoot 'load-editorial-bridge.ps1')
  docker @composeMain config --quiet
  if ($LASTEXITCODE) { throw 'Configuracion de produccion invalida' }
  docker @composeMain up -d --pull never --no-deps telegram-relay
  if ($LASTEXITCODE) { throw 'Fallo el arranque del relay principal' }
} finally {
  if ($geminiSecret) {
    Remove-Item Env:SOCIAL_HUB_GEMINI_SECRET -ErrorAction SilentlyContinue
    $geminiSecret.Dispose()
  }
  Pop-Location
}
