// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — citaten herkennen in de tekst van een beslissing (FUNCTIES.md R 7)
 *
 * Regels:
 *  - alle soorten aanhalingstekens: “…” „…“ «…» "…" ‘…’ '…' (en ‹…›);
 *  - geneste citaten: alleen het buitenste citaat wordt gemarkeerd (het binnenste zit erin);
 *  - […] en [de eiseres] horen bij het citaat (ze staan er gewoon binnen);
 *  - apostroffen zijn geen citaat: l’arrêt, d’une, zo'n, 's, 't, aujourd’hui, Hof’s;
 *  - geen sluitend teken gevonden → niets cursiveren;
 *  - nooit voorbij de alinea, behalve bij een citaatblok (alinea's die met een openend teken
 *    beginnen en pas in een volgende alinea sluiten).
 * Het resultaat zijn tekenposities; de tekst zelf wordt nooit gewijzigd (kopiëren blijft gelijk).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.citaten = (function () {
  // Openend teken → mogelijke sluitende tekens.
  const PAREN = { '“': ['”'], '„': ['“', '”'], '«': ['»'], '‹': ['›'], '"': ['"'], '‘': ['’'], "'": ["'"] };
  const LETTER = /[\p{L}\p{N}]/u;
  const ENKEL = new Set(['‘', "'", '’']);

  /** Is het teken op positie i een apostrof (geen aanhalingsteken)? */
  function isApostrof(tekst, i) {
    const c = tekst[i];
    if (!ENKEL.has(c)) return false;
    const voor = tekst[i - 1] || ' ';
    const na = tekst[i + 1] || ' ';
    if (LETTER.test(voor) && LETTER.test(na)) return true; // l’arrêt, zo'n, aujourd’hui
    // 's, 't, 'n (Nederlandse verkortingen) aan het begin van een woord
    if (!LETTER.test(voor) && /^['’](s|t|n|k)(?![\p{L}])/u.test(tekst.slice(i, i + 3))) return true;
    return false;
  }

  /** Kan dit teken een citaat OPENEN (staat het vooraan een woord)? */
  function kanOpenen(tekst, i) {
    const c = tekst[i];
    if (!PAREN[c] || isApostrof(tekst, i)) return false;
    const voor = tekst[i - 1];
    const na = tekst[i + 1];
    if (na === undefined || /\s/.test(na)) return c === '«' || c === '„'; // « citation » met spatie
    if (c === '"' || c === "'") return voor === undefined || /[\s([{\-–—/:]/.test(voor);
    return true;
  }
  /** Kan dit teken het citaat sluiten dat met `open` begon? */
  function kanSluiten(tekst, i, open) {
    const c = tekst[i];
    if (!PAREN[open].includes(c) || isApostrof(tekst, i)) return false;
    if (c === '"' || c === "'" || c === '’') {
      const na = tekst[i + 1];
      return na === undefined || /[\s.,;:!?)\]}\-–—…]/.test(na);
    }
    return true;
  }

  /**
   * Citaten in één alinea. → { bereiken: [[begin, eind]], open: teken|null }
   * `open` = een citaat dat aan het einde van de alinea nog open staat en met een openend teken
   * VOORAAN de alinea begon (kandidaat voor een citaatblok).
   */
  function inAlinea(tekst) {
    const bereiken = [];
    const stapel = []; // [{ teken, pos }]
    for (let i = 0; i < tekst.length; i++) {
      const c = tekst[i];
      if (!PAREN[c] && !Object.values(PAREN).some((l) => l.includes(c))) continue;
      const top = stapel[stapel.length - 1];
      // Eerst proberen te sluiten (van binnen naar buiten).
      if (top && kanSluiten(tekst, i, top.teken)) {
        stapel.pop();
        if (!stapel.length) bereiken.push([top.pos, i + 1]);
        continue;
      }
      if (kanOpenen(tekst, i)) stapel.push({ teken: c, pos: i });
    }
    const eerste = stapel[0];
    const open = eerste && eerste.pos === tekst.search(/\S/) ? eerste.teken : null;
    return { bereiken, open };
  }

  /**
   * Citaten in een reeks alinea's (teksten). → per alinea een lijst [begin, eind].
   * Citaatblok: een alinea die met een openend teken begint zonder te sluiten, en een volgende
   * alinea (hoogstens 12 verder) die met het sluitende teken eindigt: alles daartussen is citaat.
   */
  function inAlineas(teksten) {
    const uit = teksten.map((x) => inAlinea(x).bereiken);
    for (let i = 0; i < teksten.length; i++) {
      const { open } = inAlinea(teksten[i]);
      if (!open) continue;
      for (let j = i + 1; j < Math.min(teksten.length, i + 13); j++) {
        const t = teksten[j].replace(/\s+$/, '');
        const slot = t.replace(/[.;,]+$/, '');
        if (PAREN[open].includes(slot[slot.length - 1])) {
          for (let k = i; k <= j; k++) uit[k] = [[0, teksten[k].length]];
          i = j;
          break;
        }
      }
    }
    return uit;
  }

  return { isApostrof, inAlinea, inAlineas };
})();
