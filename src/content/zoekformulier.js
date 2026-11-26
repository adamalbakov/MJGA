// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — content script op het Juportal-zoekformulier.
 *
 * Doet ALLEEN iets in het tabblad dat de extensie zelf opende na een klik van de
 * gebruiker op "Zoeken" in het eigen zoekscherm. Op een gewone bezoek van de gebruiker
 * aan het formulier gebeurt er niets.
 */
(async function () {
  const api = JE.api;
  let antwoord;
  try {
    antwoord = await api.runtime.sendMessage({ type: 'je:formulierKlaar' });
  } catch (e) {
    return;
  }
  if (!antwoord || !antwoord.actie) return;

  const fout = (code, melding) => api.runtime.sendMessage({
    type: 'je:fout', code, melding,
    // Voor een vertaalde melding op het zoekscherm: welke functie en wat er ontbrak.
    functie: code === 'gewijzigd' ? 'Zoeken' : '',
    detail: code === 'gewijzigd' ? (/\(([^)]*)\)\s*$/.exec(melding) || [])[1] || '' : '',
  });

  if (antwoord.actie === 'fout') {
    const melding = JE.juportal.leesFormulierMelding(document);
    fout('juportal', melding
      ? `Juportal weigerde de zoekopdracht: ${melding}`
      : 'Juportal toonde opnieuw het zoekformulier in plaats van resultaten. Controleer de zoekterm of probeer opnieuw.');
    return;
  }

  // Echte captcha? Nooit omzeilen: het tabblad wordt aan de gebruiker getoond.
  if (JE.juportal.heeftCaptcha(document)) {
    api.runtime.sendMessage({ type: 'je:captcha' });
    return;
  }

  const form = JE.juportal.zoekFormulier(document);
  if (!form) {
    fout('gewijzigd', new JE.JuportalGewijzigd('Zoeken', 'zoekformulier niet gevonden').message);
    return;
  }
  if (!antwoord.params || typeof antwoord.params !== 'object') return;
  const resultaat = JE.juportal.vulFormulier(form, antwoord.params);
  if (!resultaat.ok) {
    fout('gewijzigd', new JE.JuportalGewijzigd('Zoeken', 'onbekende velden: ' + resultaat.ontbrekend.join(', ')).message);
    return;
  }
  const knop = JE.juportal.zoekKnop(form);
  if (!knop) {
    fout('gewijzigd', new JE.JuportalGewijzigd('Zoeken', 'knop "Zoeken" niet gevonden').message);
    return;
  }
  // Privacy: locatievelden vlak voor verzending nogmaals leegmaken.
  form.addEventListener('submit', () => JE.juportal.wisGeolocatie(form), true);
  JE.juportal.wisGeolocatie(form);
  knop.click();
})();
