// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — lettertypes voor de leesweergave (FUNCTIES.md, K 101).
 *
 * Meegeleverde lettertypes: alle onder de SIL Open Font License 1.1, ONGEWIJZIGD overgenomen
 * (niet omgezet of ingekort: zo blijven de voorbehouden namen ("Reserved Font Name") geldig).
 * Alleen de bestandsnaam werd vereenvoudigd. Licentietekst per lettertype: src/fonts/<map>/OFL.txt.
 * Bron, versie en controlesom: docs/it-dossier/sbom.md.
 *
 * Laden: pas wanneer de gebruiker het lettertype kiest (of de voorbeelden van een groep bekijkt).
 *  - Op de eigen pagina's van de extensie: rechtstreeks (font-src 'self').
 *  - Op Juportal (content script): de achtergrond leest het bestand en geeft de bytes door; zo zijn
 *    er geen "web_accessible_resources" nodig en kan Juportal de bestanden niet opvragen.
 * Systeemlettertypes worden alleen getoond als ze op de computer aanwezig zijn.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.lettertypes = (function () {
  const SCHREEF = 'Georgia, "Times New Roman", serif';
  const ZONDER = 'system-ui, "Segoe UI", Arial, sans-serif';

  /** groep: 'schreef' | 'zonder' | 'leesbaar'. gewicht: CSS font-weight (bereik bij variabele fonts). */
  const lijst = [
    // ---------------------------------------------------------------- met schreef
    { id: 'source-serif-4', naam: 'Source Serif 4', groep: 'schreef', terugval: SCHREEF, rfn: 'Source',
      bestanden: [{ pad: 'source-serif-4/SourceSerif4-VF.ttf', gewicht: '200 900', stijl: 'normal' }, { pad: 'source-serif-4/SourceSerif4-Italic-VF.ttf', gewicht: '200 900', stijl: 'italic' }] },
    { id: 'literata', naam: 'Literata', groep: 'schreef', terugval: SCHREEF, rfn: '',
      bestanden: [{ pad: 'literata/Literata-VF.ttf', gewicht: '200 900', stijl: 'normal' }, { pad: 'literata/Literata-Italic-VF.ttf', gewicht: '200 900', stijl: 'italic' }] },
    { id: 'merriweather', naam: 'Merriweather', groep: 'schreef', terugval: SCHREEF, rfn: 'Merriweather',
      bestanden: [{ pad: 'merriweather/Merriweather-VF.ttf', gewicht: '300 900', stijl: 'normal' }, { pad: 'merriweather/Merriweather-Italic-VF.ttf', gewicht: '300 900', stijl: 'italic' }] },
    { id: 'eb-garamond', naam: 'EB Garamond', groep: 'schreef', terugval: SCHREEF, rfn: '',
      bestanden: [{ pad: 'eb-garamond/EBGaramond-VF.ttf', gewicht: '400 800', stijl: 'normal' }, { pad: 'eb-garamond/EBGaramond-Italic-VF.ttf', gewicht: '400 800', stijl: 'italic' }] },
    { id: 'libre-baskerville', naam: 'Libre Baskerville', groep: 'schreef', terugval: SCHREEF, rfn: 'Libre Baskerville',
      bestanden: [{ pad: 'libre-baskerville/LibreBaskerville-VF.ttf', gewicht: '400 700', stijl: 'normal' }, { pad: 'libre-baskerville/LibreBaskerville-Italic-VF.ttf', gewicht: '400 700', stijl: 'italic' }] },
    // ---------------------------------------------------------------- zonder schreef
    { id: 'inter', naam: 'Inter', groep: 'zonder', terugval: ZONDER, rfn: '',
      bestanden: [{ pad: 'inter/Inter-VF.ttf', gewicht: '100 900', stijl: 'normal' }, { pad: 'inter/Inter-Italic-VF.ttf', gewicht: '100 900', stijl: 'italic' }] },
    { id: 'source-sans-3', naam: 'Source Sans 3', groep: 'zonder', terugval: ZONDER, rfn: 'Source',
      bestanden: [{ pad: 'source-sans-3/SourceSans3-VF.ttf', gewicht: '200 900', stijl: 'normal' }, { pad: 'source-sans-3/SourceSans3-Italic-VF.ttf', gewicht: '200 900', stijl: 'italic' }] },
    { id: 'ibm-plex-sans', naam: 'IBM Plex Sans', groep: 'zonder', terugval: ZONDER, rfn: 'Plex',
      bestanden: [{ pad: 'ibm-plex-sans/IBMPlexSans-VF.ttf', gewicht: '100 700', stijl: 'normal' }, { pad: 'ibm-plex-sans/IBMPlexSans-Italic-VF.ttf', gewicht: '100 700', stijl: 'italic' }] },
    // ---------------------------------------------------------------- extra leesbaar
    { id: 'atkinson-hyperlegible', naam: 'Atkinson Hyperlegible', groep: 'leesbaar', terugval: 'Verdana, ' + ZONDER, rfn: '',
      bestanden: [
        { pad: 'atkinson-hyperlegible/AtkinsonHyperlegible-Regular.ttf', gewicht: '400', stijl: 'normal' },
        { pad: 'atkinson-hyperlegible/AtkinsonHyperlegible-Italic.ttf', gewicht: '400', stijl: 'italic' },
        { pad: 'atkinson-hyperlegible/AtkinsonHyperlegible-Bold.ttf', gewicht: '700', stijl: 'normal' },
        { pad: 'atkinson-hyperlegible/AtkinsonHyperlegible-BoldItalic.ttf', gewicht: '700', stijl: 'italic' }] },
    { id: 'lexend', naam: 'Lexend', groep: 'leesbaar', terugval: 'Verdana, ' + ZONDER, rfn: 'RevReading Lexend',
      bestanden: [{ pad: 'lexend/Lexend-VF.ttf', gewicht: '100 900', stijl: 'normal' }] },
    { id: 'opendyslexic', naam: 'OpenDyslexic', groep: 'leesbaar', terugval: 'Verdana, ' + ZONDER, rfn: 'OpenDyslexic',
      bestanden: [
        { pad: 'opendyslexic/OpenDyslexic-Regular.woff2', gewicht: '400', stijl: 'normal' },
        { pad: 'opendyslexic/OpenDyslexic-Italic.woff2', gewicht: '400', stijl: 'italic' },
        { pad: 'opendyslexic/OpenDyslexic-Bold.woff2', gewicht: '700', stijl: 'normal' },
        { pad: 'opendyslexic/OpenDyslexic-BoldItalic.woff2', gewicht: '700', stijl: 'italic' }] },
    // ---------------------------------------------------------------- systeemlettertypes (alleen als aanwezig)
    { id: 'sys-cambria', naam: 'Cambria', groep: 'schreef', systeem: true, terugval: SCHREEF },
    { id: 'sys-georgia', naam: 'Georgia', groep: 'schreef', systeem: true, terugval: SCHREEF },
    { id: 'sys-times', naam: 'Times New Roman', groep: 'schreef', systeem: true, terugval: SCHREEF },
    { id: 'sys-calibri', naam: 'Calibri', groep: 'zonder', systeem: true, terugval: ZONDER },
    { id: 'sys-arial', naam: 'Arial', groep: 'zonder', systeem: true, terugval: ZONDER },
  ];
  const groepen = ['schreef', 'zonder', 'leesbaar'];
  // Standaard een systeemlettertype: dan hoeft er niets geladen te worden.
  const STANDAARD = 'sys-georgia';
  /** Oude instellingen (vóór 0.4.0): 'serif' / 'sans' / 'leesbaar'. */
  const OUD = { serif: 'sys-georgia', sans: 'inter', leesbaar: 'atkinson-hyperlegible' };

  function zoek(id) {
    const echt = OUD[id] || id;
    return lijst.find((x) => x.id === echt) || null;
  }
  /** Naam van de familie in CSS: eigen naam voor meegeleverde lettertypes (geen botsing met geïnstalleerde). */
  function familie(lt) { return lt.systeem ? lt.naam : `MJGA ${lt.naam}`; }
  /** Volledige CSS font-family met terugval. */
  function stapel(id) {
    const lt = zoek(id) || zoek(STANDAARD);
    return `"${familie(lt)}", ${lt.terugval}`;
  }

  // ---------------------------------------------------------------- systeemlettertypes herkennen
  let canvas = null;
  /**
   * Is een systeemlettertype aanwezig? Breedte van een proeftekst meten met het lettertype en
   * met een algemene terugval; verschilt de breedte, dan is het lettertype er.
   */
  function aanwezig(naam) {
    try {
      canvas = canvas || document.createElement('canvas');
      const c = canvas.getContext('2d');
      const proef = 'mmmmmmmmmmlli WwQq 0123456789 Ééè';
      return ['monospace', 'serif', 'sans-serif'].some((basis) => {
        c.font = `32px ${basis}`;
        const b = c.measureText(proef).width;
        c.font = `32px "${naam}", ${basis}`;
        return Math.abs(c.measureText(proef).width - b) > 0.5;
      });
    } catch (e) { return false; }
  }
  /** De keuzelijst: meegeleverde lettertypes + aanwezige systeemlettertypes, per groep. */
  function keuzes() {
    return groepen.map((g) => ({ groep: g, items: lijst.filter((x) => x.groep === g && (!x.systeem || aanwezig(x.naam))) }));
  }

  // ---------------------------------------------------------------- laden (pas bij keuze)
  const geladen = new Map(); // id → Promise
  const opEigenPagina = () => /^(chrome|moz|safari-web)-extension:$/.test(globalThis.location ? location.protocol : '');

  function base64NaarBytes(b64) {
    const s = atob(b64);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }

  /** Lettertype laden en aan het document toevoegen. Systeemlettertypes: niets te laden. */
  function laad(id) {
    const lt = zoek(id);
    if (!lt || lt.systeem || !globalThis.FontFace || !globalThis.document) return Promise.resolve(!!lt);
    if (geladen.has(lt.id)) return geladen.get(lt.id);
    const p = (async () => {
      let bronnen;
      if (opEigenPagina()) {
        bronnen = lt.bestanden.map((b) => ({ ...b, bron: `url("${JE.api.runtime.getURL('src/fonts/' + b.pad)}")` }));
      } else {
        const r = await JE.api.runtime.sendMessage({ type: 'je:lettertype', id: lt.id });
        if (!r || !Array.isArray(r.bestanden)) throw new Error('lettertype niet ontvangen');
        bronnen = r.bestanden.map((b) => ({ gewicht: b.gewicht, stijl: b.stijl, bron: base64NaarBytes(b.b64) }));
      }
      for (const b of bronnen) {
        const ff = new FontFace(familie(lt), b.bron, { weight: b.gewicht, style: b.stijl, display: 'swap' });
        await ff.load();
        document.fonts.add(ff);
      }
      return true;
    })();
    p.catch(() => geladen.delete(lt.id));
    geladen.set(lt.id, p);
    return p;
  }

  return { lijst, groepen, STANDAARD, zoek, familie, stapel, aanwezig, keuzes, laad };
})();
