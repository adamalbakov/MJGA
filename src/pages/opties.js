/* Juportal enhanced — instellingenpagina */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);

  /** Voorbeelden voor de voorvertoning (echte beslissingen uit de testpagina's). */
  const VOORBEELDEN = [
    { rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F', ecli: 'ECLI:BE:CASS:2020:ARR.20200605.1F.3' },
    { rechtscollege: 'Hof van beroep van Gent', datum: '2011-02-22', rolnummer: '2010-AR-0443', ecli: 'ECLI:BE:HBGNT:2011:ARR.20110222.8' },
    { rechtscollege: 'Ondernemingsrechtbank Gent', datum: '2025-05-20', rolnummer: 'O/19/00135', ecli: 'ECLI:BE:ORGNT:2025:JUG.20250520.1' },
  ];
  const STANDAARD_NAMEN = [
    'Hof van Cassatie', 'Grondwettelijk Hof (Arbitragehof)', 'Raad van State',
    // Namen zoals vastgesteld in Juportal-resultaten (26-11-2026); andere namen voegt de gebruiker toe.
    'Hof van beroep van Antwerpen', 'Hof van beroep van Brussel', 'Hof van beroep van Gent',
    'Ondernemingsrechtbank Gent', 'Rechtbank eerste aanleg Oost-Vlaanderen',
  ];

  let inst;
  let afk;

  function melding(tekst, soort) {
    const m = $('#melding');
    m.className = 'melding ' + (soort || 'ok');
    m.textContent = tekst;
    m.hidden = false;
    clearTimeout(melding.t);
    melding.t = setTimeout(() => { m.hidden = true; }, 3500);
  }

  function voorbeeld() {
    const sj = $('#citeerSjabloon').value || JE.citaat.STANDAARD_SJABLOON;
    $('#citeerVoorbeeld').innerHTML = VOORBEELDEN
      .map((v) => JE.html(JE.citaat.maak(v, { sjabloon: sj, afkortingen: afk }))).join('<br>');
  }

  function tekenAfkortingen() {
    const namen = [...new Set([...STANDAARD_NAMEN, ...Object.keys(afk)])];
    $('#afkortingen').innerHTML = namen.map((n) => `<tr>
      <td>${JE.html(n)}</td>
      <td class="zacht">${JE.html(JE.citaat.afkorting(n, {}))}</td>
      <td><input type="text" data-naam="${JE.html(n)}" value="${JE.html(afk[n] || '')}" placeholder="(voorstel gebruiken)"></td></tr>`).join('');
  }

  function tekenVerborgen() {
    const lijst = inst.verborgenRechtscolleges || [];
    $('#verborgen').innerHTML = lijst.length
      ? lijst.map((n) => `<li>${JE.html(n)} <button type="button" class="klein" data-toon="${JE.html(n)}">Opnieuw tonen</button></li>`).join('')
      : '<li class="zacht">Geen.</li>';
  }

  async function start() {
    inst = await JE.opslag.instellingen();
    afk = { ...(inst.afkortingen || {}) };
    $('#citeerSjabloon').value = inst.citeerSjabloon;
    $('#cacheUren').value = inst.cacheUren;
    $('#taal').value = inst.taal;
    tekenAfkortingen();
    tekenVerborgen();
    voorbeeld();

    $('#citeerSjabloon').addEventListener('input', voorbeeld);
    $('#knopCiteerBewaar').addEventListener('click', async () => {
      await JE.opslag.bewaarInstellingen({ citeerSjabloon: $('#citeerSjabloon').value.trim() || JE.citaat.STANDAARD_SJABLOON });
      melding('Citeerwijze bewaard.');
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
      melding('Afkortingen bewaard.');
    });
    $('#verborgen').addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-toon]');
      if (!b) return;
      inst.verborgenRechtscolleges = (inst.verborgenRechtscolleges || []).filter((n) => n !== b.dataset.toon);
      await JE.opslag.bewaarInstellingen({ verborgenRechtscolleges: inst.verborgenRechtscolleges });
      tekenVerborgen();
    });
    $('#knopCacheBewaar').addEventListener('click', async () => {
      const u = Math.max(1, Math.min(720, parseInt($('#cacheUren').value, 10) || 24));
      await JE.opslag.bewaarInstellingen({ cacheUren: u });
      melding('Bewaard.');
    });
    $('#knopCacheWissen').addEventListener('click', async () => {
      await JE.opslag.cacheWissen();
      melding('Tijdelijke opslag gewist.');
    });
  }

  start().catch((e) => melding('Fout: ' + e.message, 'fout'));
})();
