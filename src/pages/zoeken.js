// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — eigen zoekscherm
 *
 * Verstuurt NOOIT zelf een zoekopdracht zonder klik van de gebruiker op "Zoeken"
 * (of Enter). Het eigenlijke versturen gebeurt door het echte Juportal-formulier in een
 * achtergrondtabblad (zie src/background/achtergrond.js).
 *
 * Vormgeving en gebruiksgemak: zie FUNCTIES.md, sectie K. Eenvoud eerst: zoekbalk en
 * snelfilters zichtbaar, de rest ingeklapt. Automatische aanpassingen als labels met ×.
 */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const api = JE.api;
  const ZV = JE.zoekvraag;
  const t = (k, v) => JE.t(k, v);
  const el = JE.el; // veilige DOM-opbouw, nooit innerHTML (CLAUDE.md, regel 18)
  const JUPORTAL_ORIGINS = JE.juportal.domeinen.map((d) => `https://${d}/*`);
  const LIJSTEN_GELDIG_MS = 7 * 24 * 3600 * 1000;
  const RECHTSGEBIED_BELASTING = '09'; // waarde in de Juportal-lijst (vastgesteld 26-11-2026)

  /** Toestand van de pagina. */
  const s = {
    inst: null,
    lijsten: null,
    z: ZV.leeg(),
    thesTab: 'thesCas1',
    opdracht: null,
    res: null,
    filter: { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set(), via: new Set(), taal: new Set() },
    talenBekend: {}, // ECLI → beschikbare talen, gekend van eerder geopende beslissingen (B 147)
    sorteren: 'juportal',
    fichesStand: new Map(),
    actief: -1, // index van het resultaat met de toetsenbordfocus
  };
  const widgets = {};

  // ================================================================ start

  async function start() {
    JE.opslag.opruimen().catch(() => {}); // verlopen tijdelijke opslag en oude geschiedenis wissen
    s.inst = await JE.opslag.instellingen();
    JE.zetTaal(s.inst.taal);
    JE.pasThemaToe(s.inst.thema);
    await laadTalenBekend();
    JE.vertaalPagina(document);
    if (JE.taal === 'FR') {
      // Voorbeelden om aan te klikken, in het Frans.
      const fr = [['wet', 'art. 49 CIR 92'], ['tekst', 'saisie-arrêt'], ['rol', 'C.19.0550.F'], ['tekst', '"avantages anormaux ou bénévoles"']];
      $$('[data-voorbeeld]').forEach((b, i) => { if (fr[i]) { [b.dataset.voorbeeld, b.dataset.waarde] = fr[i]; b.textContent = fr[i][1]; } });
    }
    s.z = standaardZoekopdracht();
    bouwWidgets();
    zetFormulier(s.z);
    koppelGebeurtenissen();
    const uitLink = leesLink();
    if (uitLink) {
      s.z = ZV.schoonZoekopdracht(uitLink);
      zetFormulier(s.z);
      if (s.z.wetsartikelTekst || (s.z.basisWet || []).length) $('#secWet').open = true;
      if (s.z.ecli || s.z.rolnummer) $('#secEcli').open = true;
      toonMelding(t('m.linkGeladen'), 'ok', { duur: 6000 });
    }
    werkAllesBij();
    $('#expressie').focus();
    await laadLijsten();
    if (!s.inst.rondleidingGezien) startRondleiding();
  }

  function standaardZoekopdracht() {
    return ZV.schoonZoekopdracht({ ...ZV.leeg(), ...(s.inst.standaardZoekopdracht || {}) });
  }

  // ================================================================ keuzelijsten van Juportal

  async function heeftToegang() {
    if (!api.permissions || !api.permissions.contains) return true;
    try { return await api.permissions.contains({ origins: JUPORTAL_ORIGINS }); } catch (e) { return true; }
  }

  function vraagToegang() {
    toonMelding(t('m.toegang'), 'let-op', {
      knop: t('m.toegangKnop'),
      bijKnop: async () => {
        if (await api.permissions.request({ origins: JUPORTAL_ORIGINS })) { verbergMelding(); laadLijsten(); }
      },
    });
  }

  async function laadLijsten(forceer) {
    const opgeslagen = await JE.opslag.lees('lijsten', null);
    if (opgeslagen && !forceer && Date.now() - opgeslagen.tijd < LIJSTEN_GELDIG_MS) {
      s.lijsten = opgeslagen.data;
      toonLijsten();
      return;
    }
    if (!(await heeftToegang())) {
      if (opgeslagen) { s.lijsten = opgeslagen.data; toonLijsten(); }
      vraagToegang();
      return;
    }
    try {
      toonMelding(t('m.lijstenLaden'), 'info');
      const r = await fetch(JE.juportal.formulierUrl('NL'), { credentials: 'include' });
      if (!r.ok) throw new Error(t('m.httpCode', { code: r.status }));
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const data = JE.juportal.leesKeuzelijsten(doc);
      await JE.opslag.schrijf('lijsten', { tijd: Date.now(), data });
      s.lijsten = data;
      verbergMelding();
      toonLijsten();
    } catch (e) {
      if (opgeslagen) { s.lijsten = opgeslagen.data; toonLijsten(); }
      const gewijzigd = e instanceof JE.JuportalGewijzigd;
      toonMelding(gewijzigd ? t('m.gewijzigd', { functie: t('functie.lijsten') }) : t('m.lijstenFout'), 'let-op', {
        oplossing: gewijzigd ? t('m.gewijzigdOplossing') : t('m.lijstenOplossing'),
        knop: t('m.opnieuw'), bijKnop: () => laadLijsten(true),
      });
    }
  }

  function bouwWidgets() {
    const maak = (houder, naam, opties) => {
      widgets[naam] = new JE.Keuzelijst($(houder), {
        naam, items: [], gekozen: new Set(s.z[naam] || []),
        bijWijziging: () => { s.z[naam] = [...widgets[naam].gekozen]; werkAllesBij(); },
        plaatshouder: t('kl.filter'),
        ...opties,
      });
    };
    maak('#lijstRechtscolleges', 'rechtscolleges', {
      zoekveld: false, favorieten: new Set(s.inst.favorieteRechtscolleges), bijFavoriet: wisselFavoriet,
    });
    maak('#lijstRechtsgebieden', 'rechtsgebieden', { zoekveld: false });
    maak('#lijstTypes', 'types', { zoekveld: false });
    maak('#lijstJaren', 'jaren', { plaatshouder: t('kl.jaar') });
    widgets.wetboeken = new JE.WetboekLijst($('#wetboekLijst'), {
      items: [], gekozen: new Set(s.z.basisWet || []), favorieten: favorieteWetten(),
      bijWijziging: () => { s.z.basisWet = [...widgets.wetboeken.gekozen]; werkAllesBij(); },
      bijFavoriet: wisselFavorietWet,
    });
    widgets.thesaurus = new JE.Keuzelijst($('#thesLijst'), {
      naam: 'thesaurus', items: [], gekozen: new Set(s.z[s.thesTab] || []),
      plaatshouder: t('kl.trefwoord'),
      bijWijziging: () => { s.z[s.thesTab] = [...widgets.thesaurus.gekozen]; werkAllesBij(); },
    });
  }

  function toonLijsten() {
    const l = s.lijsten || {};
    widgets.rechtscolleges.zetItems(l.rechtscolleges || []);
    widgets.rechtsgebieden.zetItems(l.rechtsgebieden || []);
    widgets.types.zetItems(l.types || []);
    widgets.jaren.zetItems(l.jaren || []);
    toonThesaurus();
    widgets.wetboeken.zetItems(l.basisWet || []);
    widgets.wetboeken.zetGekozen(s.z.basisWet || []);
    werkWetsartikelBij();
    werkAllesBij();
  }

  function toonThesaurus() {
    $$('[data-thes]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.thes === s.thesTab)));
    widgets.thesaurus.o.naam = s.thesTab;
    widgets.thesaurus.zetItems((s.lijsten && s.lijsten[s.thesTab]) || []);
    widgets.thesaurus.zetGekozen(s.z[s.thesTab] || []);
  }

  function naamInLijst(lijst, w) {
    const it = ((s.lijsten && s.lijsten[lijst]) || []).find((o) => String(o.waarde) === String(w));
    return it ? it.tekst : String(w);
  }

  /** Label (chip) met een knop: × om weg te halen of ↺ om terug te zetten. Veilige DOM-opbouw. */
  function chip(tekst, data, knopLabel, opties) {
    const o = opties || {};
    return el('span', { klasse: o.uit ? 'chip uit' : 'chip', titel: o.titel },
      tekst,
      data ? el('button', { type: 'button', data, 'aria-label': knopLabel, titel: knopLabel }, o.terug ? '↺' : '×') : null);
  }

  function tekenThesGekozen() {
    const namen = { thesCas1: 'CAS', thesCas: 'CAS', thesUtu1: 'UTU', thesUtu: 'UTU' };
    const chips = [];
    for (const k of Object.keys(namen)) {
      for (const w of s.z[k] || []) {
        chips.push(chip(`${namen[k]}: ${naamInLijst(k, w)}`, { wegThes: k, waarde: w }, t('weghalen')));
      }
    }
    JE.vervang($('#thesGekozen'), chips);
    const enkelCass = (s.z.rechtscolleges || []).length === 1 && s.z.rechtscolleges[0] === '1';
    const utu = (s.z.thesUtu1 || []).length + (s.z.thesUtu || []).length;
    const advies = $('#thesAdvies');
    const waarschuw = enkelCass && utu > 0;
    advies.className = waarschuw ? 'melding let-op klein' : 'hint';
    advies.textContent = waarschuw ? t('thes.adviesFout') : t('thes.advies');
  }

  /** Snelfilters onder de zoekbalk: favoriete rechtscolleges + Belastingrecht. */
  function tekenSnelknoppen() {
    const knoppen = [];
    for (const w of s.inst.favorieteRechtscolleges || []) {
      const aan = (s.z.rechtscolleges || []).includes(String(w));
      knoppen.push(el('button', { type: 'button', data: { snelRc: w }, 'aria-pressed': String(aan) }, naamInLijst('rechtscolleges', w)));
    }
    if (!s.lijsten || (s.lijsten.rechtsgebieden || []).some((o) => o.waarde === RECHTSGEBIED_BELASTING)) {
      const aan = (s.z.rechtsgebieden || []).includes(RECHTSGEBIED_BELASTING);
      knoppen.push(el('button', { type: 'button', data: { snelRg: RECHTSGEBIED_BELASTING }, 'aria-pressed': String(aan) }, t('snel.belasting')));
    }
    JE.vervang($('#snelknoppen'), knoppen);
  }

  function favorieteWetten() {
    return new Set(s.inst.favorieteWetten || JE.wetboeken.favorietenStandaard);
  }
  async function wisselFavorietWet(label) {
    const fav = favorieteWetten();
    if (fav.has(label)) fav.delete(label); else fav.add(label);
    s.inst.favorieteWetten = [...fav];
    widgets.wetboeken.o.favorieten = fav;
    widgets.wetboeken.teken();
    await JE.opslag.bewaarInstellingen({ favorieteWetten: [...fav] });
  }

  /** Juportal-labels van de gekozen wetboeken (voor het vangnet en de labels). */
  function gekozenWetten(z) {
    const lijst = (s.lijsten && s.lijsten.basisWet) || [];
    return (z.basisWet || []).map((w) => lijst.find((o) => String(o.waarde) === String(w))).filter(Boolean);
  }

  /** Velden alleen tonen als ze nodig zijn (punt 119), gekozen wetboeken als chips, oud/nieuw BW (122). */
  function werkWetVeldenBij(z) {
    const items = gekozenWetten(z);
    const datum = items.some((it) => JE.wetboeken.vraagtDatum(it));
    const nummer = items.some((it) => JE.wetboeken.vraagtNummer(it));
    $('#wetDatumVelden').hidden = !datum && !z.basisWetDatum && !z.basisWetNr;
    $('#wetNrVeld').hidden = !nummer && !z.basisWetNr;
    JE.vervang($('#wetGekozen'), items.map((it) => chip(JE.wetboeken.leesbaar(it.tekst), { wegWet: it.waarde }, `${t('weghalen')}: ${it.tekst}`)));
    // Oud en nieuw recht: voorstel om het andere wetboek mee te nemen.
    const labels = items.map((it) => it.tekst);
    let voorstel = null;
    for (const paar of JE.wetboeken.oudNieuw) {
      const [heeft, mist] = labels.includes(paar[0]) && !labels.includes(paar[1]) ? paar
        : labels.includes(paar[1]) && !labels.includes(paar[0]) ? [paar[1], paar[0]] : [null, null];
      const optie = mist && ((s.lijsten && s.lijsten.basisWet) || []).find((o) => o.tekst === mist);
      if (optie) {
        voorstel = el('div', { klasse: 'melding klein voorstel' },
          el('span', null, t('wet.oudNieuw', { heeft: JE.wetboeken.leesbaar(heeft), mist: JE.wetboeken.leesbaar(mist) })),
          el('button', { type: 'button', klasse: 'klein', data: { voegWet: optie.waarde } }, t('wet.oudNieuwKnop', { mist: JE.wetboeken.leesbaar(mist) })));
      }
    }
    JE.vervang($('#wetOudNieuw'), voorstel);
    $('#ookInTekstUitleg').hidden = !$('#ookInTekst').checked;
  }

  async function wisselFavoriet(waarde) {
    const fav = new Set(s.inst.favorieteRechtscolleges || []);
    if (fav.has(waarde)) fav.delete(waarde); else fav.add(waarde);
    s.inst.favorieteRechtscolleges = [...fav];
    widgets.rechtscolleges.o.favorieten = fav;
    widgets.rechtscolleges.teken();
    tekenSnelknoppen();
    await JE.opslag.bewaarInstellingen({ favorieteRechtscolleges: [...fav] });
  }

  // ================================================================ formulier ↔ zoekopdracht

  const radio = (naam) => { const r = $(`input[name="${naam}"]:checked`); return r ? r.value : null; };

  function leesFormulier() {
    const z = { ...s.z };
    z.expressie = $('#expressie').value.trim();
    z.modus = radio('modus') || 'BOOLEAN';
    z.operator = radio('operator') || 'AND';
    z.zoekIn = {}; $$('[data-zoekin]').forEach((c) => { z.zoekIn[c.dataset.zoekin] = c.checked; });
    z.talen = {}; $$('[data-taal]').forEach((c) => { z.talen[c.dataset.taal] = c.checked; });
    z.ecli = $('#ecli').value.trim();
    z.ecliAangehaald = $('#ecliAangehaald').checked;
    z.rolnummer = $('#rolnummer').value.trim();
    for (const k of ['datumVan', 'datumTot', 'invoerVan', 'invoerTot', 'basisWetDatum']) z[k] = $('#' + k).value;
    z.basisWet = [...(s.z.basisWet || [])];
    z.ookInTekst = $('#ookInTekst').checked;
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
    if (widgets.wetboeken) widgets.wetboeken.zetGekozen(z.basisWet || []);
    $('#ookInTekst').checked = z.ookInTekst !== false;
    $('#basisWetNr').value = z.basisWetNr || '';
    $('#basisWetArt').value = z.basisWetArt || '';
    $('#wetsartikel').value = z.wetsartikelTekst || '';
    for (const k of ['perPagina', 'limiet', 'sortering', 'richting', 'score']) $('#' + k).value = z[k];
    for (const naam of ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren']) {
      if (widgets[naam]) widgets[naam].zetGekozen(z[naam] || []);
    }
    if (widgets.thesaurus) widgets.thesaurus.zetGekozen(z[s.thesTab] || []);
    werkPeriodeBij();
    werkPatronenBij();
    werkWetsartikelBij();
    werkAllesBij();
  }

  // ================================================================ periode (snelfilter)

  function periodeDatum(waarde) {
    const jaar = new Date().getFullYear();
    if (waarde === '5') return `${jaar - 4}-01-01`;
    if (waarde === '10') return `${jaar - 9}-01-01`;
    if (waarde === '2000') return '2000-01-01';
    return '';
  }
  function werkPeriodeBij() {
    const van = $('#datumVan').value;
    const tot = $('#datumTot').value;
    let w = '';
    if (van || tot) w = ['5', '10', '2000'].find((p) => !tot && periodeDatum(p) === van) || 'eigen';
    $('#periode').value = w;
  }

  // ================================================================ labels, controle, uitleg

  function werkAllesBij(bijVersturen) {
    werkWetVeldenBij(leesFormulier());
    tekenLabels();
    const c = werkControleBij(bijVersturen);
    tekenThesGekozen();
    tekenSnelknoppen();
    werkSamenvattingenBij();
    return c;
  }

  /** Wat de extensie automatisch aanpast, als labels die je met één klik weghaalt (K 94). */
  function tekenLabels() {
    const z = leesFormulier();
    const labels = [];
    const k = ZV.koppeltekensAfschermen(z.expressie, z.geenAanhalingstekens);
    for (const w of k.gewijzigd) labels.push(chip(t('lab.koppel', { w }), { labKoppel: w }, t('lab.ongedaan'), { titel: t('lab.koppel.uitleg') }));
    for (const w of z.geenAanhalingstekens || []) {
      if (!z.expressie.includes(w)) continue;
      labels.push(chip(t('lab.koppelUit', { w }), { labKoppelTerug: w }, t('lab.terug'), { uit: true, terug: true }));
    }
    const d = ZV.datumUitTekst(z.expressie);
    if (d.datum && !z.datumVan && !z.datumTot) {
      labels.push(z.datumInTekst
        ? chip(t('lab.datumUit', { d: d.gevonden }), { labDatum: 'terug' }, t('lab.terug'), { uit: true, terug: true })
        : chip(t('lab.datum', { d: d.gevonden }), { labDatum: 'uit' }, t('lab.ongedaan'), { titel: t('lab.datum.uitleg') }));
    }
    // "art. 49 WIB 92" in de zoekbalk (punt 121)
    const a = ZV.artikelUitTekst(z.expressie);
    if (a) {
      const optie = ZV.zoekOptie(s.lijsten && s.lijsten.basisWet, a.juportal);
      const wet = JE.wetboeken.leesbaar(a.juportal);
      labels.push(z.artikelInTekst || !optie
        ? chip(t('lab.artUit', { g: a.gevonden }), optie ? { labArt: 'terug' } : null, t('lab.terug'), { uit: true, terug: true })
        : chip(t('lab.art', { g: a.gevonden, wet, art: a.artikel }), { labArt: 'uit' }, t('lab.ongedaan'), { titel: t('lab.art.uitleg') }));
    }
    // Gekozen wettelijke bepaling (omgekeerd: de keuze als label onder de zoekbalk)
    const wetten = gekozenWetten(z);
    if (wetten.length || z.basisWetArt) {
      const namen = wetten.map((it) => JE.wetboeken.leesbaar(it.tekst)).join(' / ') || '…';
      const art = ZV.artikelNormaal(z.basisWetArt || '');
      labels.push(chip(art ? t('lab.wet', { art, wet: namen }) : t('lab.wetZonderArt', { wet: namen }), { labWet: 'weg' }, t('weghalen')));
      // Vangnet (punt 123)
      if (art && wetten.length) {
        const plan = ZV.zoekplan(z, wetten.map((it) => it.tekst));
        const tekstDeel = plan.find((x) => x.id === 'tekst');
        if (tekstDeel) labels.push(chip(t('lab.vangnet'), { labVangnet: 'uit' }, t('lab.ongedaan'), { titel: t('lab.vangnet.uitleg', { expr: tekstDeel.params.expressie }) }));
        else if (z.ookInTekst === false) labels.push(chip(t('lab.vangnetUit'), { labVangnet: 'aan' }, t('lab.terug'), { uit: true, terug: true }));
        else labels.push(chip(t('lab.vangnetGeen'), null, '', { uit: true, titel: t('lab.vangnetGeen.uitleg') }));
      }
    }
    const rol = ZV.rolnummerPatroon(z.rolnummer);
    if (rol && rol !== z.rolnummer.toUpperCase()) labels.push(chip(t('lab.rol', { r: rol }), null, '', { titel: t('lab.rol.uitleg') }));
    JE.vervang($('#labels'), labels);
  }

  function werkControleBij(bijVersturen) {
    const z = leesFormulier();
    const c = ZV.controleer(z);
    const regels = [];
    for (const f of c.fouten) {
      if (c.leeg && !bijVersturen) continue; // lege zoekopdracht pas melden bij een poging
      regels.push([bijVersturen ? 'fout' : 'let-op', f]);
    }
    for (const w of c.waarschuwingen) regels.push(['let-op', w]);
    JE.vervang($('#controle'), regels.map(([soort, tekst]) => el('p', { klasse: soort }, tekst)));
    return c;
  }

  function werkPatronenBij() {
    $('#ecliPatroon').textContent = ZV.ecliPatroon($('#ecli').value) || '—';
    $('#rolPatroon').textContent = ZV.rolnummerPatroon($('#rolnummer').value) || '—';
  }

  function werkWetsartikelBij() {
    const tekst = $('#wetsartikel').value.trim();
    const uitleg = $('#wetUitleg');
    if (!tekst) { uitleg.textContent = ''; return; }
    const w = ZV.wetsartikel(tekst);
    if (!w) { uitleg.textContent = t('wet.nietHerkend'); return; }
    const optie = w.juportal ? ZV.zoekOptie(s.lijsten && s.lijsten.basisWet, w.juportal) : null;
    $('#basisWetArt').value = w.artikel;
    if (optie) {
      s.z.basisWet = [String(optie.waarde)];
      if (widgets.wetboeken) widgets.wetboeken.zetGekozen(s.z.basisWet);
    }
    if (optie) uitleg.textContent = t('wet.herkend', { art: w.artikel, wet: JE.wetboeken.leesbaar(optie.tekst) });
    else if (w.juportal) uitleg.textContent = t('wet.nietInLijst', { art: w.artikel, wet: w.juportal });
    else if (w.rest) uitleg.textContent = t('wet.afkOnbekend', { art: w.artikel, afk: w.rest });
    else uitleg.textContent = t('wet.geenWetboek', { art: w.artikel });  }

  function werkSamenvattingenBij() {
    const z = leesFormulier();
    const zet = (sleutel, tekst) => { const el = $(`[data-samenvatting="${sleutel}"]`); if (el) el.textContent = tekst ? `· ${tekst}` : ''; };
    const talen = Object.entries(z.talen || {}).filter(([, v]) => v).map(([k]) => k).join('/');
    zet('zoekwijze', `${z.modus === 'NATURAL' ? t('sv.zin') : t('sv.exact')}, ${z.operator === 'OR' ? t('sv.of') : t('sv.en')}, ${talen}`);
    zet('ecli', [z.ecli && 'ECLI', z.rolnummer && t('sv.rol'), z.ecliAangehaald && t('sv.wie')].filter(Boolean).join(', '));
    const fmt = (iso) => (iso ? iso.split('-').reverse().join('/') : '…');
    zet('datum', [(z.datumVan || z.datumTot) && `${fmt(z.datumVan)} – ${fmt(z.datumTot)}`,
      (z.invoerVan || z.invoerTot) && `${t('sv.invoer')} ${fmt(z.invoerVan)} – ${fmt(z.invoerTot)}`].filter(Boolean).join(', '));
    zet('wet', z.basisWetArt || z.basisWet.length ? `art. ${z.basisWetArt || '…'}` : '');
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    zet('thesaurus', thes ? t('sv.gekozen', { n: thes }) : '');
    const beperk = [];
    if (z.rechtscolleges.length) beperk.push(z.rechtscolleges.length === 1 ? naamInLijst('rechtscolleges', z.rechtscolleges[0]) : t('sv.rc', { n: z.rechtscolleges.length }));
    if (z.rechtsgebieden.length) beperk.push(z.rechtsgebieden.length === 1 ? naamInLijst('rechtsgebieden', z.rechtsgebieden[0]) : t('sv.rg', { n: z.rechtsgebieden.length }));
    if (z.types.length) beperk.push(t('sv.types', { n: z.types.length }));
    if (z.jaren.length) beperk.push(z.jaren.length === 1 ? z.jaren[0] : t('sv.jaren', { n: z.jaren.length }));
    zet('beperken', beperk.join(', '));
    zet('weergave', t('sv.weergave', { n: z.perPagina, sort: t('sort.kort.' + z.sortering) }));
  }

  // ================================================================ operatorknoppen

  function operator(op) {
    const veld = $('#expressie');
    const { selectionStart: b, selectionEnd: e, value: v } = veld;
    const selectie = v.slice(b, e);
    let nieuw; let cursor;
    const voorvoegsel = { moet: '+', niet: '-', meer: '>', minder: '<', negatief: '~' }[op];
    if (voorvoegsel) {
      if (selectie.trim()) {
        const vervangen = selectie.split(/(\s+)/).map((w) => (w.trim() ? voorvoegsel + w.replace(/^[+\-<>~]/, '') : w)).join('');
        nieuw = v.slice(0, b) + vervangen + v.slice(e); cursor = b + vervangen.length;
      } else {
        const begin = v.slice(0, b).search(/\S*$/);
        nieuw = v.slice(0, begin) + voorvoegsel + v.slice(begin).replace(/^[+\-<>~]/, ''); cursor = b + 1;
      }
    } else if (op === 'zin' || op === 'groep') {
      const [l, r] = op === 'zin' ? ['"', '"'] : ['(', ')'];
      nieuw = v.slice(0, b) + l + selectie + r + v.slice(e);
      cursor = selectie ? b + selectie.length + 2 : b + 1;
    } else if (op === 'joker') {
      const eind = b + (v.slice(b).match(/^\S*/) || [''])[0].length;
      nieuw = v.slice(0, eind).replace(/\*$/, '') + '*' + v.slice(eind); cursor = eind + 1;
    }
    veld.value = nieuw;
    veld.focus();
    veld.setSelectionRange(cursor, cursor);
    werkAllesBij();
  }

  // ================================================================ zoeken

  async function zoek(opnieuwOphalen) {
    let z = leesFormulier();
    const d = ZV.datumUitTekst(z.expressie);
    if (d.datum && !z.datumVan && !z.datumTot && !z.datumInTekst) {
      z.datumVan = z.datumTot = d.datum;
      z.expressie = d.expressie;
      s.z = z;
      zetFormulier(z);
      toonMelding(t('m.datumVerplaatst', { d: d.gevonden }), 'ok', { duur: 5000 });
    }
    // "art. 49 WIB 92" in de zoekbalk → artikelvelden (punt 121)
    const a = ZV.artikelUitTekst(z.expressie);
    const aOptie = a && ZV.zoekOptie(s.lijsten && s.lijsten.basisWet, a.juportal);
    if (a && aOptie && !z.artikelInTekst) {
      z.expressie = a.expressie;
      z.basisWet = [...new Set([...(z.basisWet || []), String(aOptie.waarde)])];
      z.basisWetArt = a.artikel;
      s.z = z;
      zetFormulier(z);
      toonMelding(t('m.artikelVerplaatst', { g: a.gevonden }), 'ok', { duur: 5000 });
    }
    s.z = z;
    const c = werkAllesBij(true);
    if (c.fouten.length) { $('#controle').scrollIntoView({ block: 'nearest' }); return; }

    // Zoekplan: één deel, of twee na elkaar (op het gegeven + vangnet in de tekst).
    const plan = ZV.zoekplan(z, gekozenWetten(z).map((it) => it.tekst));
    await stopOpdracht();
    s.res = {
      z, items: [], tijd: Date.now(),
      delen: plan.map((d) => ({ ...d, sleutel: JE.hash(JE.stabielJson(d.params)), items: [], totaal: 0, heeftVolgende: false, filters: null, klaar: false, uitCache: false })),
    };
    resetFilters();
    if (!opnieuwOphalen) {
      for (const d of s.res.delen) {
        const cache = await JE.opslag.cacheLees(d.sleutel);
        if (cache && cache.data && Array.isArray(cache.data.items)) {
          // Ook wat uit de opslag komt, wordt nagekeken (review BR-04).
          const items = cache.data.items.map(JE.juportal.schoonResultaat).filter(Boolean);
          const rest = JE.juportal.schoonResultatenData({ totaal: cache.data.totaal, heeftVolgende: cache.data.heeftVolgende, filters: cache.data.filters, resultaten: [] });
          Object.assign(d, { items, totaal: rest.totaal, heeftVolgende: rest.heeftVolgende, filters: rest.filters, duur: Number(cache.data.duur) || 0, uitCache: true, tijd: cache.tijd, klaar: true });
        }
      }
    }
    voegSamen();
    tekenResultaten();
    s.nieuweReeks = true;
    await volgendDeel();
    if (s.res.delen.every((d) => d.klaar)) $('#resTitel').focus();
  }

  /** Start het eerstvolgende deel van het zoekplan dat nog niet binnen is (altijd na elkaar). */
  async function volgendDeel() {
    if (!s.res || s.bezig) return;
    const d = s.res.delen.find((x) => !x.klaar);
    if (!d) {
      JE.opslag.voegToeAanGeschiedenis(s.res.z, s.res.items.length);
      return;
    }
    if (!(await heeftToegang())) { vraagToegang(); return; }
    startStatus(t(d.id === 'tekst' ? 'st.openenTekst' : 'st.openen'));
    let antw;
    try {
      antw = await api.runtime.sendMessage({ type: 'je:zoek', params: d.params, nieuweReeks: s.nieuweReeks });
    } catch (e) {
      antw = { fout: e.message };
    }
    s.nieuweReeks = false;
    if (!antw || antw.fout) {
      stopStatus();
      d.klaar = true;
      toonMelding(t('m.startFout'), 'fout', { oplossing: t('m.startOplossing') });
      return;
    }
    d.opdrachtId = antw.opdrachtId;
    s.bezig = d;
    tekenResultaten();
  }

  /** Resultaten van alle delen samenvoegen, zonder dubbels (zelfde ECLI). */
  function voegSamen() {
    const perEcli = new Map();
    for (const d of s.res.delen) {
      for (const r of d.items) {
        const x = perEcli.get(r.ecli);
        if (x) { if (!x.via.includes(d.id)) x.via.push(d.id); } else perEcli.set(r.ecli, { ...r, via: [d.id] });
      }
    }
    s.res.items = [...perEcli.values()];
  }

  async function laadMeer(id) {
    const d = s.res && s.res.delen.find((x) => x.id === id);
    if (!d || s.bezig) return;
    if (d.opdrachtId && d.heeftVolgende && !d.uitCache) {
      startStatus(t('st.meer'));
      s.bezig = d;
      const antw = await api.runtime.sendMessage({ type: 'je:volgende', opdrachtId: d.opdrachtId });
      if (antw && antw.fout) {
        s.bezig = null;
        stopStatus();
        toonMelding(t('m.meerFout'), 'fout', { oplossing: t('m.meerOplossing'), knop: t('m.opnieuwZoeken'), bijKnop: () => zoek(true) });
      }
      return;
    }
    // Uit de tijdelijke opslag: Juportal kent die sessie niet meer → dit deel opnieuw uitvoeren.
    // De al geladen resultaten blijven; nieuwe worden toegevoegd zonder dubbels.
    toonMelding(t('m.meerUitCache'), 'info', { duur: 7000 });
    d.klaar = false;
    d.uitCache = false;
    await volgendDeel();
  }

  async function stopOpdracht() {
    if (s.bezig && s.bezig.opdrachtId) {
      try { await api.runtime.sendMessage({ type: 'je:stop', opdrachtId: s.bezig.opdrachtId }); } catch (e) { /* niets */ }
    }
    s.bezig = null;
    stopStatus();
  }

  function deelVoor(opdrachtId) {
    return s.res && s.res.delen.find((d) => d.opdrachtId === opdrachtId);
  }

  api.runtime.onMessage.addListener((b, afzender) => {
    // Alleen berichten van de eigen extensie (achtergrond), in de verwachte vorm (regel 18).
    if (!afzender || afzender.id !== api.runtime.id || afzender.tab) return false;
    if (!b || typeof b !== 'object' || b.doel !== 'zoekscherm' || typeof b.opdrachtId !== 'string') return false;
    const d = deelVoor(b.opdrachtId);
    if (!d) return false;
    if (b.type === 'je:voortgang') {
      if (b.stap === 'verstuurd') zetStatusTekst(t(d.id === 'tekst' ? 'st.wachtenTekst' : 'st.wachten'));
      if (b.stap === 'captcha') {
        zetStatusTekst(t('st.captcha'));
        $('#knopToonTab').hidden = false;
        toonMelding(t('m.captcha'), 'let-op', { oplossing: t('m.captchaOplossing') });
      }
    } else if (b.type === 'je:resultaten') {
      ontvangResultaten(d, b.data, b.duur);
    } else if (b.type === 'je:fout') {
      stopStatus();
      s.bezig = null;
      d.klaar = true;
      d.heeftVolgende = false;
      toonFoutVanJuportal(b);
      tekenResultaten();
    }
    return false;
  });

  /** Foutmeldingen in gewone taal, met een oplossing (K 96). */
  function toonFoutVanJuportal(b) {
    if (b.code === 'gewijzigd' || b.code === 'lezen') {
      toonMelding(t('m.gewijzigd', { functie: b.functie || t('functie.zoeken') }), 'fout', {
        oplossing: t('m.gewijzigdOplossing') + (b.detail ? ` (${b.detail})` : ''),
      });
    } else if (b.code === 'juportal') {
      toonMelding(t('m.geweigerd'), 'fout', { oplossing: (b.melding ? b.melding + ' — ' : '') + t('m.geweigerdOplossing') });
    } else if (b.code === 'tab') {
      toonMelding(t('m.tabGesloten'), 'fout', { knop: t('m.opnieuwZoeken'), bijKnop: () => zoek(true) });
    } else {
      toonMelding(b.melding || t('m.onbekend'), 'fout', { oplossing: t('m.onbekendOplossing') });
    }
  }

  function ontvangResultaten(d, data, duur) {
    stopStatus();
    if (s.bezig === d) s.bezig = null;
    const eersteKeer = !s.res.items.length;
    const gezien = new Set(d.items.map((r) => r.ecli));
    for (const r of data.resultaten.map(JE.juportal.schoonResultaat).filter(Boolean)) if (!gezien.has(r.ecli)) { d.items.push(r); gezien.add(r.ecli); }
    d.totaal = data.totaal || d.items.length;
    d.heeftVolgende = data.heeftVolgende;
    d.filters = data.filters;
    d.duur = (d.duur || 0) + (duur || 0);
    d.tijd = Date.now();
    d.klaar = true;
    voegSamen();
    tekenResultaten();
    if (eersteKeer) $('#resTitel').focus();
    const bewaar = { items: d.items, totaal: d.totaal, heeftVolgende: d.heeftVolgende, filters: d.filters, duur: d.duur };
    JE.opslag.cacheSchrijf(d.sleutel, bewaar); // bewaartermijn volgens de instellingen
    volgendDeel(); // vangnet: tweede zoekopdracht pas na de eerste (Juportal ontzien)
  }

  // ================================================================ voortgang (K 96)

  function startStatus(tekst) {
    $('#status').hidden = false;
    $('#knopToonTab').hidden = true;
    zetStatusTekst(tekst);
    const begin = Date.now();
    clearInterval(s.statusTimer);
    const werkBij = () => {
      const sec = Math.round((Date.now() - begin) / 1000);
      $('#statusTijd').textContent = `${sec} s`;
      $('#statusBalk').style.width = `${Math.min(95, (sec / 25) * 90)}%`;
      if (sec === 40) zetStatusTekst(t('st.lang'));
    };
    werkBij();
    s.statusTimer = setInterval(werkBij, 1000);
    $('#knopZoeken').disabled = true;
    $$('[data-meer]').forEach((b) => { b.disabled = true; });
  }
  function zetStatusTekst(tekst) { $('#statusTekst').textContent = tekst; }
  function stopStatus() {
    clearInterval(s.statusTimer);
    $('#status').hidden = true;
    $('#knopZoeken').disabled = false;
    $$('[data-meer]').forEach((b) => { b.disabled = false; });
  }

  // ================================================================ resultaten

  function resetFilters() {
    s.filter = { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set(), via: new Set(), taal: new Set() };
    s.fichesStand = new Map(); // ECLI -> 'open' / 'dicht' (per resultaat in- of uitgeklapt)
    s.actief = -1;
  }

  function soortVan(r) {
    if (r.hofCode !== 'CASS') return '';
    const m = /^([CPFSD])\./.exec(r.rolnummer || '');
    return m ? m[1] : '';
  }
  function typeNaam(r) {
    const tp = JE.patronen.ecliType[r.type];
    return tp ? (tp[JE.taal] || tp.NL) : (r.type || '?');
  }
  function soortNaam(k) {
    const x = JE.patronen.cassatieSoort[k];
    return x ? (x[JE.taal] || x.NL) : k;
  }
  function jaarVan(r) { return (r.datum || '').slice(0, 4) || r.jaar || '?'; }

  /**
   * Talen van een resultaat (B 147). Juportal toont per resultaat alleen de taal van de gevonden
   * tekst; of er een vertaling bestaat, staat pas op de pagina van de beslissing ("Versie(s)").
   * Wat de gebruiker eerder opende, onthoudt de extensie lokaal (tijdelijke opslag).
   * → { talen: ['NL','FR'], zeker: true|false }
   */
  function talenVan(r) {
    const bekend = s.talenBekend[r.ecli];
    if (bekend && Array.isArray(bekend.talen) && bekend.talen.length) return { talen: bekend.talen, zeker: true };
    return { talen: [r.taal || 'NL'], zeker: false };
  }
  function taalLabel(r) {
    const { talen, zeker } = talenVan(r);
    if (zeker && talen.length === 1) return el('span', { klasse: 'r-taal alleen', titel: t('r.taal.alleenUitleg') }, t('r.taal.alleen', { taal: talen[0] }));
    if (zeker) return el('span', { klasse: 'r-taal', titel: t('r.taal.beideUitleg') }, talen.join(' + '));
    return el('span', { klasse: 'r-taal', titel: t('r.taal.gevondenUitleg') }, talen[0]);
  }
  async function laadTalenBekend() {
    try {
      const c = await JE.opslag.cacheLees('talen');
      const d = c && c.data;
      if (d && typeof d === 'object' && !Array.isArray(d)) {
        const schoon = {};
        for (const [ecli, v] of Object.entries(d)) {
          if (/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(ecli) && v && Array.isArray(v.talen)) schoon[ecli] = { talen: v.talen.filter((x) => x === 'NL' || x === 'FR' || x === 'DE') };
        }
        s.talenBekend = schoon;
      }
    } catch (e) { /* niets bekend */ }
  }

  function zichtbareItems() {
    const verborgen = new Set(s.inst.verborgenRechtscolleges || []);
    const f = s.filter;
    let items = s.res.items.filter((r) => !verborgen.has(r.rechtscollege) &&
      (!f.hof.size || f.hof.has(r.rechtscollege)) &&
      (!f.type.size || f.type.has(typeNaam(r))) &&
      (!f.soort.size || f.soort.has(soortVan(r))) &&
      (!f.jaar.size || f.jaar.has(jaarVan(r))) &&
      (!f.taal.size || talenVan(r).talen.some((x) => f.taal.has(x))) &&
      (!f.via.size || (r.via || []).some((v) => f.via.has(v))));
    const so = s.sorteren;
    if (so !== 'juportal') {
      items = items.slice().sort((a, b) => {
        if (so === 'datum-af') return (b.datum || '').localeCompare(a.datum || '');
        if (so === 'datum-op') return (a.datum || '').localeCompare(b.datum || '');
        if (so === 'raadpl') return (b.raadplegingen || 0) - (a.raadplegingen || 0);
        if (so === 'ecli') return a.ecli.localeCompare(b.ecli);
        return 0;
      });
    }
    return items;
  }

  function tel(items, fn) {
    const m = new Map();
    for (const r of items) { const k = fn(r); m.set(k, (m.get(k) || 0) + 1); }
    return [...m.entries()];
  }

  function filterKnoppen(houder, label, soort, telling, naamFn) {
    JE.vervang($(houder), telling.length ? [el('span', null, label), telling.map(([k, n]) =>
      el('button', { type: 'button', data: { filter: soort, waarde: k }, 'aria-pressed': String(s.filter[soort].has(k)) },
        naamFn ? naamFn(k) : k, ' ', el('span', { klasse: 'badge' }, String(n))))] : null);
  }

  const getal = (n) => Number(n).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE');

  function tekenResultaten() {
    const r = s.res;
    $('#leeg').hidden = !!r;
    $('#resultatenKop').hidden = !r;
    if (!r) { $('#lijst').replaceChildren(); $('#meerKnoppen').replaceChildren(); return; }
    const verborgen = new Set(s.inst.verborgenRechtscolleges || []);
    const basis = r.items.filter((x) => !verborgen.has(x.rechtscollege));
    const items = zichtbareItems();
    const geladen = r.items.length;
    const meerdere = r.delen.length > 1;
    const bezig = !!s.bezig || r.delen.some((d) => !d.klaar);
    const totaal = r.delen.reduce((n, d) => n + d.totaal, 0);

    let titel;
    if (!geladen && !totaal) titel = bezig ? t('res.bezig') : t('res.geen');
    else if (meerdere) {
      const [w, tx] = r.delen;
      titel = t('res.titel2', { wet: getal(w.totaal), tekst: tx.klaar ? getal(tx.totaal) : '…', geladen });
    } else titel = t('res.titel', { totaal: getal(totaal), geladen });
    if (geladen && items.length !== geladen) titel += t('res.getoond', { n: items.length });
    $('#resTitel').textContent = titel;

    const uitCache = r.delen.filter((d) => d.uitCache);
    const duur = r.delen.filter((d) => !d.uitCache).reduce((n, d) => n + (d.duur || 0), 0);
    const bron = [];
    if (!geladen && !bezig) bron.push(t('res.geenTip'));
    else {
      if (uitCache.length) {
        const tijd = new Date(Math.min(...uitCache.map((d) => d.tijd))).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE', { dateStyle: 'short', timeStyle: 'short' });
        bron.push(t('res.cache', { tijd }), ' ', el('button', { type: 'button', klasse: 'link', id: 'knopOpnieuw' }, t('res.opnieuw')), ' ');
      }
      if (duur) bron.push(t('res.duur', { s: Math.max(1, Math.round(duur / 1000)) }));
      if (meerdere) bron.push(' ' + t('res.tweeDelen'));
      if (r.delen.some((d) => d.geenVangnet)) bron.push(' ' + t('res.geenVangnet'));
    }
    JE.vervang($('#resBron'), bron);

    filterKnoppen('#filtersRechtscollege', t('f.rc'), 'hof', tel(basis, (x) => x.rechtscollege || '?').sort((a, b) => b[1] - a[1]));
    filterKnoppen('#filtersType', t('f.type'), 'type', tel(basis, typeNaam).sort((a, b) => b[1] - a[1]));
    filterKnoppen('#filtersSoort', t('f.soort'), 'soort', tel(basis.filter(soortVan), soortVan).sort(), (k) => `${k} – ${soortNaam(k)}`);
    filterKnoppen('#filtersJaar', t('f.jaar'), 'jaar', tel(basis, jaarVan).sort((a, b) => b[0].localeCompare(a[0])));
    const taalTelling = ['NL', 'FR', 'DE'].map((x) => [x, basis.filter((r) => talenVan(r).talen.includes(x)).length]).filter(([, n]) => n);
    filterKnoppen('#filtersTaal', t('f.taal'), 'taal', taalTelling.length > 1 || s.filter.taal.size ? taalTelling : [], (k) => t('f.taal.' + k));
    if (meerdere) {
      const via = r.delen.map((d) => [d.id, basis.filter((x) => x.via.includes(d.id)).length]);
      filterKnoppen('#filtersVia', t('f.via'), 'via', via, (k) => t('via.' + k));
    } else $('#filtersVia').replaceChildren();
    const vb = [...verborgen].filter((h) => r.items.some((x) => x.rechtscollege === h));
    JE.vervang($('#filtersVerborgen'), vb.length ? [el('span', null, t('f.verborgen')),
      vb.map((h) => chip(h, { toonHof: h }, `${t('f.toon')}: ${h}`, { uit: true, terug: true }))] : null);
    const jf = !meerdere && r.delen[0].filters && r.delen[0].filters.rechtsgebieden;
    $('#filtersJuportal').textContent = jf && jf.length
      ? t('f.juportal', { totaal: r.delen[0].totaal, lijst: jf.map((x) => `${x.tekst} ${x.aantal}`).join(' · ') })
      : '';

    const termen = ZV.zoektermen(r.z.expressie);
    JE.vervang($('#lijst'), items.length ? items.map((x, i) => tekenItem(x, termen, i, meerdere))
      : (geladen ? el('li', { klasse: 'paneel zacht' }, t('res.geenFilter')) : null));
    JE.vervang($('#meerKnoppen'), r.delen.filter((d) => d.heeftVolgende).map((d) =>
      el('button', { type: 'button', data: { meer: d.id }, disabled: !!s.bezig },
        meerdere ? t('res.meerVia', { via: t('via.' + d.id) }) : t('res.meer'),
        d.uitCache ? [' ', el('span', { klasse: 'zacht xs' }, t('res.meerCacheKort'))] : null)));
    requestAnimationFrame(kapFichesAf);
  }

  /** "Meer lezen" alleen laten staan waar de tekst echt langer is dan ±4 regels. */
  function kapFichesAf() {
    for (const f of $$('#lijst .fiche.lang:not(.vol)')) {
      const p = f.querySelector('.fiche-tekst');
      if (p && p.scrollHeight <= p.clientHeight + 2) {
        f.classList.remove('lang');
        const knop = f.querySelector('.fiche-meer');
        if (knop) knop.remove();
      }
    }
  }

  /** Tekst met gemarkeerde zoektermen, als DOM-knopen (geen HTML). */
  function markeer(tekst, termen) {
    const patronen = termen.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*$/, '[\\p{L}\\p{N}]*'));
    if (!patronen.length) return [tekst];
    let re;
    try { re = new RegExp(`(?<![\\p{L}])(?:${patronen.join('|')})`, 'giu'); } catch (e) { return [tekst]; }
    const uit = [];
    let laatste = 0; let m;
    while ((m = re.exec(tekst))) {
      if (!m[0]) { re.lastIndex++; continue; }
      uit.push(tekst.slice(laatste, m.index), el('mark', null, m[0]));
      laatste = m.index + m[0].length;
    }
    uit.push(tekst.slice(laatste));
    return uit;
  }

  /** Link naar de beslissing: taal volgens de instellingen (D 64), zoektermen meegeven voor markering (B 48). */
  function beslissingLink(r, termen) {
    let url = JE.juportal.veiligeUrl(r.url) || JE.juportal.beslissingUrl(r.ecli, r.taal);
    if (s.inst.linkTaal === 'NL' || s.inst.linkTaal === 'FR') url = url.replace(/\/(NL|FR|DE)(?=$|[?#])/, '/' + s.inst.linkTaal);
    return url.replace(/#.*$/, '') + (termen.length ? '#je=' + encodeURIComponent(JSON.stringify(termen)) : '');
  }

  /**
   * Fiches in de resultaten (A2 28): standaard alle uitgeklapt; instelling "alle" / "eerste" /
   * "ingeklapt"; per resultaat in- of uitklappen (onthouden tot de volgende zoekopdracht).
   */
  function fichesStand(r) {
    const modus = ['alle', 'eerste', 'ingeklapt'].includes(s.inst.fichesWeergave) ? s.inst.fichesWeergave : 'alle';
    const eigen = s.fichesStand.get(r.ecli);
    if (eigen === 'dicht' || (!eigen && modus === 'ingeklapt')) return { open: false, aantal: 0 };
    return { open: true, aantal: !eigen && modus === 'eerste' ? 1 : r.fiches.length };
  }

  function tekenItem(r, termen, i, metVia) {
    const soort = soortVan(r);
    const stand = fichesStand(r);
    const datum = r.datum ? JE.isoNaarTekst(r.datum, JE.taal) : r.datumTekst;
    const naam = r.rechtscollege || r.hofCode;
    const zichtbaar = stand.open ? r.fiches.slice(0, stand.aantal) : [];
    return el('li', { klasse: `resultaat${soort ? ' soort-' + soort : ''}`, data: { ecli: r.ecli, i }, tabindex: '0',
      'aria-label': `${naam}, ${datum}${r.rolnummer ? ', ' + r.rolnummer : ''}` },
      el('div', { klasse: 'r-kop' },
        // De kopregel is de link naar de leesweergave van MJGA (punt 9).
        el('h3', null, el('a', { klasse: 'r-titel', href: beslissingLink(r, termen), target: '_blank', rel: 'noopener noreferrer', data: { open: '1' }, titel: t('r.titel.uitleg') },
          el('span', { klasse: 'r-naam' }, naam),
          el('span', { klasse: 'r-datum' }, datum),
          r.rolnummer ? el('span', { klasse: 'r-rol' }, r.rolnummer) : null)),
        el('span', { klasse: 'r-type' }, typeNaam(r), soort ? [' · ', el('span', { titel: soortNaam(soort) }, soort)] : null),
        taalLabel(r),
        metVia ? (r.via || []).map((v) => el('span', { klasse: 'r-via' }, t('via.' + v))) : null,
        r.beschikbaar ? null : el('span', { klasse: 'niet-beschikbaar' }, t('r.nietBeschikbaar')),
        r.raadplegingen != null ? el('span', { klasse: 'r-raadpl' }, t('r.raadpl', { n: getal(r.raadplegingen) })) : null),
      !r.fiches.length ? el('p', { klasse: 'r-geenfiche' }, t('r.geenFiche')) : null,
      zichtbaar.length ? el('div', { klasse: 'r-fiches' }, zichtbaar.map((f, k) => tekenFiche(f, termen, k)),
        zichtbaar.length < r.fiches.length
          ? el('button', { type: 'button', klasse: 'link', data: { actie: 'alleFiches' } }, t('r.alleFiches', { n: r.fiches.length })) : null) : null,
      el('div', { klasse: 'r-acties' },
        el('button', { type: 'button', data: { actie: 'kopieer' }, titel: t('r.kopieer.uitleg') }, t('r.kopieer')),
        r.hofCode === 'CASS' && s.inst.beleid.exportToegestaan
          ? el('a', { href: JE.juportal.pdfUrl(r.ecli, r.taal), target: '_blank', rel: 'noopener noreferrer', titel: t('r.pdf.uitleg') }, t('r.pdf')) : null,
        r.fiches.length ? el('button', { type: 'button', data: { actie: 'open' }, 'aria-expanded': String(stand.open) },
          stand.open ? t('r.fichesInklappen') : t('r.fichesTonen', { n: r.fiches.length })) : null,
        el('button', { type: 'button', data: { actie: 'verberg' }, titel: t('r.verberg.uitleg') }, t('r.verberg', { rc: naam })),
        el('a', { klasse: 'r-origineel', href: origineelLink(r), target: '_blank', rel: 'noopener noreferrer', titel: t('r.origineel.uitleg') }, t('r.origineel'))),
      el('div', { klasse: 'r-ecli' }, r.ecli));
  }

  /** Link naar de originele Juportal-pagina, zonder leesweergave (#je-origineel). */
  function origineelLink(r) {
    return beslissingLink(r, []).replace(/#.*$/, '') + '#je-origineel';
  }

  /** Eén fiche: label, tekst (lang: na ±4 regels afgekapt met "Meer lezen"), trefwoorden als labels. */
  function tekenFiche(f, termen, k) {
    const tw = [...f.trefwoorden.map((x) => el('span', null, markeer(x, termen))), ...f.vrijeWoorden.map((x) => el('span', { klasse: 'vrij' }, markeer(x, termen)))];
    const lang = !!f.tekst && f.tekst.length > 320;
    return el('div', { klasse: lang ? 'fiche lang' : 'fiche' },
      el('span', { klasse: 'fiche-label' }, f.nr ? t('r.fiche', { n: f.nr }) : t('r.ficheZonderNr', { n: k + 1 })),
      f.tekst ? el('p', { klasse: 'fiche-tekst' }, markeer(f.tekst, termen)) : null,
      lang ? el('button', { type: 'button', klasse: 'link fiche-meer', data: { actie: 'meer' }, 'aria-expanded': 'false' }, t('r.meerLezen')) : null,
      tw.length ? el('div', { klasse: 'trefwoorden' }, tw) : null);
  }
  async function verbergHof(naam, verbergen) {
    const set = new Set(s.inst.verborgenRechtscolleges || []);
    if (verbergen) set.add(naam); else set.delete(naam);
    s.inst.verborgenRechtscolleges = [...set];
    s.filter.hof.delete(naam);
    await JE.opslag.bewaarInstellingen({ verborgenRechtscolleges: [...set] });
    tekenResultaten();
  }

  async function kopieerReferentie(r) {
    const tekst = JE.citaat.maak(r, { sjabloon: s.inst.citeerSjabloon, afkortingen: s.inst.afkortingen, taal: 'NL' });
    try {
      await JE.citaat.kopieer(tekst, beslissingLink(r, []));
      toonMelding(t('m.gekopieerd', { tekst }), 'ok', { duur: 4000 });
    } catch (err) {
      toonMelding(t('m.kopieerFout'), 'fout', { oplossing: t('m.kopieerOplossing') });
    }
  }

  function wisselFiches(r) {
    s.fichesStand.set(r.ecli, fichesStand(r).open ? 'dicht' : 'open');
    tekenResultaten();
    focusResultaat(s.actief);
  }

  // ================================================================ toetsenbord (K 97)

  function focusResultaat(i) {
    const lijst = $$('#lijst .resultaat');
    if (!lijst.length) return;
    s.actief = Math.max(0, Math.min(lijst.length - 1, i));
    lijst[s.actief].focus();
  }
  function actiefItem() {
    const li = document.activeElement && document.activeElement.closest && document.activeElement.closest('.resultaat');
    return li && s.res ? s.res.items.find((x) => x.ecli === li.dataset.ecli) : null;
  }

  function sneltoets(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open], .rondleiding-kader')) return;
    const inVeld = e.target.matches('input, textarea, select, [contenteditable]');
    if (e.key === '/' && !inVeld) { e.preventDefault(); $('#expressie').focus(); $('#expressie').select(); return; }
    if (inVeld) return;
    if (e.key === '?') { e.preventDefault(); openHulp(); return; }
    const opResultaat = e.target.closest && e.target.closest('.resultaat');
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); focusResultaat(opResultaat ? s.actief + 1 : 0); return; }
    if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); focusResultaat(s.actief - 1); return; }
    if (!opResultaat) return;
    const r = actiefItem();
    if (!r) return;
    if (e.key === 'Enter' && e.target === opResultaat) { e.preventDefault(); opResultaat.querySelector('[data-open]').click(); }
    else if (e.key === 'c') { e.preventDefault(); kopieerReferentie(r); }
    else if (e.key === 'f') { e.preventDefault(); wisselFiches(r); }
  }

  // ================================================================ hulp en rondleiding (K 92)

  function openHulp() {
    const v = $('#versie');
    try { if (v && JE.api.runtime.getManifest) v.textContent = JE.api.runtime.getManifest().version; } catch (e) { /* geen versie bekend */ }
    $('#dlgHulp').showModal();
  }

  function startRondleiding() {
    const sluitDetails = () => $$('details[open]').forEach((d) => { if (!d.closest('#dlgHulp')) d.open = false; });
    JE.rondleiding([
      // Welkomstscherm: naam, ondertitel en vermelding dat MJGA onafhankelijk is.
      { doel: null, titel: t('tour.0.titel'), ondertitel: t('naam.ondertitel'), tekst: t('tour.0.tekst'), extra: t('naam.onafhankelijk') },
      { doel: '.zoekbalk', titel: t('tour.1.titel'), tekst: t('tour.1.tekst'), voor: sluitDetails },
      { doel: '#snel', titel: t('tour.2.titel'), tekst: t('tour.2.tekst') },
      { doel: '#secZoekwijze', titel: t('tour.3.titel'), tekst: t('tour.3.tekst') },
      { doel: '.resultatenpaneel', titel: t('tour.4.titel'), tekst: t('tour.4.tekst') },
      { doel: '#knopHulp', titel: t('tour.5.titel'), tekst: t('tour.5.tekst') },
    ], {
      opEinde: async () => {
        s.inst.rondleidingGezien = true;
        await JE.opslag.bewaarInstellingen({ rondleidingGezien: true });
        $('#expressie').focus();
      },
    });
  }

  // ================================================================ bewaren, geschiedenis, links

  function linkVoor(z) {
    const schoon = { ...z }; delete schoon.wetsartikelTekst;
    return api.runtime.getURL('src/pages/zoeken.html') + '#z=' + encodeURIComponent(JSON.stringify(schoon));
  }
  function leesLink() {
    // De link is onbetrouwbare invoer: lengte beperken en daarna streng controleren (schoonZoekopdracht).
    const m = /^#z=([^#]{1,8000})$/.exec(location.hash);
    if (!m) return null;
    try { const z = JSON.parse(decodeURIComponent(m[1])); return z && typeof z === 'object' && !Array.isArray(z) ? z : null; } catch (e) { return null; }
  }
  function korteBeschrijving(z) {
    const delen = [];
    if (z.expressie) delen.push(`"${z.expressie}"`);
    if (z.ecli) delen.push('ECLI ' + z.ecli);
    if (z.rolnummer) delen.push(z.rolnummer);
    if (z.datumVan || z.datumTot) delen.push(`${z.datumVan || '…'} – ${z.datumTot || '…'}`);
    if (z.basisWetArt) delen.push('art. ' + z.basisWetArt);
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    if (thes) delen.push(t('sv.gekozen', { n: thes }));
    if ((z.rechtscolleges || []).length) delen.push(t('sv.rc', { n: z.rechtscolleges.length }));
    return delen.join(' · ') || t('bewaard.leeg');
  }

  async function openBewaard() {
    const bewaard = await JE.opslag.lees('bewaard', []);
    const gesch = await JE.opslag.lees('geschiedenis', []);
    const datum = (ms) => new Date(ms).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE', { dateStyle: 'short', timeStyle: 'short' });
    const knopK = (data, label, extra) => el('button', { type: 'button', klasse: 'klein', data, ...(extra || {}) }, label);
    JE.vervang($('#lijstBewaard'), bewaard.length ? bewaard.map((b) => el('li', null,
      el('span', { klasse: 'wat' }, el('strong', null, b.naam), el('small', null, korteBeschrijving(b.z))),
      knopK({ laadBewaard: b.sleutel }, t('bewaard.laden')),
      knopK({ linkBewaard: b.sleutel }, t('bewaard.link'), { titel: t('bewaard.link.uitleg') }),
      knopK({ wegBewaard: b.sleutel }, '×', { 'aria-label': `${t('weghalen')}: ${b.naam}`, titel: t('weghalen') })))
      : el('li', { klasse: 'zacht' }, t('bewaard.niets')));
    JE.vervang($('#lijstGeschiedenis'), gesch.length ? gesch.map((g) => el('li', null,
      el('span', { klasse: 'wat' }, korteBeschrijving(g.z), el('small', null, datum(g.tijd), g.totaal != null ? ` · ${t('bewaard.aantal', { n: g.totaal })}` : '')),
      knopK({ laadGesch: g.sleutel }, t('bewaard.laden'))))
      : el('li', { klasse: 'zacht' }, t('bewaard.geenGesch')));
    $('#dlgBewaard').showModal();
  }

  function laadZoekopdracht(z) {
    s.z = ZV.schoonZoekopdracht(z);
    zetFormulier(s.z);
    if ($('#dlgBewaard').open) $('#dlgBewaard').close();
    toonMelding(t('m.geladen'), 'ok', { duur: 5000 });
    $('#knopZoeken').focus();
  }

  // ================================================================ meldingen

  /** Melding bovenaan. opties: { duur, oplossing, knop, bijKnop } */
  function toonMelding(tekst, soort, opties) {
    const o = opties || {};
    const m = $('#melding');
    m.className = 'melding paginamelding ' + (soort === 'info' ? '' : soort || '');
    JE.vervang(m, tekst, o.oplossing ? el('span', { klasse: 'oplossing' }, o.oplossing) : null);
    if (o.knop) {
      const k = el('button', { type: 'button', klasse: 'klein' }, o.knop);
      k.addEventListener('click', o.bijKnop);
      m.append(k);
    }
    m.hidden = !tekst;
    clearTimeout(s.meldingTimer);
    if (o.duur) s.meldingTimer = setTimeout(verbergMelding, o.duur);
  }
  function verbergMelding() { $('#melding').hidden = true; }

  // ================================================================ gebeurtenissen

  function koppelGebeurtenissen() {
    const form = $('#zoekForm');
    form.addEventListener('submit', (e) => { e.preventDefault(); zoek(false); });
    form.addEventListener('input', (e) => {
      if (e.target.closest('.keuzelijst')) return;
      if (e.target.id === 'ecli' || e.target.id === 'rolnummer') werkPatronenBij();
      if (e.target.id === 'wetsartikel') werkWetsartikelBij();
      if (e.target.id === 'datumVan' || e.target.id === 'datumTot') werkPeriodeBij();
      werkAllesBij();
    });
    form.addEventListener('change', (e) => {
      if (e.target.closest('.keuzelijst')) return;
      if (e.target.id === 'periode') {
        if (e.target.value === 'eigen') { $('#secDatum').open = true; $('#datumVan').focus(); return; }
        $('#datumVan').value = periodeDatum(e.target.value);
        $('#datumTot').value = '';
      }
      werkAllesBij();
    });
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('input[type="text"], input[type="date"]')) { e.preventDefault(); zoek(false); }
    });

    $$('.operatoren button').forEach((b) => b.addEventListener('click', () => operator(b.dataset.op)));
    $$('[data-thes]').forEach((b) => b.addEventListener('click', () => { s.thesTab = b.dataset.thes; toonThesaurus(); }));

    document.addEventListener('keydown', sneltoets);
    document.addEventListener('focusin', (e) => {
      const li = e.target.closest && e.target.closest('.resultaat');
      if (li) s.actief = parseInt(li.dataset.i, 10);
    });

    document.addEventListener('click', async (e) => {
      const el = e.target.closest('button, a');
      if (!el) return;
      const d = el.dataset;
      if (d.wegThes) {
        s.z[d.wegThes] = (s.z[d.wegThes] || []).filter((w) => String(w) !== d.waarde);
        if (d.wegThes === s.thesTab) widgets.thesaurus.zetGekozen(s.z[s.thesTab]);
        werkAllesBij();
      } else if (d.snelRc) {
        const set = new Set(s.z.rechtscolleges || []);
        if (set.has(d.snelRc)) set.delete(d.snelRc); else set.add(d.snelRc);
        s.z.rechtscolleges = [...set];
        widgets.rechtscolleges.zetGekozen(s.z.rechtscolleges);
        werkAllesBij();
      } else if (d.snelRg) {
        const set = new Set(s.z.rechtsgebieden || []);
        if (set.has(d.snelRg)) set.delete(d.snelRg); else set.add(d.snelRg);
        s.z.rechtsgebieden = [...set];
        widgets.rechtsgebieden.zetGekozen(s.z.rechtsgebieden);
        werkAllesBij();
      } else if (d.labKoppel) {
        s.z.geenAanhalingstekens = [...new Set([...(s.z.geenAanhalingstekens || []), d.labKoppel])];
        werkAllesBij();
      } else if (d.labKoppelTerug) {
        s.z.geenAanhalingstekens = (s.z.geenAanhalingstekens || []).filter((w) => w !== d.labKoppelTerug);
        werkAllesBij();
      } else if (d.labDatum) {
        s.z.datumInTekst = d.labDatum === 'uit';
        werkAllesBij();
      } else if (d.labWet) {
        for (const id of ['wetsartikel', 'basisWetArt', 'basisWetNr', 'basisWetDatum']) $('#' + id).value = '';
        s.z.basisWet = [];
        widgets.wetboeken.zetGekozen([]);
        werkWetsartikelBij();
        werkAllesBij();
      } else if (d.labArt) {
        s.z.artikelInTekst = d.labArt === 'uit';
        werkAllesBij();
      } else if (d.labVangnet) {
        $('#ookInTekst').checked = d.labVangnet === 'aan';
        werkAllesBij();
      } else if (d.wegWet) {
        s.z.basisWet = (s.z.basisWet || []).filter((w) => String(w) !== d.wegWet);
        widgets.wetboeken.zetGekozen(s.z.basisWet);
        werkAllesBij();
      } else if (d.voegWet) {
        s.z.basisWet = [...new Set([...(s.z.basisWet || []), d.voegWet])];
        widgets.wetboeken.zetGekozen(s.z.basisWet);
        werkAllesBij();
      } else if (d.meer) {
        laadMeer(d.meer);
      } else if (d.voorbeeld) {
        if (d.voorbeeld === 'wet') { $('#wetsartikel').value = d.waarde; $('#secWet').open = true; werkWetsartikelBij(); }
        else if (d.voorbeeld === 'rol') { $('#rolnummer').value = d.waarde; $('#secEcli').open = true; werkPatronenBij(); }
        else { $('#expressie').value = d.waarde; }
        werkAllesBij();
        toonMelding(t('m.voorbeeld'), 'info', { duur: 5000 });
        $('#knopZoeken').focus();
      } else if (d.filter) {
        const set = s.filter[d.filter];
        if (set.has(d.waarde)) set.delete(d.waarde); else set.add(d.waarde);
        tekenResultaten();
      } else if (d.toonHof) {
        verbergHof(d.toonHof, false);
      } else if (el.id === 'knopOpnieuw') {
        zoek(true);
      } else if (d.actie) {
        const li = el.closest('.resultaat');
        const r = s.res && s.res.items.find((x) => x.ecli === li.dataset.ecli);
        if (!r) return;
        s.actief = parseInt(li.dataset.i, 10);
        if (d.actie === 'open') wisselFiches(r);
        else if (d.actie === 'alleFiches') { s.fichesStand.set(r.ecli, 'open'); tekenResultaten(); focusResultaat(s.actief); }
        else if (d.actie === 'meer') {
          // Alleen deze fiche voluit tonen; de lijst hoeft niet opnieuw opgebouwd te worden.
          const fiche = el.closest('.fiche');
          const vol = fiche.classList.toggle('vol');
          el.setAttribute('aria-expanded', String(vol));
          el.textContent = vol ? t('r.minderLezen') : t('r.meerLezen');
        }
        else if (d.actie === 'verberg') {
          verbergHof(r.rechtscollege, true);
          toonMelding(t('m.verborgen', { rc: r.rechtscollege }), 'ok', { duur: 5000 });
        } else if (d.actie === 'kopieer') kopieerReferentie(r);
      } else if (d.laadBewaard || d.linkBewaard || d.wegBewaard) {
        const lijst = await JE.opslag.lees('bewaard', []);
        const b = lijst.find((x) => x.sleutel === (d.laadBewaard || d.linkBewaard || d.wegBewaard));
        if (!b) return;
        if (d.laadBewaard) laadZoekopdracht(b.z);
        else if (d.linkBewaard) { await navigator.clipboard.writeText(linkVoor(b.z)); el.textContent = t('bewaard.gekopieerd'); }
        else { await JE.opslag.verwijderBewaard(b.sleutel); openBewaard(); }
      } else if (d.laadGesch) {
        const lijst = await JE.opslag.lees('geschiedenis', []);
        const g = lijst.find((x) => x.sleutel === d.laadGesch);
        if (g) laadZoekopdracht(g.z);
      }
    });

    $('#lokaalSorteren').addEventListener('change', (e) => { s.sorteren = e.target.value; tekenResultaten(); });
    $('#knopAnnuleer').addEventListener('click', async () => {
      await stopOpdracht();
      if (s.res) {
        for (const d of s.res.delen) if (!d.klaar) { d.klaar = true; d.geannuleerd = true; }
        if (!s.res.items.length) s.res = null;
      }
      tekenResultaten();
    });
    $('#knopToonTab').addEventListener('click', () => s.bezig && api.runtime.sendMessage({ type: 'je:toonTab', opdrachtId: s.bezig.opdrachtId }));
    $('#knopHulp').addEventListener('click', openHulp);
    $('#knopRondleiding').addEventListener('click', () => { $('#dlgHulp').close(); startRondleiding(); });

    $('#knopWissen').addEventListener('click', () => {
      const z = leesFormulier();
      const leeg = ZV.leeg();
      for (const k of ['expressie', 'ecli', 'ecliAangehaald', 'rolnummer', 'datumVan', 'datumTot', 'invoerVan', 'invoerTot',
        'thesCas1', 'thesCas', 'thesUtu1', 'thesUtu', 'basisWet', 'basisWetDatum', 'basisWetNr', 'basisWetArt',
        'geenAanhalingstekens', 'datumInTekst', 'artikelInTekst', 'ookInTekst']) z[k] = leeg[k];
      z.wetsartikelTekst = '';
      s.z = z;
      zetFormulier(z);
      $('#expressie').focus();
    });
    const sluitMenu = (knop) => { const d = knop.closest('details'); if (d) d.open = false; };
    $('#knopStandaard').addEventListener('click', (e) => {
      sluitMenu(e.target);
      const z = leesFormulier();
      const std = standaardZoekopdracht();
      for (const k of ['modus', 'operator', 'zoekIn', 'talen', 'rechtscolleges', 'rechtsgebieden', 'types', 'jaren',
        'perPagina', 'limiet', 'sortering', 'richting', 'score']) z[k] = JSON.parse(JSON.stringify(std[k]));
      s.z = z;
      zetFormulier(z);
      toonMelding(t('m.standaardHersteld'), 'ok', { duur: 4000 });
    });
    $('#knopAlsStandaard').addEventListener('click', async (e) => {
      sluitMenu(e.target);
      const z = leesFormulier();
      const std = {};
      for (const k of ['modus', 'operator', 'zoekIn', 'talen', 'rechtscolleges', 'rechtsgebieden', 'types',
        'perPagina', 'limiet', 'sortering', 'richting', 'score']) std[k] = z[k];
      s.inst.standaardZoekopdracht = std;
      await JE.opslag.bewaarInstellingen({ standaardZoekopdracht: std });
      toonMelding(t('m.alsStandaard'), 'ok', { duur: 5000 });
    });
    $('#knopBewaar').addEventListener('click', async () => {
      const z = leesFormulier();
      const naam = prompt(t('bewaard.naamVraag'), z.expressie || korteBeschrijving(z));
      if (!naam) return;
      await JE.opslag.bewaarZoekopdracht(naam, z);
      toonMelding(t('m.bewaard', { naam }), 'ok', { duur: 5000 });
    });
    $('#knopBewaardOpenen').addEventListener('click', openBewaard);
    window.addEventListener('hashchange', () => { const z = leesLink(); if (z) laadZoekopdracht(z); });
    // Instellingen gewijzigd in een ander tabblad (taal, thema, citeerwijze): meteen overnemen.
    if (api.storage.onChanged) {
      api.storage.onChanged.addListener(async (wijz, gebied) => {
        if (gebied !== 'local' || !wijz.instellingen) return;
        const oudeTaal = s.inst.taal;
        s.inst = await JE.opslag.instellingen();
        JE.pasThemaToe(s.inst.thema);
        if (s.inst.taal !== oudeTaal) location.reload();
      });
    }
  }

  start().catch((e) => toonMelding(t('m.startPagina'), 'fout', { oplossing: e.message }));
})();
