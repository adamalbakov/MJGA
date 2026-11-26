# Externe bibliotheken (SBOM) / Bibliothèques externes

Versie van de extensie / version : **0.3.0**

| Bibliotheek | Versie | Licentie | Bron | Gebruikt voor | Status |
|---|---|---|---|---|---|
| — | — | — | — | — | **Geen externe bibliotheken. / Aucune bibliothèque externe.** |

Alle code in `src/` is eigen, leesbare JavaScript, HTML en CSS. Er is geen `package.json`, geen
`node_modules`, geen geminimaliseerde of meegeleverde code van derden, geen lettertypes van
derden (de leesweergave gebruikt de lettertypes die al op de computer staan).

## Mogelijke toekomstige bibliotheken (nog NIET opgenomen)

| Bibliotheek | Waarvoor | Licentie | Voorwaarde |
|---|---|---|---|
| pdf-lib | arrest en conclusie samenvoegen in één pdf; bundel van meerdere beslissingen | MIT | Vastgepind op een exacte versie, met lockfile, licentievermelding, controle op kwetsbaarheden, alleen geladen bij een klik op downloaden; uitschakelbaar via `exportToegestaan`. |
| een lettertype met vrije licentie (bv. Atkinson Hyperlegible, SIL OFL) | leesinstelling "extra leesbaar" | SIL OFL 1.1 | Meegeleverd in de extensie (nooit via een externe server), met licentiebestand. |

Elke toevoeging wordt hier vermeld met exacte versie, licentie, bron en controlesom, en vermeld in
`CHANGELOG.md`.
