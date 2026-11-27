// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — venster "Download selectie" (R 6, L 107–112, M 115), gedeeld door het zoekscherm en de
 * bibliotheek. Juportal ontzien (regel 3): één voor één met pauze, eerst de tijdelijke opslag,
 * voortgangsbalk, annuleren, standaard maximum 50 per keer met waarschuwing; mislukte beslissingen
 * worden op het einde getoond met "Opnieuw proberen".
 *
 * Geen pdf-bibliotheek: in het zip-bestand komt de officiële pdf van Juportal waar die bestaat,
 * anders een nette HTML-versie van de tekst. Het gebundelde document opent als afdrukklare pagina
 * met inhoudstafel (links naar elke beslissing); "Afdrukken → Opslaan als pdf" maakt er een pdf van.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.download = (function () {
  const el = JE.el;
  const t = (k, v) => JE.t(k, v);

  /**
   * items: [{ ecli, rechtscollege, hofCode, datum, datumTekst, rolnummer, taal, url }]
   * inst: instellingen; opties: { bron: 'resultaten'|'bibliotheek', tekstUitBibliotheek: async ecli → v|null }
   */
  function open(items, inst, opties) {
    const o = opties || {};
    // Beleid van de IT-dienst (review BR6-03): export kan centraal uitgezet worden.
    if (!items.length || !inst.beleid || inst.beleid.exportToegestaan === false) return;
    const dlg = el('dialog', { klasse: 'download-dlg', 'aria-labelledby': 'dlTitel' });
    const keuze = (naam, waarde, label, uitleg, aan) => el('label', { klasse: 'keuze-rij' },
      el('input', { type: 'radio', name: naam, value: waarde, checked: !!aan }), ' ',
      el('span', null, el('strong', null, label), uitleg ? [el('br'), el('small', { klasse: 'zacht' }, uitleg)] : null));
    const max = JE.ophalen.MAX_STANDAARD;
    const teVeel = items.length > max;
    JE.vervang(dlg,
      el('h2', { id: 'dlTitel' }, t('dl.titel', { n: items.length })),
      el('fieldset', null, el('legend', null, t('dl.vorm')),
        keuze('vorm', 'zip', t('dl.zip'), t('dl.zip.uitleg'), true),
        keuze('vorm', 'bundel', t('dl.bundel'), t('dl.bundel.uitleg')),
        keuze('vorm', 'refs', t('dl.refs'), t('dl.refs.uitleg')),
        keuze('vorm', 'csv', t('dl.csv'), t('dl.csv.uitleg')),
        inst.beleid.aiToegestaan !== false ? keuze('vorm', 'tekst', t('dl.tekst'), t('dl.tekst.uitleg')) : null),
      el('details', { klasse: 'dl-opties' }, el('summary', null, t('dl.opties')),
        el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', name: 'conclusie' }), ' ', t('dl.conclusie')),
        el('label', { klasse: 'veld' }, el('span', null, t('dl.taal')),
          el('select', { name: 'taal' }, el('option', { value: 'origineel' }, t('dl.taal.origineel')), el('option', { value: 'NL' }, 'NL'), el('option', { value: 'FR' }, 'FR'))),
        el('label', { klasse: 'veld' }, el('span', null, t('dl.volgorde')),
          el('select', { name: 'volgorde' }, el('option', { value: 'lijst' }, t('dl.volgorde.lijst')), el('option', { value: 'datum' }, t('dl.volgorde.datum')), el('option', { value: 'hof' }, t('dl.volgorde.hof'))))),
      teVeel ? el('p', { klasse: 'let-op-tekst' }, t('dl.teVeel', { n: items.length, max }),
        el('label', { klasse: 'rij' }, el('input', { type: 'checkbox', name: 'alle' }), ' ', t('dl.toch', { n: Math.min(items.length, 200) }))) : null,
      el('p', { klasse: 'hint' }, t('dl.ontzien')),
      el('div', { klasse: 'dl-voortgang', hidden: true },
        el('progress', { max: '100', value: '0' }), el('p', { klasse: 'dl-status', role: 'status' })),
      el('div', { klasse: 'dl-uitslag' }),
      el('div', { klasse: 'knoppen' },
        el('button', { type: 'button', klasse: 'primair', data: { dl: 'start' } }, t('dl.start')),
        el('button', { type: 'button', data: { dl: 'stop' }, hidden: true }, t('dl.annuleer')),
        el('button', { type: 'button', data: { dl: 'sluit' } }, t('sluiten'))));
    document.body.append(dlg);
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
    let ctrl = null;

    async function start(lijst) {
      const vorm = dlg.querySelector('input[name="vorm"]:checked').value;
      const taalKeuze = dlg.querySelector('select[name="taal"]').value;
      const volgorde = dlg.querySelector('select[name="volgorde"]').value;
      const conclusie = dlg.querySelector('input[name="conclusie"]').checked;
      const alle = dlg.querySelector('input[name="alle"]');
      let sel = [...lijst];
      if (volgorde === 'datum') sel.sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
      if (volgorde === 'hof') sel = JE.bibliotheek.sorteer(sel, 'auto');
      if (!lijst.herhaling) sel = sel.slice(0, alle && alle.checked ? 200 : max);
      const taalVan = (x) => (taalKeuze === 'origineel' ? (x.taal || 'NL') : taalKeuze);

      // Alleen gegevens, geen ophalen: referentielijst en tabel.
      if (vorm === 'refs') {
        const r = JE.uitvoer.referentielijst(sel, inst);
        await JE.citaat.kopieerHtml(r.tekst, r.html);
        JE.vervang(dlg.querySelector('.dl-uitslag'), el('p', { klasse: 'ok-tekst', role: 'status' }, t('dl.refs.klaar', { n: sel.length })),
          el('button', { type: 'button', klasse: 'klein', data: { dl: 'refsBestand' } }, t('dl.refs.bestand')));
        dlg._refs = r.tekst;
        return;
      }
      if (vorm === 'csv') {
        JE.uitvoer.bewaarBestand(JE.uitvoer.csv(sel, inst, [t('dl.k.ref'), t('dl.k.hof'), t('dl.k.datum'), t('dl.k.rol'), 'ECLI', 'URL']), `MJGA-selectie-${vandaag()}.csv`, 'text/csv;charset=utf-8');
        JE.vervang(dlg.querySelector('.dl-uitslag'), el('p', { klasse: 'ok-tekst', role: 'status' }, t('dl.klaar')));
        return;
      }

      // Ophalen, één voor één.
      ctrl = new AbortController();
      zetBezig(true);
      const bestanden = []; const verzameld = [];
      const balk = dlg.querySelector('progress'); const status = dlg.querySelector('.dl-status');
      const uitslag = await JE.ophalen.reeks(sel, async (x) => {
        const taal = taalVan(x);
        let v = o.tekstUitBibliotheek ? await o.tekstUitBibliotheek(x.ecli, taal) : null;
        let uitCache = true;
        if (!v) { v = await JE.ophalen.beslissing(x.ecli, taal, { signaal: ctrl.signal }); uitCache = !!v.uitCache; }
        v = { ...x, ...v, rechtscollege: v.rechtscollege || x.rechtscollege, rolnummer: v.rolnummer || x.rolnummer };
        let concl = null;
        if (conclusie && v.hofCode === 'CASS' && v.type === 'ARR') {
          const ce = v.ecli.replace(':ARR.', ':CONC.');
          try { concl = await JE.ophalen.beslissing(ce, taal, { signaal: ctrl.signal }); uitCache = uitCache && !!concl.uitCache; } catch (e) { concl = null; }
        }
        if (vorm === 'zip') {
          const pdf = await JE.ophalen.pdf(v, ctrl.signal).catch(() => null);
          if (pdf) { bestanden.push({ naam: JE.uitvoer.bestandsnaam(v, inst, '.pdf'), data: pdf }); uitCache = false; }
          else bestanden.push({ naam: JE.uitvoer.bestandsnaam(v, inst, '.html'), data: JE.uitvoer.htmlBestand(v, inst, htmlTeksten()) });
          if (concl) {
            const cpdf = await JE.ophalen.pdf(concl, ctrl.signal).catch(() => null);
            bestanden.push(cpdf ? { naam: JE.uitvoer.bestandsnaam(v, inst, ' concl.pdf'), data: cpdf }
              : { naam: JE.uitvoer.bestandsnaam(v, inst, ' concl.html'), data: JE.uitvoer.htmlBestand({ ...concl, rechtscollege: concl.rechtscollege || v.rechtscollege }, inst, htmlTeksten()) });
          }
        } else verzameld.push({ v, concl });
        return { uitCache };
      }, {
        signaal: ctrl.signal,
        voortgang: (i, n, x) => {
          balk.value = String(Math.round((i / n) * 100));
          status.textContent = x ? t('dl.bezig', { i: i + 1, n, naam: JE.uitvoer.bestandsnaam(x, inst, '') }) : t('dl.verwerken');
        },
      });
      zetBezig(false);
      if (vorm === 'zip' && bestanden.length) JE.uitvoer.bewaarBestand(JE.zip.maak(bestanden), `MJGA-selectie-${vandaag()}.zip`);
      if (vorm === 'bundel' && verzameld.length) openBundel(verzameld);
      if (vorm === 'tekst' && verzameld.length) {
        const tekst = verzameld.map(({ v, concl }) => JE.uitvoer.tekstBestand(v, inst) + (concl ? '\n\n' + JE.uitvoer.tekstBestand(concl, inst) : '')).join('\n\n==========\n\n');
        JE.uitvoer.bewaarBestand(tekst, `MJGA-selectie-${vandaag()}.txt`);
      }
      toonUitslag(uitslag);
    }

    function htmlTeksten() {
      return { gedownload: t('dl.gedownload', { datum: new Date().toLocaleDateString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE') }), bron: t('dl.bronTekst') };
    }

    /** Eén afdrukklaar document met inhoudstafel (links binnen het document). */
    function openBundel(verzameld) {
      const delen = verzameld.map(({ v, concl }, i) => {
        const ref = JE.uitvoer.referentie(v, inst);
        const stuk = (x, id) => `<section id="${id}" class="besl"><p class="kop"><strong>${JE.html(JE.uitvoer.referentie(x, inst))}</strong><br>${JE.html(x.ecli)} · <a href="${JE.html(JE.uitvoer.url(x))}">${JE.html(JE.uitvoer.url(x))}</a></p>`
          + (x.blokken || []).map((b) => (b.soort === 'kop1' ? `<h3>${JE.uitvoer.inhoudHtml(b.inhoud) || JE.html(b.tekst)}</h3>` : b.soort === 'kop2' ? `<h4>${JE.uitvoer.inhoudHtml(b.inhoud) || JE.html(b.tekst)}</h4>` : `<p>${JE.uitvoer.inhoudHtml(b.inhoud) || JE.html(b.tekst)}</p>`)).join('')
          + (Object.keys(x.noten || {}).length ? '<hr>' + Object.keys(x.noten).sort((a, b) => a - b).map((n) => `<p class="noot">(${JE.html(n)}) ${JE.uitvoer.inhoudHtml(x.noten[n])}</p>`).join('') : '')
          + '</section>';
        return { toc: `<li><a href="#b${i}">${JE.html(ref)}</a>${concl ? ` — <a href="#c${i}">${JE.html(t('dl.concl'))}</a>` : ''}</li>`, html: stuk(v, 'b' + i) + (concl ? stuk({ ...concl, rechtscollege: concl.rechtscollege || v.rechtscollege }, 'c' + i) : '') };
      });
      const html = `<!doctype html><html lang="${JE.taal === 'FR' ? 'fr' : 'nl'}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${JE.html(t('dl.bundelTitel', { n: verzameld.length }))}</title>
<style>
body{font:16px/1.55 Georgia,Cambria,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1d2330}
h1{font-size:1.4rem}h3{font-size:1.05rem;margin-top:1.6rem}h4{font-size:1rem}
.kop{font:13px/1.5 system-ui,sans-serif;color:#545d6e;border-bottom:1px solid #ddd;padding-bottom:.5rem}
.noot{font-size:.88em}.besl{page-break-before:always;break-before:page}
.uitleg{font:14px/1.5 system-ui,sans-serif;background:#eef3fb;padding:.6rem .8rem;border-radius:6px}
@media print{.uitleg{display:none}body{margin:0}}
</style>
</head><body><p class="uitleg">${JE.html(t('dl.bundelUitleg'))}</p>
<h1>${JE.html(t('dl.bundelTitel', { n: verzameld.length }))}</h1><p class="kop">${JE.html(htmlTeksten().gedownload)}</p>
<h2>${JE.html(t('b.inhoud'))}</h2><ol>${delen.map((d) => d.toc).join('')}</ol>
${delen.map((d) => d.html).join('\n')}
<p class="kop">${JE.html(t('dl.bronTekst'))}</p></body></html>`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const adres = URL.createObjectURL(blob);
      // Openen zonder verband met deze pagina (noopener, review BR6-04); de pagina heeft geen scripts (CSP default-src 'none').
      const a = document.createElement('a');
      a.href = adres; // controle:nagekeken — blob-adres van een document dat de extensie zelf maakt
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(adres), 120000);
    }

    function toonUitslag(u) {
      const doel = dlg.querySelector('.dl-uitslag');
      dlg.querySelector('.dl-status').textContent = '';
      const mislukt = u.mislukt.map((m) => m.item);
      JE.vervang(doel,
        el('p', { klasse: u.mislukt.length ? 'let-op-tekst' : 'ok-tekst', role: 'status' },
          u.geannuleerd ? t('dl.geannuleerd', { n: u.gelukt.length }) : t('dl.resultaat', { ok: u.gelukt.length, n: u.gelukt.length + u.mislukt.length })),
        mislukt.length ? [el('ul', { klasse: 'klein' }, u.mislukt.map((m) => el('li', null, `${JE.uitvoer.bestandsnaam(m.item, inst, '')} — ${m.fout}`))),
          el('button', { type: 'button', klasse: 'klein', data: { dl: 'opnieuw' } }, t('dl.opnieuw', { n: mislukt.length }))] : null);
      dlg._mislukt = mislukt;
    }

    function zetBezig(aan) {
      dlg.querySelector('.dl-voortgang').hidden = !aan && !dlg.querySelector('progress').value;
      dlg.querySelector('[data-dl="start"]').disabled = aan;
      dlg.querySelector('[data-dl="stop"]').hidden = !aan;
    }

    dlg.addEventListener('click', (e) => {
      const k = e.target.closest('button[data-dl]');
      if (!k || !e.isTrusted) return;
      const a = k.dataset.dl;
      if (a === 'start') start(items);
      else if (a === 'stop' && ctrl) ctrl.abort();
      else if (a === 'sluit') { if (ctrl) ctrl.abort(); dlg.close(); }
      else if (a === 'opnieuw' && dlg._mislukt) { const l = [...dlg._mislukt]; l.herhaling = true; start(l); }
      else if (a === 'refsBestand') JE.uitvoer.bewaarBestand(dlg._refs || '', `MJGA-referenties-${vandaag()}.txt`);
    });
  }

  const vandaag = () => new Date().toISOString().slice(0, 10);

  return { open };
})();
