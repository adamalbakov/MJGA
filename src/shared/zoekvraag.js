// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — zoekvraag
 * Omzetten van wat de gebruiker typt naar correcte Juportal-zoekvelden, en controle
 * vóór het versturen (zodat de gebruiker niet nodeloos 20 seconden wacht).
 *
 * Syntaxis volgens de officiële zoektips van Juportal:
 *   +  moet aanwezig zijn       -  mag niet aanwezig zijn     "…" exacte woordgroep
 *   *  jokerteken achteraan     ( ) groepen                   < minder / > meer gewicht
 *   ~  negatieve invloed op de score
 *   Koppelteken in een woord wordt als NOT gelezen → zulke woorden tussen aanhalingstekens.
 *   ECLI en rolnummer: % = willekeurig aantal tekens, _ = één teken.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.zoekvraag = (function () {
  /** Standaard zoekopdracht (komt overeen met de standaard van Juportal, behalve waar vermeld). */
  function leeg() {
    return {
      expressie: '',
      zoekIn: { tekst: true, naamZaak: false, trefwoorden: true, samenvatting: true, nota: true, publicatie: false },
      talen: { NL: true, FR: true, DE: true },
      ecli: '', ecliAangehaald: false, rolnummer: '',
      datumVan: '', datumTot: '', invoerVan: '', invoerTot: '',
      thesCas1: [], thesCas: [], thesUtu1: [], thesUtu: [],
      basisWet: [], basisWetDatum: '', basisWetNr: '', basisWetArt: '',
      rechtscolleges: [], rechtsgebieden: [], types: [], jaren: [],
      modus: 'BOOLEAN', operator: 'AND', score: '0', limiet: '25000',
      perPagina: '100', // Juportal: 50. Iets meer per keer = minder klikken op "meer laden".
      sortering: 'SCORE', richting: 'DESC',
      // Automatische aanpassingen die de gebruiker ongedaan maakte (labels met ×):
      geenAanhalingstekens: [], // woorden met koppelteken die NIET tussen aanhalingstekens moeten
      datumInTekst: false, // datum in de zoekbalk laten staan i.p.v. naar het datumveld te verplaatsen
      artikelInTekst: false, // "art. 49 WIB 92" in de zoekbalk laten staan i.p.v. naar de artikelvelden
      ookInTekst: true, // vangnet: bij zoeken op artikel ook in de tekst zoeken (tweede zoekopdracht)
    };
  }

  /** Splits een expressie in stukken, met respect voor aanhalingstekens. */
  function stukken(expr) {
    const uit = [];
    const re = /"[^"]*"?|[^\s"]+/g;
    let m;
    while ((m = re.exec(expr))) uit.push(m[0]);
    return uit;
  }

  /**
   * Woorden met een koppelteken (proces-verbaal) tussen aanhalingstekens zetten.
   * Een min VOORAAN een woord is wel de operator "mag niet" en blijft staan.
   */
  function koppeltekensAfschermen(expr, uitzonderingen) {
    const gewijzigd = [];
    const niet = new Set((uitzonderingen || []).map((w) => w.toLowerCase()));
    const nieuw = stukken(expr || '').map((s) => {
      if (s.startsWith('"')) return s;
      const m = /^([+\-~<>(]*)(.*?)([)*]*)$/.exec(s);
      const [, voor, kern, na] = m;
      if (/\p{L}-\p{L}|\p{L}-\d|\d-\p{L}/u.test(kern) && !niet.has(kern.toLowerCase())) {
        gewijzigd.push(kern);
        return `${voor}"${kern}"${na.replace('*', '')}`;
      }
      return s;
    });
    return { expressie: nieuw.join(' '), gewijzigd };
  }

  /** Losse woorden (zonder operatoren) voor controle en markering. */
  function woorden(expr) {
    const ops = (JE.operatoren && JE.operatoren.OPS) || {};
    return (expr || '')
      .replace(/[+~<>()"]/g, ' ')
      .split(/\s+/)
      .filter((w) => !ops[w])
      .map((w) => w.replace(/^-+/, '').replace(/\*$/, ''))
      .filter(Boolean);
  }

  /** Zoektermen om te markeren in resultaten (geen uitgesloten woorden, geen EN/OF/NIET). */
  function zoektermen(expr) {
    const uit = [];
    const ops = (JE.operatoren && JE.operatoren.OPS) || {};
    let overslaan = false;
    for (const s of stukken(expr || '')) {
      if (ops[s]) { overslaan = ops[s] === 'NIET'; continue; }
      if (overslaan) { overslaan = false; continue; }
      if (/^-/.test(s)) continue;
      const t = s.replace(/^[+~<>(]+/, '').replace(/[)]+$/, '').replace(/"/g, '').trim();
      if (t.length >= 3) uit.push(t);
    }
    return uit;
  }

  /** Veelvoorkomende woorden die Juportal schrapt (niet-juridisch; uit te breiden). */
  const stopwoorden = new Set(('de het een en van in op te dat die is voor met aan bij als of om uit door ' +
    'le la les un une des du de et en au aux dans par pour sur que qui est ne pas ' +
    'der die das und ein eine von zu mit auf').split(' '));

  /** Controle vóór het versturen. Geeft { fouten: [], waarschuwingen: [] }. */
  function controleer(z) {
    const fouten = [];
    const waarschuwingen = [];
    const expr = (z.expressie || '').trim();

    const t = JE.t;
    const aanhalingstekens = (expr.match(/"/g) || []).length;
    if (aanhalingstekens % 2) fouten.push(t('ctl.aanhalingsteken'));
    const open = (expr.match(/\(/g) || []).length;
    const dicht = (expr.match(/\)/g) || []).length;
    if (open !== dicht) fouten.push(t('ctl.haakjes'));

    if (expr) {
      const ws = woorden(expr);
      const zinvol = ws.filter((w) => !stopwoorden.has(JE.zonderAccenten(w)));
      if (!zinvol.length) {
        fouten.push(t('ctl.stopwoorden'));
      } else {
        const lang = zinvol.some((w) => w.length >= 5);
        const drie = zinvol.filter((w) => w.length >= 3).length;
        if (!lang && drie < 2) fouten.push(t('ctl.kort'));
      }
      for (const w of stukken(expr)) {
        if (!w.startsWith('"') && /\*./.test(w.replace(/[)]+$/, ''))) waarschuwingen.push(t('ctl.joker', { w }));
      }
      // EN / OF / NIET: fouten in de opbouw (R 2d); valkuil "+ naast woorden zonder teken".
      if (JE.operatoren) {
        if (JE.operatoren.heeftWoordOperatoren(expr)) {
          for (const k of JE.operatoren.lees(expr).fouten) fouten.push(t(k));
        } else if (JE.operatoren.voorstelPlus(expr)) waarschuwingen.push(t('ctl.valkuilPlus'));
      }
    }
    if (z.rolnummer && z.rolnummer.replace(/[%_\s]/g, '').length < 4) fouten.push(t('ctl.rolnummer'));
    if (z.basisWetArt && !(z.basisWet || []).length) waarschuwingen.push(t('ctl.artikelZonderWet'));
    if (z.datumVan && z.datumTot && z.datumVan > z.datumTot) fouten.push(t('ctl.datum'));
    if (z.invoerVan && z.invoerTot && z.invoerVan > z.invoerTot) fouten.push(t('ctl.invoerdatum'));
    if (!z.talen || !Object.values(z.talen).some(Boolean)) fouten.push(t('ctl.taal'));
    if (expr && z.zoekIn && !Object.values(z.zoekIn).some(Boolean)) fouten.push(t('ctl.zoekin'));

    const iets = expr || z.ecli || z.rolnummer || z.datumVan || z.datumTot || z.invoerVan || z.invoerTot ||
      z.basisWetArt || z.basisWetNr || ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu', 'basisWet'].some((k) => (z[k] || []).length);
    if (!iets) fouten.push(t('ctl.leeg'));
    return { fouten, waarschuwingen, leeg: !iets };
  }

  /**
   * Rolnummer in eender welke notatie → zoekpatroon.
   * Cassatie (C.04.0614.N, C 04 0614 N, C040614N) → C%04%0614%N (vindt met én zonder punten).
   * Andere: scheidingstekens worden %, zodat 2010/AR/443 ook 2010-AR-0443 vindt.
   */
  function rolnummerPatroon(invoer) {
    const s = JE.schoon(invoer).toUpperCase();
    if (!s) return '';
    if (/[%_]/.test(s)) return s.replace(/\s+/g, '');
    const c = /^([A-Z])[.\s/-]?(\d{2})[.\s/-]?(\d{4})[.\s/-]?([NFD])$/.exec(s);
    if (c) return `${c[1]}%${c[2]}%${c[3]}%${c[4]}`;
    return s.replace(/[\s./-]+/g, '%');
  }

  /** ECLI (volledig of gedeeltelijk) → zoekpatroon voor Juportal. */
  function ecliPatroon(invoer) {
    let s = JE.schoon(invoer).toUpperCase().replace(/\s+/g, '');
    if (!s) return '';
    if (/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z]+\.[A-Z0-9.]+$/.test(s)) return s;
    if (/^BE:/.test(s)) s = 'ECLI:' + s;
    if (!/^ECLI:/.test(s) && !/^%/.test(s)) s = '%' + s;
    if (!/%$/.test(s)) s += '%';
    return s;
  }

  /**
   * Datum in de zoekbalk herkennen ("5 juni 2020", "05/06/2020", "2020-06-05"),
   * eruit halen en teruggeven als ISO-datum.
   */
  function datumUitTekst(expr) {
    const p = JE.patronen;
    let m = p.datumTekst.exec(expr);
    let iso = '';
    if (m) {
      const maand = p.maandNummer(m[2]);
      if (maand) iso = `${m[3]}-${String(maand).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      else m = null;
    }
    if (!m) {
      m = p.datumCijfers.exec(expr);
      if (m) iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    if (!m) {
      m = p.datumIso.exec(expr);
      if (m) iso = m[0];
    }
    if (!m || !geldigeDatum(iso)) return { expressie: expr, datum: '', gevonden: '' };
    const rest = (expr.slice(0, m.index) + ' ' + expr.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { expressie: rest, datum: iso, gevonden: m[0] };
  }

  function geldigeDatum(iso) {
    const d = new Date(iso + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === iso;
  }

  /**
   * Wetsartikel in gewone taal: "art. 1539 Ger.W.", "artikel 49 WIB 92", "art. 6.5 BW".
   * Geeft { artikel, juportal (naam van het type), afkorting } of null.
   */
  function wetsartikel(tekst) {
    const s = JE.schoon(tekst);
    if (!s) return null;
    const m = /^(?:art(?:ikel|icle)?\.?\s*)?([0-9IVXLC]+(?:[.:/][0-9]+)*(?:\s?(?:bis|ter|quater|quinquies|sexies|septies|octies|novies|decies|undecies|duodecies))?(?:\/\d+)?)\s*,?\s*(?:§\s*\d+\s*,?\s*)?(.*)$/i.exec(s);
    if (!m) return null;
    const artikel = m[1].replace(/\s+/g, '');
    const rest = JE.zonderAccenten(m[2]).replace(/\s+/g, '');
    let gevonden = null;
    if (rest) {
      for (const w of JE.wetboeken.lijst) {
        for (const a of w.afkortingen) {
          if (JE.zonderAccenten(a).replace(/\s+/g, '') === rest) { gevonden = { juportal: w.juportal, afkorting: a }; break; }
        }
        if (gevonden) break;
      }
    }
    return { artikel, juportal: gevonden ? gevonden.juportal : '', afkorting: gevonden ? gevonden.afkorting : '', rest: m[2] };
  }

  const SUFFIX = 'bis|ter|quater|quinquies|sexies|septies|octies|novies|decies|undecies|duodecies|terdecies|quaterdecies|quinquiesdecies|sexiesdecies';

  /**
   * Artikel in eender welke notatie → wat Juportal verwacht: het artikelnummer zonder
   * paragraaf of lid ("art. 344, § 1" → "344"; "1385 undecies" → "1385undecies";
   * "XX.99" en "6.5" blijven). Vastgesteld 26-11-2026: "344" vindt ook "Art. 344, § 1".
   */
  function artikelNormaal(invoer) {
    let s = JE.schoon(invoer).replace(/^art(?:ikel|icle|\.)?\.?\s*/i, '');
    s = s.split(/\s*(?:,|§|\blid\b|\bal\.|\balinea\b|\b\d+(?:e|de|ste)\s+lid)/i)[0];
    s = s.replace(new RegExp(`\\s+(${SUFFIX})\\b`, 'i'), '$1').replace(/\s+/g, '');
    return s;
  }

  /** Alle afkortingen uit de tabel, langste eerst (voor herkenning in vrije tekst). */
  function afkortingenRegex() {
    const alle = [];
    for (const w of JE.wetboeken.lijst) for (const a of w.afkortingen) alle.push([a, w.juportal]);
    alle.sort((a, b) => b[0].length - a[0].length);
    return alle;
  }

  /**
   * "art. 49 WIB 92" in de zoekbalk herkennen (punt 121). Alleen met "art"/"artikel"
   * vooraan, om vergissingen te vermijden. Geeft { expressie (rest), artikel, juportal, gevonden }.
   */
  function artikelUitTekst(expr) {
    const s = expr || '';
    const nummer = `[0-9IVXLC]+(?:[.:/][0-9]+)*(?:\\s?(?:${SUFFIX}))?`;
    for (const [afk, juportal] of afkortingenRegex()) {
      const a = afk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\.\s*/g, '\\.\\s*').replace(/\s+/g, '\\s*');
      const re = new RegExp(`(^|[\\s(])(art(?:ikel|icle)?\\.?\\s*(${nummer})\\s*,?\\s*(?:§\\s*\\d+\\s*,?\\s*)?(?:(?:\\d+(?:e|de|ste)|eerste|tweede|derde)\\s+lid\\s*,?\\s*)?${a})(?=$|[\\s,;)])`, 'i');
      const m = re.exec(s);
      if (m) {
        const rest = (s.slice(0, m.index + m[1].length) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
        return { expressie: rest, artikel: artikelNormaal(m[3]), juportal, gevonden: m[2] };
      }
    }
    return null;
  }

  /**
   * Vangnet (punt 123): zoekterm om hetzelfde artikel in de TEKST te vinden, voor de
   * gekozen wetboeken. Gebruikt groepen: binnen een groep EN, tussen groepen OF.
   * Bv. ("artikel 344" WIB) ("art. 344" WIB) ("artikel 344" inkomstenbelastingen) …
   * Geeft '' als er geen tekstwoorden gekend zijn voor de gekozen wetboeken.
   */
  function tekstVariant(z, labels) {
    const artikel = artikelNormaal(z.basisWetArt || '');
    if (!artikel) return '';
    const talen = Object.entries(z.talen || { NL: true }).filter(([, v]) => v).map(([k]) => k);
    const woorden = { NL: ['artikel', 'art.'], FR: ['article', 'art.'], DE: ['Artikel', 'Art.'] };
    const termen = new Set();
    const groepen = new Set();
    for (const label of labels) {
      const info = JE.wetboeken.info(label);
      if (!info) continue;
      for (const taal of talen) {
        for (const term of (info.tekst[taal] || info.tekst.NL || [])) {
          termen.add(term);
          for (const w of woorden[taal] || woorden.NL) groepen.add(`"${w} ${artikel}" ${term}`);
        }
      }
    }
    if (!groepen.size) return '';
    const eigen = (z.expressie || '').trim();
    // Eigen zoekwoorden in elke groep opnemen (alleen als ze zelf geen groepen bevatten).
    const prefix = eigen && !/[()]/.test(eigen) ? eigen + ' ' : '';
    const uit = [...groepen].map((g) => `(${prefix}${g})`).join(' ');
    return eigen && !prefix ? `${eigen} ${uit}` : uit;
  }

  /** Waarde in een keuzelijst zoeken op (exacte) naam. */
  function zoekOptie(lijst, naam) {
    const n = JE.zonderAccenten(naam);
    return (lijst || []).find((o) => JE.zonderAccenten(o.tekst) === n) || null;
  }

  /** Eindresultaat voor het Juportal-formulier (met afgeschermde koppeltekens en patronen). */
  function naarJuportal(z) {
    const uit = { ...leeg(), ...z };
    uit.expressie = koppeltekensAfschermen(z.expressie || '', z.geenAanhalingstekens).expressie;
    // EN / OF / NIET → volledig expliciete Juportal-syntaxis (R 2a; zie operatoren.js).
    if (JE.operatoren) uit.expressie = JE.operatoren.naarJuportal(uit.expressie).expressie;
    uit.basisWetArt = artikelNormaal(z.basisWetArt || '');
    uit.rolnummer = rolnummerPatroon(z.rolnummer || '');
    uit.ecli = ecliPatroon(z.ecli || '');
    for (const k of ['geenAanhalingstekens', 'datumInTekst', 'artikelInTekst', 'wetsartikelTekst', 'ookInTekst']) delete uit[k];
    return uit;
  }

  /**
   * Zoekplan: één zoekopdracht, of twee na elkaar wanneer op een artikel gezocht wordt
   * met het vangnet "ook in de tekst" (punt 123). Juportal kent geen OF tussen velden,
   * dus het vangnet is een tweede, aparte zoekopdracht zonder de velden "wettelijke bepaling".
   * labels: Juportal-labels van de gekozen wetboeken.
   */
  function zoekplan(z, labels) {
    const hoofd = naarJuportal(z);
    const opArtikel = (z.basisWet || []).length && artikelNormaal(z.basisWetArt || '');
    if (!opArtikel || z.ookInTekst === false) return [{ id: 'hoofd', params: hoofd }];
    const expr = tekstVariant(z, labels);
    if (!expr) return [{ id: 'wet', params: hoofd, geenVangnet: true }];
    const tekst = naarJuportal({ ...z, expressie: '', basisWet: [], basisWetArt: '', basisWetNr: '', basisWetDatum: '' });
    tekst.expressie = expr; // al correct opgebouwd; geen koppeltekenaanpassing nodig
    tekst.zoekIn = { ...tekst.zoekIn, tekst: true };
    return [{ id: 'wet', params: hoofd }, { id: 'tekst', params: tekst }];
  }

  /**
   * Zoekopdracht van buiten (link #z=…, bericht, opslag) streng controleren (regel 18):
   * alleen gekende sleutels met het juiste type en een redelijke lengte; al de rest valt weg.
   */
  function schoonZoekopdracht(invoer) {
    const uit = leeg();
    if (!invoer || typeof invoer !== 'object' || Array.isArray(invoer)) return uit;
    const tekst = (v, max) => (typeof v === 'string' ? v.slice(0, max || 500) : '');
    const lijst = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 100).slice(0, 300) : []);
    const datum = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
    const keuze = (v, toegelaten, std) => (toegelaten.includes(String(v)) ? String(v) : std);
    const vinkjes = (v, std) => Object.fromEntries(Object.keys(std).map((k) => [k, v && typeof v === 'object' && typeof v[k] === 'boolean' ? v[k] : std[k]]));
    for (const k of ['expressie', 'ecli', 'rolnummer', 'basisWetNr', 'basisWetArt', 'wetsartikelTekst']) uit[k] = tekst(invoer[k], k === 'expressie' ? 1000 : 200);
    for (const k of ['datumVan', 'datumTot', 'invoerVan', 'invoerTot', 'basisWetDatum']) uit[k] = datum(invoer[k]);
    for (const k of ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu', 'basisWet', 'rechtscolleges', 'rechtsgebieden', 'types', 'jaren', 'geenAanhalingstekens']) uit[k] = lijst(invoer[k]);
    for (const k of ['ecliAangehaald', 'datumInTekst', 'artikelInTekst']) uit[k] = invoer[k] === true;
    uit.ookInTekst = invoer.ookInTekst !== false;
    uit.zoekIn = vinkjes(invoer.zoekIn, uit.zoekIn);
    uit.talen = vinkjes(invoer.talen, uit.talen);
    uit.modus = keuze(invoer.modus, ['BOOLEAN', 'NATURAL'], uit.modus);
    uit.operator = keuze(invoer.operator, ['AND', 'OR'], uit.operator);
    uit.score = keuze(invoer.score, ['0', '1', '5', '10', '15', '20', '25'], uit.score);
    uit.limiet = keuze(invoer.limiet, ['1000', '10000', '25000', '50000'], uit.limiet);
    uit.perPagina = keuze(invoer.perPagina, ['20', '50', '100', '200', '500', '1000'], uit.perPagina);
    uit.sortering = keuze(invoer.sortering, ['SCORE', 'CONSULT', 'DATEDEC', 'DATEPUB', 'NOECLI'], uit.sortering);
    uit.richting = keuze(invoer.richting, ['DESC', 'ASC'], uit.richting);
    return uit;
  }

  return {
    schoonZoekopdracht,
    leeg, stukken, woorden, zoektermen, koppeltekensAfschermen, controleer,
    rolnummerPatroon, ecliPatroon, datumUitTekst, wetsartikel, zoekOptie, naarJuportal, stopwoorden,
    artikelNormaal, artikelUitTekst, tekstVariant, zoekplan,
  };
})();
