// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — zelftest (R 22): werkt Juportal nog zoals de extensie verwacht? Alleen na een klik van
 * de gebruiker; hoogstens drie verzoeken (zoekformulier, één bekende beslissing, één pdf-kop).
 * Er wordt NIETS ingediend: het formulier wordt alleen gelezen, nooit verstuurd.
 * Uitslag per functie, zodat duidelijk is wat getroffen is als Juportal iets wijzigt.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.zelftest = (function () {
  /** Bekende beslissing uit de testpagina's (cassatiearrest, met pdf en Franse versie). */
  const PROEF_ECLI = 'ECLI:BE:CASS:2020:ARR.20200605.1F.3';
  const TRAAG_MS = 20000;

  async function haal(url, signaal) {
    const t0 = Date.now();
    const r = await fetch(url, { credentials: 'include', signal: signaal });
    return { r, ms: Date.now() - t0 };
  }

  /** Controles op een gelezen document (ook te gebruiken in de automatische tests). */
  function controleerFormulier(doc) {
    const v = JE.juportal.velden;
    const uit = [];
    const form = JE.juportal.zoekFormulier(doc);
    uit.push({ functie: 'zt.formulier', ok: !!form });
    if (!form) return uit;
    const namen = [v.token, v.expressie, v.ecli, v.rolnummer, v.datumVan, v.datumTot, v.invoerVan, v.basisWetArt, ...Object.values(v.zoekIn), ...Object.values(v.talen)];
    const ontbreekt = namen.filter((n) => !form.querySelector(`[name="${n}"]`));
    uit.push({ functie: 'zt.velden', ok: !ontbreekt.length, detail: ontbreekt.join(', ') });
    uit.push({ functie: 'zt.zoekknop', ok: !!JE.juportal.zoekKnop(form) });
    let lijsten = {};
    try { lijsten = JE.juportal.leesKeuzelijsten(doc) || {}; } catch (e) { lijsten = {}; }
    const leeg = ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren', 'basisWet', 'thesCas1'].filter((k) => !(lijsten[k] || []).length);
    uit.push({ functie: 'zt.lijsten', ok: !leeg.length, detail: leeg.join(', ') });
    uit.push({ functie: 'zt.captcha', ok: !JE.juportal.heeftCaptcha(doc) });
    return uit;
  }
  function controleerBeslissing(doc) {
    const uit = [];
    let meta = null; let tekst = null; let fiches = [];
    try { meta = JE.juportal.leesBeslissing(doc); } catch (e) { meta = null; }
    uit.push({ functie: 'zt.meta', ok: !!(meta && meta.ecli && meta.rechtscollege && meta.datum), detail: meta ? [meta.ecli ? '' : 'ECLI', meta.rechtscollege ? '' : 'rechtscollege', meta.datum ? '' : 'datum'].filter(Boolean).join(', ') : '' });
    try { tekst = JE.juportal.leesTekst(doc); } catch (e) { tekst = null; }
    uit.push({ functie: 'zt.tekst', ok: !!(tekst && tekst.blokken.length > 5) });
    uit.push({ functie: 'zt.koppen', ok: !!(tekst && tekst.blokken.some((b) => b.soort === 'kop1')) });
    try { fiches = JE.juportal.leesFiches(doc) || []; } catch (e) { fiches = []; }
    uit.push({ functie: 'zt.fiches', ok: fiches.length > 0 });
    const versies = meta ? JE.juportal.taalversies(meta, ['NL', 'FR', 'DE'].includes(meta.taal) ? meta.taal : 'NL') : { talen: [] };
    uit.push({ functie: 'zt.talen', ok: versies.talen.length > 1 });
    return uit;
  }

  /** Volledige zelftest; geeft [{ functie, ok, detail }] en de duur van de verzoeken. */
  async function voerUit(signaal) {
    const uit = []; const duur = [];
    try {
      const f = await haal(JE.juportal.formulierUrl('NL'), signaal);
      duur.push(f.ms);
      if (!f.r.ok) uit.push({ functie: 'zt.bereikbaar', ok: false, detail: `HTTP ${f.r.status}` });
      else {
        uit.push({ functie: 'zt.bereikbaar', ok: true });
        uit.push(...controleerFormulier(new DOMParser().parseFromString(await f.r.text(), 'text/html')));
      }
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      uit.push({ functie: 'zt.bereikbaar', ok: false, detail: String(e.message || e) });
      return { uit, traag: false };
    }
    try {
      const b = await haal(JE.juportal.beslissingUrl(PROEF_ECLI, 'NL'), signaal);
      duur.push(b.ms);
      if (b.r.ok) uit.push(...controleerBeslissing(new DOMParser().parseFromString(await b.r.text(), 'text/html')));
      else uit.push({ functie: 'zt.meta', ok: false, detail: `HTTP ${b.r.status}` });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      uit.push({ functie: 'zt.meta', ok: false, detail: String(e.message || e) });
    }
    try {
      const p = await fetch(JE.juportal.pdfUrl(PROEF_ECLI, 'FR'), { method: 'HEAD', credentials: 'include', signal: signaal });
      uit.push({ functie: 'zt.pdf', ok: p.ok });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      uit.push({ functie: 'zt.pdf', ok: false, detail: String(e.message || e) });
    }
    return { uit, traag: duur.some((ms) => ms > TRAAG_MS), duur };
  }

  return { PROEF_ECLI, TRAAG_MS, controleerFormulier, controleerBeslissing, voerUit };
})();
