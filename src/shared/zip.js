// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — eenvoudig zip-bestand maken (R 6), eigen code, zonder externe bibliotheek.
 * Bestanden worden "opgeslagen" (zonder compressie, methode 0): pdf's zijn al gecomprimeerd en zo
 * blijft de code kort en controleerbaar. Bestandsnamen in UTF-8 (vlag bit 11).
 * Formaat: PKWARE APPNOTE (lokale kop + gegevens per bestand, centrale map, einde centrale map).
 */
var JE = (globalThis.JE = globalThis.JE || {});

JE.zip = (function () {
  let tabel = null;
  function crc32(bytes) {
    if (!tabel) {
      tabel = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        tabel[n] = c >>> 0;
      }
    }
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = tabel[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /** DOS-tijd en -datum. */
  function dosTijd(d) {
    return {
      tijd: ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) & 0xffff,
      datum: (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff,
    };
  }

  /** Veilige bestandsnaam: geen mappen, geen verboden tekens, uniek binnen het zip-bestand. */
  function veiligeNaam(naam, gebruikt) {
    let n = String(naam || 'bestand').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '').replace(/\s+/g, ' ').trim().slice(0, 150) || 'bestand';
    const punt = n.lastIndexOf('.');
    const stam = punt > 0 ? n.slice(0, punt) : n; const ext = punt > 0 ? n.slice(punt) : '';
    let i = 2;
    while (gebruikt.has(n.toLowerCase())) n = `${stam} (${i++})${ext}`;
    gebruikt.add(n.toLowerCase());
    return n;
  }

  /** bestanden: [{ naam, data: Uint8Array | string }] → Blob (application/zip). */
  function maak(bestanden) {
    const enc = new TextEncoder();
    const gebruikt = new Set();
    const nu = dosTijd(new Date());
    const delen = []; const centraal = [];
    let positie = 0;
    for (const b of bestanden) {
      const naam = enc.encode(veiligeNaam(b.naam, gebruikt));
      const data = typeof b.data === 'string' ? enc.encode(b.data) : b.data;
      const crc = crc32(data);
      const kop = new DataView(new ArrayBuffer(30));
      kop.setUint32(0, 0x04034b50, true); kop.setUint16(4, 20, true); kop.setUint16(6, 0x0800, true);
      kop.setUint16(8, 0, true); kop.setUint16(10, nu.tijd, true); kop.setUint16(12, nu.datum, true);
      kop.setUint32(14, crc, true); kop.setUint32(18, data.length, true); kop.setUint32(22, data.length, true);
      kop.setUint16(26, naam.length, true); kop.setUint16(28, 0, true);
      delen.push(new Uint8Array(kop.buffer), naam, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, nu.tijd, true); c.setUint16(14, nu.datum, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, naam.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true);
      c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, positie, true);
      centraal.push(new Uint8Array(c.buffer), naam);
      positie += 30 + naam.length + data.length;
    }
    const grootteCentraal = centraal.reduce((n, x) => n + x.length, 0);
    const eind = new DataView(new ArrayBuffer(22));
    eind.setUint32(0, 0x06054b50, true); eind.setUint16(8, bestanden.length, true); eind.setUint16(10, bestanden.length, true);
    eind.setUint32(12, grootteCentraal, true); eind.setUint32(16, positie, true);
    return new Blob([...delen, ...centraal, new Uint8Array(eind.buffer)], { type: 'application/zip' });
  }

  return { crc32, maak, veiligeNaam };
})();
