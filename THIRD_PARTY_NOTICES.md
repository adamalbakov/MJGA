# Externe onderdelen / Composants tiers

MJGA zelf valt onder de GNU General Public License versie 3 of later (GPL-3.0-or-later), zie
`LICENSE`. Dit bestand somt alles op wat **niet** van MJGA zelf is en mee in het project of in het
pakket zit, met versie, bron, licentie en de verplichte licentieteksten.

MJGA est distribué sous GPL-3.0-or-later (voir `LICENSE`). Ce fichier énumère tous les composants
tiers inclus, avec version, source, licence et les textes de licence obligatoires.

## Overzicht / Aperçu

| Onderdeel | Versie | Licentie | Waar | In het pakket? |
|---|---|---|---|---|
| 11 lettertypes (zie hieronder) | google/fonts `5026800`, opendyslexic `1824da5` | SIL Open Font License 1.1 | `src/fonts/` | ja |
| Codebibliotheken (bv. pdf-lib) | — | — | — | **geen**: er zit geen code van derden in MJGA |
| Testpagina's van Juportal (geanonimiseerd) | bewaard op 26-11-2026 | zie onder | `tests/fixtures/` | nee (alleen voor de tests) |

## Verenigbaarheid met de GPL-3.0 / Compatibilité avec la GPL-3.0

- **Lettertypes (SIL OFL 1.1):** de lettertypes zijn afzonderlijke werken die *naast* de code worden
  meegeleverd; ze worden niet in de code verwerkt. De GPL-3.0 staat dat uitdrukkelijk toe
  ("aggregate", artikel 5, laatste alinea): de GPL geldt dan niet voor de lettertypes, en de
  lettertypes behouden hun eigen licentie. De OFL 1.1 staat meeleveren met software uitdrukkelijk
  toe (voorwaarden 1 en 2), mits de copyrightvermelding en de licentietekst mee gaan (gebeurt:
  `OFL.txt` per map en dit bestand) en de lettertypes niet apart verkocht worden. De bestanden
  zijn ongewijzigd, dus de voorbehouden namen (Reserved Font Names) worden correct gebruikt.
  **Besluit: verenigbaar** voor gezamenlijke verspreiding.
- **pdf-lib (MIT)**, nog niet opgenomen: de MIT-licentie is verenigbaar met de GPL-3.0 (permissieve
  licentie); bij opname komt de MIT-licentietekst met de copyrightregel in dit bestand.
- **Testpagina's van Juportal:** geen software en niet in het pakket. Het zijn kopieën van openbare
  pagina's van Juportal (FOD Justitie) met de tekst van rechterlijke beslissingen, alleen gebruikt
  als testgegevens. Persoonsnamen en adressen werden door fictieve vervangen. Ze vallen **niet**
  onder de GPL van MJGA. Na te kijken door de opdrachtgever: officiële akten van de overheid
  genieten in België geen auteursrechtelijke bescherming (art. XI.172, § 2 WER); de opmaak van de
  pagina's (HTML) is van de FOD Justitie.
- **Icoon:** eigen ontwerp (`tools/icoon.ps1`); de letters "MJGA" zijn getekend met het
  systeemlettertype Segoe UI. Er wordt geen lettertypebestand van Segoe UI meegeleverd.

## Lettertypes / Polices

Alle bestanden komen ongewijzigd uit de bron hieronder; alleen de bestandsnaam werd vereenvoudigd.
Toutes les polices sont fournies sans modification ; seul le nom de fichier a été simplifié.

### Source Serif 4

- Bestanden: `src/fonts/source-serif-4/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/sourceserif4`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/source-serif-4/OFL.txt`)
- Copyright:

```text
Copyright 2014 The Source Serif 4 Project Authors (https://github.com/adobe-fonts/source-serif)
```


> De licentietekst in `src/fonts/source-serif-4/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Literata

- Bestanden: `src/fonts/literata/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/literata`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/literata/OFL.txt`)
- Copyright:

```text
Copyright 2017 The Literata Project Authors (https://github.com/googlefonts/literata)
```


> De licentietekst in `src/fonts/literata/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Merriweather

- Bestanden: `src/fonts/merriweather/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/merriweather`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/merriweather/OFL.txt`)
- Copyright:

```text
Copyright 2020 The Merriweather Project Authors (https://github.com/EbenSorkin/Merriweather4) with Reserved Font Name "Merriweather".
```


> De licentietekst in `src/fonts/merriweather/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### EB Garamond

- Bestanden: `src/fonts/eb-garamond/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/ebgaramond`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/eb-garamond/OFL.txt`)
- Copyright:

```text
Copyright 2017 The EB Garamond Project Authors (https://github.com/octaviopardo/EBGaramond12)
```


> De licentietekst in `src/fonts/eb-garamond/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Libre Baskerville

- Bestanden: `src/fonts/libre-baskerville/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/librebaskerville`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/libre-baskerville/OFL.txt`)
- Copyright:

```text
Copyright 2012 The Libre Baskerville Project Authors (https://github.com/impallari/Libre-Baskerville) with Reserved Font Name Libre Baskerville.
```


> De licentietekst in `src/fonts/libre-baskerville/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Inter

- Bestanden: `src/fonts/inter/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/inter`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/inter/OFL.txt`)
- Copyright:

```text
Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)
```


### Source Sans 3

- Bestanden: `src/fonts/source-sans-3/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/sourcesans3`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/source-sans-3/OFL.txt`)
- Copyright:

```text
Copyright 2010-2020 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'. All Rights Reserved. Source is a trademark of Adobe in the United States and/or other countries.
```


> De licentietekst in `src/fonts/source-sans-3/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### IBM Plex Sans

- Bestanden: `src/fonts/ibm-plex-sans/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/ibmplexsans`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/ibm-plex-sans/OFL.txt`)
- Copyright:

```text
Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"
```


> De licentietekst in `src/fonts/ibm-plex-sans/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Atkinson Hyperlegible

- Bestanden: `src/fonts/atkinson-hyperlegible/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/atkinsonhyperlegible`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/atkinson-hyperlegible/OFL.txt`)
- Copyright:

```text
Copyright 2020 Braille Institute of America, Inc.
```


> De licentietekst in `src/fonts/atkinson-hyperlegible/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

### Lexend

- Bestanden: `src/fonts/lexend/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/google/fonts (commit 5026800714d07231937d92eb4cceabf06e05d74e, map `ofl/lexend`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/lexend/OFL.txt`)
- Copyright:

```text
Copyright 2018 The Lexend Project Authors (https://github.com/googlefonts/lexend), with Reserved Font Name “RevReading Lexend”.
```


### OpenDyslexic

- Bestanden: `src/fonts/opendyslexic/` (ongewijzigd; zie de SHA-256-waarden in `docs/it-dossier/sbom.md`)
- Bron: https://github.com/antijingoist/opendyslexic (commit 1824da5c0e41dc3e13ffc7f3a636dcaf695d61b7, map `compiled/`)
- Licentie: SIL Open Font License 1.1 (volledige tekst onderaan en in `src/fonts/opendyslexic/OFL.txt`)
- Copyright:

```text
Copyright (c) 2019-07-29, Abbie Gonzalez (https://abbiecod.es|support@abbiecod.es),
with Reserved Font Name OpenDyslexic.
Copyright (c) 12/2012 - 2019
```


> De licentietekst in `src/fonts/opendyslexic/OFL.txt` verschilt licht in opmaak of webadressen van de tekst hieronder (het is dezelfde SIL OFL 1.1); voor dit lettertype geldt de tekst in die map.

## SIL Open Font License 1.1 (volledige tekst / texte intégral)

```text
This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```