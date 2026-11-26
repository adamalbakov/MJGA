/* Juportal enhanced — privacypagina: alleen taal en thema toepassen (de tekst staat in de HTML). */
(async function () {
  'use strict';
  try {
    const inst = await JE.opslag.instellingen();
    JE.zetTaal(inst.taal);
    JE.pasThemaToe(inst.thema);
    JE.vertaalPagina(document);
  } catch (e) { /* standaard: Nederlands */ }
})();
