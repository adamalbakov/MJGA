# Voorbeeld beheerinstellingen / Exemple de politiques

De sleutels staan in `beleid-schema.json` (in het pakket). Het extensie-ID is pas definitief na
publicatie in de webwinkel of bij verspreiding als eigen pakket; vervang `<EXTENSIE-ID>`.
*Les clés figurent dans `beleid-schema.json`. Remplacez `<EXTENSIE-ID>` par l'identifiant définitif.*

Voorbeeld: AI uit, export toegestaan, notities uit, geen extra bronnen.

## Microsoft Edge (Windows-register / registre Windows)

```
HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Microsoft\Edge\3rdparty\extensions\<EXTENSIE-ID>\policy
  aiToegestaan            REG_DWORD  0
  notitiesToegestaan      REG_DWORD  0
  extraBronnenToegestaan  REG_DWORD  0
  exportToegestaan        REG_DWORD  1
```

## Google Chrome (Windows-register / registre Windows)

```
HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Google\Chrome\3rdparty\extensions\<EXTENSIE-ID>\policy
  aiToegestaan            REG_DWORD  0
  notitiesToegestaan      REG_DWORD  0
  extraBronnenToegestaan  REG_DWORD  0
  exportToegestaan        REG_DWORD  1
```

## Mozilla Firefox (`policies.json`)

Firefox-ID: `juportal-enhanced@extensie.local` (zie `manifest.json`).

```json
{
  "policies": {
    "3rdparty": {
      "Extensions": {
        "juportal-enhanced@extensie.local": {
          "aiToegestaan": false,
          "notitiesToegestaan": false,
          "extraBronnenToegestaan": false,
          "exportToegestaan": true
        }
      }
    }
  }
}
```

## Controle / vérification

Open de instellingen van de extensie, onderdeel **"Beheer door de IT-dienst"**: elke vastgelegde
instelling staat er met de vermelding "vastgelegd door je IT-dienst".
*Ouvrez les paramètres de l'extension, rubrique « Gestion par le service informatique ».*

Opmerking: deze voorbeelden volgen de gangbare werkwijze voor beleid van extensies ("3rdparty");
de IT-dienst controleert ze best in een testomgeving voor uitrol.
