$env:SOCIAL_HUB_ALT_PROFILES = Join-Path $env:LOCALAPPDATA 'SocialHub/alt-editorial-profiles'
if (!(Test-Path -LiteralPath $env:SOCIAL_HUB_ALT_PROFILES -PathType Container)) {
  throw 'Falta el directorio local de perfiles'
}
$keyFile = Join-Path $env:LOCALAPPDATA 'SocialHub/gemini-api-key.dpapi'
$geminiSecret = Get-Content -LiteralPath $keyFile | ConvertTo-SecureString
$env:SOCIAL_HUB_GEMINI_SECRET = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
