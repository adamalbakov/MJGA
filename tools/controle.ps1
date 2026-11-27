# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Adam Albakov
<#
  MJGA — automatische beveiligingscontrole (FUNCTIES.md O 130, P 138)

  Gebruik (vanuit de projectmap):   powershell -ExecutionPolicy Bypass -File tools\controle.ps1
  Resultaat: docs\it-dossier\beveiligingscontrole.md  (en exitcode 1 bij een fout)

  Controleert:
   1. manifest: rechten, host-toegang, content scripts, CSP, geen externally_connectable /
      web_accessible_resources, Firefox data_collection_permissions;
   2. broncode: geen eval/new Function, geen innerHTML/outerHTML/insertAdjacentHTML/document.write,
      geen storage.sync, geen netwerkcode naar andere servers, geen inline scripts of
      event-attributen in de HTML, geen geminimaliseerde of verborgen code;
   3. bibliotheken: welke externe bibliotheken er zijn (SBOM) en, zo ja, npm audit;
   4. de automatische tests (tests\tests.html, via Microsoft Edge zonder venster).

  Dit script haalt niets van internet en wijzigt geen broncode.
#>
param([switch]$ZonderTests)
$ErrorActionPreference = 'Stop'
$wortel = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $wortel
$uitkomsten = New-Object System.Collections.Generic.List[object]
function Uitkomst($groep, $naam, $ok, $detail) { $uitkomsten.Add([pscustomobject]@{ Groep = $groep; Naam = $naam; Ok = $ok; Detail = $detail }) }

# ------------------------------------------------------------------ 1. manifest
$m = Get-Content manifest.json -Raw -Encoding UTF8 | ConvertFrom-Json
$toegelatenRechten = @('storage', 'contextMenus')
$verboden = @('tabs','history','cookies','webRequest','webRequestBlocking','nativeMessaging','debugger','management','scripting','<all_urls>','downloads','bookmarks','topSites','webNavigation','declarativeNetRequest','proxy','privacy','identity','offscreen','clipboardRead')
$rechten = @($m.permissions)
Uitkomst 'Manifest' 'Alleen toegelaten rechten' (@($rechten | Where-Object { $_ -notin $toegelatenRechten }).Count -eq 0) ("permissions: " + ($rechten -join ', '))
Uitkomst 'Manifest' 'Geen verboden rechten' (@($rechten | Where-Object { $_ -in $verboden }).Count -eq 0) ''
$hosts = @($m.host_permissions)
$toegelatenHosts = @('https://juportal.be/*','https://juportal.just.fgov.be/*')
Uitkomst 'Manifest' 'Host-toegang alleen tot Juportal' ((@($hosts | Where-Object { $_ -notin $toegelatenHosts }).Count -eq 0) -and $hosts.Count -gt 0) ("host_permissions: " + ($hosts -join ', '))
$opt = @($m.optional_host_permissions) + @($m.optional_permissions) | Where-Object { $_ }
Uitkomst 'Manifest' 'Optionele rechten (extra bronnen) alleen op vraag' ((@($opt | Where-Object { $_ -in $verboden }).Count -eq 0)) ("optioneel: " + ($(if ($opt) { $opt -join ', ' } else { 'geen' })))
$csMatches = @($m.content_scripts | ForEach-Object { $_.matches })
Uitkomst 'Manifest' 'Content scripts alleen op Juportal' (@($csMatches | Where-Object { $_ -notmatch '^https://juportal(\.just\.fgov)?\.be/' }).Count -eq 0) ("$($csMatches.Count) patronen")
Uitkomst 'Manifest' 'Geen externally_connectable' ($null -eq $m.externally_connectable) ''
Uitkomst 'Manifest' 'Geen web_accessible_resources' ($null -eq $m.web_accessible_resources) ''
$csp = [string]$m.content_security_policy.extension_pages
$cspOk = $csp -match "script-src 'self'" -and $csp -notmatch 'unsafe-eval' -and $csp -notmatch 'unsafe-inline' -and $csp -match "object-src 'none'"
Uitkomst 'Manifest' "Strikte CSP (script-src 'self', geen unsafe-*)" $cspOk $csp
$connect = ([regex]::Match($csp, 'connect-src ([^;]+)')).Groups[1].Value.Trim() -split '\s+'
Uitkomst 'Manifest' 'Netwerk (connect-src) alleen eigen bestanden en Juportal' (@($connect | Where-Object { $_ -notin @("'self'",'https://juportal.be','https://juportal.just.fgov.be') }).Count -eq 0) ($connect -join ' ')
$dcp = $m.browser_specific_settings.gecko.data_collection_permissions.required
Uitkomst 'Manifest' 'Firefox: data_collection_permissions = none' (@($dcp) -contains 'none') (($dcp) -join ', ')
Uitkomst 'Manifest' 'Manifest V3' ($m.manifest_version -eq 3) ''

# ------------------------------------------------------------------ 2. broncode
$bestanden = Get-ChildItem -Path src -Recurse -File
$js = $bestanden | Where-Object { $_.Extension -eq '.js' }
$html = $bestanden | Where-Object { $_.Extension -eq '.html' }
function Zoek($bestanden, $patroon) {
  $treffers = @()
  foreach ($b in $bestanden) {
    $regels = Get-Content $b.FullName -Encoding UTF8
    for ($i = 0; $i -lt $regels.Count; $i++) {
      # Commentaar overslaan, maar code achter een afgesloten /* … */ wel controleren (review BR-18).
      $r = $regels[$i] -replace '/\*.*?\*/', ''
      if ($r -match '^\s*(\*|//|/\*)') { continue }
      if ($r -match 'controle:nagekeken') { continue }   # gekende, nagekeken uitzondering (staat in de lijst hieronder)
      if ($r -match $patroon) { $treffers += ("{0}:{1}" -f ($b.FullName.Substring($wortel.Length + 1)), ($i + 1)) }
    }
  }
  return $treffers
}
$regels = @(
  @('Geen eval / new Function', '\beval\s*\(|new\s+Function\s*\('),
  @('Geen setTimeout/setInterval met tekst', 'set(Timeout|Interval)\s*\(\s*[''"`]'),
  @('Geen innerHTML / outerHTML / insertAdjacentHTML / document.write', '\.(inner|outer)HTML\s*[+]?=|insertAdjacentHTML\s*\(|document\.write(ln)?\s*\('),
  @('Geen storage.sync', 'storage\.sync'),
  @('Geen netwerkcode buiten fetch naar Juportal (XMLHttpRequest, WebSocket, sendBeacon, EventSource)', 'XMLHttpRequest|new\s+WebSocket|sendBeacon|new\s+EventSource'),
  @('Geen http:// (onversleuteld)', 'http://'),
  @('Geen window.postMessage-ontvangst van de pagina', 'addEventListener\(\s*[''"]message[''"]'),
  @('Geen code van buitenaf (import(), importScripts met URL)', 'import\s*\(\s*[''"]https?:|importScripts\s*\(\s*[''"]https?:'),
  @('Geen andere manieren om HTML te zetten (createContextualFragment, srcdoc, setHTMLUnsafe, parseHTMLUnsafe, XMLSerializer)', 'createContextualFragment|srcdoc|setHTMLUnsafe|parseHTMLUnsafe|XMLSerializer'),
  @('Links alleen via JE.el / JE.veiligeLink (geen rechtstreekse .href = of setAttribute(href/src))', '\.(href|src)\s*=(?!=)|setAttribute\(\s*[''"](href|src|action|formaction)[''"]')
)
# Uitzonderingen worden in de code gemarkeerd met het commentaar "controle:nagekeken" en hier opgesomd:
$nagekeken = @(); foreach ($b in $js) { $regelsB = Get-Content $b.FullName -Encoding UTF8; for ($i = 0; $i -lt $regelsB.Count; $i++) { if ($regelsB[$i] -match 'controle:nagekeken') { $nagekeken += ("{0}:{1}" -f ($b.FullName.Substring($wortel.Length + 1)), ($i + 1)) } } }
Uitkomst 'Broncode' 'Nagekeken uitzonderingen (ter informatie)' $true ($(if ($nagekeken.Count) { $nagekeken -join ', ' } else { 'geen' }))
foreach ($r in $regels) {
  $t = Zoek $js $r[1]
  Uitkomst 'Broncode' $r[0] ($t.Count -eq 0) ($(if ($t.Count) { $t -join ', ' } else { 'geen treffers' }))
}
# Andere domeinen dan Juportal in de code (buiten commentaar)
# Uitzondering: src\data\links.js bevat gewone links (R 17) naar vaste openbare bronnen; die worden
# nooit opgehaald, alleen geopend door een klik van de gebruiker. Apart gecontroleerd hieronder.
$linksBestand = $js | Where-Object { $_.FullName -like '*\src\data\links.js' }
$domeinen = Zoek ($js | Where-Object { $_.FullName -notlike '*\src\data\links.js' }) 'https://(?!juportal\.be|juportal\.just\.fgov\.be)[a-z0-9.-]+\.[a-z]{2,}'
Uitkomst 'Broncode' 'Geen adressen van andere servers in de code (behalve de links in src\data\links.js)' ($domeinen.Count -eq 0) ($(if ($domeinen.Count) { $domeinen -join ', ' } else { 'geen treffers' }))
$linkDomeinen = @(); $linkOphalen = @()
if ($linksBestand) {
  $lt = Get-Content $linksBestand.FullName -Raw -Encoding UTF8
  $linkDomeinen = @([regex]::Matches($lt, 'https://([a-z0-9.-]+)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
  $linkOphalen = @(Zoek @($linksBestand) 'fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|new\s+Image')
}
$toegelatenLinks = @('www.dekamer.be', 'curia.europa.eu', 'hudoc.echr.coe.int', 'www.minfin.fgov.be', 'bib.kuleuven.be')
$vreemd = @($linkDomeinen | Where-Object { $toegelatenLinks -notcontains $_ })
Uitkomst 'Broncode' 'Links naar andere bronnen alleen naar vaste adressen en zonder ophalen (src\data\links.js)' (($vreemd.Count -eq 0) -and ($linkOphalen.Count -eq 0)) ("adressen: " + ($linkDomeinen -join ', ') + $(if ($vreemd.Count) { ' — NIET TOEGELATEN: ' + ($vreemd -join ', ') } else { '' }) + $(if ($linkOphalen.Count) { ' — ophalen: ' + ($linkOphalen -join ', ') } else { '' }))
# HTML: geen inline scripts, geen event-attributen, geen inline stijlen, geen externe bronnen
$inline = @(); $events = @(); $stijl = @(); $extern = @()
foreach ($h in $html) {
  $tekst = Get-Content $h.FullName -Raw -Encoding UTF8
  $naam = $h.FullName.Substring($wortel.Length + 1)
  if ($tekst -match '<script(?![^>]*\bsrc=)[^>]*>') { $inline += $naam }
  if ($tekst -match '\son[a-z]+\s*=') { $events += $naam }
  if ($tekst -match '\sstyle\s*=') { $stijl += $naam }
  if ($tekst -match '(src|href)\s*=\s*"(https?:)?//') { $extern += $naam }
}
Uitkomst 'Broncode' 'Geen inline scripts in de HTML' ($inline.Count -eq 0) ($inline -join ', ')
Uitkomst 'Broncode' 'Geen event-attributen (onclick=…) in de HTML' ($events.Count -eq 0) ($events -join ', ')
Uitkomst 'Broncode' 'Geen inline stijlen in de HTML' ($stijl.Count -eq 0) ($stijl -join ', ')
Uitkomst 'Broncode' 'Geen scripts, stijlen of lettertypes van andere websites' ($extern.Count -eq 0) ($extern -join ', ')
# Leesbaarheid: geen geminimaliseerde of verborgen code
$lang = @(); foreach ($b in $js) { if ((Get-Content $b.FullName -Encoding UTF8 | Where-Object { $_.Length -gt 400 }).Count -gt 0) { $lang += $b.Name } }
Uitkomst 'Broncode' 'Leesbare code (geen regels > 400 tekens, niet geminimaliseerd)' ($lang.Count -eq 0) ($lang -join ', ')
$onverwacht = $bestanden | Where-Object { $_.Extension -notin @('.js','.html','.css','.json') -and -not ($_.FullName -match '\\src\\fonts\\[a-z0-9-]+\\' -and ($_.Extension -in @('.ttf','.woff2') -or $_.Name -eq 'OFL.txt')) }
Uitkomst 'Broncode' 'Alleen verwachte bestandstypes in src' (@($onverwacht).Count -eq 0) ((@($onverwacht) | ForEach-Object { $_.Name }) -join ', ')

# Lettertypes: elke map in src\fonts heeft een licentietekst (SIL OFL 1.1), en elk bestand uit
# src\data\lettertypes.js bestaat.
$fontMappen = @(Get-ChildItem -Path src\fonts -Directory -ErrorAction SilentlyContinue)
$zonderOfl = @($fontMappen | Where-Object { -not (Test-Path (Join-Path $_.FullName 'OFL.txt')) -or -not ((Get-Content (Join-Path $_.FullName 'OFL.txt') -Raw) -match 'SIL OPEN FONT LICENSE Version 1\.1') } | ForEach-Object { $_.Name })
Uitkomst 'Lettertypes' 'Elk meegeleverd lettertype met licentietekst SIL OFL 1.1' ($zonderOfl.Count -eq 0) ($(if ($zonderOfl.Count) { 'ontbreekt: ' + ($zonderOfl -join ', ') } else { "$($fontMappen.Count) lettertypes" }))
$paden = [regex]::Matches((Get-Content src\data\lettertypes.js -Raw -Encoding UTF8), "pad: '([^']+)'") | ForEach-Object { $_.Groups[1].Value }
$weg = @($paden | Where-Object { -not (Test-Path -LiteralPath (Join-Path 'src\fonts' $_)) })
Uitkomst 'Lettertypes' 'Alle lettertypebestanden uit de lijst aanwezig' ($weg.Count -eq 0 -and $paden.Count -gt 0) ($(if ($weg.Count) { 'ontbreekt: ' + ($weg -join ', ') } else { "$($paden.Count) bestanden" }))

# Licentie: LICENSE is de GPL-3.0, en elk eigen codebestand heeft de SPDX-regel.
$licOk = (Test-Path LICENSE) -and ((Get-Content LICENSE -Raw) -match 'GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007')
Uitkomst 'Licentie' 'LICENSE bevat de GNU GPL versie 3' $licOk ''
$eigen = Get-ChildItem -Recurse -File -Path src, tests, tools -Include *.js, *.css, *.html, *.ps1 | Where-Object { $_.FullName -notmatch '\\(fixtures|fonts)\\' }
$zonderSpdx = @($eigen | Where-Object { -not ((Get-Content $_.FullName -TotalCount 3 -Encoding UTF8) -match 'SPDX-License-Identifier: GPL-3\.0-or-later') } | ForEach-Object { $_.Name })
Uitkomst 'Licentie' 'Elk eigen codebestand met SPDX-License-Identifier: GPL-3.0-or-later' ($zonderSpdx.Count -eq 0) ($(if ($zonderSpdx.Count) { 'ontbreekt: ' + ($zonderSpdx -join ', ') } else { "$($eigen.Count) bestanden" }))

# ------------------------------------------------------------------ 3. bibliotheken
$pakket = Test-Path package.json
$extLibs = @(Get-ChildItem -Path src -Recurse -File -Include '*.min.js','pdf-lib*','*.bundle.js' -ErrorAction SilentlyContinue)
if (-not $pakket -and $extLibs.Count -eq 0) {
  Uitkomst 'Bibliotheken' 'Externe bibliotheken' $true 'geen (geen package.json, geen meegeleverde bibliotheken) — npm audit niet van toepassing'
} else {
  $npm = Get-Command npm -ErrorAction SilentlyContinue
  if ($pakket -and $npm) {
    $audit = & npm audit --omit=dev --audit-level=moderate 2>&1
    Uitkomst 'Bibliotheken' 'npm audit (gekende kwetsbaarheden)' ($LASTEXITCODE -eq 0) (($audit | Select-Object -Last 3) -join ' ')
  } else {
    Uitkomst 'Bibliotheken' 'npm audit (gekende kwetsbaarheden)' $false 'Er zijn bibliotheken, maar npm is niet beschikbaar: controle niet uitgevoerd.'
  }
}

# ------------------------------------------------------------------ 4. tests
# Syntaxcontrole: elk script apart laden in Microsoft Edge zonder venster en fouten met bestand
# en regel melden (zo wordt een vergeten \' in een tekst meteen gevonden).
if (-not $ZonderTests) {
  $edgeS = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
  if (-not (Test-Path $edgeS)) { $edgeS = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }
  if (Test-Path $edgeS) {
    $syn = Join-Path $env:TEMP 'je-syntax.html'
    $tags = ($js | ForEach-Object { '<script src="file:///' + (($_.FullName -replace '\\', '/') -replace ' ', '%20') + '"></script>' }) -join "`n"
    $html = "<!doctype html><html><head><meta charset=`"utf-8`"></head><body><pre id=`"u`"></pre><script>var f=[];window.onerror=function(m,b,l){if(/SyntaxError/.test(m))f.push(b.split('/').pop()+':'+l+' '+m);};window.chrome={runtime:{},storage:{}};</script>`n$tags`n<script>document.getElementById('u').textContent='SYNTAX:'+(f.length?f.join(' | '):'OK');</script></body></html>"
    [IO.File]::WriteAllText($syn, $html, (New-Object Text.UTF8Encoding $false))
    $uitS = Join-Path $env:TEMP 'je-syntax-dom.html'
    Start-Process -FilePath $edgeS -ArgumentList @('--headless=new','--disable-gpu','--no-first-run',"--user-data-dir=$(Join-Path $env:TEMP 'je-syntax-profiel')",'--allow-file-access-from-files','--virtual-time-budget=5000','--dump-dom',('file:///' + ($syn -replace '\\', '/'))) -RedirectStandardOutput $uitS -Wait -NoNewWindow
    $m3 = [regex]::Match((Get-Content $uitS -Raw -Encoding UTF8), 'SYNTAX:([^<]*)')
    Uitkomst 'Tests' 'Alle scripts zonder syntaxfout' ($m3.Success -and $m3.Groups[1].Value -eq 'OK') ($(if ($m3.Success) { $m3.Groups[1].Value } else { 'geen uitslag' }))
  }
}

if (-not $ZonderTests) {
  $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
  if (-not (Test-Path $edge)) { $edge = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }
  if (Test-Path $edge) {
    $prof = Join-Path $env:TEMP 'je-controle-profiel'
    $uit = Join-Path $env:TEMP 'je-controle-dom.html'
    $url = 'file:///' + (((Resolve-Path 'tests\tests.html').Path -replace '\\', '/') -replace ' ', '%20')
    Start-Process -FilePath $edge -ArgumentList @('--headless=new','--disable-gpu','--no-first-run',"--user-data-dir=$prof",'--allow-file-access-from-files','--virtual-time-budget=20000','--dump-dom',$url) -RedirectStandardOutput $uit -Wait -NoNewWindow
    $dom = Get-Content $uit -Raw -Encoding UTF8
    $m2 = [regex]::Match($dom, 'TESTS: (\d+)/(\d+) geslaagd')
    $ok = $m2.Success -and $m2.Groups[1].Value -eq $m2.Groups[2].Value
    Uitkomst 'Tests' 'Automatische tests (tests\tests.html)' $ok ($(if ($m2.Success) { $m2.Value } else { 'geen uitslag' }))
  } else {
    Uitkomst 'Tests' 'Automatische tests (tests\tests.html)' $false 'Microsoft Edge niet gevonden: tests niet uitgevoerd.'
  }
}

# ------------------------------------------------------------------ verslag
$versie = $m.version
$datum = Get-Date -Format 'yyyy-MM-dd HH:mm'
$fouten = @($uitkomsten | Where-Object { -not $_.Ok })
$lijnen = @("# Beveiligingscontrole / Contrôle de sécurité", "", "Versie / version: **$versie** · Datum / date: $datum · Uitgevoerd met / exécuté avec: ``tools\controle.ps1``", "",
  $(if ($fouten.Count) { "**Resultaat: $($fouten.Count) controle(s) NIET geslaagd.**" } else { "**Resultaat: alle $($uitkomsten.Count) controles geslaagd. / Tous les contrôles réussis.**" }), "",
  "| Groep | Controle | Uitslag | Detail |", "|---|---|---|---|")
foreach ($u in $uitkomsten) { $lijnen += "| $($u.Groep) | $($u.Naam) | $(if ($u.Ok) { 'OK' } else { '**NIET OK**' }) | $(($u.Detail -replace '\|', '/')) |" }
$lijnen += ""
$lijnen += "Opmerking: een linter met beveiligingsregels (ESLint met eslint-plugin-security / no-unsanitized) vraagt Node.js; dit script voert de belangrijkste regels zelf uit. Remarque : un linter avec règles de sécurité (ESLint) nécessite Node.js ; ce script applique lui-même les règles principales."
New-Item -ItemType Directory -Force docs\it-dossier | Out-Null
[IO.File]::WriteAllText((Join-Path $wortel 'docs\it-dossier\beveiligingscontrole.md'), ($lijnen -join "`r`n"), (New-Object Text.UTF8Encoding $false))
foreach ($u in $uitkomsten) { Write-Host ("[{0}] {1} — {2}" -f $(if ($u.Ok) { ' OK ' } else { 'FOUT' }), $u.Naam, $u.Detail) }
if ($fouten.Count) { Write-Host "`n$($fouten.Count) controle(s) niet geslaagd."; exit 1 } else { Write-Host "`nAlle $($uitkomsten.Count) controles geslaagd."; exit 0 }
