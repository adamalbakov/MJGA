// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — markeringen (R 3, C 55–60): kleuren, verankering in de tekst, export als citaten.
 *
 * Een markering wordt bewaard als "anker": de exacte tekst plus een stukje tekst ervoor en
 * erna (prefix/suffix). Zo vindt de extensie de plaats terug, ook als de opmaak van de
 * leesweergave verandert of dezelfde zin meermaals voorkomt. Geen posities in de DOM bewaren.
 *
 * Opslag (lokaal, chrome.storage.local, sleutel "markeringen"):
 *   { "<ECLI>": { info: { rechtscollege, hofCode, datum, datumTekst, rolnummer, url, titel },
 *                 items: [ { id, kleur, exact, prefix, suffix, taal, nr, notitie, tijd } ] } }
 * Puur rekenwerk hieronder (testbaar); de opslag zelf zit in JE.opslag.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.markeringen = (function () {
  /** Vaste kleuren; de betekenis is instelbaar (standaard goedgekeurd door de gebruiker, 27-11-2026). */
  const KLEUREN = ['geel', 'groen', 'rood', 'blauw', 'paars'];
  const CONTEXT = 32; // tekens prefix en suffix
  const MAX_EXACT = 5000;
  const ECLI_RE = /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/;

  /** Anker maken voor tekst[start, eind) binnen de volledige tekst van een tekstblok. */
  function anker(tekst, start, eind) {
    const exact = tekst.slice(start, eind);
    return { exact, prefix: tekst.slice(Math.max(0, start - CONTEXT), start), suffix: tekst.slice(eind, eind + CONTEXT) };
  }

  function gemeenEinde(a, b) { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; }
  function gemeenBegin(a, b) { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; }

  /**
   * Plaats van een anker terugvinden: [start, eind] of null (dan "niet meer gevonden").
   * Bij meerdere treffers wint de treffer met de meeste overeenkomst in prefix + suffix.
   * Lukt het niet letterlijk, dan nog één poging met samengevoegde witruimte.
   */
  function zoek(tekst, a) {
    if (!a || !a.exact) return null;
    const treffers = [];
    for (let i = tekst.indexOf(a.exact); i !== -1; i = tekst.indexOf(a.exact, i + 1)) treffers.push(i);
    if (treffers.length) {
      let beste = treffers[0]; let score = -1;
      for (const i of treffers) {
        const sc = gemeenEinde(tekst.slice(Math.max(0, i - CONTEXT), i), a.prefix || '') + gemeenBegin(tekst.slice(i + a.exact.length, i + a.exact.length + CONTEXT), a.suffix || '');
        if (sc > score) { score = sc; beste = i; }
      }
      return [beste, beste + a.exact.length];
    }
    // Witruimte kan verschillen (bv. regeleinden): zoek met een patroon dat \s+ toelaat.
    const woorden = a.exact.trim().split(/\s+/).filter(Boolean);
    if (woorden.length < 2) return null;
    const ontsnap = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(woorden.map(ontsnap).join('\\s+')).exec(tekst);
    return m ? [m.index, m.index + m[0].length] : null;
  }

  /** Bereiken zonder overlap (eerste wint), gesorteerd. Invoer: [[start, eind, x], …]. */
  function zonderOverlap(bereiken) {
    const uit = [];
    for (const r of [...bereiken].sort((p, q) => p[0] - q[0] || q[1] - p[1])) {
      if (!uit.length || r[0] >= uit[uit.length - 1][1]) uit.push(r);
    }
    return uit;
  }

  const tekst = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

  /** Eén markering zuiveren (ook bij terugzetten van een back-up: onbetrouwbare invoer). */
  function schoon(m) {
    if (!m || typeof m !== 'object') return null;
    const exact = tekst(m.exact, MAX_EXACT);
    if (!exact.trim() || !KLEUREN.includes(m.kleur)) return null;
    return {
      id: /^[a-z0-9]{6,24}$/.test(m.id || '') ? m.id : nieuwId(),
      kleur: m.kleur, exact, prefix: tekst(m.prefix, CONTEXT), suffix: tekst(m.suffix, CONTEXT),
      taal: ['NL', 'FR', 'DE'].includes(m.taal) ? m.taal : 'NL',
      nr: /^(?:[AB]\.)?\d{1,3}(?:\.\d{1,3}){0,4}$/.test(m.nr || '') ? m.nr : '',
      notitie: tekst(m.notitie, 4000), tijd: Number(m.tijd) || Date.now(),
    };
  }
  function schoonInfo(i) {
    const o = i && typeof i === 'object' ? i : {};
    return {
      rechtscollege: tekst(o.rechtscollege, 150), hofCode: /^[A-Z0-9]{2,12}$/.test(o.hofCode || '') ? o.hofCode : '',
      datum: /^\d{4}-\d{2}-\d{2}$/.test(o.datum || '') ? o.datum : '', datumTekst: tekst(o.datumTekst, 60),
      rolnummer: tekst(o.rolnummer, 60), url: /^https:\/\/(?:www\.)?juportal(?:\.just\.fgov)?\.be\//.test(o.url || '') ? tekst(o.url, 500) : '',
      titel: tekst(o.titel, 200),
    };
  }
  /** Volledige verzameling zuiveren: { ECLI: { info, items } }. */
  function schoonAlles(alles) {
    const uit = {};
    if (!alles || typeof alles !== 'object' || Array.isArray(alles)) return uit;
    for (const [ecli, v] of Object.entries(alles)) {
      if (!ECLI_RE.test(ecli) || !v || !Array.isArray(v.items)) continue;
      const items = v.items.map(schoon).filter(Boolean).slice(0, 2000);
      if (items.length) uit[ecli] = { info: schoonInfo(v.info), items };
    }
    return uit;
  }

  function nieuwId() {
    const bytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
  }

  /** Betekenis van een kleur: eigen instelling, anders de standaardtekst. */
  function betekenis(kleur, eigen, t) {
    const e = eigen && typeof eigen[kleur] === 'string' ? eigen[kleur].trim() : '';
    return e || t('mk.k.' + kleur);
  }

  /**
   * Export als citaten (C 59): per markering
   *   “exacte tekst” (Cass. 5 juni 2020, C.19.0550.F., punt 5.)
   *   [betekenis] notitie
   * maakRef(info, nr) geeft de referentie (citeerwijze van de gebruiker).
   */
  function alsCitaten(lijst, maakRef, opties) {
    const o = opties || {};
    const regels = [];
    for (const { info, m } of lijst) {
      const tekstM = m.exact.replace(/\s+/g, ' ').trim();
      regels.push(`“${tekstM}” (${maakRef(info, m.nr).replace(/\.$/, '')}.)`);
      const extra = [o.metBetekenis !== false && o.betekenis ? `[${o.betekenis(m.kleur)}]` : '', o.metNotitie !== false ? m.notitie.trim() : ''].filter(Boolean).join(' ');
      if (extra) regels.push(extra);
      regels.push('');
    }
    return regels.join('\n').trim();
  }

  return { KLEUREN, CONTEXT, anker, zoek, zonderOverlap, schoon, schoonInfo, schoonAlles, nieuwId, betekenis, alsCitaten };
})();
