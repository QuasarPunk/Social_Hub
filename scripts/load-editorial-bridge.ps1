$env:SOCIAL_HUB_ALT_PROFILES = Join-Path $env:LOCALAPPDATA 'SocialHub/alt-editorial-profiles'
foreach ($profile in @('lamat.md','quasarpunk.md')) {
  if (!(Test-Path -LiteralPath (Join-Path $env:SOCIAL_HUB_ALT_PROFILES $profile) -PathType Leaf)) {
    throw "Falta el perfil local $profile"
  }
}
$keyFile = Join-Path $env:LOCALAPPDATA 'SocialHub/gemini-api-key.dpapi'
$geminiSecret = Get-Content -LiteralPath $keyFile | ConvertTo-SecureString
$env:SOCIAL_HUB_GEMINI_SECRET = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
