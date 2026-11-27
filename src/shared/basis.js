// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — basis
 * Gemeenschappelijke naamruimte en kleine hulpfuncties. Wordt als eerste geladen
 * in elke context (achtergrond, content scripts, extensiepagina's, tests).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.NAAM = 'MJGA';

/** Browser-API: Chrome en Firefox (MV3) kennen allebei `chrome.*` met promises. */
JE.api = globalThis.chrome || globalThis.browser || null;

/** Witruimte samenvoegen, harde spaties vervangen, randen wegknippen. */
JE.schoon = function (tekst) {
  return String(tekst == null ? '' : tekst)
    .replace(/ /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/** Accenten verwijderen en kleine letters (voor vergelijken en filteren). */
JE.zonderAccenten = function (tekst) {
  return String(tekst || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
};

/** Korte, stabiele hash (FNV-1a) als sleutel voor de cache. */
JE.hash = function (tekst) {
  let h = 0x811c9dc5;
  const s = String(tekst);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

/** Objecten met gesorteerde sleutels serialiseren (zelfde vraag = zelfde sleutel). */
JE.stabielJson = function (waarde) {
  if (Array.isArray(waarde)) return '[' + waarde.map(JE.stabielJson).join(',') + ']';
  if (waarde && typeof waarde === 'object') {
    return '{' + Object.keys(waarde).sort()
      .map((k) => JSON.stringify(k) + ':' + JE.stabielJson(waarde[k])).join(',') + '}';
  }
  return JSON.stringify(waarde);
};

/** HTML-tekens ontsnappen voor veilig invoegen als tekst. */
JE.html = function (tekst) {
  return String(tekst == null ? '' : tekst)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
};

/**
 * Veilige DOM-opbouw (beveiligingsregel 18): NOOIT innerHTML. Gebruik:
 *   JE.el('a', { href, klasse: 'x', data: { ecli }, titel: '…' }, 'tekst', kindElement, …)
 * - tekst wordt altijd als tekst toegevoegd (nooit als HTML);
 * - attributen die met "on" beginnen zijn verboden;
 * - href/src alleen https:, een relatief pad of een anker (#…); anders weggelaten.
 */
/** Toegelaten attributen voor JE.el (witte lijst; review BR-03). aria-* is altijd toegelaten. */
JE.TOEGELATEN_ATTRIBUTEN = new Set(['klasse', 'tekst', 'titel', 'data', 'href', 'id', 'type', 'value', 'checked', 'disabled',
  'open', 'for', 'name', 'role', 'tabindex', 'lang', 'placeholder', 'target', 'rel', 'download', 'min', 'max', 'step', 'hidden']);

JE.el = function (tag, attrs, ...kinderen) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (!JE.TOEGELATEN_ATTRIBUTEN.has(k) && !/^aria-[a-z]+$/.test(k)) throw new Error(`JE.el: attribuut "${k}" is niet toegestaan`);
    if (k === 'klasse') el.className = v;
    else if (k === 'tekst') el.textContent = String(v);
    else if (k === 'titel') el.title = String(v);
    else if (k === 'data') { for (const [dk, dv] of Object.entries(v)) if (dv != null) el.dataset[dk] = String(dv); }
    else if (k === 'href') { const u = JE.veiligeLink(v); if (u) el.setAttribute(k, u); }
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  JE.voegToe(el, kinderen);
  return el;
};

/** Kinderen toevoegen: knopen blijven knopen, al de rest wordt tekst. Lege waarden worden overgeslagen. */
JE.voegToe = function (ouder, kinderen) {
  for (const k of [kinderen].flat(Infinity)) {
    if (k == null || k === false || k === '') continue;
    ouder.append(k instanceof Node ? k : String(k));
  }
  return ouder;
};

/** Inhoud van een element vervangen (in plaats van innerHTML). */
JE.vervang = function (ouder, ...kinderen) {
  ouder.replaceChildren();
  return JE.voegToe(ouder, kinderen);
};

/** Toegelaten link: https:, chrome-extension:/moz-extension: (eigen pagina's), relatief pad of #anker. */
JE.veiligeLink = function (u) {
  const s = String(u || '').trim();
  if (!s) return '';
  // Geen witruimte, stuurtekens of backslashes binnenin (browsers lezen "/\x" of "/\tx" als "//x").
  if (/[\s\\\u0000-\u001f\u007f]/.test(s)) return '';
  if (/^#[^#]*$/.test(s)) return s;
  if (/^(\.{1,2})?\/(?![\/])/.test(s)) return s;
  if (/^https:\/\/[^/]/i.test(s)) return s;
  // Alleen pagina's van DEZE extensie.
  try {
    const eigen = JE.api && JE.api.runtime && JE.api.runtime.getURL ? JE.api.runtime.getURL('') : '';
    if (eigen && s.startsWith(eigen)) return s;
  } catch (e) { /* geen extensiecontext */ }
  return '';
};

/**
 * Gestructureerde inhoud uit een Juportal-pagina (zie juportal-adapter: veiligeInhoud) omzetten
 * naar DOM. Alleen tekst, regeleindes, links en eenvoudige opmaak; links opnieuw gecontroleerd.
 */
JE.bouwInhoud = function (inhoud) {
  const frag = document.createDocumentFragment();
  for (const k of inhoud || []) {
    if (k.t === '#') frag.append(k.v);
    else if (k.t === 'br') frag.append(document.createElement('br'));
    else if (k.t === 'a') {
      const href = JE.veiligeLink(k.href);
      if (!/^https:\/\//i.test(href)) { frag.append(JE.bouwInhoud(k.k)); continue; }
      frag.append(JE.el('a', k.extern ? { href, target: '_blank', rel: 'noopener noreferrer' } : { href, klasse: 'je-ecli' }, JE.bouwInhoud(k.k)));
    } else if (['b', 'strong', 'i', 'em', 'u', 'sup', 'sub'].includes(k.t)) {
      frag.append(JE.el(k.t, null, JE.bouwInhoud(k.k)));
    }
  }
  return frag;
};

/** Platte tekst van gestructureerde inhoud. */
JE.inhoudTekst = function (inhoud) {
  return (inhoud || []).map((k) => (k.t === '#' ? k.v : k.t === 'br' ? '\n' : JE.inhoudTekst(k.k))).join('');
};

/** Fout die aangeeft dat Juportal iets gewijzigd heeft (selector of veld niet gevonden). */
JE.JuportalGewijzigd = class extends Error {
  constructor(functie, detail) {
    super(`Juportal is gewijzigd, functie "${functie}" werkt tijdelijk niet.` + (detail ? ` (${detail})` : ''));
    this.name = 'JuportalGewijzigd';
    this.functie = functie;
    this.detail = detail || '';
  }
};
