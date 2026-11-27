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

  return { kamerStuk, hvj, ehrm };
})();
