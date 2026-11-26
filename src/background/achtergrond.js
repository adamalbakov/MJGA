/*
 * Juportal enhanced — achtergrond (service worker in Chrome, achtergrondscript in Firefox)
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
  importScripts('../shared/basis.js', '../shared/patronen.js', '../shared/juportal-adapter.js');
}

const api = globalThis.chrome || globalThis.browser;
const SESSIE = api.storage.session || api.storage.local;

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

api.runtime.onMessage.addListener((bericht, afzender, antwoord) => {
  if (!bericht || typeof bericht.type !== 'string' || !bericht.type.startsWith('je:')) return false;
  if (bericht.doel === 'zoekscherm') return false; // bestemd voor de pagina, niet voor ons
  verwerk(bericht, afzender).then(antwoord, (fout) => antwoord({ fout: String(fout && fout.message || fout) }));
  return true; // antwoord volgt asynchroon
});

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
      const z = bericht.z && typeof bericht.z === 'object' ? bericht.z : {};
      const hash = Object.keys(z).length ? '#z=' + encodeURIComponent(JSON.stringify(z)) : '';
      await api.tabs.create({ url: api.runtime.getURL('src/pages/zoeken.html') + hash, index: afzender.tab ? afzender.tab.index + 1 : undefined });
      return { ok: true };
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
      await wijzigOpdracht(op.id, { status: bericht.data.heeftVolgende ? 'wacht' : 'klaar' });
      await naarZoekscherm(op, { type: 'je:resultaten', data: bericht.data, duur: Date.now() - (op.verstuurd || op.start) });
      if (!bericht.data.heeftVolgende) {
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
      await naarZoekscherm(op, { type: 'je:fout', melding: bericht.melding, code: bericht.code, functie: bericht.functie, detail: bericht.detail });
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

// Klik op het icoon: eigen zoekscherm openen.
api.action.onClicked.addListener(() => {
  api.tabs.create({ url: api.runtime.getURL('src/pages/zoeken.html') });
});
