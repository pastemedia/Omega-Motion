# SPDX-License-Identifier: GPL-3.0-or-later
# Verify a publisher-signed update without installing it.
param([Parameter(Mandatory=$true)][string]$Installer)
$ErrorActionPreference = 'Stop'
$Installed = Join-Path $env:LOCALAPPDATA 'Programs\Omega Motion\OmegaMotion.exe'
$Current = Get-AuthenticodeSignature -LiteralPath $Installed
$Candidate = Get-AuthenticodeSignature -LiteralPath $Installer
if ($Current.Status -ne 'Valid' -or $Candidate.Status -ne 'Valid') {
  throw 'Both the installed app and installer require valid publisher signatures.'
}
if ($Current.SignerCertificate.Thumbprint -ne $Candidate.SignerCertificate.Thumbprint) {
  throw 'Publisher certificate changed. Verify the release with the publisher.'
}
Write-Output 'Both signatures are valid and the signing certificates match. Check the release version before installing.'
