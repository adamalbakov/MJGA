/*
 * Juportal enhanced — afkortingen van wetboeken → type "wettelijke bepaling" in Juportal.
 *
 * BRON van de doelnamen: de keuzelijst "Wettelijke bepaling" (COMBOBASELEGALE[]) van
 * het Juportal-zoekformulier, zoals vastgesteld op 26-11-2026. De naam moet letterlijk
 * overeenkomen met een optie in die lijst; anders wordt het type niet ingevuld.
 *
 * STATUS: NA TE KIJKEN door de gebruiker. De afkortingen zijn gangbare schrijfwijzen in
 * NL en FR; controleer ze en vul aan via de instellingen (later) of in dit bestand.
 *
 * Opgelet (vastgesteld in de Juportal-lijst): het WIB 92 staat er als "Wetboek van
 * Inkomstenbelastingen" zonder jaartal; het Wetboek van vennootschappen en verenigingen
 * (WVV) en de Vlaamse Codex Fiscaliteit staan er NIET als apart type in.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.wetboeken = {
  bron: 'Juportal, keuzelijst "Wettelijke bepaling" (26-11-2026)',
  status: 'na te kijken',
  lijst: [
    { juportal: 'Gerechtelijk Wetboek', afkortingen: ['Ger.W.', 'Ger. W.', 'Ger.Wb.', 'C.jud.', 'C. jud.', 'Gerechtelijk Wetboek', 'Code judiciaire'] },
    { juportal: 'Wetboek van Inkomstenbelastingen', afkortingen: ['WIB 92', 'WIB 1992', 'WIB92', 'WIB', 'W.I.B.', 'CIR 92', 'CIR 1992', 'CIR', 'Wetboek van de inkomstenbelastingen 1992', 'Code des impôts sur les revenus 1992'] },
    { juportal: 'Wetboek van de belasting over de toegevoegde waarde', afkortingen: ['W.BTW', 'WBTW', 'Btw-Wetboek', 'BTW-Wetboek', 'W. BTW', 'C.TVA', 'CTVA', 'Code TVA'] },
    { juportal: 'Wetboek der registratie-, hypotheek- en griffierechten', afkortingen: ['W.Reg.', 'W. Reg.', 'W.Registratie', 'C.enr.', 'C. enr.', 'Code des droits d\'enregistrement'] },
    { juportal: 'Wetboek der successierechten', afkortingen: ['W.Succ.', 'W. Succ.', 'C.succ.', 'C. succ.', 'Code des droits de succession'] },
    { juportal: 'Wetboek diverse rechten en taksen', afkortingen: ['WDRT', 'W.Div.R.', 'W.D.R.T.', 'CDTD', 'Code des droits et taxes divers'] },
    { juportal: 'Wetboek der met het zegel gelijkgestelde taksen', afkortingen: ['W.Taks.', 'W.Zegeltaksen', 'C.taxes ass.timbre'] },
    { juportal: 'Wetboek der zegelrechten', afkortingen: ['W.Zegel', 'C.timbre'] },
    { juportal: 'Wetboek van economisch recht', afkortingen: ['WER', 'W.E.R.', 'CDE', 'C.D.E.', 'Code de droit économique'] },
    { juportal: 'Wetboek van Vennootschappen', afkortingen: ['W.Venn.', 'W. Venn.', 'W.Vennootschappen', 'C.soc.', 'C. soc.'] },
    { juportal: 'Wetboek van Koophandel', afkortingen: ['W.Kh.', 'W. Kh.', 'C.comm.', 'C. comm.'] },
    { juportal: 'Burgerlijk Wetboek', afkortingen: ['BW', 'B.W.', 'nieuw BW', 'C.civ.', 'Code civil'] },
    { juportal: 'oud Burgerlijk Wetboek', afkortingen: ['oud BW', 'oud B.W.', 'O.BW', 'oBW', 'anc. C.civ.', 'ancien Code civil'] },
    { juportal: 'Strafwetboek 1867', afkortingen: ['Sw.', 'Sw', 'Strafwetboek', 'C.pén.', 'C. pén.', 'Code pénal'] },
    { juportal: 'Strafwetboek 2024', afkortingen: ['nieuw Sw.', 'Sw. 2024', 'Strafwetboek 2024', 'nouveau C.pén.'] },
    { juportal: 'Wetboek van Strafvordering', afkortingen: ['Sv.', 'Sv', 'Wb.Sv.', 'C.i.cr.', 'C.I.cr.', 'Code d\'instruction criminelle'] },
    { juportal: 'Voorafgaande titel van het wetboek van Strafvordering', afkortingen: ['V.T.Sv.', 'VTSv', 'V.T.Sv', 'T.P.C.p.p.'] },
    { juportal: 'Sociaal Strafwetboek', afkortingen: ['Soc.Sw.', 'Soc. Sw.', 'C.p.s.', 'Code pénal social'] },
    { juportal: 'Grondwet 1994', afkortingen: ['Gw.', 'Gw', 'Grondwet', 'Const.', 'Constitution'] },
    { juportal: 'Gemeentewet', afkortingen: ['Gemeentewet', 'Gemw.', 'N.Gem.W.', 'Loi communale'] },
    { juportal: 'Provinciewet', afkortingen: ['Provinciewet', 'Prov.W.', 'Loi provinciale'] },
    { juportal: 'Vlaamse codex ruimtelijke ordening', afkortingen: ['VCRO', 'Vlaamse Codex Ruimtelijke Ordening'] },
  ],
};
