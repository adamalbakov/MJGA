/*
 * Juportal enhanced — eigen zoekscherm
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
    filter: { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set() },
    sorteren: 'juportal',
    open: new Set(),
    actief: -1, // index van het resultaat met de toetsenbordfocus
  };
  const widgets = {};

  // ================================================================ start

  async function start() {
    s.inst = await JE.opslag.instellingen();
    JE.zetTaal(s.inst.taal);
    JE.pasThemaToe(s.inst.thema);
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
      s.z = { ...ZV.leeg(), ...uitLink };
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
    return { ...ZV.leeg(), ...(s.inst.standaardZoekopdracht || {}) };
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

  function tekenThesGekozen() {
    const namen = { thesCas1: 'CAS', thesCas: 'CAS', thesUtu1: 'UTU', thesUtu: 'UTU' };
    const chips = [];
    for (const k of Object.keys(namen)) {
      for (const w of s.z[k] || []) {
        chips.push(`<span class="chip">${namen[k]}: ${JE.html(naamInLijst(k, w))}` +
          `<button type="button" data-weg-thes="${k}" data-waarde="${JE.html(w)}" aria-label="${JE.html(t('weghalen'))}" title="${JE.html(t('weghalen'))}">×</button></span>`);
      }
    }
    $('#thesGekozen').innerHTML = chips.join('');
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
      knoppen.push(`<button type="button" data-snel-rc="${JE.html(w)}" aria-pressed="${aan}">${JE.html(naamInLijst('rechtscolleges', w))}</button>`);
    }
    if (!s.lijsten || (s.lijsten.rechtsgebieden || []).some((o) => o.waarde === RECHTSGEBIED_BELASTING)) {
      const aan = (s.z.rechtsgebieden || []).includes(RECHTSGEBIED_BELASTING);
      knoppen.push(`<button type="button" data-snel-rg="${RECHTSGEBIED_BELASTING}" aria-pressed="${aan}">${JE.html(t('snel.belasting'))}</button>`);
    }
    $('#snelknoppen').innerHTML = knoppen.join('');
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
    $('#wetGekozen').innerHTML = items.map((it) => `<span class="chip">${JE.html(JE.wetboeken.leesbaar(it.tekst))}` +
      `<button type="button" data-weg-wet="${JE.html(it.waarde)}" aria-label="${JE.html(t('weghalen'))}: ${JE.html(it.tekst)}" title="${JE.html(t('weghalen'))}">×</button></span>`).join('');
    // Oud en nieuw recht: voorstel om het andere wetboek mee te nemen.
    const labels = items.map((it) => it.tekst);
    let voorstel = '';
    for (const paar of JE.wetboeken.oudNieuw) {
      const [heeft, mist] = labels.includes(paar[0]) && !labels.includes(paar[1]) ? paar
        : labels.includes(paar[1]) && !labels.includes(paar[0]) ? [paar[1], paar[0]] : [null, null];
      const optie = mist && ((s.lijsten && s.lijsten.basisWet) || []).find((o) => o.tekst === mist);
      if (optie) {
        voorstel = `<div class="melding klein voorstel"><span>${JE.html(t('wet.oudNieuw', { heeft: JE.wetboeken.leesbaar(heeft), mist: JE.wetboeken.leesbaar(mist) }))}</span>` +
          `<button type="button" class="klein" data-voeg-wet="${JE.html(optie.waarde)}">${JE.html(t('wet.oudNieuwKnop', { mist: JE.wetboeken.leesbaar(mist) }))}</button></div>`;
      }
    }
    $('#wetOudNieuw').innerHTML = voorstel;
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
    for (const w of k.gewijzigd) {
      labels.push(`<span class="chip" title="${JE.html(t('lab.koppel.uitleg'))}">${JE.html(t('lab.koppel', { w }))}` +
        `<button type="button" data-lab-koppel="${JE.html(w)}" aria-label="${JE.html(t('lab.ongedaan'))}" title="${JE.html(t('lab.ongedaan'))}">×</button></span>`);
    }
    for (const w of z.geenAanhalingstekens || []) {
      if (!z.expressie.includes(w)) continue;
      labels.push(`<span class="chip uit">${JE.html(t('lab.koppelUit', { w }))}` +
        `<button type="button" data-lab-koppel-terug="${JE.html(w)}" aria-label="${JE.html(t('lab.terug'))}" title="${JE.html(t('lab.terug'))}">↺</button></span>`);
    }
    const d = ZV.datumUitTekst(z.expressie);
    if (d.datum && !z.datumVan && !z.datumTot) {
      labels.push(z.datumInTekst
        ? `<span class="chip uit">${JE.html(t('lab.datumUit', { d: d.gevonden }))}<button type="button" data-lab-datum="terug" aria-label="${JE.html(t('lab.terug'))}" title="${JE.html(t('lab.terug'))}">↺</button></span>`
        : `<span class="chip" title="${JE.html(t('lab.datum.uitleg'))}">${JE.html(t('lab.datum', { d: d.gevonden }))}<button type="button" data-lab-datum="uit" aria-label="${JE.html(t('lab.ongedaan'))}" title="${JE.html(t('lab.ongedaan'))}">×</button></span>`);
    }
    // "art. 49 WIB 92" in de zoekbalk (punt 121)
    const a = ZV.artikelUitTekst(z.expressie);
    if (a) {
      const optie = ZV.zoekOptie(s.lijsten && s.lijsten.basisWet, a.juportal);
      const wet = JE.wetboeken.leesbaar(a.juportal);
      labels.push(z.artikelInTekst || !optie
        ? `<span class="chip uit">${JE.html(t('lab.artUit', { g: a.gevonden }))}${optie ? `<button type="button" data-lab-art="terug" aria-label="${JE.html(t('lab.terug'))}" title="${JE.html(t('lab.terug'))}">↺</button>` : ''}</span>`
        : `<span class="chip" title="${JE.html(t('lab.art.uitleg'))}">${JE.html(t('lab.art', { g: a.gevonden, wet, art: a.artikel }))}<button type="button" data-lab-art="uit" aria-label="${JE.html(t('lab.ongedaan'))}" title="${JE.html(t('lab.ongedaan'))}">×</button></span>`);
    }
    // Gekozen wettelijke bepaling (omgekeerd: de keuze als label onder de zoekbalk)
    const wetten = gekozenWetten(z);
    if (wetten.length || z.basisWetArt) {
      const namen = wetten.map((it) => JE.wetboeken.leesbaar(it.tekst)).join(' / ') || '…';
      const art = ZV.artikelNormaal(z.basisWetArt || '');
      labels.push(`<span class="chip">${JE.html(art ? t('lab.wet', { art, wet: namen }) : t('lab.wetZonderArt', { wet: namen }))}` +
        `<button type="button" data-lab-wet="weg" aria-label="${JE.html(t('weghalen'))}" title="${JE.html(t('weghalen'))}">×</button></span>`);
      // Vangnet (punt 123)
      if (art && wetten.length) {
        const plan = ZV.zoekplan(z, wetten.map((it) => it.tekst));
        const tekst = plan.find((d) => d.id === 'tekst');
        if (tekst) {
          labels.push(`<span class="chip" title="${JE.html(t('lab.vangnet.uitleg', { expr: tekst.params.expressie }))}">${JE.html(t('lab.vangnet'))}` +
            `<button type="button" data-lab-vangnet="uit" aria-label="${JE.html(t('lab.ongedaan'))}" title="${JE.html(t('lab.ongedaan'))}">×</button></span>`);
        } else if (z.ookInTekst === false) {
          labels.push(`<span class="chip uit">${JE.html(t('lab.vangnetUit'))}<button type="button" data-lab-vangnet="aan" aria-label="${JE.html(t('lab.terug'))}" title="${JE.html(t('lab.terug'))}">↺</button></span>`);
        } else {
          labels.push(`<span class="chip uit" title="${JE.html(t('lab.vangnetGeen.uitleg'))}">${JE.html(t('lab.vangnetGeen'))}</span>`);
        }
      }
    }
    const rol = ZV.rolnummerPatroon(z.rolnummer);
    if (rol && rol !== z.rolnummer.toUpperCase()) {
      labels.push(`<span class="chip" title="${JE.html(t('lab.rol.uitleg'))}">${JE.html(t('lab.rol', { r: rol }))}</span>`);
    }
    $('#labels').innerHTML = labels.join('');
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
    $('#controle').innerHTML = regels.map(([soort, tekst]) => `<p class="${soort}">${JE.html(tekst)}</p>`).join('');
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
    let html;
    if (optie) html = t('wet.herkend', { art: JE.html(w.artikel), wet: JE.html(JE.wetboeken.leesbaar(optie.tekst)) });
    else if (w.juportal) html = t('wet.nietInLijst', { art: JE.html(w.artikel), wet: JE.html(w.juportal) });
    else if (w.rest) html = t('wet.afkOnbekend', { art: JE.html(w.artikel), afk: JE.html(w.rest) });
    else html = t('wet.geenWetboek', { art: JE.html(w.artikel) });
    uitleg.innerHTML = html;
  }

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
        if (cache) Object.assign(d, cache.data, { uitCache: true, tijd: cache.tijd, klaar: true });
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

  api.runtime.onMessage.addListener((b) => {
    if (!b || b.doel !== 'zoekscherm') return false;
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
    for (const r of data.resultaten) if (!gezien.has(r.ecli)) { d.items.push(r); gezien.add(r.ecli); }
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
    JE.opslag.cacheSchrijf(d.sleutel, bewaar, (s.inst.cacheUren || 24) * 3600 * 1000);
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
    s.filter = { hof: new Set(), type: new Set(), soort: new Set(), jaar: new Set(), via: new Set() };
    s.open = new Set();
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

  function zichtbareItems() {
    const verborgen = new Set(s.inst.verborgenRechtscolleges || []);
    const f = s.filter;
    let items = s.res.items.filter((r) => !verborgen.has(r.rechtscollege) &&
      (!f.hof.size || f.hof.has(r.rechtscollege)) &&
      (!f.type.size || f.type.has(typeNaam(r))) &&
      (!f.soort.size || f.soort.has(soortVan(r))) &&
      (!f.jaar.size || f.jaar.has(jaarVan(r))) &&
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
    if (!telling.length) { $(houder).innerHTML = ''; return; }
    $(houder).innerHTML = `<span>${JE.html(label)}</span>` + telling.map(([k, n]) =>
      `<button type="button" data-filter="${soort}" data-waarde="${JE.html(k)}" aria-pressed="${s.filter[soort].has(k)}">${JE.html(naamFn ? naamFn(k) : k)} <span class="badge">${n}</span></button>`).join('');
  }

  const getal = (n) => Number(n).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE');

  function tekenResultaten() {
    const r = s.res;
    $('#leeg').hidden = !!r;
    $('#resultatenKop').hidden = !r;
    if (!r) { $('#lijst').innerHTML = ''; $('#meerKnoppen').innerHTML = ''; return; }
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

    const bron = $('#resBron');
    const uitCache = r.delen.filter((d) => d.uitCache);
    const duur = r.delen.filter((d) => !d.uitCache).reduce((n, d) => n + (d.duur || 0), 0);
    let bronHtml = '';
    if (uitCache.length) {
      const tijd = new Date(Math.min(...uitCache.map((d) => d.tijd))).toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE', { dateStyle: 'short', timeStyle: 'short' });
      bronHtml += `${JE.html(t('res.cache', { tijd }))} <button type="button" class="link" id="knopOpnieuw">${JE.html(t('res.opnieuw'))}</button> `;
    }
    if (duur) bronHtml += JE.html(t('res.duur', { s: Math.max(1, Math.round(duur / 1000)) }));
    if (meerdere) bronHtml += ' ' + JE.html(t('res.tweeDelen'));
    if (r.delen.some((d) => d.geenVangnet)) bronHtml += ' ' + JE.html(t('res.geenVangnet'));
    if (!geladen && !bezig) bronHtml = JE.html(t('res.geenTip'));
    bron.innerHTML = bronHtml;

    filterKnoppen('#filtersRechtscollege', t('f.rc'), 'hof', tel(basis, (x) => x.rechtscollege || '?').sort((a, b) => b[1] - a[1]));
    filterKnoppen('#filtersType', t('f.type'), 'type', tel(basis, typeNaam).sort((a, b) => b[1] - a[1]));
    filterKnoppen('#filtersSoort', t('f.soort'), 'soort', tel(basis.filter(soortVan), soortVan).sort(), (k) => `${k} – ${soortNaam(k)}`);
    filterKnoppen('#filtersJaar', t('f.jaar'), 'jaar', tel(basis, jaarVan).sort((a, b) => b[0].localeCompare(a[0])));
    if (meerdere) {
      const via = r.delen.map((d) => [d.id, basis.filter((x) => x.via.includes(d.id)).length]);
      filterKnoppen('#filtersVia', t('f.via'), 'via', via, (k) => t('via.' + k));
    } else $('#filtersVia').innerHTML = '';
    const vb = [...verborgen].filter((h) => r.items.some((x) => x.rechtscollege === h));
    $('#filtersVerborgen').innerHTML = vb.length
      ? `<span>${JE.html(t('f.verborgen'))}</span>` + vb.map((h) => `<span class="chip uit">${JE.html(h)}<button type="button" data-toon-hof="${JE.html(h)}" title="${JE.html(t('f.toon'))}" aria-label="${JE.html(t('f.toon'))}: ${JE.html(h)}">↺</button></span>`).join('')
      : '';
    const jf = !meerdere && r.delen[0].filters && r.delen[0].filters.rechtsgebieden;
    $('#filtersJuportal').textContent = jf && jf.length
      ? t('f.juportal', { totaal: r.delen[0].totaal, lijst: jf.map((x) => `${x.tekst} ${x.aantal}`).join(' · ') })
      : '';

    const termen = ZV.zoektermen(r.z.expressie);
    $('#lijst').innerHTML = items.map((x, i) => tekenItem(x, termen, i, meerdere)).join('') ||
      (geladen ? `<li class="paneel zacht">${JE.html(t('res.geenFilter'))}</li>` : '');
    $('#meerKnoppen').innerHTML = r.delen.filter((d) => d.heeftVolgende).map((d) => {
      const tekst = meerdere ? t('res.meerVia', { via: t('via.' + d.id) }) : t('res.meer');
      return `<button type="button" data-meer="${d.id}"${s.bezig ? ' disabled' : ''}>${JE.html(tekst)}${d.uitCache ? ` <span class="zacht xs">${JE.html(t('res.meerCacheKort'))}</span>` : ''}</button>`;
    }).join('');
  }

  function markeer(tekst, termen) {
    let html = JE.html(tekst);
    for (const term of termen) {
      const bron = JE.html(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*$/, '[\\p{L}\\p{N}]*');
      try { html = html.replace(new RegExp(`(?<![\\p{L}&])(${bron})`, 'giu'), '<mark>$1</mark>'); } catch (e) { /* niet markeren */ }
    }
    return html;
  }

  /** Link naar de beslissing: taal volgens de instellingen (D 64), zoektermen meegeven voor markering (B 48). */
  function beslissingLink(r, termen) {
    let url = r.url;
    if (s.inst.linkTaal === 'NL' || s.inst.linkTaal === 'FR') url = url.replace(/\/(NL|FR|DE)(?=$|[?#])/, '/' + s.inst.linkTaal);
    return url.replace(/#.*$/, '') + (termen.length ? '#je=' + encodeURIComponent(JSON.stringify(termen)) : '');
  }

  function tekenItem(r, termen, i, metVia) {
    const soort = soortVan(r);
    const eerste = r.fiches.find((f) => f.tekst) || null;
    const trefwoord = !eerste && r.fiches.length && r.fiches[0].trefwoorden[0];
    const open = s.open.has(r.ecli);
    const datum = r.datum ? JE.isoNaarTekst(r.datum, JE.taal) : r.datumTekst;
    const naam = r.rechtscollege || r.hofCode;
    const pdf = r.hofCode === 'CASS'
      ? `<a href="${JE.html(JE.juportal.pdfUrl(r.ecli, r.taal))}" target="_blank" rel="noopener" title="${JE.html(t('r.pdf.uitleg'))}">${JE.html(t('r.pdf'))}</a>` : '';
    const details = open ? `<div class="r-details">${r.fiches.map((f) => tekenFiche(f, termen)).join('') || `<p class="zacht">${JE.html(t('r.geenFiches'))}</p>`}</div>` : '';
    return `<li class="resultaat${soort ? ' soort-' + soort : ''}" data-ecli="${JE.html(r.ecli)}" data-i="${i}" tabindex="0"
        aria-label="${JE.html(`${naam}, ${datum}${r.rolnummer ? ', ' + r.rolnummer : ''}`)}">
      <div class="r-kop">
        <h3>${JE.html(naam)}</h3>
        <span>${JE.html(datum)}</span>
        ${r.rolnummer ? `<span class="r-rol">${JE.html(r.rolnummer)}</span>` : ''}
        <span class="r-type">${JE.html(typeNaam(r))}${soort ? ` · <span title="${JE.html(soortNaam(soort))}">${soort}</span>` : ''}</span>
        ${metVia ? (r.via || []).map((v) => `<span class="r-via">${JE.html(t('via.' + v))}</span>`).join('') : ''}
        ${r.beschikbaar ? '' : `<span class="niet-beschikbaar">${JE.html(t('r.nietBeschikbaar'))}</span>`}
        ${r.raadplegingen != null ? `<span class="r-raadpl">${JE.html(t('r.raadpl', { n: getal(r.raadplegingen) }))}</span>` : ''}
      </div>
      ${eerste ? `<p class="r-fiche">${markeer(eerste.tekst, termen)}</p>` : trefwoord ? `<p class="r-geenfiche">${markeer(trefwoord, termen)}</p>` : `<p class="r-geenfiche">${JE.html(t('r.geenFiche'))}</p>`}
      <div class="r-acties">
        <a href="${JE.html(beslissingLink(r, termen))}" target="_blank" rel="noopener" data-open>${JE.html(t('r.open'))}</a>
        <button type="button" data-actie="kopieer" title="${JE.html(t('r.kopieer.uitleg'))}">${JE.html(t('r.kopieer'))}</button>
        ${pdf}
        ${r.fiches.length ? `<button type="button" data-actie="open" aria-expanded="${open}">${JE.html(open ? t('r.fichesDicht') : t('r.fichesOpen', { n: r.fiches.length }))}</button>` : ''}
        <button type="button" data-actie="verberg" title="${JE.html(t('r.verberg.uitleg'))}">${JE.html(t('r.verberg', { rc: naam }))}</button>
      </div>
      ${details}
      <div class="r-ecli">${JE.html(r.ecli)}</div>
    </li>`;
  }

  function tekenFiche(f, termen) {
    const tw = f.trefwoorden.map((x) => `<span>${markeer(x, termen)}</span>`).join('') +
      f.vrijeWoorden.map((x) => `<span class="vrij">${markeer(x, termen)}</span>`).join('');
    return `<div class="fiche">${f.nr ? `<h4>${JE.html(t('r.fiche', { n: f.nr }))}</h4>` : ''}${f.tekst ? `<p>${markeer(f.tekst, termen)}</p>` : ''}${tw ? `<div class="trefwoorden">${tw}</div>` : ''}</div>`;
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
    if (s.open.has(r.ecli)) s.open.delete(r.ecli); else s.open.add(r.ecli);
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

  function openHulp() { $('#dlgHulp').showModal(); }

  function startRondleiding() {
    const sluitDetails = () => $$('details[open]').forEach((d) => { if (!d.closest('#dlgHulp')) d.open = false; });
    JE.rondleiding([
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
    const m = /^#z=(.+)$/.exec(location.hash);
    if (!m) return null;
    try { return JSON.parse(decodeURIComponent(m[1])); } catch (e) { return null; }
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
    $('#lijstBewaard').innerHTML = bewaard.length ? bewaard.map((b) => `<li>
        <span class="wat"><strong>${JE.html(b.naam)}</strong><small>${JE.html(korteBeschrijving(b.z))}</small></span>
        <button type="button" class="klein" data-laad-bewaard="${b.sleutel}">${JE.html(t('bewaard.laden'))}</button>
        <button type="button" class="klein" data-link-bewaard="${b.sleutel}" title="${JE.html(t('bewaard.link.uitleg'))}">${JE.html(t('bewaard.link'))}</button>
        <button type="button" class="klein" data-weg-bewaard="${b.sleutel}" aria-label="${JE.html(t('weghalen'))}: ${JE.html(b.naam)}" title="${JE.html(t('weghalen'))}">×</button></li>`).join('')
      : `<li class="zacht">${JE.html(t('bewaard.niets'))}</li>`;
    $('#lijstGeschiedenis').innerHTML = gesch.length ? gesch.map((g) => `<li>
        <span class="wat">${JE.html(korteBeschrijving(g.z))}<small>${datum(g.tijd)}${g.totaal != null ? ` · ${JE.html(t('bewaard.aantal', { n: g.totaal }))}` : ''}</small></span>
        <button type="button" class="klein" data-laad-gesch="${g.sleutel}">${JE.html(t('bewaard.laden'))}</button></li>`).join('')
      : `<li class="zacht">${JE.html(t('bewaard.geenGesch'))}</li>`;
    $('#dlgBewaard').showModal();
  }

  function laadZoekopdracht(z) {
    s.z = { ...ZV.leeg(), ...z };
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
    m.innerHTML = JE.html(tekst) + (o.oplossing ? `<span class="oplossing">${JE.html(o.oplossing)}</span>` : '');
    if (o.knop) {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = 'klein';
      k.textContent = o.knop;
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
