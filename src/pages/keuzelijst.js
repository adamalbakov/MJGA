/*
 * Juportal enhanced — keuzelijst met zoekveld en vinkjes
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
    this.houder.innerHTML = '';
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
    this.ul.innerHTML = zichtbaar.map((it) => {
      const id = 'kl-' + JE.hash(this.o.naam + it.waarde);
      return `<li data-niveau="${it.niveau || 1}"><label for="${id}">` +
        `<input type="checkbox" id="${id}" value="${JE.html(it.waarde)}"${this.gekozen.has(String(it.waarde)) ? ' checked' : ''}>` +
        `<span class="naam">${JE.html(it.tekst)}</span>` +
        (it.aantal != null ? `<span class="badge" title="${JE.html(JE.t('kl.aantal'))}">${it.aantal.toLocaleString(JE.taal === 'FR' ? 'fr-BE' : 'nl-BE')}</span>` : '') +
        (fav ? `<button type="button" class="ster" data-waarde="${JE.html(it.waarde)}" aria-pressed="${fav.has(String(it.waarde))}" title="${JE.html(JE.t('kl.ster'))}" aria-label="${JE.html(JE.t('kl.ster'))}: ${JE.html(it.tekst)}">★</button>` : '') +
        `</label></li>`;
    }).join('');
    const rest = passend.length - zichtbaar.length;
    this.meer.textContent = !items.length ? JE.t('kl.nietGeladen')
      : !passend.length ? JE.t('kl.niets')
      : rest > 0 ? JE.t('kl.meer', { n: rest }) : '';
    this.meer.hidden = !this.meer.textContent;
  }
};
