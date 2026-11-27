// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — leesweergave van een beslissing (content script op /content/ECLI…)
 *
 * FUNCTIES.md: B 42–53, D 61–64, K 90 en 101–106, M 113–114.
 * - De originele Juportal-pagina blijft in de pagina staan (verborgen); één klik op
 *   "Origineel op Juportal" toont ze opnieuw.
 * - Alleen bij een cassatiearrest wordt één extra pagina opgevraagd: de conclusie van het
 *   openbaar ministerie (bestaat ze?), en het resultaat wordt bewaard. De andere taalversie
 *   wordt alleen opgehaald na een klik op "NL en FR naast elkaar".
 * - Opbouw met duidelijke koppen en metagegevens bovenaan, zodat ook een AI-assistent die
 *   de open pagina leest de beslissing goed begrijpt (M 113).
 *
 * BEVEILIGING (CLAUDE.md, regels 14 en 18): de inhoud van de Juportal-pagina is onbetrouwbaar.
 * Alles wordt opgebouwd met JE.el / JE.bouwInhoud (DOM, tekst als tekst), nooit met innerHTML.
 */
(async function () {
  'use strict';
  const api = JE.api;
  const t = (k, v) => JE.t(k, v);
  const P = JE.patronen;
  // Nummering van overwegingen (R 19): "1.", "5.2.", "A.1.1.", "B.5.2." (bovenaan: wordt al bij het opbouwen gebruikt).
  // Rechtscollege in een verwijzing → waarde in de Juportal-lijst (1 = Cassatie, 39 = GwH, 25 = RvS).
  const HOF_CODES = [[/^(?:Cass|Hof van Cassatie|Cour de cassation)/i, '1'], [/^(?:GwH|Grondwettelijk Hof|Arbitragehof|C\.\s?C|C\.\s?const|Cour constitutionnelle)/i, '39'], [/^(?:RvS|Raad van State|C\.\s?E|Conseil d)/i, '25']];
  const MAAND_RE = `(?:${[...JE.patronen.maanden.NL, ...JE.patronen.maanden.FR].join('|')})`;
  const NUMMER_RE = /^\s*((?:[AB]\.)?\d{1,3}(?:\.\d{1,3}){0,4})\.\s+(?=\S)/;
  const el = JE.el;

  let inst;
  try { inst = await JE.opslag.instellingen(); } catch (e) { return; }
  JE.opslag.opruimen().catch(() => {});
  JE.zetTaal(inst.taal);

  // ------------------------------------------------------------------ pagina lezen
  let meta;
  try {
    meta = JE.juportal.leesBeslissing(document);
  } catch (e) {
    if (e instanceof JE.JuportalGewijzigd) meldKort(t('b.nietHerkend'));
    return;
  }
  let tekst = null;
  try { tekst = JE.juportal.leesTekst(document); } catch (e) { tekst = null; }
  const fiches = JE.juportal.leesFiches(document);
  const annotaties = JE.juportal.leesAnnotaties(document) || [];
  const termen = leesTermen();
  const paginaTaal = (/\/content\/[^/]+\/(NL|FR|DE)(?:$|[?#/])/.exec(location.pathname) || [])[1] || (['NL', 'FR', 'DE'].includes(meta.taal) ? meta.taal : 'NL');
  const versies = JE.juportal.taalversies(meta, paginaTaal); // B 147

  const s = { lezen: { ...inst.lezen, letter: (JE.lettertypes.zoek(inst.lezen.letter) || JE.lettertypes.zoek(JE.lettertypes.STANDAARD)).id }, conclusie: null, termIndex: -1, samenScrollen: inst.samenScrollen !== false, tweede: null,
    mk: [], mkAnder: new Map(), duoInfo: new Map(), mkTimer: 0, plaatsTimer: 0 };
  let root = null; // #je-lees
  let volgGepland = false; // inhoudstafel: bijwerken gepland bij het scrollen
  let bewaarTimer; // leesinstellingen bewaren (vertraagd)

  // "Origineel op Juportal" (link uit de resultaten): de pagina zoals Juportal ze toont, met de
  // knop om alsnog naar de leesweergave te gaan. Alleen deze vaste vlag; verder niets uit de URL.
  const origineelGevraagd = location.hash === '#je-origineel';
  if (!inst.herstijlen || origineelGevraagd) { toonTerugknop(); return; }
  bouw();

  // ------------------------------------------------------------------ hulpfuncties
  /** Korte melding met knop "Ongedaan maken" (R 22), 12 seconden. */
  function meldOngedaan(tekstMelding, actie) {
    const knopO = el('button', { type: 'button', klasse: 'klein' }, t('bib.ongedaan'));
    const b = el('div', { klasse: 'je-terugknop je-ui', role: 'status' }, tekstMelding, ' ', knopO);
    knopO.addEventListener('click', (e) => { if (!e.isTrusted) return; b.remove(); actie(); });
    document.body.append(b);
    setTimeout(() => b.remove(), 12000);
  }
  function meldKort(tekstMelding) {
    const b = el('div', { klasse: 'je-terugknop', role: 'status' }, tekstMelding);
    document.body.append(b);
    setTimeout(() => b.remove(), 7000);
  }

  /**
   * Zoektermen uit de URL (#je=[…]), meegegeven door het eigen zoekscherm. De URL is
   * onbetrouwbaar (regel 18): strikt controleren, alleen gebruiken om tekst te markeren.
   */
  function leesTermen() {
    const m = /#je=([^#]{1,2000})$/.exec(location.hash);
    if (!m) return [];
    try {
      const lijst = JSON.parse(decodeURIComponent(m[1]));
      if (!Array.isArray(lijst)) return [];
      return lijst.filter((x) => typeof x === 'string' && x.length >= 3 && x.length <= 80 && /^[\p{L}\p{N}\s'’\-.*]+$/u.test(x)).slice(0, 10);
    } catch (e) { return []; }
  }

  function linkUrl(url) {
    const veilig = JE.juportal.veiligeUrl(url);
    if (!veilig) return '';
    if (inst.linkTaal === 'NL' || inst.linkTaal === 'FR') return veilig.replace(/\/(NL|FR|DE)(?=$|[?#])/, '/' + inst.linkTaal);
    return veilig;
  }

  function soortTitel() {
    const tp = P.ecliType[meta.type];
    const soort = meta.type === 'CONC' ? t('b.conclusie') : tp ? (tp[JE.taal] || tp.NL) : meta.soortTitel;
    const datum = meta.datum ? JE.isoNaarTekst(meta.datum, JE.taal) : meta.datumTekst;
    return t('b.titel', { soort, datum });
  }

  function referentieItem() {
    const item = { rechtscollege: rechtscollegeNL(), hofCode: meta.hofCode, datum: meta.datum, datumTekst: meta.datumTekst, rolnummer: meta.rolnummer, ecli: meta.ecli };
    // Grondwettelijk Hof zonder rolnummer: het arrestnummer staat in het ECLI
    // (ECLI:BE:GHCC:2025:ARR.114 → "114/2025").
    const gwhNr = !item.rolnummer && meta.hofCode === 'GHCC' && /^ECLI:BE:GHCC:(\d{4}):ARR\.0*(\d{1,4})$/.exec(meta.ecli || '');
    if (gwhNr) item.rolnummer = `${gwhNr[2]}/${gwhNr[1]}`;
    const ag = s.conclusie && s.conclusie.bestaat ? (s.conclusie.ag || meta.advocaatGeneraal) : (meta.type === 'CONC' ? meta.advocaatGeneraal : '');
    const titel = s.conclusie && s.conclusie.bestaat ? (s.conclusie.agTitel || meta.advocaatGeneraalTitel) : meta.advocaatGeneraalTitel;
    if (ag) item.conclusie = JE.citaat.conclusieNaam(ag, titel);
    return item;
  }
  /** De citeerwijze is Nederlandstalig: "Cour de cassation" → "Hof van Cassatie". */
  function rechtscollegeNL() {
    if (meta.hofCode === 'CASS') return P.hofNamen.CASS;
    return meta.rechtscollege;
  }
  /** Referentie; met nummer (randnummer, B-paragraaf) als dat gekend is (R 19). */
  function referentie(nr) {
    const item = referentieItem();
    if (nr) item.nummer = /^[AB]\./.test(nr) ? nr : JE.citaat.punt(nr);
    return JE.citaat.maak(item, { sjabloon: inst.citeerSjabloon, afkortingen: inst.afkortingen, taal: 'NL', metConclusie: inst.citeerConclusie });
  }
  function referentieUrl() { return linkUrl(JE.juportal.beslissingUrl(meta.ecli, paginaTaal)); }

  function bestandsnaam(extra) {
    const afk = JE.citaat.afkorting(rechtscollegeNL(), inst.afkortingen);
    const naam = [afk, meta.datum || meta.datumTekst, meta.rolnummer, extra].filter(Boolean).join(' ');
    return naam.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 150) + '.pdf';
  }

  function knop(b, label, extra) {
    return el('button', { type: 'button', klasse: 'klein', data: { b }, ...(extra || {}) }, label);
  }

  // ------------------------------------------------------------------ opbouw
  function bouw() {
    root = el('div', { id: 'je-lees', klasse: 'je-ui lees', lang: paginaTaal.toLowerCase() },
      el('div', { klasse: 'lees-balk', role: 'toolbar', 'aria-label': t('b.balk') },
        el('span', { klasse: 'merk' }, 'MJGA ', el('span', null, `· ${t('b.leesweergave')}`)),
        knop('kleiner', 'A−', { titel: t('b.kleiner'), 'aria-label': t('b.kleiner') }),
        knop('groter', 'A+', { titel: t('b.groter'), 'aria-label': t('b.groter') }),
        knop('instellingen', t('b.instellingen')),
        inst.aiKopieren && inst.beleid.aiToegestaan ? knop('ai', t('b.ai'), { titel: t('b.ai.uitleg') }) : null,
        meta.pdf && inst.beleid.exportToegestaan ? knop('pdf', t('b.pdf'), { titel: t('b.pdf.uitleg') }) : null,
        knop('print', t('b.print')),
        knop('bewaar', t('b.bewaar'), { 'aria-pressed': 'false' }),
        knop('leesLater', t('b.leesLater'), { 'aria-pressed': 'false', titel: t('b.leesLater.uitleg') }),
        knop('focus', t('b.focus'), { 'aria-pressed': 'false', titel: t('b.focus.uitleg') }),
        taalGroep(),
        knop('zoeken', t('b.zoekscherm')),
        knop('bibliotheek', t('b.bibliotheek')),
        knop('origineel', t('b.origineel'))),
      el('div', { klasse: 'lees-raster' },
        el('nav', { klasse: 'lees-toc', 'aria-label': t('b.inhoud') }),
        el('article', { klasse: 'lees-blad', 'aria-labelledby': 'je-titel' })));
    document.body.prepend(root);
    document.body.classList.add('je-herstijld');
    pasLezenToe();
    tekenBlad();
    tekenInhoud();
    koppel();
    zoekConclusie();
    onthoudTalen();
    zetAfdruk();
    toonTijdstip();
    laadMarkeringen();
    herstelLeesplaats();
    toonLeesLaterStand();
  }

  /** Eerste andere taalversie (NL ↔ FR voorrang), of null. */
  function andereTaal() {
    const a = versies.andere.find((x) => x.taal === 'NL' || x.taal === 'FR') || versies.andere[0];
    return a ? { url: a.url, taal: a.taal } : null;
  }

  /**
   * Taalknoppen (B 147): huidige taal, andere beschikbare taal (link), ontbrekende taal grijs met
   * uitleg, en "Naast elkaar". Geen machinevertaling.
   */
  function taalGroep() {
    const talen = ['NL', 'FR', ...(versies.talen.includes('DE') ? ['DE'] : [])];
    const naam = (x) => (x === versies.origineel && versies.talen.length > 1 ? `${x} · ${t('b.origineelKort')}` : x);
    const knoppen = talen.map((x) => {
      if (x === paginaTaal) return el('span', { klasse: 'taal-knop huidig', 'aria-current': 'page' }, naam(x));
      const a = versies.andere.find((v) => v.taal === x);
      if (a) return el('a', { klasse: 'taal-knop', href: a.url, lang: x.toLowerCase(), titel: t('b.taal.open', { taal: t('f.taal.' + x) }) }, naam(x));
      return el('button', { type: 'button', klasse: 'taal-knop uit', 'aria-disabled': 'true', titel: t('b.taal.geen', { taal: t('b.taalAdj.' + x) }) }, x);
    });
    knoppen.push(andereTaal()
      ? el('button', { type: 'button', klasse: 'taal-knop', data: { b: 'naast' }, 'aria-pressed': 'false' }, t('b.naastElkaar'))
      : el('button', { type: 'button', klasse: 'taal-knop uit naast-uit', 'aria-disabled': 'true', titel: t('b.naast.geen') }, t('b.naastElkaar')));
    return el('div', { klasse: 'taal-groep', role: 'group', 'aria-label': t('b.taal') }, knoppen);
  }

  /** Korte melding bovenaan als de taal van de interface ontbreekt (B 147). */
  function meldingTaal() {
    const ontbreekt = versies.ontbreekt.find((x) => x === JE.taal);
    if (!ontbreekt || inst.meldingGeenVertaling === false) return null;
    return el('div', { klasse: 'lees-melding', role: 'status' },
      el('p', null, el('b', null, t('b.geenVertaling', { taal: t('b.taalAdj.' + ontbreekt) })), ' ',
        t('b.geenVertaling.origineel', { taal: t('b.taalIn.' + paginaTaal) })),
      knop('meldingWeg', t('b.meldingWeg')));
  }

  /**
   * Welke talen deze beslissing heeft, lokaal onthouden (tijdelijke opslag), zodat de resultatenlijst
   * "Alleen FR" / "NL + FR" kan tonen voor beslissingen die de gebruiker al opende (B 147).
   * Geen extra verzoeken naar Juportal.
   */
  async function onthoudTalen() {
    if (!['NL', 'FR'].includes(paginaTaal) || !/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(meta.ecli)) return;
    try {
      const c = await JE.opslag.cacheLees('talen');
      const oud = c && c.data && typeof c.data === 'object' && !Array.isArray(c.data) ? c.data : {};
      const max = Math.max(1, Math.min(365, Number(inst.cacheDagen) || 30)) * 864e5;
      const kaart = {};
      for (const [k, v] of Object.entries(oud)) if (k !== meta.ecli && v && Date.now() - Number(v.tijd) < max) kaart[k] = v;
      kaart[meta.ecli] = { talen: versies.talen.slice().sort(), tijd: Date.now() };
      const sleutels = Object.keys(kaart);
      for (const k of sleutels.slice(0, Math.max(0, sleutels.length - 2000))) delete kaart[k];
      await JE.opslag.cacheSchrijf('talen', kaart);
    } catch (e) { /* niet bewaard: geen probleem */ }
  }

  function tekenBlad() {
    const blad = root.querySelector('.lees-blad');
    const metaRijen = [
      ['ECLI', meta.ecli], [t('b.rolnummer'), meta.rolnummer], [t('b.zaak'), meta.zaak], [t('b.kamer'), meta.kamer],
      [t('b.rechtsgebied'), meta.rechtsgebied], [t('b.invoerdatum'), meta.invoerdatum], [t('b.raadplegingen'), meta.raadplegingen],
      [t('b.versies'), meta.versies],
    ].filter(([, w]) => w);
    const pas = annotaties.map((a) => P.beslissing.pasicrisie.exec(a.tekst)).filter(Boolean).map((m) => m[0].trim());
    const blok = (titel, ...inhoud) => el('details', { klasse: 'blok' }, el('summary', null, titel), ...inhoud);

    JE.vervang(blad,
      el('p', { klasse: 'hof' }, meta.rechtscollege),
      el('h1', { id: 'je-titel' }, soortTitel()),
      el('div', { klasse: 'lees-ref' },
        el('a', { klasse: 'ref', href: referentieUrl() }, referentie()),
        knop('kopieer', t('b.kopieer'), { titel: t('b.kopieer.uitleg') }),
        pas.length ? el('span', { klasse: 'xs zacht' }, `${t('b.pasicrisie')}: ${pas.join('; ')}`) : null),
      el('div', { klasse: 'lees-verwant' }),
      meldingTaal(),
      blok(t('b.meta'), el('dl', { klasse: 'meta' }, metaRijen.map(([l, w]) => [el('dt', null, l), el('dd', null, w)]))),
      fiches.length ? blok(t('b.fiches', { n: fiches.length }), fiches.map(tekenFiche)) : null,
      annotaties.length ? blok(t('b.annotaties'), annotaties.map((a) => el('p', { klasse: 'klein' }, el('b', null, `${a.label}: `), JE.bouwInhoud(a.inhoud)))) : null,
      el('section', { klasse: 'lees-tekst-sectie', 'aria-label': t('b.tekst') },
        el('div', { klasse: 'lees-tekst-wrap' },
          el('div', { klasse: 'lees-tekst' }),
          el('div', { klasse: 'lees-noten naast', 'aria-label': t('b.voetnoten') })),
        el('div', { klasse: 'lees-noten onderaan', 'aria-label': t('b.voetnoten') })),
      el('section', { klasse: 'lees-gerelateerd' }));
    tekenVerwant();
    tekenTekst(blad.querySelector('.lees-tekst'), tekst);
    tekenNoten();
    tekenGerelateerd(blad.querySelector('.lees-gerelateerd'));
  }

  function tekenFiche(f) {
    return el('div', { klasse: 'lees-fiche' },
      el('h3', null, f.titel),
      f.tekst ? el('p', null, f.tekst) : null,
      f.rijen.length ? el('table', null, el('tbody', null, f.rijen.map((r) => el('tr', null, el('td', null, r.label), el('td', null, JE.bouwInhoud(r.inhoud)))))) : null);
  }

  function tekenVerwant() {
    const v = root.querySelector('.lees-verwant');
    const knoppen = [];
    const arrestUrl = meta.type === 'CONC' && (meta.arrestLinks || []).length ? linkUrl(meta.arrestLinks[0].url) : '';
    if (arrestUrl) {
      knoppen.push(el('a', { klasse: 'knoplink', href: arrestUrl }, t('b.naarArrest')));
      knoppen.push(knop('duoConclusie', t('b.duoConclusie'), { 'aria-pressed': String(!!root.querySelector('.lees-duo')) }));
    }
    const cassArrest = meta.hofCode === 'CASS' && meta.type === 'ARR';
    if (cassArrest && !s.conclusie) knoppen.push(el('span', { klasse: 'knoplink uit' }, t('b.conclusieZoeken')));
    if (s.conclusie && s.conclusie.bestaat) {
      const naam = s.conclusie.ag || meta.advocaatGeneraal;
      const url = linkUrl(s.conclusie.url);
      const wie = naam ? JE.citaat.conclusieNaam(naam, s.conclusie.agTitel || meta.advocaatGeneraalTitel) : '';
      if (url) knoppen.push(el('a', { klasse: 'knoplink', href: url }, wie ? t('b.naarConclusieAg', { ag: wie }) : t('b.naarConclusie')));
      knoppen.push(knop('duoConclusie', t('b.duoConclusie'), { 'aria-pressed': String(!!root.querySelector('.lees-duo')) }));
      if (s.conclusie.pdf && inst.beleid.exportToegestaan) knoppen.push(knop('pdfConclusie', t('b.pdfConclusie')));
    } else if (cassArrest && s.conclusie) {
      knoppen.push(el('span', { klasse: 'knoplink uit', titel: t('b.geenConclusie.uitleg') }, t('b.geenConclusie')));
    }
    knoppen.push(knop('duoAnder', t('b.duoAnder'), { titel: t('b.duoAnder.uitleg') }));
    knoppen.push(knop('wieCiteert', t('b.wieCiteert'), { titel: t('b.wieCiteert.uitleg') }));
    JE.vervang(v, knoppen);
  }

  // ------------------------------------------------------------------ tekst
  function tekenTekst(doel, inhoud) {
    if (!inhoud || !inhoud.blokken.length) {
      JE.vervang(doel, el('p', { klasse: 'zacht' }, t('b.geenTekst')));
      return;
    }
    const teller = { n: 0 };
    JE.vervang(doel, inhoud.blokken.map((b) => blokEl(b, teller)));
    verrijk(doel, inhoud.noten || {});
    cursiveer(doel);
    nummer(doel);
  }

  /**
   * Nummering herkennen (R 19): "1.", "5.2.", en bij het Grondwettelijk Hof "A.1.1." en "B.5.2.".
   * Alinea's zonder nummer krijgen het laatste nummer (ze horen bij die overweging); een hoofdstuk
   * (h2) begint opnieuw. Grondwettelijk Hof: A = standpunten van de partijen, B = beoordeling.
   */
  function nummer(doel) {
    let laatste = '';
    const gwh = meta.hofCode === 'GHCC';
    for (const n of doel.children) {
      if (n.tagName === 'H2') { laatste = ''; continue; }
      if (n.tagName !== 'P') continue;
      const m = NUMMER_RE.exec(n.textContent);
      if (m) laatste = m[1];
      if (!laatste) continue;
      n.dataset.nr = laatste;
      if (gwh && /^[AB]\./.test(laatste)) {
        n.classList.add(laatste[0] === 'A' ? 'gwh-a' : 'gwh-b');
        if (m && laatste[0] === 'A') n.dataset.label = t('b.gwhA.label');
      }
    }
  }

  /**
   * Bereiken (tekenposities in de tekst van `houder`) omhullen met een element, zonder de tekst te
   * wijzigen. Werkt over links, voetnootnummers en andere inline-elementen heen.
   * maak() geeft het omhullende element terug (bv. span.citaat of mark.je-markering).
   */
  function omhulBereiken(houder, bereiken, maak) {
    if (!bereiken.length) return;
    const knopen = [];
    const loper = document.createTreeWalker(houder, NodeFilter.SHOW_TEXT);
    let pos = 0;
    while (loper.nextNode()) { const n = loper.currentNode; knopen.push([n, pos, pos + n.data.length]); pos += n.data.length; }
    const perKnoop = new Map();
    bereiken.forEach(([b, e], i) => {
      for (const [n, s0, e0] of knopen) {
        const lo = Math.max(b, s0); const hi = Math.min(e, e0);
        if (lo < hi) { if (!perKnoop.has(n)) perKnoop.set(n, []); perKnoop.get(n).push([lo - s0, hi - s0, i]); }
      }
    });
    for (const [n, stukken] of perKnoop) {
      stukken.sort((a, b) => b[0] - a[0]); // van achter naar voor: eerdere posities blijven geldig
      for (const [lo, hi, i] of stukken) {
        const midden = lo > 0 ? n.splitText(lo) : n;
        if (hi - lo < midden.data.length) midden.splitText(hi - lo);
        const omhulsel = maak(i);
        midden.replaceWith(omhulsel);
        omhulsel.append(midden);
      }
    }
  }

  /** Citaten cursief (R 7): per alinea, citaatblokken over meerdere alinea's. */
  function cursiveer(doel) {
    const alineas = [...doel.children].filter((x) => x.tagName === 'P');
    const bereiken = JE.citaten.inAlineas(alineas.map((p) => p.textContent));
    alineas.forEach((p, i) => omhulBereiken(p, bereiken[i], () => el('span', { klasse: 'citaat' })));
  }

  function isKop(b) { return !!b && (b.soort === 'kop1' || b.soort === 'kop2'); }

  /** Eén blok (kop of alinea) als DOM. Met teller: koppen krijgen een id voor de inhoudstafel. */
  function blokEl(b, teller) {
    if (isKop(b)) return el(b.soort === 'kop1' ? 'h2' : 'h3', teller ? { id: `${teller.voor || 'je-k'}${teller.n++}` } : null, JE.bouwInhoud(b.inhoud));
    const cass = meta.hofCode === 'CASS' && meta.type === 'ARR';
    const kern = cass && P.beslissing.kern.some((re) => re.test(String(b.tekst || '')));
    return el('p', kern ? { klasse: 'kern', titel: t('b.kern.uitleg') } : null, JE.bouwInhoud(b.inhoud));
  }

  /**
   * Zoekpatroon voor een wetsartikel in de tekst, bv. "artikel 1452, eerste lid, Gerechtelijk Wetboek"
   * of "l'article XX.99, alinéa 1er, du Code de droit économique". Opgebouwd uit leesbare stukken.
   */
  function artikelPatroon(afkRe) {
    const woord = '(?:[Aa]rtikel|[Aa]rt\\.|[Aa]rticle)';
    const achtervoegsel = '(?:\\s?(?:bis|ter|quater|quinquies|sexies|septies|octies|novies|decies|undecies|duodecies))?';
    const nummer = `(?<artnr>(?:\\d+[a-z]*|[IVXLC]{1,6}\\.\\d+)(?:[.:/]\\d+)*${achtervoegsel})`;
    const lid = '(?:§\\s*\\d+|\\d+(?:e|de|ste)\\s+lid|eerste lid|tweede lid|derde lid|vierde lid|alinéa\\s+(?:\\d+(?:er)?|premier)|al\\.\\s*\\d+(?:er)?)';
    const verbinding = "(?:van (?:het |de )?|du |de la |de l['’])?";
    return `(?<art>\\b${woord}\\s+${nummer}(?:,?\\s*${lid})*,?\\s+${verbinding}(?<afk>${afkRe}))`;
  }

  /** Voetnootverwijzingen, ECLI's, rolnummers, wetsartikelen en zoektermen klikbaar maken (DOM, tekstknopen). */
  function verrijk(doel, noten) {
    const ontsnap = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const afk = [];
    for (const w of JE.wetboeken.lijst) for (const a of w.afkortingen) afk.push([a, w.juportal]);
    afk.sort((a, b) => b[0].length - a[0].length);
    const afkPatroon = (a) => ontsnap(a).replace(/\\\.\s*/g, '\\.\\s*').replace(/\s+/g, '\\s+');
    const afkRe = afk.map(([a]) => afkPatroon(a)).join('|');
    const termRe = termen.map((x) => ontsnap(x).replace(/\\\*$/, '[\\p{L}\\p{N}]*')).join('|');
    const delen = [
      '(?<vn>\\((?<vnn>\\d{1,3})\\))',
      '(?<ecli>ECLI:BE:[A-Z0-9]+:\\d{4}:[A-Z0-9.]+[A-Z0-9])',
      '(?<rol>\\b[CPFSD]\\.\\d{2}\\.\\d{4}\\.[NFD]\\b)',
      artikelPatroon(afkRe),
      // R 17: verwijzingen klikbaar.
      // Grondwettelijk Hof "nr. 184/2021" (ECLI vastgesteld: ARR. + 3 cijfers) → rechtstreeks.
      // Vóór "rechtscollege + datum", zodat "GwH 17 juli 2025, nr. 114/2025" één link wordt.
      `(?<gwh>(?:(?:GwH|Grondwettelijk Hof|Arbitragehof|C\\.\\s?C\\.|C\\.\\s?const\\.|Cour constitutionnelle|Cour d['’]arbitrage)[^.;:]{0,40}?|${meta.hofCode === 'GHCC' ? '(?:arrest(?:en)?|arrêts?)\\s+' : '(?!)'})(?:nr\\.|n°|no\\.?)\\s*(?<gwhnr>\\d{1,3})\\/(?<gwhjaar>(?:19|20)\\d{2}))`,
      // Rechtscollege + datum → zoeklink in MJGA (rechtscollege en datum ingevuld).
      `(?<hd>(?<hdhof>Cass\\.?|Hof van Cassatie|Cour de cassation|GwH|Grondwettelijk Hof|Arbitragehof|C\\.\\s?C\\.|C\\.\\s?const\\.|Cour constitutionnelle|RvS|Raad van State|C\\.\\s?E\\.|Conseil d['’]État)\\s*,?\\s*(?<hddat>\\d{1,2}(?:er)?\\s+${MAAND_RE}\\s+(?:19|20)\\d{2}))`,
      // Hof van Justitie: zaak C-123/45 → zoeklink (lijst van de zaak op curia).
      '(?<hvj>(?<![\\p{L}\\d-])[CT]-\\d{1,4}\\/\\d{2}(?!\\d))',
      // EHRM: verzoekschrift nr. 12345/67 → zoeklink (HUDOC).
      '(?<ehrm>(?:verzoekschrift|verzoek|requête|application)\\s+(?:nr\\.|n°|no\\.?)\\s*(?<ehrmnr>\\d{1,6}\\/\\d{2})(?!\\d))',
      // Parlementair stuk van de Kamer: "Parl.St. Kamer 2016-17, nr. 54-2864/001" → rechtstreeks (pdf).
      '(?<kamer>(?:Parl\\.\\s*St\\.|Gedr\\.\\s*St\\.|Doc\\.\\s*parl\\.)\\s*,?\\s*(?:Kamer|Ch(?:ambre|\\.))[^;:]{0,40}?(?:nr\\.|n°)\\s*(?<kzp>\\d{2})[-\\s]?(?<knr>\\d{4})\\/(?<kst>\\d{3}))',
      // Rechtsleer (R 18): "AFT 1983, 245" → archief van het tijdschrift bij de KU Leuven (tot 2000).
      `(?<rl>(?<![\\p{L}.])(?<rlafk>${JE.rechtsleer.patroon()})\\.?\\s*(?<rljaar>(?:19|20)\\d{2})(?:-(?:19|20)?\\d{2})?(?=\\s*(?:[,/)]|nr|n°)))`,
      // Afkorting van een wetboek zonder artikel: uitleg bij het aanwijzen (R 17).
      `(?<afk2>(?<![\\p{L}.])(?:${afkRe})(?![\\p{L}]))`,
    ];
    if (termRe) delen.push(`(?<term>(?<![\\p{L}])(?:${termRe}))`);
    const re = new RegExp(delen.join('|'), 'giu');
    const walker = document.createTreeWalker(doel, NodeFilter.SHOW_TEXT, {
      acceptNode: (k) => (k.parentElement.closest('a, sup') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const knopen = [];
    while (walker.nextNode()) knopen.push(walker.currentNode);
    for (const k of knopen) {
      const tekstK = k.textContent;
      re.lastIndex = 0;
      let m; let laatste = 0; let iets = false;
      const frag = document.createDocumentFragment();
      while ((m = re.exec(tekstK))) {
        const g = m.groups;
        let nieuw = null;
        if (g.vn) {
          const nr = g.vnn;
          const begin = m.index === 0 && k === k.parentElement.firstChild && k.parentElement.tagName === 'P';
          if (noten[nr] && !begin) {
            nieuw = el('sup', { klasse: 'vn' }, el('a', { href: `#je-noot-${nr}`, data: { noot: nr }, 'aria-label': t('b.voetnoot', { n: nr }) }, nr));
          }
        } else if (g.ecli) {
          const href = linkUrl(JE.juportal.beslissingUrl(g.ecli, paginaTaal));
          if (href) nieuw = el('a', { klasse: 'je-ecli', href }, g.ecli);
        } else if (g.rol) {
          nieuw = el('a', { klasse: 'je-rol', href: '#', data: { rol: g.rol }, titel: t('b.rol.uitleg') }, g.rol);
        } else if (g.art) {
          const wet = (afk.find(([a]) => new RegExp('^' + afkPatroon(a) + '$', 'i').test(g.afk)) || [])[1];
          if (wet) nieuw = el('a', { klasse: 'je-art', href: '#', data: { art: g.artnr, afk: g.afk }, titel: `${wet} — ${t('b.art.uitleg')}` }, g.art);
        } else if (g.hd) {
          const code = HOF_CODES.find(([re]) => re.test(g.hdhof));
          const iso = JE.datumNaarIso(g.hddat.replace(/^(\d{1,2})er/, '$1'));
          if (code && iso) nieuw = el('a', { klasse: 'je-zoek', href: '#', data: { hdhof: code[1], hddat: iso }, titel: t('b.hd.uitleg') }, g.hd);
        } else if (g.gwh) {
          const href = JE.juportal.veiligeUrl(JE.juportal.beslissingUrl(`ECLI:BE:GHCC:${g.gwhjaar}:ARR.${g.gwhnr.padStart(3, '0')}`, paginaTaal));
          if (href && Number(g.gwhjaar) >= 2000) nieuw = el('a', { klasse: 'je-ecli', href, titel: t('b.link.juportal') }, g.gwh);
        } else if (g.hvj || g.ehrm || g.kamer) {
          const l = g.hvj ? JE.links.hvj(g.hvj) : g.ehrm ? JE.links.ehrm(g.ehrmnr) : JE.links.kamerStuk(g.kzp, g.knr, g.kst);
          const bron = g.hvj ? 'curia' : g.ehrm ? 'hudoc' : 'kamer';
          if (l) nieuw = el('a', { klasse: `je-ext ${l.soort}`, href: l.url, target: '_blank', rel: 'noopener noreferrer', titel: t('b.link.' + l.soort, { bron: t('b.bron.' + bron) }) }, g.hvj || g.ehrm || g.kamer);
        } else if (g.rl) {
          const l = JE.links && JE.rechtsleer.link(g.rlafk, g.rljaar);
          if (l) nieuw = el('a', { klasse: 'je-ext zoeklink', href: l.url, target: '_blank', rel: 'noopener noreferrer', titel: t('b.rechtsleer', { jaar: g.rljaar }) }, g.rl);
        } else if (g.afk2) {
          const wet = (afk.find(([a]) => new RegExp('^' + afkPatroon(a) + '$', 'i').test(g.afk2)) || [])[1];
          // Alleen echte afkortingen uitleggen, niet een naam die al voluit staat ("Grondwet").
          const voluit = wet && wet.toLowerCase().startsWith(JE.schoon(g.afk2).toLowerCase());
          if (wet && !voluit) nieuw = el('abbr',{ klasse: 'je-afk', titel: `${wet} — ${t('b.afk.voorstel')}` }, g.afk2);
        } else if (g.term) {
          nieuw = el('mark', { klasse: 'term' }, g.term);
        }
        if (!nieuw) continue;
        frag.append(tekstK.slice(laatste, m.index), nieuw);
        laatste = m.index + m[0].length;
        iets = true;
      }
      if (iets) { frag.append(tekstK.slice(laatste)); k.replaceWith(frag); }
    }
  }

  function tekenNoten() {
    const noten = (tekst && tekst.noten) || {};
    const nrs = Object.keys(noten).sort((a, b) => a - b);
    const naast = root.querySelector('.lees-noten.naast');
    const onder = root.querySelector('.lees-noten.onderaan');
    const wrap = root.querySelector('.lees-tekst-wrap');
    if (!nrs.length) { naast.replaceChildren(); onder.replaceChildren(); wrap.classList.remove('met-zijnoten'); return; }
    const maak = (voorvoegsel) => nrs.map((n) => {
      const noot = el('div', { klasse: 'lees-noot', id: `${voorvoegsel}${n}`, data: { noot: n } }, el('b', null, n), JE.bouwInhoud(noten[n]));
      verrijk(noot, {});
      return noot;
    });
    const zij = s.lezen.noten === 'naast';
    wrap.classList.toggle('met-zijnoten', zij);
    naast.hidden = !zij;
    JE.vervang(naast, zij ? maak('je-noot-') : null);
    // Onderaan: altijd bij "onderaan"; bij "naast" als reserve voor smalle schermen.
    JE.vervang(onder, maak(zij ? 'je-noot-o-' : 'je-noot-'));
    onder.hidden = zij;
    onder.classList.toggle('onderaan-reserve', zij);
    if (zij) requestAnimationFrame(plaatsZijnoten);
  }

  /** Zijnoten op de hoogte van hun eerste verwijzing, zonder overlapping (B 43). */
  function plaatsZijnoten() {
    const naast = root && root.querySelector('.lees-noten.naast');
    if (!naast || naast.hidden) return;
    const wrap = root.querySelector('.lees-tekst-wrap');
    const basis = wrap.getBoundingClientRect().top;
    let vrij = 0;
    for (const noot of naast.querySelectorAll('.lees-noot')) {
      const ref = wrap.querySelector(`.lees-tekst a[data-noot="${CSS.escape(noot.dataset.noot)}"]`);
      const gewenst = ref ? ref.getBoundingClientRect().top - basis - 4 : vrij;
      const top = Math.max(gewenst, vrij);
      noot.style.top = `${top}px`;
      vrij = top + noot.offsetHeight + 8;
    }
    naast.style.height = `${vrij}px`;
    wrap.style.minHeight = `${vrij}px`;
  }

  function tekenGerelateerd(doel) {
    const groepen = [['citeert', t('b.citeert')], ['geciteerdDoor', t('b.geciteerdDoor')]];
    const inhoud = [];
    for (const [sleutel, titel] of groepen) {
      const lijst = (meta.gerelateerd[sleutel] || []).filter((e) => /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(e)).map(ecliOmschrijving).sort((a, b) => b.sort.localeCompare(a.sort));
      if (!lijst.length) continue;
      const perHof = new Map();
      for (const x of lijst) { if (!perHof.has(x.hof)) perHof.set(x.hof, []); perHof.get(x.hof).push(x); }
      inhoud.push(el('h3', null, `${titel} (${lijst.length})`));
      for (const [hof, items] of perHof) {
        inhoud.push(el('p', { klasse: 'xs zacht hof-kop' }, hof),
          el('ul', null, items.map((x) => el('li', null, el('a', { klasse: 'je-ecli', href: linkUrl(JE.juportal.beslissingUrl(x.ecli, paginaTaal)) }, x.label), ' ', el('span', null, x.ecli)))));
      }
    }
    JE.vervang(doel, inhoud.length ? el('details', { klasse: 'blok', open: true }, el('summary', null, t('b.gerelateerd')), inhoud) : null);
  }

  /** ECLI → rechtscollege en datum (B 50). */
  function ecliOmschrijving(ecli) {
    const m = /^ECLI:BE:([A-Z0-9]+):(\d{4}):([A-Z]+)\.(\d{8})?/.exec(ecli) || [];
    const hof = P.hofNamen[m[1]] || m[1] || '?';
    const tp = P.ecliType[m[3]];
    const soort = tp ? (tp[JE.taal] || tp.NL) : (m[3] || '');
    const iso = m[4] ? `${m[4].slice(0, 4)}-${m[4].slice(4, 6)}-${m[4].slice(6, 8)}` : '';
    const datum = iso ? JE.isoNaarTekst(iso, JE.taal) : m[2];
    return { ecli, hof, label: `${soort} ${datum}`.trim(), sort: iso || m[2] || '' };
  }

  // ------------------------------------------------------------------ inhoudstafel en sprongen (B 44, B 48)
  /**
   * Inhoudstafel (B 44): zweeft mee, het onderdeel dat je leest licht op, en op een smal scherm
   * klapt ze in tot een knop "Inhoud" (met de naam van het huidige onderdeel).
   */
  function huidigeKoppen() {
    return [...root.querySelectorAll('.lees-blad h2[id^="je-k"], .lees-blad h3[id^="je-k"]')];
  }
  function tekenInhoud() {
    const nav = root.querySelector('.lees-toc');
    const koppen = huidigeKoppen();
    const beoordeling = koppen.find((k) => P.beslissing.sprongBeoordeling.test(k.textContent.trim()));
    const dictum = koppen.find((k) => P.beslissing.sprongDictum.test(k.textContent.trim()));
    const marks = [...root.querySelectorAll('.lees-blad mark.term')].filter((m) => !m.closest('[hidden]'));
    const open = nav.classList.contains('open');
    JE.vervang(nav,
      el('button', { type: 'button', klasse: 'toc-knop', data: { b: 'toc' }, 'aria-expanded': String(open), 'aria-controls': 'je-toc-inhoud' },
        el('span', { klasse: 'toc-label' }, t('b.inhoud')), el('span', { klasse: 'toc-huidig' })),
      el('div', { klasse: 'toc-inhoud', id: 'je-toc-inhoud' },
      el('div', { klasse: 'snel' },
        beoordeling ? el('button', { type: 'button', klasse: 'klein', data: { spring: beoordeling.id } }, t('b.naarBeoordeling')) : null,
        dictum ? el('button', { type: 'button', klasse: 'klein', data: { spring: dictum.id } }, t('b.naarDictum')) : null),
      marks.length ? [el('h2', null, t('b.zoektermen')), el('div', { klasse: 'snel' },
        el('button', { type: 'button', klasse: 'klein', data: { term: '-1' }, 'aria-label': t('b.vorigeTerm') }, '‹'),
        el('span', { klasse: 'xs', id: 'je-termteller' }, String(marks.length)),
        el('button', { type: 'button', klasse: 'klein', data: { term: '1' }, 'aria-label': t('b.volgendeTerm') }, '›'))] : null,
      koppen.length ? [el('h2', null, t('b.inhoud')), el('ol', null, koppen.map((k) => el('li', { klasse: k.tagName === 'H3' ? 'n2' : '' }, el('a', { href: `#${k.id}` }, k.textContent.trim()))))] : null,
      gwhInhoud(),
      mkInhoud(),
      el('h2', null, t('b.legende')),
      el('p', { klasse: 'xs zacht' }, meta.hofCode === 'CASS' && meta.type === 'ARR' ? t('b.legendeKern') : t('b.legendeLinks'))));
    volgLezen();
  }

  /** Grondwettelijk Hof: inhoudstafel "In rechte" gesplitst in A (standpunten) en B (beoordeling). */
  function gwhInhoud() {
    const a = root.querySelector('.lees-blad .lees-tekst p.gwh-a');
    const b = root.querySelector('.lees-blad .lees-tekst p.gwh-b');
    if (!a && !b) return null;
    if (a) a.id = 'je-gwh-a';
    if (b) b.id = 'je-gwh-b';
    return [el('h2', null, t('b.gwh.rechte')), el('ol', null,
      a ? el('li', null, el('a', { href: '#je-gwh-a' }, t('b.gwh.A'))) : null,
      b ? el('li', null, el('a', { href: '#je-gwh-b' }, t('b.gwh.B'))) : null)];
  }

  /** Het onderdeel dat je leest: de laatste kop boven ±35 % van het venster (bij scrollen, geen polling). */
  function volgLezen() {
    volgGepland = false;
    const nav = root && root.querySelector('.lees-toc');
    if (!nav) return;
    const grens = window.innerHeight * 0.35;
    let huidig = null;
    for (const k of huidigeKoppen()) { if (k.getBoundingClientRect().top <= grens) huidig = k; else break; }
    const vorige = nav.querySelector('a.actief');
    const a = huidig ? nav.querySelector(`a[href="#${CSS.escape(huidig.id)}"]`) : null;
    if (a === vorige) return;
    if (vorige) { vorige.classList.remove('actief'); vorige.removeAttribute('aria-current'); }
    const label = nav.querySelector('.toc-huidig');
    if (label) label.textContent = a ? a.textContent : '';
    if (!a) return;
    a.classList.add('actief');
    a.setAttribute('aria-current', 'location');
    // De inhoudstafel zelf meescrollen zodat het actieve onderdeel zichtbaar blijft.
    const doos = nav.querySelector('.toc-inhoud');
    const houder = doos && doos.scrollHeight > doos.clientHeight ? doos : nav;
    const boven = a.getBoundingClientRect().top - houder.getBoundingClientRect().top + houder.scrollTop;
    if (boven < houder.scrollTop || boven > houder.scrollTop + houder.clientHeight - 40) houder.scrollTop = Math.max(0, boven - houder.clientHeight / 3);
  }
  function planVolgLezen() {
    if (volgGepland) return;
    volgGepland = true;
    requestAnimationFrame(volgLezen);
  }

  /** Hoogte van de werkbalk (wordt soms twee regels): voor de zwevende inhoudstafel en sprongen. */
  function zetBalkHoogte() {
    const balk = root && root.querySelector('.lees-balk');
    if (balk) root.style.setProperty('--balk-h', `${balk.offsetHeight}px`);
  }

  function springTerm(richting) {
    const marks = [...root.querySelectorAll('.lees-blad mark.term')].filter((m) => !m.closest('[hidden]'));
    if (!marks.length) return;
    marks.forEach((m) => m.classList.remove('huidig'));
    s.termIndex = (s.termIndex + richting + marks.length) % marks.length;
    const m = marks[s.termIndex];
    m.classList.add('huidig');
    m.scrollIntoView({ block: 'center' });
    const teller = root.querySelector('#je-termteller');
    if (teller) teller.textContent = `${s.termIndex + 1} / ${marks.length}`;
  }

  // ------------------------------------------------------------------ leesinstellingen (K 101–106)
  function pasLezenToe() {
    const l = s.lezen;
    root.dataset.leesThema = ['licht', 'sepia', 'donker'].includes(l.thema) ? l.thema : 'licht';
    // Lettertype (K 101): meegeleverd lettertype pas laden wanneer gekozen; terugval tot het geladen is.
    root.style.setProperty('--lees-letter', JE.lettertypes.stapel(l.letter));
    JE.lettertypes.laad(l.letter).then(() => requestAnimationFrame(plaatsZijnoten), () => {});
    root.style.setProperty('--lees-grootte', `${Math.max(14, Math.min(28, Number(l.grootte) || 18))}px`);
    root.style.setProperty('--lees-regel', String(Math.max(1.2, Math.min(2.2, Number(l.regel) || 1.6))));
    // Tekstbreedte (R 5): 0 = volledige breedte; anders 40–160 tekens per regel.
    const breedte = Number(l.breedte);
    root.style.setProperty('--lees-breedte', breedte === 0 ? 'none' : `${Math.max(40, Math.min(160, breedte || 72))}ch`);
    const getalOf = (x, std, min, max) => { const n = Number(x); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : std; };
    root.style.setProperty('--lees-marge-l', `${getalOf(l.margeLinks, 2, 0, 12)}rem`);
    root.style.setProperty('--lees-marge-r', `${getalOf(l.margeRechts, 2, 0, 12)}rem`);
    root.style.setProperty('--lees-alinea', `${getalOf(l.alineaRuimte, 0.65, 0, 2)}em`);
    root.style.setProperty('--lees-uitlijning', l.uitlijning === 'justify' ? 'justify' : 'left');
    root.querySelectorAll('.lees-tekst').forEach((x) => x.classList.toggle('geen-auto', !l.autoMarkeringen));
    root.dataset.citaten = ['cursief', 'kleur', 'uit'].includes(l.citaten) ? l.citaten : 'cursief';
  }
  function bewaarLezen() {
    clearTimeout(bewaarTimer);
    bewaarTimer = setTimeout(() => JE.opslag.bewaarInstellingen({ lezen: s.lezen }), 400);
  }
  function wijzigLezen(deel) {
    const notenVoor = s.lezen.noten;
    Object.assign(s.lezen, deel);
    pasLezenToe();
    if (deel.noten && deel.noten !== notenVoor) tekenNoten(); else requestAnimationFrame(plaatsZijnoten);
    bewaarLezen();
  }

  function openInstellingen() {
    let d = root.querySelector('dialog.lees-instellingen-dlg');
    if (!d) {
      const keuze = (sleutel, opties) => el('select', { data: { l: sleutel } }, opties.map(([w, l]) => el('option', { value: w }, l)));
      const schuif = (sleutel, min, max, stap) => el('input', { type: 'range', min, max, step: stap, data: { l: sleutel } });
      const rij = (label, uitvoer, veld) => el('label', { klasse: 'rij2' }, el('span', null, label, ' ', uitvoer ? el('output', { data: { o: uitvoer } }) : null), veld);
      d = el('dialog', { klasse: 'lees-instellingen-dlg', 'aria-labelledby': 'je-li-titel' },
        el('h2', { id: 'je-li-titel' }, t('li.titel')),
        el('div', { klasse: 'lees-instellingen' },
          letterKeuze(),
          rij(t('li.grootte'), 'grootte', schuif('grootte', 14, 28, 1)),
          rij(t('li.regel'), 'regel', schuif('regel', 1.3, 2.1, 0.1)),
          rij(t('li.breedte'), 'breedte', schuif('breedte', 40, 160, 2)),
          el('div', { klasse: 'rij2' }, el('span'), el('div', { klasse: 'li-snel', role: 'group', 'aria-label': t('li.breedte') },
            [['smal', 60], ['normaal', 72], ['breed', 100], ['vol', 0]].map(([k, w]) => el('button', { type: 'button', klasse: 'klein', data: { li: 'breedte', w: String(w) } }, t('li.breedte.' + k))))),
          rij(t('li.margeLinks'), 'margeLinks', schuif('margeLinks', 0, 12, 0.5)),
          rij(t('li.margeRechts'), 'margeRechts', schuif('margeRechts', 0, 12, 0.5)),
          rij(t('li.alinea'), 'alineaRuimte', schuif('alineaRuimte', 0, 2, 0.05)),
          rij(t('li.uitlijning'), null, keuze('uitlijning', [['left', t('li.links')], ['justify', t('li.uitgevuld')]])),
          rij(t('li.thema'), null, keuze('thema', [['licht', t('li.licht')], ['sepia', t('li.sepia')], ['donker', t('li.donker')]])),
          rij(t('li.noten'), null, keuze('noten', [['naast', t('li.naast')], ['onderaan', t('li.onderaan')]])),
          rij(t('li.citaten'), null, keuze('citaten', [['cursief', t('li.citCursief')], ['kleur', t('li.citKleur')], ['uit', t('li.citUit')]])),
          el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', data: { l: 'autoMarkeringen' } }), ' ', el('span', null, t('li.auto'))),
          el('p', { klasse: 'hint' }, t('li.hint'))),
        el('div', { klasse: 'onderaan' },
          el('button', { type: 'button', data: { li: 'standaard' } }, t('li.standaard')),
          el('button', { type: 'button', klasse: 'primair', data: { li: 'sluit' } }, t('sluiten'))));
      root.append(d);
      // Een groep openklappen = de voorbeelden van die groep laden (en pas dan).
      d.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.lt-groep') && e.target.open) laadGroep(e.target); }, true);
      d.addEventListener('input', (e) => {
        if (!e.isTrusted) return;
        const v = e.target.closest('[data-l]');
        if (!v) return;
        const w = v.type === 'checkbox' ? v.checked : v.type === 'range' ? Number(v.value) : v.value;
        wijzigLezen({ [v.dataset.l]: w });
        vulInstellingen(d);
      });
      d.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        const b = e.target.closest('[data-li]');
        if (!b) return;
        if (b.dataset.li === 'sluit') d.close();
        else if (b.dataset.li === 'breedte') { wijzigLezen({ breedte: Number(b.dataset.w) }); vulInstellingen(d); }
        else { wijzigLezen({ ...JE.opslag.STANDAARD_INSTELLINGEN.lezen }); vulInstellingen(d); }
      });
    }
    vulInstellingen(d);
    d.showModal();
    d.querySelectorAll('details.lt-groep[open]').forEach(laadGroep);
  }

  /** Keuze van het lettertype: drie groepen, elk lettertype met een voorbeeldzin in dat lettertype. */
  function letterKeuze() {
    const groepNaam = { schreef: t('li.serif'), zonder: t('li.sans'), leesbaar: t('li.leesbaar') };
    const huidig = JE.lettertypes.zoek(s.lezen.letter) || JE.lettertypes.zoek(JE.lettertypes.STANDAARD);
    return el('fieldset', { klasse: 'lt-keuze' },
      el('legend', null, t('li.letter')),
      JE.lettertypes.keuzes().map(({ groep, items }) => {
        const lijst = items.includes(huidig) || huidig.groep !== groep ? items : [...items, huidig];
        return el('details', { klasse: 'lt-groep', data: { groep }, open: huidig.groep === groep },
          el('summary', null, groepNaam[groep]),
          lijst.map((lt) => {
            const voorbeeld = el('span', { klasse: 'lt-voorbeeld', lang: JE.taal.toLowerCase() }, t('li.voorbeeld'));
            voorbeeld.style.fontFamily = JE.lettertypes.stapel(lt.id);
            return el('label', { klasse: 'lt-optie' },
              el('input', { type: 'radio', name: 'je-letter', value: lt.id, data: { l: 'letter' } }),
              el('span', { klasse: 'lt-naam' }, lt.naam, lt.systeem ? el('span', { klasse: 'xs zacht' }, ` · ${t('li.systeem')}`) : null),
              voorbeeld);
          }));
      }),
      el('p', { klasse: 'hint' }, t('li.letterUitleg')));
  }
  async function laadGroep(groepEl) {
    for (const r of groepEl.querySelectorAll('input[name="je-letter"]')) {
      try { await JE.lettertypes.laad(r.value); } catch (e) { /* voorbeeld in de terugval */ }
    }
  }

  function vulInstellingen(d) {
    for (const v of d.querySelectorAll('[data-l]')) {
      const w = s.lezen[v.dataset.l];
      if (v.type === 'checkbox') v.checked = !!w;
      else if (v.type === 'radio') v.checked = v.value === w;
      else v.value = w;
    }
    d.querySelector('[data-o="grootte"]').textContent = `${s.lezen.grootte} px`;
    d.querySelector('[data-o="regel"]').textContent = String(s.lezen.regel);
    const vol = Number(s.lezen.breedte) === 0;
    d.querySelector('[data-o="breedte"]').textContent = vol ? t('li.breedte.vol') : `${s.lezen.breedte}`;
    if (vol) d.querySelector('[data-l="breedte"]').value = 160;
    d.querySelector('[data-o="margeLinks"]').textContent = `${s.lezen.margeLinks ?? 2}`;
    d.querySelector('[data-o="margeRechts"]').textContent = `${s.lezen.margeRechts ?? 2}`;
    d.querySelector('[data-o="alineaRuimte"]').textContent = `${s.lezen.alineaRuimte ?? 0.65}`;
    d.querySelectorAll('[data-li="breedte"]').forEach((k) => k.setAttribute('aria-pressed', String(Number(k.dataset.w) === Number(s.lezen.breedte))));
  }

  // ------------------------------------------------------------------ Kopieer voor AI (M 114; standaard uit, regel 12)
  function platteTekst(metNoten, metFiches) {
    const regels = [];
    regels.push(`${meta.rechtscollege} — ${soortTitel()}`, `ECLI: ${meta.ecli}`);
    if (meta.rolnummer) regels.push(`${t('b.rolnummer')}: ${meta.rolnummer}`);
    if (meta.advocaatGeneraal) regels.push(`${meta.advocaatGeneraalTitel || 'Advocaat-generaal'}: ${meta.advocaatGeneraal}`);
    if (metFiches) for (const f of fiches) if (f.tekst) regels.push(`${f.titel}: ${f.tekst}`);
    regels.push('');
    for (const b of (tekst && tekst.blokken) || []) regels.push(b.soort === 'p' ? b.tekst : `\n## ${b.tekst}`);
    const noten = (tekst && tekst.noten) || {};
    if (metNoten && Object.keys(noten).length) {
      regels.push('', t('b.voetnoten') + ':');
      for (const n of Object.keys(noten).sort((a, b) => a - b)) regels.push(`(${n}) ${JE.schoon(JE.inhoudTekst(noten[n]))}`);
    }
    return regels.join('\n');
  }

  function openAi() {
    let d = root.querySelector('dialog.lees-ai');
    if (d) d.remove();
    const opdrachten = (inst.aiOpdrachten || []).filter((o) => typeof o === 'string').slice(0, 20);
    const eigen = el('textarea', { 'aria-label': t('b.ai.eigen') });
    const kopieer = el('button', { type: 'button', klasse: 'primair', data: { ai: 'kopieer' } }, t('b.ai.kopieer'));
    d = el('dialog', { klasse: 'lees-ai', 'aria-labelledby': 'je-ai-titel' },
      el('h2', { id: 'je-ai-titel' }, t('b.ai')),
      el('p', { klasse: 'hint' }, t('b.ai.intro')),
      el('div', { klasse: 'lees-ai' },
        opdrachten.map((o, i) => el('label', { klasse: 'rij' }, el('input', { type: 'radio', name: 'je-ai', value: o, checked: i === 0 }), ' ', el('span', null, o))),
        el('label', { klasse: 'rij' }, el('input', { type: 'radio', name: 'je-ai', value: 'eigen', checked: !opdrachten.length }), ' ', el('span', null, t('b.ai.eigen'))),
        eigen,
        el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', data: { aiNoten: '1' }, checked: true }), ' ', el('span', null, t('b.ai.noten'))),
        el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', data: { aiFiches: '1' } }), ' ', el('span', null, t('b.ai.fiches'))),
        el('p', { klasse: 'hint' }, t('b.ai.privacy'))),
      el('div', { klasse: 'onderaan' }, el('button', { type: 'button', data: { ai: 'sluit' } }, t('sluiten')), kopieer));
    root.append(d);
    eigen.addEventListener('focus', () => { d.querySelector('input[value="eigen"]').checked = true; });
    d.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      const b = e.target.closest('[data-ai]');
      if (!b) return;
      if (b.dataset.ai === 'sluit') { d.close(); return; }
      const gekozen = d.querySelector('input[name="je-ai"]:checked');
      const opdracht = gekozen && gekozen.value === 'eigen' ? eigen.value.trim() : (gekozen ? gekozen.value : '');
      const inhoud = [opdracht, '', '---', referentie(), referentieUrl(), '', platteTekst(d.querySelector('[data-ai-noten]').checked, d.querySelector('[data-ai-fiches]').checked)].join('\n');
      try {
        await navigator.clipboard.writeText(inhoud);
        b.textContent = t('b.ai.gekopieerd');
        setTimeout(() => { b.textContent = t('b.ai.kopieer'); }, 2500);
      } catch (err) { b.textContent = t('m.kopieerFout'); }
    });
    d.showModal();
  }

  // ------------------------------------------------------------------ conclusie OM (B 52, D 61)
  async function zoekConclusie() {
    if (!(meta.hofCode === 'CASS' && meta.type === 'ARR')) return;
    const concEcli = meta.ecli.replace(':ARR.', ':CONC.');
    if (!/^ECLI:BE:CASS:\d{4}:CONC\.[A-Z0-9.]+$/.test(concEcli)) return;
    const sleutel = 'conclusie:' + concEcli;
    let info = await JE.opslag.cacheLees(sleutel).then((c) => c && c.data, () => null);
    if (info && (typeof info !== 'object' || typeof info.bestaat !== 'boolean')) info = null;
    if (!info) {
      const url = JE.juportal.beslissingUrl(concEcli, paginaTaal);
      info = { bestaat: false, url };
      try {
        const r = await fetch(url, { credentials: 'include' });
        if (r.ok) {
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          const c = JE.juportal.leesBeslissing(doc);
          if (c.ecli === concEcli) Object.assign(info, { bestaat: true, ag: c.advocaatGeneraal, agTitel: c.advocaatGeneraalTitel, pdf: c.pdf });
        }
      } catch (e) { /* geen conclusie of niet bereikbaar */ }
      await JE.opslag.cacheSchrijf(sleutel, info, 7 * 24 * 3600 * 1000).catch(() => {});
    }
    s.conclusie = info;
    tekenVerwant();
    if (info.bestaat) {
      const ref = root.querySelector('.lees-ref a.ref');
      if (ref) ref.textContent = referentie();
    }
  }

  // ------------------------------------------------------------------ NL en FR naast elkaar (B 51)
  /** Andere taalversie: uit de tijdelijke opslag, anders één verzoek naar Juportal (na een klik). */
  async function laadAndereVersie(ander) {
    // Bewaard wordt enkel de gelezen structuur, niet de volledige HTML (review BR-08).
    const sleutel = 'versie:' + ander.url;
    let v = (await JE.opslag.cacheLees(sleutel).catch(() => null) || {}).data;
    if (v && typeof v === 'object' && Array.isArray(v.blokken)) return v;
    const r = await fetch(ander.url, { credentials: 'include' });
    if (!r.ok) throw new Error(String(r.status));
    // DOMParser maakt een inert document: scripts worden niet uitgevoerd.
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const t2 = JE.juportal.leesTekst(doc);
    v = { blokken: t2 ? t2.blokken : [] };
    await JE.opslag.cacheSchrijf(sleutel, v, 7 * 24 * 3600 * 1000).catch(() => {});
    return v;
  }

  /**
   * Tweetalige weergave (B 51): alinea per alinea naast elkaar (anders per kop), de overeenkomstige
   * alinea licht op, "Samen scrollen" aan/uit, NL + FR samen kopiëren met de referentie.
   * Automatische markeringen (kernoverwegingen, zoektermen) verschijnen in beide talen; eigen
   * markeringen (sectie C, fase 3) zullen dat ook doen.
   */
  async function wisselNaast(knopEl) {
    const raster = root.querySelector('.lees-raster');
    const normaal = root.querySelector('.lees-tekst-sectie');
    const bestaand = root.querySelector('.lees-tweetalig');
    if (bestaand) {
      bestaand.remove();
      normaal.hidden = false;
      raster.classList.remove('naast');
      knopEl.setAttribute('aria-pressed', 'false');
      normaal.querySelectorAll('[data-kid]').forEach((h) => { h.id = h.dataset.kid; delete h.dataset.kid; });
      tekenInhoud();
      requestAnimationFrame(plaatsZijnoten);
      return;
    }
    const ander = andereTaal();
    if (!ander) return;
    knopEl.disabled = true;
    const sectie = el('section', { klasse: 'lees-tweetalig', 'aria-label': t('b.tweetalig') }, el('p', { klasse: 'zacht' }, t('b.laden')));
    normaal.after(sectie);
    try {
      const v = await laadAndereVersie(ander);
      if (!v.blokken.length || !tekst || !tekst.blokken.length) throw new Error('geen tekst');
      s.tweede = { taal: ander.taal, blokken: v.blokken };
      // De koppen van de gewone tekst geven hun id door aan de tweetalige weergave (inhoudstafel).
      normaal.querySelectorAll('h2[id^="je-k"], h3[id^="je-k"]').forEach((h) => { h.dataset.kid = h.id; h.removeAttribute('id'); });
      normaal.hidden = true;
      raster.classList.add('naast');
      knopEl.setAttribute('aria-pressed', 'true');
      tekenTweetalig(sectie);
      tekenInhoud();
    } catch (e) {
      JE.vervang(sectie, el('p', { klasse: 'zacht' }, t('b.naastFout')));
      setTimeout(() => sectie.remove(), 6000);
    }
    knopEl.disabled = false;
  }

  function tekenTweetalig(sectie) {
    const eigen = { taal: paginaTaal, blokken: tekst.blokken, noten: tekst.noten || {}, eigen: true };
    const ander = { taal: s.tweede.taal, blokken: s.tweede.blokken, noten: {}, eigen: false };
    // Nederlands links, Frans rechts (zoals in het stijlvoorstel).
    const [L, R] = eigen.taal === 'NL' || ander.taal !== 'NL' ? [eigen, ander] : [ander, eigen];
    const uitlijning = JE.juportal.lijnTalenUit(L.blokken, R.blokken);
    const teller = { n: 0 };
    const soort = (z) => (z.taal === versies.origineel ? t('b.origineelKort') : t('b.vertalingKort'));
    const kopCel = (z) => el('div', { klasse: 'tt-cel tt-taal', lang: z.taal.toLowerCase() },
      el('strong', null, t('f.taal.' + z.taal)), ' ', el('span', { klasse: z.taal === versies.origineel ? 'tt-soort origineel' : 'tt-soort' }, soort(z)));
    const cel = (z, blokken) => el('div', { klasse: 'tt-cel', lang: z.taal.toLowerCase(), data: { kant: z.eigen ? 'eigen' : 'ander' } },
      blokken.map((b) => blokEl(b, z.eigen ? teller : null)));
    const inhoud = s.samenScrollen
      ? el('div', { klasse: 'tt-rijen' }, uitlijning.rijen.map((r) => el('div', { klasse: r.kop ? 'tt-rij tt-koprij' : 'tt-rij' }, cel(L, r.a), cel(R, r.b))))
      : el('div', { klasse: 'tt-los' }, el('div', { klasse: 'tt-kolom' }, cel(L, L.blokken)), el('div', { klasse: 'tt-kolom' }, cel(R, R.blokken)));
    JE.vervang(sectie,
      el('div', { klasse: 'tt-balk' },
        el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', data: { tt: 'samen' }, checked: s.samenScrollen }), ' ', el('span', null, t('b.samenScrollen'))),
        el('button', { type: 'button', klasse: 'klein', data: { b: 'kopieerTweetalig' }, titel: t('b.kopieerTweetalig.uitleg') }, t('b.kopieerTweetalig')),
        el('span', { klasse: 'xs zacht' }, s.samenScrollen ? t('b.uitlijning.' + uitlijning.wijze) : t('b.uitlijning.los'))),
      el('div', { klasse: 'tt-kop', 'aria-hidden': 'true' }, kopCel(L), kopCel(R)),
      inhoud);
    for (const c of sectie.querySelectorAll('.tt-cel[data-kant]')) {
      c.classList.add('lees-tekst');
      verrijk(c, c.dataset.kant === 'eigen' ? eigen.noten : {});
      cursiveer(c);
    }
    pasLezenToe();
    toonAlleMarkeringen(false);
  }

  /** NL + FR samen kopiëren met de referentie (B 51): de geselecteerde rijen, anders alles. */
  async function kopieerTweetalig(knopEl) {
    const sectie = root.querySelector('.lees-tweetalig');
    if (!sectie) return;
    let rijen = [...sectie.querySelectorAll('.tt-rij')];
    const sel = window.getSelection();
    if (rijen.length && sel && !sel.isCollapsed && sel.rangeCount) {
      const bereik = sel.getRangeAt(0);
      const gekozen = rijen.filter((r) => bereik.intersectsNode(r));
      if (gekozen.length) rijen = gekozen;
    }
    const tekstVan = (c) => (c ? c.innerText.trim() : '');
    const paren = rijen.length ? rijen.map((r) => [tekstVan(r.children[0]), tekstVan(r.children[1])])
      : [[...sectie.querySelectorAll('.tt-kolom')].map(tekstVan)];
    const koppen = [...sectie.querySelectorAll('.tt-kop .tt-cel strong')].map((x) => x.textContent);
    const ref = referentie();
    const url = referentieUrl();
    const plat = [paren.map((p) => p[0]).filter(Boolean).join('\n\n'), paren.map((p) => p[1]).filter(Boolean).join('\n\n'), ref].join('\n\n');
    // HTML voor het klembord: alle tekst ontsnapt met JE.html (geen pagina-HTML).
    const h = JE.html;
    const alinea = (x) => String(x || '').split(/\n+/).filter(Boolean).map((r) => `<p>${h(r)}</p>`).join('');
    const html = `<table><thead><tr>${koppen.map((k) => `<th>${h(k)}</th>`).join('')}</tr></thead><tbody>${paren.map((p) => `<tr><td valign="top">${alinea(p[0])}</td><td valign="top">${alinea(p[1])}</td></tr>`).join('')}</tbody></table><p>${url ? `<a href="${h(url)}">${h(ref)}</a>` : h(ref)}</p>`;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plat], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
    } catch (e) {
      try { await navigator.clipboard.writeText(plat); } catch (e2) { knopEl.textContent = t('m.kopieerFout'); return; }
    }
    knopEl.textContent = t('bewaard.gekopieerd');
    setTimeout(() => { knopEl.textContent = t('b.kopieerTweetalig'); }, 2500);
  }

  // ------------------------------------------------------------------ twee beslissingen naast elkaar (R 12, R 17e)
  /** Een beslissing van Juportal lezen (één verzoek na een klik; gelezen structuur 7 dagen bewaard). */
  async function laadBeslissing(url) {
    const veilig = JE.juportal.veiligeUrl(url);
    if (!veilig || !/\/content\/ECLI:/.test(veilig)) throw new Error('ongeldig adres');
    const sleutel = 'duo:' + veilig;
    const c = await JE.opslag.cacheLees(sleutel).catch(() => null);
    if (c && c.data && Array.isArray(c.data.blokken)) return c.data;
    const r = await fetch(veilig, { credentials: 'include' });
    if (!r.ok) throw new Error(String(r.status));
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const m = JE.juportal.leesBeslissing(doc);
    const tk = JE.juportal.leesTekst(doc);
    const tp = P.ecliType[m.type];
    const v = {
      ecli: m.ecli, hof: m.rechtscollege || '', type: m.type || '', rolnummer: m.rolnummer || '',
      titel: `${m.type === 'CONC' ? t('b.conclusie') : tp ? (tp[JE.taal] || tp.NL) : (m.soortTitel || '')} ${m.datum ? JE.isoNaarTekst(m.datum, JE.taal) : (m.datumTekst || '')}`.trim(),
      blokken: tk ? tk.blokken : [], noten: tk ? tk.noten : {}, url: veilig,
      datum: m.datum || '', datumTekst: m.datumTekst || '', taal: (/\/(NL|FR|DE)(?:$|[?#])/.exec(veilig) || [])[1] || '',
    };
    await JE.opslag.cacheSchrijf(sleutel, v, 7 * 24 * 3600 * 1000).catch(() => {});
    return v;
  }

  /** Eén paneel: kop met eigen inhoudstafel, tekst die apart scrolt, voetnoten onderaan. */
  function tekenPaneel(v, kant) {
    const teller = { n: 0, voor: `je-${kant}-k` };
    const tekstEl = el('div', { klasse: 'lees-tekst' }, (v.blokken || []).map((b) => blokEl(b, teller)));
    verrijk(tekstEl, v.noten || {});
    cursiveer(tekstEl);
    const koppen = [...tekstEl.querySelectorAll('h2, h3')];
    const nrs = Object.keys(v.noten || {}).sort((a, b) => a - b);
    const noten = nrs.length ? el('div', { klasse: 'lees-noten onderaan' }, nrs.map((n) => el('div', { klasse: 'lees-noot', id: `je-${kant}-noot-${n}`, data: { noot: n } }, el('b', null, n), JE.bouwInhoud(v.noten[n])))) : null;
    return el('section', { klasse: 'duo-paneel', data: { kant, ecli: v.ecli || '', taal: v.taal || '' }, 'aria-label': `${v.hof} — ${v.titel}` },
      el('div', { klasse: 'duo-kop' },
        el('p', { klasse: 'hof' }, v.hof),
        el('h2', { klasse: 'duo-titel' }, v.titel),
        koppen.length ? el('details', { klasse: 'duo-inhoud' }, el('summary', null, t('b.inhoud')),
          el('ol', null, koppen.map((k) => el('li', { klasse: k.tagName === 'H3' ? 'n2' : '' }, el('a', { href: `#${k.id}` }, k.textContent.trim()))))) : null),
      el('div', { klasse: 'duo-scroll', tabindex: '0' }, tekstEl, noten));
  }

  /** Markeringen in de panelen tonen (R 3): die van de andere beslissing eerst ophalen (lokaal). */
  async function toonMarkeringenIn(sectie) {
    for (const p of sectie.querySelectorAll('.duo-paneel[data-ecli]')) {
      const ecli = p.dataset.ecli;
      if (ecli && ecli !== meta.ecli && !s.mkAnder.has(ecli)) {
        try { s.mkAnder.set(ecli, await JE.opslag.markeringenVan(ecli)); } catch (e) { s.mkAnder.set(ecli, []); }
      }
    }
    toonAlleMarkeringen(true);
  }

  // ------------------------------------------------------------------ markeringen (R 3, C 55–60)
  function notitiesAan() { return inst.notitiesAan !== false && inst.beleid.notitiesToegestaan !== false; }
  function mkBetekenis(k) { return JE.markeringen.betekenis(k, inst.markeerBetekenissen, t); }
  // De tekst van een notitie komt NOOIT in de Juportal-pagina (review BR6-02, beroepsgeheim): alleen
  // de vermelding dat er een notitie is. Lezen en schrijven gebeurt op een pagina van de extensie.
  function mkTitel(m) { return m.notitie && notitiesAan() ? `${mkBetekenis(m.kleur)} — ${t('mk.heeftNotitie')}` : mkBetekenis(m.kleur); }
  function mkLijst(ecli) { return ecli === meta.ecli ? s.mk : (s.mkAnder.get(ecli) || []); }
  /** Gegevens om de beslissing later te citeren (overzicht, export). */
  function mkInfo(ecli) {
    if (ecli !== meta.ecli) return s.duoInfo.get(ecli) || {};
    const item = referentieItem();
    return { rechtscollege: item.rechtscollege, hofCode: meta.hofCode, datum: meta.datum, datumTekst: meta.datumTekst, rolnummer: item.rolnummer, url: referentieUrl(), titel: soortTitel() };
  }
  function mkRef(ecli, nr) {
    if (ecli === meta.ecli) return referentie(nr);
    return JE.citaat.vanInfo(mkInfo(ecli), nr, { sjabloon: inst.citeerSjabloon, afkortingen: inst.afkortingen, taal: 'NL' }, (n) => JE.citaat.punt(n));
  }

  async function laadMarkeringen() {
    try { s.mk = await JE.opslag.markeringenVan(meta.ecli); } catch (e) { s.mk = []; }
    toonAlleMarkeringen(true);
  }

  /** Alle tekstblokken met hun ECLI en taal: hoofdtekst, tweetalige cellen, panelen naast elkaar. */
  function mkHouders() {
    const uit = [];
    const hoofd = root.querySelector('.lees-blad .lees-tekst');
    if (hoofd) uit.push({ el: hoofd, ecli: meta.ecli, taal: paginaTaal });
    for (const c of root.querySelectorAll('.lees-tweetalig .tt-cel[data-kant]')) uit.push({ el: c, ecli: meta.ecli, taal: (c.getAttribute('lang') || '').toUpperCase() });
    for (const p of root.querySelectorAll('.duo-paneel[data-ecli]')) {
      const tk = p.querySelector('.lees-tekst');
      if (tk) uit.push({ el: tk, ecli: p.dataset.ecli, taal: p.dataset.taal || paginaTaal });
    }
    return uit;
  }

  /** Markeringen in één tekstblok (opnieuw) aanbrengen; geeft het aantal teruggevonden markeringen. */
  function pasMarkeringenToe(h) {
    for (const m of h.el.querySelectorAll('mark.je-mk')) m.replaceWith(...m.childNodes);
    h.el.normalize();
    const items = mkLijst(h.ecli).filter((m) => m.taal === h.taal);
    if (!items.length) return 0;
    const tekstH = h.el.textContent;
    const bereiken = JE.markeringen.zonderOverlap(items.map((m) => {
      const r = JE.markeringen.zoek(tekstH, m);
      return r ? [r[0], r[1], m] : null;
    }).filter(Boolean));
    const eerste = new Set();
    omhulBereiken(h.el, bereiken.map(([b, e]) => [b, e]), (i) => {
      const m = bereiken[i][2];
      const nieuw = !eerste.has(m.id);
      eerste.add(m.id);
      // Alleen het eerste stuk van een markering is met het toetsenbord bereikbaar.
      return el('mark', { klasse: `je-mk mk-${m.kleur}${m.notitie && notitiesAan() ? ' met-notitie' : ''}`, data: { mk: m.id, ecli: h.ecli }, titel: mkTitel(m), ...(nieuw ? { tabindex: '0', role: 'button' } : {}) });
    });
    return bereiken.length;
  }

  function toonAlleMarkeringen(metInhoud) {
    if (!root) return;
    for (const h of mkHouders()) pasMarkeringenToe(h);
    if (metInhoud) tekenInhoud();
  }

  /** Nieuwe markering van de huidige selectie (alleen binnen één tekstblok). */
  async function maakMarkering(kleur) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !JE.markeringen.KLEUREN.includes(kleur)) return;
    const bereik = sel.getRangeAt(0);
    const h = mkHouders().find((x) => x.el.contains(bereik.startContainer) && x.el.contains(bereik.endContainer));
    if (!h) { meldKort(t('mk.eenBlok')); return; }
    const voor = document.createRange();
    voor.selectNodeContents(h.el);
    voor.setEnd(bereik.startContainer, bereik.startOffset);
    const tekstH = h.el.textContent;
    let start = voor.toString().length;
    let eind = start + bereik.toString().length;
    while (start < eind && /\s/.test(tekstH[start])) start++;
    while (eind > start && /\s/.test(tekstH[eind - 1])) eind--;
    if (eind - start < 2) return;
    const startEl = bereik.startContainer.nodeType === 1 ? bereik.startContainer : bereik.startContainer.parentElement;
    const alinea = startEl && startEl.closest('p[data-nr]');
    const m = { id: JE.markeringen.nieuwId(), kleur, ...JE.markeringen.anker(tekstH, start, eind), taal: h.taal, nr: alinea && h.ecli === meta.ecli ? alinea.dataset.nr : '', notitie: '', tijd: Date.now() };
    const bewaard = await JE.opslag.bewaarMarkering(h.ecli, mkInfo(h.ecli), m);
    if (!bewaard) return;
    if (h.ecli === meta.ecli) s.mk = [...s.mk, bewaard]; else s.mkAnder.set(h.ecli, [...mkLijst(h.ecli), bewaard]);
    sel.removeAllRanges();
    const balk = root.querySelector('.lees-selectiebalk');
    if (balk) balk.hidden = true;
    toonAlleMarkeringen(true);
    const nieuw = root.querySelector(`mark.je-mk[data-mk="${CSS.escape(bewaard.id)}"]`);
    if (nieuw && notitiesAan()) openMarkering(nieuw);
  }

  async function wijzigMarkering(ecli, id, deel) {
    const oud = mkLijst(ecli).find((x) => x.id === id);
    if (!oud) return null;
    const bewaard = await JE.opslag.bewaarMarkering(ecli, mkInfo(ecli), { ...oud, ...deel });
    if (!bewaard) return null;
    const lijst = mkLijst(ecli).map((x) => (x.id === id ? bewaard : x));
    if (ecli === meta.ecli) s.mk = lijst; else s.mkAnder.set(ecli, lijst);
    return bewaard;
  }

  function sluitMkPop(terug) {
    const pop = root && root.querySelector('.mk-pop');
    if (!pop) return;
    const id = pop.dataset.mk;
    pop.remove();
    if (terug) { const m = root.querySelector(`mark.je-mk[data-mk="${CSS.escape(id)}"][tabindex]`); if (m) m.focus(); }
  }

  /** Venstertje bij een markering: betekenis, kleur wijzigen, notitie, kopiëren, verwijderen. */
  /** Alleen ECLI's waarvan we zelf markeringen geladen hebben (de pagina kan data-attributen wijzigen, BR6-06). */
  function bekendEcli(ecli) { return ecli === meta.ecli || s.mkAnder.has(ecli); }
  function openMarkering(markEl) {
    sluitMkPop();
    const ecli = markEl.dataset.ecli; const id = markEl.dataset.mk;
    if (!bekendEcli(ecli)) return;
    const m = mkLijst(ecli).find((x) => x.id === id);
    if (!m) return;
    s.mkPop = { ecli, id: m.id };
    const notitie = notitiesAan() ? el('div', { klasse: 'mk-notitie' },
      el('p', { klasse: 'xs zacht' }, m.notitie ? t('mk.notitieAanwezig') : t('mk.notitieElders')),
      knop('mkNotitie', m.notitie ? t('mk.notitieLezen') : t('mk.notitieSchrijven'))) : null;
    const pop = el('div', { klasse: 'mk-pop', role: 'dialog', 'aria-label': t('mk.titel') },
      el('p', { klasse: 'mk-betekenis' }, el('span', { klasse: `mk-stip mk-${m.kleur}`, 'aria-hidden': 'true' }), ' ', el('b', null, mkBetekenis(m.kleur))),
      el('div', { klasse: 'mk-kleuren', role: 'group', 'aria-label': t('mk.kleur') },
        JE.markeringen.KLEUREN.map((k) => el('button', { type: 'button', klasse: `mk-stip mk-${k}`, data: { mkkleur: k }, 'aria-pressed': String(k === m.kleur), titel: mkBetekenis(k), 'aria-label': mkBetekenis(k) }))),
      notitie,
      el('div', { klasse: 'knoppen' }, knop('mkKopieer', t('mk.kopieer')), knop('mkWeg', t('mk.verwijder')), knop('mkSluit', t('mk.sluit'))));
    root.append(pop);
    const r = markEl.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    pop.style.top = `${r.bottom - rr.top + 8}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left - rr.left, rr.width - 340))}px`;
    pop.querySelector('button').focus();
  }

  async function mkActie(d, doelEl) {
    const pop = doelEl.closest('.mk-pop');
    if (!pop || !s.mkPop || !bekendEcli(s.mkPop.ecli)) return;
    const { ecli, id } = s.mkPop;
    if (d.mkkleur) {
      await wijzigMarkering(ecli, id, { kleur: d.mkkleur });
      toonAlleMarkeringen(true);
      const m = root.querySelector(`mark.je-mk[data-mk="${CSS.escape(id)}"]`);
      if (m) openMarkering(m);
    } else if (d.b === 'mkKopieer') {
      const m = mkLijst(ecli).find((x) => x.id === id);
      if (!m) return;
      const tekstC = JE.markeringen.alsCitaten([{ info: {}, m }], () => mkRef(ecli, m.nr), { betekenis: mkBetekenis, metNotitie: notitiesAan() });
      await JE.citaat.kopieer(tekstC, ecli === meta.ecli ? referentieUrl() : (mkInfo(ecli).url || ''));
      doelEl.textContent = t('bewaard.gekopieerd');
    } else if (d.b === 'mkWeg') {
      const oudM = mkLijst(ecli).find((x) => x.id === id);
      await JE.opslag.verwijderMarkering(ecli, id);
      const lijst = mkLijst(ecli).filter((x) => x.id !== id);
      if (ecli === meta.ecli) s.mk = lijst; else s.mkAnder.set(ecli, lijst);
      sluitMkPop();
      toonAlleMarkeringen(true);
      meldOngedaan(t('mk.verwijderd'), async () => {
        const terug = await JE.opslag.bewaarMarkering(ecli, mkInfo(ecli), oudM);
        if (!terug) return;
        if (ecli === meta.ecli) s.mk = [...s.mk, terug]; else s.mkAnder.set(ecli, [...mkLijst(ecli), terug]);
        toonAlleMarkeringen(true);
      });
    } else if (d.b === 'mkSluit') sluitMkPop(true);
    else if (d.b === 'mkNotitie') {
      // Notities op de pagina "Bewaard en geschiedenis → Markeringen" van de extensie (BR6-02).
      sluitMkPop();
      api.runtime.sendMessage({ type: 'je:bib', actie: 'markeringen' }).catch(() => {});
    }
  }

  /** Inhoudstafel: mijn markeringen van deze beslissing (C 58), met sprong en export. */
  function mkInhoud() {
    const lijst = s.mk || [];
    if (!lijst.length) return null;
    return [el('h2', null, t('mk.inhoud', { n: lijst.length })),
      el('ol', { klasse: 'mk-lijst' }, lijst.map((m) => {
        const hier = [...root.querySelectorAll(`mark.je-mk[data-mk="${CSS.escape(m.id)}"]`)].some((x) => !x.closest('[hidden]'));
        const kort = m.exact.replace(/\s+/g, ' ').trim();
        const label = [el('span', { klasse: `mk-stip mk-${m.kleur}`, 'aria-hidden': 'true' }), ' ', kort.length > 70 ? kort.slice(0, 70) + '…' : kort];
        return el('li', null, hier
          ? el('button', { type: 'button', klasse: 'mk-sprong', data: { mkspring: m.id }, titel: mkBetekenis(m.kleur) }, label)
          : el('span', { klasse: 'zacht', titel: t('mk.nietHier', { taal: m.taal }) }, label, ' ', el('span', { klasse: 'xs' }, `(${m.taal})`)));
      })),
      el('div', { klasse: 'snel' }, knop('mkAlles', t('mk.kopieerAlle')))];
  }

  async function kopieerAlleMarkeringen(doelEl) {
    const tekstC = JE.markeringen.alsCitaten(s.mk.map((m) => ({ info: {}, m })), (i, nr) => referentie(nr), { betekenis: mkBetekenis, metNotitie: notitiesAan() });
    await JE.citaat.kopieer(tekstC, '');
    doelEl.textContent = t('bewaard.gekopieerd');
    setTimeout(() => { doelEl.textContent = t('mk.kopieerAlle'); }, 2500);
  }

  // ------------------------------------------------------------------ relevant tijdstip (E 69)
  /** Aanslagjaren die in de tekst vermeld worden (inkomstenbelastingen), als kleine regel bij de referentie. */
  function toonTijdstip() {
    const jaren = new Set();
    const tekstB = ((tekst && tekst.blokken) || []).map((b) => b.tekst).join(' ');
    for (const re of P.aanslagjaar) {
      for (const m of tekstB.matchAll(new RegExp(re.source, 'gi'))) {
        const van = Number(m[1]); const tot = Number(m[2] || m[1]);
        if (van >= 1950 && tot <= 2100 && tot >= van && tot - van <= 15) for (let j = van; j <= tot; j++) jaren.add(j);
      }
    }
    if (!jaren.size) return;
    const lijst = [...jaren].sort((a, b) => a - b);
    const ref = root.querySelector('.lees-ref');
    if (ref) ref.after(el('p', { klasse: 'lees-tijdstip xs zacht' }, t('b.tijdstip', { jaren: lijst.length > 6 ? `${lijst[0]}–${lijst[lijst.length - 1]}` : lijst.join(', ') })));
  }

  // ------------------------------------------------------------------ afdrukken (R 21)
  /**
   * Referentie bovenaan en in de voettekst van elke afgedrukte pagina (paginamarge, Chrome 131+).
   * De tekst komt uit de gelezen gegevens: in de CSS-tekenreeks worden aanhalingstekens, backslashes
   * en regeleinden ontsnapt, zodat er niets anders dan tekst in de stijl terechtkomt.
   */
  function zetAfdruk() {
    const ref = `${referentie()} ${referentieUrl()}`.trim();
    root.prepend(el('p', { klasse: 'print-kop', 'aria-hidden': 'true' }, ref));
    // Witte lijst (review BR6-05): letters, cijfers en gewone leestekens blijven; al de rest wordt een CSS-escape.
    const cssTekst = ref.replace(/[^\p{L}\p{N} .,:;/_()°§'’-]/gu, (c) => `\\${c.codePointAt(0).toString(16)} `);
    let stijl = document.getElementById('je-print-stijl');
    if (!stijl) { stijl = document.createElement('style'); stijl.id = 'je-print-stijl'; document.head.append(stijl); }
    stijl.textContent = `@page { margin: 16mm 16mm 20mm; @bottom-left { content: "${cssTekst}"; font: 8pt sans-serif; color: #555; } @bottom-right { content: counter(page); font: 8pt sans-serif; color: #555; } }`;
    root.dataset.printMk = inst.lezen.printMarkeringen === false ? 'uit' : 'aan';
  }

  // ------------------------------------------------------------------ fiscale artikels (R 10)
  function wetVan(afk) {
    const n = (x) => String(x).replace(/\s+/g, '').toLowerCase();
    for (const w of JE.wetboeken.lijst) if (w.afkortingen.some((a) => n(a) === n(afk))) return w.juportal;
    return '';
  }
  /** Meest genoemde aanslagjaar in de tekst (alleen als hint voor de juiste versie op Fisconetplus). */
  function aanslagjaarInTekst() {
    const tel = new Map();
    const tekstB = ((tekst && tekst.blokken) || []).map((b) => b.tekst).join(' ');
    for (const re of P.aanslagjaar) for (const m of tekstB.matchAll(new RegExp(re.source, 'gi'))) tel.set(m[1], (tel.get(m[1]) || 0) + 1);
    const beste = [...tel.entries()].sort((a, b) => b[1] - a[1])[0];
    return beste ? beste[0] : '';
  }
  function sluitArtMenu() { const m = root && root.querySelector('.art-menu'); if (m) m.remove(); }
  /** Klein menu bij een wetsartikel: rechtspraak zoeken; bij fiscale wetboeken ook Fisconetplus. */
  function artikelMenu(a) {
    sluitArtMenu();
    const wet = wetVan(a.dataset.afk);
    const zoekTekst = `art. ${a.dataset.art} ${a.dataset.afk}`;
    const fiscaal = !!JE.links.FISCAAL[wet] && inst.beleid.extraBronnenToegestaan !== false;
    if (!fiscaal) { openZoeken({ wetsartikelTekst: zoekTekst }); return; }
    if (!a.dataset.menuId) a.dataset.menuId = 'm' + Math.random().toString(36).slice(2, 8);
    const l = JE.links.fisconet(a.dataset.art, wet, paginaTaal === 'FR' ? 'FR' : 'NL');
    const aj = aanslagjaarInTekst();
    const ext = (link, label) => el('a', { klasse: 'je-ext zoeklink', href: link.url, target: '_blank', rel: 'noopener noreferrer' }, label);
    const menu = el('div', { klasse: 'art-menu mk-pop', role: 'dialog', 'aria-label': a.textContent, data: { voor: a.dataset.menuId } },
      el('p', { klasse: 'mk-betekenis' }, el('b', null, a.textContent)),
      el('ul', { klasse: 'art-keuzes' },
        el('li', null, el('button', { type: 'button', klasse: 'link', data: { artZoek: zoekTekst } }, t('art.rechtspraak'))),
        inst.fisconetLinks === true && l ? [
          el('li', null, ext(l.artikel, t('art.fisconet'))),
          el('li', null, ext(l.commentaar, t('art.commentaar'))),
        ] : null),
      inst.fisconetLinks === true
        ? el('p', { klasse: 'xs zacht' }, aj ? t('art.versieAj', { aj }) : t('art.versie'))
        : el('div', null, el('p', { klasse: 'xs zacht' }, t('art.fisconetUit')), knop('fisconetAan', t('art.fisconetAanzetten'))),
      el('div', { klasse: 'knoppen' }, knop('artSluit', t('mk.sluit'))));
    root.append(menu);
    const r = a.getBoundingClientRect(); const rr = root.getBoundingClientRect();
    menu.style.top = `${r.bottom - rr.top + 6}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left - rr.left, rr.width - 340))}px`;
    menu.querySelector('button, a').focus();
  }

  // ------------------------------------------------------------------ leesplaats, "Lees later", focus (R 17)
  /** Leesplaats bewaren (vertraagd, bij scrollen); niet in de weergave naast elkaar. */
  function planLeesplaats() {
    clearTimeout(s.plaatsTimer);
    s.plaatsTimer = setTimeout(() => {
      if (!document.body.classList.contains('je-herstijld') || root.querySelector('.lees-duo')) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 200) JE.opslag.bewaarLeesplaats(meta.ecli, window.scrollY / max).catch(() => {});
    }, 1500);
  }
  async function herstelLeesplaats() {
    let deel = 0;
    try { deel = await JE.opslag.leesplaats(meta.ecli); } catch (e) { return; }
    if (deel < 0.05 || termen.length) return;
    const blad = root.querySelector('.lees-blad');
    blad.prepend(el('div', { klasse: 'lees-melding lees-verder', role: 'status' },
      el('p', null, t('b.verder.tekst', { pct: Math.round(deel * 100) })),
      el('div', { klasse: 'knoppen' }, knop('verderLezen', t('b.verder'), { data: { b: 'verderLezen', deel: String(deel) } }), knop('meldingWeg2', t('b.meldingWeg')))));
  }
  async function toonLeesLaterStand() {
    const k = root && root.querySelector('[data-b="leesLater"]');
    if (!k) return;
    const aan = (await JE.opslag.leesLater()).some((b) => b.ecli === meta.ecli);
    k.textContent = aan ? t('b.leesLater.aan') : t('b.leesLater');
    k.setAttribute('aria-pressed', String(aan));
  }
  function wisselFocus(aan) {
    const nu = aan === undefined ? !root.classList.contains('focus') : aan;
    root.classList.toggle('focus', nu);
    const k = root.querySelector('[data-b="focus"]');
    if (k) { k.setAttribute('aria-pressed', String(nu)); k.textContent = nu ? t('b.focus.uit') : t('b.focus'); }
    if (nu) meldKort(t('b.focus.melding'));
  }

  async function openDuo(url, knopEl) {
    const raster = root.querySelector('.lees-raster');
    const normaal = root.querySelector('.lees-tekst-sectie');
    if (root.querySelector('.lees-tweetalig')) { const k = root.querySelector('[data-b="naast"]'); if (k) await wisselNaast(k); }
    sluitDuo();
    if (knopEl) knopEl.disabled = true;
    const sectie = el('section', { klasse: 'lees-duo', 'aria-label': t('b.duoTitel') }, el('p', { klasse: 'zacht' }, t('b.laden')));
    normaal.after(sectie);
    try {
      const ander = await laadBeslissing(url);
      const eigen = { ecli: meta.ecli, hof: meta.rechtscollege, titel: soortTitel(), type: meta.type, taal: paginaTaal, blokken: (tekst && tekst.blokken) || [], noten: (tekst && tekst.noten) || {} };
      if (ander.ecli) s.duoInfo.set(ander.ecli, { rechtscollege: ander.hof, hofCode: (/^ECLI:BE:([A-Z0-9]+):/.exec(ander.ecli) || [])[1] || '', datum: ander.datum || '', datumTekst: ander.datumTekst || '', rolnummer: ander.rolnummer, url: ander.url, titel: ander.titel });
      // Arrest links, conclusie rechts; anders: deze beslissing links.
      const [a, b] = eigen.type === 'CONC' && ander.type === 'ARR' ? [ander, eigen] : [eigen, ander];
      normaal.hidden = true;
      raster.classList.add('naast');
      JE.vervang(sectie,
        el('div', { klasse: 'duo-balk' },
          el('div', { klasse: 'duo-tabs', role: 'tablist' },
            el('button', { type: 'button', role: 'tab', klasse: 'klein', data: { b: 'duoTab', kant: 'a' }, 'aria-selected': 'true' }, a.titel),
            el('button', { type: 'button', role: 'tab', klasse: 'klein', data: { b: 'duoTab', kant: 'b' }, 'aria-selected': 'false' }, b.titel)),
          knop('duoWissel', t('b.duoWissel')),
          knop('duoSluit', t('b.duoSluit'))),
        el('div', { klasse: 'duo-panelen' }, tekenPaneel(a, 'a'), tekenPaneel(b, 'b')));
      sectie.dataset.tab = 'a';
      toonMarkeringenIn(sectie);
      tekenVerwant();
      tekenInhoud();
    } catch (e) {
      JE.vervang(sectie, el('p', { klasse: 'zacht' }, t('b.duoFout')));
      setTimeout(() => sectie.remove(), 6000);
    }
    if (knopEl) knopEl.disabled = false;
  }

  function sluitDuo() {
    const duo = root.querySelector('.lees-duo');
    if (!duo) return;
    duo.remove();
    root.querySelector('.lees-tekst-sectie').hidden = false;
    if (!root.querySelector('.lees-tweetalig')) root.querySelector('.lees-raster').classList.remove('naast');
    tekenVerwant();
    tekenInhoud();
    requestAnimationFrame(plaatsZijnoten);
  }

  /** Andere beslissing kiezen om ernaast te tonen (R 17e): ECLI typen of uit de bewaarde kiezen. */
  async function kiesAndereBeslissing() {
    root.querySelectorAll('dialog.lees-kies').forEach((x) => x.remove());
    const bewaard = (await JE.opslag.bewaardeBeslissingen()).filter((b) => b.ecli !== meta.ecli).slice(0, 30);
    const invoer = el('input', { type: 'text', placeholder: 'ECLI:BE:…', 'aria-label': t('b.duoEcli') });
    const fout = el('p', { klasse: 'fout-tekst', role: 'alert' });
    const d = el('dialog', { klasse: 'lees-kies', 'aria-labelledby': 'je-kies-titel' },
      el('h2', { id: 'je-kies-titel' }, t('b.duoKies')),
      el('label', { klasse: 'veld' }, el('span', null, t('b.duoEcli')), invoer), fout,
      el('h3', null, t('b.duoBewaard')),
      bewaard.length ? el('ul', { klasse: 'lijst' }, bewaard.map((b) => el('li', null,
        el('span', { klasse: 'wat' }, el('strong', null, b.naam || `${b.rechtscollege} ${b.datumTekst || (b.datum ? JE.isoNaarTekst(b.datum, JE.taal) : '')}`), el('small', null, b.ecli)),
        el('button', { type: 'button', klasse: 'klein', data: { kiesEcli: b.ecli } }, t('b.duoOpen'))))) : el('p', { klasse: 'zacht' }, t('b.duoGeenBewaard')),
      el('div', { klasse: 'onderaan' }, el('button', { type: 'button', data: { kies: 'sluit' } }, t('sluiten')),
        el('button', { type: 'button', klasse: 'primair', data: { kies: 'open' } }, t('b.duoOpen'))));
    root.append(d);
    const open = (ecli) => {
      const e = String(ecli || '').trim().toUpperCase();
      if (!/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(e)) { fout.textContent = t('b.duoEcliFout'); return; }
      d.close(); d.remove();
      openDuo(JE.juportal.beslissingUrl(e, paginaTaal));
    };
    d.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.kies === 'sluit') { d.close(); d.remove(); } else if (b.dataset.kies === 'open') open(invoer.value); else if (b.dataset.kiesEcli) open(b.dataset.kiesEcli);
    });
    invoer.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(invoer.value); } });
    d.showModal();
    invoer.focus();
  }

  // ------------------------------------------------------------------ pdf (D 63)
  async function downloadPdf(url, naam, knopEl) {
    const veilig = JE.juportal.veiligeUrl(url);
    if (!veilig || !/\/JUPORTAwork\/[^/]+\.pdf(\?|$)/.test(veilig)) return;
    const oud = knopEl.textContent;
    knopEl.disabled = true;
    knopEl.textContent = t('b.laden');
    try {
      const r = await fetch(veilig, { credentials: 'include' });
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const a = el('a', { download: naam });
      a.href = URL.createObjectURL(blob); // controle:nagekeken — blob:-URL van een pdf die net van Juportal kwam
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    } catch (e) {
      window.open(veilig, '_blank', 'noopener');
    }
    knopEl.disabled = false;
    knopEl.textContent = oud;
  }

  // ------------------------------------------------------------------ originele weergave (K 90)
  function toonTerugknop() {
    if (document.querySelector('.je-terugknop[data-terug]')) return;
    const b = el('button', { type: 'button', klasse: 'je-terugknop', data: { terug: '1' } }, t('b.leesweergaveKnop'));
    b.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      b.remove();
      if (!root) bouw(); else document.body.classList.add('je-herstijld');
    });
    document.body.append(b);
  }

  // ------------------------------------------------------------------ gebeurtenissen
  // ------------------------------------------------------------------ bewaren (R 15)
  function bewaarItem() {
    return { ecli: meta.ecli, rechtscollege: meta.rechtscollege, datum: meta.datum, datumTekst: meta.datumTekst,
      rolnummer: meta.rolnummer, taal: paginaTaal, url: JE.juportal.beslissingUrl(meta.ecli, paginaTaal) };
  }
  async function toonBewaarStand() {
    const k = root && root.querySelector('[data-b="bewaar"]');
    if (!k) return;
    const bewaard = (await JE.opslag.bewaardeBeslissingen()).some((b) => b.ecli === meta.ecli);
    k.textContent = bewaard ? t('b.bewaard') : t('b.bewaar');
    k.setAttribute('aria-pressed', String(bewaard));
  }

  // ------------------------------------------------------------------ "Meer zoals dit" (R 16)
  const VULWOORDEN = new Set(('artikel article wetboek code eiseres eiser verweerster verweerder demanderesse demandeur defenderesse defendeur ' +
    'middel moyen arrest arret beslissing decision overweging grond gronden zaak affaire partij partie partijen parties hetgeen ' +
    'worden werden wordt heeft hebben zijn deze dient kunnen moeten tussen omdat zodat waarbij welke zoals echter alleen ' +
    'cette celle ceux dont lorsque ainsi selon entre aussi meme leurs avoir etait etre sont dans pour avec sans faire peut doit').split(' '));
  /** Kernbegrippen uit een passage: woorden van minstens 5 letters, zonder vulwoorden, meest voorkomend en langst eerst. */
  function kernwoorden(tekst) {
    const tel = new Map();
    for (const m of String(tekst).toLowerCase().matchAll(/[\p{L}][\p{L}'’-]{4,}/gu)) {
      const w = m[0].replace(/^[a-z]['’]/, '');
      if (w.length < 5 || VULWOORDEN.has(JE.zonderAccenten(w))) continue;
      tel.set(w, (tel.get(w) || 0) + 1);
    }
    return [...tel.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 6).map(([w]) => w);
  }
  /** Kleine balk bij een selectie in de tekst (stap 3 voegt hier de markeerkleuren aan toe). */
  function toonSelectieBalk() {
    const sel = window.getSelection();
    let balk = root.querySelector('.lees-selectiebalk');
    const tekst = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    const bereik = tekst && sel.rangeCount ? sel.getRangeAt(0) : null;
    const binnen = bereik && (bereik.commonAncestorContainer.nodeType === 1 ? bereik.commonAncestorContainer : bereik.commonAncestorContainer.parentElement);
    if (!bereik || !binnen || !binnen.closest('.lees-tekst, .lees-tweetalig') || !root.contains(binnen) || tekst.length < 2) {
      if (balk) balk.hidden = true;
      return;
    }
    if (!balk) {
      balk = el('div', { klasse: 'lees-selectiebalk', role: 'toolbar', 'aria-label': t('b.selectie') },
        el('span', { klasse: 'mk-kleuren', role: 'group', 'aria-label': t('mk.markeer') },
          JE.markeringen.KLEUREN.map((k) => el('button', { type: 'button', klasse: `mk-stip mk-${k}`, data: { mkmaak: k }, titel: t('mk.markeerAls', { betekenis: mkBetekenis(k) }), 'aria-label': t('mk.markeerAls', { betekenis: mkBetekenis(k) }) }))),
        knop('meerZoals', t('b.meerZoals'), { titel: t('b.meerZoals.uitleg') }));
      // Klikken in de balk mag de selectie niet opheffen.
      balk.addEventListener('mousedown', (e) => e.preventDefault());
      root.append(balk);
    }
    s.selectieTekst = tekst.slice(0, 3000);
    balk.querySelector('[data-b="meerZoals"]').hidden = tekst.split(/\s+/).length < 3;
    const r = bereik.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    balk.style.top = `${r.bottom - rr.top + 8}px`;
    balk.style.left = `${Math.max(8, Math.min(r.left - rr.left, rr.width - 260))}px`;
    balk.hidden = false;
  }

  function openZoeken(z) {
    api.runtime.sendMessage({ type: 'je:openZoeken', z }).catch(() => {});
  }

  function koppel() {
    root.addEventListener('click', (e) => {
      // Alleen echte klikken van de gebruiker: een script van de pagina kan geen acties uitlokken (review BR-02).
      if (!e.isTrusted) return;
      // Klik op een markering (zonder selectie): venstertje openen (R 3).
      const mkEl = e.target.closest && e.target.closest('mark.je-mk');
      const selNu = window.getSelection();
      if (mkEl && root.contains(mkEl) && (!selNu || selNu.isCollapsed) && !e.target.closest('a')) { openMarkering(mkEl); return; }
      if (!e.target.closest('.mk-pop')) sluitMkPop();
      if (!e.target.closest('.art-menu') && !e.target.closest('a.je-art')) sluitArtMenu();
      const doelEl = e.target.closest('button, a');
      // Klik in een tweetalige rij (niet op een link): die rij blijft opgelicht (ook op aanraakschermen).
      const rij = !doelEl && e.target.closest && e.target.closest('.tt-rij');
      if (rij && root.contains(rij)) {
        const was = rij.classList.contains('vast');
        root.querySelectorAll('.tt-rij.vast').forEach((x) => x.classList.remove('vast'));
        if (!was) rij.classList.add('vast');
      }
      if (!doelEl || !root.contains(doelEl)) return;
      if (doelEl.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
      // Op een smal scherm: na een keuze in de inhoudstafel klapt ze weer dicht.
      const toc = doelEl.closest('.lees-toc');
      if (toc && toc.classList.contains('open') && doelEl.tagName === 'A') {
        toc.classList.remove('open');
        const k = toc.querySelector('.toc-knop');
        if (k) k.setAttribute('aria-expanded', 'false');
      }
      const d = doelEl.dataset;
      if (d.b === 'kleiner' || d.b === 'groter') wijzigLezen({ grootte: Math.max(14, Math.min(28, s.lezen.grootte + (d.b === 'groter' ? 1 : -1))) });
      else if (d.b === 'instellingen') openInstellingen();
      else if (d.b === 'ai' && inst.aiKopieren && inst.beleid.aiToegestaan) openAi();
      else if (d.b === 'pdf' && inst.beleid.exportToegestaan) downloadPdf(meta.pdf, bestandsnaam(), doelEl);
      else if (d.b === 'pdfConclusie' && inst.beleid.exportToegestaan && s.conclusie) downloadPdf(s.conclusie.pdf, bestandsnaam('concl'), doelEl);
      else if (d.b === 'print') window.print();
      else if (d.b === 'bewaar') {
        (async () => {
          const bewaard = (await JE.opslag.bewaardeBeslissingen()).some((b) => b.ecli === meta.ecli);
          if (bewaard) await JE.opslag.verwijderBeslissing(meta.ecli); else await JE.opslag.bewaarBeslissing(bewaarItem());
          // Bibliotheek (R 4): met de volledige tekst, in de opslag van de extensie (via de achtergrond).
          const b = { ...bewaarItem(), rolnummer: referentieItem().rolnummer, hofCode: meta.hofCode, type: meta.type, rechtsgebied: meta.rechtsgebied || '',
            blokken: ((tekst && tekst.blokken) || []).map((x) => ({ soort: x.soort, tekst: x.tekst, inhoud: x.inhoud })), noten: (tekst && tekst.noten) || {} };
          api.runtime.sendMessage({ type: 'je:bib', actie: bewaard ? 'verwijder' : 'bewaar', b }).catch(() => {});
          if (!bewaard) meldKort(t('b.inBibliotheek'));
          toonBewaarStand();
        })();
      } else if (d.b === 'meerZoals') {
        const w = kernwoorden(s.selectieTekst || '');
        if (w.length) openZoeken({ expressie: w.join(' '), modus: 'NATURAL' });
        const balk = root.querySelector('.lees-selectiebalk');
        if (balk) balk.hidden = true;
      }
      else if (d.b === 'naast') wisselNaast(doelEl);
      else if (d.b === 'kopieerTweetalig') kopieerTweetalig(doelEl);
      else if (d.b === 'duoConclusie') {
        if (root.querySelector('.lees-duo')) sluitDuo();
        else {
          const url = meta.type === 'CONC' ? linkUrl((meta.arrestLinks || [])[0] && meta.arrestLinks[0].url) : (s.conclusie && s.conclusie.url);
          if (url) openDuo(url, doelEl);
        }
      } else if (d.b === 'duoAnder') kiesAndereBeslissing();
      else if (d.b === 'duoSluit') sluitDuo();
      else if (d.b === 'duoWissel') { const duo = root.querySelector('.lees-duo'); if (duo) duo.classList.toggle('omgewisseld'); }
      else if (d.b === 'duoTab') {
        const duo = root.querySelector('.lees-duo');
        if (duo) { duo.dataset.tab = d.kant; duo.querySelectorAll('[data-b="duoTab"]').forEach((k) => k.setAttribute('aria-selected', String(k.dataset.kant === d.kant))); }
      }
      else if (d.b === 'toc') {
        const nav = root.querySelector('.lees-toc');
        const open = nav.classList.toggle('open');
        doelEl.setAttribute('aria-expanded', String(open));
      } else if (d.b === 'meldingWeg') {
        const m = doelEl.closest('.lees-melding');
        if (m) m.remove();
        inst.meldingGeenVertaling = false;
        JE.opslag.bewaarInstellingen({ meldingGeenVertaling: false });
      }
      else if (d.mkmaak) maakMarkering(d.mkmaak);
      else if (d.mkkleur || d.b === 'mkKopieer' || d.b === 'mkWeg' || d.b === 'mkSluit' || d.b === 'mkNotitie') mkActie(d, doelEl);
      else if (d.b === 'mkAlles') kopieerAlleMarkeringen(doelEl);
      else if (d.mkspring) {
        const m = [...root.querySelectorAll(`mark.je-mk[data-mk="${CSS.escape(d.mkspring)}"]`)].find((x) => !x.closest('[hidden]'));
        if (m) { m.scrollIntoView({ block: 'center' }); m.focus({ preventScroll: true }); }
      }
      else if (d.b === 'leesLater') {
        (async () => {
          const aan = (await JE.opslag.leesLater()).some((b) => b.ecli === meta.ecli);
          await JE.opslag.zetLeesLater(bewaarItem(), !aan);
          toonLeesLaterStand();
        })();
      }
      else if (d.b === 'focus') wisselFocus();
      else if (d.b === 'verderLezen') {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.max(0, Number(d.deel) || 0) * max);
        const mld = doelEl.closest('.lees-melding'); if (mld) mld.remove();
      }
      else if (d.b === 'meldingWeg2') { const mld = doelEl.closest('.lees-melding'); if (mld) mld.remove(); }
      else if (d.hdhof) { e.preventDefault(); openZoeken({ rechtscolleges: [d.hdhof], datumVan: d.hddat, datumTot: d.hddat }); }
      else if (d.b === 'bibliotheek') api.runtime.sendMessage({ type: 'je:bib', actie: 'open' }).catch(() => {});
      else if (d.b === 'artSluit') sluitArtMenu();
      else if (d.b === 'zoeken') openZoeken({});
      else if (d.b === 'wieCiteert') openZoeken({ ecli: meta.ecli, ecliAangehaald: true });
      else if (d.b === 'origineel') { document.body.classList.remove('je-herstijld'); toonTerugknop(); window.scrollTo(0, 0); }
      else if (d.b === 'kopieer') {
        JE.citaat.kopieer(referentie(), referentieUrl()).then(() => { doelEl.textContent = t('bewaard.gekopieerd'); setTimeout(() => { doelEl.textContent = t('b.kopieer'); }, 2500); });
      } else if (d.spring) { e.preventDefault(); const k = root.querySelector('#' + CSS.escape(d.spring)); if (k) k.scrollIntoView({ block: 'start' }); }
      else if (d.term) springTerm(Number(d.term));
      else if (d.rol) { e.preventDefault(); openZoeken({ rolnummer: d.rol }); }
      else if (d.art) { e.preventDefault(); artikelMenu(doelEl); }
      else if (d.artZoek) { sluitArtMenu(); openZoeken({ wetsartikelTekst: d.artZoek }); }
      else if (d.b === 'fisconetAan') {
        inst.fisconetLinks = true;
        JE.opslag.bewaarInstellingen({ fisconetLinks: true });
        const a = root.querySelector('.art-menu');
        const bron = a && root.querySelector(`a.je-art[data-menu-id="${a.dataset.voor}"]`);
        if (bron) artikelMenu(bron);
      } else if (doelEl.closest('.art-menu') && doelEl.tagName === 'A') setTimeout(sluitArtMenu, 0);
      else if (d.noot) { e.preventDefault(); toonNoot(d.noot, doelEl); }
    });
    // Nummer en voetnoot lichten samen op (B 43).
    const licht = (e, aan) => {
      const x = e.target.closest && e.target.closest('[data-noot]');
      if (!x) return;
      root.querySelectorAll(`[data-noot="${CSS.escape(x.dataset.noot)}"]`).forEach((y) => y.classList.toggle('licht', aan));
    };
    root.addEventListener('mouseover', (e) => licht(e, true));
    root.addEventListener('mouseout', (e) => licht(e, false));
    root.addEventListener('focusin', (e) => licht(e, true));
    root.addEventListener('focusout', (e) => licht(e, false));
    window.addEventListener('resize', () => requestAnimationFrame(() => { zetBalkHoogte(); plaatsZijnoten(); planVolgLezen(); }));
    window.addEventListener('scroll', planVolgLezen, { passive: true });
    window.addEventListener('scroll', planLeesplaats, { passive: true });
    zetBalkHoogte();
    root.addEventListener('change', (e) => {
      if (!e.isTrusted || !e.target.dataset || e.target.dataset.tt !== 'samen') return;
      s.samenScrollen = !!e.target.checked;
      JE.opslag.bewaarInstellingen({ samenScrollen: s.samenScrollen });
      const sectie = root.querySelector('.lees-tweetalig');
      if (sectie && s.tweede) { tekenTweetalig(sectie); tekenInhoud(); }
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => plaatsZijnoten());

    // Bij kopiëren van tekst de referentie toevoegen (D 62). De HTML-versie voor het klembord
    // wordt opgebouwd uit gekloonde DOM-knopen (geen pagina-HTML als tekst).
    root.addEventListener('mouseup', () => setTimeout(toonSelectieBalk, 0));
    root.addEventListener('keyup', (e) => { if (e.shiftKey) toonSelectieBalk(); });
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      const balk = root.querySelector('.lees-selectiebalk');
      if (balk && (!sel || sel.isCollapsed)) balk.hidden = true;
    });
    toonBewaarStand();

    document.addEventListener('copy', (e) => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount !== 1 || !document.body.classList.contains('je-herstijld')) return;
      // De HELE selectie moet binnen de leestekst of de voetnoten liggen (review BR-01).
      const bereik = sel.getRangeAt(0);
      const gemeen = bereik.commonAncestorContainer.nodeType === 1 ? bereik.commonAncestorContainer : bereik.commonAncestorContainer.parentElement;
      if (!gemeen || !gemeen.closest('.lees-tekst, .lees-noten, .lees-tweetalig') || !root.contains(gemeen)) return;
      // Nummer van de alinea waar de selectie begint (R 19).
      const start = bereik.startContainer.nodeType === 1 ? bereik.startContainer : bereik.startContainer.parentElement;
      const alinea = start && start.closest('p[data-nr]');
      const ref = referentie(alinea && !alinea.closest('.duo-paneel, .tt-cel[data-kant="ander"]') ? alinea.dataset.nr : '');
      const url = referentieUrl();
      // Grondwettelijk Hof: waarschuwen bij een A-paragraaf (standpunt van een partij).
      if (alinea && alinea.classList.contains('gwh-a')) meldKort(t('b.gwhA.let'));
      // Klembord-HTML opnieuw opbouwen uit een witte lijst (geen gekloonde knopen rechtstreeks).
      const houder = el('div', null, veiligeKopie(bereik.cloneContents()), el('p', null, url ? el('a', { href: url }, ref) : ref));
      e.clipboardData.setData('text/plain', `${sel.toString()}\n\n${ref}`);
      e.clipboardData.setData('text/html', new XMLSerializer().serializeToString(houder)); // controle:nagekeken — houder opgebouwd met JE.el uit een witte lijst (review BR-01)
      e.preventDefault();
    });

    // Sneltoetsen in de leesweergave.
    document.addEventListener('keydown', (e) => {
      if (!e.isTrusted) return;
      if (!document.body.classList.contains('je-herstijld') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && root.querySelector('.art-menu')) { sluitArtMenu(); return; }
      if (e.key === 'Escape' && root.querySelector('.mk-pop')) { sluitMkPop(true); return; }
      if (e.key === 'Escape' && root.classList.contains('focus') && !root.querySelector('dialog[open]')) { wisselFocus(false); return; }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('mark.je-mk')) { e.preventDefault(); openMarkering(e.target); return; }
      if (e.target.matches('input, textarea, select') || root.querySelector('dialog[open]')) return;
      if (e.key === 'n') springTerm(1);
      else if (e.key === 'N') springTerm(-1);
      else if (e.key === '+') wijzigLezen({ grootte: Math.min(28, s.lezen.grootte + 1) });
      else if (e.key === '-') wijzigLezen({ grootte: Math.max(14, s.lezen.grootte - 1) });
    });
    if (termen.length) setTimeout(() => springTerm(1), 300);
  }

  /**
   * Gekopieerde inhoud opnieuw opbouwen: alleen tekst, alinea's, koppen, regeleindes, eenvoudige
   * opmaak en https-links naar Juportal of extern; alle andere elementen en ALLE attributen vallen weg.
   */
  function veiligeKopie(bron) {
    const toegelaten = ['p', 'h2', 'h3', 'br', 'b', 'strong', 'i', 'em', 'u', 'sup', 'sub', 'mark'];
    const frag = document.createDocumentFragment();
    for (const k of bron.childNodes) {
      if (k.nodeType === 3) { frag.append(k.textContent); continue; }
      if (k.nodeType !== 1) continue;
      const tag = k.tagName.toLowerCase();
      if (tag === 'a') {
        const href = JE.juportal.veiligeUrl(k.getAttribute('href') || '', { extern: true });
        frag.append(href ? el('a', { href }, veiligeKopie(k)) : veiligeKopie(k));
      } else if (toegelaten.includes(tag)) frag.append(el(tag, null, veiligeKopie(k)));
      else frag.append(veiligeKopie(k));
    }
    return frag;
  }

  /** Voetnoot tonen: naast de tekst (oplichten) of als venstertje (smal scherm / onderaan). */
  function toonNoot(nr, bron) {
    const bereik = bron.closest('.duo-paneel') || root; // naast elkaar: de noten van dat paneel
    const zij = bereik.querySelector(`.lees-noten.naast:not([hidden]) [data-noot="${CSS.escape(nr)}"]`);
    if (zij && zij.offsetParent) {
      zij.classList.add('licht');
      setTimeout(() => zij.classList.remove('licht'), 1600);
      return;
    }
    root.querySelectorAll('.lees-popnoot').forEach((p) => p.remove());
    const bronNoot = bereik.querySelector(`.lees-noten.onderaan [data-noot="${CSS.escape(nr)}"]`);
    if (!bronNoot) return;
    const pop = el('div', { klasse: 'lees-popnoot', role: 'note' }, [...bronNoot.childNodes].map((k) => k.cloneNode(true)));
    const r = bron.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    pop.style.top = `${r.bottom - rr.top + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left - rr.left - 20, rr.width - 430))}px`;
    root.append(pop);
    const weg = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('click', weg, true); } };
    setTimeout(() => document.addEventListener('click', weg, true), 0);
  }
})();
