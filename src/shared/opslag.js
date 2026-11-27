// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — lokale opslag
 * Alles blijft in de browser (chrome.storage.local). Geen externe servers.
 *
 * Sleutels:
 *   instellingen          — instellingen van de gebruiker
 *   lijsten               — keuzelijsten van het Juportal-formulier (cache, 7 dagen)
 *   geschiedenis          — laatste zoekopdrachten (max. 50)
 *   bewaard               — bewaarde zoekopdrachten
 *   cache:<sleutel>       — tijdelijke opslag: resultaten, conclusies, taalversies, leesplaats
 *   bewaardeBeslissingen  — bewaarde beslissingen (alleen gegevens om ze terug te vinden)
 *   leesLater             — lijst "Lees later"
 *   markeringen           — markeringen en notities per ECLI (zie markeringen.js)
 *
 * Privacy (CLAUDE.md, regels 11 en 19): nooit storage.sync. Tijdelijke opslag en
 * zoekgeschiedenis worden automatisch gewist na de ingestelde termijn (standaard 30 dagen).
 * 'Alle gegevens wissen' maakt de volledige lokale opslag van de extensie leeg.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.opslag = (function () {
  const opslag = () => JE.api.storage.local;

  const STANDAARD_INSTELLINGEN = {
    taal: 'NL', // taal van de interface: 'NL' of 'FR'
    thema: 'systeem', // 'systeem', 'licht' of 'donker'
    rondleidingGezien: false,
    citeerSjabloon: '{rechtscollege} {datum}, {rolnummer}.',
    citeerTaal: 'NL', // taal van de referenties: 'NL' ("Cass. 5 juni 2020, …") of 'FR' ("Cass., 5 juin 2020, …") (R 13)
    afkortingen: {}, // eigen afkortingen van rechtscolleges: { "Hof van beroep van Gent": "Gent" }
    favorieteRechtscolleges: ['1'], // waarden uit de Juportal-lijst; '1' = Hof van Cassatie
    verborgenRechtscolleges: [], // namen zoals in de resultaten, bv. "Raad van State"
    favorieteWetten: null, // Juportal-labels bovenaan "Wetboek of wet"; null = JE.wetboeken.favorietenStandaard
    standaardZoekopdracht: null, // null = JE.zoekvraag.leeg()
    cacheDagen: 30, // tijdelijke opslag en zoekgeschiedenis automatisch wissen na zoveel dagen
    geschiedenisBijhouden: false, // laatste zoekopdrachten lokaal bijhouden: standaard UIT (review BR-07)
    fisconetLinks: false, // links naar Fisconetplus bij fiscale artikels (R 10): standaard uit
    citeerConclusie: true, // "concl. adv.-gen. …" toevoegen als er een gepubliceerde conclusie is
    linkTaal: 'origineel', // taal van links naar Juportal: 'origineel', 'NL' of 'FR'
    fichesWeergave: 'alle', // fiches in de zoekresultaten: 'alle', 'eerste' of 'ingeklapt'
    herstijlen: true, // beslissingen standaard in de leesweergave tonen
    meldingGeenVertaling: true, // melding bovenaan als Juportal geen vertaling heeft (B 147)
    samenScrollen: true, // tweetalige weergave: alinea's uitgelijnd en samen scrollen (B 51)
    lezen: {
      letter: 'sys-georgia', // id uit src/data/lettertypes.js (K 101)
      grootte: 18, // px
      regel: 1.6,
      breedte: 72, // tekens per regel (ch); 0 = volledige breedte (R 5)
      margeLinks: 2, margeRechts: 2, // marges van het blad in rem (R 5)
      alineaRuimte: 0.65, // ruimte tussen alinea's in em (R 5)
      uitlijning: 'left', // 'left' of 'justify'
      thema: 'licht', // 'licht', 'sepia' of 'donker'
      noten: 'naast', // 'naast' of 'onderaan'
      autoMarkeringen: true,
      printMarkeringen: true, // markeringen meedrukken (R 21)
      citaten: 'cursief', // citaten: 'cursief', 'kleur' (cursief met lichte kleur) of 'uit' (R 7) // kernoverwegingen bij Cassatie markeren
    },
    notitiesAan: true, // notitie per markering (R 3); uitschakelbaar door de gebruiker en door beleid
    markeerBetekenissen: {}, // eigen betekenis per kleur, bv. { geel: 'Kernoverweging' }; leeg = standaardtekst
    aiKopieren: false, // "Kopieer voor AI": standaard UIT (beveiligingsregel 12)
    aiOpdrachten: [
      'Vat samen: feiten, vraagstelling, beoordeling, beslissing.',
      'Welk aanslagjaar en welke wetsartikelen worden toegepast?',
      'Geef de kernoverweging letterlijk weer.',
      'Vertaal deze Franse passage naar het Nederlands.',
    ],
  };

  async function lees(sleutel, standaard) {
    const r = await opslag().get(sleutel);
    return r[sleutel] === undefined ? standaard : r[sleutel];
  }
  async function schrijf(sleutel, waarde) {
    await opslag().set({ [sleutel]: waarde });
  }

  /**
   * Beheerinstellingen van de IT-dienst (managed storage, zie beleid-schema.json).
   * Zonder beleid: alles toegestaan (de functies zelf hebben hun eigen, voorzichtige standaard).
   * Wat de IT-dienst vastlegt, kan de gebruiker niet wijzigen.
   * Bewuste keuze (review BR-05): kan het beleid niet gelezen worden, dan gelden de gewone
   * standaarden ("fail-open"). Die zijn zelf al voorzichtig: AI-kopie staat standaard uit.
   * Een IT-dienst die zekerheid wil, gebruikt de organisatieversie waarin AI volledig ontbreekt.
   */
  const STANDAARD_BELEID = { aiToegestaan: true, notitiesToegestaan: true, extraBronnenToegestaan: true, exportToegestaan: true };

  async function beleid() {
    const uit = { ...STANDAARD_BELEID, vastgelegd: [] };
    try {
      if (JE.api.storage.managed) {
        const b = await JE.api.storage.managed.get(null);
        for (const k of Object.keys(STANDAARD_BELEID)) {
          if (typeof b[k] === 'boolean') { uit[k] = b[k]; uit.vastgelegd.push(k); }
        }
      }
    } catch (e) { /* geen beleid ingesteld */ }
    return uit;
  }

  async function instellingen() {
    const eigen = await lees('instellingen', {});
    const b = await beleid();
    const inst = { ...STANDAARD_INSTELLINGEN, ...eigen, lezen: { ...STANDAARD_INSTELLINGEN.lezen, ...(eigen.lezen || {}) }, beleid: b };
    // Beleid gaat voor op de eigen keuze van de gebruiker.
    if (!b.aiToegestaan) inst.aiKopieren = false;
    if (!b.notitiesToegestaan) inst.notitiesAan = false;
    if (JE.citaat && JE.citaat.zetTaal) JE.citaat.zetTaal(inst.citeerTaal);
    return inst;
  }
  async function bewaarInstellingen(deel) {
    const huidig = await lees('instellingen', {});
    const schoon = { ...deel };
    delete schoon.beleid; // het beleid komt altijd uit managed storage, nooit uit de eigen opslag
    await schrijf('instellingen', { ...huidig, ...schoon });
  }

  // ------------------------------------------------------------ cache

  const MAX_CACHE = 40;

  async function cacheLees(sleutel) {
    const item = await lees('cache:' + sleutel, null);
    if (!item) return null;
    if (Date.now() - item.tijd > item.ttl) {
      await opslag().remove('cache:' + sleutel);
      return null;
    }
    return item;
  }

  /** Bewaartermijn in ms volgens de instellingen (1 tot 365 dagen). */
  async function termijnMs() {
    const i = await lees('instellingen', {});
    const dagen = Math.max(1, Math.min(365, Number(i.cacheDagen) || STANDAARD_INSTELLINGEN.cacheDagen));
    return dagen * 24 * 3600 * 1000;
  }

  /** In een incognitovenster niets blijvend bewaren (review BR-07). */
  const incognito = () => !!(JE.api.extension && JE.api.extension.inIncognitoContext);
  const MAX_CACHE_BYTES = 1500000; // ±1,5 MB per item; grotere items worden niet bewaard (review BR-08)

  async function cacheSchrijf(sleutel, data, ttlMs) {
    if (incognito()) return;
    let grootte = 0;
    try { grootte = JSON.stringify(data).length; } catch (e) { return; }
    if (grootte > MAX_CACHE_BYTES) return;
    const max = await termijnMs();
    await schrijf('cache:' + sleutel, { tijd: Date.now(), ttl: Math.min(ttlMs || max, max), data });
    // Opruimen: verlopen of te veel items.
    const alles = await opslag().get(null);
    const items = Object.entries(alles).filter(([k]) => k.startsWith('cache:'))
      .map(([k, v]) => ({ k, tijd: v.tijd, verlopen: Date.now() - v.tijd > v.ttl }))
      .sort((a, b) => b.tijd - a.tijd);
    const weg = items.filter((x, i) => x.verlopen || i >= MAX_CACHE).map((x) => x.k);
    if (weg.length) await opslag().remove(weg);
  }

  async function cacheWissen() {
    const alles = await opslag().get(null);
    await opslag().remove(Object.keys(alles).filter((k) => k.startsWith('cache:') || k === 'lijsten'));
  }

  // ------------------------------------------------------------ geschiedenis en bewaarde zoekopdrachten

  /**
   * Automatisch opruimen: verlopen tijdelijke opslag en te oude zoekgeschiedenis wissen.
   * Wordt aangeroepen bij het openen van het zoekscherm, een beslissing en bij het starten.
   */
  async function opruimen() {
    const nu = Date.now();
    const max = await termijnMs();
    const alles = await opslag().get(null);
    const weg = Object.entries(alles).filter(([k, v]) => k.startsWith('cache:') && (!v || !v.tijd || nu - v.tijd > Math.min(v.ttl || max, max))).map(([k]) => k);
    if (alles.lijsten && nu - (alles.lijsten.tijd || 0) > max) weg.push('lijsten');
    if (weg.length) await opslag().remove(weg);
    if (Array.isArray(alles.geschiedenis)) {
      const i = alles.instellingen || {};
      const bijhouden = i.geschiedenisBijhouden === true;
      const nieuw = bijhouden ? alles.geschiedenis.filter((g) => g && nu - g.tijd <= max) : [];
      if (nieuw.length !== alles.geschiedenis.length) await schrijf('geschiedenis', nieuw);
    }
  }

  /** ALLE gegevens van de extensie wissen (instellingen, bewaard, geschiedenis, tijdelijke opslag). */
  async function allesWissen() {
    // Ook de bibliotheek in IndexedDB (review BR6-01).
    if (JE.bibliotheek && JE.bibliotheek.wisAlles) await JE.bibliotheek.wisAlles();
    else if (globalThis.indexedDB) await new Promise((ok) => { const r = indexedDB.deleteDatabase('mjga'); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
    await opslag().clear();
    try { if (JE.api.storage.session) await JE.api.storage.session.clear(); } catch (e) { /* niet beschikbaar in deze context */ }
  }

  async function voegToeAanGeschiedenis(z, totaal) {
    const inst = await lees('instellingen', {});
    if (inst.geschiedenisBijhouden !== true || incognito()) return;
    const lijst = await lees('geschiedenis', []);
    const sleutel = JE.hash(JE.stabielJson(z));
    const nieuw = [{ sleutel, tijd: Date.now(), z, totaal }, ...lijst.filter((x) => x.sleutel !== sleutel)].slice(0, 50);
    await schrijf('geschiedenis', nieuw);
  }

  async function bewaarZoekopdracht(naam, z) {
    const lijst = await lees('bewaard', []);
    const sleutel = JE.hash(JE.stabielJson(z));
    const nieuw = [{ sleutel, naam, tijd: Date.now(), z }, ...lijst.filter((x) => x.sleutel !== sleutel)];
    await schrijf('bewaard', nieuw);
    return sleutel;
  }

  async function verwijderBewaard(sleutel) {
    const lijst = await lees('bewaard', []);
    await schrijf('bewaard', lijst.filter((x) => x.sleutel !== sleutel));
  }
  async function hernoemBewaard(sleutel, naam) {
    const lijst = await lees('bewaard', []);
    await schrijf('bewaard', lijst.map((x) => (x.sleutel === sleutel ? { ...x, naam: String(naam).slice(0, 200) } : x)));
  }
  async function verwijderGeschiedenis(sleutel) {
    const lijst = await lees('geschiedenis', []);
    await schrijf('geschiedenis', lijst.filter((x) => x.sleutel !== sleutel));
  }
  /** Eén lijst volledig leegmaken ("Alles wissen" per tabblad); alleen deze vaste sleutels. */
  async function wisLijst(sleutel) {
    if (!['bewaard', 'geschiedenis', 'bewaardeBeslissingen'].includes(sleutel)) return;
    await schrijf(sleutel, []);
  }

  // ------------------------------------------------------------ bewaarde beslissingen (R 15)
  // Alleen de gegevens om ze terug te vinden (geen tekst). De offline bibliotheek (R 4) bouwt
  // hierop verder.
  const ECLI_RE = /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/;
  function schoonBeslissing(b) {
    if (!b || typeof b !== 'object' || !ECLI_RE.test(b.ecli || '')) return null;
    const tekst = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    return {
      ecli: b.ecli, naam: tekst(b.naam, 200), rechtscollege: tekst(b.rechtscollege, 150), datum: /^\d{4}-\d{2}-\d{2}$/.test(b.datum || '') ? b.datum : '',
      datumTekst: tekst(b.datumTekst, 60), rolnummer: tekst(b.rolnummer, 60), taal: ['NL', 'FR', 'DE'].includes(b.taal) ? b.taal : 'NL',
      url: tekst(b.url, 500), tijd: Number(b.tijd) || Date.now(),
    };
  }
  async function bewaardeBeslissingen() {
    const lijst = await lees('bewaardeBeslissingen', []);
    return Array.isArray(lijst) ? lijst.map(schoonBeslissing).filter(Boolean) : [];
  }
  async function bewaarBeslissing(b) {
    const nieuw = schoonBeslissing({ ...b, tijd: Date.now() });
    if (!nieuw) return false;
    const lijst = (await bewaardeBeslissingen()).filter((x) => x.ecli !== nieuw.ecli);
    await schrijf('bewaardeBeslissingen', [nieuw, ...lijst].slice(0, 5000));
    return true;
  }
  async function verwijderBeslissing(ecli) {
    await schrijf('bewaardeBeslissingen', (await bewaardeBeslissingen()).filter((x) => x.ecli !== ecli));
  }
  async function hernoemBeslissing(ecli, naam) {
    await schrijf('bewaardeBeslissingen', (await bewaardeBeslissingen()).map((x) => (x.ecli === ecli ? { ...x, naam: String(naam).slice(0, 200) } : x)));
  }

  // ------------------------------------------------------------ markeringen en notities (R 3)
  // Alleen op uitdrukkelijke keuze van de gebruiker (hij markeert zelf); nooit automatisch gewist.
  async function alleMarkeringen() {
    return JE.markeringen.schoonAlles(await lees('markeringen', {}));
  }
  async function markeringenVan(ecli) {
    const alles = await alleMarkeringen();
    return alles[ecli] ? alles[ecli].items : [];
  }
  /** Markering toevoegen of wijzigen (zelfde id). info = gegevens om de beslissing te citeren. */
  async function bewaarMarkering(ecli, info, m) {
    const schoonM = JE.markeringen.schoon(m);
    if (!schoonM || !/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(ecli || '')) return null;
    const alles = await alleMarkeringen();
    const huidig = alles[ecli] || { info: {}, items: [] };
    const items = huidig.items.filter((x) => x.id !== schoonM.id);
    const oud = huidig.items.find((x) => x.id === schoonM.id);
    if (oud) items.splice(huidig.items.indexOf(oud), 0, schoonM); else items.push(schoonM);
    alles[ecli] = { info: JE.markeringen.schoonInfo({ ...huidig.info, ...(info || {}) }), items };
    await schrijf('markeringen', alles);
    return schoonM;
  }
  async function verwijderMarkering(ecli, id) {
    const alles = await alleMarkeringen();
    if (!alles[ecli]) return;
    alles[ecli].items = alles[ecli].items.filter((x) => x.id !== id);
    if (!alles[ecli].items.length) delete alles[ecli];
    await schrijf('markeringen', alles);
  }
  /** Back-up terugzetten (C 60): samenvoegen (zelfde id wordt overschreven) of vervangen. */
  async function zetMarkeringenTerug(data, vervangen) {
    const nieuw = JE.markeringen.schoonAlles(data);
    const b = await beleid();
    const inst = await lees('instellingen', {});
    if (!b.notitiesToegestaan || inst.notitiesAan === false) for (const v of Object.values(nieuw)) v.items = v.items.map((x) => ({ ...x, notitie: '' }));
    const alles = vervangen ? {} : await alleMarkeringen();
    let aantal = 0;
    for (const [ecli, v] of Object.entries(nieuw)) {
      const huidig = alles[ecli] || { info: v.info, items: [] };
      const ids = new Set(v.items.map((x) => x.id));
      alles[ecli] = { info: { ...huidig.info, ...v.info }, items: [...huidig.items.filter((x) => !ids.has(x.id)), ...v.items] };
      aantal += v.items.length;
    }
    await schrijf('markeringen', alles);
    return aantal;
  }
  /** Notities wissen (bij het uitzetten van notities): de markeringen zelf blijven. */
  async function wisNotities() {
    const alles = await alleMarkeringen();
    for (const v of Object.values(alles)) v.items = v.items.map((x) => ({ ...x, notitie: '' }));
    await schrijf('markeringen', alles);
  }

  // ------------------------------------------------------------ leesplaats en "Lees later" (R 17)
  /** Leesplaats per ECLI (fractie van de tekst); tijdelijk, volgt de termijn van de tijdelijke opslag. */
  async function bewaarLeesplaats(ecli, deel) {
    if (incognito()) return;
    await cacheSchrijf('plaats:' + ecli, { deel: Math.max(0, Math.min(1, Number(deel) || 0)) });
  }
  async function leesplaats(ecli) {
    const v = await cacheLees('plaats:' + ecli);
    return v && v.data && typeof v.data.deel === 'number' ? v.data.deel : 0;
  }
  async function leesLater() {
    const lijst = await lees('leesLater', []);
    return Array.isArray(lijst) ? lijst.map(schoonBeslissing).filter(Boolean) : [];
  }
  async function zetLeesLater(b, aan) {
    const lijst = (await leesLater()).filter((x) => x.ecli !== (b && b.ecli));
    const nieuw = aan ? schoonBeslissing({ ...b, tijd: Date.now() }) : null;
    await schrijf('leesLater', nieuw ? [nieuw, ...lijst].slice(0, 1000) : lijst);
  }

  return {
    alleMarkeringen, markeringenVan, bewaarMarkering, verwijderMarkering, zetMarkeringenTerug, wisNotities,
    bewaarLeesplaats, leesplaats, leesLater, zetLeesLater,
    STANDAARD_INSTELLINGEN, STANDAARD_BELEID, beleid, lees, schrijf, instellingen, bewaarInstellingen,
    cacheLees, cacheSchrijf, cacheWissen, opruimen, allesWissen, voegToeAanGeschiedenis, bewaarZoekopdracht, verwijderBewaard,
    hernoemBewaard, verwijderGeschiedenis, wisLijst, bewaardeBeslissingen, bewaarBeslissing, verwijderBeslissing, hernoemBeslissing,
  };
})();
