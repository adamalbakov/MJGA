/*
 * Juportal enhanced — lokale opslag
 * Alles blijft in de browser (chrome.storage.local). Geen externe servers.
 *
 * Sleutels:
 *   instellingen          — instellingen van de gebruiker
 *   lijsten               — keuzelijsten van het Juportal-formulier (cache, 7 dagen)
 *   geschiedenis          — laatste zoekopdrachten (max. 50)
 *   bewaard               — bewaarde zoekopdrachten
 *   cache:<sleutel>       — opgehaalde resultaten (tijdelijk)
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.opslag = (function () {
  const opslag = () => JE.api.storage.local;

  const STANDAARD_INSTELLINGEN = {
    taal: 'NL', // taal van de interface: 'NL' of 'FR'
    thema: 'systeem', // 'systeem', 'licht' of 'donker'
    rondleidingGezien: false,
    citeerSjabloon: '{rechtscollege} {datum}, {rolnummer}.',
    afkortingen: {}, // eigen afkortingen van rechtscolleges: { "Hof van beroep van Gent": "Gent" }
    favorieteRechtscolleges: ['1'], // waarden uit de Juportal-lijst; '1' = Hof van Cassatie
    verborgenRechtscolleges: [], // namen zoals in de resultaten, bv. "Raad van State"
    favorieteWetten: null, // Juportal-labels bovenaan "Wetboek of wet"; null = JE.wetboeken.favorietenStandaard
    standaardZoekopdracht: null, // null = JE.zoekvraag.leeg()
    cacheUren: 24,
    citeerConclusie: true, // "concl. adv.-gen. …" toevoegen als er een gepubliceerde conclusie is
    linkTaal: 'origineel', // taal van links naar Juportal: 'origineel', 'NL' of 'FR'
    herstijlen: true, // beslissingen standaard in de leesweergave tonen
    lezen: {
      letter: 'serif', // 'serif', 'sans' of 'leesbaar'
      grootte: 18, // px
      regel: 1.6,
      breedte: 72, // tekens per regel (ch)
      uitlijning: 'left', // 'left' of 'justify'
      thema: 'licht', // 'licht', 'sepia' of 'donker'
      noten: 'naast', // 'naast' of 'onderaan'
      autoMarkeringen: true, // kernoverwegingen bij Cassatie markeren
    },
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

  async function instellingen() {
    const eigen = await lees('instellingen', {});
    return { ...STANDAARD_INSTELLINGEN, ...eigen, lezen: { ...STANDAARD_INSTELLINGEN.lezen, ...(eigen.lezen || {}) } };
  }
  async function bewaarInstellingen(deel) {
    const huidig = await lees('instellingen', {});
    await schrijf('instellingen', { ...huidig, ...deel });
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

  async function cacheSchrijf(sleutel, data, ttlMs) {
    await schrijf('cache:' + sleutel, { tijd: Date.now(), ttl: ttlMs, data });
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

  async function voegToeAanGeschiedenis(z, totaal) {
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

  return {
    STANDAARD_INSTELLINGEN, lees, schrijf, instellingen, bewaarInstellingen,
    cacheLees, cacheSchrijf, cacheWissen, voegToeAanGeschiedenis, bewaarZoekopdracht, verwijderBewaard,
  };
})();
