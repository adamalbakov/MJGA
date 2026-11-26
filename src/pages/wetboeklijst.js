// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — keuzelijst "Wetboek of wet" (FUNCTIES.md, sectie N, punt 117 en 124)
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
    const el = JE.el; // veilige DOM-opbouw (labels komen van Juportal)
    this.open = new Set(); // welke groepen de gebruiker openklapte
    this.filter = el('input', { type: 'search', klasse: 'filter', placeholder: t('wl.filter'), 'aria-label': t('wl.filter') });
    this.inhoud = el('div', { klasse: 'wl-inhoud', role: 'group', 'aria-label': t('wl.aria') });
    const leeg = el('input', { type: 'checkbox', klasse: 'wl-leeg' });
    JE.vervang(this.houder, el('div', { klasse: 'keuzelijst wetboeklijst' }, this.filter, this.inhoud, el('label', { klasse: 'meer' }, leeg, ' ', t('wl.leeg'))));
    this.filter.addEventListener('input', () => { this.filterTekst = this.filter.value; this.teken(); });
    leeg.addEventListener('change', (e) => { this.toonLeeg = e.target.checked; this.teken(); });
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
    this.inhoud.addEventListener('toggle', (e) => {
      const d = e.target.closest && e.target.closest('details.wl-groep');
      if (d) { if (d.open) this.open.add(d.dataset.groep); else this.open.delete(d.dataset.groep); }
    }, true);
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
    const el = JE.el;
    const waarden = leden.map((x) => String(x.waarde));
    const aantal = leden.reduce((n, x) => n + (x.aantal || 0), 0);
    const aan = waarden.every((w) => this.gekozen.has(w));
    const deels = !aan && waarden.some((w) => this.gekozen.has(w));
    const info = leden.length === 1 ? JE.wetboeken.info(leden[0].tekst) : null;
    const afk = info ? info.afkortingen[0] : '';
    const id = 'wl-' + JE.hash(waarden.join('|') + (opties.fav ? 'f' : ''));
    const fav = this.o.favorieten && leden.length === 1;
    const label = leden[0].tekst;
    const vink = el('input', { type: 'checkbox', id, data: { waarden: waarden.join('\n') }, checked: aan });
    if (deels) vink.indeterminate = true;
    return el('li', { klasse: aantal ? '' : 'leeg' }, el('label', { for: id },
      vink,
      el('span', { klasse: 'naam' }, naam,
        afk && afk !== naam ? [' ', el('span', { klasse: 'zacht xs' }, afk)] : null,
        leden.length > 1 ? [' ', el('span', { klasse: 'zacht xs' }, t('wl.varianten', { n: leden.length }))] : null,
        opties.groep ? [' ', el('span', { klasse: 'zacht xs' }, `· ${opties.groep}`)] : null),
      el('span', { klasse: 'badge', titel: t('kl.aantal') }, aantal.toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE')),
      fav ? el('button', { type: 'button', klasse: 'ster', data: { label }, 'aria-pressed': String(this.o.favorieten.has(label)), titel: t('wl.ster'), 'aria-label': `${t('wl.ster')}: ${naam}` }, '★') : null));
  }

  teken() {
    const t = JE.t;
    const el = JE.el;
    const items = (this.o.items || []).filter((it) => it.waarde !== 'QUxM'); // "Alle wettelijke bases" niet tonen
    if (!items.length) { JE.vervang(this.inhoud, el('p', { klasse: 'meer' }, t('kl.nietGeladen'))); return; }
    const woorden = JE.zonderAccenten(this.filterTekst).split(/\s+/).filter(Boolean).map((w) => w.replace(/\./g, ''));
    const zichtbaar = items.filter((it) => (this.toonLeeg || it.aantal || this.gekozen.has(String(it.waarde))) && this.past(it, woorden));
    const groepNaam = (k) => { const g = JE.wetboeken.groepen.find((x) => x.sleutel === k); return g[JE.taal] || g.NL; };

    const delen = [];
    if (woorden.length) {
      // Gefilterd: één platte lijst, met de groep erbij.
      const lijst = this.bundels(zichtbaar).slice(0, 150);
      delen.push(lijst.length
        ? el('ul', null, lijst.map((b) => this.rij(b.naam, b.leden, { groep: groepNaam(JE.wetboeken.groepVan(b.leden[0])) })))
        : el('p', { klasse: 'meer' }, t('kl.niets')));
    } else {
      const fav = this.o.favorieten || new Set();
      const favItems = zichtbaar.filter((it) => fav.has(it.tekst));
      if (favItems.length) {
        delen.push(el('h4', { klasse: 'wl-kop' }, `★ ${t('wl.favorieten')}`), el('ul', null, favItems.map((it) => this.rij(JE.wetboeken.leesbaar(it.tekst), [it], { fav: true }))));
      }
      const groepen = JE.wetboeken.volgorde.map((k) => JE.wetboeken.groepen.find((g) => g.sleutel === k));
      for (const g of groepen) {
        const inGroep = zichtbaar.filter((it) => JE.wetboeken.groepVan(it) === g.sleutel);
        if (!inGroep.length) continue;
        const bundels = this.bundels(inGroep);
        const gekozenHier = inGroep.filter((it) => this.gekozen.has(String(it.waarde))).length;
        delen.push(el('details', { klasse: 'wl-groep', data: { groep: g.sleutel }, open: gekozenHier > 0 || this.open.has(g.sleutel) },
          el('summary', null, g[JE.taal] || g.NL, ' ', el('span', { klasse: 'zacht xs' }, `(${bundels.length}${gekozenHier ? ` · ${t('sv.gekozen', { n: gekozenHier })}` : ''})`)),
          el('ul', null, bundels.map((b) => this.rij(b.naam, b.leden, {})))));
      }
    }
    JE.vervang(this.inhoud, delen);
  }};
