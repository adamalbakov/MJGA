// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — één beslissing ophalen van Juportal (vanuit een extensiepagina), alleen na een klik van
 * de gebruiker (bibliotheek, download van een selectie). Regel 3: altijd eerst de tijdelijke
 * opslag; anders één verzoek. Wie er meerdere na elkaar ophaalt, gebruikt JE.ophalen.reeks (pauze
 * tussen de verzoeken, annuleren mogelijk, maximum per keer).
 *
 * De pagina van Juportal is onbetrouwbare invoer: DOMParser maakt een inert document (scripts
 * worden niet uitgevoerd); bewaard wordt alleen de gelezen structuur (geen HTML).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.ophalen = (function () {
  const ECLI_RE = /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/;
  const DAG = 24 * 3600 * 1000;
  const PAUZE_MS = 1500; // tussen twee verzoeken naar Juportal
  const MAX_STANDAARD = 50;

  /** GwH zonder rolnummer: arrestnummer uit het ECLI (ARR.114 → 114/2025; vastgesteld 27-11-2026). */
  function rolnummerUitEcli(ecli) {
    const m = /^ECLI:BE:GHCC:(\d{4}):ARR\.0*(\d{1,4})$/.exec(ecli || '');
    return m ? `${m[2]}/${m[1]}` : '';
  }

  /** Beslissing (structuur) uit de tijdelijke opslag of van Juportal. */
  async function beslissing(ecli, taal, opties) {
    const o = opties || {};
    if (!ECLI_RE.test(ecli || '')) throw new Error('ECLI');
    const tl = ['NL', 'FR', 'DE'].includes(taal) ? taal : 'NL';
    const sleutel = `besl:${ecli}:${tl}`;
    const c = await JE.opslag.cacheLees(sleutel).catch(() => null);
    if (c && c.data && Array.isArray(c.data.blokken)) return { ...c.data, uitCache: true };
    const url = JE.juportal.beslissingUrl(ecli, tl);
    const r = await fetch(url, { credentials: 'include', signal: o.signaal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const meta = JE.juportal.leesBeslissing(doc);
    let tekst = null;
    try { tekst = JE.juportal.leesTekst(doc); } catch (e) { tekst = null; }
    const v = {
      ecli: ECLI_RE.test(meta.ecli || '') ? meta.ecli : ecli, taal: tl, url,
      rechtscollege: meta.rechtscollege || '', hofCode: meta.hofCode || '', type: meta.type || '',
      datum: meta.datum || '', datumTekst: meta.datumTekst || '',
      rolnummer: meta.rolnummer || rolnummerUitEcli(meta.ecli || ecli),
      rechtsgebied: meta.rechtsgebied || '', zaak: meta.zaak || '',
      pdf: JE.juportal.veiligeUrl(meta.pdf || '') || '',
      blokken: tekst ? tekst.blokken.map((b) => ({ soort: b.soort, tekst: b.tekst, inhoud: b.inhoud })) : [],
      noten: (tekst && tekst.noten) || {},
      gerelateerd: { citeert: ((meta.gerelateerd && meta.gerelateerd.citeert) || []).slice(0, 300), geciteerdDoor: ((meta.gerelateerd && meta.gerelateerd.geciteerdDoor) || []).slice(0, 300) },
    };
    await JE.opslag.cacheSchrijf(sleutel, v, 7 * DAG).catch(() => {});
    return v;
  }

  /** Officiële pdf van Juportal (alleen als die bestaat); anders null. Niet gecachet (te groot). */
  async function pdf(item, signaal) {
    const url = JE.juportal.veiligeUrl(item.pdf || '') || (item.hofCode === 'CASS' ? JE.juportal.pdfUrl(item.ecli, item.taal) : '');
    if (!url) return null;
    const r = await fetch(url, { credentials: 'include', signal: signaal });
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    // Echte pdf? (begint met "%PDF")
    return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 ? bytes : null;
  }

  const wacht = (ms, signaal) => new Promise((ok, nok) => {
    const id = setTimeout(ok, ms);
    if (signaal) signaal.addEventListener('abort', () => { clearTimeout(id); nok(new DOMException('geannuleerd', 'AbortError')); }, { once: true });
  });

  /**
   * Meerdere beslissingen na elkaar (L 111): één voor één, pauze tussen verzoeken naar Juportal
   * (niet na een treffer in de tijdelijke opslag), voortgang, annuleren, fouten overslaan.
   * doe(item) geeft { uitCache } terug. Resultaat: { gelukt: [...], mislukt: [{ item, fout }] }.
   */
  async function reeks(items, doe, opties) {
    const o = opties || {};
    const gelukt = []; const mislukt = [];
    let vorigeVanJuportal = false;
    for (let i = 0; i < items.length; i++) {
      if (o.signaal && o.signaal.aborted) break;
      if (o.voortgang) o.voortgang(i, items.length, items[i]);
      try {
        if (vorigeVanJuportal) await wacht(PAUZE_MS, o.signaal);
        const uit = await doe(items[i]);
        vorigeVanJuportal = !(uit && uit.uitCache);
        gelukt.push({ item: items[i], uit });
      } catch (e) {
        if (e && e.name === 'AbortError') break;
        vorigeVanJuportal = true;
        mislukt.push({ item: items[i], fout: String((e && e.message) || e).slice(0, 200) });
      }
    }
    if (o.voortgang) o.voortgang(items.length, items.length, null);
    return { gelukt, mislukt, geannuleerd: !!(o.signaal && o.signaal.aborted) };
  }

  /** Platte tekst van een opgehaalde beslissing (voor zoeken in de bibliotheek, export). */
  function platteTekst(v) {
    return (v.blokken || []).map((b) => b.tekst || JE.inhoudTekst(b.inhoud)).join('\n\n');
  }

  return { ECLI_RE, PAUZE_MS, MAX_STANDAARD, rolnummerUitEcli, beslissing, pdf, reeks, platteTekst };
})();
