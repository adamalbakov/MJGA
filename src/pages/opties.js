// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/* MJGA — instellingenpagina */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const t = (k, v) => JE.t(k, v);
  const el = JE.el; // veilige DOM-opbouw

  /** Voorbeelden voor de voorvertoning (echte beslissingen uit de testpagina's). */
  const VOORBEELDEN = [
    { rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F', ecli: 'ECLI:BE:CASS:2020:ARR.20200605.1F.3' },
    { rechtscollege: 'Hof van beroep van Gent', datum: '2011-02-22', rolnummer: '2010-AR-0443', ecli: 'ECLI:BE:HBGNT:2011:ARR.20110222.8' },
    { rechtscollege: 'Ondernemingsrechtbank Gent', datum: '2025-05-20', rolnummer: 'O/19/00135', ecli: 'ECLI:BE:ORGNT:2025:JUG.20250520.1' },
  ];
  // Namen zoals vastgesteld in Juportal-resultaten (26-11-2026); andere namen voegt de gebruiker toe.
  const STANDAARD_NAMEN = [
    'Hof van Cassatie', 'Grondwettelijk Hof (Arbitragehof)', 'Raad van State',
    'Hof van beroep van Antwerpen', 'Hof van beroep van Brussel', 'Hof van beroep van Gent',
    'Ondernemingsrechtbank Gent', 'Rechtbank eerste aanleg Oost-Vlaanderen',
  ];

  let inst;
  let afk;

  function melding(tekst, soort) {
    const m = $('#melding');
    m.className = 'melding paginamelding ' + (soort || 'ok');
    m.textContent = tekst;
    m.hidden = false;
    clearTimeout(melding.t);
    melding.t = setTimeout(() => { m.hidden = true; }, 3500);
  }

  function voorbeeld() {
    const sj = $('#citeerSjabloon').value || JE.citaat.STANDAARD_SJABLOON;
    JE.citaat.zetTaal($('#citeerTaal').value);
    JE.vervang($('#citeerVoorbeeld'), VOORBEELDEN.map((v, i) => [i ? el('br') : null, JE.citaat.maak(v, { sjabloon: sj, afkortingen: afk })]));
  }

  function tekenAfkortingen() {
    const namen = [...new Set([...STANDAARD_NAMEN, ...Object.keys(afk)])];
    JE.vervang($('#afkortingen'), namen.map((n) => el('tr', null,
      el('td', null, n),
      el('td', { klasse: 'zacht' }, JE.citaat.afkorting(n, {})),
      el('td', null, el('input', { type: 'text', data: { naam: n }, value: afk[n] || '', placeholder: t('opt.gebruikVoorstel'), 'aria-label': n })))));
  }

  /** Betekenis per kleur (vooraf ingevuld met de standaard) en de keuze voor notities. */
  function tekenMarkeerInstellingen() {
    const eigen = inst.markeerBetekenissen || {};
    JE.vervang($('#mkBetekenissen'), JE.markeringen.KLEUREN.map((k) => el('label', { klasse: 'veld mk-veld', for: `mk-${k}` },
      el('span', null, el('span', { klasse: `mk-stip mk-${k}`, 'aria-hidden': 'true' }), ' ', t('opt.mkKleur.' + k)),
      el('input', { type: 'text', id: `mk-${k}`, value: JE.markeringen.betekenis(k, eigen, t), placeholder: t('mk.k.' + k) }))));
    $('#notitiesAan').checked = inst.notitiesAan !== false;
    if (!inst.beleid.notitiesToegestaan) {
      $('#notitiesAan').checked = false;
      $('#notitiesAan').disabled = true;
      $('#notitiesAan').closest('label').append(el('span', { klasse: 'vastgelegd' }, t('opt.vastgelegdUit')));
    }
  }

  function tekenVerborgen() {
    const lijst = inst.verborgenRechtscolleges || [];
    JE.vervang($('#verborgen'), lijst.length
      ? lijst.map((n) => el('li', null, n, ' ', el('button', { type: 'button', klasse: 'klein', data: { toon: n } }, t('opt.toon'))))
      : el('li', { klasse: 'zacht' }, t('opt.geen')));
  }

  async function start() {
    inst = await JE.opslag.instellingen();
    JE.zetTaal(inst.taal);
    JE.pasThemaToe(inst.thema);
    JE.vertaalPagina(document);
    afk = { ...(inst.afkortingen || {}) };
    $('#citeerSjabloon').value = inst.citeerSjabloon;
    $('#citeerTaal').value = inst.citeerTaal === 'FR' ? 'FR' : 'NL';
    $('#citeerTaal').addEventListener('change', voorbeeld);
    $('#cacheDagen').value = inst.cacheDagen;
    $('#geschiedenisBijhouden').checked = inst.geschiedenisBijhouden === true;
    $('#taal').value = inst.taal;
    $('#thema').value = inst.thema || 'systeem';
    tekenAfkortingen();
    tekenVerborgen();
    voorbeeld();
    tekenMarkeerInstellingen();

    $('#herstijlen').checked = inst.herstijlen !== false;
    $('#meldingGeenVertaling').checked = inst.meldingGeenVertaling !== false;
    $('#citeerConclusie').checked = inst.citeerConclusie !== false;
    $('#fisconetLinks').checked = inst.fisconetLinks === true;
    $('#printMarkeringen').checked = inst.lezen.printMarkeringen !== false;
    if (!inst.beleid.extraBronnenToegestaan) { $('#fisconetLinks').checked = false; $('#fisconetLinks').disabled = true; }
    $('#linkTaal').value = inst.linkTaal || 'origineel';
    $('#fichesWeergave').value = ['alle', 'eerste', 'ingeklapt'].includes(inst.fichesWeergave) ? inst.fichesWeergave : 'alle';
    $('#aiOpdrachten').value = (inst.aiOpdrachten || []).join('\n');
    $('#aiKopieren').checked = !!inst.aiKopieren;
    const b = inst.beleid;
    if (!b.aiToegestaan) {
      $('#aiKopieren').disabled = true;
      $('#aiOpdrachten').disabled = true;
      $('#aiKopieren').closest('label').insertAdjacentElement('beforeend', Object.assign(document.createElement('span'), { className: 'vastgelegd', textContent: t('opt.vastgelegdUit') }));
    }
    // Overzicht van het beleid (met textContent opgebouwd).
    const lijst = $('#beleid');
    for (const k of Object.keys(JE.opslag.STANDAARD_BELEID)) {
      const li = document.createElement('li');
      const vast = b.vastgelegd.includes(k);
      li.textContent = `${t('beleid.' + k)}: ${b[k] ? t('beleid.ja') : t('beleid.nee')}${vast ? ' — ' + t('beleid.vast') : ''}`;
      lijst.append(li);
    }
    // Testpagina's zitten niet in het pakket voor verspreiding: dan het onderdeel verbergen.
    fetch('../../tests/tests.html', { method: 'HEAD' }).then((r) => { if (!r.ok) $('#secOntwikkeling').hidden = true; }, () => { $('#secOntwikkeling').hidden = true; });
    $('#knopLezenBewaar').addEventListener('click', async () => {
      await JE.opslag.bewaarInstellingen({
        herstijlen: $('#herstijlen').checked,
        meldingGeenVertaling: $('#meldingGeenVertaling').checked,
        citeerConclusie: $('#citeerConclusie').checked,
        fisconetLinks: inst.beleid.extraBronnenToegestaan ? $('#fisconetLinks').checked : false,
        lezen: { ...inst.lezen, printMarkeringen: $('#printMarkeringen').checked },
        linkTaal: $('#linkTaal').value,
        fichesWeergave: $('#fichesWeergave').value,
        aiOpdrachten: $('#aiOpdrachten').value.split('\n').map((x) => x.trim()).filter(Boolean),
        aiKopieren: inst.beleid.aiToegestaan ? $('#aiKopieren').checked : false,
      });
      melding(t('opt.bewaard'));
    });

    $('#taal').addEventListener('change', async (e) => {
      await JE.opslag.bewaarInstellingen({ taal: e.target.value });
      location.reload();
    });
    $('#thema').addEventListener('change', async (e) => {
      JE.pasThemaToe(e.target.value);
      await JE.opslag.bewaarInstellingen({ thema: e.target.value });
    });
    $('#citeerSjabloon').addEventListener('input', voorbeeld);
    $('#knopCiteerBewaar').addEventListener('click', async () => {
      await JE.opslag.bewaarInstellingen({ citeerSjabloon: $('#citeerSjabloon').value.trim() || JE.citaat.STANDAARD_SJABLOON, citeerTaal: $('#citeerTaal').value });
      melding(t('opt.citeerBewaard'));
    });
    $('#knopCiteerStandaard').addEventListener('click', () => {
      $('#citeerSjabloon').value = JE.citaat.STANDAARD_SJABLOON;
      voorbeeld();
    });
    $('#afkortingen').addEventListener('input', (e) => {
      const i = e.target.closest('input[data-naam]');
      if (!i) return;
      if (i.value.trim()) afk[i.dataset.naam] = i.value.trim(); else delete afk[i.dataset.naam];
      voorbeeld();
    });
    $('#knopNaamToevoegen').addEventListener('click', () => {
      const n = $('#nieuweNaam').value.trim();
      if (!n) return;
      if (!(n in afk)) afk[n] = '';
      $('#nieuweNaam').value = '';
      tekenAfkortingen();
    });
    $('#knopAfkBewaar').addEventListener('click', async () => {
      const schoon = Object.fromEntries(Object.entries(afk).filter(([, v]) => v));
      await JE.opslag.bewaarInstellingen({ afkortingen: schoon });
      melding(t('opt.afkBewaard'));
    });
    $('#knopStandaardWissen').addEventListener('click', async () => {
      await JE.opslag.bewaarInstellingen({ standaardZoekopdracht: null });
      melding(t('opt.standaardGewist'));
    });
    $('#knopRondleiding').addEventListener('click', async () => {
      await JE.opslag.bewaarInstellingen({ rondleidingGezien: false });
      melding(t('opt.rondleidingAan'));
    });
    $('#verborgen').addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-toon]');
      if (!b) return;
      inst.verborgenRechtscolleges = (inst.verborgenRechtscolleges || []).filter((n) => n !== b.dataset.toon);
      await JE.opslag.bewaarInstellingen({ verborgenRechtscolleges: inst.verborgenRechtscolleges });
      tekenVerborgen();
    });
    // Zelftest (R 22): alleen na een klik.
    $('#knopZelftest').addEventListener('click', async (e) => {
      const knopZ = e.currentTarget;
      knopZ.disabled = true;
      JE.vervang($('#zelftest'), el('li', null, t('zt.bezig')));
      try {
        const r = await JE.zelftest.voerUit();
        JE.vervang($('#zelftest'), r.uit.map((x) => el('li', { klasse: x.ok ? 'ok-tekst' : 'fout-tekst' },
          `${x.ok ? '✓' : '✗'} ${t(x.functie)}`, x.ok ? '' : ` — ${t(x.functie + '.gevolg')}${x.detail ? ` (${x.detail})` : ''}`)),
          r.traag ? el('li', { klasse: 'let-op-tekst' }, t('zt.traag')) : null,
          el('li', { klasse: 'zacht' }, r.uit.every((x) => x.ok) ? t('zt.alles') : t('zt.melden')));
      } catch (fout) {
        JE.vervang($('#zelftest'), el('li', { klasse: 'fout-tekst' }, t('opt.fout', { fout: fout.message })));
      }
      knopZ.disabled = false;
    });
    // Markeringen en notities (R 3).
    $('#knopMkBewaar').addEventListener('click', async () => {
      const betekenissen = {};
      for (const k of JE.markeringen.KLEUREN) {
        const v = $(`#mk-${k}`).value.trim().slice(0, 60);
        if (v && v !== t('mk.k.' + k)) betekenissen[k] = v;
      }
      const notities = inst.beleid.notitiesToegestaan ? $('#notitiesAan').checked : false;
      if (!notities && inst.notitiesAan !== false) await JE.opslag.wisNotities();
      await JE.opslag.bewaarInstellingen({ markeerBetekenissen: betekenissen, notitiesAan: notities });
      inst.markeerBetekenissen = betekenissen; inst.notitiesAan = notities;
      melding(t('opt.bewaard'));
    });
    $('#knopMkExport').addEventListener('click', async () => {
      const data = { soort: 'MJGA-markeringen', versie: 1, tijd: new Date().toISOString(), markeringen: await JE.opslag.alleMarkeringen() };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; // controle:nagekeken — blob-adres van een bestand dat de extensie zelf maakt (back-up)
      a.download = `MJGA-markeringen-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      await JE.opslag.bewaarInstellingen({ laatsteBackup: Date.now() });
    });
    $('#mkImport').addEventListener('change', async (e) => {
      const bestand = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!bestand) return;
      try {
        if (bestand.size > 20 * 1024 * 1024) throw new Error(t('opt.mkTeGroot'));
        const data = JSON.parse(await bestand.text());
        if (!data || data.soort !== 'MJGA-markeringen') throw new Error(t('opt.mkGeenBackup'));
        const n = await JE.opslag.zetMarkeringenTerug(data.markeringen, false);
        melding(t('opt.mkTeruggezet', { n }));
      } catch (fout) {
        melding(t('opt.fout', { fout: fout.message }), 'fout');
      }
    });
    $('#knopCacheBewaar').addEventListener('click', async () => {
      const dagen = Math.max(1, Math.min(365, parseInt($('#cacheDagen').value, 10) || 30));
      const geschiedenis = $('#geschiedenisBijhouden').checked;
      await JE.opslag.bewaarInstellingen({ cacheDagen: dagen, geschiedenisBijhouden: geschiedenis });
      if (!geschiedenis) await JE.opslag.schrijf('geschiedenis', []);
      await JE.opslag.opruimen();
      $('#cacheDagen').value = dagen;
      melding(t('opt.bewaard'));
    });
    $('#knopAllesWissen').addEventListener('click', async () => {
      if (!confirm(t('opt.allesWissenVraag'))) return;
      await JE.opslag.allesWissen();
      melding(t('opt.allesGewist'));
      setTimeout(() => location.reload(), 1200);
    });
    $('#knopCacheWissen').addEventListener('click', async () => {
      await JE.opslag.cacheWissen();
      melding(t('opt.cacheGewist'));
    });
  }

  start().catch((e) => melding(t('opt.fout', { fout: e.message }), 'fout'));
})();
