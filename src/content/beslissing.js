/*
 * Juportal enhanced — leesweergave van een beslissing (content script op /content/ECLI…)
 *
 * FUNCTIES.md: B 42–53, D 61–64, K 90 en 101–106, M 113–114.
 * - De originele Juportal-pagina blijft in de pagina staan (verborgen); één klik op
 *   "Originele weergave" toont ze opnieuw.
 * - Alleen bij een cassatiearrest wordt één extra pagina opgevraagd: de conclusie van het
 *   openbaar ministerie (bestaat ze?), en het resultaat wordt bewaard. De andere taalversie
 *   wordt alleen opgehaald na een klik op "NL en FR naast elkaar".
 * - Opbouw met duidelijke koppen en metagegevens bovenaan, zodat ook een AI-assistent die
 *   de open pagina leest de beslissing goed begrijpt (M 113).
 */
(async function () {
  'use strict';
  const api = JE.api;
  const t = (k, v) => JE.t(k, v);
  const P = JE.patronen;

  let inst;
  try { inst = await JE.opslag.instellingen(); } catch (e) { return; }
  JE.zetTaal(inst.taal);

  // ------------------------------------------------------------------ pagina lezen
  let meta;
  try {
    meta = JE.juportal.leesBeslissing(document);
  } catch (e) {
    if (e instanceof JE.JuportalGewijzigd) meldKort(t('b.nietHerkend'));
    return;
  }
  let tekst = null;
  try { tekst = JE.juportal.leesTekst(document); } catch (e) { tekst = null; }
  const fiches = JE.juportal.leesFiches(document);
  const annotaties = JE.juportal.leesAnnotaties(document) || [];
  const termen = leesTermen();
  const paginaTaal = (/\/content\/[^/]+\/([A-Z]{2})/.exec(location.pathname) || [])[1] || meta.taal || 'NL';

  const s = { lezen: { ...inst.lezen }, conclusie: null, naast: false, termIndex: -1 };
  let root = null; // #je-lees

  if (!inst.herstijlen) { toonTerugknop(); return; }
  bouw();

  // ------------------------------------------------------------------ hulpfuncties
  function meldKort(tekstMelding) {
    const b = document.createElement('div');
    b.className = 'je-terugknop';
    b.textContent = tekstMelding;
    document.body.append(b);
    setTimeout(() => b.remove(), 7000);
  }

  function leesTermen() {
    const m = /#je=(.+)$/.exec(location.hash);
    if (!m) return [];
    try { return JSON.parse(decodeURIComponent(m[1])).filter((x) => typeof x === 'string' && x.length >= 3); } catch (e) { return []; }
  }

  function linkUrl(url) {
    if (inst.linkTaal === 'NL' || inst.linkTaal === 'FR') return url.replace(/\/(NL|FR|DE)(?=$|[?#])/, '/' + inst.linkTaal);
    return url;
  }

  function soortTitel() {
    const tp = P.ecliType[meta.type];
    const soort = meta.type === 'CONC' ? t('b.conclusie') : tp ? (tp[JE.taal] || tp.NL) : meta.soortTitel;
    const datum = meta.datum ? JE.isoNaarTekst(meta.datum, JE.taal) : meta.datumTekst;
    return t('b.titel', { soort, datum });
  }

  function referentieItem() {
    const item = { rechtscollege: rechtscollegeNL(), datum: meta.datum, datumTekst: meta.datumTekst, rolnummer: meta.rolnummer, ecli: meta.ecli };
    const ag = s.conclusie && s.conclusie.bestaat ? (s.conclusie.ag || meta.advocaatGeneraal) : (meta.type === 'CONC' ? meta.advocaatGeneraal : '');
    const titel = s.conclusie && s.conclusie.bestaat ? (s.conclusie.agTitel || meta.advocaatGeneraalTitel) : meta.advocaatGeneraalTitel;
    if (ag) item.conclusie = JE.citaat.conclusieNaam(ag, titel);
    return item;
  }
  /** De citeerwijze is Nederlandstalig: "Cour de cassation" → "Hof van Cassatie". */
  function rechtscollegeNL() {
    if (meta.hofCode && P.hofNamen[meta.hofCode] && meta.hofCode === 'CASS') return P.hofNamen.CASS;
    return meta.rechtscollege;
  }
  function referentie() {
    return JE.citaat.maak(referentieItem(), { sjabloon: inst.citeerSjabloon, afkortingen: inst.afkortingen, taal: 'NL', metConclusie: inst.citeerConclusie });
  }
  function referentieUrl() { return linkUrl(JE.juportal.beslissingUrl(meta.ecli, paginaTaal)); }

  function bestandsnaam(extra) {
    const afk = JE.citaat.afkorting(rechtscollegeNL(), inst.afkortingen);
    const naam = [afk, meta.datum || meta.datumTekst, meta.rolnummer, extra].filter(Boolean).join(' ');
    return naam.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() + '.pdf';
  }

  // ------------------------------------------------------------------ opbouw
  function bouw() {
    root = document.createElement('div');
    root.id = 'je-lees';
    root.className = 'je-ui lees';
    root.setAttribute('lang', paginaTaal.toLowerCase());
    root.innerHTML = `
      <div class="lees-balk" role="toolbar" aria-label="${JE.html(t('b.balk'))}">
        <span class="merk">Juportal enhanced <span>· ${JE.html(t('b.leesweergave'))}</span></span>
        <button type="button" class="klein" data-b="kleiner" title="${JE.html(t('b.kleiner'))}" aria-label="${JE.html(t('b.kleiner'))}">A−</button>
        <button type="button" class="klein" data-b="groter" title="${JE.html(t('b.groter'))}" aria-label="${JE.html(t('b.groter'))}">A+</button>
        <button type="button" class="klein" data-b="instellingen">${JE.html(t('b.instellingen'))}</button>
        <button type="button" class="klein" data-b="ai" title="${JE.html(t('b.ai.uitleg'))}">${JE.html(t('b.ai'))}</button>
        ${meta.pdf ? `<button type="button" class="klein" data-b="pdf" title="${JE.html(t('b.pdf.uitleg'))}">${JE.html(t('b.pdf'))}</button>` : ''}
        <button type="button" class="klein" data-b="print">${JE.html(t('b.print'))}</button>
        ${andereTaal() ? `<button type="button" class="klein" data-b="naast" aria-pressed="false">${JE.html(t('b.naast', { taal: andereTaal().taal }))}</button>` : ''}
        <button type="button" class="klein" data-b="zoeken">${JE.html(t('b.zoekscherm'))}</button>
        <button type="button" class="klein" data-b="origineel">${JE.html(t('b.origineel'))}</button>
      </div>
      <div class="lees-raster">
        <nav class="lees-toc" aria-label="${JE.html(t('b.inhoud'))}"></nav>
        <article class="lees-blad" aria-labelledby="je-titel"></article>
      </div>`;
    document.body.prepend(root);
    document.body.classList.add('je-herstijld');
    pasLezenToe();
    tekenBlad();
    tekenInhoud();
    koppel();
    zoekConclusie();
  }

  function andereTaal() {
    const links = (meta.versiesLinks || []).filter((l) => /\/content\/[^/]+\/(NL|FR|DE)$/.test(l.url) && !l.url.endsWith('/' + paginaTaal));
    if (!links.length) return null;
    const taal = /\/(NL|FR|DE)$/.exec(links[0].url)[1];
    return { url: links[0].url, taal };
  }

  function tekenBlad() {
    const blad = root.querySelector('.lees-blad');
    const metaRijen = [
      ['ECLI', meta.ecli], [t('b.rolnummer'), meta.rolnummer], [t('b.zaak'), meta.zaak], [t('b.kamer'), meta.kamer],
      [t('b.rechtsgebied'), meta.rechtsgebied], [t('b.invoerdatum'), meta.invoerdatum], [t('b.raadplegingen'), meta.raadplegingen],
      [t('b.versies'), meta.versies],
    ].filter(([, w]) => w);
    const pas = annotaties.map((a) => P.beslissing.pasicrisie.exec(a.tekst)).filter(Boolean).map((m) => m[0].trim());
    blad.innerHTML = `
      <p class="hof">${JE.html(meta.rechtscollege)}</p>
      <h1 id="je-titel">${JE.html(soortTitel())}</h1>
      <div class="lees-ref">
        <a class="ref" href="${JE.html(referentieUrl())}">${JE.html(referentie())}</a>
        <button type="button" class="klein" data-b="kopieer" title="${JE.html(t('b.kopieer.uitleg'))}">${JE.html(t('b.kopieer'))}</button>
        ${pas.length ? `<span class="xs zacht">${JE.html(t('b.pasicrisie'))}: ${JE.html(pas.join('; '))}</span>` : ''}
      </div>
      <div class="lees-verwant"></div>
      <details class="blok"><summary>${JE.html(t('b.meta'))}</summary><dl class="meta">${metaRijen.map(([l, w]) => `<dt>${JE.html(l)}</dt><dd>${JE.html(w)}</dd>`).join('')}</dl></details>
      ${fiches.length ? `<details class="blok"><summary>${JE.html(t('b.fiches', { n: fiches.length }))}</summary>${fiches.map(tekenFiche).join('')}</details>` : ''}
      ${annotaties.length ? `<details class="blok"><summary>${JE.html(t('b.annotaties'))}</summary>${annotaties.map((a) => `<p class="klein"><b>${JE.html(a.label)}:</b> ${a.html}</p>`).join('')}</details>` : ''}
      <section class="lees-tekst-sectie" aria-label="${JE.html(t('b.tekst'))}">
        <div class="lees-tekst-wrap"><div class="lees-tekst"></div><div class="lees-noten naast" aria-label="${JE.html(t('b.voetnoten'))}"></div></div>
        <div class="lees-noten onderaan" aria-label="${JE.html(t('b.voetnoten'))}"></div>
      </section>
      <section class="lees-gerelateerd"></section>`;
    tekenVerwant();
    tekenTekst(blad.querySelector('.lees-tekst'), tekst);
    tekenNoten();
    tekenGerelateerd(blad.querySelector('.lees-gerelateerd'));
  }

  function tekenFiche(f) {
    return `<div class="lees-fiche"><h3>${JE.html(f.titel)}</h3>${f.tekst ? `<p>${JE.html(f.tekst)}</p>` : ''}
      ${f.rijen.length ? `<table>${f.rijen.map((r) => `<tr><td>${JE.html(r.label)}</td><td>${r.html}</td></tr>`).join('')}</table>` : ''}</div>`;
  }

  function tekenVerwant() {
    const v = root.querySelector('.lees-verwant');
    const knoppen = [];
    if (meta.type === 'CONC' && (meta.arrestLinks || []).length) {
      knoppen.push(`<a class="knoplink" href="${JE.html(linkUrl(meta.arrestLinks[0].url))}">${JE.html(t('b.naarArrest'))}</a>`);
    }
    if (s.conclusie && s.conclusie.bestaat) {
      const naam = s.conclusie.ag || meta.advocaatGeneraal;
      knoppen.push(`<a class="knoplink" href="${JE.html(linkUrl(s.conclusie.url))}">${JE.html(naam ? t('b.naarConclusieAg', { ag: naam }) : t('b.naarConclusie'))}</a>`);
      if (s.conclusie.pdf) knoppen.push(`<button type="button" class="klein" data-b="pdfConclusie">${JE.html(t('b.pdfConclusie'))}</button>`);
    }
    knoppen.push(`<button type="button" class="klein" data-b="wieCiteert" title="${JE.html(t('b.wieCiteert.uitleg'))}">${JE.html(t('b.wieCiteert'))}</button>`);
    v.innerHTML = knoppen.join('');
  }

  // ------------------------------------------------------------------ tekst
  function tekenTekst(doel, inhoud) {
    if (!inhoud || !inhoud.blokken.length) {
      doel.innerHTML = `<p class="zacht">${JE.html(t('b.geenTekst'))}</p>`;
      return;
    }
    const cass = meta.hofCode === 'CASS' && meta.type === 'ARR';
    let n = 0;
    doel.innerHTML = inhoud.blokken.map((b) => {
      if (b.soort === 'kop1') return `<h2 id="je-k${n++}">${b.html}</h2>`;
      if (b.soort === 'kop2') return `<h3 id="je-k${n++}">${b.html}</h3>`;
      const kern = cass && P.beslissing.kern.some((re) => re.test(b.tekst));
      return `<p${kern ? ' class="kern" title="' + JE.html(t('b.kern.uitleg')) + '"' : ''}>${b.html}</p>`;
    }).join('');
    verrijk(doel, inhoud.noten || {});
  }

  /** Voetnootverwijzingen, ECLI's, rolnummers, wetsartikelen en zoektermen klikbaar maken. */
  function verrijk(doel, noten) {
    const afk = [];
    for (const w of JE.wetboeken.lijst) for (const a of w.afkortingen) afk.push([a, w.juportal]);
    afk.sort((a, b) => b[0].length - a[0].length);
    const afkRe = afk.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\.\s*/g, '\\.\\s*').replace(/\s+/g, '\\s+')).join('|');
    const termRe = termen.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*$/, '[\\p{L}\\p{N}]*')).join('|');
    const delen = [
      '(?<vn>\\((?<vnn>\\d{1,3})\\))',
      '(?<ecli>ECLI:BE:[A-Z0-9]+:\\d{4}:[A-Z0-9.]+[A-Z0-9])',
      '(?<rol>\\b[CPFSD]\\.\\d{2}\\.\\d{4}\\.[NFD]\\b)',
      `(?<art>\\b(?:[Aa]rtikel|[Aa]rt\\.|[Aa]rticle)\\s+(?<artnr>(?:\\d+[a-z]*|[IVXLC]{1,6}\\.\\d+)(?:[.:/]\\d+)*(?:\\s?(?:bis|ter|quater|quinquies|sexies|septies|octies|novies|decies|undecies|duodecies))?)(?:,?\\s*(?:§\\s*\\d+|\\d+(?:e|de|ste)\\s+lid|eerste lid|tweede lid|derde lid|vierde lid|alinéa\\s+(?:\\d+(?:er)?|premier)|al\\.\\s*\\d+(?:er)?))*,?\\s+(?:van (?:het |de )?|du |de la |de l['’])?(?<afk>${afkRe}))`,
    ];
    if (termRe) delen.push(`(?<term>(?<![\\p{L}])(?:${termRe}))`);
    const re = new RegExp(delen.join('|'), 'giu');
    const walker = document.createTreeWalker(doel, NodeFilter.SHOW_TEXT, {
      acceptNode: (k) => (k.parentElement.closest('a, sup') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const knopen = [];
    while (walker.nextNode()) knopen.push(walker.currentNode);
    for (const k of knopen) {
      const tekstK = k.textContent;
      re.lastIndex = 0;
      let m; let laatste = 0; const frag = document.createDocumentFragment(); let iets = false;
      while ((m = re.exec(tekstK))) {
        const g = m.groups;
        let el = null;
        if (g.vn) {
          const nr = g.vnn;
          // Enkel als die voetnoot bestaat, en niet aan het begin van een alinea (opsommingen).
          const begin = m.index === 0 && k === (k.parentElement.firstChild) && k.parentElement.tagName === 'P';
          if (noten[nr] && !begin) {
            el = document.createElement('sup');
            el.className = 'vn';
            el.innerHTML = `<a href="#je-noot-${nr}" id="je-ref-${nr}-${Math.random().toString(36).slice(2, 6)}" data-noot="${nr}" aria-label="${JE.html(t('b.voetnoot', { n: nr }))}">${nr}</a>`;
          }
        } else if (g.ecli) {
          el = document.createElement('a');
          el.className = 'je-ecli';
          el.href = linkUrl(JE.juportal.beslissingUrl(g.ecli, paginaTaal));
          el.textContent = g.ecli;
        } else if (g.rol) {
          el = document.createElement('a');
          el.className = 'je-rol';
          el.href = '#';
          el.dataset.rol = g.rol;
          el.title = t('b.rol.uitleg');
          el.textContent = g.rol;
        } else if (g.art) {
          const wet = (afk.find(([a]) => new RegExp('^' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\.\s*/g, '\\.\\s*').replace(/\s+/g, '\\s+') + '$', 'i').test(g.afk)) || [])[1];
          if (wet) {
            el = document.createElement('a');
            el.className = 'je-art';
            el.href = '#';
            el.dataset.art = g.artnr;
            el.dataset.afk = g.afk;
            el.title = t('b.art.uitleg');
            el.textContent = g.art;
          }
        } else if (g.term) {
          el = document.createElement('mark');
          el.className = 'term';
          el.textContent = g.term;
        }
        if (!el) continue;
        frag.append(tekstK.slice(laatste, m.index), el);
        laatste = m.index + m[0].length;
        iets = true;
      }
      if (iets) { frag.append(tekstK.slice(laatste)); k.replaceWith(frag); }
    }
  }

  function tekenNoten() {
    const noten = (tekst && tekst.noten) || {};
    const nrs = Object.keys(noten).sort((a, b) => a - b);
    const naast = root.querySelector('.lees-noten.naast');
    const onder = root.querySelector('.lees-noten.onderaan');
    const wrap = root.querySelector('.lees-tekst-wrap');
    if (!nrs.length) { naast.innerHTML = ''; onder.innerHTML = ''; wrap.classList.remove('met-zijnoten'); return; }
    const html = (id) => nrs.map((n) => `<div class="lees-noot" id="${id}${n}" data-noot="${n}"><b>${n}</b>${verrijkNoot(noten[n])}</div>`).join('');
    const zij = s.lezen.noten === 'naast';
    wrap.classList.toggle('met-zijnoten', zij);
    naast.hidden = !zij;
    naast.innerHTML = zij ? html('je-noot-') : '';
    // Onderaan: altijd bij "onderaan"; bij "naast" als reserve voor smalle schermen.
    onder.innerHTML = html(zij ? 'je-noot-o-' : 'je-noot-');
    onder.hidden = zij;
    onder.classList.toggle('onderaan-reserve', zij);
    if (zij) requestAnimationFrame(plaatsZijnoten);
  }
  function verrijkNoot(html) {
    const d = document.createElement('div');
    d.innerHTML = html;
    verrijk(d, {});
    return d.innerHTML;
  }

  /** Zijnoten op de hoogte van hun eerste verwijzing, zonder overlapping (B 43). */
  function plaatsZijnoten() {
    const naast = root.querySelector('.lees-noten.naast');
    if (!naast || naast.hidden) return;
    const wrap = root.querySelector('.lees-tekst-wrap');
    const basis = wrap.getBoundingClientRect().top;
    let vrij = 0;
    for (const noot of naast.querySelectorAll('.lees-noot')) {
      const ref = wrap.querySelector(`.lees-tekst a[data-noot="${noot.dataset.noot}"]`);
      const gewenst = ref ? ref.getBoundingClientRect().top - basis - 4 : vrij;
      const top = Math.max(gewenst, vrij);
      noot.style.top = `${top}px`;
      vrij = top + noot.offsetHeight + 8;
    }
    naast.style.height = `${vrij}px`;
    wrap.style.minHeight = `${vrij}px`;
  }

  function tekenGerelateerd(doel) {
    const groepen = [['citeert', t('b.citeert')], ['geciteerdDoor', t('b.geciteerdDoor')]];
    let html = '';
    for (const [sleutel, titel] of groepen) {
      const lijst = (meta.gerelateerd[sleutel] || []).map(ecliOmschrijving).sort((a, b) => b.sort.localeCompare(a.sort));
      if (!lijst.length) continue;
      const perHof = new Map();
      for (const x of lijst) { if (!perHof.has(x.hof)) perHof.set(x.hof, []); perHof.get(x.hof).push(x); }
      html += `<h3>${JE.html(titel)} (${lijst.length})</h3>`;
      for (const [hof, items] of perHof) {
        html += `<p class="xs zacht" style="margin:.4rem 0 .1rem">${JE.html(hof)}</p><ul>${items.map((x) =>
          `<li><a class="je-ecli" href="${JE.html(linkUrl(JE.juportal.beslissingUrl(x.ecli, paginaTaal)))}">${JE.html(x.label)}</a> <span>${JE.html(x.ecli)}</span></li>`).join('')}</ul>`;
      }
    }
    doel.innerHTML = html ? `<details class="blok" open><summary>${JE.html(t('b.gerelateerd'))}</summary>${html}</details>` : '';
  }

  /** ECLI → rechtscollege en datum (B 50). */
  function ecliOmschrijving(ecli) {
    const m = /^ECLI:BE:([A-Z0-9]+):(\d{4}):([A-Z]+)\.(\d{8})?/.exec(ecli) || [];
    const hof = P.hofNamen[m[1]] || m[1] || '?';
    const tp = P.ecliType[m[3]];
    const soort = tp ? (tp[JE.taal] || tp.NL) : (m[3] || '');
    const iso = m[4] ? `${m[4].slice(0, 4)}-${m[4].slice(4, 6)}-${m[4].slice(6, 8)}` : '';
    const datum = iso ? JE.isoNaarTekst(iso, JE.taal) : m[2];
    return { ecli, hof, label: `${soort} ${datum}`.trim(), sort: iso || m[2] || '' };
  }

  // ------------------------------------------------------------------ inhoudstafel en sprongen (B 44, B 48)
  function tekenInhoud() {
    const nav = root.querySelector('.lees-toc');
    const koppen = [...root.querySelectorAll('.lees-blad .lees-tekst h2, .lees-blad .lees-tekst h3')];
    const beoordeling = koppen.find((k) => P.beslissing.sprongBeoordeling.test(k.textContent.trim()));
    const dictum = koppen.find((k) => P.beslissing.sprongDictum.test(k.textContent.trim()));
    const marks = root.querySelectorAll('.lees-blad .lees-tekst mark.term');
    nav.innerHTML = `
      <div class="snel">
        ${beoordeling ? `<button type="button" class="klein" data-spring="${beoordeling.id}">${JE.html(t('b.naarBeoordeling'))}</button>` : ''}
        ${dictum ? `<button type="button" class="klein" data-spring="${dictum.id}">${JE.html(t('b.naarDictum'))}</button>` : ''}
      </div>
      ${marks.length ? `<h2>${JE.html(t('b.zoektermen'))}</h2><div class="snel"><button type="button" class="klein" data-term="-1" aria-label="${JE.html(t('b.vorigeTerm'))}">‹</button>
        <span class="xs" id="je-termteller">${marks.length}</span><button type="button" class="klein" data-term="1" aria-label="${JE.html(t('b.volgendeTerm'))}">›</button></div>` : ''}
      ${koppen.length ? `<h2>${JE.html(t('b.inhoud'))}</h2><ol>${koppen.map((k) => `<li class="${k.tagName === 'H3' ? 'n2' : ''}"><a href="#${k.id}">${JE.html(k.textContent.trim())}</a></li>`).join('')}</ol>` : ''}
      <h2>${JE.html(t('b.legende'))}</h2>
      <p class="xs zacht">${JE.html(meta.hofCode === 'CASS' && meta.type === 'ARR' ? t('b.legendeKern') : t('b.legendeLinks'))}</p>`;
    if ('IntersectionObserver' in window && koppen.length) {
      const io = new IntersectionObserver((items) => {
        for (const it of items) {
          if (it.isIntersecting) {
            nav.querySelectorAll('a.actief').forEach((a) => a.classList.remove('actief'));
            const a = nav.querySelector(`a[href="#${it.target.id}"]`);
            if (a) a.classList.add('actief');
          }
        }
      }, { rootMargin: '0px 0px -70% 0px' });
      koppen.forEach((k) => io.observe(k));
    }
  }

  function springTerm(richting) {
    const marks = [...root.querySelectorAll('.lees-blad .lees-tekst mark.term')];
    if (!marks.length) return;
    marks.forEach((m) => m.classList.remove('huidig'));
    s.termIndex = (s.termIndex + richting + marks.length) % marks.length;
    const m = marks[s.termIndex];
    m.classList.add('huidig');
    m.scrollIntoView({ block: 'center' });
    const teller = root.querySelector('#je-termteller');
    if (teller) teller.textContent = `${s.termIndex + 1} / ${marks.length}`;
  }

  // ------------------------------------------------------------------ leesinstellingen (K 101–106)
  function pasLezenToe() {
    const l = s.lezen;
    root.dataset.leesThema = l.thema;
    root.dataset.leesLetter = l.letter;
    root.style.setProperty('--lees-grootte', `${l.grootte}px`);
    root.style.setProperty('--lees-regel', String(l.regel));
    root.style.setProperty('--lees-breedte', `${l.breedte}ch`);
    root.style.setProperty('--lees-uitlijning', l.uitlijning);
    const tekstEl = root.querySelector('.lees-tekst');
    if (tekstEl) tekstEl.classList.toggle('geen-auto', !l.autoMarkeringen);
  }
  let bewaarTimer;
  function bewaarLezen() {
    clearTimeout(bewaarTimer);
    bewaarTimer = setTimeout(() => JE.opslag.bewaarInstellingen({ lezen: s.lezen }), 400);
  }
  function wijzigLezen(deel) {
    const notenVoor = s.lezen.noten;
    Object.assign(s.lezen, deel);
    pasLezenToe();
    if (deel.noten && deel.noten !== notenVoor) tekenNoten(); else requestAnimationFrame(plaatsZijnoten);
    bewaarLezen();
  }

  function openInstellingen() {
    let d = root.querySelector('dialog.lees-instellingen-dlg');
    if (!d) {
      d = document.createElement('dialog');
      d.className = 'lees-instellingen-dlg';
      d.setAttribute('aria-labelledby', 'je-li-titel');
      d.innerHTML = `<h2 id="je-li-titel">${JE.html(t('li.titel'))}</h2>
        <div class="lees-instellingen">
          <label class="rij2"><span>${JE.html(t('li.letter'))}</span><select data-l="letter">
            <option value="serif">${JE.html(t('li.serif'))}</option><option value="sans">${JE.html(t('li.sans'))}</option><option value="leesbaar">${JE.html(t('li.leesbaar'))}</option></select></label>
          <label class="rij2"><span>${JE.html(t('li.grootte'))} <output data-o="grootte"></output></span><input type="range" min="14" max="28" step="1" data-l="grootte"></label>
          <label class="rij2"><span>${JE.html(t('li.regel'))} <output data-o="regel"></output></span><input type="range" min="1.3" max="2.1" step="0.1" data-l="regel"></label>
          <label class="rij2"><span>${JE.html(t('li.breedte'))} <output data-o="breedte"></output></span><input type="range" min="50" max="110" step="2" data-l="breedte"></label>
          <label class="rij2"><span>${JE.html(t('li.uitlijning'))}</span><select data-l="uitlijning"><option value="left">${JE.html(t('li.links'))}</option><option value="justify">${JE.html(t('li.uitgevuld'))}</option></select></label>
          <label class="rij2"><span>${JE.html(t('li.thema'))}</span><select data-l="thema"><option value="licht">${JE.html(t('li.licht'))}</option><option value="sepia">${JE.html(t('li.sepia'))}</option><option value="donker">${JE.html(t('li.donker'))}</option></select></label>
          <label class="rij2"><span>${JE.html(t('li.noten'))}</span><select data-l="noten"><option value="naast">${JE.html(t('li.naast'))}</option><option value="onderaan">${JE.html(t('li.onderaan'))}</option></select></label>
          <label class="rij"><input type="checkbox" data-l="autoMarkeringen"> <span>${JE.html(t('li.auto'))}</span></label>
          <p class="hint">${JE.html(t('li.hint'))}</p>
        </div>
        <div class="onderaan"><button type="button" data-li="standaard">${JE.html(t('li.standaard'))}</button><button type="button" class="primair" data-li="sluit">${JE.html(t('sluiten'))}</button></div>`;
      root.append(d);
      d.addEventListener('input', (e) => {
        const el = e.target.closest('[data-l]');
        if (!el) return;
        const k = el.dataset.l;
        const w = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
        wijzigLezen({ [k]: w });
        vulInstellingen(d);
      });
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-li]');
        if (!b) return;
        if (b.dataset.li === 'sluit') d.close();
        else { wijzigLezen({ ...JE.opslag.STANDAARD_INSTELLINGEN.lezen }); vulInstellingen(d); }
      });
    }
    vulInstellingen(d);
    d.showModal();
  }
  function vulInstellingen(d) {
    for (const el of d.querySelectorAll('[data-l]')) {
      const w = s.lezen[el.dataset.l];
      if (el.type === 'checkbox') el.checked = !!w; else el.value = w;
    }
    d.querySelector('[data-o="grootte"]').textContent = `${s.lezen.grootte} px`;
    d.querySelector('[data-o="regel"]').textContent = String(s.lezen.regel);
    d.querySelector('[data-o="breedte"]').textContent = `${s.lezen.breedte}`;
  }

  // ------------------------------------------------------------------ Kopieer voor AI (M 114)
  function platteTekst(metNoten, metFiches) {
    const regels = [];
    regels.push(`${meta.rechtscollege} — ${soortTitel()}`, `ECLI: ${meta.ecli}`);
    if (meta.rolnummer) regels.push(`${t('b.rolnummer')}: ${meta.rolnummer}`);
    if (meta.advocaatGeneraal) regels.push(`${meta.advocaatGeneraalTitel || 'Advocaat-generaal'}: ${meta.advocaatGeneraal}`);
    if (metFiches) for (const f of fiches) if (f.tekst) regels.push(`${f.titel}: ${f.tekst}`);
    regels.push('');
    for (const b of (tekst && tekst.blokken) || []) regels.push(b.soort === 'p' ? b.tekst : `\n## ${b.tekst}`);
    const noten = (tekst && tekst.noten) || {};
    if (metNoten && Object.keys(noten).length) {
      regels.push('', t('b.voetnoten') + ':');
      for (const n of Object.keys(noten).sort((a, b) => a - b)) {
        const d = document.createElement('div'); d.innerHTML = noten[n];
        regels.push(`(${n}) ${JE.schoon(d.textContent)}`);
      }
    }
    return regels.join('\n');
  }

  function openAi() {
    let d = root.querySelector('dialog.lees-ai');
    if (!d) {
      d = document.createElement('dialog');
      d.className = 'lees-ai';
      d.setAttribute('aria-labelledby', 'je-ai-titel');
      root.append(d);
      d.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-ai]');
        if (!b) return;
        if (b.dataset.ai === 'sluit') { d.close(); return; }
        const gekozen = d.querySelector('input[name="je-ai"]:checked');
        const opdracht = gekozen && gekozen.value === 'eigen' ? d.querySelector('textarea').value.trim() : (gekozen ? gekozen.value : '');
        const inhoud = [opdracht, '', '---', referentie(), referentieUrl(), '', platteTekst(d.querySelector('[data-ai-noten]').checked, d.querySelector('[data-ai-fiches]').checked)].join('\n');
        try {
          await navigator.clipboard.writeText(inhoud);
          b.textContent = t('b.ai.gekopieerd');
          setTimeout(() => { b.textContent = t('b.ai.kopieer'); }, 2500);
        } catch (err) { b.textContent = t('m.kopieerFout'); }
      });
    }
    const opdrachten = inst.aiOpdrachten || [];
    d.innerHTML = `<h2 id="je-ai-titel">${JE.html(t('b.ai'))}</h2>
      <p class="hint">${JE.html(t('b.ai.intro'))}</p>
      <div class="lees-ai">
        ${opdrachten.map((o, i) => `<label class="rij"><input type="radio" name="je-ai" value="${JE.html(o)}"${i === 0 ? ' checked' : ''}> <span>${JE.html(o)}</span></label>`).join('')}
        <label class="rij"><input type="radio" name="je-ai" value="eigen"> <span>${JE.html(t('b.ai.eigen'))}</span></label>
        <textarea aria-label="${JE.html(t('b.ai.eigen'))}"></textarea>
        <label class="rij"><input type="checkbox" data-ai-noten checked> <span>${JE.html(t('b.ai.noten'))}</span></label>
        <label class="rij"><input type="checkbox" data-ai-fiches> <span>${JE.html(t('b.ai.fiches'))}</span></label>
        <p class="hint">${JE.html(t('b.ai.privacy'))}</p>
      </div>
      <div class="onderaan"><button type="button" data-ai="sluit">${JE.html(t('sluiten'))}</button><button type="button" class="primair" data-ai="kopieer">${JE.html(t('b.ai.kopieer'))}</button></div>`;
    d.querySelector('textarea').addEventListener('focus', () => { d.querySelector('input[value="eigen"]').checked = true; });
    d.showModal();
  }

  // ------------------------------------------------------------------ conclusie OM (B 52, D 61)
  async function zoekConclusie() {
    if (!(meta.hofCode === 'CASS' && meta.type === 'ARR')) return;
    const concEcli = meta.ecli.replace(':ARR.', ':CONC.');
    const sleutel = 'conclusie:' + concEcli;
    let info = await JE.opslag.lees(sleutel, null);
    if (!info || Date.now() - info.tijd > 7 * 24 * 3600 * 1000) {
      const url = JE.juportal.beslissingUrl(concEcli, paginaTaal);
      info = { tijd: Date.now(), bestaat: false, url };
      try {
        const r = await fetch(url, { credentials: 'include' });
        if (r.ok) {
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          const c = JE.juportal.leesBeslissing(doc);
          if (c.ecli === concEcli) Object.assign(info, { bestaat: true, ag: c.advocaatGeneraal, agTitel: c.advocaatGeneraalTitel, pdf: c.pdf });
        }
      } catch (e) { /* geen conclusie of niet bereikbaar */ }
      await JE.opslag.schrijf(sleutel, info);
    }
    s.conclusie = info;
    if (info.bestaat) {
      tekenVerwant();
      const ref = root.querySelector('.lees-ref a.ref');
      if (ref) ref.textContent = referentie();
    }
  }

  // ------------------------------------------------------------------ NL en FR naast elkaar (B 51)
  async function wisselNaast(knop) {
    const raster = root.querySelector('.lees-raster');
    const bestaand = raster.querySelector('.lees-blad.tweede');
    if (bestaand) { bestaand.remove(); raster.classList.remove('naast'); knop.setAttribute('aria-pressed', 'false'); requestAnimationFrame(plaatsZijnoten); return; }
    const ander = andereTaal();
    knop.disabled = true;
    const blad = document.createElement('article');
    blad.className = 'lees-blad tweede';
    blad.setAttribute('lang', ander.taal.toLowerCase());
    blad.innerHTML = `<p class="hof">${JE.html(ander.taal)}</p><p class="zacht">${JE.html(t('b.laden'))}</p>`;
    raster.append(blad);
    raster.classList.add('naast');
    knop.setAttribute('aria-pressed', 'true');
    try {
      const sleutel = 'pagina:' + ander.url;
      let html = (await JE.opslag.cacheLees(sleutel) || {}).data;
      if (!html) {
        const r = await fetch(ander.url, { credentials: 'include' });
        if (!r.ok) throw new Error(String(r.status));
        html = await r.text();
        await JE.opslag.cacheSchrijf(sleutel, html, 7 * 24 * 3600 * 1000);
      }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const m2 = JE.juportal.leesBeslissing(doc);
      const t2 = JE.juportal.leesTekst(doc);
      blad.innerHTML = `<p class="hof">${JE.html(m2.rechtscollege)}</p><h2 style="font-size:var(--t-l)">${JE.html(m2.soortTitel)} ${JE.html(m2.datumTekst)}</h2><div class="lees-tekst"></div>`;
      tekenTekst(blad.querySelector('.lees-tekst'), t2 ? { blokken: t2.blokken, noten: {} } : null);
    } catch (e) {
      blad.innerHTML = `<p class="zacht">${JE.html(t('b.naastFout'))}</p>`;
    }
    knop.disabled = false;
    requestAnimationFrame(plaatsZijnoten);
  }

  // ------------------------------------------------------------------ pdf (D 63)
  async function downloadPdf(url, naam, knop) {
    const oud = knop.textContent;
    knop.disabled = true;
    knop.textContent = t('b.laden');
    try {
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = naam;
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    } catch (e) {
      window.open(url, '_blank', 'noopener');
    }
    knop.disabled = false;
    knop.textContent = oud;
  }

  // ------------------------------------------------------------------ originele weergave (K 90)
  function toonTerugknop() {
    let b = document.querySelector('.je-terugknop[data-terug]');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'je-terugknop';
      b.dataset.terug = '1';
      b.textContent = t('b.leesweergaveKnop');
      b.addEventListener('click', () => {
        b.remove();
        if (!root) bouw(); else document.body.classList.add('je-herstijld');
      });
      document.body.append(b);
    }
  }

  // ------------------------------------------------------------------ gebeurtenissen
  function openZoeken(z) {
    api.runtime.sendMessage({ type: 'je:openZoeken', z }).catch(() => {});
  }

  function koppel() {
    root.addEventListener('click', (e) => {
      const el = e.target.closest('button, a');
      if (!el || !root.contains(el)) return;
      const d = el.dataset;
      if (d.b === 'kleiner' || d.b === 'groter') wijzigLezen({ grootte: Math.max(14, Math.min(28, s.lezen.grootte + (d.b === 'groter' ? 1 : -1))) });
      else if (d.b === 'instellingen') openInstellingen();
      else if (d.b === 'ai') openAi();
      else if (d.b === 'pdf') downloadPdf(meta.pdf, bestandsnaam(), el);
      else if (d.b === 'pdfConclusie') downloadPdf(s.conclusie.pdf, bestandsnaam('concl'), el);
      else if (d.b === 'print') window.print();
      else if (d.b === 'naast') wisselNaast(el);
      else if (d.b === 'zoeken') openZoeken({});
      else if (d.b === 'wieCiteert') openZoeken({ ecli: meta.ecli, ecliAangehaald: true });
      else if (d.b === 'origineel') { document.body.classList.remove('je-herstijld'); toonTerugknop(); window.scrollTo(0, 0); }
      else if (d.b === 'kopieer') {
        JE.citaat.kopieer(referentie(), referentieUrl()).then(() => { el.textContent = t('bewaard.gekopieerd'); setTimeout(() => { el.textContent = t('b.kopieer'); }, 2500); });
      } else if (d.spring) { e.preventDefault(); root.querySelector('#' + d.spring).scrollIntoView({ block: 'start' }); }
      else if (d.term) springTerm(Number(d.term));
      else if (d.rol) { e.preventDefault(); openZoeken({ rolnummer: d.rol }); }
      else if (d.art) { e.preventDefault(); openZoeken({ wetsartikelTekst: `art. ${d.art} ${d.afk}` }); }
      else if (d.noot) {
        e.preventDefault();
        toonNoot(d.noot, el);
      }
    });
    // Nummer en voetnoot lichten samen op (B 43).
    const licht = (e, aan) => {
      const el = e.target.closest && e.target.closest('[data-noot]');
      if (!el) return;
      root.querySelectorAll(`[data-noot="${el.dataset.noot}"]`).forEach((x) => x.classList.toggle('licht', aan));
    };
    root.addEventListener('mouseover', (e) => licht(e, true));
    root.addEventListener('mouseout', (e) => licht(e, false));
    root.addEventListener('focusin', (e) => licht(e, true));
    root.addEventListener('focusout', (e) => licht(e, false));
    window.addEventListener('resize', () => requestAnimationFrame(plaatsZijnoten));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => plaatsZijnoten());

    // Bij kopiëren van tekst de referentie toevoegen (D 62).
    document.addEventListener('copy', (e) => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !document.body.classList.contains('je-herstijld')) return;
      const anker = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      if (!anker || !anker.closest('.lees-tekst, .lees-noten')) return;
      const ref = referentie();
      const url = referentieUrl();
      const div = document.createElement('div');
      div.append(sel.getRangeAt(0).cloneContents());
      e.clipboardData.setData('text/plain', `${sel.toString()}\n\n${ref}`);
      e.clipboardData.setData('text/html', `${div.innerHTML}<p><a href="${JE.html(url)}">${JE.html(ref)}</a></p>`);
      e.preventDefault();
    });

    // Sneltoetsen in de leesweergave.
    document.addEventListener('keydown', (e) => {
      if (!document.body.classList.contains('je-herstijld') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.matches('input, textarea, select') || root.querySelector('dialog[open]')) return;
      if (e.key === 'n') springTerm(1);
      else if (e.key === 'N') springTerm(-1);
      else if (e.key === '+') wijzigLezen({ grootte: Math.min(28, s.lezen.grootte + 1) });
      else if (e.key === '-') wijzigLezen({ grootte: Math.max(14, s.lezen.grootte - 1) });
    });
    if (termen.length) setTimeout(() => springTerm(1), 300);
  }

  /** Voetnoot tonen: naast de tekst (scrollen en oplichten) of als venstertje (smal scherm / onderaan). */
  function toonNoot(nr, bron) {
    const zij = root.querySelector(`.lees-noten.naast:not([hidden]) #je-noot-${nr}`);
    if (zij && zij.offsetParent) {
      zij.classList.add('licht');
      setTimeout(() => zij.classList.remove('licht'), 1600);
      return;
    }
    root.querySelectorAll('.lees-popnoot').forEach((p) => p.remove());
    const bronNoot = root.querySelector(`.lees-noten.onderaan [data-noot="${nr}"]`);
    if (!bronNoot) return;
    const pop = document.createElement('div');
    pop.className = 'lees-popnoot';
    pop.setAttribute('role', 'note');
    pop.innerHTML = bronNoot.innerHTML;
    const r = bron.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    pop.style.top = `${r.bottom - rr.top + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left - rr.left - 20, rr.width - 430))}px`;
    root.append(pop);
    const weg = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('click', weg, true); } };
    setTimeout(() => document.addEventListener('click', weg, true), 0);
  }
})();
