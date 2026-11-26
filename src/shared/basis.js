/*
 * Juportal enhanced — basis
 * Gemeenschappelijke naamruimte en kleine hulpfuncties. Wordt als eerste geladen
 * in elke context (achtergrond, content scripts, extensiepagina's, tests).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.NAAM = 'Juportal enhanced';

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

/** Fout die aangeeft dat Juportal iets gewijzigd heeft (selector of veld niet gevonden). */
JE.JuportalGewijzigd = class extends Error {
  constructor(functie, detail) {
    super(`Juportal is gewijzigd, functie "${functie}" werkt tijdelijk niet.` + (detail ? ` (${detail})` : ''));
    this.name = 'JuportalGewijzigd';
    this.functie = functie;
    this.detail = detail || '';
  }
};
