// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — bibliotheek (R 4, F 73–74): bewaarde beslissingen met volledige tekst, offline lezen,
 * dossiers, automatische of handmatige volgorde, zoeken, selecteren en downloaden, back-up,
 * ongedaan maken na verwijderen.
 */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const t = (k, v) => JE.t(k, v);
  const el = JE.el;

  const s = { inst: null, lijst: [], zichtbaar: [], gekozen: new Set(), laatsteKlik: -1, ongedaan: null, ongedaanTimer: 0, notities: {} };

  function melding(tekst, soort) {
    const m = $('#melding');
    m.className = 'melding paginamelding ' + (soort || 'ok');
    m.textContent = tekst;
    m.hidden = false;
    clearTimeout(melding.t);
    melding.t = setTimeout(() => { m.hidden = true; }, 4000);
  }

  async function start() {
    s.inst = await JE.opslag.instellingen();
    JE.zetTaal(s.inst.taal);
    JE.pasThemaToe(s.inst.thema);
    JE.vertaalPagina(document);
    // Oude lijst "bewaarde beslissingen" één keer overnemen (zonder tekst; "Tekst ophalen" kan later).
    if (!(await JE.opslag.lees('bibOvergenomen', false))) {
      await JE.bibliotheek.neemOudeLijstOver().catch(() => 0);
      await JE.opslag.schrijf('bibOvergenomen', true);
    }
    $('#bibOrde').value = ['auto', 'datum', 'toegevoegd', 'handmatig'].includes(s.inst.bibOrde) ? s.inst.bibOrde : 'auto';
    if (!s.inst.beleid.exportToegestaan) $('#knopBibDownload').hidden = true;
    const p = new URLSearchParams(location.search);
    const dossier = p.get('dossier');
    await laad();
    if (dossier && dossiers().includes(dossier)) { $('#bibDossier').value = dossier; teken(); }
    koppel();
  }

  async function laad() {
    s.lijst = await JE.bibliotheek.alle();
    // Notities van markeringen meezoeken (F 73), alleen als notities aan staan.
    s.notities = {};
    if (s.inst.notitiesAan !== false && s.inst.beleid.notitiesToegestaan !== false) {
      const mk = await JE.opslag.alleMarkeringen();
      for (const [ecli, v] of Object.entries(mk)) s.notities[ecli] = v.items.map((m) => `${m.notitie} ${m.exact}`).join(' ');
    }
    tekenDossierKeuze();
    teken();
  }

  /** Alle dossiers: uit de instellingen (ook lege) en uit de beslissingen. */
  function dossiers() {
    const set = new Set((s.inst.bibDossiers || []).filter((x) => typeof x === 'string'));
    for (const b of s.lijst) for (const d of b.dossiers) set.add(d);
    return [...set].sort((a, b) => a.localeCompare(b, 'nl'));
  }

  function tekenDossierKeuze() {
    const huidig = $('#bibDossier').value;
    const ds = dossiers();
    JE.vervang($('#bibDossier'),
      el('option', { value: '' }, t('bib.alleDossiers', { n: s.lijst.length })),
      el('option', { value: '\u0000geen' }, t('bib.zonderDossier')),
      ds.map((d) => el('option', { value: d }, `${d} (${s.lijst.filter((b) => b.dossiers.includes(d)).length})`)));
    $('#bibDossier').value = [...$('#bibDossier').options].some((o) => o.value === huidig) ? huidig : '';
    JE.vervang($('#bibNaarDossier'), el('option', { value: '' }, t('bib.naarDossier')), ds.map((d) => el('option', { value: d }, d)));
  }

  function naamVan(b) {
    return b.naam || JE.uitvoer.referentie(b, s.inst);
  }

  function teken() {
    const dossier = $('#bibDossier').value;
    const orde = $('#bibOrde').value;
    let lijst = s.lijst.filter((b) => !dossier || (dossier === '\u0000geen' ? !b.dossiers.length : b.dossiers.includes(dossier)));
    lijst = JE.bibliotheek.sorteer(lijst, orde);
    const gevonden = JE.bibliotheek.zoek(lijst, $('#bibZoek').value, s.notities);
    s.zichtbaar = gevonden.map((x) => x.b);
    for (const e of [...s.gekozen]) if (!s.zichtbaar.some((b) => b.ecli === e)) s.gekozen.delete(e);
    const handmatig = orde === 'handmatig';
    $('#bibUitleg').hidden = s.lijst.length > 0;
    JE.vervang($('#bibLijst'), gevonden.length ? gevonden.map(({ b, fragment }, i) => el('li', { klasse: 'bib-item', data: { ecli: b.ecli, i } },
      el('input', { type: 'checkbox', klasse: 'bib-kies', 'aria-label': t('bib.kies', { naam: naamVan(b) }), checked: s.gekozen.has(b.ecli) }),
      el('div', { klasse: 'bib-wat' },
        el('a', { klasse: 'bib-titel', href: JE.uitvoer.url(b), target: '_blank', rel: 'noopener noreferrer', titel: t('bib.openLees') }, naamVan(b)),
        el('small', null, [b.naam ? JE.uitvoer.referentie(b, s.inst) : '', b.rechtsgebied, b.ecli].filter(Boolean).join(' · ')),
        b.dossiers.length ? el('div', { klasse: 'bib-dossiers' }, b.dossiers.map((d) => el('span', { klasse: 'label' }, d))) : null,
        fragment ? el('p', { klasse: 'bib-fragment' }, fragment) : null,
        b.tekst ? null : el('p', { klasse: 'xs zacht' }, t('bib.geenTekst'))),
      el('div', { klasse: 'bib-acties' },
        b.tekst ? el('button', { type: 'button', klasse: 'klein', data: { a: 'lees' } }, t('bib.lees'))
          : el('button', { type: 'button', klasse: 'klein', data: { a: 'ophalen' } }, t('bib.ophalen')),
        handmatig ? [el('button', { type: 'button', klasse: 'klein', data: { a: 'op' }, 'aria-label': t('bib.omhoog'), disabled: i === 0 }, '↑'),
          el('button', { type: 'button', klasse: 'klein', data: { a: 'neer' }, 'aria-label': t('bib.omlaag'), disabled: i === gevonden.length - 1 }, '↓')] : null,
        el('button', { type: 'button', klasse: 'klein', data: { a: 'hernoem' } }, t('bw.hernoem')),
        el('button', { type: 'button', klasse: 'klein', data: { a: 'weg' } }, t('bw.weg')))))
      : (s.lijst.length ? el('li', { klasse: 'paneel zacht' }, t('bib.geenTreffers')) : null));
    werkSelectieBij();
  }

  function werkSelectieBij() {
    const n = s.gekozen.size;
    $('#bibAantal').textContent = n ? t('bib.gekozen', { n }) : '';
    for (const id of ['#knopBibDownload', '#bibNaarDossier', '#knopBibWeg']) $(id).disabled = !n;
    $('#knopBibUitDossier').disabled = !n || !$('#bibDossier').value || $('#bibDossier').value === '\u0000geen';
    const alles = $('#bibAlles');
    alles.checked = n > 0 && n === s.zichtbaar.length;
    alles.indeterminate = n > 0 && n < s.zichtbaar.length;
  }

  // ------------------------------------------------------------------ acties
  async function verwijder(eclis) {
    const weg = s.lijst.filter((b) => eclis.includes(b.ecli));
    for (const b of weg) { await JE.bibliotheek.verwijder(b.ecli); await JE.opslag.verwijderBeslissing(b.ecli); }
    s.gekozen.clear();
    await laad();
    toonOngedaan(weg);
  }

  /** "Ongedaan maken" (R 4): 15 seconden lang. */
  function toonOngedaan(weg) {
    s.ongedaan = weg;
    const doos = $('#ongedaan');
    JE.vervang(doos, el('span', null, t('bib.verwijderd', { n: weg.length })), ' ',
      el('button', { type: 'button', klasse: 'klein', id: 'knopOngedaan' }, t('bib.ongedaan')));
    doos.hidden = false;
    clearTimeout(s.ongedaanTimer);
    s.ongedaanTimer = setTimeout(() => { doos.hidden = true; s.ongedaan = null; }, 15000);
  }

  async function verplaats(ecli, richting) {
    const lijst = s.zichtbaar.map((b) => b.ecli);
    const i = lijst.indexOf(ecli); const j = i + richting;
    if (i < 0 || j < 0 || j >= lijst.length) return;
    [lijst[i], lijst[j]] = [lijst[j], lijst[i]];
    // Handmatige volgorde onthouden: plaatsnummers voor de zichtbare lijst.
    for (let k = 0; k < lijst.length; k++) await JE.bibliotheek.wijzig(lijst[k], { volgorde: k });
    await laad();
    const knop = $(`#bibLijst [data-ecli="${CSS.escape(ecli)}"] [data-a="${richting < 0 ? 'op' : 'neer'}"]`);
    if (knop && !knop.disabled) knop.focus(); else { const k = $(`#bibLijst [data-ecli="${CSS.escape(ecli)}"] .bib-titel`); if (k) k.focus(); }
  }

  function hernoem(ecli) {
    const li = $(`#bibLijst [data-ecli="${CSS.escape(ecli)}"]`);
    const titel = li && li.querySelector('.bib-titel');
    if (!titel) return;
    const b = s.lijst.find((x) => x.ecli === ecli);
    const invoer = el('input', { type: 'text', value: b.naam || naamVan(b), 'aria-label': t('bw.hernoem') });
    titel.replaceWith(invoer);
    invoer.focus(); invoer.select();
    let klaar = false;
    const bewaar = async (ok) => {
      if (klaar) return; klaar = true;
      if (ok) await JE.bibliotheek.wijzig(ecli, { naam: invoer.value.trim().slice(0, 200) });
      await laad();
    };
    invoer.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); bewaar(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); bewaar(false); } });
    invoer.addEventListener('blur', () => bewaar(true));
  }

  /** Offline lezen: de bewaarde tekst, zonder Juportal. */
  function lees(b) {
    $('#leesTitel').textContent = naamVan(b);
    const tekst = b.blokken.map((x) => el(x.soort === 'kop1' ? 'h3' : x.soort === 'kop2' ? 'h4' : 'p', null, x.inhoud.length ? JE.bouwInhoud(x.inhoud) : x.tekst));
    const noten = Object.keys(b.noten).sort((a, c) => a - c).map((n) => el('p', { klasse: 'klein' }, `(${n}) `, JE.bouwInhoud(b.noten[n])));
    JE.vervang($('#leesInhoud'),
      el('p', { klasse: 'zacht klein' }, JE.uitvoer.referentie(b, s.inst), ' · ', el('a', { href: JE.uitvoer.url(b), target: '_blank', rel: 'noopener noreferrer' }, t('bib.openLees'))),
      tekst, noten.length ? [el('hr'), noten] : null);
    $('#dlgLees').showModal();
    $('#leesInhoud').scrollTop = 0;
  }

  /** Tekst ophalen voor een beslissing zonder tekst (één verzoek, na een klik). */
  async function haalTekst(b, knop) {
    knop.disabled = true;
    knop.textContent = t('bib.bezig');
    try {
      const v = await JE.ophalen.beslissing(b.ecli, b.taal);
      await JE.bibliotheek.bewaar({ ...v, ecli: b.ecli });
      await laad();
      melding(t('bib.opgehaald'));
    } catch (e) {
      knop.disabled = false;
      knop.textContent = t('bib.ophalen');
      melding(t('bib.fout', { fout: e.message }), 'fout');
    }
  }

  async function exporteer() {
    if (s.inst.beleid.exportToegestaan === false) throw new Error(t('bib.exportUit'));
    const data = { soort: 'MJGA-bibliotheek', versie: 1, tijd: new Date().toISOString(), dossiers: dossiers(), beslissingen: await JE.bibliotheek.alle(), markeringen: await JE.opslag.alleMarkeringen() };
    JE.uitvoer.bewaarBestand(JSON.stringify(data), `MJGA-bibliotheek-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    await JE.opslag.bewaarInstellingen({ laatsteBackup: Date.now() });
  }
  async function importeer(bestand) {
    if (bestand.size > 200 * 1024 * 1024) throw new Error(t('opt.mkTeGroot'));
    const data = JSON.parse(await bestand.text());
    if (!data || data.soort !== 'MJGA-bibliotheek' || !Array.isArray(data.beslissingen)) throw new Error(t('bib.geenBackup'));
    let n = 0;
    for (const b of data.beslissingen.slice(0, 20000)) { if (await JE.bibliotheek.bewaar(b)) n++; }
    if (data.markeringen) await JE.opslag.zetMarkeringenTerug(data.markeringen, false);
    if (Array.isArray(data.dossiers)) {
      const ds = [...new Set([...(s.inst.bibDossiers || []), ...data.dossiers.filter((x) => typeof x === 'string').map((x) => x.trim().slice(0, 80)).filter(Boolean)])].slice(0, 500);
      s.inst.bibDossiers = ds;
      await JE.opslag.bewaarInstellingen({ bibDossiers: ds });
    }
    await laad();
    return n;
  }

  // ------------------------------------------------------------------ gebeurtenissen
  function koppel() {
    $('#bibZoek').addEventListener('input', () => teken());
    $('#bibDossier').addEventListener('change', () => { s.gekozen.clear(); teken(); });
    $('#bibOrde').addEventListener('change', async () => { await JE.opslag.bewaarInstellingen({ bibOrde: $('#bibOrde').value }); teken(); });
    $('#bibAlles').addEventListener('change', (e) => {
      if (e.target.checked) s.zichtbaar.forEach((b) => s.gekozen.add(b.ecli)); else s.gekozen.clear();
      teken();
    });
    $('#knopNieuwDossier').addEventListener('click', nieuwDossier);
    function nieuwDossier() {
      const vak = el('span', { klasse: 'nieuw-dossier' },
        el('input', { type: 'text', 'aria-label': t('bib.dossierNaam'), placeholder: t('bib.dossierNaam') }), ' ',
        el('button', { type: 'button', klasse: 'klein primair' }, t('opt.toevoegen')));
      $('#knopNieuwDossier').replaceWith(vak);
      const invoer = vak.querySelector('input');
      invoer.focus();
      const klaar = async () => {
        const naam = invoer.value.trim().slice(0, 80);
        if (naam) {
          const ds = [...new Set([...(s.inst.bibDossiers || []), naam])];
          s.inst.bibDossiers = ds;
          await JE.opslag.bewaarInstellingen({ bibDossiers: ds });
          // Gekozen beslissingen meteen in het nieuwe dossier.
          for (const e of s.gekozen) { const b = s.lijst.find((x) => x.ecli === e); await JE.bibliotheek.wijzig(e, { dossiers: [...b.dossiers, naam] }); }
        }
        vak.replaceWith(el('button', { type: 'button', id: 'knopNieuwDossier' }, t('bib.nieuwDossier')));
        $('#knopNieuwDossier').addEventListener('click', nieuwDossier);
        await laad();
        if (naam) { $('#bibDossier').value = naam; s.gekozen.clear(); teken(); melding(t('bib.dossierGemaakt', { naam })); }
      };
      vak.querySelector('button').addEventListener('click', klaar);
      invoer.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); klaar(); } });
    }
    $('#bibNaarDossier').addEventListener('change', async (e) => {
      const d = e.target.value;
      if (!d) return;
      for (const ecli of s.gekozen) { const b = s.lijst.find((x) => x.ecli === ecli); if (b && !b.dossiers.includes(d)) await JE.bibliotheek.wijzig(ecli, { dossiers: [...b.dossiers, d] }); }
      melding(t('bib.inDossier', { n: s.gekozen.size, naam: d }));
      e.target.value = '';
      await laad();
    });
    $('#knopBibUitDossier').addEventListener('click', async () => {
      const d = $('#bibDossier').value;
      for (const ecli of s.gekozen) { const b = s.lijst.find((x) => x.ecli === ecli); if (b) await JE.bibliotheek.wijzig(ecli, { dossiers: b.dossiers.filter((x) => x !== d) }); }
      s.gekozen.clear();
      await laad();
    });
    $('#knopBibWeg').addEventListener('click', () => verwijder([...s.gekozen]));
    $('#knopBibDownload').addEventListener('click', () => {
      const items = s.zichtbaar.filter((b) => s.gekozen.has(b.ecli));
      JE.download.open(items, s.inst, {
        bron: 'bibliotheek',
        tekstUitBibliotheek: async (ecli, taal) => { const b = s.lijst.find((x) => x.ecli === ecli); return b && b.tekst && b.taal === taal ? { ...b, uitCache: true } : null; },
      });
    });
    $('#knopBibExport').addEventListener('click', () => exporteer().catch((e) => melding(t('bib.fout', { fout: e.message }), 'fout')));
    $('#bibImport').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try { melding(t('bib.teruggezet', { n: await importeer(f) })); } catch (fout) { melding(t('bib.fout', { fout: fout.message }), 'fout'); }
    });
    $('#ongedaan').addEventListener('click', async (e) => {
      if (!e.target.closest('#knopOngedaan') || !s.ongedaan) return;
      for (const b of s.ongedaan) { await JE.bibliotheek.bewaar(b); await JE.opslag.bewaarBeslissing(b); }
      s.ongedaan = null;
      $('#ongedaan').hidden = true;
      await laad();
      melding(t('bib.hersteld'));
    });
    $('#bibLijst').addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const li = e.target.closest('.bib-item');
      if (!li) return;
      const ecli = li.dataset.ecli; const i = Number(li.dataset.i);
      const b = s.lijst.find((x) => x.ecli === ecli);
      if (e.target.matches('.bib-kies')) {
        // Shift-klik: een reeks selecteren (L 107).
        if (e.shiftKey && s.laatsteKlik >= 0) {
          const [van, tot] = [Math.min(s.laatsteKlik, i), Math.max(s.laatsteKlik, i)];
          for (let k = van; k <= tot; k++) { if (e.target.checked) s.gekozen.add(s.zichtbaar[k].ecli); else s.gekozen.delete(s.zichtbaar[k].ecli); }
          teken();
        } else {
          if (e.target.checked) s.gekozen.add(ecli); else s.gekozen.delete(ecli);
          werkSelectieBij();
        }
        s.laatsteKlik = i;
        return;
      }
      const k = e.target.closest('button[data-a]');
      if (!k || !b) return;
      const a = k.dataset.a;
      if (a === 'lees') lees(b);
      else if (a === 'ophalen') haalTekst(b, k);
      else if (a === 'op') verplaats(ecli, -1);
      else if (a === 'neer') verplaats(ecli, 1);
      else if (a === 'hernoem') hernoem(ecli);
      else if (a === 'weg') verwijder([ecli]);
    });
  }

  start().catch((e) => melding(t('bib.fout', { fout: e.message }), 'fout'));
})();
