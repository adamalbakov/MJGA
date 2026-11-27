# Dossier informatique MJGA — version 0.6.0 (en cours)

## 1. Description (en bref)

**Nom :** MJGA.

**Quoi :** une extension de navigateur (Chrome, Edge, Firefox ; Manifest V3) qui rend Juportal
(https://juportal.be, la base de données publique de jurisprudence belge du SPF Justice) plus
convivial : un écran de recherche propre au-dessus du formulaire de recherche de Juportal, et un
mode lecture épuré des décisions avec des références dans le style de citation de l'utilisateur.

**Pour qui :** les juristes (notamment fiscalistes) qui recherchent de la jurisprudence sur Juportal.

**Ce qu'elle n'est pas :** MJGA est une extension indépendante qui fonctionne avec Juportal ; ce n'est pas un service officiel du SPF Justice. Elle n'utilise ni logo ni charte graphique de Juportal ou du SPF Justice. Pas de service à distance :
tout fonctionne dans le navigateur de l'utilisateur.

**Principe de base :** l'extension n'a besoin d'aucune donnée d'utilisateur et ne collecte rien.

## 2. Autorisations (permissions) et justification

| Autorisation | Usage | Pourquoi nécessaire | Alternative envisagée |
|---|---|---|---|
| `storage` | Paramètres, recherches enregistrées, historique et mémoire temporaire dans `chrome.storage.local` (et temporairement dans `storage.session`). | Sans stockage, pas de paramètres ni de cache (le cache ménage Juportal). | — |
| hôte `https://juportal.be/*` | Remplir le formulaire de recherche, lire les résultats et les décisions, afficher le mode lecture, charger les listes. | Fonction essentielle. | — |
| hôte `https://juportal.just.fgov.be/*` | Idem : seconde adresse officielle de Juportal. | Les utilisateurs accèdent à Juportal par les deux adresses. | — |
| `contextMenus` | Menu « Rechercher dans MJGA » au clic droit sur un texte sélectionné, sur tout site (R 16). | Le navigateur ne transmet que le texte sélectionné, et seulement lorsque l'utilisateur clique lui-même sur le menu. L'écran de recherche est alors rempli ; la recherche n'a lieu qu'après un clic sur « Rechercher ». | Accès hôte à tous les sites : refusé (bien plus de droits). Cette autorisation ne donne **aucun** accès au contenu ni à l'adresse des autres pages. |
| `omnibox` (mot-clé `mj`) et `commands` (raccourci Alt+Maj+M) | Recherche via la barre d'adresse (« mj C.19.0550.F ») et raccourci pour ouvrir l'écran de recherche (R 16). | Pas une autorisation au sens du navigateur : l'extension reçoit seulement ce qui est tapé après « mj ». | — |
| `storage.managed` (schéma `beleid-schema.json`) | Politiques imposées de manière centralisée par le service informatique (voir §6). | Demandé par le service informatique. Aucune autorisation supplémentaire. | — |

**Non demandées :** `<all_urls>`, `tabs`, `history`, `cookies`, `webRequest`, `nativeMessaging`,
`debugger`, `management`, `scripting`, `downloads`, `clipboardRead`, `clipboardWrite`,
`offscreen`, `declarativeNetRequest`, `identity`. Pas de `externally_connectable`, pas de
`web_accessible_resources`, pas d'autorisations optionnelles (les sources supplémentaires ne seront
ajoutées plus tard que via `optional_host_permissions`, après un choix de l'utilisateur, et peuvent
être interdites par politique).

**Prévu (phase 4, pas encore dans cette version) :** source optionnelle **Fisconetplus**, la base
de connaissances propre au SPF Finances : `optional_host_permissions` pour
`https://www.minfin.fgov.be/*` et `https://eservices.minfin.fgov.be/*`, demandées uniquement
lorsque l'utilisateur active la source, désactivées par défaut et interdites par politique
(`extraBronnenToegestaan`). Recherches uniquement après un clic de l'utilisateur (un article à la
fois), avec cache.

**Onglets sans l'autorisation `tabs`.** L'extension utilise `chrome.tabs.create/update/remove` et
`tabs.sendMessage` uniquement pour son propre onglet en arrière-plan (voir ci-dessous). L'autorisation
`tabs` n'est pas nécessaire ; l'extension ne peut pas lire les adresses ni les titres des autres onglets.

### Choix de la manière d'envoyer une recherche (moindres autorisations)

Juportal demande à chaque recherche une confirmation « je ne suis pas un robot » via un jeton dans le
formulaire et le clic sur le bouton « Rechercher ». L'extension ne peut pas contourner ce contrôle.

| Variante | Autorisations supplémentaires | Respecte le contrôle anti-robot | Appréciation |
|---|---|---|---|
| **Onglet en arrière-plan** avec le vrai formulaire de Juportal (retenue) | aucune | oui : le vrai formulaire, avec le jeton et les scripts de Juportal, après un clic de l'utilisateur | retenue |
| Document offscreen avec Juportal dans un cadre | `offscreen` | techniquement impossible : Juportal envoie `X-Frame-Options: SAMEORIGIN` (constaté le 26-11-2026) ; le contourner exigerait des autorisations supplémentaires et la désactivation d'une protection de Juportal | rejetée |
| Requête directe (fetch POST) | aucune | non : le formulaire et les scripts de Juportal ne sont pas utilisés ; cela ressemble à un robot | rejetée |

L'onglet en arrière-plan s'ouvre après le clic sur « Rechercher », est visible dans la barre
d'onglets et se ferme dès que les résultats sont arrivés (ou reste ouvert tant que « plus de
résultats » est possible).

## 3. Déclaration de confidentialité et flux de données

**L'extension ne collecte aucune donnée.** Pas de comptes, pas d'analytics, de télémétrie ni de
rapports d'erreur, pas de configuration à distance, pas de vérification de mises à jour, pas de
synchronisation via le compte du navigateur (`storage.sync` n'est utilisé nulle part), pas de
polices ni de CDN externes.

### Flux de données
Le schéma figure dans la version néerlandaise (§3) ; en résumé, toutes les communications vont
uniquement vers juportal.be / juportal.just.fgov.be :
1. clic sur « Rechercher » → formulaire de Juportal rempli dans un onglet en arrière-plan → résultats lus et affichés localement ;
2. au plus une fois par semaine : les listes du formulaire de recherche (GET) ;
3. à l'ouverture d'un arrêt de cassation : une requête pour vérifier l'existence de conclusions du ministère public ;
4. uniquement après un clic : l'autre version linguistique et le pdf.

- **Ce que Juportal reçoit :** la même chose que lors d'une utilisation normale du site : les
  critères de recherche, les cookies de Juportal et les données habituelles du navigateur. Les champs
  de localisation cachés du formulaire (`latitude`, `longitude`, …) sont toujours laissés vides.
- **Ce qui est conservé localement :** paramètres ; recherches enregistrées ; historique (désactivé
  par défaut, avec un avertissement que les recherches peuvent contenir des données de
  contribuables) ; mémoire temporaire des résultats, listes, conclusions et (du texte lu des)
  versions linguistiques, et dans quelles langues une décision ouverte existe sur Juportal (pour l'étiquette « Uniquement FR » dans les résultats). La mémoire temporaire et l'historique sont effacés automatiquement après
  un délai réglable (30 jours par défaut) ; les éléments de plus de ±1,5 Mo ne sont pas conservés.
  Dans une fenêtre de navigation privée, rien n'est conservé dans l'historique ni dans la mémoire
  temporaire. Les recherches en cours sont uniquement dans `storage.session` (effacé à la fermeture
  du navigateur). Bouton **« Effacer toutes les données de l'extension »** dans les paramètres.
- **Décisions enregistrées** (R 15) : uniquement les données pour les retrouver (ECLI, juridiction, date, numéro de rôle, nom choisi), en local, jusqu'à leur suppression par l'utilisateur.
- **Surlignages et notes** (R 3) : par ECLI, le texte surligné avec un court extrait avant et après (pour retrouver l'emplacement), la couleur, le numéro du considérant et l'éventuelle note. En local, uniquement sur choix exprès de l'utilisateur (il surligne lui-même), jamais effacés automatiquement ; supprimés par « Effacer toutes les données ». Les notes peuvent être désactivées par l'utilisateur et par le service informatique (politique `notitiesToegestaan`) ; la désactivation efface les notes existantes. Chaque note porte l'avertissement de n'y mettre aucune donnée de contribuables (secret professionnel). Sauvegarde dans un fichier (JSON) uniquement sur clic de l'utilisateur ; à la restauration, le fichier est entièrement contrôlé comme une donnée non fiable (couleurs fixes, longueurs, forme de l'ECLI, liens uniquement vers Juportal).
- **Tout effacer** (revue BR6-01) : « Effacer toutes les données de l'extension » efface aussi la bibliothèque dans IndexedDB.
- **Navigation privée** (BR6-07) : bibliothèque, surlignages et notes sont aussi conservés dans une fenêtre de navigation privée lorsque l'utilisateur les enregistre expressément (pas le stockage temporaire ni l'historique).
- **Bibliothèque** (R 4) : décisions enregistrées avec leur texte dans l'IndexedDB de l'extension (base `mjga`), jamais dans le stockage de la page Juportal : le mode lecture envoie la structure du texte par un message (`je:bib`) à l'arrière-plan, qui contrôle l'expéditeur et la forme et nettoie tout (champs fixes, longueurs, forme de l'ECLI, uniquement des nœuds de texte autorisés, liens uniquement https). Uniquement sur choix exprès (« Enregistrer ») ; jamais effacées automatiquement ; supprimées par « Effacer toutes les données » ou une par une. Sauvegarde dans un fichier sur clic ; restauration avec contrôle complet.
- **Téléchargement d'une sélection** (R 6) : décisions récupérées une par une chez Juportal (pause de 1,5 s, d'abord le stockage temporaire, maximum 50 à la fois, annulation). Les fichiers sont créés localement (zip avec du code propre, sans bibliothèque externe) et enregistrés via une adresse blob et l'attribut `download` : **aucune** autorisation `downloads` nécessaire. Le document regroupé s'ouvre comme page locale sans scripts (CSP propre `default-src 'none'`). Pas de bibliothèque pdf : pdf officiels de Juportal lorsqu'ils existent, sinon HTML.
- **Lire plus tard et position de lecture** (R 17) : liste « Lire plus tard » (mêmes données que les décisions enregistrées) ; position de lecture par ECLI (un simple pourcentage) dans le stockage temporaire, effacée automatiquement après le délai choisi ; jamais en fenêtre de navigation privée.
- **Résultats** (étape 7) : ligne du temps, classement propre et regroupement de l'arrêt et des conclusions se font localement sur les résultats déjà chargés. « Passages » récupère une seule décision, uniquement après un clic, d'abord depuis le stockage temporaire. « Nouveau depuis la dernière fois » conserve par recherche enregistrée les ECLI trouvés (au maximum 3000, pour au maximum 200 recherches), en local.
- **Autotest** (R 22) : uniquement après un clic dans les paramètres ; au maximum trois requêtes de lecture vers Juportal (formulaire de recherche, une décision connue, en-tête d'un pdf). Le formulaire n'est jamais envoyé. Résultat uniquement à l'écran.
- **Impression** (R 21) : le mode lecture ajoute un style avec la référence en pied de page ; ce texte est échappé (guillemets, barres obliques inverses, retours à la ligne, < et >), de sorte que seul du texte entre dans le style.
- **« Quoi de neuf » et rappels** (R 22) : après une mise à jour, l'arrière-plan enregistre uniquement le numéro de version pour afficher un seul message ; aucune connexion à un serveur. Le rappel de sauvegarde n'enregistre que deux horodatages.
- **Lu et « Nouveau sur Juportal »** (R 20) : liste des ECLI ouverts (au maximum 5000) et des ECLI du dernier « Nouveau sur Juportal » (pour le nombre sur le bouton), en local. « Nouveau sur Juportal » est une recherche ordinaire via le formulaire de Juportal, uniquement après un clic sur « Afficher » ; aucune recherche n'a jamais lieu en arrière-plan.
- **Liens vers d'autres sources** (R 17) : les références dans le texte à la Cour de justice (curia.europa.eu), à la CEDH (hudoc.echr.coe.int) et aux documents parlementaires de la Chambre (www.dekamer.be) deviennent de simples liens. L'extension n'y récupère **rien** et n'a besoin d'**aucune** autorisation : le navigateur n'ouvre le lien qu'après un clic, dans un nouvel onglet. Toutes les adresses se trouvent dans un seul fichier (`src/data/links.js`) ; `tools/controle.ps1` vérifie qu'il n'y en a pas d'autres et que ce fichier ne récupère rien. Uniquement des formes d'adresse vérifiées ; sinon un lien de recherche ou pas de lien. Depuis l'étape 5 aussi Fisconetplus (www.minfin.fgov.be, page de recherche ; désactivé par défaut, désactivable par la politique `extraBronnenToegestaan`) et les archives de revues de la KU Leuven (bib.kuleuven.be). Comme rien n'est récupéré, aucune autorisation d'hôte optionnelle n'est nécessaire.
- **Requêtes sans clic** (limitées et mises en cache) : le formulaire de recherche de Juportal
  (listes, au plus une fois tous les 7 jours à l'ouverture de l'écran de recherche) et, à
  l'ouverture d'un arrêt de cassation, une requête pour vérifier s'il existe des conclusions
  publiées (cache de 7 jours). Les deux vont exclusivement vers Juportal.
- **Notes et marquages** (pas encore développés, phase 3) : uniquement en local, avec un
  avertissement qu'aucune donnée de contribuable ne doit y figurer (secret professionnel),
  entièrement désactivables, y compris par politique. Export uniquement vers un fichier que
  l'utilisateur conserve lui-même.
- **IA :** « Copier pour l'IA » est désactivé par défaut, copie uniquement vers le presse-papiers
  (l'extension n'envoie elle-même rien à un service d'IA) et peut être désactivé par politique.

## 4. Licence et composants tiers (SBOM)

**Licence de MJGA :** GNU General Public License version 3 ou ultérieure (`GPL-3.0-or-later`), copyright (C) 2026 Adam Albakov. Texte intégral dans `LICENSE` ; chaque fichier de code propre commence par `SPDX-License-Identifier: GPL-3.0-or-later`. Le code source est public, de sorte que chacun peut vérifier ce que fait l'extension. Composants tiers avec licence et compatibilité avec la GPL : `THIRD_PARTY_NOTICES.md`.


Voir [sbom.md](sbom.md). État actuel : **aucune bibliothèque de code externe** ; en revanche onze **polices** sous SIL Open Font License 1.1, fournies sans modification (licence, source, version et somme de contrôle dans le SBOM), chargées uniquement lorsque l'utilisateur les choisit. Sur Juportal, l'arrière-plan transmet les octets de la police choisie au mode lecture (uniquement des polices de la liste fixe), de sorte qu'aucune `web_accessible_resources` n'est nécessaire. Tout le code est du
JavaScript propre et lisible, ni minifié ni obfusqué.

## 5. Mesures et contrôles de sécurité

- **Content Security Policy** (pages de l'extension) : voir la version néerlandaise (§5) ; le
  réseau est limité à `'self'` et à Juportal, `script-src 'self'`, `object-src 'none'`.
- **Pas** de `eval`, `new Function`, scripts inline, attributs d'événement ni styles inline.
- **Pas de `innerHTML`** (ni `outerHTML`, `insertAdjacentHTML`, `document.write`) : tous les écrans
  sont construits avec des éléments DOM ; le texte est toujours inséré comme texte.
- **Le contenu de Juportal est une donnée non fiable :** les pages sont lues avec `DOMParser`
  (inerte, sans scripts) ou dans le script de contenu ; seuls le texte, les liens et une mise en forme
  simple sont repris, via une forme intermédiaire structurée. Liens : uniquement `https:` ; liens
  vers des décisions uniquement vers Juportal.
- **Messages** entre les composants vérifiés quant à l'expéditeur et à la forme. Les données issues
  d'URL (termes `#je=…`, recherches `#z=…`) sont strictement contrôlées et limitées. Le lien « Original sur Juportal » utilise l'indicateur fixe `#je-origineel` : il est seulement comparé tel quel et affiche la page de Juportal sans mode lecture.
- **Contrôle automatique** à chaque version : `tools/controle.ps1`. Dernier résultat :
  [beveiligingscontrole.md](beveiligingscontrole.md).
- **Tests automatiques :** `tests/tests.html`.
- **Revue indépendante** avant chaque publication : [beveiligingsreview.md](beveiligingsreview.md).
- **Paquets reproductibles :** `tools/bouw.ps1` crée `…-chrome.zip` (Chrome et Edge ; manifeste
  sans éléments propres à Firefox) et `…-firefox.zip`, chacun avec somme de contrôle SHA-256, sans
  tests ni documentation ; aucune étape de construction ne télécharge quoi que ce soit.
- **Version minimale du navigateur :** Chrome/Edge 121, Firefox 128 (requis pour `storage.session`).
- **Risques résiduels acceptés** (voir la revue, BR-10/11/12) : les liens externes `https:` dans le
  texte d'une décision (p. ex. liens ELI vers Justel) restent cliquables et s'ouvrent dans un nouvel
  onglet sans référent ; ce que l'extension affiche dans la page Juportal est visible pour les
  scripts de Juportal (page partagée). Depuis la revue de la version 0.6.0 (BR6-02), le texte des notes n'apparaît jamais dans la page de Juportal : les notes se lisent et s'écrivent uniquement sur une page de l'extension ; la page ne contient que le texte surligné (qui provient déjà de Juportal) et la mention « avec note ». Juportal peut toutefois voir quels passages sont surlignés et si une décision figure dans la bibliothèque (BR6-08) ; les résultats
  proviennent de Juportal et sont affichés uniquement comme texte, avec des liens restant sur Juportal.

## 6. Politiques de gestion (managed storage)

| Clé | Type | Par défaut (sans politique) | Effet si `false` |
|---|---|---|---|
| `aiToegestaan` | booléen | `true` (mais la fonction elle-même est **désactivée** par défaut) | « Copier pour l'IA » et futures fonctions IA désactivées et non activables |
| `notitiesToegestaan` | booléen | `true` | Notes sur les surlignages autorisées. `false` : pas de notes (boutons masqués, notes existantes non affichées, non restaurées depuis une sauvegarde et non exportées). |
| `extraBronnenToegestaan` | booléen | `true` (mais toutes les sources supplémentaires sont **désactivées** par défaut) | Liens Fisconetplus (menu des articles, « Rechercher aussi sur »). `false` : ces liens disparaissent. Les simples liens vers curia, HUDOC, la Chambre et la KU Leuven n'en relèvent pas (encore) (BR6-08). |
| `exportToegestaan` | booléen | `true` | Pas de téléchargement pdf par l'extension. Copier une référence ou un lien reste possible (ce n'est pas un export de fichiers). |

Ce qui est **effectivement appliqué** aujourd'hui : `aiToegestaan` et `exportToegestaan` (pdf). Pour
chaque nouvelle fonction relevant d'une clé, le contrôle est ajouté et ce tableau mis à jour.

Ce que le service informatique fixe ne peut pas être modifié par l'utilisateur ; la page des
paramètres l'affiche. **Choix délibéré (« fail-open ») :** en l'absence de politique, ou si elle ne
peut être lue (p. ex. une faute de frappe dans `policies.json` sous Firefox), les valeurs par défaut
ordinaires s'appliquent ; elles sont déjà prudentes (la copie pour l'IA est désactivée par défaut).
Après le déploiement, vérifiez sur la page des paramètres que les règles fixées apparaissent comme
« fixé par le service informatique ». Exemples pour Chrome, Edge et Firefox : [beleid-voorbeeld.md](beleid-voorbeeld.md).

## 7. Mises à jour, diffusion et contact

- **Diffusion :** extension non publique (« unlisted ») sur le Chrome Web Store et/ou Edge Add-ons,
  ou paquet (`tools/bouw.ps1`) diffusé par le service informatique lui-même. Choix selon la
  procédure du service informatique.
- **Mises à jour :** uniquement via la boutique en ligne ou le service informatique ; l'extension
  ne vérifie jamais elle-même les mises à jour. Chaque version a un numéro et une entrée dans
  `CHANGELOG.md`.
- **Procédure pour une nouvelle version :** modifications + CHANGELOG → `tools/controle.ps1` →
  revue indépendante → `tools/bouw.ps1` → mise à jour du dossier → publication ou remise au service
  informatique.
- **Personne de contact maintenance et incidents :** Adam Albakov, adam.albakov@hotmail.com.
  Voir aussi `SECURITY.md`.

## 8. Recommandations au donneur d'ordre (organisation)

- Authentification à deux facteurs sur tous les comptes servant à publier ou gérer l'extension
  (GitHub, Chrome Web Store, Edge Add-ons), avec un compte distinct dédié à l'extension.
- Ne jamais vendre ni céder l'extension à des tiers.
- Lors de la publication, rendre le code source public afin que chacun puisse vérifier qu'elle ne
  collecte rien.
