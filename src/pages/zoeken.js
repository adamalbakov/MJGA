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
    gekozenR: new Set(), laatsteKies: -1, // selectie in de resultaten (L 107)
    inst: null,
    lijsten: null,
    z: ZV.leeg(),
    thesTab: 'thesCas1',
    opdracht: null,
    res: null,
    filter: { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set(), via: new Set(), taal: new Set(), tekst: '' },
    talenBekend: {}, // ECLI → beschikbare talen, gekend van eerder geopende beslissingen (B 147)
    sorteren: 'juportal',
    fichesStand: new Map(),
    bewaardeEcli: new Set(), // beslissingen in "Bewaard" (R 15)
    menuOpen: null, // open filtermenu (R 1)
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
    s.bewaardeEcli = new Set((await JE.opslag.bewaardeBeslissingen()).map((b) => b.ecli));
    s.gelezen = new Set(((await JE.opslag.lees('gelezen', [])) || []).filter((x) => typeof x === 'string'));
    werkNieuwKnopBij();
    JE.vertaalPagina(document);
    setTimeout(() => toonHerinneringen().catch(() => {}), 1500);
    // Vanuit een beslissing: meteen naar het overzicht van de markeringen (notities).
    if (new URLSearchParams(location.search).get('bewaard') === 'mark') setTimeout(() => openBewaard('mark'), 300);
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
    // Per belasting (E 65): de CAS-hoofdtrefwoorden zoals ze in de lijst van Juportal staan.
    const belastingen = belastingTrefwoorden();
    if (belastingen.length) {
      const sel = el('select', { klasse: 'snel-belasting', 'aria-label': t('snel.perBelasting') },
        el('option', { value: '' }, t('snel.perBelasting')),
        belastingen.map((o) => el('option', { value: String(o.waarde) }, `${(s.z.thesCas1 || []).includes(String(o.waarde)) ? '✓ ' : ''}${String(o.tekst).replace(/\s*-\s*\d[\d.]*\s*publicatie.*$/i, '')}`)));
      sel.addEventListener('change', () => {
        const w = sel.value;
        if (!w) return;
        const set = new Set(s.z.thesCas1 || []);
        if (set.has(w)) set.delete(w); else set.add(w);
        s.z.thesCas1 = [...set];
        if (s.thesTab === 'thesCas1' && widgets.thesaurus) widgets.thesaurus.zetGekozen(s.z.thesCas1);
        werkAllesBij();
        tekenSnelknoppen();
      });
      knoppen.push(sel);
    }
    JE.vervang($('#snelknoppen'), knoppen);
  }

  /** Fiscale CAS-hoofdtrefwoorden in de keuzelijst van Juportal (namen uit FUNCTIES.md, punt 65). */
  function belastingTrefwoorden() {
    const namen = ['INKOMSTENBELASTINGEN', 'BELASTING OVER DE TOEGEVOEGDE WAARDE', 'REGISTRATIE', 'SUCCESSIERECHTEN', 'DOUANE EN ACCIJNZEN',
      'GEMEENSCHAPS- EN GEWESTBELASTINGEN', 'GEMEENTE-, PROVINCIE- EN PLAATSELIJKE BELASTINGEN', 'ADMINISTRATIEVE GELDBOETE IN FISCALE ZAKEN',
      'MET HET ZEGEL GELIJKGESTELDE TAKSEN', 'BELASTINGEN (MET DE INKOMSTENBELASTINGEN GELIJKGESTELDE)',
      'IMPOTS SUR LES REVENUS', 'TAXE SUR LA VALEUR AJOUTEE', 'ENREGISTREMENT', 'DROITS DE SUCCESSION', 'DOUANES ET ACCISES'];
    const lijst = (s.lijsten && s.lijsten.thesCas1) || [];
    return lijst.filter((o) => namen.some((n) => JE.zonderAccenten(String(o.tekst)).toUpperCase().startsWith(n)));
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

  /** Het zoekveld groeit mee met de tekst (R 11); × alleen als er iets staat. */
  function groeiVeld() {
    const veld = $('#expressie');
    veld.style.height = 'auto';
    veld.style.height = `${veld.scrollHeight}px`;
    $('#knopLeeg').hidden = !veld.value;
  }

  function zetFormulier(z) {
    $('#expressie').value = z.expressie || '';
    groeiVeld();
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
    // Schakelaar (R 11): "Kies…" staat aan voor elke andere periode.
    $$('#periodeKnoppen [data-periode]').forEach((b) => {
      const p = b.dataset.periode;
      b.setAttribute('aria-pressed', String(p === w || (p === 'eigen' && (w === '2000' || w === 'eigen'))));
    });
  }

  // ================================================================ labels, controle, uitleg

  function werkAllesBij(bijVersturen) {
    werkWetVeldenBij(leesFormulier());
    groeiVeld();
    tekenLabels();
    const c = werkControleBij(bijVersturen);
    tekenUitleg();
    tekenThesGekozen();
    tekenSnelknoppen();
    tekenActief();
    werkSamenvattingenBij();
    return c;
  }

  /**
   * Uitleg in gewone taal onder de zoekbalk (R 2b), met wat er naar Juportal gaat en een
   * voorstel uit de woordenlijst NL ↔ FR (nooit automatisch toegevoegd).
   */
  function tekenUitleg() {
    const z = leesFormulier();
    const regels = [];
    const tekst = z.expressie && z.modus !== 'NATURAL' ? JE.operatoren.uitleg(z.expressie, t, z.operator) : '';
    if (tekst) regels.push(el('p', null, tekst));
    if (z.expressie && z.modus !== 'NATURAL') {
      const v = JE.operatoren.naarJuportal(ZV.koppeltekensAfschermen(z.expressie, z.geenAanhalingstekens).expressie);
      if (v.vertaald) regels.push(el('p', { klasse: 'xs zacht' }, t('uit.verstuurd'), ' ', el('code', null, v.expressie)));
    }
    JE.woordenlijst.inExpressie(z.expressie).slice(0, 3).forEach((x, i) => {
      regels.push(el('p', { klasse: 'xs' }, t(x.taal === 'FR' ? 'uit.ookFrans' : 'uit.ookNL', { w: x.vertaling }), ' ',
        el('span', { klasse: 'zacht' }, t('uit.bron', { bron: x.bron })), ' ',
        el('button', { type: 'button', klasse: 'link', data: { voegVertaling: String(i) } }, t('uit.toevoegen'))));
    });
    $('#uitleg').hidden = !regels.length;
    vervangAlsAnders($('#uitlegTekst'), regels);
  }

  /**
   * Alleen opnieuw opbouwen als de inhoud echt verandert. Anders verdwijnt een knop tussen het
   * indrukken en loslaten van de muis (het zoekveld verliest dan de focus en alles wordt herberekend).
   */
  function vervangAlsAnders(houder, inhoud) {
    const tijdelijk = el('div', null, inhoud);
    if (tijdelijk.textContent === houder.textContent && tijdelijk.childElementCount === houder.childElementCount) return;
    JE.vervang(houder, [...tijdelijk.childNodes]);
  }

  /** Actieve criteria als donkere labels met × (R 11). */
  function tekenActief() {
    const z = leesFormulier();
    const chips = [];
    const voeg = (tekst, soort, waarde) => chips.push(el('button', { type: 'button', klasse: 'actief-label', data: { wegActief: soort, waarde: String(waarde) }, 'aria-label': `${t('weghalen')}: ${tekst}` },
      tekst, el('span', { 'aria-hidden': 'true' }, ' ×')));
    for (const [soort, naam] of [['rechtscolleges', 'rechtscolleges'], ['rechtsgebieden', 'rechtsgebieden'], ['types', 'types']]) {
      for (const w of z[soort] || []) voeg(naamInLijst(naam, w), soort, w);
    }
    for (const w of z.jaren || []) voeg(String(w), 'jaren', w);
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    if (thes) voeg(t('sv.gekozen', { n: thes }), 'thes', '');
    if (z.ecli) voeg(`ECLI ${z.ecli}`, 'ecli', '');
    if (z.rolnummer) voeg(z.rolnummer, 'rolnummer', '');
    if (z.datumVan || z.datumTot) {
      const fmt = (iso) => (iso ? iso.split('-').reverse().join('/') : '…');
      voeg(`${fmt(z.datumVan)} – ${fmt(z.datumTot)}`, 'datum', '');
    }
    if (chips.length) chips.push(el('button', { type: 'button', klasse: 'link', data: { actiefWissen: '1' } }, t('actief.wissen')));
    $('#actief').hidden = !chips.length;
    JE.vervang($('#actief'), chips.length ? [el('span', { klasse: 'veldnaam' }, t('actief.titel')), chips] : null);
  }

  /** Eén actief criterium weghalen (label met ×). */
  function verwijderCriterium(soort, waarde) {
    if (['rechtscolleges', 'rechtsgebieden', 'types', 'jaren'].includes(soort)) {
      s.z[soort] = (s.z[soort] || []).filter((w) => String(w) !== waarde);
      if (widgets[soort]) widgets[soort].zetGekozen(s.z[soort]);
    } else if (soort === 'thes') {
      for (const k of ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu']) s.z[k] = [];
      if (widgets.thesaurus) widgets.thesaurus.zetGekozen([]);
    } else if (soort === 'ecli') $('#ecli').value = '';
    else if (soort === 'rolnummer') $('#rolnummer').value = '';
    else if (soort === 'datum') { $('#datumVan').value = ''; $('#datumTot').value = ''; werkPeriodeBij(); }
    werkPatronenBij();
    werkAllesBij();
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
    // Verbetervoorstellen met één klik (R 2d).
    const expr = z.expressie || '';
    const knoppen = [];
    if ((expr.match(/"/g) || []).length % 2) knoppen.push(el('button', { type: 'button', klasse: 'klein', data: { fix: 'aanh' } }, t('fix.aanh')));
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    if (open > 0) knoppen.push(el('button', { type: 'button', klasse: 'klein', data: { fix: 'haak' } }, t('fix.haak')));
    if (JE.operatoren.voorstelPlus(expr)) knoppen.push(el('button', { type: 'button', klasse: 'klein', data: { fix: 'plus' } }, t('fix.plus')));
    vervangAlsAnders($('#controle'), [regels.map(([soort, tekst]) => el('p', { klasse: soort }, tekst)),
      knoppen.length ? el('div', { klasse: 'fix-knoppen' }, knoppen) : null]);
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

  /** Per onderdeel: samenvatting van wat ingevuld is en een bolletje met het aantal criteria (R 11). */
  function werkSamenvattingenBij() {
    const z = leesFormulier();
    const zet = (sleutel, tekst, aantal) => {
      const sv = $(`[data-samenvatting="${sleutel}"]`);
      if (sv) { sv.textContent = tekst || t('sec.leeg'); sv.classList.toggle('leeg', !tekst); }
      const b = $(`[data-badge="${sleutel}"]`);
      if (b) { b.textContent = String(aantal || ''); b.hidden = !aantal; }
    };
    const talen = Object.entries(z.talen || {}).filter(([, v]) => v).map(([k]) => k).join(', ');
    zet('zoekwijze', `${z.modus === 'NATURAL' ? t('sv.zin') : t('sv.exact')} · ${z.operator === 'OR' ? t('sv.of') : t('sv.en')} · ${talen}`, 0);
    const ecli = [z.ecli && 'ECLI', z.rolnummer && t('sv.rol'), z.ecliAangehaald && t('sv.wie')].filter(Boolean);
    zet('ecli', ecli.join(' · '), ecli.length);
    const fmt = (iso) => (iso ? iso.split('-').reverse().join('/') : '…');
    const datum = [(z.datumVan || z.datumTot) && `${fmt(z.datumVan)} – ${fmt(z.datumTot)}`,
      (z.invoerVan || z.invoerTot) && `${t('sv.invoer')} ${fmt(z.invoerVan)} – ${fmt(z.invoerTot)}`].filter(Boolean);
    zet('datum', datum.join(' · '), datum.length);
    const wet = z.basisWetArt || z.basisWet.length;
    zet('wet', wet ? `art. ${z.basisWetArt || '…'}${z.ookInTekst !== false ? ` · ${t('sv.ookTekst')}` : ''}` : '', wet ? 1 : 0);
    const thes = ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu'].reduce((n, k) => n + (z[k] || []).length, 0);
    zet('thesaurus', thes ? t('sv.gekozen', { n: thes }) : '', thes);
    const beperk = [];
    if (z.rechtscolleges.length) beperk.push(z.rechtscolleges.length === 1 ? naamInLijst('rechtscolleges', z.rechtscolleges[0]) : t('sv.rc', { n: z.rechtscolleges.length }));
    if (z.rechtsgebieden.length) beperk.push(z.rechtsgebieden.length === 1 ? naamInLijst('rechtsgebieden', z.rechtsgebieden[0]) : t('sv.rg', { n: z.rechtsgebieden.length }));
    if (z.types.length) beperk.push(t('sv.types', { n: z.types.length }));
    if (z.jaren.length) beperk.push(z.jaren.length === 1 ? z.jaren[0] : t('sv.jaren', { n: z.jaren.length }));
    zet('beperken', beperk.join(' · '), z.rechtscolleges.length + z.rechtsgebieden.length + z.types.length + z.jaren.length);
    zet('weergave', t('sv.weergave', { n: z.perPagina, sort: t('sort.kort.' + z.sortering) }), 0);
  }

  // ================================================================ operatorknoppen

  function operator(op) {
    const veld = $('#expressie');
    const { selectionStart: b, selectionEnd: e, value: v } = veld;
    const selectie = v.slice(b, e);
    let nieuw; let cursor;
    const voorvoegsel = { moet: '+', niet: '-', meer: '>', minder: '<', negatief: '~' }[op];
    const woordOp = { en: t('op.en'), of: t('op.of'), nietw: t('op.nietw') }[op];
    if (woordOp) {
      // EN / OF / NIET op de cursor, met spaties eromheen (R 11, R 2a).
      const voor = v.slice(0, b).replace(/\s+$/, '');
      const na = v.slice(e).replace(/^\s+/, '');
      const midden = `${voor ? ' ' : ''}${woordOp} `;
      nieuw = voor + midden + (selectie ? selectie + (na ? ' ' : '') : '') + na;
      cursor = (voor + midden).length + (selectie ? selectie.length : 0);
    } else if (voorvoegsel) {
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
    // "Nieuw sinds vorige keer" geldt alleen voor de bewaarde zoekopdracht die net werd geopend.
    if (!s.vergelijkVast) s.vergelijk = null;
    s.vergelijkVast = false;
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
    // Juportal traag (R 22): na 45 s een melding met "Opnieuw proberen"; Juportal doet er normaal 15–25 s over.
    clearTimeout(s.traagTimer);
    s.traagTimer = setTimeout(() => { if (s.bezig === d) toonMelding(t('m.traag'), 'info', { knop: t('m.opnieuwZoeken'), bijKnop: () => zoek(true) }); }, 45000);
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
      toonMelding(b.melding || t('m.onbekend'), 'fout', { oplossing: t('m.onbekendOplossing'), knop: t('m.opnieuwZoeken'), bijKnop: () => zoek(true) });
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
    s.filter = { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set(), via: new Set(), taal: new Set(), tekst: '' };
    s.menuOpen = null;
    if ($('#binnenResultaten')) $('#binnenResultaten').value = '';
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
      (!f.via.size || (r.via || []).some((v) => f.via.has(v))) &&
      (!f.tekst || normaal(f.tekst).split(/\s+/).filter(Boolean).every((w) => hooiberg(r).includes(w))));
    const so = s.sorteren;
    if (so !== 'juportal') {
      items = items.slice().sort((a, b) => {
        if (so === 'datum-af') return (b.datum || '').localeCompare(a.datum || '');
        if (so === 'datum-op') return (a.datum || '').localeCompare(b.datum || '');
        if (so === 'raadpl') return (b.raadplegingen || 0) - (a.raadplegingen || 0);
        if (so === 'ecli') return a.ecli.localeCompare(b.ecli);
        return 0;
      });
      if (so === 'mjga') items = eigenRangschikking(items);
    }
    return samenhorend(items);
  }

  /**
   * Eigen rangschikking (A2 33). Vaste, uitlegbare regels (geen verborgen weging):
   *   plaats bij Juportal (relevantie)      0–3 punten
   *   zoekterm in een fiche                  2 punten
   *   hoogte van het rechtscollege           0–2 punten (Cassatie, GwH, RvS, hoven, rechtbanken)
   *   recentheid (jaar van de beslissing)    0–1 punt
   *   raadplegingen (logaritmisch)           0–1 punt
   * "Aantal keer geciteerd" zit er niet in: dat vraagt per beslissing een verzoek naar Juportal.
   */
  function eigenRangschikking(items) {
    const pos = new Map(s.res.items.map((x, i) => [x.ecli, i]));
    const n = Math.max(1, s.res.items.length);
    const termen = ZV.zoektermen(s.res.z.expressie).map((x) => normaal(x).replace(/\*$/, ''));
    const score = (r) => {
      const fiche = normaal(r.fiches.map((f) => f.tekst).join(' '));
      const jaar = parseInt(jaarVan(r), 10) || 1990;
      return 3 * (1 - (pos.get(r.ecli) || 0) / n)
        + (termen.length && termen.some((w) => w && fiche.includes(w)) ? 2 : 0)
        + (5 - JE.bibliotheek.rang(r.hofCode)) * 0.4
        + Math.max(0, Math.min(1, (jaar - 1990) / 40))
        + Math.min(1, Math.log10((r.raadplegingen || 0) + 1) / 4);
    };
    const sc = new Map(items.map((r) => [r.ecli, score(r)]));
    return items.slice().sort((a, b) => sc.get(b.ecli) - sc.get(a.ecli));
  }

  /** Samenhorende documenten (A2 34): de conclusie direct onder het arrest (zelfde zaak). */
  function samenhorend(items) {
    const arrest = (e) => e.replace(':CONC.', ':ARR.');
    const metArrest = new Set(items.filter((r) => r.ecli.includes(':ARR.')).map((r) => r.ecli));
    const concl = new Map();
    for (const r of items) if (r.ecli.includes(':CONC.') && metArrest.has(arrest(r.ecli))) concl.set(arrest(r.ecli), r);
    if (!concl.size) return items;
    const uit = [];
    for (const r of items) {
      if (concl.has(arrest(r.ecli)) && r.ecli.includes(':CONC.')) continue;
      uit.push(r);
      if (concl.has(r.ecli)) uit.push({ ...concl.get(r.ecli), hoortBij: r.ecli });
    }
    return uit;
  }

  /** Tijdlijn per jaar (A2 31): staafjes met het aantal; klik = filter op dat jaar (nogmaals = weg). */
  function tekenTijdlijn(basis) {
    const doos = $('#tijdlijn');
    const jaren = tel(basis, jaarVan).filter(([j]) => /^\d{4}$/.test(j)).sort((a, b) => a[0].localeCompare(b[0]));
    if (jaren.length < 2) { doos.replaceChildren(); doos.hidden = true; return; }
    const max = Math.max(...jaren.map(([, n]) => n));
    doos.hidden = false;
    JE.vervang(doos, jaren.map(([j, n]) => {
      const k = el('button', { type: 'button', klasse: 'tl-jaar', data: { filter: 'jaar', waarde: j }, 'aria-pressed': String(s.filter.jaar.has(j)), 'aria-label': t('tl.jaar', { jaar: j, n }), titel: t('tl.jaar', { jaar: j, n }) },
        el('span', { klasse: 'tl-staaf', 'aria-hidden': 'true' }), el('span', { klasse: 'tl-label', 'aria-hidden': 'true' }, j.slice(2)));
      k.querySelector('.tl-staaf').style.height = `${Math.max(8, Math.round((n / max) * 100))}%`;
      return k;
    }));
  }

  /** "Ook zoeken op" (H 79): zoeklink naar Fisconetplus met dezelfde zoektermen (alleen als aangezet). */
  function tekenOokElders(r) {
    const doos = $('#ookElders');
    const termen = ZV.zoektermen(r.z.expressie).join(' ').trim();
    const l = termen && s.inst.fisconetLinks === true && s.inst.beleid.extraBronnenToegestaan !== false ? JE.links.fisconetZoek(termen, JE.taal) : null;
    JE.vervang(doos, l ? [t('ook.label'), ' ', el('a', { klasse: 'je-ext zoeklink', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, 'Fisconetplus ↗')] : null);
  }

  function tel(items, fn) {
    const m = new Map();
    for (const r of items) { const k = fn(r); m.set(k, (m.get(k) || 0) + 1); }
    return [...m.entries()];
  }

  /** Normaliseren voor "zoeken binnen de resultaten". */
  const normaal = (x) => JE.zonderAccenten(String(x || ''));
  function hooiberg(r) {
    return normaal([r.rechtscollege, r.rolnummer, r.ecli, r.datumTekst,
      ...r.fiches.flatMap((f) => [f.tekst, ...(f.trefwoorden || []), ...(f.vrijeWoorden || [])])].join(' '));
  }

  /** Meervoud van een soort beslissing (voor de samenvattende zin). */
  const MEERVOUD = {
    NL: { arrest: 'arresten', conclusie: 'conclusies', vonnis: 'vonnissen', beschikking: 'beschikkingen', advies: 'adviezen', aanbeveling: 'aanbevelingen', 'rechterlijke beslissing': 'rechterlijke beslissingen', beslissing: 'beslissingen' },
    FR: { arrêt: 'arrêts', conclusions: 'conclusions', jugement: 'jugements', ordonnance: 'ordonnances', avis: 'avis', recommandation: 'recommandations', 'décision judiciaire': 'décisions judiciaires', décision: 'décisions' },
  };
  function soortTelwoord(naam, n) {
    const k = String(naam || '').toLowerCase();
    const mv = (MEERVOUD[JE.taal] || MEERVOUD.NL)[k];
    return `${getal(n)} ${n === 1 || !mv ? k : mv}`;
  }

  /**
   * Eén samenvattende zin uit de cijfers (R 1): alleen feiten; een deel valt weg als er geen
   * duidelijke meerderheid is. Over alle resultaten (cijfers van Juportal) of, als die ontbreken,
   * over de geladen resultaten.
   */
  function samenvattingZin(r, basis) {
    const enkel = r.delen.length === 1 ? r.delen[0] : null;
    const jf = enkel && enkel.filters && enkel.totaal > basis.length ? enkel.filters : null;
    const totaal = jf ? enkel.totaal : basis.length;
    if (totaal < 2) return null;
    const uitFilters = (lijst) => (lijst || []).filter((f) => f.aantal != null).map((f) => [f.tekst, f.aantal]).sort((a, b) => b[1] - a[1]);
    const delen = [];
    const b = (x) => el('strong', null, x);
    // Rechtscollege en rechtsgebied met een duidelijke meerderheid (≥ 50 %)
    const hoven = jf ? uitFilters(jf.rechtscolleges) : tel(basis, (x) => x.rechtscollege || '?').sort((a, c) => c[1] - a[1]);
    const gebieden = jf ? uitFilters(jf.rechtsgebieden) : (enkel && enkel.filters ? uitFilters(enkel.filters.rechtsgebieden) : []);
    const vooral = [];
    if (hoven[0] && hoven[0][1] / totaal >= 0.5) vooral.push(hoven[0]);
    if (gebieden[0] && gebieden[0][1] / totaal >= 0.5 && !/^overige|^autres/i.test(gebieden[0][0])) vooral.push(gebieden[0]);
    if (vooral.length) {
      const stukken = [];
      vooral.forEach(([naam, n], i) => { if (i) stukken.push(t('uit.en')); stukken.push(b(naam), ` (${getal(n)})`); });
      delen.push([t('zin.vooral'), ' ', stukken]);
    }
    // Soorten: de twee grootste als ze samen ≥ 80 % zijn
    const soorten = jf ? uitFilters(jf.types) : tel(basis, typeNaam).sort((a, c) => c[1] - a[1]);
    if (soorten[0]) {
      const twee = soorten.slice(0, 2);
      if (twee.reduce((n, x) => n + x[1], 0) / totaal >= 0.8) {
        delen.push(twee.length === 2 ? [b(soortTelwoord(twee[0][0], twee[0][1])), t('uit.en'), soortTelwoord(twee[1][0], twee[1][1])] : [b(soortTelwoord(twee[0][0], twee[0][1]))]);
      }
    }
    // Taal: alleen als alle resultaten geladen zijn (Juportal geeft geen cijfers per taal).
    const alles = basis.length >= totaal;
    if (alles && basis.length >= 5) {
      const taalTel = tel(basis, (x) => x.taal || 'NL').sort((a, c) => c[1] - a[1]);
      const aandeel = taalTel[0][1] / basis.length;
      const taalNaam = t('b.taalIn.' + taalTel[0][0]);
      if (aandeel === 1) delen.push([t('zin.allesIn'), ' ', b(taalNaam)]);
      else if (aandeel >= 0.9) delen.push([t('zin.bijnaAllesIn'), ' ', b(taalNaam)]);
      else if (aandeel >= 0.7) delen.push([t('zin.vooralIn'), ' ', b(taalNaam)]);
    }
    // Periode: uit de jaarlijst van Juportal als die volledig is (Juportal toont vaak alleen de
    // grootste jaren), anders uit de resultaten als die allemaal geladen zijn; anders weglaten.
    const volledig = (lijst) => (lijst || []).reduce((n, f) => n + (f.aantal || 0), 0) >= totaal;
    const jaarBron = jf && volledig(jf.jaren) ? jf.jaren.map((f) => f.tekst) : (alles ? basis.map(jaarVan) : []);
    const jaren = jaarBron.map((j) => parseInt(j, 10)).filter((j) => j > 1800);
    if (jaren.length) {
      const min = Math.min(...jaren); const max = Math.max(...jaren);
      delen.push(min === max ? [t('zin.uit'), ' ', b(String(min))] : [t('zin.van'), ' ', b(t('zin.vanTot', { van: min, tot: max }))]);
    }
    if (!delen.length) return null;
    const uit = [];
    delen.forEach((d, i) => { if (i) uit.push(' · '); uit.push(d); });
    const eerste = uit[0];
    if (Array.isArray(eerste) && typeof eerste[0] === 'string') eerste[0] = eerste[0].charAt(0).toUpperCase() + eerste[0].slice(1);
    return uit;
  }

  /** Filtergroepen voor de filterbalk: [{ id, label, opties: [[waarde, aantal]], naam(waarde) }]. */
  function filterGroepen(r, basis) {
    const groepen = [
      { id: 'hof', label: t('f.rc'), opties: tel(basis, (x) => x.rechtscollege || '?').sort((a, b) => b[1] - a[1]) },
      { id: 'type', label: t('f.type'), opties: tel(basis, typeNaam).sort((a, b) => b[1] - a[1]) },
      { id: 'soort', label: t('f.soort'), opties: tel(basis.filter(soortVan), soortVan).sort(), naam: (k) => `${k} – ${soortNaam(k)}` },
      { id: 'jaar', label: t('f.jaar'), opties: tel(basis, jaarVan).sort((a, b) => b[0].localeCompare(a[0])) },
      { id: 'taal', label: t('f.taal'), opties: ['NL', 'FR', 'DE'].map((x) => [x, basis.filter((it) => talenVan(it).talen.includes(x)).length]).filter(([, n]) => n), naam: (k) => t('f.taal.' + k) },
    ];
    if (r.delen.length > 1) groepen.push({ id: 'via', label: t('f.via'), opties: r.delen.map((d) => [d.id, basis.filter((x) => x.via.includes(d.id)).length]), naam: (k) => t('via.' + k) });
    const rg = r.delen.length === 1 && r.delen[0].filters ? (r.delen[0].filters.rechtsgebieden || []) : [];
    groepen.push({ id: 'rg', label: t('f.rg'), opties: rg.map((f) => [f.waarde, f.aantal, f.tekst]), alleenJuportal: true });
    return groepen;
  }

  function tekenFilterbalk(r, basis) {
    const groepen = filterGroepen(r, basis);
    s.filterGroepen = groepen;
    const knoppen = [];
    for (const g of groepen) {
      const actief = g.alleenJuportal ? 0 : s.filter[g.id].size;
      // Knoppen zonder bruikbare keuze verbergen (minstens twee mogelijkheden of al actief).
      if (g.opties.length < 2 && !actief) continue;
      let extra = null;
      if (g.id === 'jaar' && !actief) {
        const j = g.opties.map(([k]) => parseInt(k, 10)).filter((x) => x > 1800);
        if (j.length) extra = el('span', { klasse: 'fknop-extra' }, `${Math.min(...j)}–${Math.max(...j)}`);
      }
      knoppen.push(el('button', { type: 'button', klasse: actief ? 'fknop actief' : 'fknop', data: { menu: g.id },
        'aria-expanded': String(s.menuOpen === g.id), 'aria-haspopup': 'true', 'aria-controls': 'filterMenu' },
        g.label, actief ? el('span', { klasse: 'fknop-aantal' }, String(actief)) : null, extra, el('span', { klasse: 'fknop-pijl', 'aria-hidden': 'true' })));
    }
    JE.vervang($('#filterKnoppen'), knoppen);
    tekenFilterMenu();
  }

  /** De uitklaplijst van de open filterknop (één tegelijk). */
  function tekenFilterMenu() {
    const menu = $('#filterMenu');
    const g = (s.filterGroepen || []).find((x) => x.id === s.menuOpen);
    const knop = g && $(`#filterKnoppen [data-menu="${g.id}"]`);
    if (!g || !knop) { menu.hidden = true; menu.replaceChildren(); return; }
    const vink = (waarde, label, aantal) => el('label', { klasse: 'fm-optie' },
      el('input', { type: 'checkbox', data: { fvink: g.id, waarde: String(waarde) }, checked: s.filter[g.id].has(String(waarde)) }),
      el('span', { klasse: 'fm-naam' }, label), el('span', { klasse: 'fm-aantal' }, getal(aantal)));
    let inhoud;
    if (g.id === 'rg') {
      inhoud = [el('p', { klasse: 'xs zacht' }, t('f.rg.uitleg', { totaal: getal(r0().delen[0].totaal) })),
        g.opties.map(([waarde, aantal, tekst]) => el('div', { klasse: 'fm-optie' },
          el('span', { klasse: 'fm-naam' }, tekst), el('span', { klasse: 'fm-aantal' }, aantal != null ? getal(aantal) : ''),
          el('button', { type: 'button', klasse: 'link', data: { herzoekRg: waarde } }, t('f.rg.opnieuw'))))];
    } else if (g.id === 'jaar') {
      const nu = new Date().getFullYear();
      const per = new Map(g.opties);
      const som = (test) => g.opties.filter(([k]) => test(parseInt(k, 10))).reduce((n, x) => n + x[1], 0);
      const snel = [['5', (j) => j > nu - 5], ['10', (j) => j > nu - 10], ['voor2010', (j) => j < 2010]]
        .map(([id, test]) => [id, som(test)]).filter(([, n]) => n);
      const decennia = new Map();
      for (const [k] of g.opties) { const d = Math.floor(parseInt(k, 10) / 10) * 10; if (!decennia.has(d)) decennia.set(d, []); decennia.get(d).push(k); }
      inhoud = [
        snel.length ? el('div', { klasse: 'fm-snel' }, snel.map(([id, n]) => el('button', { type: 'button', klasse: 'rond', data: { jaarSnel: id } }, t('f.jaar.' + id), ' ', el('span', { klasse: 'badge' }, getal(n))))) : null,
        [...decennia.entries()].sort((a, b) => b[0] - a[0]).map(([d, jaren]) => el('details', { klasse: 'fm-decennium', open: decennia.size <= 2 || jaren.some((j) => s.filter.jaar.has(j)) },
          el('summary', null, `${d}–${d + 9}`, ' ', el('span', { klasse: 'fm-aantal' }, getal(jaren.reduce((n, j) => n + per.get(j), 0)))),
          jaren.map((j) => vink(j, j, per.get(j))))),
      ];
    } else {
      inhoud = g.opties.map(([k, n]) => vink(k, g.naam ? g.naam(k) : k, n));
    }
    JE.vervang(menu, el('div', { klasse: 'fm-kop' }, el('strong', null, g.label),
      s.filter[g.id] && s.filter[g.id].size ? el('button', { type: 'button', klasse: 'link', data: { fwis: g.id } }, t('f.wis')) : null), inhoud);
    menu.setAttribute('aria-label', g.label);
    menu.hidden = false;
    // Onder de knop plaatsen (binnen de resultatenkop).
    const kop = $('#resultatenKop').getBoundingClientRect();
    const kr = knop.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(kr.left - kop.left, kop.width - 360))}px`;
    menu.style.top = `${kr.bottom - kop.top + 6}px`;
  }
  const r0 = () => s.res;

  function sluitFilterMenu(focusKnop) {
    const id = s.menuOpen;
    s.menuOpen = null;
    $$('#filterKnoppen [data-menu]').forEach((k) => k.setAttribute('aria-expanded', 'false'));
    tekenFilterMenu();
    if (focusKnop && id) { const k = $(`#filterKnoppen [data-menu="${id}"]`); if (k) k.focus(); }
  }

  /** Rij met actieve filters (R 1): donkere labels met ×, "Alle filters wissen", "45 van 60 getoond". */
  function tekenActieveFilters(getoond, totaal) {
    const chips = [];
    const namen = Object.fromEntries((s.filterGroepen || []).map((g) => [g.id, g]));
    for (const id of ['hof', 'type', 'soort', 'jaar', 'taal', 'via']) {
      for (const w of s.filter[id]) {
        const g = namen[id];
        const tekst = g && g.naam ? g.naam(w) : w;
        chips.push(el('button', { type: 'button', klasse: 'actief-label', data: { wegFilter: id, waarde: w }, 'aria-label': `${t('weghalen')}: ${tekst}` }, tekst, el('span', { 'aria-hidden': 'true' }, ' ×')));
      }
    }
    if (s.filter.tekst) chips.push(el('button', { type: 'button', klasse: 'actief-label', data: { wegFilter: 'tekst', waarde: '' } }, `“${s.filter.tekst}”`, el('span', { 'aria-hidden': 'true' }, ' ×')));
    const box = $('#actieveFilters');
    box.hidden = !chips.length;
    JE.vervang(box, chips.length ? [el('span', { klasse: 'veldnaam' }, t('f.actief')), chips,
      el('button', { type: 'button', klasse: 'link', data: { allesFilters: '1' } }, t('f.allesWissen')),
      el('span', { klasse: 'af-telling' }, t('f.getoond', { n: getal(getoond), van: getal(totaal) }))] : null);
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
    // "Nieuw op Juportal" (R 20): na afloop onthouden welke beslissingen nieuw waren (voor het aantal op de knop).
    if (s.nieuwModus && !bezig) {
      s.nieuwModus = false;
      JE.opslag.schrijf('nieuwLaatste', { tijd: Date.now(), eclis: r.items.map((x) => x.ecli).slice(0, 2000) }).then(werkNieuwKnopBij);
    }

    let titel;
    if (!geladen && !totaal) titel = bezig ? t('res.bezig') : t('res.geen');
    else if (meerdere) {
      const [w, tx] = r.delen;
      titel = t('res.titel2', { wet: getal(w.totaal), tekst: tx.klaar ? getal(tx.totaal) : '…', geladen });
    } else titel = t('res.aantal', { n: getal(totaal) });
    $('#resTitel').textContent = titel;
    JE.vervang($('#resZin'), geladen ? samenvattingZin(r, basis) : null);

    const uitCache = r.delen.filter((d) => d.uitCache);
    const duur = r.delen.filter((d) => !d.uitCache).reduce((n, d) => n + (d.duur || 0), 0);
    $('#resDuur').textContent = duur ? t('res.duurKort', { s: Math.max(1, Math.round(duur / 1000)) }) : '';
    const bron = [];
    if (!geladen && !bezig) bron.push(t('res.geenTip'));
    else {
      if (!meerdere && geladen < totaal) bron.push(t('res.geladenVan', { geladen: getal(geladen), totaal: getal(totaal) }), ' ');
      if (uitCache.length) {
        const tijd = new Date(Math.min(...uitCache.map((d) => d.tijd))).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE', { dateStyle: 'short', timeStyle: 'short' });
        bron.push(t('res.cache', { tijd }), ' ', el('button', { type: 'button', klasse: 'link', id: 'knopOpnieuw' }, t('res.opnieuw')), ' ');
      }
      if (meerdere) bron.push(' ' + t('res.tweeDelen'));
      if (r.delen.some((d) => d.geenVangnet)) bron.push(' ' + t('res.geenVangnet'));
    }
    JE.vervang($('#resBron'), bron);

    tekenFilterbalk(r, basis);
    tekenTijdlijn(basis);
    tekenOokElders(r);
    werkVergelijkingBij(bezig);
    tekenActieveFilters(items.length, basis.length);
    const vb = [...verborgen].filter((h) => r.items.some((x) => x.rechtscollege === h));
    JE.vervang($('#filtersVerborgen'), vb.length ? [el('span', null, t('f.verborgen')),
      vb.map((h) => chip(h, { toonHof: h }, `${t('f.toon')}: ${h}`, { uit: true, terug: true }))] : null);

    const termen = ZV.zoektermen(r.z.expressie);
    for (const e of [...s.gekozenR]) if (!r.items.some((x) => x.ecli === e)) s.gekozenR.delete(e);
    s.zichtbaarR = items;
    werkKeuzeBij();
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
    const gelezen = s.gelezen && s.gelezen.has(r.ecli);
    return el('li', { klasse: `resultaat${soort ? ' soort-' + soort : ''}${s.gekozenR.has(r.ecli) ? ' gekozen' : ''}${gelezen ? ' gelezen' : ''}`, data: { ecli: r.ecli, i }, tabindex: '0',
      'aria-label': `${naam}, ${datum}${r.rolnummer ? ', ' + r.rolnummer : ''}` },
      el('div', { klasse: 'r-kop' },
        el('input', { type: 'checkbox', klasse: 'r-kies', 'aria-label': t('r.kies', { naam: `${naam} ${datum}` }), checked: s.gekozenR.has(r.ecli) }),
        // De kopregel is de link naar de leesweergave van MJGA (punt 9).
        el('h3', null, el('a', { klasse: 'r-titel', href: beslissingLink(r, termen), target: '_blank', rel: 'noopener noreferrer', data: { open: '1' }, titel: t('r.titel.uitleg') },
          el('span', { klasse: 'r-naam' }, naam),
          el('span', { klasse: 'r-datum' }, datum),
          r.rolnummer ? el('span', { klasse: 'r-rol' }, r.rolnummer) : null)),
        el('span', { klasse: 'r-type' }, typeNaam(r), soort ? [' · ', el('span', { titel: soortNaam(soort) }, soort)] : null),
        taalLabel(r),
        metVia ? (r.via || []).map((v) => el('span', { klasse: 'r-via' }, t('via.' + v))) : null,
        r.beschikbaar ? null : el('span', { klasse: 'niet-beschikbaar' }, t('r.nietBeschikbaar')),
        gelezen ? el('span', { klasse: 'r-gelezen' }, t('r.gelezen')) : null,
        r.hoortBij ? el('span', { klasse: 'r-hoortbij' }, t('r.hoortBij')) : null,
        isNieuwSindsVorige(r) ? el('span', { klasse: 'r-nieuw' }, t('r.nieuwSinds')) : null,
        r.raadplegingen != null ? el('span', { klasse: 'r-raadpl' }, t('r.raadpl', { n: getal(r.raadplegingen) })) : null),
      !r.fiches.length ? el('p', { klasse: 'r-geenfiche' }, t('r.geenFiche')) : null,
      zichtbaar.length ? el('div', { klasse: 'r-fiches' }, zichtbaar.map((f, k) => tekenFiche(f, termen, k)),
        zichtbaar.length < r.fiches.length
          ? el('button', { type: 'button', klasse: 'link', data: { actie: 'alleFiches' } }, t('r.alleFiches', { n: r.fiches.length })) : null) : null,
      el('div', { klasse: 'r-acties' },
        el('button', { type: 'button', data: { actie: 'kopieer' }, titel: t('r.kopieer.uitleg') }, t('r.kopieer')),
        el('button', { type: 'button', data: { actie: 'passages' }, 'aria-expanded': String(s.passagesOpen === r.ecli), titel: t('r.passages.uitleg') }, t('r.passages')),
        el('button', { type: 'button', data: { actie: 'bewaar' }, 'aria-pressed': String(s.bewaardeEcli.has(r.ecli)) },
          s.bewaardeEcli.has(r.ecli) ? t('r.bewaard') : t('r.bewaar')),
        r.hofCode === 'CASS' && s.inst.beleid.exportToegestaan
          ? el('a', { href: JE.juportal.pdfUrl(r.ecli, r.taal), target: '_blank', rel: 'noopener noreferrer', titel: t('r.pdf.uitleg') }, t('r.pdf')) : null,
        r.fiches.length ? el('button', { type: 'button', data: { actie: 'open' }, 'aria-expanded': String(stand.open) },
          stand.open ? t('r.fichesInklappen') : t('r.fichesTonen', { n: r.fiches.length })) : null,
        el('button', { type: 'button', data: { actie: 'verberg' }, titel: t('r.verberg.uitleg') }, t('r.verberg', { rc: naam })),
        el('a', { klasse: 'r-origineel', href: origineelLink(r), target: '_blank', rel: 'noopener noreferrer', titel: t('r.origineel.uitleg') }, t('r.origineel'))),
      s.passagesOpen === r.ecli ? el('div', { klasse: 'r-passages', 'aria-live': 'polite' }, s.passagesInhoud || t('r.passagesLaden')) : null,
      el('div', { klasse: 'r-ecli' }, r.ecli));
  }

  // ------------------------------------------------------------------ passages en voorbeeld (A2 38, 29)
  /**
   * Passages met de zoekterm (A2 38): één beslissing per keer, alleen na een klik, uit de tijdelijke
   * opslag als ze al eerder werd opgehaald. "Hele tekst" opent de tekst hier in een venster (A2 29).
   */
  async function toonPassages(r) {
    if (s.passagesOpen === r.ecli) { s.passagesOpen = null; tekenResultaten(); focusResultaat(s.actief); return; }
    s.passagesOpen = r.ecli; s.passagesInhoud = null;
    tekenResultaten(); focusResultaat(s.actief);
    let v;
    try { v = await JE.ophalen.beslissing(r.ecli, r.taal); } catch (e) {
      s.passagesInhoud = el('p', { klasse: 'fout-tekst' }, t('r.passagesFout', { fout: e.message }));
      tekenResultaten(); return;
    }
    s.voorbeeld = v;
    const termen = ZV.zoektermen(s.res.z.expressie).map((x) => normaal(x).replace(/\*$/, '')).filter((x) => x.length >= 3);
    const alineas = (v.blokken || []).filter((b) => b.soort === 'p').map((b) => b.tekst);
    const treffers = termen.length ? alineas.filter((a) => termen.some((w) => normaal(a).includes(w))).slice(0, 5) : [];
    s.passagesInhoud = [
      treffers.length ? el('ol', null, treffers.map((a) => el('li', null, markeer(a.length > 600 ? a.slice(0, 600) + '…' : a, ZV.zoektermen(s.res.z.expressie)))))
        : el('p', { klasse: 'zacht' }, termen.length ? t('r.passagesGeen') : t('r.passagesGeenTermen')),
      el('button', { type: 'button', klasse: 'klein', data: { actie: 'heleTekst' } }, t('r.heleTekst')),
    ];
    if (s.passagesOpen === r.ecli) { tekenResultaten(); focusResultaat(s.actief); }
  }
  function toonHeleTekst(r) {
    const v = s.voorbeeld && s.voorbeeld.ecli === r.ecli ? s.voorbeeld : null;
    if (!v) return;
    const termen = ZV.zoektermen(s.res.z.expressie);
    const dlg = el('dialog', { klasse: 'lees-dlg', 'aria-labelledby': 'vbTitel' },
      el('div', { klasse: 'lees-dlg-kop' }, el('h2', { id: 'vbTitel' }, JE.uitvoer.referentie({ ...r, ...v }, s.inst)),
        el('button', { type: 'button', data: { sluit: '1' } }, t('sluiten'))),
      el('div', { klasse: 'lees-dlg-tekst' },
        el('p', { klasse: 'zacht klein' }, el('a', { href: beslissingLink(r, termen), target: '_blank', rel: 'noopener noreferrer' }, t('bib.openLees'))),
        (v.blokken || []).map((b) => el(b.soort === 'kop1' ? 'h3' : b.soort === 'kop2' ? 'h4' : 'p', null, b.soort === 'p' ? markeer(b.tekst, termen) : b.tekst))));
    dlg.querySelector('[data-sluit]').addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  // ------------------------------------------------------------------ bewaarde zoekopdracht: nieuw sinds vorige keer (F 76)
  function isNieuwSindsVorige(r) {
    return !!(s.vergelijk && s.vergelijk.vorige && s.vergelijk.vorige.size && !s.vergelijk.vorige.has(r.ecli));
  }
  /** Na afloop van een herhaalde bewaarde zoekopdracht: de gevonden ECLI's onthouden voor de volgende keer. */
  async function werkVergelijkingBij(bezig) {
    if (!s.vergelijk || bezig || s.vergelijk.bewaard || !s.res) return;
    s.vergelijk.bewaard = true;
    const alles = (await JE.opslag.lees('bewaardGezien', {})) || {};
    alles[s.vergelijk.sleutel] = [...new Set([...(s.vergelijk.vorige || []), ...s.res.items.map((x) => x.ecli)])].slice(-3000);
    const sleutels = Object.keys(alles);
    for (const k of sleutels.slice(0, Math.max(0, sleutels.length - 200))) delete alles[k];
    await JE.opslag.schrijf('bewaardGezien', alles);
  }

  // ------------------------------------------------------------------ kant-en-klare fiscale zoekopdrachten (E 70)
  /**
   * VOORSTEL, na te kijken: de artikelnummers komen uit de functielijst van de gebruiker (FUNCTIES.md,
   * punt 70) en moeten nagekeken worden op de geldende tekst. Elke regel = één zoekopdracht op artikel.
   */
  const KANT_KLAAR = [
    ['kk.aanslagtermijn', ['art. 353 WIB 92', 'art. 354 WIB 92', 'art. 358 WIB 92']],
    ['kk.nieuweAanslag', ['art. 355 WIB 92', 'art. 356 WIB 92']],
    ['kk.bezwaar', ['art. 366 WIB 92', 'art. 376 WIB 92']],
    ['kk.beroep', ['art. 1385decies Ger.W.', 'art. 1385undecies Ger.W.']],
    ['kk.antimisbruik', ['art. 344 WIB 92']],
  ];
  function openKantKlaar() {
    const dlg = el('dialog', { klasse: 'download-dlg', 'aria-labelledby': 'kkTitel' },
      el('h2', { id: 'kkTitel' }, t('kk.titel')),
      el('p', { klasse: 'let-op-tekst' }, t('kk.letop')),
      KANT_KLAAR.map(([k, artikels]) => el('section', { klasse: 'kk-groep' }, el('h3', { klasse: 'klein' }, t(k)),
        el('div', { klasse: 'knoppen' }, artikels.map((a) => el('button', { type: 'button', klasse: 'klein', data: { kk: a } }, a))))),
      el('div', { klasse: 'knoppen' }, el('button', { type: 'button', data: { kkSluit: '1' } }, t('sluiten'))));
    dlg.addEventListener('click', (e) => {
      const k = e.target.closest('button');
      if (!k || !e.isTrusted) return;
      if (k.dataset.kkSluit) { dlg.close(); return; }
      if (k.dataset.kk) { dlg.close(); laadZoekopdracht({ ...ZV.leeg(), wetsartikelTekst: k.dataset.kk, rechtsgebieden: [] }, false); }
    });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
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
      // Welkomstscherm: naam en vermelding dat MJGA onafhankelijk is (de volledige naam staat enkel in Hulp).
      { doel: null, titel: t('tour.0.titel'), tekst: t('tour.0.tekst'), extra: t('naam.onafhankelijk') },
      { doel: '.zoekveld', titel: t('tour.1.titel'), tekst: t('tour.1.tekst'), voor: sluitDetails },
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

  /** "Bewaard en geschiedenis": drie tabbladen (R 15). */
  async function openBewaard(tab) {
    s.bwTab = tab || s.bwTab || 'zoek';
    await tekenBewaard();
    const dlg = $('#dlgBewaard');
    if (!dlg.open) dlg.showModal();
    const actieveTab = $(`#dlgBewaard [data-tab="${s.bwTab}"]`);
    if (actieveTab) actieveTab.focus();
  }

  async function tekenBewaard() {
    for (const b of $$('#dlgBewaard [role="tab"]')) {
      const aan = b.dataset.tab === s.bwTab;
      b.setAttribute('aria-selected', String(aan));
      b.tabIndex = aan ? 0 : -1;
    }
    const panelen = { zoek: '#paneelZoek', besl: '#paneelBesl', mark: '#paneelMark', gesch: '#paneelGesch' };
    for (const [k, sel] of Object.entries(panelen)) $(sel).hidden = k !== s.bwTab;
    const datum = (ms) => new Date(ms).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE', { dateStyle: 'short', timeStyle: 'short' });
    const knopK = (data, label, extra) => el('button', { type: 'button', klasse: 'klein', data, ...(extra || {}) }, label);
    const allesWissen = (soort) => el('div', { klasse: 'bw-onder' }, el('button', { type: 'button', klasse: 'link gevaar', data: { bwWis: soort } }, t('bw.allesWissen')));
    const naamVeld = (soort, sleutel, naam) => el('strong', { klasse: 'bw-naam', data: { bwNaam: soort, sleutel } }, naam);

    if (s.bwTab === 'zoek') {
      const lijst = await JE.opslag.lees('bewaard', []);
      JE.vervang($('#paneelZoek'), lijst.length ? [el('ul', { klasse: 'lijst' }, lijst.map((b) => el('li', null,
        el('span', { klasse: 'wat' }, naamVeld('zoek', b.sleutel, b.naam), el('small', null, korteBeschrijving(b.z))),
        knopK({ bwZoek: b.sleutel }, t('bw.opnieuw')),
        knopK({ bwHernoem: 'zoek', sleutel: b.sleutel }, t('bw.hernoem')),
        knopK({ linkBewaard: b.sleutel }, t('bewaard.link'), { titel: t('bewaard.link.uitleg') }),
        knopK({ bwWeg: 'zoek', sleutel: b.sleutel }, t('bw.weg'))))), allesWissen('zoek')]
        : el('div', { klasse: 'bw-leeg' }, el('p', null, t('bw.leeg.zoek'))));
    } else if (s.bwTab === 'besl') {
      const lijst = await JE.opslag.bewaardeBeslissingen();
      // "Lees later" (R 17): eigen lijstje bovenaan.
      const later = await JE.opslag.leesLater();
      const laterBlok = later.length ? [el('h3', { klasse: 'klein' }, t('bw.leesLater', { n: later.length })), el('ul', { klasse: 'lijst' }, later.map((b) => el('li', null,
        el('span', { klasse: 'wat' }, el('strong', null, `${b.rechtscollege} ${b.datumTekst || (b.datum ? JE.isoNaarTekst(b.datum, JE.taal) : '')}`.trim()),
          el('small', null, [b.rolnummer, b.ecli].filter(Boolean).join(' · '))),
        el('a', { klasse: 'knoplink klein', href: JE.juportal.veiligeUrl(b.url) || JE.juportal.beslissingUrl(b.ecli, b.taal), target: '_blank', rel: 'noopener noreferrer' }, t('bw.openen')),
        knopK({ bwLater: b.ecli }, t('bw.weg'))))), el('h3', { klasse: 'klein' }, t('bw.bewaardeBesl'))] : null;
      JE.vervang($('#paneelBesl'), laterBlok, lijst.length ? [el('ul', { klasse: 'lijst' }, lijst.map((b) => el('li', null,
        el('span', { klasse: 'wat' }, naamVeld('besl', b.ecli, b.naam || `${b.rechtscollege} ${b.datumTekst || (b.datum ? JE.isoNaarTekst(b.datum, JE.taal) : '')}`.trim()),
          el('small', null, [b.rolnummer, b.ecli].filter(Boolean).join(' · '))),
        el('a', { klasse: 'knoplink klein', href: JE.juportal.veiligeUrl(b.url) || JE.juportal.beslissingUrl(b.ecli, b.taal), target: '_blank', rel: 'noopener noreferrer' }, t('bw.openen')),
        knopK({ bwHernoem: 'besl', sleutel: b.ecli }, t('bw.hernoem')),
        knopK({ bwWeg: 'besl', sleutel: b.ecli }, t('bw.weg'))))), allesWissen('besl')]
        : el('div', { klasse: 'bw-leeg' }, el('p', null, t('bw.leeg.besl'))));
    } else if (s.bwTab === 'mark') {
      await tekenMarkeringen();
    } else {
      const aan = s.inst.geschiedenisBijhouden === true;
      const lijst = await JE.opslag.lees('geschiedenis', []);
      const melding = aan ? null : el('div', { klasse: 'bw-melding', role: 'status' }, el('p', null, t('bw.gesch.uit')),
        el('button', { type: 'button', klasse: 'primair klein', data: { bwGeschAan: '1' } }, t('bw.gesch.aanzetten')));
      JE.vervang($('#paneelGesch'), melding, lijst.length ? [el('ul', { klasse: 'lijst' }, lijst.map((g) => el('li', null,
        el('span', { klasse: 'wat' }, korteBeschrijving(g.z), el('small', null, datum(g.tijd), g.totaal != null ? ` · ${t('bewaard.aantal', { n: g.totaal })}` : '')),
        knopK({ bwGesch: g.sleutel }, t('bw.opnieuw')),
        knopK({ bwWeg: 'gesch', sleutel: g.sleutel }, t('bw.weg'))))), allesWissen('gesch')]
        : (aan ? el('div', { klasse: 'bw-leeg' }, el('p', null, t('bw.leeg.gesch'))) : null));
    }
  }

  /** Overzicht van alle markeringen (R 3, C 58–60): per beslissing, filter per kleur, export als citaten. */
  async function tekenMarkeringen() {
    const alles = await JE.opslag.alleMarkeringen();
    const kleur = s.mkFilter || '';
    const notities = s.inst.notitiesAan !== false && s.inst.beleid.notitiesToegestaan !== false;
    const betekenis = (k) => JE.markeringen.betekenis(k, s.inst.markeerBetekenissen, t);
    const groepen = Object.entries(alles).map(([ecli, v]) => ({ ecli, info: v.info, items: v.items.filter((m) => !kleur || m.kleur === kleur) }))
      .filter((g) => g.items.length).sort((a, b) => Math.max(...b.items.map((m) => m.tijd)) - Math.max(...a.items.map((m) => m.tijd)));
    const totaal = Object.values(alles).reduce((n, v) => n + v.items.length, 0);
    const filter = el('div', { klasse: 'mk-filter', role: 'group', 'aria-label': t('mk.filter') },
      el('button', { type: 'button', klasse: 'klein', data: { mkFilter: '' }, 'aria-pressed': String(!kleur) }, t('mk.alleKleuren')),
      JE.markeringen.KLEUREN.map((k) => el('button', { type: 'button', klasse: 'klein', data: { mkFilter: k }, 'aria-pressed': String(kleur === k) },
        el('span', { klasse: `mk-stip mk-${k}`, 'aria-hidden': 'true' }), ' ', betekenis(k))));
    if (!totaal) { JE.vervang($('#paneelMark'), el('div', { klasse: 'bw-leeg' }, el('p', null, t('bw.leeg.mark')))); return; }
    JE.vervang($('#paneelMark'), filter,
      groepen.map((g) => el('section', { klasse: 'mk-groep' },
        el('h3', { klasse: 'klein' }, g.info.url ? el('a', { href: JE.juportal.veiligeUrl(g.info.url), target: '_blank', rel: 'noopener noreferrer' }, mkReferentie(g.info, '')) : mkReferentie(g.info, '')),
        el('ul', { klasse: 'lijst mk-items' }, g.items.map((m) => el('li', null,
          el('span', { klasse: 'wat' },
            el('span', null, el('span', { klasse: `mk-stip mk-${m.kleur}`, titel: betekenis(m.kleur), 'aria-label': betekenis(m.kleur) }), ' ', `“${m.exact.replace(/\s+/g, ' ').trim().slice(0, 400)}”`),
            el('small', null, [betekenis(m.kleur), m.nr ? t('cit.punt', { nr: m.nr }) : '', m.taal].filter(Boolean).join(' · ')),
            notities && m.notitie ? el('small', { klasse: 'mk-notitie-tekst' }, m.notitie) : null),
          notities ? el('button', { type: 'button', klasse: 'klein', data: { mkNotitie: g.ecli, mk: m.id } }, m.notitie ? t('mk.notitieWijzig') : t('mk.notitieSchrijven')) : null,
          el('button', { type: 'button', klasse: 'klein', data: { mkKopieer: g.ecli, mk: m.id } }, t('mk.kopieer')),
          el('button', { type: 'button', klasse: 'klein', data: { mkWeg: g.ecli, mk: m.id } }, t('mk.verwijder'))))),
        el('button', { type: 'button', klasse: 'klein', data: { mkKopieer: g.ecli } }, t('mk.kopieerDeze')))),
      el('div', { klasse: 'bw-onder' }, el('button', { type: 'button', klasse: 'klein', data: { mkKopieer: '*' } }, t('mk.kopieerAlleZicht'))));
  }

  /** Notitie bij een markering bewerken (alleen op deze pagina van de extensie, BR6-02). */
  async function notitieBewerken(ecli, id, knopEl) {
    const alles = await JE.opslag.alleMarkeringen();
    const v = alles[ecli];
    const m = v && v.items.find((x) => x.id === id);
    if (!m) return;
    const veld = el('textarea', { 'aria-label': t('mk.notitie') });
    veld.value = m.notitie;
    const bewaar = el('button', { type: 'button', klasse: 'klein primair' }, t('mk.notitieBewaar'));
    const vak = el('div', { klasse: 'mk-notitie-bewerk' }, el('p', { klasse: 'xs let-op-tekst' }, t('mk.notitieLet')), veld, bewaar);
    knopEl.replaceWith(vak);
    veld.focus();
    bewaar.addEventListener('click', async () => {
      await JE.opslag.bewaarMarkering(ecli, v.info, { ...m, notitie: veld.value });
      tekenBewaard();
    });
  }

  function mkReferentie(info, nr) {
    return JE.citaat.vanInfo(info, nr, { sjabloon: s.inst.citeerSjabloon, afkortingen: s.inst.afkortingen, taal: 'NL' }, (n) => JE.citaat.punt(n));
  }

  async function kopieerMarkeringen(ecli, id, knopEl) {
    const alles = await JE.opslag.alleMarkeringen();
    const kleur = s.mkFilter || '';
    const lijst = [];
    for (const [e, v] of Object.entries(alles)) {
      if (ecli !== '*' && e !== ecli) continue;
      for (const m of v.items) if ((!id || m.id === id) && (id || !kleur || m.kleur === kleur)) lijst.push({ info: v.info, m });
    }
    if (!lijst.length) return;
    const notities = s.inst.notitiesAan !== false && s.inst.beleid.notitiesToegestaan !== false;
    const tekstC = JE.markeringen.alsCitaten(lijst, (info, nr) => mkReferentie(info, nr), { betekenis: (k) => JE.markeringen.betekenis(k, s.inst.markeerBetekenissen, t), metNotitie: notities });
    await JE.citaat.kopieer(tekstC, lijst.length === 1 ? lijst[0].info.url : '');
    const oud = knopEl.textContent;
    knopEl.textContent = t('bewaard.gekopieerd');
    setTimeout(() => { if (knopEl.isConnected) knopEl.textContent = oud; }, 2500);
  }

  // ================================================================ herinneringen (R 22)
  /** "Wat is nieuw" na een update, en één keer per maand een herinnering om een back-up te maken. */
  async function toonHerinneringen() {
    const versie = await JE.opslag.lees('watIsNieuw', null);
    if (versie) {
      await JE.opslag.schrijf('watIsNieuw', null);
      toonMelding(t('wn.melding', { versie: String(versie).slice(0, 20) }), 'ok', { knop: t('wn.knop'), bijKnop: openWatIsNieuw });
      return;
    }
    const nu = Date.now(); const MAAND = 30 * 864e5;
    if (!s.inst.backupHerinnerd) { await JE.opslag.bewaarInstellingen({ backupHerinnerd: nu }); return; }
    if (nu - (s.inst.laatsteBackup || 0) < MAAND || nu - s.inst.backupHerinnerd < MAAND) return;
    let aantal = 0;
    try { aantal = (await JE.bibliotheek.alle()).length + Object.keys(await JE.opslag.alleMarkeringen()).length; } catch (e) { aantal = 0; }
    if (!aantal) return;
    s.inst.backupHerinnerd = nu;
    await JE.opslag.bewaarInstellingen({ backupHerinnerd: nu });
    toonMelding(t('m.backup'), 'info', { knop: t('m.backupKnop'), bijKnop: () => window.open('bibliotheek.html', '_blank') });
  }
  function openWatIsNieuw() {
    const dlg = el('dialog', { 'aria-labelledby': 'wnTitel' },
      el('h2', { id: 'wnTitel' }, t('wn.titel', { versie: JE.api.runtime.getManifest().version })),
      el('ul', null, t('wn.lijst').split('|').map((x) => el('li', null, x.trim()))),
      el('form', { klasse: 'onderaan' }, el('button', { type: 'button', klasse: 'primair' }, t('sluiten'))));
    dlg.querySelector('button').addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  // ================================================================ "Nieuw op Juportal" (R 20)
  /** Gelezen markeren (A2 39): lokaal, enkel ECLI's, hoogstens 5000. */
  async function markeerGelezen(eclis) {
    for (const e of eclis) s.gelezen.add(e);
    await JE.opslag.schrijf('gelezen', [...s.gelezen].slice(-5000));
    werkNieuwKnopBij();
  }
  /** Aantal nieuwe (nog niet gelezen) beslissingen van de laatste keer "Nieuw op Juportal". */
  async function werkNieuwKnopBij() {
    const laatste = await JE.opslag.lees('nieuwLaatste', null);
    const n = laatste && Array.isArray(laatste.eclis) ? laatste.eclis.filter((e) => !s.gelezen.has(e)).length : 0;
    const k = $('#knopNieuw');
    if (k) JE.vervang(k, t('nieuw.knop'), n ? [' ', el('span', { klasse: 'badge', 'aria-label': t('nieuw.aantal', { n }) }, String(n))] : null);
  }
  function datumMin(dagen) { const d = new Date(Date.now() - dagen * 864e5); return d.toISOString().slice(0, 10); }
  /** Venster: periode, rechtsgebied, rechtscollege; zoeken pas na een klik op "Tonen" (regel 2). */
  function openNieuw() {
    const f = s.inst.nieuwFilter && typeof s.inst.nieuwFilter === 'object' ? s.inst.nieuwFilter : {};
    const opties = (lijst, gekozen) => [el('option', { value: '' }, t('nieuw.alle')),
      ((s.lijsten && s.lijsten[lijst]) || []).map((o) => el('option', { value: String(o.waarde) }, String(o.tekst).replace(/\s*-\s*\d[\d.]*\s*publicatie.*$/i, '')))];
    const dlg = el('dialog', { klasse: 'download-dlg', 'aria-labelledby': 'nieuwTitel' },
      el('h2', { id: 'nieuwTitel' }, t('nieuw.titel')),
      el('p', { klasse: 'hint' }, t('nieuw.uitleg')),
      el('fieldset', null, el('legend', null, t('nieuw.periode')),
        ['7', '30', '90'].map((d) => el('label', { klasse: 'rij' }, el('input', { type: 'radio', name: 'dagen', value: d, checked: String(f.dagen || '7') === d }), ' ', t('nieuw.dagen', { n: d })))),
      el('label', { klasse: 'veld' }, el('span', null, t('nieuw.rechtsgebied')), el('select', { name: 'rg' }, opties('rechtsgebieden'))),
      el('label', { klasse: 'veld' }, el('span', null, t('nieuw.rechtscollege')), el('select', { name: 'rc' }, opties('rechtscolleges'))),
      el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', name: 'onthoud', checked: true }), ' ', t('nieuw.onthoud')),
      el('div', { klasse: 'knoppen' },
        el('button', { type: 'button', klasse: 'primair', data: { nieuw: 'toon' } }, t('nieuw.toon')),
        el('button', { type: 'button', data: { nieuw: 'gelezen' } }, t('nieuw.allesGelezen')),
        el('button', { type: 'button', data: { nieuw: 'sluit' } }, t('sluiten'))));
    document.body.append(dlg);
    dlg.querySelector('select[name="rg"]').value = f.rg || '';
    dlg.querySelector('select[name="rc"]').value = f.rc || '';
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', async (e) => {
      const k = e.target.closest('button[data-nieuw]');
      if (!k || !e.isTrusted) return;
      if (k.dataset.nieuw === 'sluit') { dlg.close(); return; }
      if (k.dataset.nieuw === 'gelezen') {
        const laatste = await JE.opslag.lees('nieuwLaatste', null);
        if (laatste && Array.isArray(laatste.eclis)) await markeerGelezen(laatste.eclis);
        if (s.res) tekenResultaten();
        dlg.close();
        return;
      }
      const keuze = { dagen: dlg.querySelector('input[name="dagen"]:checked').value, rg: dlg.querySelector('select[name="rg"]').value, rc: dlg.querySelector('select[name="rc"]').value };
      if (dlg.querySelector('input[name="onthoud"]').checked) { s.inst.nieuwFilter = keuze; await JE.opslag.bewaarInstellingen({ nieuwFilter: keuze }); }
      dlg.close();
      // Eén zoekopdracht via het echte formulier; dezelfde opdracht op dezelfde dag komt uit de tijdelijke opslag.
      s.nieuwModus = true;
      laadZoekopdracht({ ...ZV.leeg(), invoerVan: datumMin(Number(keuze.dagen) || 7), rechtsgebieden: keuze.rg ? [keuze.rg] : [], rechtscolleges: keuze.rc ? [keuze.rc] : [], sortering: 'DATEPUB', richting: 'DESC' }, true);
    });
    dlg.showModal();
  }

  /** Selectie in de resultaten (L 107): teller, "alles selecteren", knop "Download selectie". */
  function werkKeuzeBij() {
    const n = s.gekozenR.size;
    const zichtbaar = s.zichtbaarR || [];
    $('#kiesAantal').textContent = n ? t('r.gekozen', { n }) : '';
    $('#knopDownloadSel').disabled = !n;
    $('#knopDownloadSel').hidden = !s.inst.beleid.exportToegestaan;
    const alles = $('#kiesAlles');
    alles.checked = n > 0 && zichtbaar.every((x) => s.gekozenR.has(x.ecli));
    alles.indeterminate = n > 0 && !alles.checked;
  }

  /** Naam ter plekke wijzigen (Enter = bewaren, Esc = annuleren). */
  function hernoem(soort, sleutel) {
    const naamEl = $(`#dlgBewaard [data-bw-naam="${soort}"][data-sleutel="${CSS.escape(sleutel)}"]`);
    if (!naamEl) return;
    const invoer = el('input', { type: 'text', value: naamEl.textContent, 'aria-label': t('bw.hernoem') });
    naamEl.replaceWith(invoer);
    invoer.focus(); invoer.select();
    let klaar = false;
    const bewaar = async (ok) => {
      if (klaar) return;
      klaar = true;
      const naam = invoer.value.trim().slice(0, 200);
      if (ok && naam) {
        if (soort === 'zoek') await JE.opslag.hernoemBewaard(sleutel, naam);
        else await JE.opslag.hernoemBeslissing(sleutel, naam);
      }
      tekenBewaard();
    };
    invoer.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); bewaar(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); bewaar(false); } });
    invoer.addEventListener('blur', () => bewaar(true));
  }

  function laadZoekopdracht(z, meteenZoeken) {
    s.z = ZV.schoonZoekopdracht(z);
    zetFormulier(s.z);
    if ($('#dlgBewaard').open) $('#dlgBewaard').close();
    if (meteenZoeken) { zoek(false); return; } // na een klik op 'Opnieuw zoeken'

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
      if (e.key === 'Enter' && e.target.matches('input[type="text"], input[type="date"]') && !e.target.closest('#hulpZoek')) { e.preventDefault(); zoek(false); }
      // Zoekveld (textarea): Enter = zoeken, Shift+Enter = gewoon een spatie (geen nieuwe regels).
      if (e.key === 'Enter' && e.target.id === 'expressie') { e.preventDefault(); if (!e.shiftKey) zoek(false); }
    });
    $('#expressie').addEventListener('input', groeiVeld);
    $('#knopLeeg').addEventListener('click', () => { $('#expressie').value = ''; werkAllesBij(); $('#expressie').focus(); });
    $('#knopHoe').addEventListener('click', (e) => {
      const hulp = $('#hulpZoek');
      hulp.hidden = !hulp.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!hulp.hidden));
    });
    $('#knopBouw').addEventListener('click', () => {
      let expr = JE.operatoren.bouw({ alle: $('#bouwAlle').value, zin: $('#bouwZin').value, eenVan: $('#bouwEenVan').value, geen: $('#bouwGeen').value });
      if (!expr) return;
      if (JE.taal === 'FR') expr = expr.replace(/\bEN\b/g, 'ET').replace(/\bOF\b/g, 'OU').replace(/\bNIET\b/g, 'SAUF');
      $('#expressie').value = expr;
      werkAllesBij();
      $('#expressie').focus();
    });
    $$('#periodeKnoppen [data-periode]').forEach((b) => b.addEventListener('click', () => {
      const p = b.dataset.periode;
      if (p === 'eigen') { $('#secDatum').open = true; $('#datumVan').focus(); return; }
      $('#datumVan').value = periodeDatum(p);
      $('#datumTot').value = '';
      werkPeriodeBij();
      werkAllesBij();
    }));
    $('#binnenResultaten').addEventListener('input', (e) => { s.filter.tekst = e.target.value.trim().slice(0, 200); tekenResultaten(); });
    $('#filterMenu').addEventListener('change', (e) => {
      const d = e.target.dataset;
      if (!d.fvink) return;
      const set = s.filter[d.fvink];
      if (e.target.checked) set.add(d.waarde); else set.delete(d.waarde);
      tekenResultaten();
      const terug = $(`#filterMenu [data-fvink="${d.fvink}"][data-waarde="${CSS.escape(d.waarde)}"]`);
      if (terug) terug.focus();
    });
    // Filtermenu: Esc of klik ernaast sluit het (R 1).
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && s.menuOpen) { e.preventDefault(); sluitFilterMenu(true); } }, true);
    document.addEventListener('click', (e) => {
      if (s.menuOpen && !e.target.closest('#filterMenu') && !e.target.closest('#filterKnoppen')) sluitFilterMenu(false);
    });
    // Tabbladen in "Bewaard en geschiedenis": pijltjes links/rechts.
    $('#dlgBewaard .tabs').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = ['zoek', 'besl', 'mark', 'gesch'];
      const i = tabs.indexOf(s.bwTab);
      openBewaard(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]);
    });

    $$('.invoegen [data-op]').forEach((b) => b.addEventListener('click', () => operator(b.dataset.op)));
    $$('[data-thes]').forEach((b) => b.addEventListener('click', () => { s.thesTab = b.dataset.thes; toonThesaurus(); }));

    document.addEventListener('keydown', sneltoets);
    document.addEventListener('focusin', (e) => {
      const li = e.target.closest && e.target.closest('.resultaat');
      if (li) s.actief = parseInt(li.dataset.i, 10);
    });

    // Selectievakjes in de resultaten; Shift-klik selecteert een reeks (L 107).
    $('#lijst').addEventListener('click', (e) => {
      if (!e.target.matches || !e.target.matches('.r-kies')) return;
      const li = e.target.closest('.resultaat');
      const i = parseInt(li.dataset.i, 10);
      const zichtbaar = s.zichtbaarR || [];
      if (e.shiftKey && s.laatsteKies >= 0) {
        for (let k = Math.min(s.laatsteKies, i); k <= Math.max(s.laatsteKies, i); k++) {
          if (!zichtbaar[k]) continue;
          if (e.target.checked) s.gekozenR.add(zichtbaar[k].ecli); else s.gekozenR.delete(zichtbaar[k].ecli);
        }
        tekenResultaten();
      } else {
        if (e.target.checked) s.gekozenR.add(li.dataset.ecli); else s.gekozenR.delete(li.dataset.ecli);
        li.classList.toggle('gekozen', e.target.checked);
        werkKeuzeBij();
      }
      s.laatsteKies = i;
    });
    $('#kiesAlles').addEventListener('change', (e) => {
      for (const x of s.zichtbaarR || []) { if (e.target.checked) s.gekozenR.add(x.ecli); else s.gekozenR.delete(x.ecli); }
      tekenResultaten();
    });
    $('#knopDownloadSel').addEventListener('click', () => {
      const items = (s.res ? s.res.items : []).filter((x) => s.gekozenR.has(x.ecli));
      JE.download.open(items, s.inst, { bron: 'resultaten' });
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
        else if (d.actie === 'passages') toonPassages(r);
        else if (d.actie === 'heleTekst') toonHeleTekst(r);
        else if (d.actie === 'bewaar') {
          if (s.bewaardeEcli.has(r.ecli)) { await JE.opslag.verwijderBeslissing(r.ecli); s.bewaardeEcli.delete(r.ecli); await JE.bibliotheek.verwijder(r.ecli).catch(() => {}); }
          else {
            await JE.opslag.bewaarBeslissing(r); s.bewaardeEcli.add(r.ecli);
            // Bibliotheek (R 4): meteen bewaren, de volledige tekst daarna ophalen (één verzoek, na deze klik).
            await JE.bibliotheek.bewaar({ ...r, blokken: [] }).catch(() => {});
            JE.ophalen.beslissing(r.ecli, r.taal).then((v) => JE.bibliotheek.bewaar({ ...r, ...v, ecli: r.ecli })).catch(() => {});
            toonMelding(t('m.beslissingBewaardBib'), 'ok', { duur: 4000 });
          }
          tekenResultaten();
          focusResultaat(s.actief);
        }
      } else if (d.menu) {
        s.menuOpen = s.menuOpen === d.menu ? null : d.menu;
        tekenFilterbalk(s.res, s.res.items.filter((x) => !new Set(s.inst.verborgenRechtscolleges || []).has(x.rechtscollege)));
        const eerste = $('#filterMenu input, #filterMenu button');
        if (s.menuOpen && eerste) eerste.focus();
      } else if (d.fwis) {
        s.filter[d.fwis].clear();
        tekenResultaten();
      } else if (d.jaarSnel) {
        const nu = new Date().getFullYear();
        const test = { 5: (j) => j > nu - 5, 10: (j) => j > nu - 10, voor2010: (j) => j < 2010 }[d.jaarSnel];
        const g = (s.filterGroepen || []).find((x) => x.id === 'jaar');
        s.filter.jaar = new Set(g ? g.opties.map(([k]) => k).filter((k) => test(parseInt(k, 10))) : []);
        tekenResultaten();
      } else if (d.herzoekRg) {
        // "Opnieuw zoeken met dit rechtsgebied": dezelfde zoekopdracht, beperkt bij Juportal.
        s.z.rechtsgebieden = [d.herzoekRg];
        if (widgets.rechtsgebieden) widgets.rechtsgebieden.zetGekozen(s.z.rechtsgebieden);
        sluitFilterMenu(false);
        werkAllesBij();
        zoek(false);
      } else if (d.wegFilter) {
        if (d.wegFilter === 'tekst') { s.filter.tekst = ''; $('#binnenResultaten').value = ''; } else s.filter[d.wegFilter].delete(d.waarde);
        tekenResultaten();
      } else if (d.allesFilters) {
        for (const k of ['hof', 'type', 'soort', 'jaar', 'taal', 'via']) s.filter[k].clear();
        s.filter.tekst = ''; $('#binnenResultaten').value = '';
        tekenResultaten();
      } else if (d.wegActief) {
        verwijderCriterium(d.wegActief, d.waarde);
      } else if (d.actiefWissen) {
        for (const k of ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren', 'thes', 'ecli', 'rolnummer', 'datum']) verwijderCriterium(k, '');
        for (const k of ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren']) { s.z[k] = []; if (widgets[k]) widgets[k].zetGekozen([]); }
        werkAllesBij();
      } else if (d.fix) {
        const veld = $('#expressie');
        if (d.fix === 'aanh') veld.value += '"';
        else if (d.fix === 'haak') veld.value += ')'.repeat(Math.max(1, (veld.value.match(/\(/g) || []).length - (veld.value.match(/\)/g) || []).length));
        else if (d.fix === 'plus') veld.value = JE.operatoren.voorstelPlus(veld.value) || veld.value;
        werkAllesBij();
        veld.focus();
      } else if (d.voegVertaling) {
        const z = leesFormulier();
        const x = JE.woordenlijst.inExpressie(z.expressie)[parseInt(d.voegVertaling, 10)];
        if (x) {
          const of = t('op.of');
          const re = new RegExp(`"?${x.gevonden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}"?`, 'i');
          const veld = $('#expressie');
          if (re.test(veld.value)) veld.value = veld.value.replace(re, (m) => `(${m.startsWith('"') ? m : `"${m}"`} ${of} "${x.vertaling}")`);
          werkAllesBij();
        }
      } else if (d.bwZoek || d.bwGesch) {
        const lijst = await JE.opslag.lees(d.bwZoek ? 'bewaard' : 'geschiedenis', []);
        const b = lijst.find((x) => x.sleutel === (d.bwZoek || d.bwGesch));
        // Bewaarde zoekopdracht opnieuw: "nieuw sinds vorige keer" (F 76).
        if (b && d.bwZoek) {
          const gezien = (await JE.opslag.lees('bewaardGezien', {})) || {};
          s.vergelijk = { sleutel: b.sleutel, vorige: new Set(Array.isArray(gezien[b.sleutel]) ? gezien[b.sleutel] : []), bewaard: false };
          s.vergelijkVast = true;
        } else s.vergelijk = null;
        if (b) laadZoekopdracht(b.z, true);
      } else if (d.bwHernoem) {
        hernoem(d.bwHernoem, d.sleutel);
      } else if (d.bwWeg) {
        if (d.bwWeg === 'zoek') await JE.opslag.verwijderBewaard(d.sleutel);
        else if (d.bwWeg === 'besl') { await JE.opslag.verwijderBeslissing(d.sleutel); s.bewaardeEcli.delete(d.sleutel); if (s.res) tekenResultaten(); }
        else await JE.opslag.verwijderGeschiedenis(d.sleutel);
        tekenBewaard();
      } else if (d.bwWis) {
        // Twee keer klikken om alles te wissen (geen apart bevestigingsvenster).
        if (el.dataset.zeker !== '1') { el.dataset.zeker = '1'; el.textContent = t('bw.zeker'); setTimeout(() => { if (el.isConnected) { el.dataset.zeker = ''; el.textContent = t('bw.allesWissen'); } }, 5000); return; }
        await JE.opslag.wisLijst({ zoek: 'bewaard', besl: 'bewaardeBeslissingen', gesch: 'geschiedenis' }[d.bwWis]);
        if (d.bwWis === 'besl') { s.bewaardeEcli.clear(); if (s.res) tekenResultaten(); }
        tekenBewaard();
      } else if (d.bwLater) {
        await JE.opslag.zetLeesLater({ ecli: d.bwLater }, false);
        tekenBewaard();
      } else if (d.mkFilter !== undefined) {
        s.mkFilter = d.mkFilter;
        tekenBewaard();
      } else if (d.mkKopieer) {
        kopieerMarkeringen(d.mkKopieer, d.mk || '', el);
      } else if (d.mkNotitie) {
        notitieBewerken(d.mkNotitie, d.mk, el);
      } else if (d.mkWeg) {
        await JE.opslag.verwijderMarkering(d.mkWeg, d.mk);
        toonMelding(t('mk.verwijderd'), 'ok', { duur: 3000 });
        tekenBewaard();
      } else if (d.bwGeschAan) {
        s.inst.geschiedenisBijhouden = true;
        await JE.opslag.bewaarInstellingen({ geschiedenisBijhouden: true });
        toonMelding(t('bw.gesch.aangezet'), 'ok', { duur: 4000 });
        tekenBewaard();
      } else if (d.tab) {
        openBewaard(d.tab);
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
    // Ster: meteen bewaren met de zoektermen als naam; hernoemen kan in "Bewaard" (R 11, R 15).
    $('#knopBewaar').addEventListener('click', async () => {
      const z = leesFormulier();
      if (ZV.controleer(z).leeg) { toonMelding(t('ctl.leeg'), 'let-op', { duur: 4000 }); return; }
      const naam = (z.expressie || korteBeschrijving(z)).slice(0, 200);
      await JE.opslag.bewaarZoekopdracht(naam, z);
      toonMelding(t('m.bewaardSter', { naam }), 'ok', { duur: 6000, knop: t('m.bewaardBekijk'), bijKnop: () => openBewaard('zoek') });
    });
    $('#knopBewaardOpenen').addEventListener('click', () => openBewaard('zoek'));
    $('#knopNieuw').addEventListener('click', openNieuw);
    $('#knopKantKlaar').addEventListener('click', (e) => { const dm = e.target.closest('details'); if (dm) dm.open = false; openKantKlaar(); });
    // Gelezen markeren bij het openen van een beslissing (ook middenklik).
    const opent = (e) => { const a = e.target.closest && e.target.closest('a.r-titel, a.r-origineel'); if (a) { const li = a.closest('.resultaat'); if (li) { markeerGelezen([li.dataset.ecli]); li.classList.add('gelezen'); } } };
    $('#lijst').addEventListener('click', opent);
    $('#lijst').addEventListener('auxclick', opent);
    $('#knopGeschiedenis').addEventListener('click', () => openBewaard('gesch'));
    $('#knopBewaardeZoek').addEventListener('click', () => openBewaard('zoek'));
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
