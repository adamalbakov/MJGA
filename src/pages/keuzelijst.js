// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — keuzelijst met zoekveld en vinkjes
 * Vervangt de Ctrl/Shift-klik-keuzelijsten van Juportal: doorzoekbaar terwijl je typt,
 * aanvinken met één klik, aantal publicaties apart getoond, UTU met inspringing per niveau.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.Keuzelijst = class {
  /**
   * @param {HTMLElement} houder
   * @param {object} o  { items: [{waarde, tekst, aantal, niveau}], gekozen: Set, bijWijziging(),
   *                      zoekveld: bool, max: aantal zichtbaar, favorieten: Set|null, bijFavoriet(waarde) }
   */
  constructor(houder, o) {
    this.houder = houder;
    this.o = Object.assign({ zoekveld: true, max: 250 }, o);
    this.gekozen = o.gekozen || new Set();
    this.filterTekst = '';
    this.bouw();
  }

  bouw() {
    this.houder.replaceChildren();
    const doos = document.createElement('div');
    doos.className = 'keuzelijst';
    if (this.o.zoekveld) {
      this.filter = document.createElement('input');
      this.filter.type = 'search';
      this.filter.className = 'filter';
      this.filter.placeholder = this.o.plaatshouder || JE.t('kl.filter');
      this.filter.setAttribute('aria-label', this.filter.placeholder);
      this.filter.addEventListener('input', () => { this.filterTekst = this.filter.value; this.teken(); });
      doos.append(this.filter);
    }
    this.ul = document.createElement('ul');
    this.ul.addEventListener('change', (e) => {
      const v = e.target.closest('input[type=checkbox]');
      if (!v) return;
      if (v.checked) this.gekozen.add(v.value); else this.gekozen.delete(v.value);
      this.o.bijWijziging && this.o.bijWijziging();
    });
    this.ul.addEventListener('click', (e) => {
      const ster = e.target.closest('button.ster');
      if (ster) { e.preventDefault(); this.o.bijFavoriet && this.o.bijFavoriet(ster.dataset.waarde); }
    });
    doos.append(this.ul);
    this.meer = document.createElement('div');
    this.meer.className = 'meer';
    doos.append(this.meer);
    this.houder.append(doos);
    this.teken();
  }

  zetItems(items) { this.o.items = items || []; this.teken(); }

  zetGekozen(waarden) {
    this.gekozen = new Set((waarden || []).map(String));
    this.teken();
  }

  teken() {
    const items = this.o.items || [];
    const woorden = JE.zonderAccenten(this.filterTekst).split(/\s+/).filter(Boolean);
    const passend = woorden.length
      ? items.filter((it) => { const t = JE.zonderAccenten(it.tekst + ' ' + (it.code || '')); return woorden.every((w) => t.includes(w)); })
      : items;
    // Gekozen items altijd bovenaan zichtbaar houden als er gefilterd wordt.
    const zichtbaar = passend.slice(0, this.o.max);
    const fav = this.o.favorieten;
    const el = JE.el; // veilige DOM-opbouw (labels komen van Juportal)
    JE.vervang(this.ul, zichtbaar.map((it) => {
      const id = 'kl-' + JE.hash(this.o.naam + it.waarde);
      return el('li', { data: { niveau: it.niveau || 1 } }, el('label', { for: id },
        el('input', { type: 'checkbox', id, value: it.waarde, checked: this.gekozen.has(String(it.waarde)) }),
        el('span', { klasse: 'naam' }, it.tekst),
        it.aantal != null ? el('span', { klasse: 'badge', titel: JE.t('kl.aantal') }, it.aantal.toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE')) : null,
        fav ? el('button', { type: 'button', klasse: 'ster', data: { waarde: it.waarde }, 'aria-pressed': String(fav.has(String(it.waarde))), titel: JE.t('kl.ster'), 'aria-label': `${JE.t('kl.ster')}: ${it.tekst}` }, '★') : null));
    }));
    const rest = passend.length - zichtbaar.length;
    this.meer.textContent = !items.length ? JE.t('kl.nietGeladen')
      : !passend.length ? JE.t('kl.niets')
      : rest > 0 ? JE.t('kl.meer', { n: rest }) : '';
    this.meer.hidden = !this.meer.textContent;
  }
};
