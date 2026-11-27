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

  /** Regels: naam van het rechtscollege (zoals Juportal hem toont) → afkorting. */
  const afkortingRegels = [
    { re: /^Hof van Cassatie$|^Cour de cassation$/i, afk: () => 'Cass.', bevestigd: true },
    { re: /^Grondwettelijk Hof|^Cour constitutionnelle/i, afk: () => 'GwH' },
    { re: /^Raad van State$|^Conseil d['’]État$/i, afk: () => 'RvS' },
    { re: /^Hof van beroep (?:van |te )?(.+)$/i, afk: (m) => m[1] },
    { re: /^Cour d['’]appel de (.+)$/i, afk: (m) => m[1] },
    { re: /^Arbeidshof (?:van |te )?(.+)$/i, afk: (m) => `Arbh. ${m[1]}` },
    { re: /^Arbeidsrechtbank (?:van |te )?(.+)$/i, afk: (m) => `Arbrb. ${m[1]}` },
    { re: /^Ondernemingsrechtbank (?:van |te )?(.+)$/i, afk: (m) => `Ondern. ${m[1]}` },
    { re: /^Rechtbank (?:van )?eerste aanleg (?:van |te )?(.+)$/i, afk: (m) => `Rb. ${m[1]}` },
    { re: /^Vredegerecht (?:van |te )?(?:het kanton )?(.+)$/i, afk: (m) => `Vred. ${m[1]}` },
    { re: /^Politierechtbank (?:van |te )?(.+)$/i, afk: (m) => `Pol. ${m[1]}` },
  ];

  /** Afkorting voor een rechtscollege; eigen afkortingen (instellingen) gaan voor. */
  function afkorting(rechtscollege, eigen) {
    const naam = JE.schoon(rechtscollege);
    if (eigen && Object.prototype.hasOwnProperty.call(eigen, naam) && typeof eigen[naam] === 'string' && eigen[naam]) return eigen[naam];
    for (const r of afkortingRegels) {
      const m = r.re.exec(naam);
      if (m) return r.afk(m);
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
    const o = opties || {};
    const sjabloon = o.sjabloon || STANDAARD_SJABLOON;
    // Grondwettelijk Hof en Raad van State: "nr." voor het arrestnummer ("GwH 16 december 2021,
    // nr. 184/2021"), zoals in het citeervoorbeeld van de gebruiker (R 19).
    let rol = JE.schoon(item.rolnummer);
    if (['GHCC', 'RVSCE'].includes(item.hofCode) && /^\d/.test(rol)) rol = `${o.taal === 'FR' ? 'n°' : 'nr.'} ${rol}`;
    const waarden = {
      rechtscollege: afkorting(item.rechtscollege, o.afkortingen),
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
      tekst = tekst.replace(/\.?$/, `, concl. ${item.conclusie}.`);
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

  return { STANDAARD_SJABLOON, afkortingRegels, afkorting, maak, vanInfo, kopieer, kopieerHtml, conclusieNaam };
})();
