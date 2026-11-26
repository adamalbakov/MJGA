/*
 * Juportal enhanced — zoekvraag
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
  function koppeltekensAfschermen(expr) {
    const gewijzigd = [];
    const nieuw = stukken(expr || '').map((s) => {
      if (s.startsWith('"')) return s;
      const m = /^([+\-~<>(]*)(.*?)([)*]*)$/.exec(s);
      const [, voor, kern, na] = m;
      if (/\p{L}-\p{L}|\p{L}-\d|\d-\p{L}/u.test(kern)) {
        gewijzigd.push(kern);
        return `${voor}"${kern}"${na.replace('*', '')}`;
      }
      return s;
    });
    return { expressie: nieuw.join(' '), gewijzigd };
  }

  /** Losse woorden (zonder operatoren) voor controle en markering. */
  function woorden(expr) {
    return (expr || '')
      .replace(/[+~<>()"]/g, ' ')
      .split(/\s+/)
      .map((w) => w.replace(/^-+/, '').replace(/\*$/, ''))
      .filter(Boolean);
  }

  /** Zoektermen om te markeren in resultaten (geen uitgesloten woorden). */
  function zoektermen(expr) {
    const uit = [];
    for (const s of stukken(expr || '')) {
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

    const aanhalingstekens = (expr.match(/"/g) || []).length;
    if (aanhalingstekens % 2) fouten.push('Er ontbreekt een aanhalingsteken ("). Sluit de exacte woordgroep af.');
    const open = (expr.match(/\(/g) || []).length;
    const dicht = (expr.match(/\)/g) || []).length;
    if (open !== dicht) fouten.push('Het aantal haakjes klopt niet: elke "(" heeft een ")" nodig.');

    if (expr) {
      const ws = woorden(expr);
      const zinvol = ws.filter((w) => !stopwoorden.has(JE.zonderAccenten(w)));
      if (!zinvol.length) {
        fouten.push('De zoekterm bevat alleen veelvoorkomende woorden; Juportal schrapt die. Voeg een specifieker woord toe.');
      } else {
        const lang = zinvol.some((w) => w.length >= 5);
        const drie = zinvol.filter((w) => w.length >= 3).length;
        if (!lang && drie < 2) {
          fouten.push('Juportal vereist minstens één woord van 5 tekens, of meerdere woorden van minstens 3 tekens.');
        }
      }
      for (const w of stukken(expr)) {
        if (!w.startsWith('"') && /\*./.test(w.replace(/[)]+$/, ''))) {
          waarschuwingen.push(`Het jokerteken * werkt alleen achteraan een woord ("${w}").`);
        }
      }
      if (/\b(EN|OF|NIET|AND|OR|NOT|ET|OU|SAUF)\b/.test(expr)) {
        waarschuwingen.push('Juportal kent geen woorden als EN/OF/NIET als operator. Gebruik + (moet), - (mag niet) of de keuze EN/OF hieronder.');
      }
    }
    if (z.rolnummer && z.rolnummer.replace(/[%_\s]/g, '').length < 4) {
      fouten.push('Een rolnummer moet minstens 4 tekens bevatten.');
    }
    if (z.datumVan && z.datumTot && z.datumVan > z.datumTot) fouten.push('De begindatum van de beslissing ligt na de einddatum.');
    if (z.invoerVan && z.invoerTot && z.invoerVan > z.invoerTot) fouten.push('De begindatum van de invoerdatum ligt na de einddatum.');
    if (!z.talen || !Object.values(z.talen).some(Boolean)) fouten.push('Kies minstens één taal.');
    if (expr && z.zoekIn && !Object.values(z.zoekIn).some(Boolean)) fouten.push('Kies minstens één plaats om in te zoeken (tekst, samenvatting, …).');

    const iets = expr || z.ecli || z.rolnummer || z.datumVan || z.datumTot || z.invoerVan || z.invoerTot ||
      z.basisWetArt || z.basisWetNr || ['thesCas1', 'thesCas', 'thesUtu1', 'thesUtu', 'basisWet'].some((k) => (z[k] || []).length);
    if (!iets) fouten.push('Geef minstens één zoekcriterium in (zoekterm, ECLI, rolnummer, datum, trefwoord of wetsartikel).');
    return { fouten, waarschuwingen };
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

  /** Waarde in een keuzelijst zoeken op (exacte) naam. */
  function zoekOptie(lijst, naam) {
    const n = JE.zonderAccenten(naam);
    return (lijst || []).find((o) => JE.zonderAccenten(o.tekst) === n) || null;
  }

  /** Eindresultaat voor het Juportal-formulier (met afgeschermde koppeltekens en patronen). */
  function naarJuportal(z) {
    const uit = { ...leeg(), ...z };
    uit.expressie = koppeltekensAfschermen(z.expressie || '').expressie;
    uit.rolnummer = rolnummerPatroon(z.rolnummer || '');
    uit.ecli = ecliPatroon(z.ecli || '');
    return uit;
  }

  return {
    leeg, stukken, woorden, zoektermen, koppeltekensAfschermen, controleer,
    rolnummerPatroon, ecliPatroon, datumUitTekst, wetsartikel, zoekOptie, naarJuportal, stopwoorden,
  };
})();
