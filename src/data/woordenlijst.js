// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — woordenlijst Nederlands ↔ Frans (FUNCTIES.md A1 10, naar voren gehaald voor R 2)
 *
 * BRON EN STATUS (CLAUDE.md, harde regel 6): alleen termen zoals ze in de officiële
 * Nederlandse en Franse tekst van de wet staan (Justel / Belgisch Staatsblad). Bij elke term
 * staat het artikel waar beide versies te vinden zijn. VOORSTEL, NA TE KIJKEN door de gebruiker
 * vóór gebruik; de extensie gebruikt de lijst alleen om een Franse (of Nederlandse) variant
 * VOOR TE STELLEN: niets wordt automatisch aan een zoekopdracht toegevoegd.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.woordenlijst = (function () {
  const nagekeken = false; // wordt true zodra de gebruiker de lijst heeft nagekeken

  /** { nl, fr, bron } — bron = artikel in de officiële tweetalige tekst. */
  const lijst = [
    { nl: 'abnormale of goedgunstige voordelen', fr: 'avantages anormaux ou bénévoles', bron: 'art. 26 WIB 92' },
    { nl: 'beroepskosten', fr: 'frais professionnels', bron: 'art. 49 WIB 92' },
    { nl: 'aanslagjaar', fr: "exercice d'imposition", bron: 'art. 360 WIB 92' },
    { nl: 'belastbaar tijdperk', fr: 'période imposable', bron: 'art. 200 WIB 92' },
    { nl: 'personenbelasting', fr: 'impôt des personnes physiques', bron: 'art. 1 WIB 92' },
    { nl: 'vennootschapsbelasting', fr: 'impôt des sociétés', bron: 'art. 1 WIB 92' },
    { nl: 'rechtspersonenbelasting', fr: 'impôt des personnes morales', bron: 'art. 1 WIB 92' },
    { nl: 'belasting van niet-inwoners', fr: 'impôt des non-résidents', bron: 'art. 1 WIB 92' },
    { nl: 'roerende voorheffing', fr: 'précompte mobilier', bron: 'art. 261 WIB 92' },
    { nl: 'bedrijfsvoorheffing', fr: 'précompte professionnel', bron: 'art. 270 WIB 92' },
    { nl: 'geheime commissielonen', fr: 'commissions secrètes', bron: 'art. 219 WIB 92' },
    { nl: 'fiscaal misbruik', fr: 'abus fiscal', bron: 'art. 344, § 1 WIB 92' },
    { nl: 'bericht van wijziging', fr: 'avis de rectification', bron: 'art. 346 WIB 92' },
    { nl: 'aanslag van ambtswege', fr: "taxation d'office", bron: 'art. 351 WIB 92' },
    { nl: 'bezwaarschrift', fr: 'réclamation', bron: 'art. 366 WIB 92' },
    { nl: 'ambtshalve ontheffing', fr: "dégrèvement d'office", bron: 'art. 376 WIB 92' },
    { nl: 'nalatigheidsinterest', fr: 'intérêts de retard', bron: 'art. 414 WIB 92' },
    { nl: 'belastingverhoging', fr: "accroissement d'impôt", bron: 'art. 444 WIB 92' },
    { nl: 'beslag onder derden', fr: 'saisie-arrêt', bron: 'art. 1445 Ger.W.' },
    { nl: 'beslagrechter', fr: 'juge des saisies', bron: 'art. 1395 Ger.W.' },
  ];

  const norm = (s) => JE.zonderAccenten(String(s || '')).replace(/["'’]/g, '').replace(/\s+/g, ' ').trim();

  /**
   * Termen uit de lijst die in de zoekopdracht voorkomen (in één van beide talen), met de
   * vertaling. → [{ gevonden, vertaling, taal: 'FR'|'NL', bron }]
   */
  function inExpressie(expr) {
    // Haakjes en tekens vooraan een woord (+ - > < ~) tellen niet mee.
    const e = ` ${norm(String(expr || '').replace(/[()]/g, ' ').replace(/(^|\s)[+\-<>~]+/g, '$1'))} `;
    const uit = [];
    for (const x of lijst) {
      for (const [taal, van, naar] of [['FR', x.nl, x.fr], ['NL', x.fr, x.nl]]) {
        if (e.includes(` ${norm(van)} `) && !e.includes(` ${norm(naar)} `)) uit.push({ gevonden: van, vertaling: naar, taal, bron: x.bron });
      }
    }
    return uit;
  }

  return { nagekeken, lijst, inExpressie };
})();
