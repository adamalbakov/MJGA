/*
 * Juportal enhanced — teksten van de interface (NL standaard, FR als optie) en thema.
 *
 * Twee soorten sleutels:
 *  - teksten die JavaScript toont (JE.t('sleutel')): staan in NL én FR hieronder;
 *  - teksten in de HTML (attribuut data-t, data-t-html, data-t-title, data-t-placeholder,
 *    data-t-aria): de Nederlandse tekst staat in de HTML zelf, de Franse hier in FR.
 * Ontbreekt een vertaling, dan wordt de Nederlandse tekst getoond.
 * Juridische inhoud (citeerwijze, afkortingen) staat NIET hier.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.taal = 'NL';

JE.teksten = {
  NL: {
    weghalen: 'Weghalen',
    'functie.lijsten': 'Keuzelijsten', 'functie.zoeken': 'Zoeken',
    // controle van de zoekopdracht
    'ctl.aanhalingsteken': 'Er ontbreekt een aanhalingsteken ("). Sluit de exacte woordgroep af.',
    'ctl.haakjes': 'Het aantal haakjes klopt niet: elke "(" heeft een ")" nodig.',
    'ctl.stopwoorden': 'De zoekterm bevat alleen veelvoorkomende woorden; Juportal schrapt die. Voeg een specifieker woord toe.',
    'ctl.kort': 'Juportal vereist minstens één woord van 5 tekens, of meerdere woorden van minstens 3 tekens.',
    'ctl.joker': 'Het jokerteken * werkt alleen achteraan een woord ("{w}").',
    'ctl.woordoperator': 'Juportal kent geen woorden als EN/OF/NIET als operator. Gebruik + (moet), - (mag niet) of de keuze bij "Zoekwijze".',
    'ctl.rolnummer': 'Een rolnummer moet minstens 4 tekens bevatten.',
    'ctl.datum': 'De begindatum van de beslissing ligt na de einddatum.',
    'ctl.invoerdatum': 'De begindatum van de publicatie ligt na de einddatum.',
    'ctl.taal': 'Kies minstens één taal.',
    'ctl.zoekin': 'Kies minstens één plaats om in te zoeken (tekst, samenvatting, …).',
    'ctl.leeg': 'Geef minstens één zoekcriterium in (zoekterm, ECLI, rolnummer, datum, trefwoord of wetsartikel).',
    // meldingen
    'm.linkGeladen': 'Bewaarde zoekopdracht geladen. Klik op Zoeken om ze uit te voeren.',
    'm.toegang': 'De extensie heeft nog geen toegang tot juportal.be. Die is nodig om te zoeken.',
    'm.toegangKnop': 'Toegang tot juportal.be geven',
    'm.lijstenLaden': 'De keuzelijsten (rechtscolleges, trefwoorden, wetboeken …) worden opgehaald bij Juportal. Dat gebeurt hooguit één keer per week.',
    'm.httpCode': 'Juportal antwoordde met code {code}',
    'm.gewijzigd': 'Juportal is gewijzigd, functie "{functie}" werkt tijdelijk niet.',
    'm.gewijzigdOplossing': 'Probeer het later opnieuw. Blijft het mislukken, dan moet de extensie aangepast worden aan de nieuwe Juportal; de andere functies werken wel.',
    'm.lijstenFout': 'De keuzelijsten van Juportal konden niet geladen worden.',
    'm.lijstenOplossing': 'Controleer je internetverbinding. Zoeken op tekst, ECLI, rolnummer en datum werkt intussen wel.',
    'm.opnieuw': 'Opnieuw proberen',
    'm.opnieuwZoeken': 'Opnieuw zoeken',
    'm.datumVerplaatst': 'De datum "{d}" werd naar het datumveld verplaatst.',
    'm.startFout': 'De zoekopdracht kon niet starten.',
    'm.startOplossing': 'Herlaad deze pagina en probeer opnieuw. Lukt het nog niet, zet de extensie dan uit en weer aan op de extensiepagina van de browser.',
    'm.meerFout': 'De volgende resultaten konden niet opgehaald worden.',
    'm.meerOplossing': 'Juportal onthoudt een zoekopdracht maar een tijdje. Zoek opnieuw en klik dan op "Meer resultaten laden".',
    'm.meerUitCache': 'Om meer resultaten te laden wordt de zoekopdracht opnieuw uitgevoerd. Klik daarna nog eens op "Meer resultaten laden".',
    'm.captcha': 'Juportal vraagt een controle (captcha).',
    'm.captchaOplossing': 'Het Juportal-tabblad werd geopend: vul de controle daar zelf in en klik op Zoeken. De resultaten verschijnen daarna hier.',
    'm.geweigerd': 'Juportal aanvaardde de zoekopdracht niet.',
    'm.geweigerdOplossing': 'Pas de zoekterm aan (bv. langere woorden) en probeer opnieuw.',
    'm.tabGesloten': 'Het Juportal-tabblad werd gesloten voor de zoekopdracht klaar was.',
    'm.onbekend': 'Er liep iets mis bij Juportal.',
    'm.onbekendOplossing': 'Probeer het over enkele ogenblikken opnieuw.',
    'm.gekopieerd': 'Gekopieerd: {tekst}',
    'm.kopieerFout': 'Kopiëren lukte niet.',
    'm.kopieerOplossing': 'Klik eerst ergens in deze pagina en probeer opnieuw.',
    'm.geladen': 'Zoekopdracht geladen. Klik op Zoeken (resultaten die nog bewaard zijn, verschijnen meteen).',
    'm.artikelToegevoegd': '"artikel {art}" werd aan de zoekterm toegevoegd. Probeer eventueel ook "art. {art}".',
    'm.voorbeeld': 'Ingevuld. Klik op Zoeken om het te proberen.',
    'm.verborgen': '"{rc}" wordt verborgen. Bovenaan bij "Verborgen" toon je het opnieuw.',
    'm.standaardHersteld': 'Standaardinstellingen hersteld (je zoektermen bleven staan).',
    'm.alsStandaard': 'Bewaard als standaard: zoekwijze, plaats, talen, rechtscolleges, rechtsgebieden, soorten en weergave.',
    'm.bewaard': 'Bewaard als "{naam}". Terug te vinden via "Bewaard en geschiedenis".',
    'm.startPagina': 'Er liep iets mis bij het openen van het zoekscherm.',
    // keuzelijsten
    'kl.filter': 'Typ om te filteren…', 'kl.jaar': 'Jaar…', 'kl.trefwoord': 'Typ een trefwoord, bv. inkomstenbelastingen',
    'kl.nietGeladen': 'Lijst nog niet geladen.', 'kl.niets': 'Niets gevonden.', 'kl.meer': '{n} meer — typ verder om te verfijnen.',
    'kl.aantal': 'aantal publicaties', 'kl.ster': 'Snelfilter aan of uit',
    // thesaurus
    'thes.advies': 'Tip: bij het Hof van Cassatie werkt CAS het best (zeker voor arresten en conclusies vanaf 1.4.2014). UTU bestaat pas sinds 15.3.2007. Het getal is het aantal publicaties.',
    'thes.adviesFout': 'Let op: je zoekt alleen bij het Hof van Cassatie met UTU-trefwoorden. Cassatiearresten en conclusies (zeker vanaf 1.4.2014) hebben CAS-trefwoorden; kies bij voorkeur CAS.',
    'snel.belasting': 'Belastingrecht',
    // labels onder de zoekbalk
    'lab.koppel': '"{w}" tussen aanhalingstekens',
    'lab.koppel.uitleg': 'Zonder aanhalingstekens leest Juportal het koppelteken als "mag niet".',
    'lab.koppelUit': '{w}: koppelteken als "mag niet"',
    'lab.datum': '{d} → datumveld',
    'lab.datum.uitleg': 'Juportal vindt datums niet in de tekst; daarom wordt de datum bij het zoeken naar het datumveld verplaatst.',
    'lab.datumUit': '{d} blijft in de zoekterm',
    'lab.wet': 'wettelijke bepaling: {wet}, art. {art}',
    'lab.rol': 'rolnummer → {r}',
    'lab.rol.uitleg': 'Zo vindt Juportal het rolnummer zowel met als zonder punten.',
    'lab.ongedaan': 'Ongedaan maken', 'lab.terug': 'Toch aanpassen',
    // wetsartikel
    'wet.nietHerkend': 'Niet herkend. Schrijf bv. "art. 1539 Ger.W." of vul de velden zelf in.',
    'wet.herkend': 'Artikel <strong>{art}</strong> van <strong>{wet}</strong>.',
    'wet.nietInLijst': 'Artikel <strong>{art}</strong>. Wetboek herkend ({wet}), maar de lijst van Juportal is nog niet geladen of bevat het niet.',
    'wet.afkOnbekend': 'Artikel <strong>{art}</strong>. Afkorting "{afk}" niet herkend: kies het wetboek bij "Velden zelf invullen".',
    'wet.geenWetboek': 'Artikel <strong>{art}</strong>. Geef ook het wetboek op (bv. Ger.W., WIB 92, W.BTW).',
    'wet.ookTekst': 'ook in de tekst zoeken',
    // samenvattingen naast de onderdelen
    'sv.exact': 'precies', 'sv.zin': 'gewone zin', 'sv.en': 'alle woorden', 'sv.of': 'één woord',
    'sv.rol': 'rolnummer', 'sv.wie': 'wie citeert', 'sv.invoer': 'publicatie',
    'sv.gekozen': '{n} gekozen', 'sv.rc': '{n} rechtscolleges', 'sv.rg': '{n} rechtsgebieden', 'sv.types': '{n} soort(en)', 'sv.jaren': '{n} jaren',
    'sv.weergave': '{n} per keer, {sort}',
    'sort.kort.SCORE': 'best passend', 'sort.kort.CONSULT': 'meest geraadpleegd', 'sort.kort.DATEDEC': 'datum', 'sort.kort.DATEPUB': 'publicatie', 'sort.kort.NOECLI': 'ECLI',
    // voortgang
    'st.openen': 'Juportal-zoekformulier openen…',
    'st.wachten': 'Zoekopdracht verstuurd. Wachten op Juportal (meestal 15 tot 25 seconden)…',
    'st.lang': 'Juportal doet er vandaag langer over dan gewoonlijk. Even geduld…',
    'st.meer': 'Volgende resultaten ophalen bij Juportal…',
    'st.captcha': 'Juportal vraagt een controle.',
    // resultaten
    'res.titel': '{totaal} resultaten · {geladen} geladen', 'res.getoond': ' · {n} getoond',
    'res.bezig': 'Bezig met zoeken…', 'res.geen': 'Geen resultaten',
    'res.geenTip': 'Tip: probeer minder woorden, een jokerteken (derdenbesla*) of kies bij "Zoekwijze" voor "minstens één woord".',
    'res.cache': 'Bewaard resultaat van {tijd}.', 'res.opnieuw': 'Opnieuw ophalen bij Juportal',
    'res.duur': 'Opgehaald bij Juportal in {s} s.',
    'res.geenFilter': 'Geen resultaten met deze filters.',
    'res.meer': 'Meer resultaten laden', 'res.meerCache': 'Meer resultaten laden (zoekopdracht wordt opnieuw uitgevoerd)',
    'f.rc': 'Rechtscollege', 'f.type': 'Soort', 'f.soort': 'Cassatiezaken', 'f.jaar': 'Jaar', 'f.verborgen': 'Verborgen', 'f.toon': 'Opnieuw tonen',
    'f.juportal': 'Rechtsgebied volgens Juportal (alle {totaal} resultaten): {lijst}. Beperken op rechtsgebied kan in de zoekopdracht.',
    'r.open': 'Openen op Juportal', 'r.kopieer': 'Referentie kopiëren', 'r.kopieer.uitleg': 'Referentie in jouw citeerwijze kopiëren, met link (toets c)',
    'r.pdf': 'Pdf', 'r.pdf.uitleg': 'Officiële pdf van Juportal',
    'r.fichesOpen': 'Alle fiches ({n})', 'r.fichesDicht': 'Fiches verbergen', 'r.fiche': 'Fiche {n}',
    'r.verberg': 'Verberg {rc}', 'r.verberg.uitleg': 'Alle resultaten van dit rechtscollege verbergen (keuze wordt bewaard)',
    'r.raadpl': '{n} keer geraadpleegd', 'r.nietBeschikbaar': 'tekst nog niet beschikbaar',
    'r.geenFiche': 'Geen samenvatting.', 'r.geenFiches': 'Geen fiches.',
    // bewaard en geschiedenis
    'bewaard.leeg': '(lege zoekopdracht)', 'bewaard.laden': 'Laden', 'bewaard.link': 'Link', 'bewaard.link.uitleg': 'Link naar deze zoekopdracht kopiëren',
    'bewaard.niets': 'Nog niets bewaard. Gebruik "Zoekopdracht bewaren" onderaan het zoekformulier.',
    'bewaard.geenGesch': 'Nog geen zoekopdrachten.', 'bewaard.aantal': '{n} resultaten', 'bewaard.gekopieerd': 'Gekopieerd',
    'bewaard.naamVraag': 'Naam voor deze zoekopdracht:',
    // rondleiding
    'tour.stap': 'Stap {n} van {van}', 'tour.overslaan': 'Overslaan', 'tour.vorige': 'Vorige', 'tour.volgende': 'Volgende', 'tour.klaar': 'Aan de slag',
    'tour.1.titel': 'Typ wat je zoekt', 'tour.1.tekst': 'Een zoekterm, een wetsartikel (art. 49 WIB 92) of een rolnummer. Klik op Zoeken of druk op Enter.',
    'tour.2.titel': 'Snel beperken', 'tour.2.tekst': 'Kies een periode of klik op een rechtscollege of "Belastingrecht". Met ★ in de lijst "Rechtscollege" maak je zelf snelfilters.',
    'tour.3.titel': 'Meer mogelijkheden', 'tour.3.tekst': 'ECLI, datum, trefwoorden en de rest staan in deze inklapbare onderdelen. Je hebt ze niet nodig om te beginnen.',
    'tour.4.titel': 'Resultaten', 'tour.4.tekst': 'Ze verschijnen hier. Filter en sorteer zonder opnieuw te zoeken, en kopieer een referentie met één klik.',
    'tour.5.titel': 'Hulp nodig?', 'tour.5.tekst': 'Hier vind je uitleg, de sneltoetsen en deze rondleiding.',
  },

  FR: {
    weghalen: 'Retirer',
    'functie.lijsten': 'Listes de choix', 'functie.zoeken': 'Recherche',
    'ctl.aanhalingsteken': 'Il manque un guillemet ("). Fermez l\'expression exacte.',
    'ctl.haakjes': 'Les parenthèses ne correspondent pas : chaque « ( » doit avoir sa « ) ».',
    'ctl.stopwoorden': 'La recherche ne contient que des mots courants, que Juportal ignore. Ajoutez un mot plus précis.',
    'ctl.kort': 'Juportal exige au moins un mot de 5 caractères, ou plusieurs mots d\'au moins 3 caractères.',
    'ctl.joker': 'Le joker * ne fonctionne qu\'à la fin d\'un mot (« {w} »).',
    'ctl.woordoperator': 'Juportal ne connaît pas ET/OU/SAUF comme opérateurs. Utilisez + (doit), - (ne doit pas) ou le choix sous « Mode de recherche ».',
    'ctl.rolnummer': 'Un numéro de rôle doit contenir au moins 4 caractères.',
    'ctl.datum': 'La date de début de la décision est postérieure à la date de fin.',
    'ctl.invoerdatum': 'La date de début de publication est postérieure à la date de fin.',
    'ctl.taal': 'Choisissez au moins une langue.',
    'ctl.zoekin': 'Choisissez au moins un endroit où chercher (texte, résumé, …).',
    'ctl.leeg': 'Indiquez au moins un critère (terme, ECLI, numéro de rôle, date, mot-clé ou article).',
    'm.linkGeladen': 'Recherche enregistrée chargée. Cliquez sur Rechercher pour l\'exécuter.',
    'm.toegang': 'L\'extension n\'a pas encore accès à juportal.be. Cet accès est nécessaire pour rechercher.',
    'm.toegangKnop': 'Donner accès à juportal.be',
    'm.lijstenLaden': 'Les listes (juridictions, mots-clés, codes …) sont chargées depuis Juportal. Cela se fait au plus une fois par semaine.',
    'm.httpCode': 'Juportal a répondu avec le code {code}',
    'm.gewijzigd': 'Juportal a changé, la fonction « {functie} » ne fonctionne temporairement pas.',
    'm.gewijzigdOplossing': 'Réessayez plus tard. Si le problème persiste, l\'extension doit être adaptée au nouveau Juportal ; les autres fonctions restent disponibles.',
    'm.lijstenFout': 'Les listes de Juportal n\'ont pas pu être chargées.',
    'm.lijstenOplossing': 'Vérifiez votre connexion internet. La recherche par texte, ECLI, numéro de rôle et date fonctionne entre-temps.',
    'm.opnieuw': 'Réessayer', 'm.opnieuwZoeken': 'Relancer la recherche',
    'm.datumVerplaatst': 'La date « {d} » a été déplacée vers le champ de date.',
    'm.startFout': 'La recherche n\'a pas pu démarrer.',
    'm.startOplossing': 'Rechargez cette page et réessayez. Sinon, désactivez puis réactivez l\'extension dans la page des extensions du navigateur.',
    'm.meerFout': 'Les résultats suivants n\'ont pas pu être chargés.',
    'm.meerOplossing': 'Juportal ne garde une recherche que peu de temps. Relancez la recherche puis cliquez sur « Plus de résultats ».',
    'm.meerUitCache': 'Pour charger plus de résultats, la recherche est relancée. Cliquez ensuite à nouveau sur « Plus de résultats ».',
    'm.captcha': 'Juportal demande une vérification (captcha).',
    'm.captchaOplossing': 'L\'onglet Juportal a été ouvert : complétez la vérification vous-même et cliquez sur Rechercher. Les résultats apparaîtront ensuite ici.',
    'm.geweigerd': 'Juportal n\'a pas accepté la recherche.',
    'm.geweigerdOplossing': 'Adaptez les termes (p. ex. des mots plus longs) et réessayez.',
    'm.tabGesloten': 'L\'onglet Juportal a été fermé avant la fin de la recherche.',
    'm.onbekend': 'Un problème est survenu chez Juportal.', 'm.onbekendOplossing': 'Réessayez dans quelques instants.',
    'm.gekopieerd': 'Copié : {tekst}', 'm.kopieerFout': 'La copie a échoué.', 'm.kopieerOplossing': 'Cliquez d\'abord dans cette page et réessayez.',
    'm.geladen': 'Recherche chargée. Cliquez sur Rechercher (les résultats encore en mémoire apparaissent immédiatement).',
    'm.artikelToegevoegd': '« artikel {art} » a été ajouté aux termes. Essayez aussi « article {art} ».',
    'm.voorbeeld': 'Rempli. Cliquez sur Rechercher pour essayer.',
    'm.verborgen': '« {rc} » est masqué. Réaffichez-le en haut, sous « Masqué ».',
    'm.standaardHersteld': 'Paramètres par défaut rétablis (vos termes de recherche sont conservés).',
    'm.alsStandaard': 'Enregistré par défaut : mode de recherche, champs, langues, juridictions, domaines, types et affichage.',
    'm.bewaard': 'Enregistré sous « {naam} ». À retrouver via « Enregistrées et historique ».',
    'm.startPagina': 'Un problème est survenu à l\'ouverture de l\'écran de recherche.',
    'kl.filter': 'Tapez pour filtrer…', 'kl.jaar': 'Année…', 'kl.trefwoord': 'Tapez un mot-clé, p. ex. impôts sur les revenus',
    'kl.nietGeladen': 'Liste pas encore chargée.', 'kl.niets': 'Rien trouvé.', 'kl.meer': '{n} de plus — continuez à taper pour affiner.',
    'kl.aantal': 'nombre de publications', 'kl.ster': 'Filtre rapide oui/non',
    'thes.advies': 'Conseil : pour la Cour de cassation, utilisez CAS (surtout pour les arrêts et conclusions à partir du 1.4.2014). UTU n\'existe que depuis le 15.3.2007. Le chiffre est le nombre de publications.',
    'thes.adviesFout': 'Attention : vous cherchez uniquement à la Cour de cassation avec des mots-clés UTU. Les arrêts et conclusions de cassation (surtout depuis le 1.4.2014) ont des mots-clés CAS ; préférez CAS.',
    'snel.belasting': 'Droit fiscal',
    'lab.koppel': '« {w} » entre guillemets',
    'lab.koppel.uitleg': 'Sans guillemets, Juportal lit le trait d\'union comme « ne doit pas ».',
    'lab.koppelUit': '{w} : trait d\'union comme « ne doit pas »',
    'lab.datum': '{d} → champ de date',
    'lab.datum.uitleg': 'Juportal ne trouve pas les dates dans le texte ; la date est donc déplacée vers le champ de date.',
    'lab.datumUit': '{d} reste dans les termes',
    'lab.wet': 'disposition légale : {wet}, art. {art}',
    'lab.rol': 'numéro de rôle → {r}', 'lab.rol.uitleg': 'Ainsi Juportal trouve le numéro de rôle avec et sans points.',
    'lab.ongedaan': 'Annuler', 'lab.terug': 'Adapter quand même',
    'wet.nietHerkend': 'Non reconnu. Écrivez p. ex. « art. 1539 C.jud. » ou remplissez les champs vous-même.',
    'wet.herkend': 'Article <strong>{art}</strong> de <strong>{wet}</strong>.',
    'wet.nietInLijst': 'Article <strong>{art}</strong>. Code reconnu ({wet}), mais la liste de Juportal n\'est pas encore chargée ou ne le contient pas.',
    'wet.afkOnbekend': 'Article <strong>{art}</strong>. Abréviation « {afk} » non reconnue : choisissez le code sous « Remplir les champs ».',
    'wet.geenWetboek': 'Article <strong>{art}</strong>. Indiquez aussi le code (p. ex. C.jud., CIR 92, C.TVA).',
    'wet.ookTekst': 'chercher aussi dans le texte',
    'sv.exact': 'exact', 'sv.zin': 'phrase', 'sv.en': 'tous les mots', 'sv.of': 'un mot',
    'sv.rol': 'numéro de rôle', 'sv.wie': 'qui cite', 'sv.invoer': 'publication',
    'sv.gekozen': '{n} choisi(s)', 'sv.rc': '{n} juridictions', 'sv.rg': '{n} domaines', 'sv.types': '{n} type(s)', 'sv.jaren': '{n} années',
    'sv.weergave': '{n} par fois, {sort}',
    'sort.kort.SCORE': 'pertinence', 'sort.kort.CONSULT': 'plus consultés', 'sort.kort.DATEDEC': 'date', 'sort.kort.DATEPUB': 'publication', 'sort.kort.NOECLI': 'ECLI',
    'st.openen': 'Ouverture du formulaire de recherche de Juportal…',
    'st.wachten': 'Recherche envoyée. En attente de Juportal (en général 15 à 25 secondes)…',
    'st.lang': 'Juportal est plus lent que d\'habitude aujourd\'hui. Un instant…',
    'st.meer': 'Chargement des résultats suivants…', 'st.captcha': 'Juportal demande une vérification.',
    'res.titel': '{totaal} résultats · {geladen} chargés', 'res.getoond': ' · {n} affichés',
    'res.bezig': 'Recherche en cours…', 'res.geen': 'Aucun résultat',
    'res.geenTip': 'Conseil : essayez moins de mots, un joker (saisie-arr*) ou choisissez « au moins un mot » sous « Mode de recherche ».',
    'res.cache': 'Résultat enregistré du {tijd}.', 'res.opnieuw': 'Recharger depuis Juportal',
    'res.duur': 'Chargé depuis Juportal en {s} s.', 'res.geenFilter': 'Aucun résultat avec ces filtres.',
    'res.meer': 'Plus de résultats', 'res.meerCache': 'Plus de résultats (la recherche est relancée)',
    'f.rc': 'Juridiction', 'f.type': 'Type', 'f.soort': 'Affaires de cassation', 'f.jaar': 'Année', 'f.verborgen': 'Masqué', 'f.toon': 'Réafficher',
    'f.juportal': 'Domaine juridique selon Juportal (tous les {totaal} résultats) : {lijst}. Vous pouvez limiter le domaine dans la recherche.',
    'r.open': 'Ouvrir sur Juportal', 'r.kopieer': 'Copier la référence', 'r.kopieer.uitleg': 'Copier la référence dans votre style de citation, avec lien (touche c)',
    'r.pdf': 'Pdf', 'r.pdf.uitleg': 'Pdf officiel de Juportal',
    'r.fichesOpen': 'Toutes les fiches ({n})', 'r.fichesDicht': 'Masquer les fiches', 'r.fiche': 'Fiche {n}',
    'r.verberg': 'Masquer {rc}', 'r.verberg.uitleg': 'Masquer tous les résultats de cette juridiction (choix enregistré)',
    'r.raadpl': 'consulté {n} fois', 'r.nietBeschikbaar': 'texte pas encore disponible',
    'r.geenFiche': 'Pas de résumé.', 'r.geenFiches': 'Pas de fiches.',
    'bewaard.leeg': '(recherche vide)', 'bewaard.laden': 'Charger', 'bewaard.link': 'Lien', 'bewaard.link.uitleg': 'Copier le lien vers cette recherche',
    'bewaard.niets': 'Rien d\'enregistré. Utilisez « Enregistrer la recherche » sous le formulaire.',
    'bewaard.geenGesch': 'Pas encore de recherches.', 'bewaard.aantal': '{n} résultats', 'bewaard.gekopieerd': 'Copié',
    'bewaard.naamVraag': 'Nom pour cette recherche :',
    'tour.stap': 'Étape {n} sur {van}', 'tour.overslaan': 'Passer', 'tour.vorige': 'Précédent', 'tour.volgende': 'Suivant', 'tour.klaar': 'Commencer',
    'tour.1.titel': 'Tapez ce que vous cherchez', 'tour.1.tekst': 'Un terme, un article (art. 49 CIR 92) ou un numéro de rôle. Cliquez sur Rechercher ou appuyez sur Entrée.',
    'tour.2.titel': 'Limiter rapidement', 'tour.2.tekst': 'Choisissez une période ou cliquez sur une juridiction ou « Droit fiscal ». Avec ★ dans la liste « Juridiction », créez vos propres filtres rapides.',
    'tour.3.titel': 'Plus d\'options', 'tour.3.tekst': 'ECLI, date, mots-clés et le reste se trouvent dans ces parties repliables. Inutile pour commencer.',
    'tour.4.titel': 'Résultats', 'tour.4.tekst': 'Ils apparaissent ici. Filtrez et triez sans relancer la recherche, et copiez une référence en un clic.',
    'tour.5.titel': 'Besoin d\'aide ?', 'tour.5.tekst': 'Vous trouverez ici les explications, les raccourcis et cette visite guidée.',

    // ---------------- teksten uit de HTML (zoekscherm)
    sprong: 'Aller à la barre de recherche', 'kop.sub': '· recherche dans la jurisprudence belge',
    'hulp.titel': 'Aide, raccourcis et visite guidée (touche ?)', 'hulp.knop': 'Aide',
    'bewaard.knop': 'Enregistrées et historique', instellingen: 'Paramètres',
    'zoek.titel': 'Recherche', 'zoek.term': 'Termes de recherche', 'zoek.plaatshouder': 'Terme, p. ex. saisie-arrêt', 'zoek.knop': 'Rechercher',
    'snel.periode': 'Période', 'periode.alle': 'toutes les années', 'periode.5': '5 dernières années', 'periode.10': '10 dernières années',
    'periode.2000': 'depuis 2000', 'periode.eigen': 'choisir…', 'snel.aria': 'Filtres rapides',
    'zoek.hulp': 'Aide pour les termes (+, −, "…", *)', 'op.aria': 'Opérateurs de recherche',
    'op.moet': 'doit', 'op.moet.uitleg': 'Le mot doit être présent', 'op.niet': 'ne doit pas', 'op.niet.uitleg': 'Le mot ne doit pas être présent',
    'op.zin': 'expression exacte', 'op.zin.uitleg': 'Expression exacte : sélectionnez d\'abord les mots',
    'op.joker': 'joker', 'op.joker.uitleg': 'Joker en fin de mot : saisie-arr* trouve aussi saisie-arrêts',
    'op.groep': 'groupe', 'op.groep.uitleg': 'Groupe : sélectionnez d\'abord les mots',
    'op.meer': 'plus important', 'op.meer.uitleg': 'Pèse plus dans le classement',
    'op.minder': 'moins important', 'op.minder.uitleg': 'Pèse moins dans le classement',
    'op.negatief': 'classer plus bas', 'op.negatief.uitleg': 'Trouvé, mais classé plus bas',
    'syn.en': 'les deux mots (sous « Mode de recherche », choisissez l\'un des deux)', 'syn.moet': 'doit / ne doit pas apparaître',
    'syn.zin': 'exactement cette expression', 'syn.joker': 'tout ce qui commence ainsi (Juportal ne cherche pas les pluriels)',
    'syn.groep': 'a et b, ou c et d', 'syn.extra': 'Les accents n\'ont pas d\'importance. Utilisez au moins un mot de 5 lettres, ou plusieurs mots de 3 lettres.',
    'sec.zoekwijze': 'Mode de recherche, champs et langue', 'zw.aria': 'Mode de recherche',
    'zw.exact': 'exactement ces mots', 'zw.exact.uitleg': 'Cherche exactement les mots tapés, avec + - "…" *',
    'zw.natuurlijk': 'phrase ordinaire', 'zw.natuurlijk.uitleg': 'Tapez une phrase ; Juportal cherche les décisions qui correspondent le mieux',
    'zw.oper.aria': 'Plusieurs mots', 'zw.meerdere': 'Avec plusieurs mots :', 'zw.alle': 'tous les mots', 'zw.een': 'au moins un mot',
    'zw.waar': 'Chercher dans :', 'zi.tekst': 'texte de la décision', 'zi.samenvatting': 'résumé (fiche)',
    'zi.samenvatting.uitleg': 'Le bref résumé que Juportal rédige pour une décision', 'zi.trefwoorden': 'mots-clés', 'zi.nota': 'note',
    'zi.partijen': 'noms des parties', 'zi.publicatie': 'titre d\'un article de revue',
    'zw.taal': 'Langue de la décision :', 'taal.NL': 'néerlandais', 'taal.FR': 'français', 'taal.DE': 'allemand',
    'sec.ecli': 'ECLI et numéro de rôle', 'ecli.label': 'Numéro ECLI (complet ou partiel)',
    'ecli.uitleg': 'Identifiant européen d\'une décision, p. ex. ECLI:BE:CASS:2020:ARR.20200605.1F.3', 'ecli.plaatshouder': 'p. ex. CASS:2020:ARR.20200605',
    'verstuurd.als': 'Envoyé comme', 'ecli.wie': 'Qui cite cette décision ? (chercher aussi dans les références d\'autres décisions)',
    'rol.label': 'Numéro de rôle (écrivez-le comme vous voulez)', 'rol.plaatshouder': 'p. ex. C.19.0550.F ou 2010/AR/443',
    'rol.uitleg': '<code>%</code> = n\'importe quels caractères, <code>_</code> = un caractère.',
    'sec.datum': 'Date', 'datum.beslissing': 'Date de la décision (pour un jour : deux fois la même date)', 'datum.van': 'du', 'datum.tot': 'au',
    'datum.invoer': 'Date de publication sur Juportal',
    'sec.wet': 'Article de loi', 'wet.label': 'Écrivez l\'article comme vous le citeriez', 'wet.plaatshouder': 'p. ex. art. 49 CIR 92',
    'wet.zelf': 'Remplir les champs vous-même', 'wet.type': 'Code ou type de texte', 'wet.datum': 'Date de la loi', 'wet.nr': 'Numéro', 'wet.art': 'Article',
    'wet.letop': 'Attention : vous ne trouvez ainsi que les décisions pour lesquelles Juportal a encodé l\'article. Cliquez sur « chercher aussi dans le texte » pour ne rien manquer.',
    'sec.thesaurus': 'Mots-clés de Juportal', 'thes.intro': 'Juportal attribue des mots-clés fixes. Il y a deux listes : CAS (de la Cour de cassation) et UTU (des autres juridictions).',
    'thes.aria': 'Liste de mots-clés', 'thes.cas1': 'CAS – mots principaux', 'thes.cas': 'CAS – tout', 'thes.utu1': 'UTU – mots principaux', 'thes.utu': 'UTU – tout',
    'sec.beperken': 'Juridiction, domaine, type, année', 'bep.rc': 'Juridiction — cliquez ★ pour en faire un filtre rapide sous la barre de recherche',
    'bep.rg': 'Domaine juridique', 'bep.type': 'Type de décision', 'bep.jaar': 'Année de la décision',
    'sec.weergave': 'Nombre et ordre', 'wg.per': 'Charger par fois', 'wg.max': 'Au maximum', 'wg.sort': 'Ordre chez Juportal',
    'sort.score': 'plus pertinents d\'abord', 'sort.consult': 'plus consultés', 'sort.datedec': 'date de la décision', 'sort.datepub': 'date de publication', 'sort.ecli': 'numéro ECLI',
    'wg.richting': 'Sens', 'richting.af': 'plus récent / plus élevé d\'abord', 'richting.op': 'plus ancien / plus bas d\'abord',
    'wg.score': 'Uniquement les résultats très pertinents (score minimal)', 'wg.score.uitleg': 'Plus c\'est élevé, plus c\'est strict', 'score.0': 'non, tout afficher',
    'wg.hint': 'Plus par fois = attente plus longue chez Juportal, mais moins souvent « plus de résultats ». Trier et filtrer se fait ensuite ici, sans relancer.',
    'knop.wissen': 'Effacer', 'knop.bewaar': 'Enregistrer la recherche', 'knop.meer': 'Plus…',
    'knop.standaard': 'Rétablir les paramètres par défaut', 'knop.alsstandaard': 'Enregistrer ces choix par défaut',
    'status.toontab': 'Afficher l\'onglet Juportal', 'status.annuleer': 'Annuler',
    'lokaal.sort': 'Trier :', 'lokaal.juportal': 'comme Juportal', 'lokaal.datumaf': 'plus récent d\'abord', 'lokaal.datumop': 'plus ancien d\'abord',
    'lokaal.raadpl': 'plus consultés', 'lokaal.ecli': 'numéro ECLI',
    'leeg.titel': 'Que cherchez-vous ?', 'leeg.intro': 'Tapez un terme, un article de loi ou un numéro de rôle et cliquez sur Rechercher. Essayez par exemple :',
    'leeg.traag': 'Juportal est lent : une recherche prend en général 15 à 25 secondes. C\'est normal.',
    'leeg.cache': 'La même recherche une seconde fois ? Le résultat s\'affiche immédiatement.',
    'leeg.filter': 'Filtrer et trier se fait ensuite ici, sans relancer la recherche.',
    'leeg.officieel': 'Pas une application officielle du SPF Justice. Toutes vos données restent dans ce navigateur.',
    'bewaard.titel': 'Recherches enregistrées', 'bewaard.recent': 'Recherches récentes', sluiten: 'Fermer',
    'hulp.kop': 'Aide', 'hulp.1': 'Tapez ce que vous cherchez et cliquez sur Rechercher. L\'extension cherche pour vous dans Juportal et affiche les résultats ici.',
    'hulp.2': 'Sous la barre de recherche, choisissez rapidement une période ou une juridiction. Toutes les autres possibilités se trouvent dans les parties repliables en dessous.',
    'hulp.3': 'Si l\'extension adapte quelque chose (p. ex. des guillemets autour de procès-verbal), vous le voyez comme étiquette sous la barre de recherche. Avec × vous l\'annulez.',
    'hulp.4': 'Pour chaque résultat : « Copier la référence » copie la référence dans votre style de citation, avec un lien vers Juportal.',
    'hulp.toetsen': 'Raccourcis clavier', 'toets.slash': 'aller à la barre de recherche', 'toets.pijl': 'résultat suivant / précédent',
    'toets.enter': 'ouvrir le résultat sur Juportal', 'toets.c': 'copier la référence', 'toets.f': 'afficher ou masquer toutes les fiches',
    'toets.vraag': 'cette aide', 'toets.esc': 'fermer la fenêtre', 'hulp.rondleiding': 'Revoir la visite guidée',

    // ---------------- teksten uit de HTML (instellingen)
    'opt.sub': '· paramètres', 'opt.naarZoeken': 'Vers l\'écran de recherche',
    'opt.weergave': 'Affichage', 'opt.taal': 'Langue de l\'interface', 'opt.thema': 'Thème',
    'thema.systeem': 'comme le système', 'thema.licht': 'clair', 'thema.donker': 'sombre',
    'opt.taalHint': 'Les références restent dans votre style de citation (néerlandais).',
    'opt.citeer': 'Style de citation', 'opt.sjabloon': 'Modèle. Champs possibles :', 'opt.voorbeelden': 'Exemples avec ce modèle :',
    'opt.bewaren': 'Enregistrer', 'opt.citeerStandaard': 'Revenir à : Cass. 5 juni 2020, C.19.0550.F.',
    'opt.afk': 'Abréviations des juridictions',
    'opt.afkLetop': 'Proposition, à vérifier. Seul « Cass. » vient de votre exemple de citation ; les autres abréviations sont une proposition. Remplissez votre propre abréviation pour remplacer la proposition.',
    'opt.afkNaam': 'Nom sur Juportal', 'opt.afkVoorstel': 'Proposition', 'opt.afkEigen': 'Propre abréviation',
    'opt.afkNieuw': 'Autre nom, p. ex. Hof van beroep van Luik', 'opt.toevoegen': 'Ajouter',
    'opt.zoeken': 'Recherche', 'opt.standaardUitleg': 'Vos paramètres de recherche par défaut s\'enregistrent dans l\'écran de recherche, via « Plus… → Enregistrer ces choix par défaut ».',
    'opt.standaardWissen': 'Revenir aux paramètres par défaut de l\'extension', 'opt.rondleiding': 'Revoir la visite guidée à la prochaine ouverture',
    'opt.verborgen': 'Juridictions masquées', 'opt.verborgenUitleg': 'Les résultats de ces juridictions ne sont pas affichés.',
    'opt.opslag': 'Mémoire temporaire et données', 'opt.cacheUren': 'Conserver les résultats chargés pendant (heures)',
    'opt.cacheWissen': 'Effacer la mémoire temporaire (résultats et listes)',
    'opt.privacy': 'Toutes les données (paramètres, historique, recherches enregistrées) restent dans ce navigateur. Aucune donnée n\'est envoyée à d\'autres serveurs que Juportal, et uniquement lorsque vous cherchez.',
    'opt.ontwikkeling': 'Pour le développement', 'opt.testpagina': 'Ouvrir la page de tests',
    'opt.testUitleg': '— vérifie la reconnaissance sur des pages d\'exemple enregistrées de Juportal.',
  },
};

// Teksten van de instellingenpagina die JavaScript toont (NL).
Object.assign(JE.teksten.NL, {
  'opt.bewaard': 'Bewaard.', 'opt.citeerBewaard': 'Citeerwijze bewaard.', 'opt.afkBewaard': 'Afkortingen bewaard.',
  'opt.cacheGewist': 'Tijdelijke opslag gewist.', 'opt.geen': 'Geen.', 'opt.toon': 'Opnieuw tonen', 'opt.gebruikVoorstel': '(voorstel gebruiken)',
  'opt.standaardGewist': 'Je standaardinstellingen voor het zoeken werden gewist.', 'opt.rondleidingAan': 'De rondleiding verschijnt bij de volgende keer dat je het zoekscherm opent.',
  'opt.fout': 'Er liep iets mis: {fout}',
});
Object.assign(JE.teksten.FR, {
  'opt.bewaard': 'Enregistré.', 'opt.citeerBewaard': 'Style de citation enregistré.', 'opt.afkBewaard': 'Abréviations enregistrées.',
  'opt.cacheGewist': 'Mémoire temporaire effacée.', 'opt.geen': 'Aucune.', 'opt.toon': 'Réafficher', 'opt.gebruikVoorstel': '(utiliser la proposition)',
  'opt.standaardGewist': 'Vos paramètres de recherche par défaut ont été effacés.', 'opt.rondleidingAan': 'La visite guidée apparaîtra à la prochaine ouverture de l\'écran de recherche.',
  'opt.fout': 'Un problème est survenu : {fout}',
});

/** Tekst ophalen in de gekozen taal, met {variabelen}. */
JE.t = function (sleutel, waarden) {
  const tekst = (JE.teksten[JE.taal] && JE.teksten[JE.taal][sleutel]) || JE.teksten.NL[sleutel] || sleutel;
  if (!waarden) return tekst;
  return tekst.replace(/\{(\w+)\}/g, (_, k) => (k in waarden ? String(waarden[k]) : `{${k}}`));
};

JE.zetTaal = function (taal) {
  JE.taal = JE.teksten[taal] ? taal : 'NL';
  if (globalThis.document) document.documentElement.lang = JE.taal.toLowerCase();
};

/** Vertaalt de HTML-teksten van een pagina (niets te doen in het Nederlands). */
JE.vertaalPagina = function (wortel) {
  if (JE.taal === 'NL') return;
  const fr = JE.teksten[JE.taal] || {};
  const zet = (attr, fn) => wortel.querySelectorAll(`[${attr}]`).forEach((el) => {
    const v = fr[el.getAttribute(attr)];
    if (v != null) fn(el, v);
  });
  zet('data-t', (el, v) => { el.textContent = v; });
  zet('data-t-html', (el, v) => { el.innerHTML = v; });
  zet('data-t-title', (el, v) => { el.title = v; });
  zet('data-t-placeholder', (el, v) => { el.placeholder = v; });
  zet('data-t-aria', (el, v) => { el.setAttribute('aria-label', v); });
};

/** Thema: 'systeem' (volgt de computer), 'licht' of 'donker'. */
JE.pasThemaToe = function (thema) {
  if (!globalThis.document) return;
  if (thema === 'licht' || thema === 'donker') document.documentElement.dataset.thema = thema;
  else delete document.documentElement.dataset.thema;
};
