// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — korte rondleiding (3–5 stappen), overslaan kan altijd.
 * Toetsenbord: Enter/→ volgende, ← vorige, Esc sluiten.
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.rondleiding = function (stappen, opties) {
  const t = JE.t;
  const o = opties || {};
  let i = 0;
  const vorigeFocus = document.activeElement;

  const sluier = document.createElement('div');
  sluier.className = 'rondleiding-sluier';
  const licht = document.createElement('div');
  licht.className = 'rondleiding-licht';
  const kader = document.createElement('div');
  kader.className = 'rondleiding-kader';
  kader.setAttribute('role', 'dialog');
  kader.setAttribute('aria-modal', 'true');
  kader.setAttribute('aria-labelledby', 'rondleidingTitel');
  document.body.append(sluier, licht, kader);

  function plaats() {
    const stap = stappen[i];
    const doel = stap.doel ? document.querySelector(stap.doel) : null;
    if (stap.voor) stap.voor();
    if (doel) {
      doel.scrollIntoView({ block: 'nearest' });
      const r = doel.getBoundingClientRect();
      Object.assign(licht.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px`, display: 'block' });
      const onder = r.bottom + 12;
      const breedte = Math.min(340, window.innerWidth - 24);
      const links = Math.max(12, Math.min(r.left, window.innerWidth - breedte - 12));
      kader.style.transform = '';
      kader.style.left = `${links}px`;
      kader.style.top = onder + 220 < window.innerHeight ? `${onder}px` : `${Math.max(12, r.top - 232)}px`;
    } else {
      licht.style.display = 'none';
      kader.style.left = '50%'; kader.style.top = '30%'; kader.style.transform = 'translateX(-50%)';
    }
  }

  function teken() {
    const stap = stappen[i];
    const laatste = i === stappen.length - 1;
    const el = JE.el;
    JE.vervang(kader,
      el('h2', { id: 'rondleidingTitel' }, stap.titel),
      stap.ondertitel ? el('p', { klasse: 'ondertitel' }, stap.ondertitel) : null,
      el('p', null, stap.tekst),
      stap.extra ? el('p', { klasse: 'xs zacht' }, stap.extra) : null,
      el('div', { klasse: 'knoppen' },
        el('span', { klasse: 'xs zacht' }, t('tour.stap', { n: i + 1, van: stappen.length })),
        el('span', null,
          el('button', { type: 'button', klasse: 'link', data: { r: 'stop' } }, t('tour.overslaan')), ' ',
          i ? el('button', { type: 'button', klasse: 'klein', data: { r: 'terug' } }, t('tour.vorige')) : null, ' ',
          el('button', { type: 'button', klasse: 'klein primair', data: { r: 'verder' } }, laatste ? t('tour.klaar') : t('tour.volgende')))));
    plaats();
    kader.querySelector('[data-r="verder"]').focus();
  }

  function stop() {
    window.removeEventListener('resize', plaats);
    document.removeEventListener('keydown', toets, true);
    sluier.remove(); licht.remove(); kader.remove();
    if (vorigeFocus && vorigeFocus.focus) vorigeFocus.focus();
    if (o.opEinde) o.opEinde();
  }
  function verder() { if (i < stappen.length - 1) { i++; teken(); } else stop(); }
  function terug() { if (i > 0) { i--; teken(); } }

  function toets(e) {
    if (e.key === 'Escape') { e.preventDefault(); stop(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); verder(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); terug(); }
    else if (e.key === 'Tab') {
      // focus binnen het kader houden
      const knoppen = [...kader.querySelectorAll('button')];
      const idx = knoppen.indexOf(document.activeElement);
      e.preventDefault();
      knoppen[(idx + (e.shiftKey ? -1 : 1) + knoppen.length) % knoppen.length].focus();
    }
  }

  kader.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    ({ stop, terug, verder })[b.dataset.r]();
  });
  sluier.addEventListener('click', stop);
  window.addEventListener('resize', plaats);
  document.addEventListener('keydown', toets, true);
  teken();
};
