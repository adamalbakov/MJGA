// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — offline bibliotheek (R 4, F 73–74): bewaarde beslissingen met hun volledige tekst, lokaal
 * in IndexedDB van de extensie (nooit in de opslag van de Juportal-pagina). Alleen op uitdrukkelijke
 * keuze van de gebruiker ("Bewaar"); niet automatisch gewist.
 *
 * Gebruikt door de achtergrond (bewaren vanuit de leesweergave, via een bericht) en door de
 * extensiepagina's (bibliotheek, zoekscherm). Alles wat binnenkomt wordt gezuiverd: vaste velden,
 * lengtes, ECLI-vorm, tekststructuur met alleen toegelaten soorten knopen.
 *
 * Record: { ecli, naam, rechtscollege, hofCode, type, datum, datumTekst, rolnummer, rechtsgebied,
 *           taal, url, blokken: [{ soort, tekst, inhoud }], noten: { nr: inhoud }, tekst: bool,
 *           dossiers: [naam], volgorde: getal|null, tijd }
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.bibliotheek = (function () {
  const DB = 'mjga'; const STORE = 'beslissingen'; const VERSIE = 1;
  const ECLI_RE = /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/;
  const MAX_BLOKKEN = 4000; const MAX_TEKST = 40000;

  let dbBelofte = null;
  function db() {
    if (!dbBelofte) {
      dbBelofte = new Promise((ok, nok) => {
        const r = indexedDB.open(DB, VERSIE);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'ecli' });
        };
        r.onsuccess = () => ok(r.result);
        r.onerror = () => { dbBelofte = null; nok(r.error); };
      });
    }
    return dbBelofte;
  }
  async function doe(modus, fn) {
    const d = await db();
    return new Promise((ok, nok) => {
      const tx = d.transaction(STORE, modus);
      const st = tx.objectStore(STORE);
      let uit;
      Promise.resolve(fn(st)).then((x) => { uit = x; }, nok);
      tx.oncomplete = () => ok(uit);
      tx.onerror = () => nok(tx.error);
      tx.onabort = () => nok(tx.error);
    });
  }
  const verzoek = (r) => new Promise((ok, nok) => { r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });

  // ------------------------------------------------------------------ zuiveren
  const tekst = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const TOEGELATEN = ['#', 'br', 'a', 'b', 'strong', 'i', 'em', 'u', 'sup', 'sub'];
  /** Tekststructuur (zoals JE.bouwInhoud ze leest): alleen gekende knopen, beperkte diepte. */
  function schoonInhoud(inhoud, diepte) {
    if (!Array.isArray(inhoud) || (diepte || 0) > 6) return [];
    const uit = [];
    for (const k of inhoud.slice(0, 2000)) {
      if (!k || typeof k !== 'object' || !TOEGELATEN.includes(k.t)) continue;
      if (k.t === '#') uit.push({ t: '#', v: tekst(k.v, MAX_TEKST) });
      else if (k.t === 'br') uit.push({ t: 'br' });
      else if (k.t === 'a') {
        const href = JE.juportal && JE.juportal.veiligeUrl ? JE.juportal.veiligeUrl(tekst(k.href, 500), { extern: !!k.extern }) : '';
        uit.push(href ? { t: 'a', href, extern: !!k.extern, k: schoonInhoud(k.k, (diepte || 0) + 1) } : { t: 'b', k: schoonInhoud(k.k, (diepte || 0) + 1) });
      } else uit.push({ t: k.t, k: schoonInhoud(k.k, (diepte || 0) + 1) });
    }
    return uit;
  }
  function schoon(b) {
    if (!b || typeof b !== 'object' || !ECLI_RE.test(b.ecli || '')) return null;
    const blokken = Array.isArray(b.blokken) ? b.blokken.slice(0, MAX_BLOKKEN).map((x) => ({
      soort: ['kop1', 'kop2', 'p'].includes(x && x.soort) ? x.soort : 'p',
      tekst: tekst(x && x.tekst, MAX_TEKST),
      inhoud: schoonInhoud(x && x.inhoud),
    })) : [];
    const noten = {};
    if (b.noten && typeof b.noten === 'object') {
      for (const [n, v] of Object.entries(b.noten).slice(0, 500)) if (/^\d{1,3}$/.test(n)) noten[n] = schoonInhoud(v);
    }
    const url = JE.juportal && JE.juportal.veiligeUrl ? JE.juportal.veiligeUrl(tekst(b.url, 500)) : '';
    return {
      ecli: b.ecli, naam: tekst(b.naam, 200), rechtscollege: tekst(b.rechtscollege, 150),
      hofCode: /^[A-Z0-9]{2,12}$/.test(b.hofCode || '') ? b.hofCode : (b.ecli.split(':')[2] || ''),
      type: /^[A-Z]{2,6}$/.test(b.type || '') ? b.type : '',
      datum: /^\d{4}-\d{2}-\d{2}$/.test(b.datum || '') ? b.datum : '', datumTekst: tekst(b.datumTekst, 60),
      rolnummer: tekst(b.rolnummer, 60), rechtsgebied: tekst(b.rechtsgebied, 150),
      taal: ['NL', 'FR', 'DE'].includes(b.taal) ? b.taal : 'NL', url: url || '',
      blokken, noten, tekst: blokken.length > 0,
      dossiers: Array.isArray(b.dossiers) ? [...new Set(b.dossiers.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 80)))].slice(0, 50) : [],
      volgorde: Number.isFinite(b.volgorde) ? b.volgorde : null,
      tijd: Number(b.tijd) || Date.now(),
    };
  }

  // ------------------------------------------------------------------ bewerkingen
  async function alle() {
    const lijst = await doe('readonly', (st) => verzoek(st.getAll()));
    return (lijst || []).map(schoon).filter(Boolean);
  }
  async function haal(ecli) {
    const x = await doe('readonly', (st) => verzoek(st.get(ecli)));
    return x ? schoon(x) : null;
  }
  /** Bewaren of bijwerken; bestaande dossiers, naam en volgorde blijven als ze niet meegegeven zijn. */
  async function bewaar(b) {
    const oud = await haal(b && b.ecli).catch(() => null);
    const nieuw = schoon({ ...(oud || {}), ...b,
      dossiers: b.dossiers || (oud && oud.dossiers) || [], naam: b.naam || (oud && oud.naam) || '',
      volgorde: b.volgorde !== undefined ? b.volgorde : (oud ? oud.volgorde : null),
      blokken: (b.blokken && b.blokken.length) ? b.blokken : (oud ? oud.blokken : []),
      noten: (b.blokken && b.blokken.length) ? b.noten : (oud ? oud.noten : {}),
      tijd: oud ? oud.tijd : Date.now() });
    if (!nieuw) return null;
    await doe('readwrite', (st) => verzoek(st.put(nieuw)));
    return nieuw;
  }
  async function wijzig(ecli, deel) {
    const oud = await haal(ecli);
    if (!oud) return null;
    const nieuw = schoon({ ...oud, ...deel, ecli });
    await doe('readwrite', (st) => verzoek(st.put(nieuw)));
    return nieuw;
  }
  async function verwijder(ecli) { await doe('readwrite', (st) => verzoek(st.delete(ecli))); }
  async function wisAlles() { await doe('readwrite', (st) => verzoek(st.clear())); }
  async function bevat(ecli) { return !!(await doe('readonly', (st) => verzoek(st.getKey(ecli)))); }

  /** Oude lijst "bewaarde beslissingen" (storage.local) overnemen, zonder tekst (eenmalig). */
  async function neemOudeLijstOver() {
    const oud = await JE.opslag.bewaardeBeslissingen().catch(() => []);
    let n = 0;
    for (const b of oud) if (!(await bevat(b.ecli))) { await bewaar({ ...b, blokken: [] }); n++; }
    return n;
  }

  // ------------------------------------------------------------------ ordenen (vaste regels)
  /** Rang van een rechtscollege: hoogste eerst (vaste regel voor "automatisch"). */
  function rang(hofCode) {
    const c = hofCode || '';
    if (c === 'CASS') return 0;
    if (c === 'GHCC') return 1;
    if (c === 'RVSCE') return 2;
    if (/^(HB|CA|AH|CT)/.test(c)) return 3; // hoven van beroep en arbeidshoven
    if (/^(RB|TPI|OR|TE|AR|TT|TRAV)/.test(c)) return 4; // rechtbanken
    return 5;
  }
  /** Sorteren: 'auto' (rechtscollege, dan datum nieuw→oud), 'datum', 'toegevoegd', 'handmatig'. */
  function sorteer(lijst, wijze) {
    const l = [...lijst];
    const datum = (x) => x.datum || '';
    if (wijze === 'datum') return l.sort((a, b) => datum(b).localeCompare(datum(a)));
    if (wijze === 'toegevoegd') return l.sort((a, b) => b.tijd - a.tijd);
    if (wijze === 'handmatig') {
      const auto = sorteer(lijst, 'auto');
      const pos = new Map(auto.map((x, i) => [x.ecli, i]));
      return l.sort((a, b) => (a.volgorde ?? 1e9 + pos.get(a.ecli)) - (b.volgorde ?? 1e9 + pos.get(b.ecli)));
    }
    return l.sort((a, b) => rang(a.hofCode) - rang(b.hofCode) || datum(b).localeCompare(datum(a)));
  }

  /** Zoeken (zonder accenten, hoofdletterongevoelig) in naam, gegevens, tekst en notities. */
  function zoek(lijst, vraag, notitiesPerEcli) {
    const woorden = JE.zonderAccenten(String(vraag || '')).toLowerCase().split(/\s+/).filter(Boolean);
    if (!woorden.length) return lijst.map((b) => ({ b, fragment: '' }));
    const uit = [];
    for (const b of lijst) {
      const tekstB = (b.blokken || []).map((x) => x.tekst).join(' ');
      const kop = [b.naam, b.rechtscollege, b.rolnummer, b.ecli, b.datumTekst, b.rechtsgebied, ...(b.dossiers || [])].join(' ');
      const notities = (notitiesPerEcli && notitiesPerEcli[b.ecli]) || '';
      const hooiberg = JE.zonderAccenten(`${kop}\n${tekstB}\n${notities}`).toLowerCase();
      if (!woorden.every((w) => hooiberg.includes(w))) continue;
      const plat = JE.zonderAccenten(tekstB).toLowerCase();
      const i = plat.indexOf(woorden[0]);
      const fragment = i >= 0 ? (i > 60 ? '…' : '') + tekstB.slice(Math.max(0, i - 60), i + 140).replace(/\s+/g, ' ') + '…' : '';
      uit.push({ b, fragment });
    }
    return uit;
  }

  return { schoon, schoonInhoud, alle, haal, bewaar, wijzig, verwijder, wisAlles, bevat, neemOudeLijstOver, rang, sorteer, zoek };
})();
