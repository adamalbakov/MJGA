# Beveiligingscontrole / Contrôle de sécurité

Versie / version: **0.6.0** · Datum / date: 2026-11-27 13:45 · Uitgevoerd met / exécuté avec: `tools\controle.ps1`

**Resultaat: alle 37 controles geslaagd. / Tous les contrôles réussis.**

| Groep | Controle | Uitslag | Detail |
|---|---|---|---|
| Manifest | Alleen toegelaten rechten | OK | permissions: storage, contextMenus |
| Manifest | Geen verboden rechten | OK |  |
| Manifest | Host-toegang alleen tot Juportal | OK | host_permissions: https://juportal.be/*, https://juportal.just.fgov.be/* |
| Manifest | Optionele rechten (extra bronnen) alleen op vraag | OK | optioneel: geen |
| Manifest | Content scripts alleen op Juportal | OK | 10 patronen |
| Manifest | Geen externally_connectable | OK |  |
| Manifest | Geen web_accessible_resources | OK |  |
| Manifest | Strikte CSP (script-src 'self', geen unsafe-*) | OK | default-src 'self'; script-src 'self'; object-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://juportal.be https://juportal.just.fgov.be; frame-src 'none'; base-uri 'none'; form-action 'none' |
| Manifest | Netwerk (connect-src) alleen eigen bestanden en Juportal | OK | 'self' https://juportal.be https://juportal.just.fgov.be |
| Manifest | Firefox: data_collection_permissions = none | OK | none |
| Manifest | Manifest V3 | OK |  |
| Broncode | Nagekeken uitzonderingen (ter informatie) | OK | src\content\beslissing.js:1433, src\content\beslissing.js:1688, src\pages\download.js:167, src\pages\opties.js:212, src\shared\uitvoer.js:94 |
| Broncode | Geen eval / new Function | OK | geen treffers |
| Broncode | Geen setTimeout/setInterval met tekst | OK | geen treffers |
| Broncode | Geen innerHTML / outerHTML / insertAdjacentHTML / document.write | OK | geen treffers |
| Broncode | Geen storage.sync | OK | geen treffers |
| Broncode | Geen netwerkcode buiten fetch naar Juportal (XMLHttpRequest, WebSocket, sendBeacon, EventSource) | OK | geen treffers |
| Broncode | Geen http:// (onversleuteld) | OK | geen treffers |
| Broncode | Geen window.postMessage-ontvangst van de pagina | OK | geen treffers |
| Broncode | Geen code van buitenaf (import(), importScripts met URL) | OK | geen treffers |
| Broncode | Geen andere manieren om HTML te zetten (createContextualFragment, srcdoc, setHTMLUnsafe, parseHTMLUnsafe, XMLSerializer) | OK | geen treffers |
| Broncode | Links alleen via JE.el / JE.veiligeLink (geen rechtstreekse .href = of setAttribute(href/src)) | OK | geen treffers |
| Broncode | Geen adressen van andere servers in de code (behalve de links in src\data\links.js) | OK | geen treffers |
| Broncode | Links naar andere bronnen alleen naar vaste adressen en zonder ophalen (src\data\links.js) | OK | adressen: bib.kuleuven.be, curia.europa.eu, hudoc.echr.coe.int, www.dekamer.be, www.minfin.fgov.be |
| Broncode | Geen inline scripts in de HTML | OK |  |
| Broncode | Geen event-attributen (onclick=…) in de HTML | OK |  |
| Broncode | Geen inline stijlen in de HTML | OK |  |
| Broncode | Geen scripts, stijlen of lettertypes van andere websites | OK |  |
| Broncode | Leesbare code (geen regels > 400 tekens, niet geminimaliseerd) | OK |  |
| Broncode | Alleen verwachte bestandstypes in src | OK |  |
| Lettertypes | Elk meegeleverd lettertype met licentietekst SIL OFL 1.1 | OK | 11 lettertypes |
| Lettertypes | Alle lettertypebestanden uit de lijst aanwezig | OK | 25 bestanden |
| Licentie | LICENSE bevat de GNU GPL versie 3 | OK |  |
| Licentie | Elk eigen codebestand met SPDX-License-Identifier: GPL-3.0-or-later | OK | 45 bestanden |
| Bibliotheken | Externe bibliotheken | OK | geen (geen package.json, geen meegeleverde bibliotheken) — npm audit niet van toepassing |
| Tests | Alle scripts zonder syntaxfout | OK | OK |
| Tests | Automatische tests (tests\tests.html) | OK | TESTS: 274/274 geslaagd |

Opmerking: een linter met beveiligingsregels (ESLint met eslint-plugin-security / no-unsanitized) vraagt Node.js; dit script voert de belangrijkste regels zelf uit. Remarque : un linter avec règles de sécurité (ESLint) nécessite Node.js ; ce script applique lui-même les règles principales.