// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — export van een selectie (R 6, L 108–112, M 115): bestandsnamen in de citeerwijze,
 * referentielijst (tekst en HTML met hyperlinks), tabel (CSV voor Excel), tekst van een beslissing
 * als nette HTML (als Juportal geen pdf heeft) en een bestand bewaren op de computer.
 * Alles wordt lokaal gemaakt; niets verlaat de computer.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.uitvoer = (function () {
  /** Referentie in de citeerwijze van de gebruiker. */
  function referentie(item, inst) {
    return JE.citaat.maak({ ...item, rolnummer: item.rolnummer || (JE.ophalen ? JE.ophalen.rolnummerUitEcli(item.ecli) : '') },
      { sjabloon: inst.citeerSjabloon, afkortingen: inst.afkortingen, taal: 'NL', metConclusie: false });
  }

  /** Bestandsnaam (L 108): "Cass. 2020-06-05 C.19.0550.F.pdf". */
  function bestandsnaam(item, inst, ext) {
    const afk = JE.citaat.afkorting(item.rechtscollege || item.hofCode || '', inst.afkortingen);
    const rol = item.rolnummer || (JE.ophalen ? JE.ophalen.rolnummerUitEcli(item.ecli) : '');
    const naam = [afk, item.datum || item.datumTekst, rol].filter(Boolean).join(' ') || item.ecli;
    return naam.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 140) + (ext || '');
  }

  function url(item) {
    return (JE.juportal.veiligeUrl(item.url || '') || JE.juportal.beslissingUrl(item.ecli, item.taal || 'NL')).replace(/#.*$/, '');
  }

  /** Referentielijst (L 112): platte tekst en HTML met hyperlinks. */
  function referentielijst(items, inst) {
    const regels = items.map((x) => ({ ref: referentie(x, inst), url: url(x) }));
    return {
      tekst: regels.map((r) => `${r.ref} ${r.url}`).join('\n'),
      html: `<ul>${regels.map((r) => `<li><a href="${JE.html(r.url)}">${JE.html(r.ref)}</a></li>`).join('')}</ul>`,
    };
  }

  /** Tabel voor Excel (CSV met puntkomma's en BOM, zoals Excel in België verwacht). */
  function csv(items, inst, koppen) {
    const cel = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(s)) s = "'" + s; // geen formules laten uitvoeren in Excel (ook na witruimte)
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rijen = [koppen.map(cel).join(';')];
    for (const x of items) rijen.push([referentie(x, inst), x.rechtscollege, x.datum || x.datumTekst, x.rolnummer, x.ecli, url(x)].map(cel).join(';'));
    return '﻿' + rijen.join('\r\n');
  }

  /** Platte tekst van een beslissing met referentie (voor tekstbestand of AI-assistent, M 115). */
  function tekstBestand(v, inst) {
    const delen = [referentie(v, inst), url(v), ''];
    for (const b of v.blokken || []) delen.push(b.tekst || JE.inhoudTekst(b.inhoud), '');
    const noten = Object.keys(v.noten || {}).sort((a, b) => a - b);
    if (noten.length) { delen.push('________'); for (const n of noten) delen.push(`(${n}) ${JE.inhoudTekst(v.noten[n])}`); }
    return delen.join('\n');
  }

  /** Nette HTML van een beslissing (L 110: als er geen officiële pdf is). Alles geëscapet. */
  function inhoudHtml(inhoud) {
    return (inhoud || []).map((k) => {
      if (k.t === '#') return JE.html(k.v);
      if (k.t === 'br') return '<br>';
      if (k.t === 'a') { const h = JE.juportal.veiligeUrl(k.href || '', { extern: !!k.extern }); return h ? `<a href="${JE.html(h)}">${inhoudHtml(k.k)}</a>` : inhoudHtml(k.k); }
      if (['b', 'strong', 'i', 'em', 'u', 'sup', 'sub'].includes(k.t)) return `<${k.t}>${inhoudHtml(k.k)}</${k.t}>`;
      return '';
    }).join('');
  }
  function htmlBestand(v, inst, teksten) {
    const ref = referentie(v, inst);
    const u = url(v);
    const blokken = (v.blokken || []).map((b) => (b.soort === 'kop1' ? `<h2>${inhoudHtml(b.inhoud) || JE.html(b.tekst)}</h2>` : b.soort === 'kop2' ? `<h3>${inhoudHtml(b.inhoud) || JE.html(b.tekst)}</h3>` : `<p>${inhoudHtml(b.inhoud) || JE.html(b.tekst)}</p>`)).join('\n');
    const noten = Object.keys(v.noten || {}).sort((a, b) => a - b).map((n) => `<p class="noot">(${JE.html(n)}) ${inhoudHtml(v.noten[n])}</p>`).join('\n');
    return `<!doctype html>
<html lang="${JE.html((v.taal || 'nl').toLowerCase())}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${JE.html(ref)}</title>
<style>body{font:17px/1.6 Georgia,Cambria,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1d2330}h1{font-size:1.3rem}h2{font-size:1.1rem;margin-top:2rem}h3{font-size:1rem}.kop{font:14px/1.5 system-ui,sans-serif;color:#545d6e;border-bottom:1px solid #ddd;padding-bottom:.6rem}.noot{font-size:.9em}@media print{body{margin:0}}</style>
</head><body>
<div class="kop"><strong>${JE.html(ref)}</strong><br>${JE.html(v.ecli)}<br><a href="${JE.html(u)}">${JE.html(u)}</a><br>${JE.html(teksten.gedownload)}</div>
<h1>${JE.html(v.rechtscollege || '')} — ${JE.html(v.datumTekst || v.datum || '')}</h1>
${blokken}
${noten ? '<hr>' + noten : ''}
<p class="kop">${JE.html(teksten.bron)}</p>
</body></html>`;
  }

  /** Bestand bewaren op de computer (blob-adres, geen downloads-recht nodig). */
  function bewaarBestand(inhoud, naam, type) {
    const blob = inhoud instanceof Blob ? inhoud : new Blob([inhoud], { type: type || 'text/plain;charset=utf-8' });
    const adres = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = adres; // controle:nagekeken — blob-adres van een bestand dat de extensie zelf maakt
    a.download = naam;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(adres), 10000);
  }

  return { referentie, bestandsnaam, url, referentielijst, csv, tekstBestand, htmlBestand, inhoudHtml, bewaarBestand };
})();
