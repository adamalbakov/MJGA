# Onafhankelijke beveiligingsreview — MJGA 0.6.0

**Datum:** 2026-11-27
**Reviewer:** onafhankelijke reviewer (subagent die de code niet schreef)
**Versie:** `manifest.json` → `"version": "0.6.0"` (commit `440fd1d`)

*(Version française ci-dessous / Franse versie hieronder.)*

---

# DEEL 1 — NEDERLANDS

## 1. Scope

Volledig gelezen, met bijzondere aandacht voor de code van "Stap 3" tot en met "Stap 7":

- `manifest.json`
- `src/background/achtergrond.js` (vooral de handler `je:bib`, `contextMenus`, omnibox)
- `src/shared/markeringen.js`, `bibliotheek.js`, `ophalen.js`, `zip.js`, `uitvoer.js`, `zelftest.js`, `opslag.js`, `basis.js`, `citaat.js` (klembord), `juportal-adapter.js` (`veiligeUrl`, `leesBeslissing`)
- `src/data/links.js`, `src/data/rechtsleer.js`
- `src/pages/bibliotheek.js`, `src/pages/download.js`, `src/pages/opties.js` (back-up, "Alle gegevens wissen"), relevante delen van `src/pages/zoeken.js` (links, download, exportbeleid)
- `src/content/beslissing.js`: markeringen en het venstertje, `verrijk()`, `artikelMenu`, `zetAfdruk`, de `copy`-handler, `kopieerTweetalig`, de klikhandler, bewaren in de bibliotheek
- `tools/controle.ps1` uitgevoerd: **37/37 controles geslaagd, 274/274 tests geslaagd**.
- Ter controle van claims: `docs/it-dossier/dossier-NL.md` §3, §5, §6.

Getoetst aan `CLAUDE.md`, regels 8–20.

## 2. Methode

- Handmatige code-review; elke claim in commentaar en in het IT-dossier is in de code nagegaan.
- Gevolgd: elk pad van onbetrouwbare invoer (Juportal-DOM, met `fetch` opgehaalde pagina's, back-upbestanden in JSON, berichten van content scripts, URL-hash/-query, inhoud van de opslag) naar gevoelige plekken: DOM, attributen `href`, CSS-tekst, HTML-tekenreeksen (klembord, gegenereerde HTML-bestanden, blob-document), CSV, zip-bestandsnamen, IndexedDB, netwerk.
- Aanvallersmodel: (a) andere website; (b) gecompromitteerde of door XSS getroffen Juportal-pagina; (c) een kwaadaardig of gemanipuleerd back-upbestand dat de gebruiker terugzet; (d) gebruiker die het IT-beleid wil omzeilen.
- Geen dynamische tests in een browser buiten `tools/controle.ps1`.

## 3. Wat in orde is (geverifieerd)

- **Rechten:** `storage`, `contextMenus` + host-toegang alleen tot de twee Juportal-domeinen. `contextMenus` geeft alleen de selectie bij een klik op het menu; geen toegang tot andere pagina's. Geen `tabs`, `downloads`, `scripting`, `<all_urls>`, geen `externally_connectable`, geen `web_accessible_resources`.
- **Netwerk:** alle `fetch`-oproepen (`ophalen.js`, `zelftest.js`, `beslissing.js`) gaan naar Juportal; de URL wordt opgebouwd uit een ECLI dat eerst tegen `^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$` wordt gecontroleerd (geen padinjectie) en een taal uit een vaste lijst. `pdf()` gebruikt `veiligeUrl` (alleen Juportal). Links naar curia, HUDOC, Kamer, Fisconetplus en KU Leuven (`links.js`) zijn gewone links, opgebouwd uit door regex gecontroleerde nummers, met `rel="noopener noreferrer"`; er wordt niets opgehaald. `connect-src` beperkt dit bovendien technisch.
- **Geen** `storage.sync`, `eval`, `new Function`, `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write` (bevestigd door `controle.ps1` en handmatig).
- **`je:bib`:** alleen van een content script in een Juportal-tabblad (`berichtToegelaten`), vorm gecontroleerd (`actie` uit vaste lijst, ECLI-regex, grootte < 3 MB), daarna volledige zuivering in `JE.bibliotheek.schoon` (vaste velden, lengtes, `soort` uit vaste lijst, tekststructuur met alleen `#`, `br`, `a`, `b`, `strong`, `i`, `em`, `u`, `sup`, `sub`, diepte ≤ 6, links via `veiligeUrl`). Een webpagina kan zelf geen berichten sturen; de knop "Bewaar" vereist een echte klik (`isTrusted`).
- **Terugzetten van back-ups** (bibliotheek en markeringen): `JSON.parse` + controle van `soort`, daarna per record `schoon`/`schoonAlles`. Een sleutel `__proto__` leidt niet tot prototypevervuiling (spreiding kopieert eigen eigenschappen; alleen vaste velden worden overgenomen; ECLI-sleutels door regex). Groottegrens (200 MB / 20 MB).
- **Gegenereerde HTML** (`uitvoer.htmlBestand`, `referentielijst`, bundel in `download.js`, `kopieerTweetalig`, `citaat.kopieer`): alle variabele tekst gaat door `JE.html` (escapet `& < > " '`); tagnamen komen uit een vaste lijst; `href` gaat door `veiligeUrl` (alleen `https:`). Gegenereerde documenten hebben een eigen CSP `default-src 'none'` (geen scripts). Geen injectie gevonden.
- **Klembord bij kopiëren** (`veiligeKopie`, review BR-01): witte lijst van elementen, alle attributen weg, `href` alleen `https:`; selectie moet volledig binnen de leestekst/noten liggen.
- **`verrijk()`:** werkt alleen op tekstknopen; nieuwe knopen met `JE.el`; regexen uit vaste lijsten of ontsnapte zoektermen; links naar Juportal via `veiligeUrl`, externe links alleen via `links.js`.
- **`zetAfdruk`:** de tekst komt via `textContent` in een `<style>`; `"`, `\`, regeleinden en `< >` worden ontsnapt; de bronvelden zijn eerst met `JE.schoon` genormaliseerd (alle witruimte, ook `\f`, wordt een spatie). Geen uitbraak uit de CSS-tekenreeks mogelijk (zie BR6-05 voor verharding).
- **CSV:** cellen tussen aanhalingstekens, `"` verdubbeld, cellen die beginnen met `= + - @ TAB CR` krijgen een apostrof (OWASP-aanbeveling).
- **Zip:** bestandsnamen zonder `/ \ : * ? " < > |`, controletekens en voorloopperiodes → geen "zip slip"; uniek gemaakt.
- **Juportal ontzien:** `ophalen.reeks` één voor één, pauze 1,5 s, eerst cache, annuleren, maximum 50 (200 na bevestiging). Zelftest: drie leesverzoeken na een klik, niets ingediend.
- **Klikhandlers** in de leesweergave, bibliotheek en downloadvenster controleren `isTrusted`.

## 4. Bevindingen

Ernst: **hoog / middel / laag / info**. Er werden **geen hoge** bevindingen vastgesteld.

| Id | Ernst | Locatie | Beschrijving | Scenario | Aanbeveling |
|---|---|---|---|---|---|
| BR6-01 | middel | `src/shared/opslag.js:187-190`, `src/pages/opties.js:241-246`, `src/shared/teksten.js:831,835`, `docs/it-dossier/dossier-NL.md:104` | **"Alle gegevens van de extensie wissen" wist de bibliotheek niet.** `allesWissen()` maakt alleen `storage.local` en `storage.session` leeg. De IndexedDB-database `mjga` (bewaarde beslissingen met volledige tekst, dossiernamen, eigen namen) blijft staan; `JE.bibliotheek.wisAlles()` bestaat maar wordt nergens aangeroepen. Het IT-dossier beweert het tegendeel ("weg met 'Alle gegevens wissen'"). Strijdig met regel 19. | Een gebruiker op een gedeelde of over te dragen pc wist "alle gegevens" en denkt dat er niets meer staat. De dossiernamen (bv. naam van een cliënt/belastingplichtige) en de bewaarde beslissingen blijven leesbaar voor wie het profiel later gebruikt of kopieert. | In `allesWissen()` ook de IndexedDB wissen (`indexedDB.deleteDatabase('mjga')` of `JE.bibliotheek.wisAlles()`, met de database eerst gesloten), en dat ook vanuit de opties-pagina laden. De bevestigingstekst (NL/FR) uitbreiden met "bibliotheek, markeringen en notities". Een test toevoegen die nagaat dat na wissen ook `JE.bibliotheek.alle()` leeg is. |
| BR6-02 | middel | `src/content/beslissing.js:1034, 1082, 1147-1155, 1647`; `docs/it-dossier/dossier-NL.md:158-162` | **Notities staan in de DOM van de Juportal-pagina.** De notitie van een markering wordt als `title` op elk `<mark class="je-mk">` gezet (`mkTitel`, tot 200 tekens) en in het venstertje als `textarea`-waarde getoond, allebei in de gedeelde DOM van juportal.be. Scripts van Juportal (of een aanvaller via XSS/compromis van Juportal) kunnen ze lezen. Het dossier zegt in §5 dat er "geen gevoelige gegevens" in de Juportal-pagina getoond worden; notities zijn volgens regel 16 juist het gevoeligste gegeven (beroepsgeheim, ondanks de waarschuwing). | XSS op een Juportal-beslissingspagina: `document.querySelectorAll('mark.je-mk[title]')` levert de notities van de gebruiker bij die beslissing; bij het openen van het venstertje ook de volledige notitie (tot 4000 tekens). Exfiltratie naar elke server is vanuit de pagina mogelijk (de CSP van de extensie geldt daar niet). | Geen notitietekst in attributen van de pagina-DOM zetten (`title` alleen met de betekenis van de kleur; notitie enkel als icoon "heeft notitie"). Het venstertje met notitie bij voorkeur in een **gesloten Shadow DOM** of enkel op een extensiepagina (bv. het overzicht van markeringen) laten bewerken. In het dossier (§3/§5, NL en FR) eerlijk vermelden welke gegevens in de Juportal-pagina zichtbaar zijn (gemarkeerde tekst, kleur, eventueel notities). |
| BR6-03 | laag | `src/pages/download.js:23-197`, `src/pages/bibliotheek.js:37, 196-200`, `src/pages/zoeken.js:1755, 1916-1919`, `src/shared/teksten.js:540`, `src/shared/opslag.js:288-300`, `src/pages/bibliotheek.js:207`, `docs/it-dossier/dossier-NL.md:166-174` | **Beleid wordt niet overal afgedwongen.** (a) `exportToegestaan=false` verbergt alleen de knoppen; `JE.download.open` controleert het beleid zelf niet, en "Back-up maken" van de bibliotheek (volledige teksten als JSON-bestand) blijft altijd beschikbaar. (b) De downloadvorm "Tekstbestand (bv. voor een AI-assistent)" valt niet onder `aiToegestaan` (regel 12). (c) Bij `notitiesToegestaan=false` worden notities uit een teruggezet back-upbestand (opties of bibliotheek) toch bewaard (`zetMarkeringenTerug` behoudt `notitie`). (d) Dossier §6 noemt `notitiesToegestaan` en `extraBronnenToegestaan` nog "gereserveerd", terwijl ze nu gebruikt worden. | Een IT-dienst zet export of notities uit via beleid en vertrouwt erop. Via een teruggezette back-up staan er toch notities in de opslag; via de bibliotheek-back-up of (na het tonen van een verborgen knop via de ontwikkelaarstools, indien toegelaten) via het downloadvenster kunnen toch bestanden gemaakt worden. Geen gegevenslek naar buiten, wel een beleid dat minder doet dan het dossier zegt. | Beleid ook in de functie zelf controleren (`JE.download.open`, `exporteer()`), niet alleen in de interface. In `zetMarkeringenTerug` (en `bewaarMarkering`) `notitie` leegmaken als het beleid of de instelling notities uitschakelt. De tekst-voor-AI-optie verbergen bij `aiToegestaan=false` of het label neutraal maken. Dossier §6 (NL/FR) bijwerken met de huidige werking per sleutel. |
| BR6-04 | laag | `src/pages/download.js:137-166`, `src/shared/uitvoer.js:61-87`, `tools/controle.ps1` | **Bundel als blob-document met de oorsprong van de extensie.** De bundel wordt als HTML-tekenreeks opgebouwd en via `URL.createObjectURL` + `window.open(adres, '_blank')` geopend. Een blob-URL van een extensiepagina heeft de **oorsprong van de extensie** (`chrome-extension://…`): zou er ooit een script in uitgevoerd worden, dan heeft het alle API's en rechten van de extensie, plus `window.opener` (geen `noopener`). Vandaag is dit **niet uitbuitbaar**: alles wordt ontsnapt met `JE.html`, links gaan door `veiligeUrl`, en scripts worden geblokkeerd door de eigen CSP-meta en de geërfde CSP van de extensie. Maar de veiligheid hangt volledig af van correct ontsnappen in tekenreekssjablonen, en `controle.ps1` controleert die sjablonen niet. | Een toekomstige wijziging vergeet `JE.html` rond één veld (bv. `rechtsgebied`) en een gecompromitteerde Juportal levert `<img src=x onerror=…>`: de CSP zou dit nog tegenhouden, maar een tweede fout (bv. versoepelde CSP) geeft code-uitvoering met de rechten van de extensie. | `window.open(adres, '_blank', 'noopener')`. Liever de bundel opbouwen met DOM-API's in een `document.implementation.createHTMLDocument()` en serialiseren, of hem enkel als bestand bewaren (dan opent hij als `file:` zonder rechten van de extensie). In `tests/` een test met kwaadaardige inhoud (`<script>`, `"><img onerror>`, `javascript:`-links) op `htmlBestand`, `referentielijst` en de bundel. |
| BR6-05 | info | `src/content/beslissing.js:1244` | De ontsnapping in `zetAfdruk` dekt `\ " \n \r U+2028 U+2029 < >`, maar niet `\f` (form feed, voor CSS ook een regeleinde) en NUL. Vandaag niet uitbuitbaar omdat de velden met `JE.schoon` genormaliseerd zijn en het eigen sjabloon van de gebruiker komt; bovendien zou een CSS-injectie enkel de Juportal-pagina zelf raken. | Geen realistisch scenario vandaag. | Elk teken buiten `[\p{L}\p{N} .,;:()/–-]` als `\hex ` ontsnappen (witte lijst i.p.v. zwarte lijst). |
| BR6-06 | info | `src/content/beslissing.js:1144, 1167, 1641-1646` | De acties in het markeringsvenstertje (kleur, kopiëren, verwijderen, notitie bewaren) lezen `ecli` en `mk` uit `data-*`-attributen in de pagina-DOM. De klik zelf is echt (`isTrusted`), maar een script van de pagina kan die attributen vooraf wijzigen. Strijdig met regel 18 ("nooit vertrouwen op DOM-attributen"). | Een gecompromitteerde Juportal wijzigt `data-mk` van het open venstertje: de echte klik van de gebruiker op "Verwijderen" verwijdert een andere markering, of een getypte notitie komt bij een andere markering terecht. Lage impact (lokale gegevens, ongedaan maken mogelijk). | De toestand van het open venstertje in de JS-toestand houden (bv. `s.open = { ecli, id }` of een `WeakMap` element → gegevens) in plaats van in `dataset`. |
| BR6-07 | info | `src/background/achtergrond.js:197-208`, `src/shared/opslag.js:268-279`, `manifest.json` (geen `incognito`) | In Chrome ("spanning") komen beslissingen die in een incognitovenster in de bibliotheek bewaard worden, en markeringen/notities die daar gemaakt worden, in de blijvende IndexedDB/`storage.local`. De tijdelijke opslag en de geschiedenis houden wel rekening met incognito (BR-07). | Wie in incognito werkt, verwacht geen sporen; dossiernamen en notities blijven toch bewaard. Het gaat wel om uitdrukkelijke acties van de gebruiker. | Documenteren in dossier en hulp, of in incognito een melding tonen bij "Bewaar"/markeren (`sender.tab.incognito` is beschikbaar in de achtergrond). |
| BR6-08 | info | `src/content/beslissing.js:1449-1455, 1066-1085`; `src/data/links.js` | (a) De leesweergave toont in de Juportal-DOM of een beslissing in de bibliotheek staat en welke passages gemarkeerd zijn; Juportal kan dat lezen (uitbreiding van aanvaard restrisico BR-11). (b) De gewone links naar curia, HUDOC, Kamer en KU Leuven vallen niet onder `extraBronnenToegestaan`; er wordt niets opgehaald en er is geen recht voor nodig, maar een IT-dienst kan verwachten dat deze sleutel ook die links uitzet. | Laag gevoelig. | Vermelden in dossier §5 en §6 (NL/FR); eventueel de externe links ook onder `extraBronnenToegestaan` laten vallen. |
| BR6-09 | info | `src/shared/uitvoer.js:41-45` | De CSV-bescherming volgt OWASP (`= + - @ TAB CR`). Sommige spreadsheetprogramma's negeren voorloopspaties of LF vóór een formule. | Theoretisch; velden komen uit Juportal en zijn genormaliseerd. | Eventueel ook cellen neutraliseren die na `trimStart()` met een van die tekens beginnen, en `\n` toevoegen. |

## 5. Antwoorden op de gestelde vragen

1. **Onbetrouwbare Juportal-inhoud naar HTML/CSS/URL:** geen XSS of injectie gevonden. DOM via `JE.el`/`bouwInhoud`; HTML-tekenreeksen consequent met `JE.html`; URL's via `veiligeUrl`/`veiligeLink`; CSS-tekst ontsnapt (BR6-05 verharding). Structureel aandachtspunt: BR6-04.
2. **Berichten:** `je:bib` correct op afzender en vorm gecontroleerd en volledig gezuiverd. Geen `onMessageExternal`, geen `externally_connectable`.
3. **IndexedDB/opslag bij import:** back-ups worden correct als onbetrouwbaar behandeld (vaste velden, lengtes, regex, witte lijst van knopen, links alleen `https:`); geen prototypevervuiling. Beleid voor notities wordt bij import niet toegepast (BR6-03).
4. **Gegenereerde HTML-bestanden en bundel:** correct ontsnapt, eigen CSP zonder scripts; de bundel heeft echter de oorsprong van de extensie (BR6-04).
5. **Externe links:** alleen gewone links, niets opgehaald, `noopener noreferrer`.
6. **CSV-formule-injectie:** afgeschermd (BR6-09 kleine verharding).
7. **Rechten:** minimaal; `contextMenus` verantwoord in het dossier.
8. **Iets naar buiten?** Nee. Alle verkeer gaat naar Juportal; geen telemetrie.
9. **`storage.sync`, `eval`, `innerHTML`:** niet gebruikt.
10. **Privacy:** wel twee middelzware punten: wissen laat de bibliotheek staan (BR6-01) en notities staan in de Juportal-DOM (BR6-02).

## 6. Conclusie

De nieuwe code (markeringen, bibliotheek, download, zip, export, zelftest, links) is zorgvuldig geschreven: onbetrouwbare invoer wordt overal gezuiverd, er gaat niets naar buiten, de rechten blijven minimaal en de automatische controle slaagt volledig. Er zijn geen hoge bevindingen. Twee middelzware privacypunten raken rechtstreeks harde regels 16 en 19 en de juistheid van het IT-dossier.

**Geschikt voor publicatie: ja, na herstel van BR6-01 (bibliotheek wissen bij "Alle gegevens wissen") en BR6-02 (geen notities in de DOM van de Juportal-pagina), met bijwerking van het IT-dossier (NL/FR) volgens BR6-03.** BR6-03 en BR6-04 worden aanbevolen vóór de organisatieversie; de overige punten zijn verhardingen en documentatie.

---

# PARTIE 2 — FRANÇAIS

## 1. Périmètre

Lus intégralement, avec une attention particulière pour le code des « Stap 3 » à « Stap 7 » :

- `manifest.json`
- `src/background/achtergrond.js` (surtout le gestionnaire `je:bib`, `contextMenus`, omnibox)
- `src/shared/markeringen.js`, `bibliotheek.js`, `ophalen.js`, `zip.js`, `uitvoer.js`, `zelftest.js`, `opslag.js`, `basis.js`, `citaat.js` (presse-papiers), `juportal-adapter.js` (`veiligeUrl`, `leesBeslissing`)
- `src/data/links.js`, `src/data/rechtsleer.js`
- `src/pages/bibliotheek.js`, `src/pages/download.js`, `src/pages/opties.js` (sauvegarde, « Effacer toutes les données »), parties pertinentes de `src/pages/zoeken.js`
- `src/content/beslissing.js` : surlignages et leur fenêtre, `verrijk()`, `artikelMenu`, `zetAfdruk`, gestionnaire `copy`, `kopieerTweetalig`, gestionnaire de clics, enregistrement en bibliothèque
- `tools/controle.ps1` exécuté : **37/37 contrôles réussis, 274/274 tests réussis**.
- Vérification des affirmations du dossier : `docs/it-dossier/dossier-NL.md` §3, §5, §6.

Évalué au regard de `CLAUDE.md`, règles 8 à 20.

## 2. Méthode

- Revue manuelle du code ; chaque affirmation des commentaires et du dossier informatique a été vérifiée dans le code.
- Suivi de chaque chemin d'entrée non fiable (DOM de Juportal, pages récupérées par `fetch`, fichiers de sauvegarde JSON, messages des content scripts, hash/query d'URL, contenu du stockage) vers les points sensibles : DOM, attributs `href`, texte CSS, chaînes HTML (presse-papiers, fichiers HTML générés, document blob), CSV, noms de fichiers zip, IndexedDB, réseau.
- Modèle d'attaquant : (a) autre site web ; (b) page Juportal compromise ou touchée par une XSS ; (c) fichier de sauvegarde malveillant restauré par l'utilisateur ; (d) utilisateur cherchant à contourner la politique informatique.
- Pas de tests dynamiques en navigateur en dehors de `tools/controle.ps1`.

## 3. Ce qui est en ordre (vérifié)

- **Permissions :** `storage`, `contextMenus` + accès hôte uniquement aux deux domaines Juportal. `contextMenus` ne fournit que la sélection lors d'un clic sur le menu. Pas de `tabs`, `downloads`, `scripting`, `<all_urls>`, `externally_connectable` ni `web_accessible_resources`.
- **Réseau :** tous les `fetch` vont vers Juportal ; l'URL est construite à partir d'un ECLI validé par expression régulière (pas d'injection de chemin) et d'une langue issue d'une liste fixe. Les liens vers curia, HUDOC, la Chambre, Fisconetplus et la KU Leuven sont de simples liens, construits à partir de numéros validés, avec `rel="noopener noreferrer"` ; rien n'est téléchargé. `connect-src` le garantit techniquement.
- **Aucun** `storage.sync`, `eval`, `new Function`, `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`.
- **`je:bib` :** uniquement depuis un content script dans un onglet Juportal, forme contrôlée (action dans une liste fixe, regex ECLI, taille < 3 Mo), puis nettoyage complet dans `JE.bibliotheek.schoon` (champs fixes, longueurs, structure de texte limitée à des nœuds autorisés, profondeur ≤ 6, liens via `veiligeUrl`). Une page web ne peut pas envoyer de messages ; le bouton « Enregistrer » exige un vrai clic (`isTrusted`).
- **Restauration de sauvegardes** (bibliothèque et surlignages) : `JSON.parse` + contrôle de `soort`, puis nettoyage par enregistrement. Pas de pollution de prototype. Limites de taille.
- **HTML généré** (`htmlBestand`, `referentielijst`, recueil, `kopieerTweetalig`, `citaat.kopieer`) : tout texte variable passe par `JE.html` ; noms de balises issus d'une liste fixe ; `href` via `veiligeUrl` (`https:` uniquement) ; CSP propre `default-src 'none'`. Aucune injection trouvée.
- **Presse-papiers lors d'une copie** (`veiligeKopie`) : liste blanche d'éléments, tous les attributs supprimés, `href` uniquement `https:` ; sélection entièrement dans le texte/les notes.
- **`verrijk()` :** uniquement sur des nœuds texte, nouveaux nœuds via `JE.el`, expressions régulières construites à partir de listes fixes ou de termes échappés.
- **`zetAfdruk` :** texte inséré via `textContent` dans un `<style>`, avec échappement de `"`, `\`, sauts de ligne et `< >` ; champs normalisés par `JE.schoon`. Pas d'évasion possible de la chaîne CSS (voir BR6-05).
- **CSV :** cellules entre guillemets, `"` doublés, cellules commençant par `= + - @ TAB CR` préfixées d'une apostrophe.
- **Zip :** noms de fichiers sans séparateurs ni caractères interdits ni points initiaux → pas de « zip slip ».
- **Ménagement de Juportal :** un par un, pause de 1,5 s, cache d'abord, annulation, maximum 50 (200 après confirmation). Autotest : trois requêtes de lecture après un clic, rien n'est soumis.
- **Gestionnaires de clics** : contrôle `isTrusted`.

## 4. Constatations

Gravité : **haute / moyenne / faible / info**. **Aucune** constatation de gravité haute.

| Id | Gravité | Emplacement | Description | Scénario | Recommandation |
|---|---|---|---|---|---|
| BR6-01 | moyenne | `src/shared/opslag.js:187-190`, `src/pages/opties.js:241-246`, `src/shared/teksten.js:831,835`, `docs/it-dossier/dossier-NL.md:104` | **« Effacer toutes les données de l'extension » n'efface pas la bibliothèque.** `allesWissen()` vide uniquement `storage.local` et `storage.session`. La base IndexedDB `mjga` (décisions enregistrées avec texte intégral, noms de dossiers, noms propres) subsiste ; `JE.bibliotheek.wisAlles()` existe mais n'est jamais appelée. Le dossier informatique affirme le contraire. Contraire à la règle 19. | Sur un PC partagé ou transmis, l'utilisateur efface « toutes les données » et croit qu'il ne reste rien. Les noms de dossiers (p. ex. nom d'un client/contribuable) et les décisions restent lisibles. | Effacer aussi l'IndexedDB dans `allesWissen()` (`indexedDB.deleteDatabase('mjga')` ou `JE.bibliotheek.wisAlles()`, après fermeture de la base). Compléter le texte de confirmation (NL/FR) : « bibliothèque, surlignages et notes ». Ajouter un test vérifiant que `JE.bibliotheek.alle()` est vide après effacement. |
| BR6-02 | moyenne | `src/content/beslissing.js:1034, 1082, 1147-1155, 1647` ; `docs/it-dossier/dossier-NL.md:158-162` | **Les notes se trouvent dans le DOM de la page Juportal.** La note d'un surlignage est placée en attribut `title` de chaque `<mark class="je-mk">` (jusqu'à 200 caractères) et affichée dans un `textarea` de la fenêtre, tous deux dans le DOM partagé de juportal.be. Les scripts de Juportal (ou un attaquant via XSS/compromission) peuvent les lire. Le dossier affirme qu'aucune donnée sensible n'est affichée dans la page Juportal ; or les notes sont la donnée la plus sensible selon la règle 16 (secret professionnel). | XSS sur une page de décision : `document.querySelectorAll('mark.je-mk[title]')` révèle les notes de l'utilisateur ; à l'ouverture de la fenêtre, la note complète (jusqu'à 4000 caractères). Exfiltration possible vers n'importe quel serveur depuis la page. | Ne plus placer le texte des notes dans des attributs du DOM de la page (`title` limité à la signification de la couleur ; note signalée par une simple icône). Éditer les notes de préférence dans un **Shadow DOM fermé** ou uniquement sur une page de l'extension. Indiquer honnêtement dans le dossier (§3/§5, NL et FR) quelles données sont visibles dans la page Juportal. |
| BR6-03 | faible | `src/pages/download.js:23-197`, `src/pages/bibliotheek.js:37, 196-200, 207`, `src/pages/zoeken.js:1755, 1916-1919`, `src/shared/teksten.js:540`, `src/shared/opslag.js:288-300`, `docs/it-dossier/dossier-NL.md:166-174` | **La politique n'est pas appliquée partout.** (a) `exportToegestaan=false` masque seulement les boutons ; `JE.download.open` ne vérifie pas la politique et la « sauvegarde » de la bibliothèque (textes complets en JSON) reste toujours disponible. (b) Le format « Fichier texte (p. ex. pour un assistant IA) » ne relève pas de `aiToegestaan` (règle 12). (c) Avec `notitiesToegestaan=false`, les notes d'un fichier de sauvegarde restauré sont tout de même conservées. (d) Le dossier §6 qualifie encore `notitiesToegestaan` et `extraBronnenToegestaan` de « réservées ». | Un service informatique désactive l'export ou les notes par politique et s'y fie ; des notes arrivent quand même via une sauvegarde restaurée, et des fichiers peuvent quand même être créés via la sauvegarde de la bibliothèque. Pas de fuite vers l'extérieur, mais une politique plus faible que ce que dit le dossier. | Vérifier la politique dans la fonction elle-même (`JE.download.open`, `exporteer()`). Vider `notitie` dans `zetMarkeringenTerug` (et `bewaarMarkering`) lorsque les notes sont désactivées. Masquer l'option « pour IA » si `aiToegestaan=false` ou neutraliser son libellé. Mettre à jour le dossier §6 (NL/FR). |
| BR6-04 | faible | `src/pages/download.js:137-166`, `src/shared/uitvoer.js:61-87`, `tools/controle.ps1` | **Recueil ouvert comme document blob avec l'origine de l'extension.** Le recueil est construit comme chaîne HTML puis ouvert via `URL.createObjectURL` + `window.open(adres, '_blank')`. Une URL blob créée par une page d'extension a **l'origine de l'extension** : un script qui s'y exécuterait disposerait de toutes les API de l'extension, plus `window.opener` (pas de `noopener`). **Non exploitable aujourd'hui** (tout est échappé, liens via `veiligeUrl`, scripts bloqués par la CSP propre et la CSP héritée), mais la sécurité repose entièrement sur l'échappement dans des gabarits de chaînes, que `controle.ps1` ne vérifie pas. | Une modification future oublie `JE.html` autour d'un champ et une Juportal compromise fournit `<img src=x onerror=…>` ; une seconde erreur (CSP assouplie) donnerait une exécution de code avec les droits de l'extension. | `window.open(adres, '_blank', 'noopener')`. De préférence construire le recueil via les API DOM dans `document.implementation.createHTMLDocument()` puis sérialiser, ou seulement l'enregistrer comme fichier (ouvert alors en `file:` sans droits d'extension). Ajouter des tests avec contenu malveillant sur `htmlBestand`, `referentielijst` et le recueil. |
| BR6-05 | info | `src/content/beslissing.js:1244` | L'échappement de `zetAfdruk` couvre `\ " \n \r U+2028 U+2029 < >`, mais pas `\f` (saut de page, aussi fin de ligne en CSS) ni NUL. Non exploitable aujourd'hui (champs normalisés par `JE.schoon`, gabarit fourni par l'utilisateur ; une injection CSS ne toucherait que la page Juportal elle-même). | Pas de scénario réaliste aujourd'hui. | Échapper en `\hex ` tout caractère hors d'une liste blanche (au lieu d'une liste noire). |
| BR6-06 | info | `src/content/beslissing.js:1144, 1167, 1641-1646` | Les actions de la fenêtre de surlignage (couleur, copie, suppression, enregistrement de la note) lisent `ecli` et `mk` dans des attributs `data-*` du DOM de la page. Le clic est authentique (`isTrusted`), mais un script de la page peut modifier ces attributs au préalable. Contraire à la règle 18. | Une Juportal compromise modifie `data-mk` de la fenêtre ouverte : le vrai clic sur « Supprimer » supprime un autre surlignage, ou une note saisie est rattachée à un autre surlignage. Impact faible (données locales, annulation possible). | Conserver l'état de la fenêtre ouverte dans l'état JS (`s.open = { ecli, id }` ou `WeakMap`) plutôt que dans `dataset`. |
| BR6-07 | info | `src/background/achtergrond.js:197-208`, `src/shared/opslag.js:268-279`, `manifest.json` (pas de clé `incognito`) | Dans Chrome (mode « spanning »), les décisions enregistrées en bibliothèque et les surlignages/notes créés dans une fenêtre de navigation privée sont conservés durablement (IndexedDB/`storage.local`). Le cache et l'historique tiennent compte du mode privé (BR-07). | L'utilisateur en navigation privée n'attend aucune trace ; les noms de dossiers et notes subsistent. Il s'agit toutefois d'actions explicites. | Documenter dans le dossier et l'aide, ou afficher un avertissement en navigation privée lors de « Enregistrer »/surligner (`sender.tab.incognito` est disponible en arrière-plan). |
| BR6-08 | info | `src/content/beslissing.js:1449-1455, 1066-1085` ; `src/data/links.js` | (a) La vue de lecture indique dans le DOM de Juportal si une décision est dans la bibliothèque et quels passages sont surlignés ; Juportal peut le lire (extension du risque résiduel accepté BR-11). (b) Les liens simples vers curia, HUDOC, la Chambre et la KU Leuven ne relèvent pas de `extraBronnenToegestaan` ; rien n'est téléchargé, aucune permission n'est nécessaire, mais un service informatique pourrait s'attendre à ce que cette clé les désactive aussi. | Faible sensibilité. | Mentionner au dossier §5 et §6 (NL/FR) ; éventuellement soumettre aussi ces liens à `extraBronnenToegestaan`. |
| BR6-09 | info | `src/shared/uitvoer.js:41-45` | La protection CSV suit l'OWASP (`= + - @ TAB CR`). Certains tableurs ignorent les espaces ou LF initiaux avant une formule. | Théorique ; les champs proviennent de Juportal et sont normalisés. | Neutraliser aussi les cellules qui, après `trimStart()`, commencent par l'un de ces caractères, et ajouter `\n`. |

## 5. Réponses aux questions posées

1. **Contenu Juportal non fiable vers HTML/CSS/URL :** aucune XSS ni injection trouvée. Point structurel : BR6-04 ; durcissement : BR6-05.
2. **Messages :** `je:bib` correctement contrôlé (expéditeur et forme) et entièrement nettoyé. Pas de `onMessageExternal` ni `externally_connectable`.
3. **IndexedDB/stockage à l'import :** sauvegardes traitées comme non fiables, sans pollution de prototype. Politique des notes non appliquée à l'import (BR6-03).
4. **Fichiers HTML générés et recueil :** correctement échappés, CSP propre sans scripts ; le recueil a cependant l'origine de l'extension (BR6-04).
5. **Liens externes :** liens simples uniquement, rien n'est téléchargé, `noopener noreferrer`.
6. **Injection de formules CSV :** protégée (BR6-09, petit durcissement).
7. **Permissions :** minimales ; `contextMenus` justifiée dans le dossier.
8. **Quelque chose vers l'extérieur ?** Non. Tout le trafic va vers Juportal ; aucune télémétrie.
9. **`storage.sync`, `eval`, `innerHTML` :** non utilisés.
10. **Vie privée :** deux points de gravité moyenne : l'effacement laisse la bibliothèque (BR6-01) et les notes sont dans le DOM de Juportal (BR6-02).

## 6. Conclusion

Le nouveau code (surlignages, bibliothèque, téléchargement, zip, export, autotest, liens) est rédigé avec soin : les entrées non fiables sont nettoyées partout, rien ne sort du navigateur, les permissions restent minimales et le contrôle automatique réussit entièrement. Aucune constatation de gravité haute. Deux points de vie privée de gravité moyenne touchent directement les règles 16 et 19 et l'exactitude du dossier informatique.

**Apte à la publication : oui, après correction de BR6-01 (effacer la bibliothèque avec « Effacer toutes les données ») et BR6-02 (pas de notes dans le DOM de la page Juportal), avec mise à jour du dossier informatique (NL/FR) selon BR6-03.** BR6-03 et BR6-04 sont recommandées avant la version pour l'organisation ; les autres points sont des durcissements et de la documentation.


---

## Opvolging / Suivi (27-11-2026)

| ID | Stand / État |
|---|---|
| BR6-01 | Hersteld: `allesWissen()` wist ook IndexedDB (`mjga`). / Corrigé. |
| BR6-02 | Hersteld: notitietekst nooit meer in de Juportal-pagina (geen `title`, geen tekstvak); lezen en schrijven alleen in "Bewaard en geschiedenis → Markeringen". / Corrigé. |
| BR6-03 | Hersteld: `JE.download.open` en de back-up van de bibliotheek volgen `exportToegestaan`; "Tekstbestand (AI)" alleen als `aiToegestaan`; notities niet teruggezet als ze uit staan; IT-dossier §6 bijgewerkt. / Corrigé. |
| BR6-04 | Hersteld: bundel geopend via link met `noopener noreferrer`. / Corrigé. |
| BR6-05 | Hersteld: CSS-escape met witte lijst. / Corrigé. |
| BR6-06 | Hersteld: ECLI en id van het markeringsvenster komen uit de eigen toestand, ECLI gecontroleerd. / Corrigé. |
| BR6-07 | Aanvaard en gedocumenteerd in het IT-dossier. / Accepté et documenté. |
| BR6-08 | Aanvaard en gedocumenteerd in het IT-dossier. / Accepté et documenté. |
| BR6-09 | Hersteld: ook witruimte vóór `=`, `+`, `-`, `@` en regeleinden vooraan. / Corrigé. |
