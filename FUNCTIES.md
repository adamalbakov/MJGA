# Functies van de extensie

Volledige lijst van wat de extensie moet doen, ingedeeld per onderdeel, met een
voorstel van fasen onderaan. Zie `CLAUDE.md` voor de projectregels en wat al bekend
is over Juportal.

## Open vragen (eerst aan de gebruiker stellen)
- Definitieve naam van de extensie.
- Exacte citeerwijze voor rechtspraak. Werkvoorbeeld:
  "Cass. 5 juni 2020, C.19.0550.F, ECLI:BE:CASS:2020:ARR.20200605.1F.3",
  eventueel met "concl. adv.-gen. …".
- Gewenste kleuren en betekenissen voor markeringen.

---

## A. Eigen zoekmachine

### A1. Zoeken
1. Eigen zoekscherm (extensiepagina) met één zoekbalk; de gebruiker hoeft niet naar
   de Juportal-pagina's zelf.
2. Robotcontrole: de klik van de gebruiker op "Zoeken" is de bevestiging; de
   extensie gebruikt het echte Juportal-formulier (eigen token, eigen scripts van
   Juportal) op de achtergrond. Een echte captcha wordt aan de gebruiker getoond.
3. Knoppen voor de zoekoperatoren: moet (+), mag niet (−), exacte zin ("…"),
   jokerteken (*), groepen ( ), meer/minder gewicht (> <), negatief (~). Correct
   omgezet naar Juportal-syntaxis.
4. Woorden met koppelteken automatisch tussen aanhalingstekens (anders leest
   Juportal het koppelteken als NOT).
5. Controle vóór het versturen (minimale lengte, enkel stopwoorden, …) met
   duidelijke uitleg, zodat de gebruiker niet nodeloos wacht.
6. Zoekmodus: exact (booleaans) of natuurlijke taal; standaardoperator EN/OF.
7. Zoeken in: tekst, naam van de zaak (partijen), trefwoorden/vrije woorden,
   samenvatting, nota, titel juridische publicatie (annotaties).
8. Talen: Nederlands, Frans, Duits.
9. Minimale score en maximaal aantal resultaten.
10. Automatische woordvormen (enkelvoud/meervoud, jokerteken), uitschakelbaar.
11. Juridische woordenlijst NL ↔ FR (↔ DE) met synoniemen en samenstellingen
    (derdenbeslag = beslag onder derden = saisie-arrêt); met één klik in alle talen
    zoeken. Door de gebruiker aan te vullen.
12. Resultaten van varianten en vertalingen samenvoegen, zonder dubbels (zelfde ECLI).
13. "Bedoelde u …?" bij tikfouten (op basis van de woordenlijst).
14. ECLI (volledig of gedeeltelijk, met `%` en `_`) en rolnummer in eender welke
    notatie; cassatierolnummers automatisch omgezet naar een patroon dat zowel de
    versie met als zonder punten vindt (C.04.0614.N → C%04%0614%N). Rolnummerpatronen
    (bv. P%%N).
15. "Wie citeert dit arrest?" (zoeken in aangehaalde ECLI-nummers).
16. Datum van de beslissing (dag of periode); een datum getypt in de zoekbalk wordt
    automatisch naar het datumveld verplaatst. Invoerdatum (periode).
17. Wetsartikel in gewone taal ("art. 1539 Ger.W.", "art. 49 WIB 92") omgezet naar
    de velden voor wettelijke bepalingen (type, datum, volgnummer, artikel), met een
    lijst van gangbare afkortingen. Waarschuwing dat die velden alleen metagegevens
    vinden; voorstel om ook full-text op het artikel te zoeken. Aangevuld door
    sectie N (keuzelijst "Wetboek of wet", punten 117–124).
18. Oud en nieuw recht samen: oude en nieuwe artikelnummers en termen
    (bv. art. 1382 oud BW ↔ art. 6.5 BW; Faillissementswet ↔ boek XX WER;
    W.Venn. ↔ WVV; BVBA ↔ BV; rechtbank van koophandel ↔ ondernemingsrechtbank;
    WIB 64 ↔ WIB 92; W.Succ. ↔ Vlaamse Codex Fiscaliteit). Omzettingstabellen
    alleen op basis van officiële bronnen, na te kijken door de gebruiker.
19. Zoeken in gewone taal (vraag → zoekopdracht), eerst met vaste regels.
20. Trefwoordlijsten (CAS hoofd/gedetailleerd, UTU niveaus 1–3/gedetailleerd,
    wettelijke bepalingen) doorzoekbaar terwijl je typt, aanvinken in plaats van
    Ctrl/Shift-klikken; UTU als boomstructuur; aantallen apart getoond.
21. Automatisch advies CAS of UTU (UTU pas sinds 15.3.2007; cassatie na 1.4.2014 →
    CAS).
22. Beperken tot rechtscollege, rechtsgebied, type publicatie, jaar; snelknoppen
    voor favoriete rechtscolleges.
23. Korte uitleg van de zoeksyntaxis bij de zoekbalk.
24. Vaste standaardinstellingen (sortering, aantal per pagina, talen, rechtscolleges)
    en "standaardinstellingen herstellen".
25. Bewaarde zoekopdrachten met eigen link, zoekgeschiedenis.
26. Lijst "meest bekeken beslissingen" bereikbaar met filters.

### A2. Resultaten
27. Resultaten tonen zodra ze binnenkomen, met voortgangsindicator.
28. Compacte lijst (rechtscollege, datum, rolnummer, begin van de fiche),
    uitklapbaar; kiezen welke elementen getoond worden (samenvatting, CAS, UTU,
    vrije woorden, wettelijke bepalingen; alle of alleen relevante samenvattingen).
29. Gesplitst scherm: resultaten links, geopende beslissing rechts.
30. Klikbare filters met aantallen (rechtscollege, rechtsgebied, type, jaar) en
    extra filters (kamer, advocaat-generaal, trefwoord, geciteerd artikel).
31. Tijdlijn per jaar; klik om te filteren.
32. Filteren en sorteren lokaal, zonder opnieuw te zoeken. Sorteren op relevantie,
    raadplegingen, datum beslissing, publicatiedatum, ECLI; op- of aflopend.
33. Eigen rangschikking: Juportal-relevantie + zoekterm in fiche + hoogte
    rechtscollege + datum + raadplegingen + aantal keer geciteerd.
34. Samenhorende documenten samen: arrest + conclusie, vertaling + origineel, en
    waar mogelijk dezelfde zaak in verschillende aanleggen.
35. Groeperen per thema op basis van trefwoorden en fiches.
36. Kleurcode per soort cassatiezaak (C, P, F, S, D).
37. Rechtscolleges verbergen met één klik (keuze bewaard).
38. Bij uitklappen: passages met de zoekterm (één beslissing per keer, op verzoek,
    gecachet). Preview bij muisaanwijzer.
39. Gelezen markeren, notities en tags per beslissing; "nieuw sinds vorige keer" bij
    bewaarde zoekopdrachten.
40. Per resultaat: referentie kopiëren, downloaden.
41. Selectie bekijken/afdrukken. Selecteren, downloaden (pdf's) en exporteren
    (referentielijst met hyperlinks, tabel Excel/CSV, tekstbestand): zie sectie L
    (punten 107–112).

## B. Weergave van een beslissing
42. Nieuwe opmaak: links de tekst in grote, goed leesbare letters met beperkte
    regelbreedte.
43. Rechts de voetnoten, op dezelfde hoogte als de alinea waarin ze voorkomen;
    nummer en voetnoot lichten samen op; op een smal scherm als venstertje.
44. Duidelijke koppen, zwevende inhoudstafel, snelknoppen naar "Beoordeling" en
    "Beslissing"/dictum. De inhoudstafel scrollt mee en het onderdeel dat de gebruiker
    op dat moment leest, licht automatisch op. Op een smal scherm klapt ze in tot een
    knop "Inhoud". Hetzelfde voor de kantlijn (wettelijke bepalingen, annotaties,
    "geciteerd door", leesinstellingen), waar dat leesbaar blijft.
45. Fiches en metagegevens inklapbaar.
46. Herkenning en opmaak van de onderdelen (NL en FR): cassatiemiddelen, bestreden
    beslissing, beoordeling, dictum; bij feitenrechters feiten, procedure,
    beoordeling, "om deze redenen".
47. Kernoverwegingen bij Cassatie gemarkeerd ("Krachtens artikel …", "Uit die
    bepaling volgt dat …", "Het middel faalt naar recht"). Automatische markeringen
    herkenbaar en uitschakelbaar.
48. Zoektermen gemarkeerd, vorige/volgende treffer.
49. Klikbare ECLI-nummers, rolnummers en wetsartikelen in de tekst (naar Juportal
    en Justel).
50. Leesbare "citeert"/"geciteerd door"-lijsten: rechtscollege en datum afgeleid uit
    het ECLI, gesorteerd en gegroepeerd.
51. NL en FR naast elkaar bij vertaalde arresten:
    - alinea's per alinea naast elkaar uitgelijnd; lukt dat niet (verschillend aantal
      alinea's), dan per kop;
    - muisaanwijzer op (of klik in) een alinea: de overeenkomstige alinea in de andere taal
      licht op;
    - markeringen (sectie C) zichtbaar in beide talen;
    - "Samen scrollen" (aan/uit);
    - knop "Kopieer NL + FR met referentie".
147. Geen vertaling beschikbaar (bij 51 en 34):
    - de beschikbare taalversies afleiden uit het gegeven "Versie(s)" op Juportal;
    - het origineel tonen; de knop van de ontbrekende taal (en "Naast elkaar") grijs, met
      uitleg bij de muisaanwijzer;
    - een korte melding bovenaan ("Juportal heeft geen Nederlandse vertaling van dit
      arrest. Je ziet de originele tekst in het Frans."), weg te klikken;
    - in de resultaten het label "Alleen FR" of "Alleen NL" en een taalfilter (bij de
      filters van punt 30);
    - standaard zoeken in beide talen (punten 8 en 24);
    - **geen machinevertaling**.
52. Knop naar de bijbehorende conclusie/het arrest, met de naam van de
    advocaat-generaal.
53. Pasicrisie-referentie tonen als die op de pagina staat.
54. Annotaties met één klik opzoeken in monKEY of StradaLex.

## C. Markeringen en notities
55. Zelf markeren in verschillende kleuren, met een betekenis die de gebruiker
    kiest (bv. geel = kernoverweging, groen = gunstig voor belastingplichtige,
    rood = ongunstig, blauw = feiten, paars = procedure).
56. Notitie per markering.
57. Markeringen blijvend bewaard per beslissing (via ECLI), robuust verankerd aan de
    tekst.
58. Overzicht van markeringen per beslissing, dossier of kleur.
59. Export als citaten met referentie en hyperlink; markeringen zichtbaar in de
    pdf-download.
60. Back-up/terugzetten van markeringen en notities als bestand.

## D. Referenties en downloads
61. Volledige, klikbare referentie bovenaan in de citeerwijze van de gebruiker
    (NL standaard), met conclusie OM waar die bestaat.
62. Bij kopiëren van tekst wordt de referentie automatisch toegevoegd.
63. Pdf-download met vaste Nederlandse bestandsnaam; arrest en conclusie samengevoegd
    in één pdf. Dezelfde bestandsnaam en werkwijze gelden voor meerdere beslissingen
    tegelijk (sectie L).
64. Taal van links en referenties instelbaar (NL, FR, origineel).

## E. Fiscaliteit (alle belastingen)
Gedekt: inkomstenbelastingen (PB, Ven.B, RPB, BNI, roerende voorheffing,
bedrijfsvoorheffing), btw, registratie-, erfbelasting/successie- en
schenkingsrechten, diverse rechten en taksen, met het zegel gelijkgestelde taksen,
douane en accijnzen, gewestelijke belastingen (onroerende voorheffing,
verkeersbelasting, …), provinciale en gemeentelijke belastingen, fiscale boetes,
fiscaal strafrecht, invordering.

65. Snelfilters per belasting, op basis van de Juportal-trefwoorden
    (INKOMSTENBELASTINGEN, BELASTING OVER DE TOEGEVOEGDE WAARDE, REGISTRATIE (RECHT
    VAN), SUCCESSIERECHTEN, DOUANE EN ACCIJNZEN, GEMEENSCHAPS- EN
    GEWESTBELASTINGEN, GEMEENTE-, PROVINCIE- EN PLAATSELIJKE BELASTINGEN,
    ADMINISTRATIEVE GELDBOETE IN FISCALE ZAKEN, MET HET ZEGEL GELIJKGESTELDE TAKSEN,
    BELASTINGEN (MET DE INKOMSTENBELASTINGEN GELIJKGESTELDE), …), fiscale UTU-codes,
    rechtsgebied Belastingrecht, fiscale cassatiezaken (F-rolnummers), fiscale kamers.
66. Fiscale woordenlijst NL ↔ FR voor alle belastingen (roerende voorheffing /
    précompte mobilier, beroepskosten / frais professionnels, abnormale of
    goedgunstige voordelen / avantages anormaux ou bénévoles, geheime
    commissielonen / commissions secrètes, subsidiaire aanslag / cotisation
    subsidiaire, bezwaarschrift / réclamation, ambtshalve ontheffing / dégrèvement
    d'office, aanslag van ambtswege / taxation d'office, btw-termen, registratie- en
    erfbelastingtermen, …).
67. Artikelen in gewone taal voor alle fiscale wetboeken: WIB 92, W.BTW, W.Reg.,
    W.Succ., Vlaamse Codex Fiscaliteit en Brusselse/Waalse regels, Wetboek diverse
    rechten en taksen, douanewetgeving, Invorderingswetboek, wetgeving lokale
    belastingen.
68. Oud ↔ nieuw recht per belasting (WIB 64 ↔ WIB 92, W.Succ. ↔ VCF, hervorming
    vennootschapsbelasting 2017-2018, W.Venn. ↔ WVV, …), op officiële bronnen.
69. Relevant tijdstip herkennen per belasting: aanslagjaar (inkomstenbelastingen),
    tijdvak/belastbaar feit (btw), datum akte (registratie), datum overlijden
    (erfbelasting); filteren daarop; link naar de wetsversie in Justel die toen gold.
70. Kant-en-klare zoekopdrachten per belasting voor procedure, termijnen en
    verjaring, bewijs, boetes, invordering; voor inkomstenbelastingen o.a.
    aanslagtermijnen (art. 353-354, 358 WIB 92), nieuwe en subsidiaire aanslag
    (art. 355-356), bezwaar en ontheffing (art. 366-376), fiscaal beroep
    (art. 1385decies en 1385undecies Ger.W.), motivering, bewijs,
    onderzoeksbevoegdheden, rechten van verdediging, behoorlijk bestuur,
    antimisbruikbepaling (art. 344, § 1 WIB 92). Door de gebruiker aanpasbaar.
    Artikelverwijzingen nakijken op de geldende tekst.
71. Pagina "Nieuwe fiscale rechtspraak": recent ingevoerde fiscale beslissingen via
    de zoekopdracht op invoerdatum en/of de RSS-feeds van Juportal; bijgewerkt
    wanneer de gebruiker de pagina opent (niet voortdurend op de achtergrond); per
    week en per rechtscollege; tabbladen/filters per belasting; fiche, tijdstip
    (aanslagjaar, …) en geciteerde artikelen; gelezen/ongelezen; aantal nieuwe op
    het icoon; export als weekoverzicht met hyperlinks. Duidelijk vermelden dat
    Juportal slechts een selectie publiceert. Later uit te breiden met
    Fisconetplus.
72. Procedureketen tonen (bezwaar → rechtbank → hof van beroep → Cassatie) waar de
    beslissingen dat toelaten.

## F. Persoonlijke laag
73. Eigen bibliotheek van geopende en bewaarde beslissingen, lokaal, volledig
    doorzoekbaar inclusief notities.
74. Dossiers/thema's (bv. per hoofdstuk van een handboek of een opleiding):
    beslissingen bundelen met notities en markeringen.
75. Export naar een nota: referenties met hyperlinks, tijdstip (aanslagjaar, …),
    geciteerde artikelen en gemarkeerde passages als citaten.
76. Opvolging van bewaarde zoekopdrachten via RSS, "nieuw sinds laatste bezoek".

## G. Citatienetwerk
77. Meest geciteerde beslissingen binnen de resultaten aanduiden.
78. Bij een beslissing tonen welke latere beslissingen ernaar verwijzen
    (enkel citatie, geen oordeel over volgen of afwijken).

## H. Meerdere bronnen
79. Dezelfde zoekopdracht (waar nodig vertaald) ook naar: Fisconetplus, VLABEL,
    Raad van State, Grondwettelijk Hof, Hof van Justitie (EUR-Lex/Curia), EHRM
    (HUDOC), de Kamer (parlementaire vragen en voorbereiding), Justel, monKEY,
    StradaLex. Resultaten in hetzelfde scherm waar technisch mogelijk en
    toegelaten, anders in een nieuw tabblad. Per bron eerst nagaan wat mag en kan.

## I. AI (optioneel, standaard uitgeschakeld)
80. Beslissing samenvatten; vraag beantwoorden over de resultaten met verwijzing
    naar de passage; vraag in gewone taal → zoekopdracht. Vereist koppeling met een
    AI-dienst (kosten; zoekvragen gaan naar die dienst — gevoelig bij
    cliëntgegevens). Alles moet terug te vinden zijn in de bron. Samenwerking met
    AI-assistenten van de gebruiker zelf, zonder koppeling: zie sectie M.

## J. Instellingen en techniek
81. Instellingenmenu: taal, citeerwijze, kleuren, markeringen, standaardopties.
82. Melding bij een nieuwe versie.
83. Alleen laden wat een pagina nodig heeft; pdf-bibliotheek pas bij downloaden.
84. Opmaak via stylesheets; alle selectors en tekstpatronen centraal.
85. Geen onnodige belasting van Juportal; cache van resultaten en beslissingen.
86. Duidelijke foutmelding als Juportal iets wijzigt.
87. Chrome en Firefox (Manifest V3).
88. Alle gegevens lokaal in de browser.

## K. Vormgeving en gebruiksgemak
Doel: mooi, rustig en professioneel, en zo intuïtief dat iemand die de extensie
nooit gebruikte meteen aan de slag kan zonder uitleg te zoeken.

89. Eén samenhangend ontwerpsysteem (kleuren, lettertypes, afstanden, knoppen,
    iconen) voor de extensie én voor de herstijlde Juportal-pagina's: neutrale
    kleuren, één accentkleur, veel witruimte, duidelijke hiërarchie. Licht en
    donker thema.
    **Referentie voor de vormgeving:** het stijlvoorstel
    https://claude.ai/artifact/VAAZ2PTtdqnv56A4qCWpwm (zoeken en resultaten, leesweergave
    van een arrest, tweetalige weergave, geen vertaling beschikbaar). Daarbij gelden de
    harde regels: lettertypes (in het voorstel Inter, Source Serif 4, Atkinson
    Hyperlegible, alle drie met SIL Open Font License) worden meegeleverd in de extensie,
    nooit via Google Fonts of een andere externe server; de naam blijft
    **MJGA** (de werknaam in het voorstel geldt niet); kleurcontrast
    nakijken (WCAG AA) in elk thema.
90. Juportal-pagina's (zoekformulier, resultaten, beslissing) volledig herstijld in
    dezelfde stijl, met een knop "originele weergave" om terug te schakelen.
91. Eenvoud eerst: standaard alleen de zoekbalk en de belangrijkste filters;
    geavanceerde opties uitklapbaar. Slimme standaardinstellingen, zodat je zonder
    iets in te stellen goede resultaten krijgt.
92. Korte rondleiding bij het eerste gebruik (3–5 stappen, overslaan kan, later
    terug op te roepen); een vraagteken-knop met hulp in gewone taal.
93. Lege schermen met voorbeelden om aan te klikken ("Probeer: art. 49 WIB 92",
    "derdenbeslag", "C.19.0550.F").
94. Alles wat de extensie automatisch toevoegt (varianten, vertalingen, oud/nieuw
    recht) zichtbaar als labels onder de zoekbalk, die je met één klik weghaalt.
95. Iconen altijd met tekstlabel of uitleg bij muisaanwijzer; geen jargon.
96. Duidelijke voortgang bij wachten (Juportal is traag) en foutmeldingen in gewone
    taal met een oplossing.
97. Sneltoetsen (bv. `/` zoeken, pijltjes door resultaten, `?` overzicht), maar
    alles blijft ook met de muis bereikbaar.
98. Toegankelijk: voldoende contrast (WCAG AA), volledig met toetsenbord
    bedienbaar, labels voor schermlezers, werkt ook in een smal venster.
99. Interface in het Nederlands, Frans als optie.
100. Testen met iemand die de extensie nooit zag: kan die zonder hulp zoeken,
     filteren, een beslissing lezen, markeren en een referentie kopiëren?

### Leesinstellingen voor vonnissen en arresten
101. Lettertype kiezen: met schreef, zonder schreef, of extra leesbaar. Alleen
     lettertypes met een vrije licentie (bv. SIL Open Font License), meegeleverd
     in de extensie (niet via een externe server, om privacy te bewaren).
     Drie groepen met een voorbeeldtekst per lettertype:
     - met schreef: Source Serif 4, Literata, Merriweather, EB Garamond, Libre Baskerville;
     - zonder schreef: Inter, Source Sans 3, IBM Plex Sans;
     - extra leesbaar: Atkinson Hyperlegible, Lexend, OpenDyslexic.
     Alle elf onder SIL OFL 1.1 (nagekeken, ook OpenDyslexic), ongewijzigd meegeleverd met hun
     licentietekst, pas geladen wanneer gekozen (of wanneer de groep opengeklapt wordt voor de
     voorbeelden). Daarnaast systeemlettertypes (Calibri, Cambria, Georgia, Times New Roman,
     Arial), alleen getoond als ze op de computer aanwezig zijn. Licenties in de SBOM van het
     IT-dossier.
102. Lettergrootte (schuifregelaar), regelafstand, regelbreedte, uitlijning
     (links of uitgevuld).
103. Thema voor het lezen: licht, sepia, donker.
104. Voetnoten naast de tekst of onderaan.
105. Live voorbeeld bij het aanpassen; knoppen A− / A+ op de pagina zelf;
     "standaard herstellen".
106. Instellingen bewaard en toegepast op elke beslissing.

## L. Meerdere beslissingen tegelijk downloaden
(Vervangt het exporteren uit punt 41 en breidt punt 63 uit naar een selectie.)

107. Selecteren in de resultatenlijst, in een dossier of in de bibliotheek:
     selectievakje per beslissing, "alles selecteren", Shift-klik voor een reeks.
108. Eén knop "Download selectie" met een klein venster om te kiezen:
     - **afzonderlijke pdf's** in één zip-bestand, met vaste bestandsnamen
       (citeerwijze van de gebruiker, bv. "Cass. 2020-06-05 C.19.0550.F.pdf"), of
     - **één gebundelde pdf** met een inhoudstafel als eerste pagina, waarin elke
       beslissing een hyperlink is naar haar begin in dezelfde pdf, en bladwijzers
       per beslissing.
109. Opties: conclusie van het openbaar ministerie meenemen (samengevoegd met het
     arrest), eigen markeringen zichtbaar of niet, taal (NL/FR/origineel), volgorde
     (zoals in de lijst, op datum, op rechtscollege).
110. Bron: de officiële pdf van Juportal waar die bestaat; anders een nette pdf
     gemaakt van de tekst, met bovenaan de referentie, de URL van de beslissing en de
     datum van download.
111. Juportal ontzien: beslissingen één voor één ophalen met een korte pauze,
     voortgangsbalk ("12 van 30"), annuleren mogelijk, eerder gedownloade
     beslissingen uit de cache. Standaard maximum 50 per keer, met waarschuwing
     daarboven. Bij een fout: overslaan, verder gaan en op het einde tonen welke
     beslissingen niet gelukt zijn, met een knop om die opnieuw te proberen.
112. Dezelfde selectie ook exporteren als referentielijst in de citeerwijze van de
     gebruiker (met hyperlinks), tabel (Excel/CSV) of tekstbestand (zie M).

## M. Samenwerking met AI-assistenten (Copilot, Claude, …)
Een extensie kan alleen rechtstreeks met een andere extensie communiceren als die
daarvoor een koppeling openstelt; Copilot-extensies doen dat (voor zover bekend)
niet. Daarom werkt de samenwerking via de pagina zelf en via het klembord/bestanden.
(Aanvulling op punt 80, dat een eigen koppeling met een AI-dienst beschrijft.)

113. Herstijlde pagina's zo opbouwen dat een AI-assistent die de open pagina leest
     (Copilot, Claude in de browser) de beslissing goed begrijpt: duidelijke koppen,
     metagegevens bovenaan, geen overbodige menu's en knoppen in de leestekst.
114. Knop "Kopieer voor AI": kopieert de tekst van de beslissing met de referentie en
     een gekozen opdracht naar het klembord. Voorbeeldopdrachten (door de gebruiker
     aan te passen en uit te breiden):
     - "Vat samen: feiten, vraagstelling, beoordeling, beslissing."
     - "Welk aanslagjaar en welke wetsartikelen worden toegepast?"
     - "Geef de kernoverweging letterlijk weer."
     - "Vertaal deze Franse passage naar het Nederlands."
115. Selectie van meerdere beslissingen exporteren als één tekst- of pdf-bestand om
     aan een AI-assistent te geven, met een opdracht zoals "Vergelijk deze beslissingen
     over art. 49 WIB 92".
116. Privacy: notities, dossiernamen en eigen markeringen standaard NIET meenemen
     (kunnen cliëntgegevens bevatten); alleen na uitdrukkelijke keuze van de
     gebruiker.

## N. Zoeken op artikel
(Vult punt 17 "wetsartikel in gewone taal" aan; vervangt het niet.)

117. **Keuzelijst "Wetboek of wet"** naast het veld "Artikel", gebaseerd op de lijst
     van Juportal, maar:
     - **doorzoekbaar terwijl je typt**, ook op afkortingen en in het Frans
       ("WIB", "CIR", "W.BTW", "Ger.W.", "C.jud.", "BW", "Sw.", …);
     - **gegroepeerd**: Fiscale wetboeken · Federale wetboeken · Grondwet ·
       Algemene types (wet, KB, …) · Gewesten en gemeenschappen · Europees en
       internationaal · Algemene rechtsbeginselen;
     - **favorieten bovenaan**, standaard de fiscale wetboeken en het Ger.W., oud BW
       en BW; door de gebruiker aan te passen;
     - **aantal publicaties** apart en discreet getoond; items met 0 publicaties
       grijs of verborgen;
     - **leesbare labels** (tikfouten van Juportal gecorrigeerd in de weergave; de
       onderliggende waarde blijft die van Juportal);
     - **meerdere keuzes** mogelijk (bv. oud BW én BW).
118. **Altijd actueel**: de lijst wordt uit het live formulier van Juportal gelezen
     (met de echte waarden en aantallen) en tijdelijk bewaard, zodat nieuwe items
     vanzelf verschijnen. Afkortingen en groepen komen uit een eigen tabel die naar
     de Juportal-labels verwijst.
119. **Velden alleen tonen als ze nodig zijn**: bij een benoemd wetboek alleen
     "Artikel"; bij een algemeen type (Wet, Koninklijk Besluit, Collectieve
     arbeidsovereenkomst met nummer, …) ook "Datum" en, waar relevant,
     "Volgnummer", met een korte uitleg en voorbeeld.
120. **Artikelnotatie** vrij in te geven en correct omgezet (bv. "49", "art. 49",
     "XX.99", "1385undecies", "344, § 1" → het formaat dat Juportal verwacht; na te
     gaan op echte zoekopdrachten).
121. **Gewone taal blijft ook werken**: "art. 49 WIB 92" in de zoekbalk vult de
     keuzelijst en het artikelveld automatisch in (en omgekeerd: de keuze wordt als
     label onder de zoekbalk getoond).
122. **Hulp bij oud en nieuw recht**: kies je "oud Burgerlijk Wetboek" of "Burgerlijk
     Wetboek", dan stelt de extensie voor om ook het andere mee te nemen (met het
     overeenstemmende artikel waar de omzettingstabel dat kent).
123. **Waarschuwing en vangnet**: korte melding dat dit alleen beslissingen vindt
     waarbij het artikel als metagegeven is ingevoerd, met een vinkje (standaard aan)
     "ook zoeken in de tekst" dat een full-text zoekopdracht op het artikel toevoegt.
124. **Algemene rechtsbeginselen** als aparte, doorzoekbare groep; varianten van
     hetzelfde beginsel (bv. drie labels voor ongerechtvaardigde verrijking) samen
     selecteerbaar met één klik.

## O. Beveiliging en goedkeuring
De extensie moet goedgekeurd kunnen worden door de IT-dienst van de organisatie, die
standaard alle extensies blokkeert. Ontwikkelaarsmodus en uitgepakte extensies zijn daar
normaal niet toegelaten; die beleidsregels worden niet omzeild. De harde regels voor de build
staan in `CLAUDE.md` en gaan voor op alle andere functies: een functie die er niet aan voldoet,
wordt optioneel en staat standaard uit, of wordt weggelaten uit de versie voor de organisatie.

125. Rechten tot het minimum beperkt (zie `CLAUDE.md`), met optionele rechten voor extra
     bronnen.
126. Geen externe verbindingen behalve Juportal (een website van de federale overheid,
     FOD Justitie), tenzij de gebruiker zelf een bron aanzet.
127. Alle gegevens lokaal; niets via synchronisatie van de browser.
128. Back-up/export van markeringen en notities alleen als bestand dat de gebruiker zelf
     bewaart.
129. Veilige verwerking van pagina-inhoud (geen injectie van scripts mogelijk).
130. Automatische tests en beveiligingscontrole (linter met beveiligingsregels, controle van
     bibliotheken) bij elke versie.
131. **Beheerinstellingen voor de IT-dienst** via `managed storage` (beleid dat de IT-dienst
     centraal kan opleggen): AI-functies uit, notities uit, extra bronnen uit/aan,
     exportfuncties uit/aan. Wat de IT-dienst vastlegt, kan de gebruiker niet wijzigen.
132. Versiebeheer met duidelijke versienummers en een wijzigingslogboek (CHANGELOG.md), zodat
     de IT-dienst weet wat er in elke versie veranderde.
133. **IT-dossier** (map `docs/it-dossier/`), in het Nederlands en het Frans:
     - beschrijving op één pagina: wat de extensie doet en voor wie;
     - tabel van alle rechten (permissions) met verantwoording;
     - privacyverklaring en overzicht van de gegevensstromen (browser ↔ Juportal);
     - lijst van externe bibliotheken met versie en licentie (SBOM);
     - resultaten van de beveiligingscontroles;
     - lijst van de beheerinstellingen (punt 131) en hun standaardwaarden;
     - procedure voor updates, en contactpersoon voor onderhoud en incidenten.
     Bij te houden na elke fase.
134. Verspreiding: als niet-openbare ("unlisted") extensie in de Chrome Web Store en/of Edge
     Add-ons, of als pakket dat de IT-dienst zelf verspreidt. De keuze hangt af van de
     procedure van de IT-dienst.

## P. Veiligheid en vertrouwen
Uitgangspunt: de extensie heeft geen enkel gegeven van gebruikers nodig en verzamelt niets.
Geldt bovenop sectie O en gaat voor op andere functies (harde regels in `CLAUDE.md`).

135. Pagina "Privacy" in de extensie zelf, in gewone taal: wat de extensie doet, welke rechten
     ze heeft en waarom, en dat ze niets verzamelt of verstuurt.
136. Instellingenknop "Alle gegevens wissen" en automatisch wissen van de cache.
137. `SECURITY.md` met een contactadres om beveiligingsproblemen te melden en hoe die
     behandeld worden.
138. Automatische controles bij elke versie: linter met beveiligingsregels, controle van
     bibliotheken, tests; resultaten in het IT-dossier.
139. Onafhankelijke beveiligingsreview vóór elke publicatie: een aparte sessie die de code niet
     zelf schreef, controleert rechten, berichtverkeer, opslag, omgang met pagina-inhoud en
     netwerkverkeer, en rapporteert in `docs/it-dossier/`.

Voor de opdrachtgever zelf (geen code): tweestapsverificatie op alle accounts waarmee de
extensie gepubliceerd of beheerd wordt (GitHub, Chrome Web Store, Edge Add-ons), met een apart
account alleen voor de extensie; de extensie nooit verkopen of overdragen aan derden; bij
publicatie de broncode openbaar maken.

Gevolgen voor andere secties: sectie H (andere bronnen) alleen via optionele rechten en
standaard uit (punt 79); sectie I en "Kopieer voor AI" (punt 114, en 115) standaard uit en
door beleid uit te schakelen; notities (sectie C, F) met waarschuwing over het beroepsgeheim en
volledig uit te schakelen.

## Q. Hyperlinks naar fiscale artikelen (Fisconetplus)

Fiscale bepalingen (WIB 92 enz.) staan vaak niet (volledig of historisch) in Justel, wel in
Fisconetplus, de kennisbank van de FOD Financiën. Fisconetplus is een **optionele bron**
(regel 9): host-toegang tot `https://www.minfin.fgov.be/*` en `https://eservices.minfin.fgov.be/*`
alleen via `optional_host_permissions`, pas gevraagd wanneer de gebruiker de bron "Fisconetplus"
aanzet; standaard uit; door beleid uit te schakelen (`extraBronnenToegestaan`). In het IT-dossier
vermelden dat dit de eigen website van de FOD Financiën is. Vastgestelde URL's en valkuilen: zie
CLAUDE.md ("Fisconetplus").

140. Fiscale artikelverwijzingen in de tekst van beslissingen herkennen (NL en FR), in de
     gangbare notaties: "art. 49 WIB 92", "artikel 344, § 1, WIB 1992", "art. 49 CIR 92",
     "art. 1385undecies Ger.W.", "art. 49/1", exponenten, enz. (sluit aan bij de bestaande
     herkenning van wetsartikelen in de leesweergave, B en N).
141. Het relevante tijdstip uit de beslissing gebruiken (aanslagjaar → inkomstenjaar) om de
     juiste versie te kiezen; zonder tijdstip: de huidige versie, met de keuze om een andere
     versie te openen.
142. Bij een klik: één zoekopdracht in Fisconetplus met de exacte woordgroep tussen
     aanhalingstekens, **zonder komma's** (aanhalingstekens samen met een komma geven een
     foutpagina van Fisconetplus), het document kiezen waarvan de titel overeenkomt met artikel +
     wetboek + versie, en dat openen. De gevonden link lokaal bewaren (cache), zodat dezelfde
     versie later zonder zoeken opent.
143. Niet gevonden of twijfel: de zoekpagina van Fisconetplus openen met het artikel ingevuld,
     en dat zo melden.
144. In de kantlijn per artikel: "Versie aj. <jaar> (Fisconetplus)", "Huidige versie",
     "Commentaar (Fisconetplus)" en, waar beschikbaar, "Justel".
145. Geen massaal vooraf opzoeken: alleen bij een klik van de gebruiker (of hoogstens voor de
     artikels van de beslissing die open staat, één voor één), met cache.
146. Taal volgen van de instellingen: NL-titels ("Artikel …, WIB 92") of FR-titels
     ("Article …, CIR 92").

Na te gaan bij het bouwen: dezelfde titelopbouw voor WIB 92 zelf (niet alleen KB/WIB), W.BTW,
W.Reg., W.Succ., WDRT, zegelrechten; hoe ver de versies teruggaan; of "inkomsten X" altijd
overeenstemt met aanslagjaar X+1; de Franse titels.

## R. Uitbreidingen van 27-11-2026 (reeks van 24 punten)

Uitgevoerd in deze volgorde: stap 1 = R 23, 14, 9, 8 · stap 2 = R 11, 2, 1, 15, 16 · stap 3 = R 7, 5,
12, 19, 17, 3 · stap 4 = R 4, 6 · stap 5 = R 10, 18, 20, 13 · stap 6 = R 21, 22 · stap 7 = R 24.
Vormgeving volgens het stijlvoorstel (punt 89). Nieuwe rechten alleen als echt nodig, verantwoord in
het IT-dossier; iets ophalen van een andere site alleen via een optionele host-permissie (standaard
uit). Status: ✔ = gebouwd.

- R 1. ✔ Resultatensamenvatting (variant B): grote kop met aantal, één samenvattende zin uit de
  cijfers (alleen feiten, weglaten zonder duidelijke meerderheid), duur klein rechts; filterbalk met
  uitklaplijsten (Rechtscollege, Soort, Cassatiezaken, Jaar, Taal, Rechtsgebied, Sorteren), knoppen
  zonder bruikbare keuze verborgen; jaar met snelknoppen en per decennium; rechtsgebied met "Opnieuw
  zoeken met dit rechtsgebied"; rij actieve filters met ×, "Alle filters wissen", "45 van 60 getoond".
- R 2. ✔ Booleaanse operatoren en zoekhulp: EN/OF/NIET (ook ET/OU/SAUF, AND/OR/NOT) omgezet naar de
  Juportal-syntaxis (eerst live testen), uitleg in gewone taal tijdens het typen, zoekhulp met
  invulvakken, controle met verbetervoorstel, gewicht per woord (> <), zoeken binnen de resultaten;
  NL↔FR-woordenlijst (A1 10) naar voren gehaald.
- R 3. ✔ Markeren met kleuren en eigen betekenis, notitie per markering, per ECLI bewaard en robuust
  verankerd, ook in tweetalige weergave en naast de conclusie, overzicht, export als citaten (C 55–60).
- R 4. ✔ Offline bibliotheek (IndexedDB) met volledige tekst, automatisch geordend met vaste regels,
  zelf herschikken ("handmatig" wordt onthouden), doorzoekbaar, export/back-up, ongedaan maken (F 73–74).
- R 5. ✔ Marges en tekstbreedte in de leesweergave (schuifregelaar + snelkeuzes, marges, ruimte tussen
  alinea's), overal toegepast.
- R 6. ✔ Meerdere resultaten selecteren en downloaden (zip met vaste namen of één gebundelde pdf met
  inhoudstafel), volgens de regels van L 107–112.
- R 7. ✔ Citaten cursiveren in beslissingen (alle soorten aanhalingstekens, geneste citaten,
  citaatblokken; apostroffen uitgesloten), uitschakelbaar.
- R 8. ✔ Fiches uitgeklapt in de resultaten: kleinere, zachtere tekst met lichte tint, label
  "Fiche n", trefwoorden als grijze labels, lange fiches na ±4 regels afgekapt met "Meer lezen",
  zoekterm gemarkeerd; instelling alle / eerste / ingeklapt; per resultaat "Fiches inklappen".
- R 9. ✔ De kopregel van een resultaat is de link naar de leesweergave (Enter op een geselecteerd
  resultaat); "Openen op Juportal" verdwijnt; kleine link "Origineel op Juportal" (zonder leesweergave).
- R 10. ✔ Fiscale wetsartikelen naar Fisconetplus (sectie Q) via een klein menu, optionele bron.
- R 11. ✔ Zoekpaneel volgens variant A (meegroeiend zoekveld, knoppen voor operatoren, uitleg, ster
  om te bewaren, periode als schakelaar, actieve filters als labels, onderdelen met samenvatting).
- R 12. ✔ Conclusie van het OM: knop bovenaan, één keer nagaan of ze bestaat, "Arrest en conclusie
  naast elkaar" (eigen inhoudstafels, apart scrollen, omwisselbaar, op smal scherm tabbladen).
- R 13. ✔ Frans even volwaardig: Franse citeerwijze en afkortingen (voorstel, na te kijken),
  herkenning van alle Franstalige rechtscolleges, alles getest op Franse fixtures.
- R 14. ✔ Privacyverklaring: zin over plakken in AI-diensten geschrapt (NL en FR).
- R 15. ✔ "Bewaard en geschiedenis" met drie tabbladen (Zoekopdrachten, Beslissingen, Geschiedenis);
  geschiedenis blijft standaard uit, met melding en knop "Geschiedenis aanzetten".
- R 16. ✔ Sneller zoeken: contextmenu "Zoek in MJGA", trefwoord in de adresbalk, "Meer zoals dit",
  sneltoets.
- R 17. ✔ Lezen: verwijzingen klikbaar (rechtstreekse link of zoeklink, nooit een gok), afkortingen
  uitgelegd, leesplaats en "Lees later", focusmodus, twee beslissingen naast elkaar.
- R 18. ✔ Rechtsleer naar het open-access-archief van KU Leuven (optionele bron, gecachet), anders
  zoeklink.
- R 19. ✔ Preciezer citeren: randnummers en overwegingen; Grondwettelijk Hof A- en B-paragrafen.
- R 20. ✔ "Nieuw op Juportal" (vervangt E 71): laatst ingevoerde beslissingen, filters, gelezen
  markeren, één zoekopdracht per dag, gecachet.
- R 21. ✔ Afdrukweergave met marges, markeringen, cursieve citaten en referentie in de voettekst.
- R 22. ✔ Betrouwbaarheid: zelftest, melding bij trage of onbereikbare Juportal, herinnering om te
  exporteren, ongedaan maken, "Wat is nieuw".
- R 23. ✔ Naam overal alleen MJGA; de volledige naam enkel in het venster Hulp.
- R 24. ✔ Daarna de overige fasen 4, 5 en 6 afwerken. Stand na stap 7 (27-11-2026):
  - **Gebouwd:** A2 29 (hele tekst in een venster vanuit de resultaten), 31, 33, 34, 38, 39 (gelezen,
    dossiers in de bibliotheek), 41; E 65 (keuzelijst per belasting), 69 (aanslagjaar in de
    leesweergave; filteren erop niet), 70 (voorstel), 71 (via R 20); F 73, 74, 75 (referentielijst,
    markeringen als citaten), 76 (nieuw sinds vorige keer; geen RSS); G 78 (bestond al: "Wie citeert
    dit?" en "geciteerd door"); H 79 (alleen Fisconetplus als zoeklink); M 113, 115, 116; Q 140, 143,
    146 (R 10).
  - **Niet gebouwd, met reden:** A1 10 en 13 (automatische woordvormen en "Bedoelde u" vragen een
    taalkundige woordenlijst die er niet is); A1 11, 18, E 66, 67, 68 (juridische woordenlijsten,
    oud ↔ nieuw recht en artikels in gewone taal: alleen op basis van officiële bronnen, regel 6 —
    eerst de bronnen aanleveren); A1 19 (zoeken in gewone taal: de bestaande regels voor datum en
    artikel werken; meer vraagt een woordenlijst); A1 26 (adres van de lijst "meest bekeken" is niet
    vastgesteld; sorteren op raadplegingen kan wel); A2 35 (groeperen per thema); G 77 (meest
    geciteerd binnen de resultaten vraagt per beslissing een verzoek, regel 3); E 72 (procedureketen:
    Juportal legt die verbanden niet); B 54 en H 79 voor monKEY, StradaLex, EUR-Lex, HUDOC-zoeken,
    VLABEL, Justel (adressen niet vastgesteld of aanmelding nodig); I 80 (AI: tekst zou naar een
    externe dienst gaan, regels 10, 12 en 17); Q 141, 142, 144, 145 (juiste versie op Fisconetplus:
    pagina's werken alleen met JavaScript, niet zonder extra rechten op te halen).

---

## Fasen (voorstel)

**Vormgeving en gebruiksgemak (K 90–100) gelden voor elke fase**, niet als laatste
stap: elk nieuw scherm volgt meteen het ontwerpsysteem en de regels van sectie K.
**Beveiliging (secties O en P) geldt eveneens voor elke fase en gaat voor**: na elke fase het
IT-dossier, de CHANGELOG en de beveiligingscontrole bijwerken; vóór elke publicatie een
onafhankelijke beveiligingsreview.

- **Fase 0 — Fundament:** projectstructuur, manifest, Juportal-adapter (selectors,
  veldnamen, URL's), centrale tekstpatronen NL/FR, opslag, instellingen,
  testpagina's, ontwerpsysteem (K 89). Open vragen stellen.
- **Fase 1 — Eigen zoekmachine (basis):** A1 1–9, 14–17, 20–25; A2 27–28, 30, 32,
  36–37, 40; zoeken op artikel N 117–124.
- **Fase 2 — Weergave van een beslissing:** B 42–53 en 147, D 61–64, leesinstellingen
  K 101–106, "Kopieer voor AI" M 114. Als het eenvoudig kan, hier (of al in
  fase 1) ook selecteren en downloaden van een selectie als afzonderlijke pdf's
  (L 107, eerste keuze van 108, met de regels van 111).
- **Fase 3 — Markeringen en notities:** C 55–60.
- **Fase 4 — Slimmer zoeken en fiscaliteit:** A1 10–13, 18–19, 26; A2 29, 31,
  33–35, 38–39, 41; E 65–72; hyperlinks naar fiscale artikelen in Fisconetplus Q 140–146
  (optionele bron, standaard uit); meerdere beslissingen downloaden en exporteren
  L 107–112 (voor zover niet al eerder gedaan).
- **Fase 5 — Persoonlijke laag en citatienetwerk:** F 73–76, G 77–78, B 54.
- **Fase 6 — Meerdere bronnen en AI:** H 79, I 80, samenwerking met
  AI-assistenten M 113, 115–116. (Punt 113 is ook een richtlijn voor het herstijlen
  in fase 2.)
