# Wijzigingslogboek / Journal des modifications

Alle wijzigingen per versie. Versienummers volgen `MAJOR.MINOR.PATCH`; het nummer staat ook in
`manifest.json`. Updates worden alleen verspreid via de webwinkel of de IT-dienst (geen
automatische updates buiten die kanalen om).

## 0.6.0 — in opbouw (niet gepubliceerd / non publiée)

### Stap 1 (R 23, 14, 9, 8)
- Naam: overal alleen MJGA; de volledige naam staat enkel nog in het venster Hulp.
- Privacyverklaring: zin over plakken in AI-diensten geschrapt (NL en FR).
- Resultaten: de kopregel (rechtscollege · datum · rolnummer) opent de leesweergave; de knop
  "Openen op Juportal" is weg; kleine link "Origineel op Juportal" (pagina zonder leesweergave).
  In de leesweergave heet de knop nu ook "Origineel op Juportal".
- Fiches meteen uitgeklapt in de resultaten (kleiner, zachter, lichte tint, label "Fiche n",
  trefwoorden als labels, lange fiches afgekapt met "Meer lezen"); instelling alle / eerste /
  ingeklapt; per resultaat "Fiches inklappen".

### Stap 2 (R 11, 2, 1, 15, 16)
- **Zoekpaneel** (variant A): meegroeiend zoekveld met ×, knoppen om EN / OF / NIET / "exact" /
  woord* / belangrijker / minder belangrijk in te voegen, "Hoe werkt dit?", brede knop Zoeken met
  ster om te bewaren, periode als schakelaar, actieve criteria als labels met ×, onderdelen met
  icoon, samenvatting en bolletje, links Alles wissen / Geschiedenis / Bewaarde zoekopdrachten.
- **EN / OF / NIET** (ook ET/OU/SAUF en AND/OR/NOT, in hoofdletters), vertaald naar volledig
  expliciete Juportal-syntaxis na live tests (OF = haakjes; valkuil: naast + of - zijn woorden
  zonder teken optioneel). Uitleg in gewone taal terwijl je typt, "Naar Juportal gestuurd als",
  zoekhulp met invulvakken, controle met verbetervoorstel (aanhalingsteken/haakje sluiten,
  + voor elk woord), woordenlijst NL ↔ FR (20 termen uit WIB 92 en Ger.W., voorstel, na te kijken).
- **Resultaten** (variant B): grote kop, samenvattende zin (alleen feiten, alleen bij duidelijke
  meerderheid), filterbalk met uitklaplijsten (Esc of klik ernaast sluit), jaar met snelknoppen en
  decennia, rechtsgebied met "Opnieuw zoeken met dit rechtsgebied", rij actieve filters,
  zoeken binnen de resultaten.
- **Bewaard en geschiedenis**: drie tabbladen (Zoekopdrachten, Beslissingen, Geschiedenis);
  "Bewaar" bij elk resultaat en in een beslissing; opnieuw zoeken, hernoemen, verwijderen,
  "Alles wissen" per tabblad; geschiedenis blijft standaard uit, met knop "Geschiedenis aanzetten".
- **Sneller zoeken**: rechtsklik "Zoek in MJGA" (nieuw recht `contextMenus`, zonder toegang tot
  andere sites), adresbalk "mj …", sneltoets Alt+Shift+M, "Meer zoals dit" bij een selectie.

### Stap 3 (R 7, 5, 12, 19, 17, 3)
- Citaten in beslissingen cursief (alle soorten aanhalingstekens, citaatblokken over meerdere
  alinea's, apostroffen uitgesloten); instelbaar: cursief, cursief met kleur of uit.
- Leesweergave: tekstbreedte (schuifregelaar en snelkeuzes, ook volledige breedte), marges links en
  rechts, ruimte tussen alinea's.
- Conclusie van het openbaar ministerie: "Arrest en conclusie naast elkaar" met eigen inhoudstafels,
  apart scrollen, omwisselen, tabbladen op een smal scherm; ook twee willekeurige beslissingen naast
  elkaar.
- Preciezer citeren: nummer van de overweging ("punt 5", "B.5.2") in de referentie bij kopiëren;
  Grondwettelijk Hof: A-paragrafen (standpunten van de partijen) en B-paragrafen (beoordeling)
  zichtbaar onderscheiden, inhoudstafel A/B, waarschuwing bij kopiëren uit een A-paragraaf,
  arrestnummer uit het ECLI ("GwH 17 juli 2025, nr. 114/2025.").
- Verwijzingen in de tekst klikbaar: arrest van het Grondwettelijk Hof (rechtstreeks), rechtscollege
  + datum (zoeklink in MJGA), zaak bij het Hof van Justitie (zoeklink curia), EHRM-verzoekschrift
  (zoeklink HUDOC), parlementair stuk van de Kamer (rechtstreeks naar de pdf). Rechtstreekse link ↗,
  zoeklink ⌕; nooit een gok. Afkortingen van wetboeken uitgelegd bij het aanwijzen (voorstel).
- Leesplaats onthouden ("Verder lezen waar je was"), lijst "Lees later", focusmodus (Esc).
- Markeren in vijf kleuren met eigen betekenis (standaard: kernoverweging, gunstig, ongunstig,
  feiten, procedure), notitie per markering (uitschakelbaar, ook door beleid), robuust verankerd per
  ECLI, ook zichtbaar in de tweetalige weergave en naast de conclusie; overzicht in "Bewaard en
  geschiedenis" (tabblad Markeringen, filter per kleur), export als citaten met referentie,
  back-up en terugzetten als bestand (instellingen).
- Hersteld: in de leesweergave werden de voetnoten soms niet getoond (fout bij het opbouwen).

### Stap 4 (R 4, 6)
- Offline bibliotheek (nieuwe pagina "Bibliotheek"): "Bewaar" bij een beslissing of in de resultaten
  bewaart de volledige tekst lokaal (IndexedDB van de extensie). Offline lezen, zoeken in tekst,
  gegevens, dossiers en notities, dossiers maken en beslissingen erin zetten, volgorde automatisch
  (rechtscollege, dan datum), op datum, laatst toegevoegd of handmatig (onthouden), back-up maken
  en terugzetten, "Ongedaan maken" na verwijderen. Eerder bewaarde beslissingen worden overgenomen
  (tekst ophalen met één klik).
- Meerdere beslissingen selecteren (vakjes, "Alles selecteren", Shift-klik) in de resultaten en in de
  bibliotheek, en downloaden: zip met afzonderlijke bestanden (officiële pdf van Juportal waar die
  bestaat, anders een nette HTML-versie, namen in de citeerwijze), één gebundeld document met
  inhoudstafel (afdrukken als pdf), referentielijst met hyperlinks, tabel voor Excel (CSV) of
  tekstbestand. Conclusie meenemen, taal en volgorde kiezen. Eén voor één met pauze, voortgang,
  annuleren, maximum 50 per keer, mislukte opnieuw proberen.
- Geen externe bibliotheek nodig: zip-bestanden worden met eigen code gemaakt.

### Stap 5 (R 10, 18, 20, 13)
- Fiscale artikels (WIB 92, W.BTW, W.Reg., W.Succ., WDRT): klik opent een klein menu met
  "Rechtspraak over dit artikel zoeken" en, na aanzetten (standaard uit), zoeklinks naar het artikel en
  de administratieve commentaar op Fisconetplus, met een hint over het aanslagjaar uit de beslissing.
  Niet gebouwd: rechtstreeks naar de juiste versie springen (vereist het ophalen van Fisconetplus-
  pagina's, die alleen met JavaScript werken) en Justel (adresvorm niet betrouwbaar vastgesteld).
- Rechtsleer: verwijzingen als "AFT 1983, 245" of "R.W. 1990-91, 123" (tot 2000) worden een link naar
  het archief van dat tijdschrift bij de KU Leuven (open access); lijst van 164 tijdschriften
  overgenomen van de overzichtspagina van de bibliotheek. Niet gebouwd: rechtstreeks het juiste nummer
  en de juiste pagina openen (vereist het ophalen van de archiefpagina's, optionele toestemming).
- "Nieuw op Juportal": knop in het zoekscherm; beslissingen van de laatste 7, 30 of 90 dagen
  (invoerdatum), filter op rechtsgebied en rechtscollege (onthouden), aantal nog niet gelezen op de
  knop, gelezen markeren (ook in gewone resultaten), "Alles als gelezen markeren".
- Frans: citeerwijze te kiezen (NL of FR, "Cass., 5 juin 2020, C.19.0550.F."), Franse afkortingen van
  rechtscolleges (C.C., C.E., C. trav., Trib. trav., Civ., Entr., J.P., Pol.) en zetels in de juiste
  taal (Gent/Gand, Luik/Liège, …), "point 5", "av. gén." — voorstel, na te kijken. Franstalige namen
  van rechtscolleges worden herkend.

### Stap 6 (R 21, 22)
- Afdrukweergave: alleen de beslissing, met je eigen marges, cursieve citaten en (instelbaar)
  markeringen; referentie bovenaan en in de voettekst van elke pagina (Chrome/Edge), paginanummer.
- Zelftest in de instellingen: leest het zoekformulier en één bekende beslissing (er wordt niets
  verstuurd) en meldt per functie wat werkt en wat getroffen is.
- Melding als Juportal traag is (meer dan 45 s) of een onbekende fout geeft, met "Opnieuw proberen".
- Maandelijkse herinnering om een back-up van bibliotheek en markeringen te maken.
- "Ongedaan maken" na het verwijderen van een markering (en van beslissingen in de bibliotheek).
- "Wat is nieuw" na elke update (één keer, in het zoekscherm).

### Stap 7 (R 24: overige punten van fasen 4, 5 en 6)
- Resultaten: tijdlijn per jaar (klik = filter), eigen rangschikking met vaste, uitgelegde regels,
  conclusie direct onder het bijbehorende arrest, "Passages" (alinea's met de zoekterm, één
  beslissing per keer na een klik) en "Hele tekst hier lezen", "nieuw sinds vorige keer" bij een
  bewaarde zoekopdracht, "Ook zoeken op Fisconetplus" (als aangezet).
- Zoekscherm: keuzelijst "Per belasting" met de fiscale CAS-hoofdtrefwoorden uit de lijst van
  Juportal; kant-en-klare fiscale zoekopdrachten op artikel (voorstel, na te kijken).
- Leesweergave: aanslagjaren die in de tekst staan, bij de referentie.
- Niet gebouwd (met reden, zie FUNCTIES.md, R 24): woordvormen en "Bedoelde u", juridische
  woordenlijsten en oud ↔ nieuw recht (alleen op officiële bronnen), artikels in gewone taal, AI-functies
  (gegevens zouden de computer verlaten), meest geciteerde binnen de resultaten (vraagt massaal
  ophalen), procedureketen, monKEY/StradaLex (geen vastgestelde adressen).

## 0.4.0 — 2026-11-26 (niet gepubliceerd / non publiée)

### Publicatie voorbereid
- Licentie **GPL-3.0-or-later** (`LICENSE`, copyright 2026 Adam Albakov), SPDX-regel in elk eigen
  codebestand, `THIRD_PARTY_NOTICES.md` met de lettertypes en hun licentie (SIL OFL 1.1).
- Testpagina's van Juportal geanonimiseerd (fictieve namen en adressen); interne werknotities niet
  meer in git; `.gitignore` uitgebreid; neutrale verwijzing naar `de IT-dienst van de organisatie`.

### Naam
- De extensie heet nu **MJGA**: manifest,
  nieuw eigen icoon (`tools/icoon.ps1`), interface, welkomstscherm, hulpvenster ("Over MJGA",
  met versie), README, IT-dossier en beschrijvingen voor de webwinkels (`docs/webwinkel.md`).
  Overal de vermelding: onafhankelijke extensie die werkt met Juportal, geen officiële dienst van
  de FOD Justitie. Firefox-ID: `mjga@extensie.local`. Pakketten: `dist/mjga-<versie>-….zip`.

### Nieuw
- **Lettertypes** (K 101): drie groepen met een voorbeeldzin per lettertype. Meegeleverd (SIL
  OFL 1.1, ongewijzigd, met licentietekst): Source Serif 4, Literata, Merriweather, EB Garamond,
  Libre Baskerville, Inter, Source Sans 3, IBM Plex Sans, Atkinson Hyperlegible, Lexend,
  OpenDyslexic. Pas geladen wanneer gekozen (op Juportal via de achtergrond, zonder
  `web_accessible_resources`). Systeemlettertypes Calibri, Cambria, Georgia, Times New Roman en
  Arial alleen als ze aanwezig zijn. Standaard: Georgia (systeem). Bron, versie en controlesommen
  in `docs/it-dossier/sbom.md`; `tools/controle.ps1` controleert de licentieteksten.
- **NL en FR naast elkaar** (B 51): alinea per alinea uitgelijnd (anders per kop), de
  overeenkomstige alinea licht op (muisaanwijzer of klik), "Samen scrollen" aan/uit, knop
  "Kopieer NL + FR met referentie" (als tabel met twee kolommen). Automatische markeringen in
  beide talen.
- **Geen vertaling beschikbaar** (B 147): taalknoppen NL / FR / Naast elkaar op basis van
  "Versie(s)" op Juportal; ontbrekende taal grijs met uitleg; korte melding bovenaan (uit te
  zetten); geen machinevertaling. In de resultaten: taallabel ("Alleen FR" / "NL + FR" voor
  beslissingen die je al opende, anders de taal van de gevonden tekst) en een taalfilter.
- **Inhoudstafel** (B 44): scrollt mee, het onderdeel dat je leest licht op, op een smal scherm
  een knop "Inhoud" met het huidige onderdeel.

## 0.3.0 — 2026-11-26 (niet gepubliceerd / non publiée)

### Nieuw
- **Leesweergave van een beslissing** op Juportal: rustige opmaak, herkende koppen (Cassatie NL/FR,
  feitenrechters), inhoudstafel, snelknoppen naar beoordeling en beslissing, voetnoten naast de
  tekst, kernoverwegingen bij Cassatie gemarkeerd, klikbare ECLI's, rolnummers en wetsartikelen,
  referentie in de eigen citeerwijze (met conclusie OM indien gepubliceerd), referentie bij
  kopiëren, NL en FR naast elkaar, pdf met vaste bestandsnaam, leesinstellingen met live voorbeeld,
  knop "Originele weergave".
- **Kopieer voor AI** (standaard uit).
- **Beheerinstellingen voor de IT-dienst** (managed storage): AI, notities, extra bronnen, export.
- **Privacypagina** in de extensie; knop **Alle gegevens wissen**; tijdelijke opslag en
  zoekgeschiedenis automatisch gewist na een instelbare termijn (standaard 30 dagen);
  zoekgeschiedenis standaard uit, aan te zetten in de instellingen.

### Beveiliging
- Recht `clipboardWrite` verwijderd (niet nodig). Enige rechten: `storage` + host-toegang tot
  `juportal.be` en `juportal.just.fgov.be`.
- Strikte Content Security Policy; netwerkverkeer van extensiepagina's beperkt tot Juportal.
- Geen `innerHTML` meer: alle schermen worden opgebouwd met DOM-elementen (`JE.el`); inhoud van
  Juportal wordt als gestructureerde, gezuiverde gegevens verwerkt.
- URL's uit Juportal-pagina's gecontroleerd (alleen `https:`, links naar beslissingen alleen naar
  Juportal).
- Berichten tussen onderdelen gecontroleerd op afzender en vorm; zoekopdrachten uit links streng
  nagekeken.
- Firefox: `data_collection_permissions: none`.
- Automatische beveiligingscontrole (`tools/controle.ps1`) en reproduceerbaar bouwscript
  (`tools/bouw.ps1`).

### Opvolging van de onafhankelijke beveiligingsreview (BR-01 – BR-18)
- Klembord-HTML bij kopiëren opnieuw opgebouwd uit een witte lijst; alleen selecties binnen de
  tekst (BR-01). Klikken in de leesweergave alleen nog na een echte klik (`isTrusted`); openen van
  het zoekscherm vanuit een beslissing begrensd (BR-02).
- Strengere controle van links (BR-03) en van resultaten, ook uit de tijdelijke opslag (BR-04).
- Zoekgeschiedenis standaard **uit**, met waarschuwing (beroepsgeheim); in incognito wordt niets
  bewaard (BR-07).
- Tijdelijke opslag: enkel de gelezen tekst van de anderstalige versie (geen volledige pagina's),
  grote items worden niet bewaard, fouten bij opslaan opgevangen (BR-08).
- Lopende zoekopdrachten alleen in `storage.session`; minimale Chrome-versie 121 (BR-09).
- Begrensde zoekpatronen (BR-13); vreemde namen van rechtscolleges (BR-14); de taal van de
  Juportal-pagina wordt niet meer gewijzigd (BR-15).
- Aparte pakketten voor Chrome/Edge en Firefox (BR-17); uitgebreidere automatische controle
  (BR-18).
- IT-dossier: beleid fail-open toegelicht (BR-05), alleen afgedwongen beleidssleutels vermeld
  (BR-06), aanvaarde restrisico's en verzoeken zonder klik beschreven (BR-10/11/12/16).

## 0.2.0 — 2026-11-26 (niet gepubliceerd)
- Vormgeving en gebruiksgemak: één ontwerpsysteem, licht/donker thema, vereenvoudigd zoekscherm,
  wegklikbare labels, rondleiding, hulp, sneltoetsen, toegankelijkheid (WCAG AA), interface NL/FR.
- Zoeken op artikel: keuzelijst "Wetboek of wet" (doorzoekbaar, gegroepeerd, favorieten),
  herkenning van "art. 49 WIB 92", vangnet "ook in de tekst zoeken".

## 0.1.0 — 2026-11-26 (niet gepubliceerd)
- Eerste versie: eigen zoekscherm dat zoekt via het echte Juportal-formulier, resultatenlijst met
  filters, sortering, kleurcode en referentie kopiëren; instellingen; tests op voorbeeldpagina's.
