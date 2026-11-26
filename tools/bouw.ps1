# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Adam Albakov
<#
  MJGA — pakketten bouwen voor verspreiding (FUNCTIES.md O 134)

  Gebruik (vanuit de projectmap):   powershell -ExecutionPolicy Bypass -File tools\bouw.ps1
  Resultaat:
    dist\mjga-<versie>-chrome.zip   (Chrome en Edge)   + .sha256
    dist\mjga-<versie>-firefox.zip  (Firefox)          + .sha256

  - Voert eerst tools\controle.ps1 uit; stopt als een controle faalt.
  - Neemt alleen op wat de extensie nodig heeft: manifest.json, beleid-schema.json, icons\, src\.
    Geen tests, documentatie of hulpscripts.
  - Chrome-pakket: manifest zonder "background.scripts" en zonder "browser_specific_settings"
    (enkel voor Firefox; review BR-17). Firefox-pakket: manifest zoals in de broncode.
  - Haalt niets van internet (geen build-stappen met downloads).
  - Reproduceerbaar: vaste volgorde van de bestanden en vaste datum in het zip-bestand, zodat
    dezelfde broncode hetzelfde pakket (en dezelfde controlesom) oplevert.
#>
$ErrorActionPreference = 'Stop'
$wortel = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $wortel

& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $wortel 'tools\controle.ps1')
if ($LASTEXITCODE -ne 0) { Write-Host 'Beveiligingscontrole niet geslaagd: geen pakket gemaakt.'; exit 1 }

$manifestTekst = [IO.File]::ReadAllText((Join-Path $wortel 'manifest.json'), [Text.Encoding]::UTF8)
$m = $manifestTekst | ConvertFrom-Json
$versie = $m.version
New-Item -ItemType Directory -Force dist | Out-Null

$bestanden = @('beleid-schema.json') +
  (Get-ChildItem icons -File -Recurse | ForEach-Object { $_.FullName.Substring($wortel.Length + 1) }) +
  (Get-ChildItem src -File -Recurse | ForEach-Object { $_.FullName.Substring($wortel.Length + 1) })
$bestanden = @('manifest.json') + ($bestanden | ForEach-Object { $_ -replace '\\', '/' } | Sort-Object -CaseSensitive)

# Chrome-manifest: Firefox-onderdelen weglaten.
$chrome = $manifestTekst | ConvertFrom-Json
$chrome.background = [pscustomobject]@{ service_worker = $m.background.service_worker }
$chrome.PSObject.Properties.Remove('browser_specific_settings')
$chromeManifest = (New-Object Text.UTF8Encoding $false).GetBytes(($chrome | ConvertTo-Json -Depth 20))
$firefoxManifest = [IO.File]::ReadAllBytes((Join-Path $wortel 'manifest.json'))

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$vasteDatum = [DateTimeOffset]::new(2020, 1, 1, 0, 0, 0, [TimeSpan]::Zero)

function New-Pakket([string]$soort, [byte[]]$manifest) {
  $zip = Join-Path $wortel "dist\mjga-$versie-$soort.zip"
  if (Test-Path $zip) { Remove-Item $zip -Force }
  $stroom = [IO.File]::Open($zip, [IO.FileMode]::CreateNew)
  $archief = New-Object IO.Compression.ZipArchive($stroom, [IO.Compression.ZipArchiveMode]::Create)
  foreach ($b in $bestanden) {
    $ingang = $archief.CreateEntry($b, [IO.Compression.CompressionLevel]::Optimal)
    $ingang.LastWriteTime = $vasteDatum
    $schrijf = $ingang.Open()
    $inhoud = if ($b -eq 'manifest.json') { $manifest } else { [IO.File]::ReadAllBytes((Join-Path $wortel $b)) }
    $schrijf.Write($inhoud, 0, $inhoud.Length)
    $schrijf.Dispose()
  }
  $archief.Dispose(); $stroom.Dispose()
  $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
  [IO.File]::WriteAllText("$zip.sha256", "$hash  mjga-$versie-$soort.zip`n", (New-Object Text.UTF8Encoding $false))
  Write-Host "Pakket ($soort): $zip"
  Write-Host "  SHA-256: $hash"
}

New-Pakket 'chrome' $chromeManifest
New-Pakket 'firefox' $firefoxManifest
Write-Host "Bestanden per pakket: $($bestanden.Count)"
