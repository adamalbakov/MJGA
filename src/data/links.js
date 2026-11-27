// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — gewone links naar andere openbare bronnen (R 17), voor verwijzingen in de tekst van een
 * beslissing. ALLEEN LINKS: de extensie haalt hier niets op (geen netwerkverkeer, geen recht
 * nodig); de browser opent de link pas als de gebruiker erop klikt, in een nieuw tabblad.
 *
 * Twee soorten (R 17: "nooit een gok"):
 *   rechtstreeks — het adres is vastgesteld en wijst naar precies dat document;
 *   zoeklink     — het adres opent een zoek- of lijstpagina van de bron met het nummer; de
 *                  gebruiker kiest zelf het juiste document.
 *
 * Bronnen en vaststelling:
 *   Kamer (parlementaire stukken): https://www.dekamer.be/FLWB/PDF/<zittingsperiode>/<nr>/<zp>K<nr 4 cijfers><stuk 3 cijfers>.pdf
 *     — vastgesteld 27-11-2026 (bv. /FLWB/PDF/54/2864/54K2864001.pdf). Rechtstreeks, alleen voor
 *     documentnummers van 4 cijfers (voor kortere nummers is de mapnaam niet vastgesteld).
 *   Hof van Justitie: https://curia.europa.eu/juris/liste.jsf?num=C-<nr>/<jj> — lijst van de zaak
 *     (arrest, conclusie, beschikkingen). Zoeklink.
 *   EHRM (HUDOC): het rechtstreekse adres (itemid) is niet af te leiden uit het verzoeknummer; daarom de
 *     zoekpagina met het verzoeknummer. Zoeklink.
 *   Fisconetplus (FOD Financiën, R 10): https://www.minfin.fgov.be/myminfin-web/pages/public/fisconet/search/<nl|fr>/<zoekterm>
 *     — vastgesteld 26-11-2026 (CLAUDE.md, sectie Fisconetplus). Zoeklink; aanhalingstekens en komma
 *     samen geven een foutpagina, dus zonder aanhalingstekens. De juiste versie (aanslagjaar) kiest de
 *     gebruiker op Fisconetplus zelf (de titelopbouw per versie is niet voor alle wetboeken nagegaan).
 *   KU Leuven, tijdschriftarchieven (R 18): https://bib.kuleuven.be/rbib/collectie/archieven/<map> —
 *     mappen overgenomen van de overzichtspagina (zie src/data/rechtsleer.js). Archiefpagina van het tijdschrift.
 * Dit is het enige bestand met adressen van andere servers; tools/controle.ps1 controleert dat.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.links = (function () {
  /** Parlementair stuk van de Kamer: zittingsperiode (2 cijfers), documentnummer, stuknummer. */
  function kamerStuk(zp, nr, stuk) {
    const z = String(zp).padStart(2, '0');
    if (!/^\d{2}$/.test(z) || Number(z) < 48 || Number(z) > 60) return null; // vanaf de 48e zittingsperiode (1991)
    // Alleen documentnummers van 4 cijfers: voor kortere nummers is de mapnaam niet vastgesteld.
    const n = String(nr);
    if (!/^[1-9]\d{3}$/.test(n)) return null;
    const s = String(stuk).padStart(3, '0');
    if (!/^\d{3}$/.test(s)) return null;
    return { url: `https://www.dekamer.be/FLWB/PDF/${z}/${n}/${z}K${n}${s}.pdf`, soort: 'rechtstreeks' };
  }

  /** Zaak bij het Hof van Justitie of het Gerecht (C-123/45, T-12/03). */
  function hvj(zaak) {
    const m = /^([CT])-(\d{1,4})\/(\d{2})$/.exec(zaak);
    if (!m) return null;
    return { url: `https://curia.europa.eu/juris/liste.jsf?num=${m[1]}-${m[2]}/${m[3]}`, soort: 'zoeklink' };
  }

  /** Verzoekschrift bij het EHRM (12345/67). */
  function ehrm(nr) {
    if (!/^\d{1,6}\/\d{2}$/.test(nr)) return null;
    return { url: `https://hudoc.echr.coe.int/eng#{"appno":["${nr}"]}`, soort: 'zoeklink' };
  }

  /** Fiscale wetboeken (Juportal-label) → korte naam zoals in Fisconetplus-titels (NL/FR). */
  const FISCAAL = {
    'Wetboek van Inkomstenbelastingen': { NL: 'WIB 92', FR: 'CIR 92' },
    'Wetboek van de belasting over de toegevoegde waarde': { NL: 'W.BTW', FR: 'C.TVA' },
    'Wetboek der registratie-, hypotheek- en griffierechten': { NL: 'W.Reg.', FR: 'C.enr.' },
    'Wetboek der successierechten': { NL: 'W.Succ.', FR: 'C.succ.' },
    'Wetboek diverse rechten en taksen': { NL: 'WDRT', FR: 'CDTD' },
  };
  /** Zoeklinks naar Fisconetplus voor een fiscaal artikel: artikel en administratieve commentaar. */
  function fisconet(artnr, wetLabel, taal) {
    const w = FISCAAL[wetLabel];
    const nr = String(artnr || '').replace(/\s+/g, ' ').trim();
    if (!w || !/^[0-9][0-9a-z/.:]*(?: ?[a-z]+)?$/i.test(nr)) return null;
    const tl = taal === 'FR' ? 'fr' : 'nl';
    const kort = w[taal === 'FR' ? 'FR' : 'NL'];
    const zoek = (term) => `https://www.minfin.fgov.be/myminfin-web/pages/public/fisconet/search/${tl}/${encodeURIComponent(term.replace(/"/g, ''))}`;
    return {
      artikel: { url: zoek(tl === 'fr' ? `Article ${nr} ${kort}` : `Artikel ${nr} ${kort}`), soort: 'zoeklink' },
      commentaar: { url: zoek(tl === 'fr' ? `Commentaire article ${nr} ${kort}` : `Commentaar van artikel ${nr}, ${kort}`), soort: 'zoeklink' },
    };
  }

  /** Zoekpagina van Fisconetplus met vrije zoektermen (H 79); zonder aanhalingstekens (zie boven). */
  function fisconetZoek(termen, taal) {
    const term = String(termen || '').replace(/"/g, '').replace(/[+<>~()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!term) return null;
    return { url: `https://www.minfin.fgov.be/myminfin-web/pages/public/fisconet/search/${taal === 'FR' ? 'fr' : 'nl'}/${encodeURIComponent(term)}`, soort: 'zoeklink' };
  }

  /** Archiefpagina van een tijdschrift bij de Rechtsbibliotheek KU Leuven (R 18, zie rechtsleer.js). */
  function kuleuvenArchief(map) {
    if (!/^[a-z0-9-]{2,40}$/.test(map || '')) return null;
    return { url: `https://bib.kuleuven.be/rbib/collectie/archieven/${map}`, soort: 'zoeklink' };
  }

  return { kamerStuk, hvj, ehrm, fisconet, fisconetZoek, FISCAAL, kuleuvenArchief };
})();
