# Signs Windows files with a code-signing certificate file (.pfx), for the GitHub Windows build.
# The certificate arrives base64-encoded in $env:PFX and its password in $env:PFX_PASSWORD (GitHub secrets).
# Usage: ./build/sign-win.ps1 <file> [<file> ...]
param([Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)][string[]]$Files)
$ErrorActionPreference = 'Stop'

$signtool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName | Select-Object -Last 1
if (-not $signtool) { throw 'signtool.exe was not found (it comes with the Windows SDK).' }

$pfx = Join-Path $env:RUNNER_TEMP 'codesign.pfx'
[IO.File]::WriteAllBytes($pfx, [Convert]::FromBase64String($env:PFX))
try {
  foreach ($f in $Files) {
    Write-Host "Signing $f"
    & $signtool.FullName sign /f $pfx /p $env:PFX_PASSWORD /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /d 'Choreographers Workbook' $f
    if ($LASTEXITCODE -ne 0) { throw "signtool failed on $f" }
  }
} finally {
  Remove-Item $pfx -Force -ErrorAction SilentlyContinue
}
