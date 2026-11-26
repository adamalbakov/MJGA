/*
 * Juportal enhanced — eigen zoekscherm
 *
 * Verstuurt NOOIT zelf een zoekopdracht zonder klik van de gebruiker op "Zoeken"
 * (of Enter in de zoekbalk). Het eigenlijke versturen gebeurt door het echte
 * Juportal-formulier in een achtergrondtabblad (zie src/background/achtergrond.js).
 */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const api = JE.api;
  const ZV = JE.zoekvraag;
  const JUPORTAL_ORIGINS = JE.juportal.domeinen.map((d) => `https://${d}/*`);
  const LIJSTEN_GELDIG_MS = 7 * 24 * 3600 * 1000;

  /** Toestand van de pagina. */
  const t = {
    inst: null,
    lijsten: null,
    z: ZV.leeg(),
    thesTab: 'thesCas1',
    opdracht: null, // { id, start, timer, z, params, sleutel }
    res: null, // { items, totaal, heeftVolgende, filters, sleutel, z, uitCache, tijd, duur }
    filter: { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set() },
    sorteren: 'juportal',
    open: new Set(),
  };
  const widgets = {};

  // ================================================================ start

  async function start() {
    t.inst = await JE.opslag.instellingen();
    t.z = standaardZoekopdracht();
    bouwWidgets();
    zetFormulier(t.z);
    koppelGebeurtenissen();
    const uitLink = leesLink();
    if (uitLink) {
      t.z = { ...ZV.leeg(), ...uitLink };
      zetFormulier(t.z);
      toonMelding('Bewaarde zoekopdracht geladen. Klik op Zoeken om ze uit te voeren.', 'ok', 6000);
    }
    werkControleBij();
    $('#expressie').focus();
    await laadLijsten();
  }

  function standaardZoekopdracht() {
    return { ...ZV.leeg(), ...(t.inst.standaardZoekopdracht || {}) };
  }

  // ================================================================ keuzelijsten van Juportal

  async function heeftToegang() {
    if (!api.permissions || !api.permissions.contains) return true;
    try { return await api.permissions.contains({ origins: JUPORTAL_ORIGINS }); } catch (e) { return true; }
  }

  function vraagToegang() {
    toonMelding('', 'let-op');
    const m = $('#melding');
    m.innerHTML = 'De extensie heeft nog geen toegang tot juportal.be (nodig om te zoeken). ';
    const knop = document.createElement('button');
    knop.textContent = 'Toegang tot juportal.be geven';
    knop.addEventListener('click', async () => {
      const ok = await api.permissions.request({ origins: JUPORTAL_ORIGINS });
      if (ok) { verbergMelding(); laadLijsten(); }
    });
    m.append(knop);
  }

  async function laadLijsten(forceer) {
    const opgeslagen = await JE.opslag.lees('lijsten', null);
    if (opgeslagen && !forceer && Date.now() - opgeslagen.tijd < LIJSTEN_GELDIG_MS) {
      t.lijsten = opgeslagen.data;
      toonLijsten();
      return;
    }
    if (!(await heeftToegang())) {
      if (opgeslagen) { t.lijsten = opgeslagen.data; toonLijsten(); }
      vraagToegang();
      return;
    }
    try {
      toonMelding('Keuzelijsten (rechtscolleges, trefwoorden, wetboeken …) worden opgehaald bij Juportal. Dit gebeurt hooguit één keer per week.', 'info');
      const r = await fetch(JE.juportal.formulierUrl('NL'), { credentials: 'include' });
      if (!r.ok) throw new Error('Juportal antwoordde met code ' + r.status);
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const data = JE.juportal.leesKeuzelijsten(doc);
      await JE.opslag.schrijf('lijsten', { tijd: Date.now(), data });
      t.lijsten = data;
      verbergMelding();
      toonLijsten();
    } catch (e) {
      if (opgeslagen) { t.lijsten = opgeslagen.data; toonLijsten(); }
      toonMelding(e instanceof JE.JuportalGewijzigd ? e.message
        : `De keuzelijsten van Juportal konden niet geladen worden (${e.message}). Zoeken op tekst, ECLI, rolnummer en datum werkt wel.`, 'let-op');
    }
  }

  function bouwWidgets() {
    const maak = (houder, naam, opties) => {
      widgets[naam] = new JE.Keuzelijst($(houder), {
        naam, items: [], gekozen: new Set(t.z[naam] || []),
        bijWijziging: () => { t.z[naam] = [...widgets[naam].gekozen]; naWijzigingLijsten(); },
        ...opties,
      });
    };
    maak('#lijstRechtscolleges', 'rechtscolleges', {
      zoekveld: false,
      favorieten: new Set(t.inst.favorieteRechtscolleges),
      bijFavoriet: wisselFavoriet,
    });
    maak('#lijstRechtsgebieden', 'rechtsgebieden', { zoekveld: false });
    maak('#lijstTypes', 'types', { zoekveld: false });
    maak('#lijstJaren', 'jaren', { plaatshouder: 'Jaar…' });
    widgets.thesaurus = new JE.Keuzelijst($('#thesLijst'), {
      naam: 'thesaurus', items: [], gekozen: new Set(t.z[t.thesTab] || []),
      plaatshouder: 'Typ een trefwoord, bv. inkomstenbelastingen',
      bijWijziging: () => { t.z[t.thesTab] = [...widgets.thesaurus.gekozen]; naWijzigingLijsten(); },
    });
  }

  function toonLijsten() {
    const l = t.lijsten || {};
    widgets.rechtscolleges.zetItems(l.rechtscolleges || []);
    widgets.rechtsgebieden.zetItems(l.rechtsgebieden || []);
    widgets.types.zetItems(l.types || []);
    widgets.jaren.zetItems(l.jaren || []);
    toonThesaurus();
    const sel = $('#basisWetType');
    const huidig = sel.value;
    sel.innerHTML = '<option value="">—</option>' + (l.basisWet || [])
      .map((o) => `<option value="${JE.html(o.waarde)}">${JE.html(o.tekst)}${o.aantal != null ? ` (${o.aantal})` : ''}</option>`).join('');
    sel.value = (t.z.basisWet && t.z.basisWet[0]) || huidig || '';
    tekenSnelknoppen();
    tekenThesGekozen();
    werkWetsartikelBij();
    werkSamenvattingenBij();
  }

  function toonThesaurus() {
    $$('[data-thes]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.thes === t.thesTab)));
    widgets.thesaurus.o.naam = t.thesTab;
    widgets.thesaurus.zetItems((t.lijsten && t.lijsten[t.thesTab]) || []);
    widgets.thesaurus.zetGekozen(t.z[t.thesTab] || []);
  }

  function tekenThesGekozen() {
    const namen = { thesCas1: 'CAS', thesCas: 'CAS', thesUtu1: 'UTU', thesUtu: 'UTU' };
    const chips = [];
    for (const k of Object.keys(namen)) {
      for (const w of t.z[k] || []) {
        const it = ((t.lijsten && t.lijsten[k]) || []).find((o) => String(o.waarde) === String(w));
        chips.push(`<span class="chip">${namen[k]}: ${JE.html(it ? it.tekst : w)}` +
          `<button type="button" data-weg-thes="${k}" data-waarde="${JE.html(w)}" aria-label="Verwijderen">×</button></span>`);
      }
    }
    $('#thesGekozen').innerHTML = chips.join('');
    // Advies CAS/UTU
    const enkelCass = (t.z.rechtscolleges || []).length === 1 && t.z.rechtscolleges[0] === '1';
    const utu = (t.z.thesUtu1 || []).length + (t.z.thesUtu || []).length;
    const advies = $('#thesAdvies');
    advies.classList.toggle('let-op', enkelCass && utu > 0);
    if (enkelCass && utu > 0) {
      advies.textContent = 'Let op: je zoekt alleen bij het Hof van Cassatie met UTU-trefwoorden. Cassatiearresten en conclusies (zeker na 1.4.2014) zijn met de CAS-thesaurus ingevoerd; gebruik bij voorkeur CAS.';
    } else {
      advies.textContent = 'CAS-thesaurus: o.a. Hof van Cassatie (cassatiearresten en conclusies ingevoerd na 1.4.2014: altijd CAS). UTU-thesaurus: pas sinds 15.3.2007, vooral bij de andere rechtscolleges. Getal = aantal publicaties.';
    }
  }

  function tekenSnelknoppen() {
    const fav = t.inst.favorieteRechtscolleges || [];
    const items = (t.lijsten && t.lijsten.rechtscolleges) || [];
    $('#snelRechtscolleges').innerHTML = fav.map((w) => {
      const it = items.find((o) => String(o.waarde) === String(w));
      if (!it) return '';
      const aan = (t.z.rechtscolleges || []).includes(String(w));
      return `<button type="button" class="klein" data-snel="${JE.html(w)}" aria-pressed="${aan}">${aan ? '✓ ' : ''}${JE.html(it.tekst)}</button>`;
    }).join('');
  }

  async function wisselFavoriet(waarde) {
    const fav = new Set(t.inst.favorieteRechtscolleges || []);
    if (fav.has(waarde)) fav.delete(waarde); else fav.add(waarde);
    t.inst.favorieteRechtscolleges = [...fav];
    widgets.rechtscolleges.o.favorieten = fav;
    widgets.rechtscolleges.teken();
    tekenSnelknoppen();
    await JE.opslag.bewaarInstellingen({ favorieteRechtscolleges: [...fav] });
  }

  function naWijzigingLijsten() {
    tekenThesGekozen();
    tekenSnelknoppen();
    werkSamenvattingenBij();
    werkControleBij();
  }

  // ================================================================ formulier ↔ zoekopdracht

  const radio = (naam) => { const r = $(`input[name="${naam}"]:checked`); return r ? r.value : null; };

  function leesFormulier() {
    const z = { ...t.z };
    z.expressie = $('#expressie').value.trim();
    z.modus = radio('modus') || 'BOOLEAN';
    z.operator = radio('operator') || 'AND';
    z.zoekIn = {}; $$('[data-zoekin]').forEach((c) => { z.zoekIn[c.dataset.zoekin] = c.checked; });
    z.talen = {}; $$('[data-taal]').forEach((c) => { z.talen[c.dataset.taal] = c.checked; });
    z.ecli = $('#ecli').value.trim();
    z.ecliAangehaald = $('#ecliAangehaald').checked;
    z.rolnummer = $('#rolnummer').value.trim();
    for (const k of ['datumVan', 'datumTot', 'invoerVan', 'invoerTot', 'basisWetDatum']) z[k] = $('#' + k).value;
    z.basisWet = $('#basisWetType').value ? [$('#basisWetType').value] : [];
    z.basisWetNr = $('#basisWetNr').value.trim();
    z.basisWetArt = $('#basisWetArt').value.trim();
    z.wetsartikelTekst = $('#wetsartikel').value.trim();
    for (const k of ['perPagina', 'limiet', 'sortering', 'richting', 'score']) z[k] = $('#' + k).value;
    return z;
  }

  function zetFormulier(z) {
    $('#expressie').value = z.expressie || '';
    $$('input[name="modus"]').forEach((r) => { r.checked = r.value === z.modus; });
    $$('input[name="operator"]').forEach((r) => { r.checked = r.value === z.operator; });
    $$('[data-zoekin]').forEach((c) => { c.checked = !!(z.zoekIn && z.zoekIn[c.dataset.zoekin]); });
    $$('[data-taal]').forEach((c) => { c.checked = !!(z.talen && z.talen[c.dataset.taal]); });
    $('#ecli').value = z.ecli || '';
    $('#ecliAangehaald').checked = !!z.ecliAangehaald;
    $('#rolnummer').value = z.rolnummer || '';
    for (const k of ['datumVan', 'datumTot', 'invoerVan', 'invoerTot', 'basisWetDatum']) $('#' + k).value = z[k] || '';
    $('#basisWetType').value = (z.basisWet && z.basisWet[0]) || '';
    $('#basisWetNr').value = z.basisWetNr || '';
    $('#basisWetArt').value = z.basisWetArt || '';
    $('#wetsartikel').value = z.wetsartikelTekst || '';
    for (const k of ['perPagina', 'limiet', 'sortering', 'richting', 'score']) $('#' + k).value = z[k];
    for (const naam of ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren']) {
      if (widgets[naam]) widgets[naam].zetGekozen(z[naam] || []);
    }
    if (widgets.thesaurus) widgets.thesaurus.zetGekozen(z[t.thesTab] || []);
    tekenThesGekozen();
    tekenSnelknoppen();
    werkPatronenBij();
    werkWetsartikelBij();
    werkSamenvattingenBij();
  }

  // ================================================================ live controle en uitleg

  function werkControleBij(bijVersturen) {
    const z = leesFormulier();
    const c = ZV.controleer(z);
    const regels = [];
    const k = ZV.koppeltekensAfschermen(z.expressie);
    if (k.gewijzigd.length) {
      regels.push(['info', `Woorden met koppelteken worden tussen aanhalingstekens gezet (anders leest Juportal het koppelteken als "mag niet"): ${k.gewijzigd.map((w) => `<code>"${JE.html(w)}"</code>`).join(', ')}`]);
    }
    const d = ZV.datumUitTekst(z.expressie);
    if (d.datum && !z.datumVan && !z.datumTot) {
      regels.push(['info', `De datum <code>${JE.html(d.gevonden)}</code> wordt bij het zoeken naar het datumveld verplaatst (Juportal vindt datums niet in de tekst).`]);
    }
    for (const f of c.fouten) regels.push([bijVersturen ? 'fout' : 'let-op', JE.html(f)]);
    for (const w of c.waarschuwingen) regels.push(['let-op', JE.html(w)]);
    const verstuurd = k.expressie;
    if (z.expressie && verstuurd !== z.expressie) regels.push(['info', `Wordt verstuurd als: <code>${JE.html(verstuurd)}</code>`]);
    // Lege zoekopdracht nog niet als fout tonen zolang de gebruiker niets probeerde.
    const tonen = regels.filter(([soort, tekst]) => bijVersturen || !/minstens één zoekcriterium/.test(tekst));
    $('#controle').innerHTML = tonen.map(([soort, tekst]) => `<p class="${soort}">${tekst}</p>`).join('');
    return c;
  }

  function werkPatronenBij() {
    const e = ZV.ecliPatroon($('#ecli').value);
    const r = ZV.rolnummerPatroon($('#rolnummer').value);
    $('#ecliPatroon').textContent = e || '—';
    $('#rolPatroon').textContent = r || '—';
  }

  function werkWetsartikelBij() {
    const tekst = $('#wetsartikel').value.trim();
    const uitleg = $('#wetUitleg');
    if (!tekst) { uitleg.textContent = ''; return; }
    const w = ZV.wetsartikel(tekst);
    if (!w) { uitleg.textContent = 'Niet herkend. Schrijf bv. "art. 1539 Ger.W." of vul de velden zelf in.'; return; }
    const optie = w.juportal ? ZV.zoekOptie(t.lijsten && t.lijsten.basisWet, w.juportal) : null;
    $('#basisWetArt').value = w.artikel;
    if (optie) $('#basisWetType').value = optie.waarde;
    let html = `Artikel <strong>${JE.html(w.artikel)}</strong>`;
    if (optie) {
      html += ` van <strong>${JE.html(optie.tekst)}</strong> (type in Juportal).`;
    } else if (w.juportal) {
      html += `. Wetboek herkend (${JE.html(w.juportal)}), maar de lijst van Juportal is nog niet geladen of bevat het niet.`;
    } else if (w.rest) {
      html += `. Afkorting "${JE.html(w.rest)}" niet herkend: kies het type hieronder bij "Velden zelf invullen".`;
    } else {
      html += '. Geef ook het wetboek op (bv. Ger.W., WIB 92, W.BTW).';
    }
    html += ` <button type="button" class="link" id="knopArtikelInTekst">Ook in de tekst zoeken</button>`;
    uitleg.innerHTML = html;
  }

  function werkSamenvattingenBij() {
    const z = leesFormulier();
    const zet = (sleutel, tekst) => { const el = $(`[data-samenvatting="${sleutel}"]`); if (el) el.textContent = tekst ? `· ${tekst}` : ''; };
    const talen = Object.entries(z.talen || {}).filter(([, v]) => v).map(([k]) => k).join('/');
    zet('zoekwijze', `${z.modus === 'NATURAL' ? 'natuurlijke taal' : 'exacte woorden'}, ${z.operator === 'OR' ? 'OF' : 'EN'}, ${talen}`);
    zet('ecli', [z.ecli && 'ECLI', z.rolnummer && 'rolnummer', z.ecliAangehaald && 'wie citeert'].filter(Boolean).join(', '));
    const fmt = (iso) => iso ? iso.split('-').reverse().join('/') : '…';
    zet('datum', [(z.datumVan || z.datumTot) && `beslissing ${fmt(z.datumVan)} – ${fmt(z.datumTot)}`,
      (z.invoerVan || z.invoerTot) && `invoer ${fmt(z.invoerVan)} – ${fmt(z.invoerTot)}`].filter(Boolean).join(', '));
    zet('wet', z.basisWetArt || z.basisWet.length ? `art. ${z.basisWetArt || '…'}` : '');
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    zet('thesaurus', thes ? `${thes} gekozen` : '');
    const naam = (lijst, w) => { const it = ((t.lijsten && t.lijsten[lijst]) || []).find((o) => String(o.waarde) === String(w)); return it ? it.tekst : w; };
    const beperk = [];
    if (z.rechtscolleges.length) beperk.push(z.rechtscolleges.length === 1 ? naam('rechtscolleges', z.rechtscolleges[0]) : `${z.rechtscolleges.length} rechtscolleges`);
    if (z.rechtsgebieden.length) beperk.push(z.rechtsgebieden.length === 1 ? naam('rechtsgebieden', z.rechtsgebieden[0]) : `${z.rechtsgebieden.length} rechtsgebieden`);
    if (z.types.length) beperk.push(`${z.types.length} type(s)`);
    if (z.jaren.length) beperk.push(z.jaren.length === 1 ? z.jaren[0] : `${z.jaren.length} jaren`);
    zet('beperken', beperk.join(', '));
    const sort = { SCORE: 'relevantie', CONSULT: 'raadplegingen', DATEDEC: 'datum', DATEPUB: 'publicatie', NOECLI: 'ECLI' }[z.sortering];
    zet('weergave', `${z.perPagina} per keer, ${sort}`);
  }

  // ================================================================ operatorknoppen

  function operator(op) {
    const veld = $('#expressie');
    const { selectionStart: s, selectionEnd: e, value: v } = veld;
    const selectie = v.slice(s, e);
    let nieuw; let cursor;
    const voorvoegsel = { moet: '+', niet: '-', meer: '>', minder: '<', negatief: '~' }[op];
    if (voorvoegsel) {
      if (selectie.trim()) {
        const vervangen = selectie.split(/(\s+)/).map((w) => (w.trim() ? voorvoegsel + w.replace(/^[+\-<>~]/, '') : w)).join('');
        nieuw = v.slice(0, s) + vervangen + v.slice(e); cursor = s + vervangen.length;
      } else {
        // Voorvoegsel voor het woord waarin de cursor staat.
        const begin = v.slice(0, s).search(/\S*$/);
        nieuw = v.slice(0, begin) + voorvoegsel + v.slice(begin).replace(/^[+\-<>~]/, ''); cursor = s + 1;
      }
    } else if (op === 'zin' || op === 'groep') {
      const [l, r] = op === 'zin' ? ['"', '"'] : ['(', ')'];
      nieuw = v.slice(0, s) + l + selectie + r + v.slice(e);
      cursor = selectie ? s + selectie.length + 2 : s + 1;
    } else if (op === 'joker') {
      const eind = s + (v.slice(s).match(/^\S*/) || [''])[0].length;
      nieuw = v.slice(0, eind).replace(/\*$/, '') + '*' + v.slice(eind); cursor = eind + 1;
    }
    veld.value = nieuw;
    veld.focus();
    veld.setSelectionRange(cursor, cursor);
    werkControleBij();
  }

  // ================================================================ zoeken

  async function zoek(opnieuwOphalen) {
    let z = leesFormulier();
    const d = ZV.datumUitTekst(z.expressie);
    if (d.datum && !z.datumVan && !z.datumTot) {
      z.datumVan = z.datumTot = d.datum;
      z.expressie = d.expressie;
      zetFormulier(z);
      toonMelding(`De datum "${d.gevonden}" werd naar het datumveld verplaatst.`, 'ok', 5000);
    }
    t.z = z;
    const c = werkControleBij(true);
    if (c.fouten.length) return;

    const params = ZV.naarJuportal(z);
    delete params.wetsartikelTekst;
    const sleutel = JE.hash(JE.stabielJson(params));

    if (!opnieuwOphalen) {
      const cache = await JE.opslag.cacheLees(sleutel);
      if (cache) {
        t.res = { ...cache.data, sleutel, z, uitCache: true, tijd: cache.tijd };
        resetFilters();
        tekenResultaten();
        JE.opslag.voegToeAanGeschiedenis(z, t.res.totaal);
        return;
      }
    }
    if (!(await heeftToegang())) { vraagToegang(); return; }

    await stopOpdracht();
    t.res = { items: [], totaal: 0, heeftVolgende: false, filters: null, sleutel, z, uitCache: false, tijd: Date.now() };
    resetFilters();
    tekenResultaten();
    startStatus('Juportal-zoekformulier openen…');
    let antw;
    try {
      antw = await api.runtime.sendMessage({ type: 'je:zoek', params });
    } catch (e) {
      antw = { fout: e.message };
    }
    if (!antw || antw.fout) {
      stopStatus();
      toonMelding('De zoekopdracht kon niet starten: ' + (antw ? antw.fout : 'geen antwoord'), 'fout');
      return;
    }
    t.opdracht = { id: antw.opdrachtId, start: Date.now(), z, params, sleutel };
  }

  async function laadMeer() {
    if (t.opdracht && t.res && t.res.heeftVolgende && !t.res.uitCache) {
      startStatus('Volgende resultaten ophalen bij Juportal…');
      const antw = await api.runtime.sendMessage({ type: 'je:volgende', opdrachtId: t.opdracht.id });
      if (antw && antw.fout) {
        stopStatus();
        toonMelding(antw.fout, 'fout');
      }
      return;
    }
    // Resultaten uit de tijdelijke opslag: Juportal kent die sessie niet meer → opnieuw zoeken.
    toonMelding('Om meer resultaten te laden wordt de zoekopdracht opnieuw uitgevoerd. Klik daarna nog eens op "Meer resultaten laden".', 'info', 7000);
    const vorige = t.res ? t.res.items : [];
    await zoek(true);
    if (t.res) t.res.vorige = vorige;
  }

  async function stopOpdracht() {
    if (t.opdracht) {
      try { await api.runtime.sendMessage({ type: 'je:stop', opdrachtId: t.opdracht.id }); } catch (e) { /* niets */ }
      t.opdracht = null;
    }
    stopStatus();
  }

  api.runtime.onMessage.addListener((b) => {
    if (!b || b.doel !== 'zoekscherm' || !t.opdracht || b.opdrachtId !== t.opdracht.id) return false;
    if (b.type === 'je:voortgang') {
      if (b.stap === 'verstuurd') zetStatusTekst('Zoekopdracht verstuurd. Wachten op Juportal (meestal 15–25 seconden)…');
      if (b.stap === 'captcha') {
        zetStatusTekst('Juportal vraagt een controle.');
        $('#knopToonTab').hidden = false;
        toonMelding('Juportal vraagt een controle (captcha). Het Juportal-tabblad werd geopend: vul de controle daar zelf in en klik op Zoeken. De resultaten verschijnen daarna hier.', 'let-op');
      }
    } else if (b.type === 'je:resultaten') {
      ontvangResultaten(b.data, b.duur);
    } else if (b.type === 'je:fout') {
      stopStatus();
      const extra = b.code === 'gewijzigd' ? ' De andere functies van de extensie blijven werken.' : '';
      toonMelding((b.melding || 'Er liep iets mis bij Juportal.') + extra, 'fout');
      t.opdracht = null;
    }
    return false;
  });

  function ontvangResultaten(data, duur) {
    stopStatus();
    if (!t.res) return;
    const gezien = new Set(t.res.items.map((r) => r.ecli));
    const vorige = t.res.vorige || [];
    for (const r of data.resultaten) if (!gezien.has(r.ecli)) { t.res.items.push(r); gezien.add(r.ecli); }
    // Na "opnieuw uitvoeren om meer te laden": eerder geladen resultaten behouden.
    for (const r of vorige) if (!gezien.has(r.ecli)) { t.res.items.push(r); gezien.add(r.ecli); }
    delete t.res.vorige;
    t.res.totaal = data.totaal || t.res.items.length;
    t.res.heeftVolgende = data.heeftVolgende;
    t.res.filters = data.filters;
    t.res.duur = duur;
    t.res.tijd = Date.now();
    if (!data.heeftVolgende) t.opdracht = null;
    tekenResultaten();
    const bewaar = { items: t.res.items, totaal: t.res.totaal, heeftVolgende: t.res.heeftVolgende, filters: t.res.filters };
    JE.opslag.cacheSchrijf(t.res.sleutel, bewaar, (t.inst.cacheUren || 24) * 3600 * 1000);
    JE.opslag.voegToeAanGeschiedenis(t.res.z, t.res.totaal);
  }

  // ================================================================ status / voortgang

  function startStatus(tekst) {
    const s = $('#status');
    s.hidden = false;
    $('#knopToonTab').hidden = true;
    zetStatusTekst(tekst);
    const begin = Date.now();
    clearInterval(t.statusTimer);
    const werkBij = () => {
      const sec = Math.round((Date.now() - begin) / 1000);
      $('#statusTijd').textContent = `${sec} s`;
      $('#statusBalk').style.width = `${Math.min(95, (sec / 25) * 90)}%`;
    };
    werkBij();
    t.statusTimer = setInterval(werkBij, 1000);
    $('#knopZoeken').disabled = true;
    $('#knopMeer').disabled = true;
  }
  function zetStatusTekst(tekst) { $('#statusTekst').textContent = tekst; }
  function stopStatus() {
    clearInterval(t.statusTimer);
    $('#status').hidden = true;
    $('#knopZoeken').disabled = false;
    $('#knopMeer').disabled = false;
  }

  // ================================================================ resultaten tonen

  function resetFilters() {
    t.filter = { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set() };
    t.open = new Set();
  }

  function soortVan(r) {
    if (r.hofCode !== 'CASS') return '';
    const m = /^([CPFSD])\./.exec(r.rolnummer || '');
    return m ? m[1] : '';
  }
  function typeNaam(r) {
    const tp = JE.patronen.ecliType[r.type];
    return tp ? tp.NL : (r.type || '?');
  }
  function jaarVan(r) { return (r.datum || '').slice(0, 4) || r.jaar || '?'; }

  function zichtbareItems() {
    const verborgen = new Set(t.inst.verborgenRechtscolleges || []);
    const f = t.filter;
    let items = t.res.items.filter((r) => !verborgen.has(r.rechtscollege) &&
      (!f.hof.size || f.hof.has(r.rechtscollege)) &&
      (!f.type.size || f.type.has(typeNaam(r))) &&
      (!f.soort.size || f.soort.has(soortVan(r))) &&
      (!f.jaar.size || f.jaar.has(jaarVan(r))));
    const s = t.sorteren;
    if (s !== 'juportal') {
      items = items.slice().sort((a, b) => {
        if (s === 'datum-af') return (b.datum || '').localeCompare(a.datum || '');
        if (s === 'datum-op') return (a.datum || '').localeCompare(b.datum || '');
        if (s === 'raadpl') return (b.raadplegingen || 0) - (a.raadplegingen || 0);
        if (s === 'ecli') return a.ecli.localeCompare(b.ecli);
        return 0;
      });
    }
    return items;
  }

  function tel(items, sleutelFn) {
    const m = new Map();
    for (const r of items) { const k = sleutelFn(r); m.set(k, (m.get(k) || 0) + 1); }
    return [...m.entries()];
  }

  function filterKnoppen(houder, label, soort, telling, naamFn) {
    if (!telling.length) { $(houder).innerHTML = ''; return; }
    $(houder).innerHTML = `<span>${label}</span>` + telling.map(([k, n]) =>
      `<button type="button" data-filter="${soort}" data-waarde="${JE.html(k)}" aria-pressed="${t.filter[soort].has(k)}">${JE.html(naamFn ? naamFn(k) : k)} <span class="badge">${n}</span></button>`).join('');
  }

  function tekenResultaten() {
    const r = t.res;
    $('#leeg').hidden = !!r;
    $('#resultatenKop').hidden = !r;
    if (!r) { $('#lijst').innerHTML = ''; return; }
    const verborgen = new Set(t.inst.verborgenRechtscolleges || []);
    const basis = r.items.filter((x) => !verborgen.has(x.rechtscollege));
    const items = zichtbareItems();

    const geladen = r.items.length;
    $('#resTitel').textContent = geladen || r.totaal
      ? `${r.totaal.toLocaleString('nl-BE')} resultaten · ${geladen} geladen${items.length !== geladen ? ` · ${items.length} getoond` : ''}`
      : (t.opdracht ? 'Bezig met zoeken…' : 'Geen resultaten');
    const bron = $('#resBron');
    if (r.uitCache) {
      const tijd = new Date(r.tijd).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' });
      bron.innerHTML = `Uit de tijdelijke opslag (opgehaald ${JE.html(tijd)}). <button type="button" class="link" id="knopOpnieuw">Opnieuw ophalen bij Juportal</button>`;
    } else {
      bron.textContent = r.duur ? `Opgehaald bij Juportal in ${Math.round(r.duur / 1000)} s.` : '';
    }

    filterKnoppen('#filtersRechtscollege', 'Rechtscollege', 'hof', tel(basis, (x) => x.rechtscollege || '?').sort((a, b) => b[1] - a[1]));
    filterKnoppen('#filtersType', 'Type', 'type', tel(basis, typeNaam).sort((a, b) => b[1] - a[1]));
    const soorten = tel(basis.filter((x) => soortVan(x)), soortVan).sort();
    filterKnoppen('#filtersSoort', 'Cassatiezaken', 'soort', soorten, (k) => `${k} – ${JE.patronen.cassatieSoort[k].NL}`);
    filterKnoppen('#filtersJaar', 'Jaar', 'jaar', tel(basis, jaarVan).sort((a, b) => b[0].localeCompare(a[0])));
    const vb = [...verborgen].filter((h) => r.items.some((x) => x.rechtscollege === h));
    $('#filtersVerborgen').innerHTML = vb.length
      ? '<span>Verborgen</span>' + vb.map((h) => `<span class="chip uit">${JE.html(h)}<button type="button" data-toon-hof="${JE.html(h)}" title="Opnieuw tonen" aria-label="Opnieuw tonen">↺</button></span>`).join('')
      : '';
    const jf = r.filters && r.filters.rechtsgebieden;
    $('#filtersJuportal').textContent = jf && jf.length
      ? `Rechtsgebied volgens Juportal (alle ${r.totaal} resultaten): ` + jf.map((x) => `${x.tekst} ${x.aantal}`).join(' · ') + '. Beperken op rechtsgebied kan in de zoekopdracht (Beperken).'
      : '';

    const termen = ZV.zoektermen(r.z.expressie);
    $('#lijst').innerHTML = items.map((x) => tekenItem(x, termen)).join('') ||
      (geladen ? '<p class="paneel zacht">Geen resultaten met deze filters.</p>' : '');
    $('#knopMeer').hidden = !r.heeftVolgende;
    $('#knopMeer').textContent = r.uitCache ? 'Meer resultaten laden (zoekopdracht wordt opnieuw uitgevoerd)' : 'Meer resultaten laden';
  }

  function markeer(tekst, termen) {
    let html = JE.html(tekst);
    for (const term of termen) {
      const bron = JE.html(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*$/, '[\\p{L}\\p{N}]*');
      try {
        html = html.replace(new RegExp(`(?<![\\p{L}])(${bron})`, 'giu'), '<mark>$1</mark>');
      } catch (e) { /* ongeldig patroon: niet markeren */ }
    }
    return html;
  }

  function tekenItem(r, termen) {
    const soort = soortVan(r);
    const eerste = r.fiches.find((f) => f.tekst) || null;
    const trefwoord = !eerste && r.fiches.length && r.fiches[0].trefwoorden[0];
    const open = t.open.has(r.ecli);
    const datum = r.datum ? JE.isoNaarTekst(r.datum, 'NL') : r.datumTekst;
    const pdf = r.hofCode === 'CASS' ? `<a href="${JE.html(JE.juportal.pdfUrl(r.ecli, r.taal))}" target="_blank" rel="noopener" title="Pdf van Juportal">Pdf</a>` : '';
    const details = open ? `<div class="r-details">${r.fiches.map((f) => tekenFiche(f, termen)).join('') || '<p class="zacht">Geen fiches.</p>'}</div>` : '';
    return `<article class="resultaat${soort ? ' soort-' + soort : ''}" data-ecli="${JE.html(r.ecli)}">
      <div class="r-kop">
        <span class="r-hof">${JE.html(r.rechtscollege || r.hofCode)}</span>
        <span>${JE.html(datum)}</span>
        ${r.rolnummer ? `<span class="r-rol">${JE.html(r.rolnummer)}</span>` : ''}
        <span class="r-type">${JE.html(typeNaam(r))}${soort ? ' · ' + soort : ''}</span>
        ${r.beschikbaar ? '' : '<span class="niet-beschikbaar">tekst nog niet beschikbaar</span>'}
        ${r.raadplegingen != null ? `<span class="r-raadpl" title="aantal raadplegingen op Juportal">${r.raadplegingen.toLocaleString('nl-BE')} raadplegingen</span>` : ''}
      </div>
      ${eerste ? `<p class="r-fiche">${markeer(eerste.tekst, termen)}</p>` : trefwoord ? `<p class="r-geenfiche">${markeer(trefwoord, termen)}</p>` : '<p class="r-geenfiche">Geen fiche.</p>'}
      <div class="r-acties">
        <a href="${JE.html(r.url)}" target="_blank" rel="noopener">Openen op Juportal</a>
        <button type="button" data-actie="kopieer" title="Referentie met hyperlink kopiëren">Referentie kopiëren</button>
        ${pdf}
        ${r.fiches.length ? `<button type="button" data-actie="open" aria-expanded="${open}">${open ? 'Fiches verbergen' : `Alle fiches (${r.fiches.length})`}</button>` : ''}
        <button type="button" data-actie="verberg" title="Alle resultaten van dit rechtscollege verbergen (keuze wordt bewaard)">Verberg ${JE.html(r.rechtscollege || 'rechtscollege')}</button>
      </div>
      ${details}
      <div class="r-ecli">${JE.html(r.ecli)}</div>
    </article>`;
  }

  function tekenFiche(f, termen) {
    const tw = f.trefwoorden.map((x) => `<span>${markeer(x, termen)}</span>`).join('') +
      f.vrijeWoorden.map((x) => `<span class="vrij">${markeer(x, termen)}</span>`).join('');
    return `<div class="fiche">${f.nr ? `<h4>Fiche ${f.nr}</h4>` : ''}${f.tekst ? `<p>${markeer(f.tekst, termen)}</p>` : ''}${tw ? `<div class="trefwoorden">${tw}</div>` : ''}</div>`;
  }

  async function verbergHof(naam, verbergen) {
    const set = new Set(t.inst.verborgenRechtscolleges || []);
    if (verbergen) set.add(naam); else set.delete(naam);
    t.inst.verborgenRechtscolleges = [...set];
    t.filter.hof.delete(naam);
    await JE.opslag.bewaarInstellingen({ verborgenRechtscolleges: [...set] });
    tekenResultaten();
  }

  // ================================================================ bewaren, geschiedenis, links

  function linkVoor(z) {
    const schoon = { ...z }; delete schoon.wetsartikelTekst;
    return api.runtime.getURL('src/pages/zoeken.html') + '#z=' + encodeURIComponent(JSON.stringify(schoon));
  }
  function leesLink() {
    const m = /^#z=(.+)$/.exec(location.hash);
    if (!m) return null;
    try { return JSON.parse(decodeURIComponent(m[1])); } catch (e) { return null; }
  }
  function korteBeschrijving(z) {
    const delen = [];
    if (z.expressie) delen.push(`"${z.expressie}"`);
    if (z.ecli) delen.push('ECLI ' + z.ecli);
    if (z.rolnummer) delen.push('rolnr. ' + z.rolnummer);
    if (z.datumVan || z.datumTot) delen.push(`datum ${z.datumVan || '…'} – ${z.datumTot || '…'}`);
    if (z.basisWetArt) delen.push('art. ' + z.basisWetArt);
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    if (thes) delen.push(`${thes} trefwoord(en)`);
    if ((z.rechtscolleges || []).length) delen.push(`${z.rechtscolleges.length} rechtscollege(s)`);
    return delen.join(' · ') || '(lege zoekopdracht)';
  }

  async function openBewaard() {
    const bewaard = await JE.opslag.lees('bewaard', []);
    const gesch = await JE.opslag.lees('geschiedenis', []);
    const datum = (ms) => new Date(ms).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' });
    $('#lijstBewaard').innerHTML = bewaard.length ? bewaard.map((b) => `<li>
        <span class="wat"><strong>${JE.html(b.naam)}</strong><small>${JE.html(korteBeschrijving(b.z))}</small></span>
        <button type="button" class="klein" data-laad-bewaard="${b.sleutel}">Laden</button>
        <button type="button" class="klein" data-link-bewaard="${b.sleutel}" title="Link naar deze zoekopdracht kopiëren">Link</button>
        <button type="button" class="klein" data-weg-bewaard="${b.sleutel}" aria-label="Verwijderen">×</button></li>`).join('')
      : '<li class="zacht">Nog niets bewaard. Gebruik "Zoekopdracht bewaren" onderaan het zoekformulier.</li>';
    $('#lijstGeschiedenis').innerHTML = gesch.length ? gesch.map((g) => `<li>
        <span class="wat">${JE.html(korteBeschrijving(g.z))}<small>${datum(g.tijd)}${g.totaal != null ? ` · ${g.totaal} resultaten` : ''}</small></span>
        <button type="button" class="klein" data-laad-gesch="${g.sleutel}">Laden</button></li>`).join('')
      : '<li class="zacht">Nog geen zoekopdrachten.</li>';
    $('#dlgBewaard').showModal();
  }

  async function laadZoekopdracht(z) {
    t.z = { ...ZV.leeg(), ...z };
    zetFormulier(t.z);
    $('#dlgBewaard').close();
    werkControleBij();
    toonMelding('Zoekopdracht geladen. Klik op Zoeken (resultaten die nog in de tijdelijke opslag zitten, verschijnen meteen).', 'ok', 5000);
  }

  // ================================================================ meldingen

  function toonMelding(tekst, soort, duurMs) {
    const m = $('#melding');
    m.className = 'melding ' + (soort === 'info' ? '' : soort || '');
    m.textContent = tekst;
    m.hidden = !tekst && soort !== 'let-op';
    clearTimeout(t.meldingTimer);
    if (duurMs) t.meldingTimer = setTimeout(verbergMelding, duurMs);
  }
  function verbergMelding() { $('#melding').hidden = true; }

  // ================================================================ gebeurtenissen

  function koppelGebeurtenissen() {
    $('#zoekForm').addEventListener('submit', (e) => { e.preventDefault(); zoek(false); });
    $('#zoekForm').addEventListener('input', (e) => {
      if (e.target.closest('.keuzelijst')) return;
      if (e.target.id === 'ecli' || e.target.id === 'rolnummer') werkPatronenBij();
      if (e.target.id === 'wetsartikel') werkWetsartikelBij();
      werkControleBij();
      werkSamenvattingenBij();
    });
    $('#zoekForm').addEventListener('change', (e) => {
      if (e.target.closest('.keuzelijst')) return;
      werkSamenvattingenBij();
      werkControleBij();
    });
    // Enter in een gewoon tekstveld = zoeken (zoals in de zoekbalk).
    $('#zoekForm').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('input[type="text"], input[type="date"]')) { e.preventDefault(); zoek(false); }
    });

    $$('.operatoren button').forEach((b) => b.addEventListener('click', () => operator(b.dataset.op)));
    $$('[data-thes]').forEach((b) => b.addEventListener('click', () => { t.thesTab = b.dataset.thes; toonThesaurus(); }));

    document.addEventListener('click', async (e) => {
      const el = e.target.closest('button, a');
      if (!el) return;
      const d = el.dataset;
      if (d.wegThes) {
        t.z[d.wegThes] = (t.z[d.wegThes] || []).filter((w) => String(w) !== d.waarde);
        if (d.wegThes === t.thesTab) widgets.thesaurus.zetGekozen(t.z[t.thesTab]);
        naWijzigingLijsten();
      } else if (d.snel) {
        const set = new Set(t.z.rechtscolleges || []);
        if (set.has(d.snel)) set.delete(d.snel); else set.add(d.snel);
        t.z.rechtscolleges = [...set];
        widgets.rechtscolleges.zetGekozen(t.z.rechtscolleges);
        naWijzigingLijsten();
      } else if (el.id === 'knopArtikelInTekst') {
        const w = ZV.wetsartikel($('#wetsartikel').value);
        if (w) {
          const exp = $('#expressie');
          exp.value = (exp.value + ` "artikel ${w.artikel}"`).trim();
          werkControleBij();
          toonMelding(`"artikel ${w.artikel}" werd aan de zoekterm toegevoegd. Probeer eventueel ook "art. ${w.artikel}".`, 'ok', 6000);
        }
      } else if (d.filter) {
        const set = t.filter[d.filter];
        if (set.has(d.waarde)) set.delete(d.waarde); else set.add(d.waarde);
        tekenResultaten();
      } else if (d.toonHof) {
        verbergHof(d.toonHof, false);
      } else if (el.id === 'knopOpnieuw') {
        zoek(true);
      } else if (d.actie) {
        const art = el.closest('.resultaat');
        const r = t.res && t.res.items.find((x) => x.ecli === art.dataset.ecli);
        if (!r) return;
        if (d.actie === 'open') {
          if (t.open.has(r.ecli)) t.open.delete(r.ecli); else t.open.add(r.ecli);
          tekenResultaten();
        } else if (d.actie === 'verberg') {
          verbergHof(r.rechtscollege, true);
          toonMelding(`"${r.rechtscollege}" wordt verborgen. Bovenaan bij "Verborgen" kan je het opnieuw tonen.`, 'ok', 5000);
        } else if (d.actie === 'kopieer') {
          const tekst = JE.citaat.maak(r, { sjabloon: t.inst.citeerSjabloon, afkortingen: t.inst.afkortingen, taal: 'NL' });
          try {
            await JE.citaat.kopieer(tekst, JE.juportal.beslissingUrl(r.ecli, r.taal));
            toonMelding(`Gekopieerd: ${tekst}`, 'ok', 4000);
          } catch (err) {
            toonMelding('Kopiëren lukte niet: ' + err.message, 'fout');
          }
        }
      } else if (d.laadBewaard || d.linkBewaard || d.wegBewaard) {
        const lijst = await JE.opslag.lees('bewaard', []);
        const b = lijst.find((x) => x.sleutel === (d.laadBewaard || d.linkBewaard || d.wegBewaard));
        if (!b) return;
        if (d.laadBewaard) laadZoekopdracht(b.z);
        else if (d.linkBewaard) {
          await navigator.clipboard.writeText(linkVoor(b.z));
          el.textContent = 'Gekopieerd';
        } else { await JE.opslag.verwijderBewaard(b.sleutel); openBewaard(); }
      } else if (d.laadGesch) {
        const lijst = await JE.opslag.lees('geschiedenis', []);
        const g = lijst.find((x) => x.sleutel === d.laadGesch);
        if (g) laadZoekopdracht(g.z);
      }
    });

    $('#lokaalSorteren').addEventListener('change', (e) => { t.sorteren = e.target.value; tekenResultaten(); });
    $('#knopMeer').addEventListener('click', laadMeer);
    $('#knopAnnuleer').addEventListener('click', async () => { await stopOpdracht(); if (t.res && !t.res.items.length) { t.res = null; tekenResultaten(); } });
    $('#knopToonTab').addEventListener('click', () => t.opdracht && api.runtime.sendMessage({ type: 'je:toonTab', opdrachtId: t.opdracht.id }));

    $('#knopWissen').addEventListener('click', () => {
      const z = leesFormulier();
      const leeg = ZV.leeg();
      for (const k of ['expressie', 'ecli', 'ecliAangehaald', 'rolnummer', 'datumVan', 'datumTot', 'invoerVan', 'invoerTot',
        'thesCas1', 'thesCas', 'thesUtu1', 'thesUtu', 'basisWet', 'basisWetDatum', 'basisWetNr', 'basisWetArt']) z[k] = leeg[k];
      z.wetsartikelTekst = '';
      t.z = z;
      zetFormulier(z);
      werkControleBij();
      $('#expressie').focus();
    });
    $('#knopStandaard').addEventListener('click', () => {
      const z = leesFormulier();
      const std = standaardZoekopdracht();
      for (const k of ['modus', 'operator', 'zoekIn', 'talen', 'rechtscolleges', 'rechtsgebieden', 'types', 'jaren',
        'perPagina', 'limiet', 'sortering', 'richting', 'score']) z[k] = Array.isArray(std[k]) ? [...std[k]] : (typeof std[k] === 'object' ? { ...std[k] } : std[k]);
      t.z = z;
      zetFormulier(z);
      toonMelding('Standaardinstellingen hersteld (je zoektermen bleven staan).', 'ok', 4000);
    });
    $('#knopAlsStandaard').addEventListener('click', async () => {
      const z = leesFormulier();
      const std = {};
      for (const k of ['modus', 'operator', 'zoekIn', 'talen', 'rechtscolleges', 'rechtsgebieden', 'types',
        'perPagina', 'limiet', 'sortering', 'richting', 'score']) std[k] = z[k];
      t.inst.standaardZoekopdracht = std;
      await JE.opslag.bewaarInstellingen({ standaardZoekopdracht: std });
      toonMelding('Bewaard als standaard: zoekwijze, plaats, talen, rechtscolleges, rechtsgebieden, types en weergave.', 'ok', 5000);
    });
    $('#knopBewaar').addEventListener('click', async () => {
      const z = leesFormulier();
      const naam = prompt('Naam voor deze zoekopdracht:', z.expressie || korteBeschrijving(z));
      if (!naam) return;
      await JE.opslag.bewaarZoekopdracht(naam, z);
      toonMelding(`Bewaard als "${naam}". Terug te vinden via "Bewaard en geschiedenis".`, 'ok', 5000);
    });
    $('#knopBewaardOpenen').addEventListener('click', openBewaard);
    window.addEventListener('hashchange', () => { const z = leesLink(); if (z) laadZoekopdracht(z); });
  }

  start().catch((e) => toonMelding('Er liep iets mis bij het starten: ' + e.message, 'fout'));
})();
