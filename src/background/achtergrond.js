// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — achtergrond (service worker in Chrome, achtergrondscript in Firefox)
 *
 * Werking van een zoekopdracht (altijd pas na een klik van de gebruiker op "Zoeken"):
 *  1. Het zoekscherm vraagt een zoekopdracht aan ("je:zoek").
 *  2. Wij openen het ECHTE Juportal-zoekformulier in een achtergrondtabblad.
 *  3. Het content script vult het formulier in met het token van Juportal zelf en klikt
 *     op Juportal's eigen knop "Zoeken".
 *  4. De resultatenpagina wordt gelezen en naar het zoekscherm gestuurd.
 *  Een echte captcha wordt nooit omzeild: dan tonen we het tabblad aan de gebruiker.
 *
 * De lopende opdrachten staan in storage.session, omdat de service worker tussendoor
 * kan stilvallen (Juportal doet er 15–25 s over).
 */
if (typeof importScripts === 'function' && typeof window === 'undefined') {
  // Chrome: service worker. Firefox laadt deze bestanden zelf via manifest "scripts".
  importScripts('../shared/basis.js', '../shared/patronen.js', '../shared/juportal-adapter.js', '../shared/markeringen.js', '../shared/opslag.js', '../shared/bibliotheek.js', '../data/lettertypes.js');
}

const api = globalThis.chrome || globalThis.browser;
// Alleen storage.session (gewist bij het sluiten van de browser); geen terugval op blijvende
// opslag (review BR-09). Vereist Chrome ≥ 121 / Firefox ≥ 128 (zie manifest).
const SESSIE = api.storage.session;

async function opdrachten() {
  const r = await SESSIE.get('opdrachten');
  return r.opdrachten || {};
}
async function bewaarOpdrachten(o) {
  await SESSIE.set({ opdrachten: o });
}
async function wijzigOpdracht(id, deel) {
  const o = await opdrachten();
  if (!o[id]) return null;
  o[id] = { ...o[id], ...deel };
  await bewaarOpdrachten(o);
  return o[id];
}
async function opdrachtVoorTab(tabId) {
  const o = await opdrachten();
  return Object.values(o).find((x) => x.tabId === tabId) || null;
}

/** Bericht naar het zoekscherm (extensiepagina). */
function naarZoekscherm(opdracht, bericht) {
  return api.runtime.sendMessage({ ...bericht, doel: 'zoekscherm', opdrachtId: opdracht.id }).catch(() => {});
}

async function sluitTab(tabId) {
  if (tabId == null) return;
  try { await api.tabs.remove(tabId); } catch (e) { /* al gesloten */ }
}

async function startZoekopdracht(params, afzender, nieuweReeks) {
  const o = await opdrachten();
  // Nieuwe zoekopdracht: de vorige van dit zoekscherm wordt afgesloten. Bij het tweede deel
  // van een zoekplan (vangnet "ook in de tekst") blijft het eerste deel open voor "meer laden".
  if (nieuweReeks !== false) {
    for (const x of Object.values(o)) {
      if (x.zoekschermTab === afzender.tabId) { await sluitTab(x.tabId); delete o[x.id]; }
    }
  }
  const id = 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tab = await api.tabs.create({
    url: JE.juportal.formulierUrl('NL'),
    active: false,
    index: afzender.index != null ? afzender.index + 1 : undefined,
  });
  o[id] = { id, tabId: tab.id, zoekschermTab: afzender.tabId, params, status: 'formulier', start: Date.now() };
  await bewaarOpdrachten(o);
  return { opdrachtId: id };
}

/*
 * Berichtcontrole (CLAUDE.md, regel 18): elk bericht moet van deze extensie komen, van het
 * verwachte onderdeel, en de verwachte vorm hebben. Anders wordt het genegeerd.
 *  - van het eigen zoekscherm (extensiepagina): zoek, volgende, stop, toonTab;
 *  - van een content script op Juportal: formulierKlaar, resultatenPagina, resultaten, captcha,
 *    fout, openZoeken.
 */
const VAN_PAGINA = new Set(['je:zoek', 'je:volgende', 'je:stop', 'je:toonTab']);
const VAN_JUPORTAL = new Set(['je:formulierKlaar', 'je:resultatenPagina', 'je:resultaten', 'je:captcha', 'je:fout', 'je:openZoeken', 'je:lettertype', 'je:bib']);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

function berichtToegelaten(bericht, afzender) {
  if (!isObject(bericht) || typeof bericht.type !== 'string') return false;
  if (!afzender || afzender.id !== api.runtime.id) return false;
  if (VAN_PAGINA.has(bericht.type)) {
    return typeof afzender.url === 'string' && afzender.url.startsWith(api.runtime.getURL('src/pages/'));
  }
  if (VAN_JUPORTAL.has(bericht.type)) {
    return !!afzender.tab && typeof afzender.url === 'string' && JE.juportal.isJuportal(afzender.url);
  }
  return false;
}

/** Vorm van de inhoud nakijken en inperken. */
function vormOk(bericht) {
  switch (bericht.type) {
    case 'je:zoek': return isObject(bericht.params) && typeof bericht.params.expressie === 'string' && JSON.stringify(bericht.params).length < 20000;
    case 'je:volgende': case 'je:stop': case 'je:toonTab': return typeof bericht.opdrachtId === 'string' && bericht.opdrachtId.length < 40;
    case 'je:resultaten': return isObject(bericht.data) && Array.isArray(bericht.data.resultaten) && bericht.data.resultaten.length <= 1000;
    case 'je:fout': return (bericht.melding == null || typeof bericht.melding === 'string') && (bericht.code == null || typeof bericht.code === 'string');
    case 'je:lettertype': return typeof bericht.id === 'string' && bericht.id.length < 40;
    case 'je:bib': return ['bewaar', 'verwijder', 'bevat', 'open', 'markeringen'].includes(bericht.actie) && (bericht.actie === 'open' || bericht.actie === 'markeringen' || (isObject(bericht.b) && /^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/.test(bericht.b.ecli || '') && JSON.stringify(bericht.b).length < 3000000));
    case 'je:openZoeken': return bericht.z == null || (isObject(bericht.z) && JSON.stringify(bericht.z).length < 8000);
    default: return true;
  }
}

api.runtime.onMessage.addListener((bericht, afzender, antwoord) => {
  if (isObject(bericht) && bericht.doel === 'zoekscherm') return false; // bestemd voor de pagina, niet voor ons
  if (!berichtToegelaten(bericht, afzender) || !vormOk(bericht)) return false;
  verwerk(bericht, afzender).then(antwoord, (fout) => antwoord({ fout: String(fout && fout.message || fout).slice(0, 300) }));
  return true; // antwoord volgt asynchroon
});

let openZoekenTijden = [];

/**
 * Lettertype voor de leesweergave op Juportal (K 101): alleen een lettertype uit de vaste lijst
 * (src/data/lettertypes.js), alleen bestanden uit src/fonts. De bytes gaan als base64 terug naar
 * het content script; zo zijn er geen web_accessible_resources nodig.
 */
const lettertypeCache = new Map();
async function lettertypeBestanden(id) {
  const lt = JE.lettertypes.zoek(id);
  if (!lt || lt.systeem) return { fout: 'onbekend lettertype' };
  if (lettertypeCache.has(lt.id)) return lettertypeCache.get(lt.id);
  const bestanden = [];
  for (const b of lt.bestanden) {
    if (!/^[a-z0-9-]+\/[A-Za-z0-9-]+\.(ttf|woff2)$/.test(b.pad)) return { fout: 'ongeldig pad' };
    const r = await fetch(api.runtime.getURL('src/fonts/' + b.pad));
    if (!r.ok) return { fout: 'bestand ontbreekt' };
    const bytes = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    bestanden.push({ gewicht: b.gewicht, stijl: b.stijl, b64: btoa(s) });
  }
  const uit = { bestanden };
  lettertypeCache.clear(); // hooguit één lettertype in het geheugen
  lettertypeCache.set(lt.id, uit);
  return uit;
}

async function verwerk(bericht, afzender) {
  const tabId = afzender.tab ? afzender.tab.id : null;
  switch (bericht.type) {
    // ---------------------------------------------------- vanuit het zoekscherm
    case 'je:zoek':
      return startZoekopdracht(bericht.params, { tabId, index: afzender.tab ? afzender.tab.index : null }, bericht.nieuweReeks);

    case 'je:volgende': {
      const op = await wijzigOpdracht(bericht.opdrachtId, { status: 'volgende' });
      if (!op) return { fout: 'Deze zoekopdracht is niet meer actief. Zoek opnieuw.' };
      try {
        await api.tabs.sendMessage(op.tabId, { type: 'je:klikVolgende' });
      } catch (e) {
        return { fout: 'Het Juportal-tabblad van deze zoekopdracht is gesloten. Zoek opnieuw.' };
      }
      return { ok: true };
    }

    case 'je:stop': {
      const o = await opdrachten();
      const op = o[bericht.opdrachtId];
      if (op) { await sluitTab(op.tabId); delete o[op.id]; await bewaarOpdrachten(o); }
      return { ok: true };
    }

    case 'je:toonTab': {
      const o = await opdrachten();
      const op = o[bericht.opdrachtId];
      if (op) await api.tabs.update(op.tabId, { active: true });
      return { ok: !!op };
    }

    // ---------------------------------------------------- vanuit de content scripts
    case 'je:openZoeken': {
      // Vanuit een beslissing: eigen zoekscherm openen, ingevuld (zoeken gebeurt pas na een klik).
      // Snelheidsbegrenzing (review BR-02): hooguit 1 per 2 seconden en 5 per minuut.
      const nu = Date.now();
      openZoekenTijden = openZoekenTijden.filter((x) => nu - x < 60000);
      if (openZoekenTijden.length >= 5 || (openZoekenTijden.length && nu - openZoekenTijden[openZoekenTijden.length - 1] < 2000)) return { ok: false };
      openZoekenTijden.push(nu);
      const z = bericht.z && typeof bericht.z === 'object' ? bericht.z : {};
      const hash = Object.keys(z).length ? '#z=' + encodeURIComponent(JSON.stringify(z)) : '';
      await api.tabs.create({ url: api.runtime.getURL('src/pages/zoeken.html') + hash, index: afzender.tab ? afzender.tab.index + 1 : undefined });
      return { ok: true };
    }

    case 'je:lettertype':
      return lettertypeBestanden(bericht.id);

    case 'je:bib': {
      // Bibliotheek (R 4): de leesweergave bewaart de gelezen tekst in de IndexedDB van de extensie
      // (nooit in de opslag van de Juportal-pagina). Alles wordt gezuiverd in JE.bibliotheek.schoon.
      if (bericht.actie === 'markeringen') {
        await api.tabs.create({ url: api.runtime.getURL('src/pages/zoeken.html?bewaard=mark'), index: afzender.tab ? afzender.tab.index + 1 : undefined });
        return { ok: true };
      }
      if (bericht.actie === 'open') {
        await api.tabs.create({ url: api.runtime.getURL('src/pages/bibliotheek.html'), index: afzender.tab ? afzender.tab.index + 1 : undefined });
        return { ok: true };
      }
      if (bericht.actie === 'bevat') return { ok: true, bevat: await JE.bibliotheek.bevat(bericht.b.ecli) };
      if (bericht.actie === 'verwijder') { await JE.bibliotheek.verwijder(bericht.b.ecli); return { ok: true }; }
      const b = await JE.bibliotheek.bewaar(bericht.b);
      return { ok: !!b };
    }

    case 'je:formulierKlaar': {
      const op = await opdrachtVoorTab(tabId);
      if (!op) return { actie: null }; // gewone pagina van de gebruiker: niets doen
      if (op.status === 'formulier') {
        await wijzigOpdracht(op.id, { status: 'verstuurd', verstuurd: Date.now() });
        naarZoekscherm(op, { type: 'je:voortgang', stap: 'verstuurd' });
        return { actie: 'vul', params: op.params };
      }
      // Juportal toont opnieuw het formulier na verzending: wellicht een foutmelding.
      return { actie: 'fout' };
    }

    case 'je:resultatenPagina': {
      const op = await opdrachtVoorTab(tabId);
      return { actief: !!op && (op.status === 'verstuurd' || op.status === 'volgende' || op.status === 'captcha') };
    }

    case 'je:resultaten': {
      const op = await opdrachtVoorTab(tabId);
      if (!op) return { ok: false };
      const data = JE.juportal.schoonResultatenData(bericht.data); // veld per veld nagekeken (review BR-04)
      await wijzigOpdracht(op.id, { status: data.heeftVolgende ? 'wacht' : 'klaar' });
      await naarZoekscherm(op, { type: 'je:resultaten', data, duur: Date.now() - (op.verstuurd || op.start) });
      if (!data.heeftVolgende) {
        // Alles binnen: het Juportal-tabblad is niet meer nodig.
        await sluitTab(op.tabId);
      }
      return { ok: true };
    }

    case 'je:captcha': {
      const op = await opdrachtVoorTab(tabId);
      if (!op) return { ok: false };
      await wijzigOpdracht(op.id, { status: 'captcha' });
      await api.tabs.update(op.tabId, { active: true });
      await naarZoekscherm(op, { type: 'je:voortgang', stap: 'captcha' });
      return { ok: true };
    }

    case 'je:fout': {
      const op = await opdrachtVoorTab(tabId);
      if (!op) return { ok: false };
      await wijzigOpdracht(op.id, { status: 'fout' });
      const kort = (x) => (typeof x === 'string' ? x.slice(0, 300) : '');
      await naarZoekscherm(op, { type: 'je:fout', melding: kort(bericht.melding), code: kort(bericht.code), functie: kort(bericht.functie), detail: kort(bericht.detail) });
      return { ok: true };
    }
  }
  return { fout: 'onbekend bericht' };
}

// Tabbladen opvolgen: wordt het Juportal-tabblad of het zoekscherm gesloten, dan opruimen.
api.tabs.onRemoved.addListener(async (tabId) => {
  const o = await opdrachten();
  let gewijzigd = false;
  for (const op of Object.values(o)) {
    if (op.tabId === tabId) {
      if (op.status !== 'klaar' && op.status !== 'wacht') {
        naarZoekscherm(op, { type: 'je:fout', code: 'tab', melding: 'Het Juportal-tabblad werd gesloten voor de zoekopdracht klaar was.' });
      }
      delete o[op.id]; gewijzigd = true;
    } else if (op.zoekschermTab === tabId) {
      await sluitTab(op.tabId);
      delete o[op.id]; gewijzigd = true;
    }
  }
  if (gewijzigd) await bewaarOpdrachten(o);
});

// Bij het starten van de browser en bij installatie/update: verlopen tijdelijke opslag wissen.
api.runtime.onStartup.addListener(() => { JE.opslag.opruimen().catch(() => {}); });
api.runtime.onInstalled.addListener((details) => {
  JE.opslag.opruimen().catch(() => {});
  // Na een update (via de webwinkel of de IT-dienst): één keer "Wat is nieuw" tonen in het zoekscherm.
  if (details && details.reason === 'update') JE.opslag.schrijf('watIsNieuw', api.runtime.getManifest().version).catch(() => {});
});

// Klik op het icoon (of de sneltoets Alt+Shift+M): eigen zoekscherm openen.
api.action.onClicked.addListener(() => {
  api.tabs.create({ url: api.runtime.getURL('src/pages/zoeken.html') });
});

/*
 * Sneller zoeken vanuit elke plek (R 16). Geen host-toegang tot andere sites nodig:
 *  - contextmenu "Zoek in MJGA" bij geselecteerde tekst: de browser geeft ons alleen de
 *    selectie, en alleen wanneer de gebruiker zelf op het menu klikt;
 *  - adresbalk met het trefwoord "mj" (omnibox).
 * Het zoekscherm wordt alleen INGEVULD; zoeken gebeurt pas na een klik op "Zoeken" (regel 2).
 */
function zoekschermUrl(z) {
  return api.runtime.getURL('src/pages/zoeken.html') + '#z=' + encodeURIComponent(JSON.stringify(z));
}
/** Losse tekst → zoekopdracht: rolnummer, ECLI, wetsartikel of gewone zoektermen. */
function tekstNaarZoekopdracht(tekst) {
  const x = String(tekst || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (/^ECLI:BE:[A-Z0-9]+:\d{4}:[A-Z0-9.]+$/i.test(x)) return { ecli: x.toUpperCase() };
  if (/^[CPFSD]\.?\d{2}\.?\d{4}\.?[NFD]$/i.test(x) || /^\d{4}\/[A-Z]{1,3}\/\d+$/i.test(x)) return { rolnummer: x };
  if (/^(art\.?|artikel|article)\s*\d/i.test(x)) return { wetsartikelTekst: x };
  return { expressie: x };
}
const MENU_TEKST = { NL: 'Zoek in MJGA: "%s"', FR: 'Rechercher dans MJGA : « %s »' };
async function maakMenu() {
  if (!api.contextMenus) return;
  let taal = 'NL';
  try { taal = (await JE.opslag.instellingen()).taal === 'FR' ? 'FR' : 'NL'; } catch (e) { /* standaard NL */ }
  try {
    await api.contextMenus.removeAll();
    api.contextMenus.create({ id: 'mjga-zoek', title: MENU_TEKST[taal], contexts: ['selection'] });
  } catch (e) { /* menu niet beschikbaar */ }
}
api.runtime.onInstalled.addListener(maakMenu);
api.runtime.onStartup.addListener(maakMenu);
if (api.contextMenus) {
  api.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'mjga-zoek' || !info.selectionText) return;
    api.tabs.create({ url: zoekschermUrl(tekstNaarZoekopdracht(info.selectionText)), index: tab && tab.index != null ? tab.index + 1 : undefined });
  });
}
if (api.omnibox) {
  api.omnibox.setDefaultSuggestion({ description: 'MJGA: zoeken in Juportal (rolnummer, ECLI, art. 49 WIB of zoektermen)' });
  api.omnibox.onInputEntered.addListener((tekst, plaats) => {
    const url = zoekschermUrl(tekstNaarZoekopdracht(tekst));
    if (plaats === 'currentTab') api.tabs.update({ url });
    else api.tabs.create({ url, active: plaats !== 'newBackgroundTab' });
  });
}
// Taal van de interface gewijzigd: menutekst aanpassen.
api.storage.onChanged.addListener((wijz, gebied) => { if (gebied === 'local' && wijz.instellingen) maakMenu(); });
