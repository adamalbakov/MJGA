# IT-dossier MJGA — versie 0.6.0 (in opbouw)

## 1. Beschrijving (in het kort)

**Naam:** MJGA.

**Wat:** een browserextensie (Chrome, Edge, Firefox; Manifest V3) die Juportal
(https://juportal.be, de openbare databank van Belgische rechtspraak van de FOD Justitie)
gebruiksvriendelijker maakt: een eigen zoekscherm bovenop het zoekformulier van Juportal, en een
rustige leesweergave van beslissingen met referenties in de citeerwijze van de gebruiker.

**Voor wie:** juristen (o.a. fiscalisten) die rechtspraak opzoeken op Juportal.

**Wat ze niet is:** MJGA is een onafhankelijke extensie die werkt met Juportal; geen officiële dienst van de FOD Justitie. Ze gebruikt geen logo of huisstijl van Juportal of de FOD Justitie. Geen dienst op afstand: alles
draait in de browser van de gebruiker.

**Kernprincipe:** de extensie heeft geen enkel gegeven van gebruikers nodig en verzamelt niets.

## 2. Rechten (permissions) en verantwoording

| Recht | Waarvoor | Waarom nodig | Alternatief overwogen |
|---|---|---|---|
| `storage` | Instellingen, bewaarde zoekopdrachten, zoekgeschiedenis en tijdelijke opslag in `chrome.storage.local` (en tijdelijk in `storage.session`). | Zonder opslag geen instellingen en geen cache (de cache ontziet Juportal). | — |
| host `https://juportal.be/*` | Zoekformulier invullen, resultaten en beslissingen lezen, leesweergave tonen, keuzelijsten ophalen. | Kernfunctie. | — |
| host `https://juportal.just.fgov.be/*` | Idem: tweede officieel adres van Juportal. | Gebruikers komen via beide adressen op Juportal. | — |
| `contextMenus` | Menu "Zoek in MJGA" bij rechtsklik op geselecteerde tekst, op elke website (R 16). | De browser geeft de extensie alleen de geselecteerde tekst, en alleen wanneer de gebruiker zelf op het menu klikt. Het zoekscherm wordt dan ingevuld; zoeken gebeurt pas na een klik op "Zoeken". | Host-toegang tot alle sites: geweigerd (veel meer rechten). Dit recht geeft **geen** toegang tot de inhoud of het adres van andere pagina's. |
| `omnibox` (trefwoord `mj`) en `commands` (sneltoets Alt+Shift+M) | Zoeken via de adresbalk ("mj C.19.0550.F") en een sneltoets om het zoekscherm te openen (R 16). | Geen recht in de zin van de browser: de extensie ontvangt alleen wat na "mj" getypt wordt. | — |
| `storage.managed` (schema `beleid-schema.json`) | Beheerinstellingen die de IT-dienst centraal oplegt (zie §6). | Gevraagd door de IT-dienst. Geen extra recht nodig. | — |

**Niet gevraagd:** `<all_urls>`, `tabs`, `history`, `cookies`, `webRequest`, `nativeMessaging`,
`debugger`, `management`, `scripting`, `downloads`, `clipboardRead`, `clipboardWrite`,
`offscreen`, `declarativeNetRequest`, `identity`. Geen `externally_connectable`, geen
`web_accessible_resources`, geen optionele rechten (extra bronnen worden later alleen via
`optional_host_permissions` toegevoegd, pas na een keuze van de gebruiker, en kunnen door beleid
verboden worden).

**Gepland (fase 4, nog niet in deze versie):** optionele bron **Fisconetplus**, de eigen
kennisbank van de FOD Financiën: `optional_host_permissions` voor `https://www.minfin.fgov.be/*`
en `https://eservices.minfin.fgov.be/*`, pas gevraagd wanneer de gebruiker de bron aanzet,
standaard uit en door beleid (`extraBronnenToegestaan`) te verbieden. Alleen opzoekingen na een
klik van de gebruiker (één artikel per keer), met cache.

**Tabbladen zonder het recht `tabs`.** De extensie gebruikt `chrome.tabs.create/update/remove` en
`tabs.sendMessage` alleen voor haar eigen achtergrondtabblad (zie hieronder). Daarvoor is het
recht `tabs` niet nodig; de extensie kan de adressen en titels van andere tabbladen niet lezen.

### Keuze van de manier om een zoekopdracht te versturen (minste rechten)

Juportal vraagt bij elke zoekopdracht een bevestiging "ik ben geen robot" via een token in het
formulier, en de klik op de knop "Zoeken". De extensie mag die controle niet omzeilen.

| Variant | Extra rechten | Respecteert de robotcontrole | Beoordeling |
|---|---|---|---|
| **Achtergrondtabblad** met het echte formulier van Juportal (gekozen) | geen | ja: het echte formulier, met het token en de scripts van Juportal, na een klik van de gebruiker | gekozen |
| Offscreen-document met Juportal in een kader | `offscreen` | technisch onmogelijk: Juportal stuurt `X-Frame-Options: SAMEORIGIN` (vastgesteld 26-11-2026); omzeilen zou extra rechten en het uitschakelen van een beveiliging van Juportal vragen | afgewezen |
| Rechtstreeks verzoek (fetch POST) | geen | nee: het formulier en de scripts van Juportal worden niet gebruikt; dat lijkt op een robot | afgewezen |

Het achtergrondtabblad opent na de klik op "Zoeken", is zichtbaar in de tabbladbalk en sluit
vanzelf zodra de resultaten binnen zijn (of blijft open zolang "meer laden" mogelijk is).

## 3. Privacyverklaring en gegevensstromen

**De extensie verzamelt geen gegevens.** Geen accounts, geen analytics, telemetrie of
foutrapportage, geen configuratie op afstand, geen controle op updates, geen synchronisatie via
het browseraccount (`storage.sync` wordt nergens gebruikt), geen externe lettertypes of CDN's.

### Gegevensstromen

```
Browser van de gebruiker                                 Juportal (FOD Justitie)
┌───────────────────────────────┐                       ┌──────────────────────────┐
│ Zoekscherm (extensiepagina)   │  1. klik "Zoeken"     │                          │
│        │                      │                       │                          │
│        ▼                      │  2. formulier + token │ /zoekmachine/zoekformulier│
│ Achtergrondtabblad Juportal ──┼──────────────────────►│ /zoekmachine/zoekresultaten│
│        │                      │◄──────────────────────┤                          │
│        ▼ 3. resultaten lezen  │                       │                          │
│ Zoekscherm (lokaal tonen)     │                       │                          │
│                               │  4. keuzelijsten      │ /zoekmachine/zoekformulier│
│ Zoekscherm ───────────────────┼─ (max. 1x per week) ─►│ (GET)                    │
│                               │                       │                          │
│ Leesweergave (op Juportal) ───┼─ 5. bij cassatiearrest│ /content/ECLI…CONC…      │
│                               │   1 opvraging conclusie│ (GET)                    │
│                               │  6. op klik: andere   │ /content/ECLI…/NL|FR     │
│                               │     taal, pdf         │ /JUPORTAwork/….pdf       │
│ chrome.storage.local (lokaal) │                       │                          │
└───────────────────────────────┘                       └──────────────────────────┘
          Geen enkele andere bestemming.
```

- **Wat Juportal ontvangt:** hetzelfde als bij gewoon gebruik van de website: de zoekcriteria, de
  cookies van Juportal en de gebruikelijke gegevens van de browser. De verborgen locatievelden van
  het Juportal-formulier (`latitude`, `longitude`, …) laat de extensie altijd leeg.
- **Wat lokaal bewaard wordt:** instellingen; bewaarde zoekopdrachten; zoekgeschiedenis (standaard
  **uit**, met een waarschuwing dat zoekopdrachten gegevens van belastingplichtigen kunnen
  bevatten); tijdelijke opslag van resultaten, keuzelijsten, conclusies en (de gelezen tekst van)
  taalversies, en in welke talen een geopende beslissing op Juportal staat (voor het label "Alleen FR" in de resultaten). Tijdelijke opslag en geschiedenis worden automatisch gewist na een instelbare termijn
  (standaard 30 dagen); items groter dan ±1,5 MB worden niet bewaard. In een incognitovenster wordt
  niets in de geschiedenis of de tijdelijke opslag bewaard. Lopende zoekopdrachten staan enkel in
  `storage.session` (gewist bij het sluiten van de browser). Knop **"Alle gegevens van de extensie
  wissen"** in de instellingen.
- **Bewaarde beslissingen** (R 15): alleen de gegevens om ze terug te vinden (ECLI, rechtscollege, datum, rolnummer, eigen naam), lokaal, tot de gebruiker ze verwijdert.
- **Markeringen en notities** (R 3): per ECLI de gemarkeerde tekst met een stukje tekst ervoor en erna (om de plaats terug te vinden), de kleur, het nummer van de overweging en de eventuele notitie. Lokaal, alleen op uitdrukkelijke keuze van de gebruiker (hij markeert zelf), niet automatisch gewist; verdwijnen met "Alle gegevens wissen". Notities zijn uitschakelbaar door de gebruiker en door de IT-dienst (beleid `notitiesToegestaan`); uitzetten wist de bestaande notities. Bij elke notitie staat de waarschuwing dat er geen gegevens van belastingplichtigen in horen (beroepsgeheim). Back-up als bestand (JSON) alleen op klik van de gebruiker; bij terugzetten wordt het bestand als onbetrouwbare invoer volledig nagekeken (vaste kleuren, lengtes, ECLI-vorm, links alleen naar Juportal).
- **Alles wissen** (review BR6-01): "Alle gegevens van de extensie wissen" wist ook de bibliotheek in IndexedDB.
- **Incognito** (BR6-07): bibliotheek, markeringen en notities worden ook in een incognitovenster bewaard als de gebruiker ze uitdrukkelijk bewaart (tijdelijke opslag en geschiedenis niet).
- **Bibliotheek** (R 4): bewaarde beslissingen met hun tekst in IndexedDB van de extensie (database `mjga`), nooit in de opslag van de Juportal-pagina: de leesweergave stuurt de gelezen tekststructuur via een bericht (`je:bib`) naar de achtergrond, die afzender en vorm controleert en alles zuivert (vaste velden, lengtes, ECLI-vorm, alleen toegelaten tekstknopen, links alleen https). Alleen op uitdrukkelijke keuze ("Bewaar"); niet automatisch gewist; weg met "Alle gegevens wissen" of per beslissing. Back-up als bestand op klik; terugzetten met volledige controle.
- **Downloaden van een selectie** (R 6): beslissingen één voor één opgehaald bij Juportal (pauze 1,5 s, eerst de tijdelijke opslag, maximum 50 per keer, annuleren). Bestanden worden lokaal gemaakt (zip met eigen code, zonder externe bibliotheek) en bewaard via een blob-adres en het `download`-kenmerk: **geen** `downloads`-recht nodig. Het gebundelde document opent als lokale pagina zonder scripts (eigen CSP `default-src 'none'`). Geen pdf-bibliotheek: officiële pdf's van Juportal waar die bestaan, anders HTML.
- **Lees later en leesplaats** (R 17): lijst "Lees later" (zelfde gegevens als bewaarde beslissingen); leesplaats per ECLI (alleen een percentage) in de tijdelijke opslag, automatisch gewist na de ingestelde termijn; niet in een incognitovenster.
- **Resultaten** (stap 7): tijdlijn, eigen rangschikking en het groeperen van arrest en conclusie gebeuren lokaal op de al geladen resultaten. "Passages" haalt één beslissing op, alleen na een klik, eerst uit de tijdelijke opslag. "Nieuw sinds vorige keer" bewaart per bewaarde zoekopdracht de gevonden ECLI's (hoogstens 3000, voor hoogstens 200 zoekopdrachten), lokaal.
- **Zelftest** (R 22): alleen na een klik in de instellingen; hoogstens drie leesverzoeken naar Juportal (zoekformulier, één bekende beslissing, kop van één pdf). Het formulier wordt nooit verstuurd. Uitslag alleen op het scherm.
- **Afdrukweergave** (R 21): de leesweergave voegt een stijl toe met de referentie als voettekst; de tekst daarvan wordt ontsnapt (aanhalingstekens, backslashes, regeleinden, < en >), zodat er alleen tekst in de stijl komt.
- **"Wat is nieuw" en herinneringen** (R 22): na een update bewaart de achtergrond enkel het versienummer om één melding te tonen; geen verbinding met een server. De herinnering om een back-up te maken bewaart enkel twee tijdstippen.
- **Gelezen en "Nieuw op Juportal"** (R 20): lijst van geopende ECLI's (hoogstens 5000) en de ECLI's van de laatste "Nieuw op Juportal" (voor het aantal op de knop), lokaal. "Nieuw op Juportal" is één gewone zoekopdracht via het formulier van Juportal, pas na een klik op "Tonen"; er wordt nooit op de achtergrond gezocht.
- **Links naar andere bronnen** (R 17): verwijzingen in de tekst naar het Hof van Justitie (curia.europa.eu), het EHRM (hudoc.echr.coe.int) en parlementaire stukken van de Kamer (www.dekamer.be) worden gewone links. De extensie haalt daar **niets** op en heeft er **geen** recht voor nodig: de browser opent de link pas na een klik, in een nieuw tabblad. Alle adressen staan in één bestand (`src/data/links.js`); `tools/controle.ps1` controleert dat er geen andere adressen zijn en dat dat bestand niets ophaalt. Alleen vastgestelde adresvormen; anders een zoeklink of geen link. Sinds stap 5 ook Fisconetplus (www.minfin.fgov.be, zoekpagina; standaard uit, uitschakelbaar door beleid `extraBronnenToegestaan`) en het tijdschriftarchief van de KU Leuven (bib.kuleuven.be). Omdat er niets wordt opgehaald, is hiervoor geen optionele host-toestemming nodig.
- **Verzoeken zonder klik** (beperkt en gecachet): het Juportal-zoekformulier (keuzelijsten,
  hoogstens eens per 7 dagen bij het openen van het zoekscherm) en, bij het openen van een
  cassatiearrest, één verzoek om na te gaan of er een gepubliceerde conclusie is (7 dagen
  gecachet). Beide gaan uitsluitend naar Juportal.
- **Notities en markeringen** (nog niet gebouwd, fase 3): alleen lokaal, met een waarschuwing dat
  er geen gegevens van belastingplichtigen in horen (beroepsgeheim), volledig uit te schakelen,
  ook door beleid. Export alleen als bestand dat de gebruiker zelf bewaart.
- **AI:** "Kopieer voor AI" staat standaard uit, kopieert alleen naar het klembord (de extensie
  stuurt zelf niets naar een AI-dienst) en kan door beleid uitgeschakeld worden.

## 4. Licentie en externe onderdelen (SBOM)

**Licentie van MJGA:** GNU General Public License versie 3 of later (`GPL-3.0-or-later`), copyright (C) 2026 Adam Albakov. Volledige tekst in `LICENSE`; elk eigen codebestand begint met `SPDX-License-Identifier: GPL-3.0-or-later`. De broncode is openbaar, zodat iedereen kan nagaan wat de extensie doet. Externe onderdelen met licentie en verenigbaarheid met de GPL: `THIRD_PARTY_NOTICES.md`.


Zie [sbom.md](sbom.md). Huidige stand: **geen externe codebibliotheken**; wel elf **lettertypes** onder de SIL Open Font License 1.1, ongewijzigd meegeleverd (met licentietekst, bron, versie en controlesom in de SBOM), alleen geladen wanneer de gebruiker ze kiest. Op Juportal geeft de achtergrond de bytes van een gekozen lettertype door aan de leesweergave (alleen lettertypes uit de vaste lijst), zodat er geen `web_accessible_resources` nodig zijn. Alle code is eigen,
leesbare JavaScript, niet geminimaliseerd of geobfusceerd.

## 5. Beveiligingsmaatregelen en controles

- **Content Security Policy** (extensiepagina's): `default-src 'self'; script-src 'self';
  object-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self';
  connect-src 'self' https://juportal.be https://juportal.just.fgov.be; frame-src 'none';
  base-uri 'none'; form-action 'none'`.
- **Geen** `eval`, `new Function`, inline scripts, event-attributen of inline stijlen.
- **Geen `innerHTML`** (ook niet `outerHTML`, `insertAdjacentHTML`, `document.write`): alle schermen
  worden opgebouwd met DOM-elementen; tekst wordt altijd als tekst ingevoegd.
- **Inhoud van Juportal = onbetrouwbare invoer:** pagina's worden gelezen met `DOMParser` (inert,
  geen scripts) of in het content script; alleen tekst, links en eenvoudige opmaak worden
  overgenomen, via een gestructureerde tussenvorm. Links: alleen `https:`; links naar beslissingen
  alleen naar Juportal.
- **Berichten** tussen de onderdelen worden gecontroleerd op afzender (eigen extensie, juist
  onderdeel, juiste website) en vorm. Gegevens uit URL's (bv. zoektermen in `#je=…`, opgeslagen
  zoekopdrachten in `#z=…`) worden streng nagekeken en beperkt. De link "Origineel op Juportal" gebruikt de vaste vlag `#je-origineel`: die wordt alleen letterlijk vergeleken en toont de pagina van Juportal zonder leesweergave.
- **Automatische controle** bij elke versie: `tools/controle.ps1` (rechten, CSP, verboden
  constructies, netwerkadressen, bibliotheken, tests). Laatste uitslag:
  [beveiligingscontrole.md](beveiligingscontrole.md).
- **Automatische tests:** `tests/tests.html` (herkenning op voorbeeldpagina's, zuivering van
  kwaadaardige inhoud, vertalingen, kleurcontrast).
- **Onafhankelijke review** vóór elke publicatie: [beveiligingsreview.md](beveiligingsreview.md).
- **Reproduceerbaar pakket:** `tools/bouw.ps1` maakt `dist/mjga-<versie>-chrome.zip`
  (Chrome en Edge; manifest zonder Firefox-onderdelen) en `…-firefox.zip`, elk met
  SHA-256-controlesom; dezelfde broncode geeft dezelfde pakketten. De pakketten bevatten geen tests
  of documentatie. Geen build-stap haalt iets van internet.
- **Minimale browserversie:** Chrome/Edge 121, Firefox 128 (nodig voor `storage.session`).
- **Aanvaarde restrisico's** (zie de review, BR-10/11/12): externe `https:`-links in de tekst van
  een beslissing (bv. ELI-links naar Justel) blijven klikbaar en openen in een nieuw tabblad zonder
  verwijzer; wat de extensie in de Juportal-pagina toont, is zichtbaar voor de scripts van Juportal
  (gedeelde pagina). Sinds de review van 0.6.0 (BR6-02) komt de tekst van notities nooit in de Juportal-pagina: notities lees en schrijf je alleen op een pagina van de extensie; in de pagina staan enkel de gemarkeerde tekst (die al van Juportal komt) en de vermelding "met notitie". Juportal kan wel zien welke passages gemarkeerd zijn en of een beslissing in de bibliotheek staat (BR6-08); de resultaten komen van
  Juportal en worden enkel als tekst getoond, met links die op Juportal blijven.

## 6. Beheerinstellingen (managed storage)

| Sleutel | Type | Standaard (geen beleid) | Effect bij `false` |
|---|---|---|---|
| `aiToegestaan` | boolean | `true` (maar de functie zelf staat standaard **uit**) | "Kopieer voor AI" en latere AI-functies uitgeschakeld en niet aan te zetten |
| `notitiesToegestaan` | boolean | `true` | Notities bij markeringen toegestaan. `false`: geen notities (knoppen verdwijnen, bestaande notities worden niet getoond, niet teruggezet uit een back-up en niet geëxporteerd). |
| `extraBronnenToegestaan` | boolean | `true` (maar alle extra bronnen staan standaard **uit**) | Fisconetplus-links (artikelmenu, "Ook zoeken op"). `false`: die links verdwijnen. De gewone links naar curia, HUDOC, de Kamer en de KU Leuven vallen er (nog) niet onder (BR6-08). |
| `exportToegestaan` | boolean | `true` | Geen pdf-download door de extensie. Kopiëren van een referentie of een link blijft mogelijk (dat is geen export van bestanden). |

Wat vandaag **effectief afgedwongen** wordt: `aiToegestaan` en `exportToegestaan` (pdf). Bij elke
nieuwe functie die onder een sleutel valt, wordt de controle toegevoegd en deze tabel bijgewerkt.

Wat de IT-dienst vastlegt, kan de gebruiker niet wijzigen; de instellingenpagina toont het.
**Bewuste keuze ("fail-open"):** is er geen beleid, of kan het niet gelezen worden (bv. een
tikfout in `policies.json` in Firefox), dan gelden de gewone standaarden. Die zijn al voorzichtig
(AI-kopie staat standaard uit). Controleer na het uitrollen op de instellingenpagina dat de
vastgelegde regels als "vastgelegd door de IT-dienst" getoond worden.
Voorbeelden voor Chrome, Edge en Firefox: [beleid-voorbeeld.md](beleid-voorbeeld.md).

## 7. Updates, verspreiding en contact

- **Verspreiding:** als niet-openbare ("unlisted") extensie in de Chrome Web Store en/of Edge
  Add-ons, of als pakket (`tools/bouw.ps1`) dat de IT-dienst zelf verspreidt (bv. via
  `ExtensionInstallForcelist` / eigen update-server). Keuze volgens de procedure van de IT-dienst.
- **Updates:** alleen via de webwinkel of de IT-dienst; de extensie controleert zelf nooit op
  updates. Elke versie heeft een versienummer en een vermelding in `CHANGELOG.md`.
- **Procedure bij een nieuwe versie:** wijzigingen + CHANGELOG → `tools/controle.ps1` →
  onafhankelijke review → `tools/bouw.ps1` (zip + SHA-256) → IT-dossier bijwerken → publicatie of
  overdracht aan de IT-dienst.
- **Contactpersoon onderhoud en incidenten:** Adam Albakov, adam.albakov@hotmail.com.
  Zie ook `SECURITY.md`.

## 8. Aanbevelingen voor de opdrachtgever (organisatorisch)

- Tweestapsverificatie op alle accounts waarmee de extensie gepubliceerd of beheerd wordt
  (GitHub, Chrome Web Store, Edge Add-ons), met een apart account alleen voor de extensie.
- De extensie nooit verkopen of overdragen aan derden.
- Bij publicatie de broncode openbaar maken, zodat iedereen kan nagaan dat ze niets verzamelt.
