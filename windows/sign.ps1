# SPDX-License-Identifier: GPL-3.0-or-later
param([Parameter(Mandatory=$true)][string]$Thumbprint)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
function Sign-MotionBinary([string]$File) {
    signtool.exe sign /sha1 $Thumbprint /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 $File
    if ($LASTEXITCODE) { throw "Signing failed for $File" }
    signtool.exe verify /pa $File
    if ($LASTEXITCODE) { throw "Certificate verification failed for $File" }
}
Sign-MotionBinary 'dist\OmegaMotion.exe'
makensis.exe windows\setup.nsi
if ($LASTEXITCODE) { throw 'Installer build failed' }
Sign-MotionBinary 'dist\OmegaMotion-Setup.exe'
