/*
 * Juportal enhanced — keuzelijst "Wetboek of wet" (FUNCTIES.md, sectie N, punt 117 en 124)
 *
 * - doorzoekbaar terwijl je typt, ook op afkortingen (WIB, CIR, Ger.W., C.jud., …);
 * - gegroepeerd; favorieten bovenaan (★ om aan te passen);
 * - aantal publicaties apart; items zonder publicaties verborgen (op vraag te tonen);
 * - leesbare labels (tikfouten van Juportal verbeterd, de waarde blijft die van Juportal);
 * - meerdere keuzes; varianten van hetzelfde rechtsbeginsel met één klik.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.WetboekLijst = class {
  /**
   * @param {HTMLElement} houder
   * @param {object} o { items: [{waarde, tekst, aantal}], gekozen: Set(waarden), favorieten: Set(labels),
   *                     bijWijziging(), bijFavoriet(label) }
   */
  constructor(houder, o) {
    this.houder = houder;
    this.o = o;
    this.gekozen = o.gekozen || new Set();
    this.filterTekst = '';
    this.toonLeeg = false;
    this.bouw();
  }

  bouw() {
    const t = JE.t;
    this.houder.innerHTML = `<div class="keuzelijst wetboeklijst">
      <input type="search" class="filter" placeholder="${JE.html(t('wl.filter'))}" aria-label="${JE.html(t('wl.filter'))}">
      <div class="wl-inhoud" role="group" aria-label="${JE.html(t('wl.aria'))}"></div>
      <label class="meer"><input type="checkbox" class="wl-leeg"> ${JE.html(t('wl.leeg'))}</label>
    </div>`;
    this.filter = this.houder.querySelector('.filter');
    this.inhoud = this.houder.querySelector('.wl-inhoud');
    this.filter.addEventListener('input', () => { this.filterTekst = this.filter.value; this.teken(); });
    this.houder.querySelector('.wl-leeg').addEventListener('change', (e) => { this.toonLeeg = e.target.checked; this.teken(); });
    this.inhoud.addEventListener('change', (e) => {
      const v = e.target.closest('input[type=checkbox]');
      if (!v) return;
      const waarden = v.dataset.waarden.split('\n');
      for (const w of waarden) { if (v.checked) this.gekozen.add(w); else this.gekozen.delete(w); }
      this.o.bijWijziging && this.o.bijWijziging();
      this.teken();
    });
    this.inhoud.addEventListener('click', (e) => {
      const ster = e.target.closest('button.ster');
      if (ster) { e.preventDefault(); this.o.bijFavoriet && this.o.bijFavoriet(ster.dataset.label); }
    });
    this.teken();
  }

  zetItems(items) { this.o.items = items || []; this.teken(); }
  zetGekozen(waarden) { this.gekozen = new Set((waarden || []).map(String)); this.teken(); }

  /** Zoektekst voor een item: leesbaar label + afkortingen, zonder punten/spaties/accenten. */
  static sleutel(tekst) { return JE.zonderAccenten(tekst).replace(/[.\s]/g, ''); }

  past(item, woorden) {
    if (!woorden.length) return true;
    const info = JE.wetboeken.info(item.tekst);
    const hooi = JE.WetboekLijst.sleutel(JE.wetboeken.leesbaar(item.tekst) + ' ' + (info ? info.afkortingen.join(' ') : ''));
    return woorden.every((w) => hooi.includes(w));
  }

  /** Bundels: identieke labels + de bundels uit de tabel (rechtsbeginselen). */
  bundels(items) {
    const perLabel = new Map();
    for (const it of items) {
      const k = JE.zonderAccenten(it.tekst);
      if (!perLabel.has(k)) perLabel.set(k, []);
      perLabel.get(k).push(it);
    }
    const uit = [];
    const gebruikt = new Set();
    for (const b of JE.wetboeken.beginselen) {
      const leden = b.labels.flatMap((l) => perLabel.get(JE.zonderAccenten(l)) || []);
      if (leden.length) {
        uit.push({ naam: b[JE.taal] || b.NL, leden, bundel: true });
        b.labels.forEach((l) => gebruikt.add(JE.zonderAccenten(l)));
      }
    }
    for (const [k, leden] of perLabel) {
      if (gebruikt.has(k)) continue;
      uit.push({ naam: JE.wetboeken.leesbaar(leden[0].tekst), leden, bundel: leden.length > 1 });
    }
    return uit;
  }

  rij(naam, leden, opties) {
    const t = JE.t;
    const waarden = leden.map((x) => String(x.waarde));
    const aantal = leden.reduce((n, x) => n + (x.aantal || 0), 0);
    const aan = waarden.every((w) => this.gekozen.has(w));
    const deels = !aan && waarden.some((w) => this.gekozen.has(w));
    const info = leden.length === 1 ? JE.wetboeken.info(leden[0].tekst) : null;
    const afk = info ? info.afkortingen[0] : '';
    const leeg = !aantal;
    const id = 'wl-' + JE.hash(waarden.join('|') + (opties.fav ? 'f' : ''));
    const fav = this.o.favorieten && leden.length === 1 && !opties.geenSter;
    const label = leden[0].tekst;
    return `<li class="${leeg ? 'leeg' : ''}"><label for="${id}">
      <input type="checkbox" id="${id}" data-waarden="${JE.html(waarden.join('\n'))}"${aan ? ' checked' : ''}${deels ? ' data-deels' : ''}>
      <span class="naam">${JE.html(naam)}${afk && afk !== naam ? ` <span class="zacht xs">${JE.html(afk)}</span>` : ''}${leden.length > 1 ? ` <span class="zacht xs">${JE.html(t('wl.varianten', { n: leden.length }))}</span>` : ''}${opties.groep ? ` <span class="zacht xs">· ${JE.html(opties.groep)}</span>` : ''}</span>
      <span class="badge" title="${JE.html(t('kl.aantal'))}">${aantal.toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE')}</span>
      ${fav ? `<button type="button" class="ster" data-label="${JE.html(label)}" aria-pressed="${this.o.favorieten.has(label)}" title="${JE.html(t('wl.ster'))}" aria-label="${JE.html(t('wl.ster'))}: ${JE.html(naam)}">★</button>` : ''}
    </label></li>`;
  }

  teken() {
    const t = JE.t;
    const items = (this.o.items || []).filter((it) => it.waarde !== 'QUxM'); // "Alle wettelijke bases" niet tonen
    if (!items.length) { this.inhoud.innerHTML = `<p class="meer">${JE.html(t('kl.nietGeladen'))}</p>`; return; }
    const woorden = JE.zonderAccenten(this.filterTekst).split(/\s+/).filter(Boolean).map((w) => w.replace(/\./g, ''));
    const zichtbaar = items.filter((it) => (this.toonLeeg || it.aantal || this.gekozen.has(String(it.waarde))) && this.past(it, woorden));
    const groepNaam = (k) => { const g = JE.wetboeken.groepen.find((x) => x.sleutel === k); return g[JE.taal] || g.NL; };

    let html = '';
    if (woorden.length) {
      // Gefilterd: één platte lijst, met de groep erbij.
      const lijst = this.bundels(zichtbaar).slice(0, 150);
      html = lijst.length
        ? `<ul>${lijst.map((b) => this.rij(b.naam, b.leden, { groep: groepNaam(JE.wetboeken.groepVan(b.leden[0])) })).join('')}</ul>`
        : `<p class="meer">${JE.html(t('kl.niets'))}</p>`;
    } else {
      const fav = this.o.favorieten || new Set();
      const favItems = zichtbaar.filter((it) => fav.has(it.tekst));
      if (favItems.length) {
        html += `<h4 class="wl-kop">★ ${JE.html(t('wl.favorieten'))}</h4><ul>${favItems.map((it) => this.rij(JE.wetboeken.leesbaar(it.tekst), [it], { fav: true })).join('')}</ul>`;
      }
      const groepen = JE.wetboeken.volgorde.map((k) => JE.wetboeken.groepen.find((g) => g.sleutel === k));
      for (const g of groepen) {
        const inGroep = zichtbaar.filter((it) => JE.wetboeken.groepVan(it) === g.sleutel);
        if (!inGroep.length) continue;
        const bundels = this.bundels(inGroep);
        const gekozenHier = inGroep.filter((it) => this.gekozen.has(String(it.waarde))).length;
        html += `<details class="wl-groep"${gekozenHier ? ' open' : ''}><summary>${JE.html(g[JE.taal] || g.NL)} <span class="zacht xs">(${bundels.length}${gekozenHier ? ` · ${JE.html(t('sv.gekozen', { n: gekozenHier }))}` : ''})</span></summary>
          <ul>${bundels.map((b) => this.rij(b.naam, b.leden, {})).join('')}</ul></details>`;
      }
    }
    this.inhoud.innerHTML = html;
    this.inhoud.querySelectorAll('input[data-deels]').forEach((i) => { i.indeterminate = true; });
  }
};
