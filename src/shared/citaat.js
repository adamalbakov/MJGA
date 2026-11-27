// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — referenties in de citeerwijze van de gebruiker.
 *
 * Citeerwijze van de gebruiker (vastgelegd 26-11-2026):
 *   "Cass. 5 juni 2020, C.19.0550.F."
 * = {rechtscollege} {datum}, {rolnummer}.   (zonder ECLI in de tekst; het ECLI zit in de hyperlink)
 *
 * De afkortingen van rechtscolleges hieronder zijn een VOORSTEL, NA TE KIJKEN door de
 * gebruiker. Alleen "Cass." is bevestigd (citeervoorbeeld van de gebruiker). Ze zijn
 * aanpasbaar in de instellingen (eigen afkortingen gaan altijd voor).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.citaat = (function () {
  const STANDAARD_SJABLOON = '{rechtscollege} {datum}, {rolnummer}.';
  // Franse citeerwijze (R 13), VOORSTEL na te kijken: "Cass., 5 juin 2020, C.19.0550.F."
  const STANDAARD_SJABLOON_FR = '{rechtscollege}, {datum}, {rolnummer}.';
  let citeerTaal = 'NL';
  /** Taal van de referenties (instelling "citeerTaal"): 'NL' of 'FR'. */
  function zetTaal(x) { citeerTaal = x === 'FR' ? 'FR' : 'NL'; }
  function taal() { return citeerTaal; }
  /** "punt 5" / "point 5" in de taal van de referentie. */
  function punt(nr) { return `${citeerTaal === 'FR' ? 'point' : 'punt'} ${nr}`; }

  /**
   * Zetels van rechtscolleges: officiële Nederlandse en Franse naam (VOORSTEL, na te kijken).
   * Alleen gebruikt om de plaatsnaam in de taal van de referentie te zetten.
   */
  const ZETELS = [
    ['Antwerpen', 'Anvers'], ['Brussel', 'Bruxelles'], ['Gent', 'Gand'], ['Bergen', 'Mons'], ['Luik', 'Liège'],
    ['Leuven', 'Louvain'], ['Brugge', 'Bruges'], ['Kortrijk', 'Courtrai'], ['Mechelen', 'Malines'], ['Tongeren', 'Tongres'],
    ['Nijvel', 'Nivelles'], ['Doornik', 'Tournai'], ['Namen', 'Namur'], ['Aarlen', 'Arlon'], ['Dendermonde', 'Termonde'],
    ['Ieper', 'Ypres'], ['Oudenaarde', 'Audenarde'], ['Veurne', 'Furnes'], ['Hoei', 'Huy'], ['Verviers', 'Verviers'],
    ['Eupen', 'Eupen'], ['Hasselt', 'Hasselt'], ['Turnhout', 'Turnhout'], ['Charleroi', 'Charleroi'], ['Dinant', 'Dinant'],
    ['Marche-en-Famenne', 'Marche-en-Famenne'], ['Neufchâteau', 'Neufchâteau'], ['Oost-Vlaanderen', 'Flandre orientale'],
    ['West-Vlaanderen', 'Flandre occidentale'], ['Limburg', 'Limbourg'], ['Henegouwen', 'Hainaut'], ['Waals-Brabant', 'Brabant wallon'],
    ['Luxemburg', 'Luxembourg'],
  ];
  function zetel(naam, tl) {
    const n = JE.schoon(naam);
    const rij = ZETELS.find(([nl, fr]) => nl.toLowerCase() === n.toLowerCase() || fr.toLowerCase() === n.toLowerCase());
    return rij ? rij[tl === 'FR' ? 1 : 0] : n;
  }

  /**
   * Regels: naam van het rechtscollege (zoals Juportal hem toont, NL of FR) → afkorting in de taal
   * van de referentie. Alleen "Cass." is bevestigd door de gebruiker; al de rest is een VOORSTEL.
   */
  const afkortingRegels = [
    { re: /^Hof van Cassatie$|^Cour de cassation$/i, afk: () => 'Cass.', bevestigd: true },
    { re: /^Grondwettelijk Hof|^Cour constitutionnelle|^Arbitragehof|^Cour d['’]arbitrage/i, afk: (m, tl) => (tl === 'FR' ? 'C.C.' : 'GwH') },
    { re: /^Raad van State$|^Conseil d['’]État$/i, afk: (m, tl) => (tl === 'FR' ? 'C.E.' : 'RvS') },
    { re: /^(?:Hof van beroep (?:van |te )?|Cour d['’]appel d[e']\s?)(.+)$/i, afk: (m, tl) => zetel(m[1], tl) },
    { re: /^(?:Arbeidshof (?:van |te )?|Cour du travail d[e']\s?)(.+)$/i, afk: (m, tl) => (tl === 'FR' ? `C. trav. ${zetel(m[1], tl)}` : `Arbh. ${zetel(m[1], tl)}`) },
    { re: /^(?:Arbeidsrechtbank (?:van |te )?|Tribunal du travail d[e']\s?(?:u |e la |e l['’])?)(.+)$/i, afk: (m, tl) => (tl === 'FR' ? `Trib. trav. ${zetel(m[1], tl)}` : `Arbrb. ${zetel(m[1], tl)}`) },
    { re: /^(?:(?:Nederlandstalige |Franstalige )?Ondernemingsrechtbank (?:van |te )?|Tribunal de l['’]entreprise (?:francophone |néerlandophone )?d[e']\s?(?:u |e la |e l['’])?)(.+)$/i, afk: (m, tl) => (tl === 'FR' ? `Entr. ${zetel(m[1], tl)}` : `Ondern. ${zetel(m[1], tl)}`) },
    { re: /^(?:(?:Nederlandstalige |Franstalige )?Rechtbank (?:van )?eerste aanleg (?:van |te )?|Tribunal de première instance (?:francophone |néerlandophone )?d[e']\s?(?:u |e la |e l['’])?)(.+)$/i, afk: (m, tl) => (tl === 'FR' ? `Civ. ${zetel(m[1], tl)}` : `Rb. ${zetel(m[1], tl)}`) },
    { re: /^(?:Vredegerecht (?:van |te )?(?:het kanton )?|Justice de paix d[eu']\s?(?:canton d[e']\s?)?)(.+)$/i, afk: (m, tl) => (tl === 'FR' ? `J.P. ${zetel(m[1], tl)}` : `Vred. ${zetel(m[1], tl)}`) },
    { re: /^(?:Politierechtbank (?:van |te )?|Tribunal de police d[e']\s?)(.+)$/i, afk: (m, tl) => `Pol. ${zetel(m[1], tl)}` },
  ];

  /** Afkorting voor een rechtscollege; eigen afkortingen (instellingen) gaan voor. */
  function afkorting(rechtscollege, eigen, tl) {
    const naam = JE.schoon(rechtscollege);
    if (eigen && Object.prototype.hasOwnProperty.call(eigen, naam) && typeof eigen[naam] === 'string' && eigen[naam]) return eigen[naam];
    for (const r of afkortingRegels) {
      const m = r.re.exec(naam);
      if (m) return r.afk(m, tl || citeerTaal);
    }
    return naam;
  }

  /** "09 januari 2023" of ISO → "9 januari 2023". */
  function datumVoorCitaat(item, taal) {
    if (item.datum) return JE.isoNaarTekst(item.datum, taal || 'NL');
    return JE.schoon(item.datumTekst).replace(/^0(\d)/, '$1');
  }

  /**
   * Referentie maken. item: { rechtscollege, datum (ISO) of datumTekst, rolnummer, ecli }.
   * opties: { sjabloon, afkortingen (eigen), taal }.
   */
  function maak(item, opties) {
    const o = { ...(opties || {}) };
    if (!o.taal || o.taal === 'NL') o.taal = citeerTaal;
    // Wie het standaardsjabloon niet wijzigde, krijgt in het Frans het Franse standaardsjabloon.
    const sjabloon = (!o.sjabloon || o.sjabloon === STANDAARD_SJABLOON) && o.taal === 'FR' ? STANDAARD_SJABLOON_FR : (o.sjabloon || STANDAARD_SJABLOON);
    // Grondwettelijk Hof en Raad van State: "nr." voor het arrestnummer ("GwH 16 december 2021,
    // nr. 184/2021"), zoals in het citeervoorbeeld van de gebruiker (R 19).
    let rol = JE.schoon(item.rolnummer);
    if (['GHCC', 'RVSCE'].includes(item.hofCode) && /^\d/.test(rol)) rol = `${o.taal === 'FR' ? 'n°' : 'nr.'} ${rol}`;
    const waarden = {
      rechtscollege: afkorting(item.rechtscollege, o.afkortingen, o.taal),
      datum: datumVoorCitaat(item, o.taal),
      rolnummer: rol,
      ecli: item.ecli || '',
    };
    let tekst = sjabloon.replace(/\{(\w+)\}/g, (_, k) => (k in waarden ? waarden[k] : ''));
    // Lege onderdelen netjes opruimen: ", ." → "." en dubbele leestekens/spaties.
    tekst = tekst.replace(/,\s*(?=[.,]|$)/g, '').replace(/\s+([.,])/g, '$1').replace(/\.\.+$/, '.').replace(/\s{2,}/g, ' ').trim();
    // Rolnummer eindigt soms zelf op een punt? Dan geen dubbele punt.
    tekst = tekst.replace(/\.\.$/, '.');
    // Randnummer of overweging (R 19), bv. "B.5.2" of "punt 5": vóór het slotpunt.
    if (item.nummer) tekst = tekst.replace(/\.?$/, `, ${JE.schoon(item.nummer)}.`);
    // Conclusie van het openbaar ministerie (alleen als die gepubliceerd is): vóór het slotpunt.
    if (item.conclusie && o.metConclusie !== false) {
      tekst = tekst.replace(/\.?$/, `, ${o.taal === 'FR' ? 'concl.' : 'concl.'} ${item.conclusie}.`);
    }
    return tekst;
  }

  /**
   * "Hendrik Modelman" + "Advocaat-generaal" → "adv.-gen. H. Modelman" (fictieve naam).
   * VOORSTEL, na te kijken (afkortingen in patronen.beslissing.agAfkorting).
   */
  function conclusieNaam(naam, titel) {
    if (!naam) return '';
    const delen = JE.schoon(naam).split(' ');
    // Voornaam afkorten als die met een hoofdletter begint en er nog een familienaam volgt.
    const kort = delen.length > 1 && /^[A-ZÀ-Ý][a-zà-ÿ]+$/.test(delen[0]) ? [delen[0][0] + '.', ...delen.slice(1)].join(' ') : delen.join(' ');
    const regel = JE.patronen.beslissing.agAfkorting.find(([re]) => re.test(titel || 'advocaat-generaal'));
    if (citeerTaal === 'FR') {
      // VOORSTEL, na te kijken: "av. gén. H. Modelman", "prem. av. gén.", "proc. gén."
      const fr = /eerste|premier/i.test(titel || '') ? 'prem. av. gén.' : /procureur/i.test(titel || '') ? 'proc. gén.' : 'av. gén.';
      return `${fr} ${kort}`;
    }
    return `${regel ? regel[1] : 'adv.-gen.'} ${kort}`;
  }

  /**
   * Referentie uit bewaarde gegevens (markeringen, R 3), met het nummer van de overweging.
   * puntTekst(nr) geeft "punt 5" in de taal van de interface; A./B.-nummers blijven zoals ze zijn.
   */
  function vanInfo(info, nr, opties, puntTekst) {
    const item = { ...(info || {}) };
    if (nr) item.nummer = /^[AB]\./.test(nr) ? nr : puntTekst(nr);
    return maak(item, { ...(opties || {}), metConclusie: false });
  }

  /** Klembord: platte tekst + HTML met hyperlink naar Juportal. */
  async function kopieer(tekst, url) {
    const html = url ? `<a href="${JE.html(url)}">${JE.html(tekst)}</a>` : JE.html(tekst).replace(/\n/g, '<br>');
    return kopieerHtml(tekst, html);
  }
  /** Klembord met eigen HTML (opgebouwd met JE.html-escaping door de aanroeper). */
  async function kopieerHtml(tekst, html) {
    try {
      if (globalThis.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain': new Blob([tekst], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        })]);
        return true;
      }
    } catch (e) { /* val terug op platte tekst */ }
    await navigator.clipboard.writeText(tekst);
    return true;
  }

  return { STANDAARD_SJABLOON, STANDAARD_SJABLOON_FR, afkortingRegels, ZETELS, afkorting, maak, vanInfo, kopieer, kopieerHtml, conclusieNaam, zetTaal, taal, punt };
})();
