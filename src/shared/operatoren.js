// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — zoekoperatoren EN / OF / NIET (FUNCTIES.md R 2)
 *
 * De gebruiker mag EN, OF en NIET typen (ook AND/OR/NOT en ET/OU/SAUF, altijd in HOOFDLETTERS,
 * zodat gewone woorden als "en" en "of" in een zin niet als operator gelezen worden).
 * Dit wordt omgezet naar de syntaxis van Juportal.
 *
 * Vastgesteld met echte zoekopdrachten op Juportal (27-11-2026):
 *   derdenbeslag faillissement curator     → 25    gewone woorden zonder tekens = EN
 *   (derdenbeslag) (faillissement)         → 3.925 groepen = OF (253 + 3.716 − 42 ≈ 3.927)
 *   derdenbeslag -faillissement            → 217   min = NIET
 *   derdenbeslag +faillissement            → 3.716 VALKUIL: zodra er een + of - staat, worden
 *                                                  woorden ZONDER teken optioneel
 *   +derdenbeslag +curator                 → 29
 *   +derdenbeslag +(faillissement curator) → 46    = 42 + 29 − 25: +( … ) = OF binnen een
 *                                                  verplichte groep
 * Daarom vertalen we altijd volledig expliciet: verplicht = +woord, uitgesloten = -woord,
 * OF = +( … ) of, bovenaan, elk alternatief tussen haakjes.
 *
 * Niet mogelijk bij Juportal (vermeld in de hulp): nabijheidszoeken ("binnen 5 woorden") en
 * jokertekens vooraan of in het midden van een woord.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.operatoren = (function () {
  const OPS = { EN: 'EN', AND: 'EN', ET: 'EN', OF: 'OF', OR: 'OF', OU: 'OF', NIET: 'NIET', NOT: 'NIET', SAUF: 'NIET' };

  /** Tokens: ( ) operatorwoorden, "woordgroep", woord (met eventueel + - > < ~ vooraan en * achteraan). */
  function tokens(expr) {
    const uit = [];
    const re = /\s*([()]|[+\-~<>]*"[^"]*"?\*?|[^\s()"]+)/g;
    let m;
    while ((m = re.exec(expr || ''))) {
      const s = m[1];
      if (!s) break;
      if (s === '(' || s === ')') uit.push({ soort: s });
      else if (OPS[s]) uit.push({ soort: 'op', op: OPS[s], tekst: s });
      else uit.push({ soort: 'term', tekst: s });
    }
    return uit;
  }

  /** Bevat de expressie EN / OF / NIET (buiten aanhalingstekens)? */
  function heeftWoordOperatoren(expr) {
    return tokens(expr).some((t) => t.soort === 'op');
  }
  /** Gebruikt de expressie de tekens van Juportal (+ - of haakjes) zonder woordoperatoren? */
  function heeftTekens(expr) {
    return tokens(expr).some((t) => t.soort === '(' || (t.soort === 'term' && /^[+-]/.test(t.tekst)));
  }

  /** Een term opsplitsen in teken vooraan, gewicht (> < ~) en de kern. */
  function leesTerm(tekst) {
    const m = /^([+-]?)([~<>]?)(.*)$/.exec(tekst);
    return { teken: m[1], gewicht: m[2], kern: m[3] };
  }

  /**
   * Inlezen tot een boom. Voorrang: NIET > EN > OF; naast elkaar = EN.
   * Knopen: { soort: 'term', kern, gewicht } | { soort: 'en', delen } | { soort: 'of', delen } |
   * { soort: 'niet', deel }. Fouten (sleutels voor JE.t) in `fouten`.
   */
  function lees(expr) {
    const tk = tokens(expr);
    const fouten = [];
    let i = 0;
    const kijk = () => tk[i];
    function leesOf() {
      const delen = [leesEn()];
      while (kijk() && kijk().soort === 'op' && kijk().op === 'OF') {
        i++;
        if (!kijk() || kijk().soort === ')' || (kijk().soort === 'op' && kijk().op !== 'NIET')) { fouten.push('op.fout.ofEinde'); break; }
        delen.push(leesEn());
      }
      return delen.length > 1 ? { soort: 'of', delen: delen.filter(Boolean) } : delen[0];
    }
    function leesEn() {
      const delen = [];
      while (kijk() && kijk().soort !== ')' && !(kijk().soort === 'op' && kijk().op === 'OF')) {
        if (kijk().soort === 'op' && kijk().op === 'EN') {
          i++;
          if (!delen.length) fouten.push('op.fout.enBegin');
          if (!kijk() || kijk().soort === ')' || (kijk().soort === 'op' && kijk().op !== 'NIET')) { fouten.push('op.fout.enEinde'); break; }
          continue;
        }
        const d = leesEen();
        if (d) delen.push(d);
      }
      if (!delen.length) { fouten.push('op.fout.leeg'); return null; }
      return delen.length > 1 ? { soort: 'en', delen } : delen[0];
    }
    function leesEen() {
      const t = kijk();
      if (!t) return null;
      if (t.soort === 'op' && t.op === 'NIET') {
        i++;
        const d = leesEen();
        if (!d) { fouten.push('op.fout.nietEinde'); return null; }
        return { soort: 'niet', deel: d };
      }
      if (t.soort === '(') {
        i++;
        const d = leesOf();
        if (kijk() && kijk().soort === ')') i++; else fouten.push('op.fout.haakje');
        return d;
      }
      if (t.soort === ')') { i++; fouten.push('op.fout.haakje'); return null; }
      i++;
      const { teken, gewicht, kern } = leesTerm(t.tekst);
      const term = { soort: 'term', kern, gewicht };
      return teken === '-' ? { soort: 'niet', deel: term } : term;
    }
    let boom = null;
    if (tk.length) {
      if (tk[0].soort === 'op' && tk[0].op === 'OF') { fouten.push('op.fout.ofBegin'); i++; }
      boom = leesOf();
      while (i < tk.length) { if (tk[i].soort === ')') fouten.push('op.fout.haakje'); i++; boom = boom || null; }
    }
    // Inhoudelijke controles
    if (boom) {
      const pos = []; const neg = [];
      (function verzamel(n, binnenNiet) {
        if (!n) return;
        if (n.soort === 'term') (binnenNiet ? neg : pos).push(n.kern.toLowerCase());
        else if (n.soort === 'niet') verzamel(n.deel, !binnenNiet);
        else n.delen.forEach((d) => verzamel(d, binnenNiet));
      })(boom, false);
      if (!pos.length) fouten.push('op.fout.alleenNiet');
      if (pos.some((p) => neg.includes(p))) fouten.push('op.fout.tegenstrijdig');
      (function nietInOf(n) {
        if (!n || n.soort === 'term') return;
        if (n.soort === 'of' && n.delen.some((d) => d && d.soort === 'niet')) fouten.push('op.fout.nietInOf');
        if (n.soort === 'niet') nietInOf(n.deel); else (n.delen || []).forEach(nietInOf);
      })(boom);
    }
    return { boom, fouten: [...new Set(fouten)] };
  }

  // ---------------------------------------------------------------- naar Juportal

  function termTekst(n) { return `${n.gewicht || ''}${n.kern}`; }

  /** Als verplicht deel binnen EN (met + of -). */
  function verplicht(n) {
    if (n.soort === 'niet') return `-${groep(n.deel)}`;
    if (n.soort === 'term') return n.gewicht ? termTekst(n) : `+${n.kern}`; // gewicht = alleen rangschikking
    return `+${groep(n)}`;
  }
  /** Een deel als groep: term blijft term, de rest tussen haakjes. */
  function groep(n) {
    if (n.soort === 'term') return termTekst(n);
    return `(${binnen(n)})`;
  }
  /** Inhoud van een groep. */
  function binnen(n) {
    if (n.soort === 'en') return n.delen.map(verplicht).join(' ');
    if (n.soort === 'of') return n.delen.map((d) => (d.soort === 'term' ? termTekst(d) : groep(d))).join(' ');
    if (n.soort === 'niet') return verplicht(n);
    return termTekst(n);
  }

  /**
   * Expressie met EN/OF/NIET → Juportal-syntaxis. Zonder woordoperatoren blijft de tekst
   * ongewijzigd (gedrag van Juportal zelf). → { expressie, vertaald, fouten }
   */
  function naarJuportal(expr) {
    if (!heeftWoordOperatoren(expr)) return { expressie: expr, vertaald: false, fouten: [] };
    const { boom, fouten } = lees(expr);
    if (!boom || fouten.length) return { expressie: expr, vertaald: false, fouten };
    let uit;
    if (boom.soort === 'of') uit = boom.delen.map((d) => `(${d.soort === 'term' ? termTekst(d) : binnen(d)})`).join(' ');
    else if (boom.soort === 'en') uit = binnen(boom);
    else if (boom.soort === 'term') uit = termTekst(boom);
    else uit = verplicht(boom);
    return { expressie: uit, vertaald: true, fouten: [] };
  }

  // ---------------------------------------------------------------- uitleg in gewone taal

  /**
   * Uitleg van de zoekopdracht in gewone taal (R 2b). t = vertaalfunctie (JE.t).
   * operator = 'AND' | 'OR' (instelling "bij meerdere woorden", geldt zonder operatoren).
   */
  function uitleg(expr, t, operator) {
    const tk = tokens(expr);
    if (!tk.length) return '';
    const q = (n) => {
      if (n.kern.endsWith('*')) return t('uit.begint', { w: n.kern.slice(0, -1).replace(/"/g, '') });
      const w = `‘${n.kern.replace(/"/g, '')}’`;
      return n.gewicht === '>' ? `${w} ${t('uit.belangrijker')}` : n.gewicht === '<' ? `${w} ${t('uit.minder')}` : w;
    };
    const lijst = (xs, voeg) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${voeg}${xs[xs.length - 1]}`);
    const zin = (n) => {
      if (!n) return '';
      if (n.soort === 'term') return q(n);
      if (n.soort === 'of') return lijst(n.delen.map((d) => (d.soort === 'en' ? `(${zin(d)})` : zin(d))), t('uit.of'));
      if (n.soort === 'niet') return t('uit.zonderKort', { x: zin(n.deel) });
      const pos = n.delen.filter((d) => d.soort !== 'niet').map(zin);
      return lijst(pos, t('uit.en'));
    };
    let boom;
    if (heeftWoordOperatoren(expr)) {
      const r = lees(expr);
      if (!r.boom || r.fouten.length) return '';
      boom = r.boom;
    } else if (heeftTekens(expr)) {
      // Tekens van Juportal: + verplicht, - uitgesloten, zonder teken = optioneel (valkuil).
      const pos = []; const opt = []; const neg = [];
      for (const x of tk) {
        if (x.soort !== 'term') continue;
        const l = leesTerm(x.tekst);
        const n = { soort: 'term', kern: l.kern, gewicht: l.gewicht };
        (l.teken === '+' ? pos : l.teken === '-' ? neg : opt).push(q(n));
      }
      let s = pos.length ? t('uit.met', { x: lijst(pos, t('uit.en')) }) : t('uit.metEen', { x: lijst(opt, t('uit.of')) });
      if (pos.length && opt.length) s += t('uit.voorkeur', { x: lijst(opt, t('uit.en')) });
      if (neg.length) s += t('uit.zonder', { x: lijst(neg, t('uit.of')) });
      return s + '.';
    } else {
      const ws = tk.filter((x) => x.soort === 'term').map((x) => q({ kern: leesTerm(x.tekst).kern, gewicht: leesTerm(x.tekst).gewicht }));
      if (ws.length === 1) return t('uit.met', { x: ws[0] }) + '.';
      return (operator === 'OR' ? t('uit.metEen', { x: lijst(ws, t('uit.of')) }) : t('uit.met', { x: lijst(ws, t('uit.en')) })) + '.';
    }
    // Boom met woordoperatoren
    const delen = boom.soort === 'en' ? boom.delen : [boom];
    const pos = delen.filter((d) => d.soort !== 'niet');
    const neg = delen.filter((d) => d.soort === 'niet').map((d) => zin(d.deel));
    let s = pos.length === 1 && pos[0].soort === 'of'
      ? t('uit.metEen', { x: zin(pos[0]) })
      : t('uit.met', { x: lijst(pos.map((d) => (d.soort === 'of' ? zin(d) : zin(d))), t('uit.enMet')) });
    if (neg.length) s += t('uit.zonder', { x: lijst(neg, t('uit.of')) });
    return s + '.';
  }

  // ---------------------------------------------------------------- verbetervoorstel

  /**
   * Valkuil: woorden zonder teken naast + of - zijn optioneel. Voorstel: + vóór elk woord.
   * → verbeterde expressie of '' als er niets te verbeteren is.
   */
  function voorstelPlus(expr) {
    if (heeftWoordOperatoren(expr) || !heeftTekens(expr)) return '';
    const tk = tokens(expr);
    const kaal = tk.filter((x) => x.soort === 'term' && !/^[+\-~<>]/.test(x.tekst));
    if (!kaal.length || !tk.some((x) => x.soort === 'term' && /^\+/.test(x.tekst))) return '';
    let diepte = 0;
    return tk.map((x) => {
      if (x.soort === '(') { diepte++; return '('; }
      if (x.soort === ')') { diepte--; return ')'; }
      if (x.soort === 'term' && diepte === 0 && !/^[+\-~<>]/.test(x.tekst)) return '+' + x.tekst;
      return x.tekst;
    }).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
  }

  /** Zoekhulp met invulvakken (R 2c) → leesbare expressie met EN / OF / NIET. */
  function bouw({ alle, zin, eenVan, geen }) {
    const woorden = (s) => (s || '').split(/\s+/).map((w) => w.trim()).filter(Boolean)
      .map((w) => (/^\p{L}+-[\p{L}\d]/u.test(w) ? `"${w}"` : w));
    const delen = [];
    const a = woorden(alle);
    if (a.length) delen.push(a.join(' EN '));
    const z = (zin || '').replace(/"/g, '').trim();
    if (z) delen.push(`"${z}"`);
    const e = woorden(eenVan);
    if (e.length) delen.push(e.length > 1 ? `(${e.join(' OF ')})` : e[0]);
    let uit = delen.join(' EN ');
    for (const g of woorden(geen)) uit += ` NIET ${g}`;
    return uit.trim();
  }

  return { OPS, tokens, heeftWoordOperatoren, heeftTekens, lees, naarJuportal, uitleg, voorstelPlus, bouw };
})();
