// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — centrale tekstpatronen, per taal (NL, FR, waar gekend DE).
 *
 * ALLE herkenning van tekst op Juportal-pagina's gebruikt deze patronen.
 * Wijzigt Juportal een label of formulering, dan pas je het hier aan, op één plek.
 *
 * Bron: vastgesteld op de live pagina's van juportal.be op 26-11-2026 (zie de
 * testpagina's in tests/fixtures). Duitse varianten zijn nog niet nagekeken op
 * echte pagina's en staan er daarom (nog) niet in, tenzij vermeld.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.patronen = (function () {
  const maanden = {
    NL: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
    FR: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    DE: ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'],
  };

  /** Maandnaam (NL/FR/DE, met of zonder accent, of afgekort tot 3+ letters) → 1..12, anders 0. */
  function maandNummer(naam) {
    const n = JE.zonderAccenten(naam).replace(/\.$/, '');
    if (!n) return 0;
    for (const taal of Object.keys(maanden)) {
      const lijst = maanden[taal].map(JE.zonderAccenten);
      let i = lijst.indexOf(n);
      if (i >= 0) return i + 1;
      if (n.length >= 3) {
        i = lijst.findIndex((m) => m.startsWith(n));
        if (i >= 0) return i + 1;
      }
    }
    return 0;
  }

  return {
    maanden,
    maandNummer,

    /** ECLI-nummer in vrije tekst (Belgisch). Punt achteraan wordt nadien weggeknipt. */
    ecli: /ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+[A-Z0-9]/g,
    /** Onderdelen van een volledig ECLI. */
    ecliDelen: /^ECLI:BE:([A-Z0-9]+):(\d{4}):([A-Z]+)\.(.+)$/,

    /** Soort document volgens het ECLI (vastgesteld op Juportal; onbekende codes worden als code getoond). */
    ecliType: {
      ARR: { NL: 'Arrest', FR: 'Arrêt' },
      CONC: { NL: 'Conclusie', FR: 'Conclusions' },
      JUG: { NL: 'Vonnis', FR: 'Jugement' },
      AVIS: { NL: 'Advies', FR: 'Avis' },
    },

    /**
     * Namen van rechtscolleges per ECLI-code, voor leesbare lijsten "citeert / geciteerd door".
     * BRON: filterlabels op Juportal-resultatenpagina's (26-11-2026) en CLAUDE.md. Onbekende codes
     * worden als code getoond. Aan te vullen uit de officiële ECLI-documentatie.
     */
    hofNamen: {
      CASS: 'Hof van Cassatie', GHCC: 'Grondwettelijk Hof', RVSCE: 'Raad van State',
      HBANT: 'Hof van beroep Antwerpen', CABRL: 'Hof van beroep Brussel', HBGNT: 'Hof van beroep Gent',
      EAOVL: 'Rechtbank eerste aanleg Oost-Vlaanderen', ORGNT: 'Ondernemingsrechtbank Gent',
      ORBRL: 'Nederlandstalige ondernemingsrechtbank Brussel', ARGNT: 'Arbeidsrechtbank Gent',
      COHSAV: 'Commissie financiële hulp slachtoffers',
    },

    /** Cassatierolnummer, bv. C.19.0550.F (letter = soort zaak, laatste letter = taal). */
    cassatieRolnummer: /^([A-Z])\.?\s?(\d{2})\.?\s?(\d{4})\.?\s?([NFD])$/i,

    /**
     * Soort cassatiezaak volgens de eerste letter van het rolnummer.
     * NA TE KIJKEN door de gebruiker (bron: rolnummering Hof van Cassatie).
     */
    cassatieSoort: {
      C: { NL: 'Burgerlijke zaken', FR: 'Affaires civiles' },
      P: { NL: 'Strafzaken', FR: 'Affaires pénales' },
      F: { NL: 'Fiscale zaken', FR: 'Affaires fiscales' },
      S: { NL: 'Sociale zaken', FR: 'Affaires sociales' },
      D: { NL: 'Tuchtzaken', FR: 'Affaires disciplinaires' },
    },

    resultaten: {
      /** "42 resultaten - 1-20" / FR-variant vermoedelijk "42 résultats - 1-20". */
      // Begrensde kwantoren (review BR-13); de invoer wordt bovendien ingekort vóór het matchen.
      aantal: /(\d{1,3}(?:[.\s]\d{3})*|\d+)\s+(?:resultaten|resultaat|résultats?|Ergebnisse?)\s*-\s*(\d+)\s*-\s*(\d+)/i,
      /** Kopregel: "Hof van Cassatie - 09 januari 2023 - C.22.0231.N" (rolnummer kan ontbreken). */
      kop: /^(.*?)\s+-\s+(\d{1,2}\s+[^\s\d]+\s+\d{4})(?:\s+-\s+(.*))?$/,
      raadplegingen: /(\d[\d.]*)\s+(?:raadplegingen|raadpleging|consultations?|Abrufe?)/i,
      nietBeschikbaar: /nog niet beschikbaar|pas encore disponible|noch nicht verfügbar/i,
      fiche: /^(?:Fiche|Notice)\s*(\d+)/i,
      geenResultaten: /geen resultat|0 resultaten|aucun résultat|0 résultat|keine ergebnis/i,
      /** Aantal in een filterlabel: "Hof van Cassatie (24)". */
      filterAantal: /^(.*?)\s*\((\d+)\)\s*$/,
    },

    keuzelijst: {
      /** Optietekst "AANHANGIG GEDING - 30 publicatie (s)". */
      aantal: /^(.*?)\s+-\s+(\d+)\s+(?:publicaties?|publication)\s*\(?s?\)?\s*$/i,
      /** UTU-code vooraan: "1-1-2 GERECHTELIJK RECHT ...". */
      utuCode: /^(\d+(?:-\d+)*)\s+(.*)$/,
    },

    beslissing: {
      /** Labels van de metagegevens (label zonder dubbele punt). */
      labels: {
        ecli: ['ECLI nr', 'No ECLI'],
        rolnummer: ['Rolnummer', 'No Rôle'],
        zaak: ['Zaak', 'Affaire'],
        kamer: ['Kamer', 'Chambre'],
        rechtsgebied: ['Rechtsgebied', 'Domaine juridique'],
        invoerdatum: ['Invoerdatum', "Date d'introduction"],
        raadplegingen: ['Raadplegingen', 'Consultations'],
        versies: ['Versie(s)', 'Version(s)'],
        arrest: ['Vonnis/arrest', 'Jugement/arrêt'],
      },
      /** Labels in fiches en annotaties (label: waarde). */
      ficheLabels: {
        cas: ['Thesaurus CAS', 'Thésaurus Cassation'], utu: ['UTU-thesaurus', 'Thésaurus UTU'],
        vrij: ['Vrije woorden', 'Mots libres'], wet: ['Wettelijke bepalingen', 'Bases légales'],
        publicaties: ['Publicaties', 'Publications'],
      },
      /** Legende met soort en datum: "Vonnis/arrest van 09 januari 2023". */
      titel: /^(Vonnis\/arrest van|Conclusie van het Openbaar Ministerie van|Jugement\/arrêt du|Conclusions? du Ministère public du)\s+(.+)$/i,
      /**
       * Rij "Versie(s)": een link "Origineel FR" (deze pagina is een vertaling) of "Traduction NL"
       * (er bestaat een vertaling). Vastgesteld op de fixtures (26-11-2026).
       */
      versieOrigineel: /^(Origineel|Original|Originale?)\b/i,
      tekstLegende: /^(Tekst van de beslissing|Tekst van de conclusie|Texte de la décision|Texte des conclusions)/i,
      citeert: /^(citeert|cite)\s*:?$/i,
      geciteerdDoor: /^(geciteerd door|cité par)\s*:?$/i,
      /** Advocaat-generaal die concludeerde (NL en FR). Groep 1 = titel, groep 2 = naam. */
      advocaatGeneraal: [
        /((?:Eerste\s+)?[Aa]dvocaat-generaal(?:\s+met\s+opdracht)?|Procureur-generaal)\s+([A-ZÀ-Ý][^\n<]{1,60}?)\s+heeft\s+geconcludeerd/,
        /((?:[Pp]remier\s+)?[Aa]vocat\s+général(?:\s+délégué)?|[Pp]rocureur\s+général)\s+([A-ZÀ-Ý][^\n<]{1,60}?)\s+a\s+conclu/,
        /Conclusie\s+van\s+(?:de\s+)?((?:eerste\s+)?advocaat-generaal(?:\s+met\s+opdracht)?|procureur-generaal)\s+([A-ZÀ-Ý][^:\n<]{1,40}?)\s*:/i,
        /Conclusions?\s+de\s+(?:M\.\s+|Mme\s+)?(?:l['’])?((?:premier\s+)?avocat\s+général(?:\s+délégué)?|procureur\s+général)\s+([A-ZÀ-Ý][^:\n<]{1,40}?)\s*:/i,
      ],
      /** Afkorting van de titel in een referentie ("concl. adv.-gen. …"). VOORSTEL, na te kijken. */
      agAfkorting: [
        [/^eerste advocaat-generaal/i, 'eerste adv.-gen.'], [/^advocaat-generaal/i, 'adv.-gen.'],
        [/^procureur[- ]g[eé]n[eé]ra/i, 'proc.-gen.'], [/^premier avocat/i, 'eerste adv.-gen.'], [/^avocat/i, 'adv.-gen.'],
      ],
      /** Scheidingslijn vóór de voetnoten ("________"). */
      notenScheiding: /^_{5,}$/,
      /** Begin van een voetnoot onderaan: "(1) …". */
      notenBegin: /^\((\d{1,3})\)\s*/,
      /** Verwijzing naar een voetnoot in de tekst: "(1)" (niet aan het begin van een regel). */
      notenVerwijzing: /\((\d{1,3})\)/g,
      /** Sterke koppen (hoofdstukken): "I. RECHTSPLEGING …", "II.Beoordeling", "OM DEZE REDENEN", "Par ces motifs". */
      kop1: [/^[IVX]{1,4}\.\s*[A-Za-zÀ-ÿ].{0,90}$/, /^(OM DEZE REDENEN|Om deze redenen|PAR CES MOTIFS|Par ces motifs|Dictum|DICTUM)[,:]?$/],
      /** Tussenkoppen (pas na de eerste sterke kop): "Beoordeling", "Eerste middel", "A. …", "Sur le moyen :". */
      kop2: [
        /^(Beoordeling|Ontvankelijkheid|Vordering tot (?:gemeenverklaring|bindendverklaring)|Middel|Cassatiemiddel|Ambtshalve middel|Recevabilité|Le moyen|Sur la recevabilité.*)$/,
        /^(Eerste|Tweede|Derde|Vierde|Vijfde|Zesde|Enig) (middel|onderdeel)( in zijn geheel)?$/,
        /^Sur le (premier |deuxième |second |troisième |quatrième )?(moyen|branche)( pris en sa .{1,30} branche)?\s*:?$/,
        /^Quant (au|à la) .{1,60}\s*:?$/,
        /^[A-H]\.\s*[A-ZÀ-Ý][^.;]{2,110}$/,
      ],
      /** Koppen om rechtstreeks naartoe te springen. */
      sprongBeoordeling: /^(?:[IVX]+\.\s*)?(Beoordeling|BESLISSING VAN HET HOF|La décision de la Cour|Sur le moyen)/i,
      sprongDictum: /^(Dictum|OM DEZE REDENEN|Par ces motifs)/i,
      /** Kernoverwegingen bij het Hof van Cassatie (automatische markering, uitschakelbaar). VOORSTEL. */
      kern: [
        /^(?:\d+\.\s*)?Krachtens (?:de )?artikel/, /^(?:\d+\.\s*)?Uit (?:die|deze|voormelde|de voormelde) (?:bepaling|bepalingen|wetsbepaling|wetsbepalingen)(?:en)? volgt/,
        /^(?:\d+\.\s*)?Luidens (?:de )?artikel/, /^(?:\d+\.\s*)?Overeenkomstig (?:de )?artikel/,
        /(?:faalt|falen) naar recht/, /^(?:\d+\.\s*)?(?:Het|Dit|Het onderdeel|Het middel) (?:middel |onderdeel )?kan niet worden aangenomen/,
        /^(?:\d+\.\s*)?(?:En vertu de|Suivant|Aux termes de) l['’]article/, /^(?:\d+\.\s*)?Il (?:suit|s['’]ensuit|résulte) de (?:cette|ces) disposition/,
        /manque en droit/, /ne peut être accueilli/,
      ],
      /** Pasicrisie / Arresten van het Hof van Cassatie in de bibliografische gegevens. */
      pasicrisie: /\b(Pas\.|Pasicrisie|Arr\.\s?Cass\.|A\.C\.|AC)\s*,?\s*(\d{4})[^;\n]*/,
      /** Koppen in cassatiearresten (fase 2 bouwt hierop verder; na te kijken op meer voorbeelden). */
      koppen: {
        NL: [/^I+V?\.?\s+RECHTSPLEGING VOOR HET HOF/i, /^I+V?\.?\s+CASSATIEMIDDEL/i, /^I+V?\.?\s+BESLISSING VAN HET HOF/i, /^Beoordeling\b/i, /^(Eerste |Tweede |Derde )?[Mm]iddel\b/, /^Dictum\b/i],
        FR: [/^I+V?\.?\s+La procédure devant la Cour/i, /^I+V?\.?\s+Les? moyens? de cassation/i, /^I+V?\.?\s+La décision de la Cour/i, /^Sur le (premier |second |deuxième )?moyen/i, /^Par ces motifs/i, /^La décision attaquée/i],
      },
    },

    /** Aanslagjaar (inkomstenbelastingen). */
    aanslagjaar: [
      /aanslagjar?en?\s+(\d{4})(?:\s*(?:-|tot|en)\s*(\d{4}))?/i,
      /exercices?\s+d['’]imposition\s+(\d{4})(?:\s*(?:-|à|et)\s*(\d{4}))?/i,
    ],

    /** Datum in vrije tekst (voor "datum in de zoekbalk"). */
    datumTekst: /\b(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,10}\.?)\s+(\d{4})\b/,
    datumCijfers: /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/,
    datumIso: /\b(\d{4})-(\d{2})-(\d{2})\b/,
  };
})();

/** "09 januari 2023" / "5 juin 2020" → "2023-01-09"; anders ''. */
JE.datumNaarIso = function (tekst) {
  const m = /(\d{1,2})\s+([^\s\d]+)\s+(\d{4})/.exec(JE.schoon(tekst));
  if (!m) return '';
  const maand = JE.patronen.maandNummer(m[2]);
  if (!maand) return '';
  return `${m[3]}-${String(maand).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

/** "2023-01-09" → "9 januari 2023" (taal NL, FR of DE). */
JE.isoNaarTekst = function (iso, taal) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return '';
  const lijst = JE.patronen.maanden[taal] || JE.patronen.maanden.NL;
  const dag = String(parseInt(m[3], 10));
  return `${taal === 'FR' && dag === '1' ? '1er' : dag} ${lijst[parseInt(m[2], 10) - 1]} ${m[1]}`;
};
