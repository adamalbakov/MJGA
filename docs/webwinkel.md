# Beschrijvingen voor de webwinkels / Descriptions pour les boutiques en ligne

Voor de Chrome Web Store, Edge Add-ons en Firefox Add-ons (AMO). Versie 0.6.0.
Afbeeldingen voor de winkel (1280 × 800, eigen schermafbeeldingen, zonder logo of huisstijl van
Juportal of de FOD Justitie): `docs/webwinkel-afbeeldingen/`.
Pakket voor Chrome: `dist/mjga-0.6.0-chrome.zip`.

---

## Nederlands

**Naam:** MJGA

**Korte beschrijving** (max. 132 tekens, = `description` in `manifest.json`):
> Zoeken en lezen in Juportal, beter. Onafhankelijke extensie die werkt met Juportal; geen officiële dienst van de FOD Justitie.

**Uitgebreide beschrijving:**

MJGA maakt Juportal, de openbare databank van Belgische rechtspraak, eenvoudiger in gebruik.

Zoeken
- Eigen zoekscherm: zoektermen met EN, OF en NIET, wetsartikel ("art. 49 WIB 92"), rolnummer of
  ECLI, met uitleg in gewone taal tijdens het typen.
- Resultaten met een samenvattende zin, filters, tijdlijn per jaar en sorteren zonder opnieuw te
  zoeken; fiches meteen leesbaar; passages met je zoekterm.
- "Nieuw op Juportal": de beslissingen van de laatste dagen, met wat je nog niet las.

Lezen
- Rustige leesweergave: duidelijke koppen, meescrollende inhoudstafel, voetnoten naast de tekst,
  citaten cursief, eigen lettertype, breedte en marges.
- Nederlands en Frans naast elkaar; arrest en conclusie naast elkaar.
- Klikbare verwijzingen naar andere beslissingen, wetsartikels en bronnen.
- Markeren in kleuren, met notities; exporteren als citaten.

Bewaren en citeren
- Referentie in je eigen citeerwijze met één klik ("Cass. 5 juni 2020, C.19.0550.F."), ook in het
  Frans.
- Bibliotheek met de volledige tekst (ook offline), dossiers, zoeken en back-up.
- Meerdere beslissingen tegelijk downloaden (zip of één document), referentielijst of tabel.

Interface in het Nederlands en het Frans, licht en donker thema.

**Privacy:** MJGA verzamelt geen gegevens. Geen account, geen statistieken, geen andere servers:
de extensie praat alleen met Juportal, en alleen wanneer je zelf zoekt of een beslissing opent.
Alles wat ze bewaart (instellingen, bibliotheek, markeringen, notities), blijft in je browser.

**Let op:** MJGA is een onafhankelijke extensie die werkt met Juportal. Het is geen officiële
dienst van de FOD Justitie. Zoekopdrachten lopen via het echte zoekformulier van Juportal; de
robotcontrole van Juportal wordt nooit omzeild.

**Gegevensverzameling (formulieren van de winkels):** geen enkele categorie. Firefox:
`data_collection_permissions: none`.

---

## Français

**Nom :** MJGA

**Description courte** (max. 132 caractères) :
> Rechercher et lire dans Juportal, en mieux. Extension indépendante qui fonctionne avec Juportal ; pas un service du SPF Justice.

**Description détaillée :**

MJGA rend Juportal, la base de données publique de jurisprudence belge, plus simple à utiliser.

Rechercher
- Écran de recherche propre : termes avec ET, OU et SAUF, article de loi (« art. 49 CIR 92 »),
  numéro de rôle ou ECLI, avec une explication en langage courant pendant la saisie.
- Résultats avec une phrase de synthèse, filtres, ligne du temps par année et tri sans relancer la
  recherche ; fiches lisibles d'emblée ; passages contenant vos termes.
- « Nouveau sur Juportal » : les décisions des derniers jours, avec ce que vous n'avez pas encore lu.

Lire
- Mode lecture épuré : titres clairs, sommaire qui suit la lecture, notes en marge, citations en
  italique, police, largeur et marges au choix.
- Néerlandais et français côte à côte ; arrêt et conclusions côte à côte.
- Références cliquables vers d'autres décisions, articles de loi et sources.
- Surlignage en couleurs, avec notes ; export sous forme de citations.

Enregistrer et citer
- Référence selon votre mode de citation en un clic, aussi en français
  (« Cass., 5 juin 2020, C.19.0550.F. »).
- Bibliothèque avec le texte complet (aussi hors ligne), dossiers, recherche et sauvegarde.
- Télécharger plusieurs décisions à la fois (zip ou un seul document), liste de références ou tableau.

Interface en néerlandais et en français, thème clair et sombre.

**Vie privée :** MJGA ne collecte aucune donnée. Pas de compte, pas de statistiques, aucun autre
serveur : l'extension ne communique qu'avec Juportal, et seulement lorsque vous lancez une
recherche ou ouvrez une décision. Tout ce qu'elle conserve reste dans votre navigateur.

**Attention :** MJGA est une extension indépendante qui fonctionne avec Juportal. Ce n'est pas un
service officiel du SPF Justice. Les recherches passent par le véritable formulaire de Juportal ;
le contrôle anti-robot de Juportal n'est jamais contourné.

**Collecte de données (formulaires des boutiques) :** aucune catégorie. Firefox :
`data_collection_permissions: none`.

---

## Antwoorden voor het formulier van de Chrome Web Store (tabblad "Privacy")

In het Engels, zoals het formulier ze verwacht.

**Single purpose / Enig doel:**
> MJGA makes Juportal (juportal.be), the public database of Belgian case law, easier to search and read: its own search screen that uses Juportal's real search form, a clean reading view of decisions, references in the user's citation style, and a local library.

**Permission justification – storage:**
> Stores the user's settings, saved searches, library, highlights and notes locally in the browser (chrome.storage.local and IndexedDB). Nothing is synced or sent anywhere.

**Permission justification – contextMenus:**
> Adds one item "Search in MJGA" to the right-click menu for selected text. The browser only passes the selected text when the user clicks the item; the search screen is then filled in, and searching only starts after the user clicks "Search".

**Permission justification – host permissions (juportal.be, juportal.just.fgov.be):**
> The extension only works on Juportal: it reads Juportal's search form and result and decision pages to show them in a clearer way, and submits searches through Juportal's own form after the user clicks "Search". No other sites are accessed.

**Remote code:** No, I am not using remote code. (All code is in the package; no eval, strict CSP.)

**Data usage:** tick nothing (the extension does not collect or use any user data). Certify the three statements (no selling, no unrelated use, no creditworthiness).

**Privacy policy URL:** https://github.com/adamalbakov/MJGA/blob/main/PRIVACY.md

**Category:** Productivity (Werktuigen / Productiviteit) · **Language:** Dutch (and French in the description)
