// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — wetboeken en wetten voor "Zoeken op artikel" (FUNCTIES.md, sectie N).
 *
 * De LIJST zelf (waarden, aantallen) komt altijd live uit het Juportal-formulier
 * (COMBOBASELEGALE[]). Dit bestand voegt er alleen aan toe, telkens verwijzend naar het
 * exacte Juportal-label:
 *   - afkortingen (NL en FR) om op te zoeken en om "art. 49 WIB 92" te herkennen;
 *   - woorden om ook in de tekst te zoeken (vangnet);
 *   - groepen, favorieten, leesbare labels (tikfouten van Juportal), types die een datum
 *     of volgnummer nodig hebben;
 *   - bundeling van varianten van hetzelfde algemene rechtsbeginsel.
 *
 * BRON van de labels: keuzelijst "Wettelijke bepaling" van Juportal (26-11-2026).
 * STATUS: NA TE KIJKEN door de gebruiker (afkortingen, tekstwoorden, bundeling van
 * rechtsbeginselen). Een label dat niet (meer) in de Juportal-lijst staat, wordt genegeerd.
 *
 * Vastgesteld 26-11-2026: het artikelveld van Juportal vindt met "344" ook "Art. 344, § 1",
 * "Art. 344, § 2" en "Art. 344 - 32". Daarom wordt enkel het artikelnummer verstuurd.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.wetboeken = {
  bron: 'Juportal, keuzelijst "Wettelijke bepaling" (26-11-2026)',
  status: 'na te kijken',

  /** Benoemde wetboeken: afkortingen en woorden om in de tekst te zoeken. */
  lijst: [
    { juportal: 'Wetboek van Inkomstenbelastingen', afkortingen: ['WIB 92', 'WIB 1992', 'WIB92', 'WIB', 'W.I.B.', 'CIR 92', 'CIR 1992', 'CIR', 'Wetboek van de inkomstenbelastingen 1992', 'Code des impôts sur les revenus 1992'],
      tekst: { NL: ['WIB', 'inkomstenbelastingen'], FR: ['CIR', '"impôts sur les revenus"'] } },
    { juportal: 'Wetboek van de belasting over de toegevoegde waarde', afkortingen: ['W.BTW', 'WBTW', 'Btw-Wetboek', 'W. BTW', 'C.TVA', 'CTVA', 'Code TVA'],
      tekst: { NL: ['btw-wetboek', '"toegevoegde waarde"'], FR: ['"code de la TVA"', '"Code TVA"'] } },
    { juportal: 'Wetboek der registratie-, hypotheek- en griffierechten', afkortingen: ['W.Reg.', 'W. Reg.', 'W.Registratie', 'C.enr.', 'C. enr.', 'Code des droits d\'enregistrement'],
      tekst: { NL: ['registratierechten', '"W.Reg"'], FR: ['"droits d\'enregistrement"'] } },
    { juportal: 'Wetboek der successierechten', afkortingen: ['W.Succ.', 'W. Succ.', 'C.succ.', 'C. succ.', 'Code des droits de succession'],
      tekst: { NL: ['successierechten'], FR: ['"droits de succession"'] } },
    { juportal: 'Wetboek diverse rechten en taksen', afkortingen: ['WDRT', 'W.Div.R.', 'W.D.R.T.', 'CDTD', 'Code des droits et taxes divers'],
      tekst: { NL: ['"diverse rechten en taksen"'], FR: ['"droits et taxes divers"'] } },
    { juportal: 'Wetboek der met het zegel gelijkgestelde taksen', afkortingen: ['W.Taks.', 'W.Zegeltaksen', 'C.taxes ass.timbre'],
      tekst: { NL: ['"met het zegel gelijkgestelde taksen"'], FR: ['"taxes assimilées au timbre"'] } },
    { juportal: 'Wetboek der zegelrechten', afkortingen: ['W.Zegel', 'C.timbre'], tekst: { NL: ['zegelrechten'], FR: ['"droits de timbre"'] } },
    { juportal: 'Wetboek met Inkomstenbelasingen Gelijkgestelde Belastingen', afkortingen: ['WIGB', 'W.I.G.B.', 'CTAIR'],
      tekst: { NL: ['"met de inkomstenbelastingen gelijkgestelde belastingen"'], FR: ['"taxes assimilées aux impôts sur les revenus"'] } },
    { juportal: 'Gerechtelijk Wetboek', afkortingen: ['Ger.W.', 'Ger. W.', 'Ger.Wb.', 'C.jud.', 'C. jud.', 'Gerechtelijk Wetboek', 'Code judiciaire'],
      tekst: { NL: ['"Gerechtelijk Wetboek"', '"Ger.W"'], FR: ['"Code judiciaire"'] } },
    { juportal: 'Wetboek van economisch recht', afkortingen: ['WER', 'W.E.R.', 'CDE', 'C.D.E.', 'Code de droit économique'],
      tekst: { NL: ['"economisch recht"'], FR: ['"droit économique"'] } },
    { juportal: 'Wetboek van Vennootschappen', afkortingen: ['W.Venn.', 'W. Venn.', 'W.Vennootschappen', 'C.soc.', 'C. soc.'],
      tekst: { NL: ['"Wetboek van vennootschappen"'], FR: ['"Code des sociétés"'] } },
    { juportal: 'Wetboek van Koophandel', afkortingen: ['W.Kh.', 'W. Kh.', 'C.comm.', 'C. comm.'], tekst: { NL: ['"Wetboek van Koophandel"'], FR: ['"Code de commerce"'] } },
    { juportal: 'Burgerlijk Wetboek', afkortingen: ['BW', 'B.W.', 'nieuw BW', 'C.civ.', 'Code civil'], tekst: { NL: ['"Burgerlijk Wetboek"'], FR: ['"Code civil"'] } },
    { juportal: 'oud Burgerlijk Wetboek', afkortingen: ['oud BW', 'oud B.W.', 'O.BW', 'oBW', 'anc. C.civ.', 'ancien Code civil'], tekst: { NL: ['"Burgerlijk Wetboek"'], FR: ['"Code civil"'] } },
    { juportal: 'Strafwetboek 1867', afkortingen: ['Sw.', 'Sw', 'Strafwetboek', 'C.pén.', 'C. pén.', 'Code pénal'], tekst: { NL: ['Strafwetboek'], FR: ['"Code pénal"'] } },
    { juportal: 'Strafwetboek 2024', afkortingen: ['nieuw Sw.', 'Sw. 2024', 'Strafwetboek 2024', 'nouveau C.pén.'], tekst: { NL: ['Strafwetboek'], FR: ['"Code pénal"'] } },
    { juportal: 'Wetboek van Strafvordering', afkortingen: ['Sv.', 'Sv', 'Wb.Sv.', 'C.i.cr.', 'C.I.cr.', 'Code d\'instruction criminelle'], tekst: { NL: ['Strafvordering'], FR: ['"instruction criminelle"'] } },
    { juportal: 'Voorafgaande titel van het wetboek van Strafvordering', afkortingen: ['V.T.Sv.', 'VTSv', 'V.T.Sv', 'T.P.C.p.p.'], tekst: { NL: ['"voorafgaande titel"'], FR: ['"titre préliminaire"'] } },
    { juportal: 'Sociaal Strafwetboek', afkortingen: ['Soc.Sw.', 'Soc. Sw.', 'C.p.s.', 'Code pénal social'], tekst: { NL: ['"Sociaal Strafwetboek"'], FR: ['"Code pénal social"'] } },
    { juportal: 'Grondwet 1994', afkortingen: ['Gw.', 'Gw', 'Grondwet', 'Const.', 'Constitution'], tekst: { NL: ['Grondwet'], FR: ['Constitution'] } },
    { juportal: 'Gemeentewet', afkortingen: ['Gemeentewet', 'Gemw.', 'N.Gem.W.', 'Loi communale'], tekst: { NL: ['Gemeentewet'], FR: ['"loi communale"'] } },
    { juportal: 'Provinciewet', afkortingen: ['Provinciewet', 'Prov.W.', 'Loi provinciale'], tekst: { NL: ['Provinciewet'], FR: ['"loi provinciale"'] } },
    { juportal: 'Vlaamse codex ruimtelijke ordening', afkortingen: ['VCRO', 'Vlaamse Codex Ruimtelijke Ordening'], tekst: { NL: ['VCRO'], FR: [] } },
  ],

  /** Standaard bovenaan (favorieten): fiscale wetboeken, Ger.W., oud BW en BW. Labels van Juportal. */
  favorietenStandaard: [
    'Wetboek van Inkomstenbelastingen', 'Wetboek van de belasting over de toegevoegde waarde',
    'Wetboek der registratie-, hypotheek- en griffierechten', 'Wetboek der successierechten',
    'Wetboek diverse rechten en taksen', 'Wetboek der met het zegel gelijkgestelde taksen', 'Wetboek der zegelrechten',
    'Wetboek met Inkomstenbelasingen Gelijkgestelde Belastingen',
    'Gerechtelijk Wetboek', 'oud Burgerlijk Wetboek', 'Burgerlijk Wetboek',
  ],

  /** Leesbare labels: tikfouten in Juportal, alleen voor de weergave. */
  tikfouten: [
    [/Inkomstenbelasingen/g, 'Inkomstenbelastingen'], [/burgelijke/g, 'burgerlijke'], [/Stedebouw/g, 'Stedenbouw'],
    [/goedgkeurd/g, 'goedgekeurd'], [/huisvestigingscode/gi, 'huisvestingscode'], [/Gecoordineerde/g, 'Gecoördineerde'],
  ],

  /** Groepen in de keuzelijst, in deze volgorde. De eerste passende groep wint. */
  groepen: [
    { sleutel: 'beginselen', NL: 'Algemene rechtsbeginselen', FR: 'Principes généraux du droit',
      test: (l, w) => /^PGD\|/.test(w) || /rechtsbeginsel|legaliteitsbeginsel|beschikkingsbeginsel|internationaal gebruik/i.test(l) },
    { sleutel: 'fiscaal', NL: 'Fiscale wetboeken', FR: 'Codes fiscaux',
      test: (l) => /inkomstenbelast|toegevoegde waarde|registratie-, hypotheek|successierechten|diverse rechten en taksen|zegel/i.test(l) },
    { sleutel: 'grondwet', NL: 'Grondwet', FR: 'Constitution', test: (l) => /^grondwet( \d{4})?$/i.test(l) },
    { sleutel: 'types', NL: 'Algemene types (wet, KB, …) — datum nodig', FR: 'Types généraux (loi, AR, …) — date requise',
      test: (l) => JE.wetboeken.algemeneTypes.includes(JE.zonderAccenten(l)) },
    { sleutel: 'gewest', NL: 'Gewesten en gemeenschappen', FR: 'Régions et communautés',
      test: (l) => /vlaams|waals|brussel|decreet|ordonnantie|gemeenschap|gewest|executieve|b\.w\.reg|^huisvestingscode|frans decreet/i.test(l) },
    { sleutel: 'europees', NL: 'Europees en internationaal', FR: 'Européen et international',
      test: (l) => /\beu\b|eg\/eu|\beeg\b|egks|\bega\b|europe|verdrag|richtlijn|verordening eg|handvest|internationale overeenkomst|code marocain/i.test(l) },
    { sleutel: 'federaal', NL: 'Federale wetboeken en wetten', FR: 'Codes et lois fédéraux',
      test: (l) => /wetboek|^code|codex|gemeentewet|provinciewet|^wet .+|statuut/i.test(l) },
    { sleutel: 'overige', NL: 'Overige', FR: 'Autres', test: () => true },
  ],

  /** Volgorde van de groepen in de lijst (FUNCTIES.md, punt 117). Los van de herkenningsvolgorde hierboven. */
  volgorde: ['fiscaal', 'federaal', 'grondwet', 'types', 'gewest', 'europees', 'beginselen', 'overige'],

  /** Algemene types: een concrete norm vraagt de datum (en soms het volgnummer). Kleine letters. */
  algemeneTypes: [
    'wet', 'koninklijk besluit', 'koninklijk besluit met nummer', 'ministerieel besluit', 'ministerieel omzendbrief',
    'besluitwet', 'gecoordineerde wetten', 'collectieve arbeidsovereenkomst', 'collectieve arbeidsovereenkomst met nummer',
    'regentbesluit', 'samenwerkingsakkoord(nationale overeenkomst)', 'provinciaal reglement', 'provincieraadsbesluit',
  ],

  /** Oud en nieuw recht: voorstel om ook het andere wetboek mee te nemen (punt 122). */
  oudNieuw: [['oud Burgerlijk Wetboek', 'Burgerlijk Wetboek']],

  /**
   * Varianten van hetzelfde algemene rechtsbeginsel, samen te kiezen met één klik.
   * Exacte labels uit Juportal. VOORSTEL, NA TE KIJKEN door de gebruiker.
   * Labels die letterlijk hetzelfde zijn, worden altijd automatisch gebundeld.
   */
  beginselen: [
    { NL: 'Ongerechtvaardigde verrijking / verrijking zonder oorzaak', FR: 'Enrichissement sans cause', labels: [
      'Algemeen rechtsbeginsel van het verbod van ongerechtvaardigde verrijking', 'Algemeen rechtsbeginsel van het verbod op verrijking zonder oorzaak',
      'Algemeen rechtsbeginsel van de verrijking zonder oorzaak', 'Algemeen rechtsbeginsel van de ongerechtvaardigde verrijking'] },
    { NL: 'Rechtsmisbruik', FR: 'Abus de droit', labels: [
      'Algemeen rechtsbeginsel dat rechtsmisbruik verbiedt', 'Algemeen rechtsbeginsel betreffende het rechtsmisbruik',
      'Algemeen rechtsbeginsel volgens hetwelk niemand misbruik mag maken van zijn recht'] },
    { NL: 'Rechten van verdediging', FR: 'Droits de la défense', labels: [
      'Algemeen rechtsbeginsel inzake het recht van verdediging', 'Algemeen rechtsbeginsel tot eerbiediging van het recht van verdediging'] },
    { NL: 'Behoorlijk bestuur', FR: 'Bonne administration', labels: [
      'Algemene rechtsbeginselen van behoorlijk bestuur', 'Algemeen rechtsbeginsel van behoorlijk bestuur'] },
    { NL: 'Niet-terugwerkende kracht van de wet', FR: 'Non-rétroactivité de la loi', labels: [
      'Algemeen rechtsbeginsel dat de wetten geen terugwerkende kracht hebben', 'Algemeen rechtsbeginsel van de niet-retroactiviteit van de wet',
      'Algemeen rechtsbeginsel van de niet-terugwerkende kracht van de wetten'] },
    { NL: 'Autonomie van de procespartijen', FR: 'Autonomie des parties au procès', labels: [
      'Algemeen rechtsbeginsel van de autonomie der procespartijen', 'Algemeen rechtsbeginsel houdende de autonomie van de partijen in het burgerlijk geding',
      'Algemeen rechtsbeginsel inzake de autonomie van de procespartijen in het burgerlijk geding'] },
    { NL: 'Beschikkingsbeginsel', FR: 'Principe dispositif', labels: ['Algemeen rechtsbeginsel, beschikkingsbeginsel genaamd', 'Beschikkingsbeginsel'] },
    { NL: 'Voorrang van het internationaal recht', FR: 'Primauté du droit international', labels: [
      'Algemeen rechtsbeginsel inzake de primauteit van het internationaal recht op het nationaal recht',
      'Algemeen rechtsbeginsel inzake de voorrang van het internationaal recht op het nationaal recht'] },
  ],

  // ------------------------------------------------------------------ hulpfuncties

  /** Leesbaar label (tikfouten verbeterd). */
  leesbaar(label) {
    let l = label;
    for (const [re, goed] of JE.wetboeken.tikfouten) l = l.replace(re, goed);
    return l;
  },
  /** Gegevens uit de eigen tabel voor een Juportal-label. */
  info(label) {
    const n = JE.zonderAccenten(label);
    return JE.wetboeken.lijst.find((w) => JE.zonderAccenten(w.juportal) === n) || null;
  },
  /** Groep van een item ({waarde, tekst}). */
  groepVan(item) {
    let gedecodeerd = '';
    try { gedecodeerd = atob(item.waarde); } catch (e) { /* geen base64 */ }
    const l = JE.wetboeken.leesbaar(item.tekst);
    return JE.wetboeken.groepen.find((g) => g.test(l, gedecodeerd)).sleutel;
  },
  /** Heeft dit type een datum nodig om een concrete norm aan te duiden? */
  vraagtDatum(item) {
    const g = JE.wetboeken.groepVan(item);
    if (g === 'types' || g === 'europees') return true;
    if (g === 'gewest') return !/wetboek|codex|code/i.test(item.tekst);
    return false;
  },
  /** Heeft dit type (ook) een volgnummer nodig? */
  vraagtNummer(item) {
    return /met nummer|richtlijn|verordening/i.test(item.tekst);
  },
};
