# MJGA

*Make Juportal Great Again\* — \*voor het eerst*

Browserextensie (Chrome, Edge en Firefox, Manifest V3) die Juportal, de openbare databank van
Belgische rechtspraak, gebruiksvriendelijker maakt, met een eigen zoekscherm.
MJGA is een onafhankelijke extensie die werkt met Juportal. Het is geen officiële dienst van de FOD Justitie.

## Installeren (ontwikkelversie)

**Chrome / Edge**
1. Ga naar `chrome://extensions` (Edge: `edge://extensions`).
2. Zet **Ontwikkelaarsmodus** aan.
3. Klik op **Uitgepakte extensie laden** en kies deze map (de map met `manifest.json`).
4. Klik op het icoon (blauw vergrootglas) in de werkbalk: het zoekscherm opent.

**Firefox** (vanaf versie 128)
1. Ga naar `about:debugging#/runtime/this-firefox`.
2. Klik op **Tijdelijke add-on laden** en kies `manifest.json`.
3. Vraagt het zoekscherm om toegang tot juportal.be, klik dan op de knop om die te geven.

## Hoe het zoeken werkt

- Je typt in het eigen zoekscherm en klikt op **Zoeken**.
- De extensie opent dan het echte zoekformulier van Juportal in een achtergrondtabblad, vult het in
  (met het token van Juportal zelf) en klikt op Juportal's eigen knop "Zoeken". De resultaten
  worden gelezen en in het zoekscherm getoond; daarna sluit het tabblad.
- Er wordt nooit automatisch of op de achtergrond gezocht. Een echte captcha wordt nooit omzeild:
  dan wordt het Juportal-tabblad getoond om ze zelf in te vullen.
- Opgehaalde resultaten worden tijdelijk bewaard (standaard 30 dagen, instelbaar; daarna automatisch gewist): dezelfde zoekopdracht
  opnieuw is meteen klaar, zonder Juportal te belasten.
- De verborgen locatievelden van het Juportal-formulier worden altijd leeg gelaten.

## Een beslissing lezen

Open je een beslissing op Juportal (`/content/ECLI…`), dan toont de extensie ze in een
**leesweergave**: grote, rustige letters, duidelijke koppen, een inhoudstafel met snelknoppen
naar de beoordeling en de beslissing, voetnoten naast de tekst, en bovenaan de referentie in
jouw citeerwijze. Met **Originele weergave** schakel je terug naar Juportal zelf.

- **Leesinstellingen**: lettertype, grootte, regelafstand, regelbreedte, uitlijning, kleur
  (licht, sepia, donker), voetnoten naast de tekst of onderaan. Elke wijziging zie je meteen.
- **Kernoverwegingen** bij het Hof van Cassatie krijgen automatisch een gele achtergrond
  (uit te schakelen).
- **Klikbare** ECLI-nummers, rolnummers en wetsartikelen (die laatste twee openen het zoekscherm).
- **Conclusie van het OM**: bij een cassatiearrest kijkt de extensie of er een gepubliceerde
  conclusie is (één opvraging, daarna bewaard) en vermeldt ze in de referentie.
- **Kopiëren**: wie tekst kopieert, krijgt de referentie er automatisch bij.
  **Kopieer voor AI** kopieert de tekst met de referentie en een opdracht naar keuze.
- **Pdf downloaden** met een vaste bestandsnaam, bv. `Cass. 2023-01-09 C.22.0231.N.pdf`.
- **NL en FR naast elkaar** bij vertaalde arresten (de andere versie wordt pas na een klik opgehaald).
- Sneltoetsen: `n` / `Shift+n` volgende / vorige zoekterm, `+` / `-` letters groter / kleiner.

## Beveiliging, pakket en IT-dossier

- **Rechten:** alleen `storage` en toegang tot `juportal.be` / `juportal.just.fgov.be`.
- **Beveiligingscontrole:** `powershell -ExecutionPolicy Bypass -File tools\controle.ps1`
  (rechten, CSP, verboden constructies, netwerkadressen, bibliotheken en de tests; verslag in
  `docs/it-dossier/beveiligingscontrole.md`).
- **Pakket voor verspreiding:** `powershell -ExecutionPolicy Bypass -File tools\bouw.ps1` →
  `dist/mjga-<versie>-chrome.zip` (Chrome/Edge) en `…-firefox.zip`, elk met SHA-256 (reproduceerbaar; zonder tests en documentatie).
- **IT-dossier** (NL en FR) in `docs/it-dossier/`; wijzigingen per versie in `CHANGELOG.md`;
  beveiligingsproblemen melden: `SECURITY.md`.
- **Beheerinstellingen** voor een IT-dienst: `beleid-schema.json` (AI, notities, extra bronnen,
  export).

## Privacy

Alle gegevens (instellingen, zoekgeschiedenis, bewaarde zoekopdrachten, tijdelijke opslag) blijven
lokaal in de browser. Geen externe servers, geen analytics. De extensie praat alleen met
juportal.be, en alleen wanneer je zoekt (plus hooguit één keer per week het ophalen van de
keuzelijsten van het zoekformulier).

## Opbouw

| Map / bestand | Inhoud |
|---|---|
| `manifest.json` | Beschrijving van de extensie |
| `src/shared/juportal-adapter.js` | **Alle** kennis over Juportal: URL's, veldnamen, selectors, het lezen van pagina's |
| `src/shared/patronen.js` | **Alle** tekstpatronen (NL/FR): labels, maanden, koppen, advocaat-generaal, rolnummers, aanslagjaar |
| `src/shared/zoekvraag.js` | Zoekterm omzetten naar Juportal-syntaxis en controleren vóór het versturen |
| `src/shared/citaat.js` | Referenties in de eigen citeerwijze |
| `src/shared/opslag.js` | Lokale opslag, instellingen, tijdelijke opslag, geschiedenis |
| `src/shared/teksten.js` | **Alle** teksten van de interface in het Nederlands en het Frans, en het thema |
| `src/pages/ontwerp.css` | **Het enige stylesheet**: ontwerpsysteem (kleuren, afstanden, letters), licht en donker thema |
| `src/pages/rondleiding.js` | Korte rondleiding bij het eerste gebruik |
| `src/data/wetboeken.js` | Zoeken op artikel: afkortingen (NL/FR), groepen, favorieten, tekstwoorden voor het vangnet, bundels van rechtsbeginselen — verwijzend naar de Juportal-labels (na te kijken) |
| `src/pages/wetboeklijst.js` | Keuzelijst "Wetboek of wet" (doorzoekbaar, gegroepeerd, favorieten) |
| `src/background/achtergrond.js` | Regelt het zoeken via het echte Juportal-formulier |
| `src/content/` | Scripts op de Juportal-pagina's (één per paginatype) |
| `src/pages/` | Eigen zoekscherm en instellingen |
| `tests/` | Testpagina's en bewaarde voorbeeldpagina's van Juportal (`tests/fixtures`) |

Wijzigt Juportal iets, dan hoeft meestal alleen `juportal-adapter.js` of `patronen.js` aangepast
te worden. Vindt de extensie iets niet meer terug, dan toont ze "Juportal is gewijzigd, functie X
werkt tijdelijk niet" in plaats van foute resultaten.

## Testen

- **Herkenning:** open de instellingen → "Testpagina openen" (of
  `chrome-extension://<id>/tests/tests.html`). Alle regels moeten groen zijn.
  De testpagina controleert ook het kleurcontrast (WCAG AA) in het lichte en het donkere thema,
  en of elke tekst een Franse vertaling heeft.
- **Zoekscherm zonder Juportal:** `tests/zoekscherm-proef.html?zoek=1` toont het zoekscherm met de
  bewaarde voorbeeldresultaten (verstuurt niets naar Juportal). Extra: `&taal=FR`, `&thema=donker`,
  `&rondleiding=1`. Idem `tests/opties-proef.html` voor de instellingen.

## Sneltoetsen in het zoekscherm

`/` zoekbalk · `↓` `↑` door de resultaten · `Enter` openen · `c` referentie kopiëren ·
`f` fiches tonen · `?` hulp. Alles werkt ook met de muis.

## Bronnen en nakijken

- Namen van wetboeken: de keuzelijst "Wettelijke bepaling" van Juportal (26-11-2026); die lijst
  wordt telkens live gelezen.
- Zoeken op artikel: de woorden waarmee het vangnet het artikel in de tekst zoekt
  (bv. `("artikel 344" WIB)`) en de bundeling van varianten van rechtsbeginselen zijn een
  **voorstel, na te kijken**.
- Afkortingen van wetboeken en rechtscolleges, en de betekenis van de letters in
  cassatierolnummers (C, P, F, S, D): **voorstel, na te kijken** door de gebruiker.

## Licentie

Copyright (C) 2026 Adam Albakov

MJGA is vrije software: je mag het verspreiden en/of wijzigen onder de voorwaarden van de
GNU General Public License zoals gepubliceerd door de Free Software Foundation, versie 3 van de
licentie of (naar keuze) een latere versie (`GPL-3.0-or-later`). MJGA wordt verspreid in de hoop
dat het nuttig is, maar ZONDER ENIGE GARANTIE, zelfs zonder de impliciete garantie van
VERKOOPBAARHEID of GESCHIKTHEID VOOR EEN BEPAALD DOEL. Zie de volledige licentietekst in
[`LICENSE`](LICENSE).

Elk eigen codebestand begint met `SPDX-License-Identifier: GPL-3.0-or-later`.

Wat niet van MJGA zelf is (de meegeleverde lettertypes onder de SIL Open Font License 1.1, en de
geanonimiseerde Juportal-testpagina's), staat met versie, bron en licentie in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

This program is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License as published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version. This program is distributed in the hope that it
will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.
