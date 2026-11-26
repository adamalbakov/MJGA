# Externe bibliotheken en lettertypes (SBOM) / Bibliothèques et polices externes

Versie van de extensie / version : **0.4.0**

## Code van derden / Code tiers

| Bibliotheek | Versie | Licentie | Bron | Gebruikt voor | Status |
|---|---|---|---|---|---|
| — | — | — | — | — | **Geen externe codebibliotheken. / Aucune bibliothèque de code externe.** |

Alle code in `src/` is eigen, leesbare JavaScript, HTML en CSS. Er is geen `package.json`, geen
`node_modules`, geen geminimaliseerde of meegeleverde code van derden.

## Lettertypes / Polices (sinds 0.4.0)

Elf lettertypes voor de leesweergave (FUNCTIES.md K 101), alle onder de **SIL Open Font License 1.1**
(vrije licentie; meeleveren en verspreiden toegestaan, ook commercieel; het lettertype zelf mag niet
apart verkocht worden). Ze worden **ongewijzigd** meegeleverd: niet omgezet, niet ingekort. Alleen
de bestandsnaam werd vereenvoudigd (zonder `[` `]` en komma's). Zo blijven de voorbehouden namen
(Reserved Font Names) correct gebruikt. Elke map bevat de licentietekst `OFL.txt` met de
copyrightregel. Ze worden alleen geladen wanneer de gebruiker ze kiest (of de voorbeelden van een
groep openklapt), nooit van internet. `tools/controle.ps1` controleert dat elke map een OFL.txt
heeft en dat alle bestanden uit `src/data/lettertypes.js` aanwezig zijn.

Toutes les polices sont sous **SIL Open Font License 1.1**, fournies **sans modification** (seul le
nom de fichier a été simplifié), avec le texte de licence `OFL.txt` dans chaque dossier, et ne
sont chargées que lorsque l'utilisateur les choisit.

| Lettertype | Licentie | Voorbehouden naam (RFN) | Copyright (uit OFL.txt) |
|---|---|---|---|
| Source Serif 4 | SIL OFL 1.1 | "Source" (Adobe) | The Source Serif 4 Project Authors |
| Literata | SIL OFL 1.1 | — | The Literata Project Authors |
| Merriweather | SIL OFL 1.1 | "Merriweather" | The Merriweather Project Authors |
| EB Garamond | SIL OFL 1.1 | — | The EB Garamond Project Authors |
| Libre Baskerville | SIL OFL 1.1 | "Libre Baskerville" | The Libre Baskerville Project Authors |
| Inter | SIL OFL 1.1 | — | The Inter Project Authors |
| Source Sans 3 | SIL OFL 1.1 | "Source" (Adobe) | Adobe |
| IBM Plex Sans | SIL OFL 1.1 | "Plex" | IBM Corp. |
| Atkinson Hyperlegible | SIL OFL 1.1 (versie uit Google Fonts) | — | Braille Institute of America, Inc. |
| Lexend | SIL OFL 1.1 | "RevReading Lexend" | The Lexend Project Authors |
| OpenDyslexic | SIL OFL 1.1 | "OpenDyslexic" | Abbie Gonzalez |

Opmerkingen bij de licenties (nagekeken op 26-11-2026):
- **Atkinson Hyperlegible:** het Braille Institute verspreidt het lettertype ook zelf, onder een
  eigen gebruiksovereenkomst. MJGA gebruikt die versie **niet**, maar de versie uit Google Fonts,
  waarvan de licentietekst de standaard SIL OFL 1.1 is.
- **OpenDyslexic:** SIL OFL 1.1 met voorbehouden naam "OpenDyslexic"; de bestanden zijn de
  WOFF2-bestanden die de maakster zelf publiceert (map `compiled/`). De repository staat sinds
  augustus 2025 in alleen-lezen; de maakster verwijst naar opendyslexic.org.

**Bron en versie / source et version:**
- github.com/google/fonts, branch `main`, commit `5026800714d07231937d92eb4cceabf06e05d74e`
  (mappen `ofl/sourceserif4`, `literata`, `merriweather`, `ebgaramond`, `librebaskerville`,
  `inter`, `sourcesans3`, `ibmplexsans`, `atkinsonhyperlegible`, `lexend`);
- github.com/antijingoist/opendyslexic, branch `main`, commit `1824da5c0e41dc3e13ffc7f3a636dcaf695d61b7`
  (map `compiled/`, en `OFL.txt`).

Gedownload op 26-11-2026, na toestemming van de opdrachtgever. Totaal: 25 lettertypebestanden +
11 licentieteksten, ±19 MB.

| Lettertype | Bestand in `src/fonts/` | Oorspronkelijke naam | Grootte | SHA-256 |
|---|---|---|---|---|
| Atkinson Hyperlegible | `atkinson-hyperlegible/AtkinsonHyperlegible-Bold.ttf` | `AtkinsonHyperlegible-Bold.ttf` | 54 KB | `5a3b0c8cc8ca545155150b4512a1fa248298df121c50d6557e651e61fbdab92f` |
| Atkinson Hyperlegible | `atkinson-hyperlegible/AtkinsonHyperlegible-BoldItalic.ttf` | `AtkinsonHyperlegible-BoldItalic.ttf` | 54 KB | `7a46f1b0ef2f64b61065c1a6b5a11fcb9b019b44062d88ba121a083cc39e86bf` |
| Atkinson Hyperlegible | `atkinson-hyperlegible/AtkinsonHyperlegible-Italic.ttf` | `AtkinsonHyperlegible-Italic.ttf` | 54 KB | `021beda4d3c6edfc78872e436d74009f9a1bcb294331908fe5747c61d3dcc514` |
| Atkinson Hyperlegible | `atkinson-hyperlegible/AtkinsonHyperlegible-Regular.ttf` | `AtkinsonHyperlegible-Regular.ttf` | 53 KB | `7fb917c89019896d0b52ee84b7cbb3304c18cb90b19a62f5e32712bd23e97669` |
| EB Garamond | `eb-garamond/EBGaramond-Italic-VF.ttf` | `EBGaramond-Italic[wght].ttf` | 737 KB | `bba2c4499c93c9612b90b9825d32b07da52fce2fe57562a1eb6b833553f93c4e` |
| EB Garamond | `eb-garamond/EBGaramond-VF.ttf` | `EBGaramond[wght].ttf` | 831 KB | `ef9512f92f6d579e5dc75af59a5a4b1b8b47d2eda89e00b954d44520e5369027` |
| IBM Plex Sans | `ibm-plex-sans/IBMPlexSans-Italic-VF.ttf` | `IBMPlexSans-Italic[wdth,wght].ttf` | 586 KB | `0b94c5e981993764db32bf9c610ecc60cbd34ad77ec2f10ba03c64ab75124d8e` |
| IBM Plex Sans | `ibm-plex-sans/IBMPlexSans-VF.ttf` | `IBMPlexSans[wdth,wght].ttf` | 525 KB | `3b031aa4216174205bd8471f88a49b91f093169e9e87bd5262242bc5967fe2e3` |
| Inter | `inter/Inter-Italic-VF.ttf` | `Inter-Italic[opsz,wght].ttf` | 885 KB | `acd98e64795781b2058f07b18475e0ecee2a0fe2b42a49e2f9e37d0d6bf66ce6` |
| Inter | `inter/Inter-VF.ttf` | `Inter[opsz,wght].ttf` | 856 KB | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` |
| Lexend | `lexend/Lexend-VF.ttf` | `Lexend[wght].ttf` | 172 KB | `3add53e641fbc81da64da4bb254285e2831b52b029527bc0714e2b9610832ee6` |
| Libre Baskerville | `libre-baskerville/LibreBaskerville-Italic-VF.ttf` | `LibreBaskerville-Italic[wght].ttf` | 164 KB | `223959683dc73ec4437bd61fabaa4b3f22209e22855ffd3aee36ba61a5116e97` |
| Libre Baskerville | `libre-baskerville/LibreBaskerville-VF.ttf` | `LibreBaskerville[wght].ttf` | 168 KB | `05a95421961341c5b2556285e8415df9db27dab4f4abe22b446b3c6a8b916c5d` |
| Literata | `literata/Literata-Italic-VF.ttf` | `Literata-Italic[opsz,wght].ttf` | 882 KB | `d483dfaeba9cbf4ce71d32a52ee65df82f7e35b15fff8d1011cdb242d1fcd465` |
| Literata | `literata/Literata-VF.ttf` | `Literata[opsz,wght].ttf` | 933 KB | `b41138c9373112f32abb589cc22e8674b06ed4048b0c513be922bdd26f274440` |
| Merriweather | `merriweather/Merriweather-Italic-VF.ttf` | `Merriweather-Italic[opsz,wdth,wght].ttf` | 4484 KB | `f68a8f4989258679e4fbaf50aa42400132b5373c2d9d2514ba82ef6e85947a0b` |
| Merriweather | `merriweather/Merriweather-VF.ttf` | `Merriweather[opsz,wdth,wght].ttf` | 4520 KB | `d0ed0e359e396af7ad05e73dffd11a3a4c326ea0d0283c56bd9361cb2cc86a96` |
| OpenDyslexic | `opendyslexic/OpenDyslexic-Bold.woff2` | `OpenDyslexic-Bold.woff2` | 106 KB | `b534a0b84ef3cca941ebdb506ce3f4e0010aa4ef881271bac8b6959dbf694fbf` |
| OpenDyslexic | `opendyslexic/OpenDyslexic-BoldItalic.woff2` | `OpenDyslexic-BoldItalic.woff2` | 115 KB | `d055755690b99774a69e90600d1efc60b99ce05b3092155165609453b4b81c34` |
| OpenDyslexic | `opendyslexic/OpenDyslexic-Italic.woff2` | `OpenDyslexic-Italic.woff2` | 105 KB | `b18685dcb99b4ba903549d215c0ae2ab39a5087097614fd4100ae6d387332b47` |
| OpenDyslexic | `opendyslexic/OpenDyslexic-Regular.woff2` | `OpenDyslexic-Regular.woff2` | 101 KB | `0441bc21071e42db57c217f93fbc48d3b55a2987c02814c94dc93621c42e8695` |
| Source Sans 3 | `source-sans-3/SourceSans3-Italic-VF.ttf` | `SourceSans3-Italic[wght].ttf` | 386 KB | `39e3ab05ccd7cb94907c31005bb5bec1d5432f0b096a2b782976e217a540eb6c` |
| Source Sans 3 | `source-sans-3/SourceSans3-VF.ttf` | `SourceSans3[wght].ttf` | 631 KB | `042fe2cc0b933e328410d7acbd0aa6a1873dca5aef81875f4bc214b08825c7b9` |
| Source Serif 4 | `source-serif-4/SourceSerif4-Italic-VF.ttf` | `SourceSerif4-Italic[opsz,wght].ttf` | 835 KB | `15fbc7e4679489a501998c3669272637a6646388ef7e4bd77eebb5bf967a1f42` |
| Source Serif 4 | `source-serif-4/SourceSerif4-VF.ttf` | `SourceSerif4[opsz,wght].ttf` | 1181 KB | `97b2d4da6e3cb494b5a1e66ae176914d852ccabef49e0c02c0df25f3e39aca0b` |

## Mogelijke toekomstige bibliotheken (nog NIET opgenomen)

| Bibliotheek | Waarvoor | Licentie | Voorwaarde |
|---|---|---|---|
| pdf-lib | arrest en conclusie samenvoegen in één pdf; bundel van meerdere beslissingen | MIT | Vastgepind op een exacte versie, met lockfile, licentievermelding, controle op kwetsbaarheden, alleen geladen bij een klik op downloaden; uitschakelbaar via `exportToegestaan`. |

Elke toevoeging wordt hier vermeld met exacte versie, licentie, bron en controlesom, en vermeld in
`CHANGELOG.md`.