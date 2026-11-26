// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — content script op de Juportal-resultatenpagina.
 *
 * Leest de resultaten alleen in het tabblad dat de extensie zelf opende voor een
 * zoekopdracht van de gebruiker, en stuurt ze naar het eigen zoekscherm.
 * "Meer laden" klikt op Juportal's eigen knop "Volgende", en alleen op vraag van de gebruiker.
 */
(async function () {
  const api = JE.api;
  let antwoord;
  try {
    antwoord = await api.runtime.sendMessage({ type: 'je:resultatenPagina' });
  } catch (e) {
    return;
  }
  if (!antwoord || !antwoord.actief) return;

  try {
    const data = JE.juportal.leesResultaten(document);
    await api.runtime.sendMessage({ type: 'je:resultaten', data });
  } catch (e) {
    await api.runtime.sendMessage({
      type: 'je:fout',
      code: e instanceof JE.JuportalGewijzigd ? 'gewijzigd' : 'lezen',
      melding: e.message,
      functie: e.functie || '',
      detail: e.detail || '',
    });
    return;
  }

  api.runtime.onMessage.addListener((bericht, afzender, terug) => {
    // Alleen de eigen achtergrond (geen tabblad als afzender) mag dit vragen (regel 18).
    if (!afzender || afzender.id !== api.runtime.id || afzender.tab) return false;
    if (bericht && typeof bericht === 'object' && bericht.type === 'je:klikVolgende') {
      const knop = document.querySelector(JE.juportal.sel.volgendePagina);
      if (knop) { knop.click(); terug({ ok: true }); } else terug({ ok: false });
    }
    return false;
  });
})();
