// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — Juportal-adapter
 *
 * ALLE kennis over de opbouw van Juportal (URL's, veldnamen, selectors) staat in dit
 * bestand. Wijzigt Juportal iets, dan los je het hier op.
 *
 * Belangrijk: Juportal gebruikt willekeurige klassenamen (ze veranderen per pagina).
 * De herkenning steunt daarom op veldnamen, links, labels en tabelstructuur, nooit op
 * klassenamen.
 *
 * Vastgesteld op de live site op 26-11-2026.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.juportal = (function () {
  const P = () => JE.patronen;

  const domeinen = ['juportal.be', 'juportal.just.fgov.be'];
  const basisUrl = 'https://juportal.be';

  const paden = {
    formulier: { NL: '/zoekmachine/zoekformulier', FR: '/moteur/formulaire', DE: '/suchmaschine/suchmaske' },
    resultaten: { NL: '/zoekmachine/zoekresultaten' },
  };

  /** Veldnamen van het zoekformulier, per onderdeel van onze eigen zoekopdracht. */
  const velden = {
    token: 'TOKEN',
    knopZoeken: 'action',
    geolocatie: ['latitude', 'longitude', 'accuracy', 'altitude', 'altitudeAccuracy'],
    expressie: 'TEXPRESSION',
    zoekIn: {
      tekst: 'TRECHTEXTE', naamZaak: 'TRECHECLITITRE', trefwoorden: 'TRECHMOCLELIB',
      samenvatting: 'TRECHRESUME', nota: 'TRECHNOTE', publicatie: 'TRECHPUBLIC',
    },
    talen: { NL: 'TRECHLANGNL', FR: 'TRECHLANGFR', DE: 'TRECHLANGDE' },
    ecli: 'TRECHECLINUMERO',
    ecliAangehaald: 'TRECHECLIADDLINK',
    rolnummer: 'TRECHNOROLE',
    datumVan: 'TRECHDECISIONDE',
    datumTot: 'TRECHDECISIONA',
    invoerVan: 'TRECHPUBLICATDE',
    invoerTot: 'TRECHPUBLICATA',
    basisWetDatum: 'TRECHBASELEGDATE',
    basisWetNr: 'TRECHBASELEGNUM',
    basisWetArt: 'TRECHBASELEGART',
    lijsten: {
      thesCas1: 'COMBOTHESCAS1[]',
      thesCas: 'COMBOTHESCAS[]',
      thesUtu1: 'COMBOTHESUTU1[]',
      thesUtu: 'COMBOTHESUTU[]',
      basisWet: 'COMBOBASELEGALE[]',
      rechtscolleges: 'COMBOJUSTELJURID[]',
      rechtsgebieden: 'COMBOFIELDLAW[]',
      types: 'COMBOECLITYPEDEC[]',
      jaren: 'COMBOECLIANNEE[]',
    },
    keuzes: {
      modus: 'TRECHMODE', operator: 'TRECHOPER', score: 'TRECHSCORE', limiet: 'TRECHLIMIT',
      perPagina: 'TRECHNPPAGE', sortering: 'TRECHORDER', richting: 'TRECHDESCASC',
      ficheWeergave: 'TRECHSHOWFICHES',
    },
    /** Weergave-opties van de resultatenlijst: wij vragen alles op en filteren zelf. */
    weergave: {
      TRECHBALLOON: false, TRECHHILIGHT: true, TRECHSHOWRESUME: true, TRECHSHOWTHECAS: true,
      TRECHSHOWTHEUTU: true, TRECHSHOWMOTLIB: true, TRECHSHOWBASLEG: false,
    },
  };

  /** Selectors (zonder klassenamen). */
  const sel = {
    zoekFormulier: 'form[name="options"], form#form_update',
    resultaatVink: 'input[name="SELECTIUBELID[]"]',
    volgendePagina: 'button[name="next_page"]',
    beslissingLink: 'a[href*="/content/ECLI:"]',
    filters: {
      rechtscolleges: 'input[name="CHECKECLICOUR[]"]',
      rechtsgebieden: 'input[name="CHECKFIELDLAW[]"]',
      types: 'input[name="CHECKECLITYPEDOC[]"]',
      jaren: 'input[name="CHECKECLIANNEE[]"]',
    },
    captcha: 'iframe[src*="captcha" i], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], .g-recaptcha, .h-captcha, img[src*="captcha" i], input[name*="captcha" i]',
    pdfLink: 'a[href*="/JUPORTAwork/"]',
  };

  // ---------------------------------------------------------------- URL's

  function isJuportal(url) {
    try { return domeinen.includes(new URL(url).hostname); } catch (e) { return false; }
  }
  function formulierUrl(taal) { return basisUrl + (paden.formulier[taal] || paden.formulier.NL); }
  function beslissingUrl(ecli, taal) { return `${basisUrl}/content/${ecli}/${taal || 'NL'}`; }
  function pdfUrl(ecli, taal) { return `${basisUrl}/JUPORTAwork/${ecli}_${taal || 'NL'}.pdf`; }
  /**
   * Absolute URL, alleen als ze veilig is (beveiligingsregel 14): enkel https:, en zonder
   * extra optie alleen naar Juportal. Anders ''. Gebruik dit voor ELKE URL uit een Juportal-pagina.
   */
  function veiligeUrl(href, opties) {
    if (!href || typeof href !== 'string' || !href.trim()) return '';
    try {
      const u = new URL(href, basisUrl);
      if (u.protocol !== 'https:') return '';
      if (!(opties && opties.extern) && !domeinen.includes(u.hostname)) return '';
      return u.href;
    } catch (e) { return ''; }
  }
  function absoluut(href) { return veiligeUrl(href); }

  // ---------------------------------------------------------------- Zoekformulier

  function zoekFormulier(doc) {
    const f = doc.querySelector(sel.zoekFormulier) ||
      [...doc.forms].find((x) => x.querySelector(`[name="${velden.expressie}"]`));
    return f && f.querySelector(`[name="${velden.expressie}"]`) ? f : null;
  }

  /** Optietekst opsplitsen in naam en aantal publicaties. */
  function leesOptie(opt) {
    const tekst = JE.schoon(opt.textContent);
    const m = P().keuzelijst.aantal.exec(tekst);
    const o = { waarde: opt.value, tekst: m ? m[1] : tekst, aantal: m ? parseInt(m[2], 10) : null };
    const u = P().keuzelijst.utuCode.exec(o.tekst);
    if (u) { o.code = u[1]; o.niveau = u[1].split('-').length; }
    return o;
  }

  /** Alle keuzelijsten uit het zoekformulier lezen (rechtscolleges, thesaurus, ...). */
  function leesKeuzelijsten(doc) {
    const f = zoekFormulier(doc);
    if (!f) throw new JE.JuportalGewijzigd('Keuzelijsten', 'zoekformulier niet gevonden');
    const uit = {};
    for (const [sleutel, naam] of Object.entries(velden.lijsten)) {
      const s = f.querySelector(`select[name="${naam}"]`);
      uit[sleutel] = s ? [...s.options].filter((o) => o.value !== '').map(leesOptie) : null;
    }
    // Standaardwaarden van de keuzerondjes en vinkjes, om onze standaarden mee te vergelijken.
    uit.standaard = {};
    for (const [sleutel, naam] of Object.entries(velden.keuzes)) {
      const r = f.querySelector(`input[name="${naam}"]:checked`);
      uit.standaard[sleutel] = r ? r.value : null;
      uit[sleutel + 'Waarden'] = [...f.querySelectorAll(`input[name="${naam}"]`)].map((x) => x.value);
    }
    return uit;
  }

  /**
   * Ons zoekopdracht-object invullen in het echte Juportal-formulier.
   * Geeft { ok, ontbrekend: [veldnamen] } terug. Verstuurt NIETS.
   */
  function vulFormulier(form, z) {
    const ontbrekend = [];
    const veld = (naam) => {
      const el = form.querySelector(`[name="${naam}"]`);
      if (!el) ontbrekend.push(naam);
      return el;
    };
    const tekst = (naam, waarde) => { const el = veld(naam); if (el) el.value = waarde || ''; };
    const vink = (naam, aan) => { const el = veld(naam); if (el) el.checked = !!aan; };
    const rondje = (naam, waarde) => {
      const el = form.querySelector(`input[name="${naam}"][value="${CSS.escape(String(waarde))}"]`);
      if (!el) ontbrekend.push(`${naam}=${waarde}`); else el.checked = true;
    };
    const lijst = (naam, waarden) => {
      const el = veld(naam);
      if (!el) return;
      const set = new Set((waarden || []).map(String));
      for (const o of el.options) o.selected = set.has(o.value);
      for (const w of set) if (![...el.options].some((o) => o.value === w)) ontbrekend.push(`${naam}=${w}`);
    };

    tekst(velden.expressie, z.expressie);
    for (const [k, naam] of Object.entries(velden.zoekIn)) vink(naam, z.zoekIn && z.zoekIn[k]);
    for (const [k, naam] of Object.entries(velden.talen)) vink(naam, z.talen && z.talen[k]);
    tekst(velden.ecli, z.ecli);
    vink(velden.ecliAangehaald, z.ecliAangehaald);
    tekst(velden.rolnummer, z.rolnummer);
    tekst(velden.datumVan, z.datumVan);
    tekst(velden.datumTot, z.datumTot);
    tekst(velden.invoerVan, z.invoerVan);
    tekst(velden.invoerTot, z.invoerTot);
    tekst(velden.basisWetDatum, z.basisWetDatum);
    tekst(velden.basisWetNr, z.basisWetNr);
    tekst(velden.basisWetArt, z.basisWetArt);
    for (const [k, naam] of Object.entries(velden.lijsten)) lijst(naam, z[k]);
    for (const [k, naam] of Object.entries(velden.keuzes)) {
      if (z[k] != null && z[k] !== '') rondje(naam, z[k]);
    }
    rondje(velden.keuzes.ficheWeergave, 'ALL');
    for (const [naam, aan] of Object.entries(velden.weergave)) vink(naam, aan);
    wisGeolocatie(form);
    return { ok: ontbrekend.length === 0, ontbrekend };
  }

  /** Privacy: de verborgen locatievelden van Juportal altijd leeg laten. */
  function wisGeolocatie(form) {
    for (const naam of velden.geolocatie) {
      const el = form.querySelector(`[name="${naam}"]`);
      if (el) el.value = '';
    }
  }

  function zoekKnop(form) {
    return form.querySelector(`button[name="${velden.knopZoeken}"]`);
  }

  function heeftCaptcha(doc) {
    return !!doc.querySelector(sel.captcha);
  }

  /** Mogelijke foutmelding van Juportal op het formulier (bv. te korte zoekterm). */
  function leesFormulierMelding(doc) {
    const kandidaten = [...doc.querySelectorAll('p, div, span, li, font, strong')]
      .filter((e) => e.children.length === 0)
      .map((e) => JE.schoon(e.textContent))
      .filter((t) => t.length > 8 && t.length < 400 &&
        /(fout|ongeldig|minimaal|minstens|te kort|geen geldig|niet toegelaten|erreur|invalide|au moins|trop court)/i.test(t));
    return kandidaten.slice(0, 3).join(' — ');
  }

  // ---------------------------------------------------------------- Resultatenpagina

  function ecliInfo(ecli) {
    const m = P().ecliDelen.exec(ecli || '');
    if (!m) return { hof: '', jaar: '', type: '' };
    return { hof: m[1], jaar: m[2], type: m[3] };
  }

  /** Lees de resultaten (en filters) van een Juportal-resultatenpagina. */
  function leesResultaten(doc) {
    const pr = P().resultaten;
    const vinkjes = [...doc.querySelectorAll(sel.resultaatVink)];
    const legendes = [...doc.querySelectorAll('legend')].map((l) => JE.schoon(l.textContent));
    const aantalLegende = legendes.map((t) => pr.aantal.exec(String(t).slice(0, 300))).find(Boolean);

    const uit = {
      totaal: aantalLegende ? parseInt(aantalLegende[1].replace(/\D/g, ''), 10) : 0,
      van: aantalLegende ? parseInt(aantalLegende[2], 10) : 0,
      tot: aantalLegende ? parseInt(aantalLegende[3], 10) : 0,
      heeftVolgende: !!doc.querySelector(sel.volgendePagina),
      resultaten: [],
      filters: leesFilters(doc),
    };

    if (!vinkjes.length) {
      if (aantalLegende && uit.totaal > 0) {
        throw new JE.JuportalGewijzigd('Resultatenlijst', 'resultaten niet herkend');
      }
      if (!aantalLegende && !pr.geenResultaten.test(doc.body ? doc.body.textContent : '')) {
        throw new JE.JuportalGewijzigd('Resultatenlijst', 'resultatenpagina niet herkend');
      }
      return uit;
    }

    const tbody = vinkjes[0].closest('tbody, table');
    const rijen = [...tbody.querySelectorAll(':scope > tr')];
    let huidig = null;
    let fiche = null;

    for (const rij of rijen) {
      const vink = rij.querySelector(sel.resultaatVink);
      if (vink) {
        huidig = leesKopRij(rij, vink);
        uit.resultaten.push(huidig);
        fiche = null;
        continue;
      }
      if (!huidig) continue;
      const cellen = [...rij.cells];
      const laatste = cellen[cellen.length - 1];
      const tekst = JE.schoon(rij.textContent);
      if (!tekst) continue;

      const ficheLink = [...rij.querySelectorAll('a')].find((a) => pr.fiche.test(JE.schoon(a.textContent)));
      if (ficheLink) {
        const nr = parseInt(pr.fiche.exec(JE.schoon(ficheLink.textContent))[1], 10);
        const inhoud = laatste && laatste !== ficheLink.closest('td') ? JE.schoon(laatste.textContent) : '';
        const span = laatste ? laatste.colSpan : 0;
        fiche = { nr, tekst: '', trefwoorden: [], vrijeWoorden: [] };
        // colspan 5 = fichetekst (samenvatting); colspan 4 = fiche met enkel een trefwoord.
        if (span >= 5) fiche.tekst = inhoud; else if (inhoud) fiche.trefwoorden.push(inhoud);
        huidig.fiches.push(fiche);
        continue;
      }
      const tekstLink = [...rij.querySelectorAll('a')].find((a) => /#text$/.test(a.getAttribute('href') || ''));
      if (tekstLink) {
        huidig.tekstLabel = laatste ? JE.schoon(laatste.textContent) : '';
        if (pr.nietBeschikbaar.test(tekst)) huidig.beschikbaar = false;
        continue;
      }
      const r = pr.raadplegingen.exec(tekst);
      if (r && cellen.length <= 3) { huidig.raadplegingen = parseInt(r[1].replace(/\D/g, ''), 10); continue; }
      if (pr.nietBeschikbaar.test(tekst)) { huidig.beschikbaar = false; continue; }

      // Trefwoordrijen: colspan 4 = thesaurus (CAS/UTU), colspan 3 = vrije woorden / detail.
      if (laatste && laatste.colSpan === 4 || laatste && laatste.colSpan === 3) {
        const doel = fiche || (huidig.fiches[huidig.fiches.length - 1]) ||
          (huidig.fiches.push({ nr: 0, tekst: '', trefwoorden: [], vrijeWoorden: [] }), huidig.fiches[huidig.fiches.length - 1]);
        (laatste.colSpan === 4 ? doel.trefwoorden : doel.vrijeWoorden).push(JE.schoon(laatste.textContent));
      }
    }
    return uit;
  }

  function leesKopRij(rij, vink) {
    const link = rij.querySelector(sel.beslissingLink);
    // Reserve: het ECLI staat ook in de title van het vinkje ("Selecteren ECLI:… (IubelId …)").
    const ecliVink = ((vink.getAttribute('title') || '').match(/ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]*[A-Z0-9]/) || [])[0];
    if (!link && !ecliVink) throw new JE.JuportalGewijzigd('Resultatenlijst', 'link naar beslissing niet gevonden');
    const ecliPatroon = /ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]*[A-Z0-9]/;
    const ecli = (link && ((JE.schoon(link.textContent).match(ecliPatroon) || JE.schoon(link.getAttribute('title') || '').match(ecliPatroon) || [])[0])) || ecliVink || '';
    if (!ecli) throw new JE.JuportalGewijzigd('Resultatenlijst', 'ECLI-nummer niet gevonden');
    const spans = [...rij.querySelectorAll('span')].map((s) => JE.schoon(s.textContent)).filter((t) => t && t.length <= 300 && !/^ECLI:/.test(t)); // lengte begrensd (review BR-13)
    const kop = spans.find((t) => P().resultaten.kop.test(t)) || '';
    const m = P().resultaten.kop.exec(kop);
    const info = ecliInfo(ecli);
    const href = link ? link.getAttribute('href') || '' : '';
    const taal = (/\/content\/[^/]+\/([A-Z]{2})/.exec(href) || [])[1] || 'NL';
    return {
      ecli,
      id: vink.value,
      url: absoluut(href) || beslissingUrl(ecli, taal),
      taal,
      rechtscollege: m ? m[1] : '',
      datumTekst: m ? m[2] : '',
      datum: m ? JE.datumNaarIso(m[2]) : '',
      rolnummer: m && m[3] ? m[3] : '',
      hofCode: info.hof,
      type: info.type,
      jaar: info.jaar,
      raadplegingen: null,
      beschikbaar: true,
      tekstLabel: '',
      fiches: [],
    };
  }

  function leesFilters(doc) {
    const uit = {};
    for (const [sleutel, s] of Object.entries(sel.filters)) {
      uit[sleutel] = [...doc.querySelectorAll(s)].map((i) => {
        const t = JE.schoon(i.getAttribute('title') || (i.parentElement ? i.parentElement.textContent : ''));
        const m = P().resultaten.filterAantal.exec(t);
        return { waarde: i.value, tekst: m ? m[1] : t, aantal: m ? parseInt(m[2], 10) : null };
      });
    }
    return uit;
  }

  /**
   * Resultaten nakijken voor ze doorgegeven of uit de opslag gebruikt worden (review BR-04):
   * alleen gekende velden, juiste types, beperkte lengtes; een ongeldig ECLI = resultaat weg.
   */
  function schoonResultaat(r) {
    if (!r || typeof r !== 'object') return null;
    const tekst = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
    const ecli = tekst(r.ecli, 80);
    if (!/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]*[A-Z0-9]$/.test(ecli)) return null;
    const lijst = (x, max) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string').slice(0, max).map((y) => y.slice(0, 2000)) : []);
    const taal = ['NL', 'FR', 'DE'].includes(r.taal) ? r.taal : 'NL';
    return {
      ecli,
      id: tekst(r.id, 20),
      url: veiligeUrl(tekst(r.url, 2000)) || beslissingUrl(ecli, taal),
      taal,
      rechtscollege: tekst(r.rechtscollege, 150),
      datumTekst: tekst(r.datumTekst, 40),
      datum: /^\d{4}-\d{2}-\d{2}$/.test(r.datum || '') ? r.datum : '',
      rolnummer: tekst(r.rolnummer, 60),
      hofCode: /^[A-Z0-9]{2,12}$/.test(r.hofCode || '') ? r.hofCode : '',
      type: /^[A-Z]{2,8}$/.test(r.type || '') ? r.type : '',
      jaar: /^\d{4}$/.test(r.jaar || '') ? r.jaar : '',
      raadplegingen: Number.isFinite(r.raadplegingen) ? r.raadplegingen : null,
      beschikbaar: r.beschikbaar !== false,
      tekstLabel: tekst(r.tekstLabel, 120),
      fiches: (Array.isArray(r.fiches) ? r.fiches : []).slice(0, 60).filter((f) => f && typeof f === 'object').map((f) => ({
        nr: Number.isInteger(f.nr) ? f.nr : 0,
        tekst: tekst(f.tekst, 6000),
        trefwoorden: lijst(f.trefwoorden, 40),
        vrijeWoorden: lijst(f.vrijeWoorden, 40),
      })),
    };
  }

  function schoonResultatenData(d) {
    const getal = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
    const filters = {};
    for (const k of ['rechtscolleges', 'rechtsgebieden', 'types', 'jaren']) {
      const l = d && d.filters && Array.isArray(d.filters[k]) ? d.filters[k] : [];
      filters[k] = l.slice(0, 200).filter((f) => f && typeof f === 'object').map((f) => ({
        waarde: typeof f.waarde === 'string' ? f.waarde.slice(0, 40) : '',
        tekst: typeof f.tekst === 'string' ? f.tekst.slice(0, 150) : '',
        aantal: Number.isFinite(f.aantal) ? f.aantal : null,
      }));
    }
    return {
      totaal: getal(d && d.totaal), van: getal(d && d.van), tot: getal(d && d.tot),
      heeftVolgende: !!(d && d.heeftVolgende === true),
      resultaten: (d && Array.isArray(d.resultaten) ? d.resultaten : []).slice(0, 1000).map(schoonResultaat).filter(Boolean),
      filters,
    };
  }

  // ---------------------------------------------------------------- Pagina van een beslissing

  /** Metagegevens van een beslissing lezen (label: waarde). */
  function leesBeslissing(doc) {
    const pb = P().beslissing;
    const meta = {};
    const labelNaarSleutel = {};
    for (const [sleutel, labels] of Object.entries(pb.labels)) {
      for (const l of labels) labelNaarSleutel[JE.zonderAccenten(l)] = sleutel;
    }
    for (const rij of doc.querySelectorAll('tr')) {
      if (rij.cells.length < 2) continue;
      const label = JE.zonderAccenten(JE.schoon(rij.cells[0].textContent).replace(/:$/, ''));
      const sleutel = labelNaarSleutel[label];
      if (sleutel && !(sleutel in meta)) {
        meta[sleutel] = JE.schoon(rij.cells[1].textContent);
        if (sleutel === 'versies' || sleutel === 'arrest') {
          meta[sleutel + 'Links'] = [...rij.cells[1].querySelectorAll('a')].map((a) => ({ tekst: JE.schoon(a.textContent), url: absoluut(a.getAttribute('href')) }));
        }
      }
    }
    if (!meta.ecli) throw new JE.JuportalGewijzigd('Beslissing lezen', 'ECLI-nummer niet gevonden');

    const titel = [...doc.querySelectorAll('legend')].map((l) => JE.schoon(l.textContent)).map((t) => pb.titel.exec(t)).find(Boolean);
    const tekstLegende = [...doc.querySelectorAll('legend')].find((l) => pb.tekstLegende.test(JE.schoon(l.textContent)));
    const tekstBlok = tekstLegende ? tekstLegende.parentElement : null;
    const tekst = tekstBlok ? tekstBlok.textContent : '';

    // Rechtscollege: het icoon met alt-tekst vlak boven de metagegevens.
    const imgs = [...doc.querySelectorAll('img[alt]')].map((i) => JE.schoon(i.getAttribute('alt'))).filter((a) => a && !/JUPORTAL/i.test(a));
    let ag = '';
    let agTitel = '';
    for (const re of pb.advocaatGeneraal) { const m = re.exec(tekst); if (m) { agTitel = JE.schoon(m[1]); ag = JE.schoon(m[2]); break; } }

    const gerelateerd = { citeert: [], geciteerdDoor: [] };
    let modus = null;
    for (const blok of doc.querySelectorAll('div')) {
      if (blok.children.length !== 2) continue;
      const label = JE.schoon(blok.children[0].textContent);
      if (pb.citeert.test(label)) modus = 'citeert';
      else if (pb.geciteerdDoor.test(label)) modus = 'geciteerdDoor';
      else if (label !== '') continue;
      const a = blok.children[1].querySelector('a[href*="/content/ECLI:"]');
      if (modus && a) gerelateerd[modus].push(JE.schoon(a.textContent));
    }

    const pdf = doc.querySelector(sel.pdfLink);
    const info = ecliInfo(meta.ecli);
    const taalDoc = (doc.documentElement.getAttribute('lang') || '').toUpperCase().slice(0, 2);
    return {
      ...meta,
      rechtscollege: imgs[0] || '',
      soortTitel: titel ? titel[1] : '',
      datumTekst: titel ? titel[2] : '',
      datum: titel ? JE.datumNaarIso(titel[2]) : '',
      hofCode: info.hof,
      type: info.type,
      jaar: info.jaar,
      taal: taalDoc,
      advocaatGeneraal: ag,
      advocaatGeneraalTitel: agTitel,
      pdf: pdf ? absoluut(pdf.getAttribute('href')) : '',
      gerelateerd,
      heeftTekst: !!tekstBlok,
    };
  }

  // ---------------------------------------------------------------- tekst, voetnoten, fiches

  /** Element met de tekst van de beslissing (de <div> onder de legende "Tekst van …"). */
  function tekstElement(doc) {
    const legende = [...doc.querySelectorAll('legend')].find((l) => P().beslissing.tekstLegende.test(JE.schoon(l.textContent)));
    if (!legende) return null;
    const veld = legende.parentElement;
    return veld.querySelector('div') || veld;
  }

  /**
   * Inhoud van Juportal-knopen als VEILIGE STRUCTUUR (geen HTML-tekst):
   *   { t: '#', v: 'tekst' } | { t: 'br' } | { t: 'a', href, extern, k: [...] } | { t: 'b'|'i'|…, k: [...] }
   * Alleen tekst, links (naar beslissingen op Juportal, of externe https-links) en eenvoudige
   * opmaak blijven over; al de rest (scripts, stijlen, afbeeldingen, kaders, attributen) valt weg.
   * Weergeven gebeurt met JE.bouwInhoud (DOM, nooit innerHTML).
   */
  function veiligeInhoud(knopen) {
    const uit = [];
    for (const k of knopen) {
      if (k.nodeType === 3) { uit.push({ t: '#', v: k.textContent.replace(/ /g, ' ') }); continue; }
      if (k.nodeType !== 1) continue;
      const tag = k.tagName.toLowerCase();
      if (['script', 'style', 'iframe', 'object', 'embed', 'img', 'svg', 'math', 'template', 'noscript'].includes(tag)) continue;
      if (tag === 'br') { uit.push({ t: 'br' }); continue; }
      const binnen = veiligeInhoud([...k.childNodes]);
      if (tag === 'a') {
        const href = k.getAttribute('href') || '';
        const intern = /^\/content\/ECLI:/.test(href) ? veiligeUrl(href) : '';
        const extern = !intern && /^https:\/\//i.test(href) ? veiligeUrl(href, { extern: true }) : '';
        if (intern) uit.push({ t: 'a', href: intern, extern: false, k: binnen });
        else if (extern) uit.push({ t: 'a', href: extern, extern: true, k: binnen });
        else uit.push(...binnen);
      } else if (['b', 'strong', 'i', 'em', 'u', 'sup', 'sub'].includes(tag)) {
        uit.push({ t: tag, k: binnen });
      } else uit.push(...binnen);
    }
    return uit;
  }

  /** Witruimte samenvoegen en aan begin/einde wegknippen (in een structuur). */
  function schoonInhoud(inhoud) {
    const loop = (lijst) => lijst.map((k) => (k.t === '#' ? { t: '#', v: k.v.replace(/\s+/g, ' ') } : k.k ? { ...k, k: loop(k.k) } : k));
    const uit = loop(inhoud);
    const randen = (kant) => {
      const zoek = (lijst) => {
        const idx = kant === 'begin' ? 0 : lijst.length - 1;
        const k = lijst[idx];
        if (!k) return;
        if (k.t === '#') { k.v = kant === 'begin' ? k.v.replace(/^\s+/, '') : k.v.replace(/\s+$/, ''); if (!k.v) { lijst.splice(idx, 1); zoek(lijst); } } else if (k.k) zoek(k.k);
      };
      zoek(uit);
    };
    randen('begin');
    randen('einde');
    return uit;
  }

  /** Regels van de tekst (gesplitst op <br> en <p>), elk met { inhoud, tekst }. */
  function tekstRegels(el) {
    const regels = [];
    let huidig = [];
    const sluit = () => {
      const tekst = JE.schoon(huidig.map((k) => k.textContent).join(''));
      if (tekst) regels.push({ inhoud: schoonInhoud(veiligeInhoud(huidig)), tekst });
      huidig = [];
    };
    const loop = (knoop) => {
      for (const k of [...knoop.childNodes]) {
        if (k.nodeType === 1 && k.tagName === 'BR') sluit();
        else if (k.nodeType === 1 && ['P', 'DIV'].includes(k.tagName)) { sluit(); loop(k); sluit(); } else huidig.push(k);
      }
    };
    loop(el);
    sluit();
    return regels;
  }

  /** "(1) " vooraan een voetnoot weghalen (in de structuur). */
  function zonderNotenNummer(inhoud) {
    const eerste = inhoud.find((k) => k.t === '#');
    if (eerste) eerste.v = eerste.v.replace(/^\s*\(\d{1,3}\)\s*/, '');
    return inhoud;
  }

  /**
   * Tekst van een beslissing gestructureerd: blokken (kop1, kop2, p) en voetnoten.
   * Voetnoten: na de LAATSTE scheidingslijn "_____" waarop "(1) …" volgt.
   */
  function leesTekst(doc) {
    const el = tekstElement(doc);
    if (!el) return null;
    const pb = P().beslissing;
    const regels = tekstRegels(el);

    // Voetnoten afsplitsen.
    const noten = {};
    let einde = regels.length;
    for (let i = regels.length - 2; i >= 0; i--) {
      if (pb.notenScheiding.test(regels[i].tekst) && pb.notenBegin.test(regels[i + 1].tekst)) { einde = i; break; }
    }
    let nr = null;
    for (const r of regels.slice(einde + 1)) {
      const m = pb.notenBegin.exec(r.tekst);
      if (m) { nr = m[1]; noten[nr] = zonderNotenNummer(r.inhoud); } else if (nr) noten[nr].push({ t: 'br' }, ...r.inhoud);
    }

    // Koppen herkennen.
    const blokken = [];
    let naSterk = false;
    for (const r of regels.slice(0, einde)) {
      const t = r.tekst;
      const eindLeesteken = /[.;,]$/.test(t);
      let soort = 'p';
      if (pb.sprongDictum.test(t) && t.length <= 30) { soort = 'kop1'; naSterk = true; } else if (!eindLeesteken && t.length <= 95 && pb.kop1.some((re) => re.test(t))) { soort = 'kop1'; naSterk = true; } else if (naSterk && !/[.;,]$/.test(t) && t.length <= 115 && pb.kop2.some((re) => re.test(t))) soort = 'kop2';
      blokken.push({ soort, inhoud: r.inhoud, tekst: t });
    }
    return { blokken, noten };
  }

  /** Fiches: { titel, tekst, rijen: [{label, inhoud}] }. */
  function leesFiches(doc) {
    const uit = [];
    for (const legende of doc.querySelectorAll('legend')) {
      const titel = JE.schoon(legende.textContent);
      if (!/^(Fiches?|Notices?)\b/i.test(titel)) continue;
      const veld = legende.parentElement;
      const tekstDiv = veld.querySelector(':scope > div');
      const rijen = [...veld.querySelectorAll('tr')].filter((tr) => tr.cells.length >= 2 && JE.schoon(tr.cells[0].textContent))
        .map((tr) => ({ label: JE.schoon(tr.cells[0].textContent).replace(/:$/, ''), inhoud: schoonInhoud(veiligeInhoud([...tr.cells[1].childNodes])) }));
      uit.push({ titel, tekst: tekstDiv ? JE.schoon(tekstDiv.textContent) : '', rijen });
    }
    return uit;
  }

  /** Annotaties (publicaties) als tekst en HTML. */
  function leesAnnotaties(doc) {
    const legende = [...doc.querySelectorAll('legend')].find((l) => /^(Annotaties|Annotations)/i.test(JE.schoon(l.textContent)));
    if (!legende) return null;
    const veld = legende.parentElement;
    const rijen = [...veld.querySelectorAll('tr')].filter((tr) => tr.cells.length >= 2 && JE.schoon(tr.cells[0].textContent))
      .map((tr) => ({ label: JE.schoon(tr.cells[0].textContent).replace(/:$/, ''), inhoud: schoonInhoud(veiligeInhoud([...tr.cells[1].childNodes])), tekst: JE.schoon(tr.cells[1].textContent) }));
    return rijen;
  }

  /**
   * Beschikbare taalversies van een beslissing, afgeleid uit de rij "Versie(s)" (B 147).
   * paginaTaal = taal van de geopende pagina. Geen rij of geen link = enkel deze taal.
   * → { talen, origineel, isVertaling, andere: [{ taal, url, origineel }], ontbreekt: ['NL'|'FR'] }
   */
  function taalversies(meta, paginaTaal) {
    const pb = P().beslissing;
    const andere = [];
    for (const l of (meta && meta.versiesLinks) || []) {
      const url = veiligeUrl(l.url);
      const m = /^https:\/\/juportal(?:\.just\.fgov)?\.be\/content\/ECLI:[A-Z0-9:.]+\/(NL|FR|DE)$/.exec(url);
      if (!m || m[1] === paginaTaal || andere.some((a) => a.taal === m[1])) continue;
      andere.push({ taal: m[1], url, origineel: pb.versieOrigineel.test(JE.schoon(l.tekst)) });
    }
    const talen = [paginaTaal, ...andere.map((a) => a.taal)];
    const orig = andere.find((a) => a.origineel);
    const origineel = orig ? orig.taal : paginaTaal;
    const ontbreekt = paginaTaal === 'DE' ? [] : ['NL', 'FR'].filter((x) => !talen.includes(x));
    return { talen, origineel, isVertaling: origineel !== paginaTaal, andere, ontbreekt };
  }

  /**
   * Twee taalversies uitlijnen voor de tweetalige weergave (B 51).
   * 1. De onderdelen (stukken tussen twee koppen) worden paarsgewijs gekoppeld, met de kleinste
   *    "kost" (dynamisch programmeren): een onderdeel dat maar aan één kant bestaat (bv. NL
   *    "Beoordeling" + "Middel" tegenover FR "Sur le moyen"), schuift mee in het vorige paar.
   * 2. Binnen een gekoppeld paar met evenveel alinea's: alinea per alinea; anders het hele
   *    onderdeel samen ("per kop").
   * 3. Lukt niets (bv. geen enkele kop aan één kant): de volledige teksten naast elkaar.
   * → { rijen: [{ a: [blok], b: [blok], kop: bool }], wijze: 'alinea' | 'gemengd' | 'geheel' }
   */
  function lijnTalenUit(A, B) {
    A = A || []; B = B || [];
    const isKop = (x) => x && (x.soort === 'kop1' || x.soort === 'kop2');
    const delen = (lijst) => {
      const uit = [{ kop: null, p: [] }];
      for (const x of lijst) { if (isKop(x)) uit.push({ kop: x, p: [] }); else uit[uit.length - 1].p.push(x); }
      return uit;
    };
    const da = delen(A);
    const db = delen(B);
    if (da.length === 1 || db.length === 1) {
      if (A.length === B.length) return { rijen: A.map((x, i) => ({ a: [x], b: [B[i]], kop: isKop(x) && isKop(B[i]) })), wijze: 'alinea' };
      return { rijen: [{ a: A, b: B, kop: false }], wijze: 'geheel' };
    }
    // Dynamisch programmeren over de onderdelen.
    const m = da.length; const n = db.length;
    // Nummering van een kop ("I.", "II.", "A.", "1.") is in beide talen dezelfde: sterk signaal.
    const nummer = (d) => (d.kop ? ((/^\s*([IVXLC]+|[A-Z]|\d+)\s*[.)]/.exec(String(d.kop.tekst || '')) || [])[1] || '') : '');
    const kost = (d, e) => {
      const na = nummer(d); const nb = nummer(e);
      return (d.p.length === e.p.length ? 0 : 1) + ((d.kop && d.kop.soort) === (e.kop && e.kop.soort) ? 0 : 1) + (na && nb && na !== nb ? 3 : (!na !== !nb ? 1 : 0));
    };
    const OVERSLAAN = 2;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity));
    const stap = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(''));
    dp[0][0] = 0;
    for (let i = 0; i <= m; i++) {
      for (let j = 0; j <= n; j++) {
        if (i && j && dp[i - 1][j - 1] + kost(da[i - 1], db[j - 1]) < dp[i][j]) { dp[i][j] = dp[i - 1][j - 1] + kost(da[i - 1], db[j - 1]); stap[i][j] = 'paar'; }
        if (i > 1 && dp[i - 1][j] + OVERSLAAN < dp[i][j]) { dp[i][j] = dp[i - 1][j] + OVERSLAAN; stap[i][j] = 'a'; }
        if (j > 1 && dp[i][j - 1] + OVERSLAAN < dp[i][j]) { dp[i][j] = dp[i][j - 1] + OVERSLAAN; stap[i][j] = 'b'; }
      }
    }
    // Terugspoelen: groepen van onderdelen [{ a: [deel], b: [deel] }].
    const groepen = [];
    let i = m; let j = n; let huidig = { a: [], b: [] };
    while (i > 0 || j > 0) {
      const s = stap[i][j];
      if (s === 'paar') { huidig.a.unshift(da[--i]); huidig.b.unshift(db[--j]); groepen.unshift(huidig); huidig = { a: [], b: [] }; }
      else if (s === 'a') huidig.a.unshift(da[--i]);
      else if (s === 'b') huidig.b.unshift(db[--j]);
      else break;
    }
    // Wat overschoot (komt niet voor, maar voor de zekerheid) bij het eerste paar voegen.
    if ((huidig.a.length || huidig.b.length) && groepen.length) { groepen[0].a.unshift(...huidig.a); groepen[0].b.unshift(...huidig.b); }
    const rijen = [];
    let gemengd = false;
    const blokken = (delenLijst) => delenLijst.flatMap((d) => (d.kop ? [d.kop, ...d.p] : d.p));
    for (const g of groepen) {
      if (g.a.length === 1 && g.b.length === 1) {
        const d = g.a[0]; const e = g.b[0];
        if (d.kop || e.kop) rijen.push({ a: d.kop ? [d.kop] : [], b: e.kop ? [e.kop] : [], kop: true });
        if (d.p.length === e.p.length) d.p.forEach((x, k) => rijen.push({ a: [x], b: [e.p[k]], kop: false }));
        else if (d.p.length || e.p.length) { rijen.push({ a: d.p, b: e.p, kop: false }); gemengd = true; }
      } else {
        // Eerste kop van elke kant op één rij, de rest van het onderdeel samen.
        const ka = g.a[0].kop; const kb = g.b[0].kop;
        if (ka || kb) rijen.push({ a: ka ? [ka] : [], b: kb ? [kb] : [], kop: true });
        const ra = blokken(g.a).slice(ka ? 1 : 0); const rb = blokken(g.b).slice(kb ? 1 : 0);
        if (ra.length || rb.length) rijen.push({ a: ra, b: rb, kop: false });
        gemengd = true;
      }
    }
    return { rijen, wijze: gemengd ? 'gemengd' : 'alinea' };
  }

  return {
    taalversies, lijnTalenUit,
    domeinen, basisUrl, paden, velden, sel,
    isJuportal, formulierUrl, beslissingUrl, pdfUrl, absoluut, veiligeUrl,
    zoekFormulier, leesKeuzelijsten, vulFormulier, wisGeolocatie, zoekKnop, heeftCaptcha, leesFormulierMelding,
    ecliInfo, leesResultaten, schoonResultaat, schoonResultatenData, leesBeslissing, tekstElement, leesTekst, leesFiches, leesAnnotaties, veiligeInhoud,
  };
})();
