# Beveiliging / Sécurité

## Een beveiligingsprobleem melden / Signaler un problème de sécurité

**Contact:** `[IN TE VULLEN: e-mailadres voor beveiligingsmeldingen]`

Meld een vermoedelijk beveiligingsprobleem bij voorkeur niet openbaar, maar rechtstreeks via het
adres hierboven. Vermeld de versie (zie `manifest.json` of de extensiepagina van de browser), wat
je deed en wat er gebeurde.
*Signalez de préférence un problème présumé non publiquement, mais directement à l'adresse
ci-dessus, en mentionnant la version, ce que vous avez fait et ce qui s'est passé.*

## Hoe een melding behandeld wordt / Traitement d'un signalement

1. Ontvangstbevestiging binnen 5 werkdagen.
2. Onderzoek en inschatting van de ernst.
3. Oplossing in een nieuwe versie, met vermelding in `CHANGELOG.md` (zonder details die misbruik
   mogelijk maken zolang niet iedereen de nieuwe versie heeft).
4. De IT-diensten die de extensie verspreiden, worden op de hoogte gebracht.
5. Wie de melding deed, krijgt bericht wanneer de oplossing beschikbaar is.

## Wat de extensie doet om veilig te blijven / Mesures de sécurité

- Geen gegevens verzameld, geen verbindingen behalve met Juportal (FOD Justitie).
- Minimale rechten: `storage` en toegang tot `juportal.be` / `juportal.just.fgov.be`.
- Strikte Content Security Policy; geen `eval`, geen code van buitenaf, geen `innerHTML`.
- Inhoud van Juportal wordt als onbetrouwbare invoer behandeld en gezuiverd.
- Automatische beveiligingscontrole bij elke versie: `tools/controle.ps1`
  (verslag in `docs/it-dossier/beveiligingscontrole.md`).
- Onafhankelijke beveiligingsreview vóór elke publicatie (verslag in `docs/it-dossier/`).

Zie ook / voir aussi: `docs/it-dossier/`.
