// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Adam Albakov
/*
 * MJGA — tests
 * Draaien: open tests/tests.html als extensiepagina
 * (chrome-extension://<id>/tests/tests.html, link op de instellingenpagina).
 * De herkenning wordt getest op echte Juportal-pagina's in tests/fixtures.
 */
(async function () {
  const uitslagen = [];
  const gelijk = (naam, kreeg, verwacht) => {
    const ok = JSON.stringify(kreeg) === JSON.stringify(verwacht);
    uitslagen.push({ naam, ok, detail: ok ? '' : `kreeg ${JSON.stringify(kreeg)}, verwacht ${JSON.stringify(verwacht)}` });
  };
  const waar = (naam, voorwaarde, detail) => uitslagen.push({ naam, ok: !!voorwaarde, detail: voorwaarde ? '' : (detail || '') });

  async function pagina(bestand) {
    const r = await fetch('fixtures/' + bestand);
    const html = await r.text();
    return new DOMParser().parseFromString(html, 'text/html');
  }

  try {
    // ------------------------------------------------------------ resultatenlijst
    const res = JE.juportal.leesResultaten(await pagina('resultaten.html'));
    gelijk('resultaten: totaal', res.totaal, 42);
    gelijk('resultaten: van-tot', [res.van, res.tot], [1, 20]);
    gelijk('resultaten: aantal gelezen', res.resultaten.length, 5);
    waar('resultaten: knop volgende pagina', res.heeftVolgende);
    const r0 = res.resultaten[0];
    gelijk('resultaat 1: ECLI', r0.ecli, 'ECLI:BE:ORGNT:2025:JUG.20250520.1');
    gelijk('resultaat 1: rechtscollege', r0.rechtscollege, 'Ondernemingsrechtbank Gent');
    gelijk('resultaat 1: datum', r0.datum, '2025-05-20');
    gelijk('resultaat 1: rolnummer', r0.rolnummer, 'O/19/00135');
    gelijk('resultaat 1: raadplegingen', r0.raadplegingen, 2100);
    gelijk('resultaat 1: type', r0.type, 'JUG');
    gelijk('resultaat 1: aantal fiches', r0.fiches.length, 3);
    gelijk('resultaat 1: trefwoord fiche 1', r0.fiches[0].trefwoorden, ['HANDELS-, ECONOMISCH EN FINANCIEEL RECHT - INSOLVENTIE']);
    gelijk('resultaat 1: vrije woorden fiche 1', r0.fiches[0].vrijeWoorden, ['Kwijtschelding - kennelijk grove fout']);
    waar('resultaat 1: fichetekst', /^Dat een bestuurder werd vrijgesproken/.test(r0.fiches[0].tekst), r0.fiches[0].tekst);
    gelijk('resultaat 1: url', r0.url, 'https://juportal.be/content/ECLI:BE:ORGNT:2025:JUG.20250520.1/NL?HiLi=X');
    const gh = res.resultaten[1];
    gelijk('GwH: rechtscollege en rolnummer', [gh.rechtscollege, gh.rolnummer], ['Grondwettelijk Hof (Arbitragehof)', '114/2025']);
    gelijk('GwH: 2 trefwoorden in fiche 1', gh.fiches[0].trefwoorden.length, 2);
    const cass = res.resultaten.find((r) => r.ecli === 'ECLI:BE:CASS:2023:ARR.20230109.3N.3');
    gelijk('Cass. 2023: rolnummer', cass.rolnummer, 'C.22.0231.N');
    gelijk('Cass. 2023: fiches', cass.fiches.map((f) => f.nr), [1, 2, 3, 4, 5, 7, 8]);
    gelijk('Cass. 2023: fiche 4 enkel trefwoord', [cass.fiches[3].tekst, cass.fiches[3].trefwoorden], ['', ['ONAANTASTBARE BEOORDELING DOOR DE FEITENRECHTER']]);
    gelijk('filters: rechtscolleges', res.filters.rechtscolleges.length, 8);
    gelijk('filters: eerste rechtscollege', res.filters.rechtscolleges[0], { waarde: 'CASS', tekst: 'Hof van Cassatie', aantal: 24 });
    gelijk('filters: rechtsgebied Belastingrecht', res.filters.rechtsgebieden.find((f) => f.waarde === '09'), { waarde: '09', tekst: 'Belastingrecht', aantal: 6 });

    // ------------------------------------------------------------ beslissingen
    const nl = JE.juportal.leesBeslissing(await pagina('beslissing-cassatie-nl.html'));
    gelijk('cassatie NL: ECLI', nl.ecli, 'ECLI:BE:CASS:2023:ARR.20230109.3N.3');
    gelijk('cassatie NL: rolnummer', nl.rolnummer, 'C.22.0231.N');
    gelijk('cassatie NL: rechtscollege', nl.rechtscollege, 'Hof van Cassatie');
    gelijk('cassatie NL: datum', nl.datum, '2023-01-09');
    gelijk('cassatie NL: advocaat-generaal', nl.advocaatGeneraal, 'Hendrik Modelman');
    waar('cassatie NL: geciteerd door', nl.gerelateerd.geciteerdDoor.length >= 1, JSON.stringify(nl.gerelateerd));
    waar('cassatie NL: tekst gevonden', nl.heeftTekst);

    const fr = JE.juportal.leesBeslissing(await pagina('beslissing-cassatie-fr.html'));
    gelijk('cassatie FR: rolnummer', fr.rolnummer, 'C.19.0550.F');
    gelijk('cassatie FR: rechtscollege', fr.rechtscollege, 'Cour de cassation');
    gelijk('cassatie FR: datum', fr.datum, '2020-06-05');
    gelijk('cassatie FR: avocat général', fr.advocaatGeneraal, 'Philippe Modèle');
    gelijk('cassatie FR: kamer', fr.kamer, '1F - première chambre');
    waar('cassatie FR: vertaling NL gelinkt', (fr.versiesLinks || []).some((l) => /\/NL$/.test(l.url)), JSON.stringify(fr.versiesLinks));
    waar('cassatie FR: pdf-link', /JUPORTAwork\/ECLI:BE:CASS:2020:ARR\.20200605\.1F\.3_FR\.pdf/.test(fr.pdf), fr.pdf);
    gelijk('cassatie FR: cité par', fr.gerelateerd.geciteerdDoor.length, 7);

    const vert = JE.juportal.leesBeslissing(await pagina('beslissing-cassatie-nl-vertaling.html'));
    gelijk('NL-vertaling: rechtscollege en datum', [vert.rechtscollege, vert.datum], ['Hof van Cassatie', '2020-06-05']);
    gelijk('citeerwijze gebruiker (NL-vertaling)', JE.citaat.maak(vert), 'Cass. 5 juni 2020, C.19.0550.F.');

    const feit = JE.juportal.leesBeslissing(await pagina('beslissing-feitenrechter.html'));
    gelijk('feitenrechter: rechtscollege', feit.rechtscollege, 'Hof van beroep van Gent');
    gelijk('feitenrechter: citeert', feit.gerelateerd.citeert.length > 0, true);
    gelijk('feitenrechter: referentie', JE.citaat.maak(feit), 'Gent 22 februari 2011, ' + feit.rolnummer + '.');

    const conc = JE.juportal.leesBeslissing(await pagina('conclusie-om-nl.html'));
    gelijk('conclusie: type', conc.type, 'CONC');
    gelijk('conclusie: soort', conc.soortTitel, 'Conclusie van het Openbaar Ministerie van');
    gelijk('conclusie: datum', conc.datum, '2024-01-11');
    waar('conclusie: link naar arrest', (conc.arrestLinks || []).length >= 1, JSON.stringify(conc.arrestLinks));

    // ------------------------------------------------------------ zoekvraag
    const ZV = JE.zoekvraag;
    gelijk('koppelteken afschermen', ZV.koppeltekensAfschermen('proces-verbaal nietigheid').expressie, '"proces-verbaal" nietigheid');
    gelijk('koppelteken met operator', ZV.koppeltekensAfschermen('+proces-verbaal -derde-beslagene').expressie, '+"proces-verbaal" -"derde-beslagene"');
    gelijk('min als operator blijft', ZV.koppeltekensAfschermen('beslag -faillissement').expressie, 'beslag -faillissement');
    gelijk('aanhalingstekens blijven', ZV.koppeltekensAfschermen('"proces-verbaal van verhoor"').expressie, '"proces-verbaal van verhoor"');
    gelijk('rolnummer cassatie', ZV.rolnummerPatroon('C.04.0614.N'), 'C%04%0614%N');
    gelijk('rolnummer cassatie zonder punten', ZV.rolnummerPatroon('c 04 0614 n'), 'C%04%0614%N');
    gelijk('rolnummer cassatie aaneen', ZV.rolnummerPatroon('F040614N'), 'F%04%0614%N');
    gelijk('rolnummer hof van beroep', ZV.rolnummerPatroon('2010/AR/443'), '2010%AR%443');
    gelijk('rolnummer met eigen patroon', ZV.rolnummerPatroon('P%%N'), 'P%%N');
    gelijk('ECLI volledig', ZV.ecliPatroon('ecli:be:cass:2020:arr.20200605.1f.3'), 'ECLI:BE:CASS:2020:ARR.20200605.1F.3');
    gelijk('ECLI deel', ZV.ecliPatroon('CASS:2020:ARR.20200605'), '%CASS:2020:ARR.20200605%');
    gelijk('datum in tekst', ZV.datumUitTekst('Cass. 5 juni 2020 beslag'), { expressie: 'Cass. beslag', datum: '2020-06-05', gevonden: '5 juni 2020' });
    gelijk('datum in cijfers', ZV.datumUitTekst('beslag 05/06/2020').datum, '2020-06-05');
    gelijk('datum FR', ZV.datumUitTekst('saisie 1 février 2019').datum, '2019-02-01');
    gelijk('geen datum', ZV.datumUitTekst('artikel 1539').datum, '');
    gelijk('ongeldige datum', ZV.datumUitTekst('31/02/2020').datum, '');
    gelijk('wetsartikel Ger.W.', ZV.wetsartikel('art. 1539 Ger.W.').juportal, 'Gerechtelijk Wetboek');
    gelijk('wetsartikel WIB 92', [ZV.wetsartikel('artikel 49 WIB 92').artikel, ZV.wetsartikel('artikel 49 WIB 92').juportal], ['49', 'Wetboek van Inkomstenbelastingen']);
    gelijk('wetsartikel met §', ZV.wetsartikel('art. 344, § 1 WIB 92').artikel, '344');
    gelijk('wetsartikel WER', ZV.wetsartikel('art. XX.99 WER').artikel, 'XX.99');
    gelijk('wetsartikel decies', ZV.wetsartikel('art. 1385decies Ger.W.').artikel, '1385decies');
    gelijk('wetsartikel FR', ZV.wetsartikel('art. 49 CIR 92').juportal, 'Wetboek van Inkomstenbelastingen');

    // ------------------------------------------------------------ R 2: EN / OF / NIET (zie operatoren.js voor de live tests)
    const OP = JE.operatoren;
    const vj = (x) => OP.naarJuportal(x).expressie;
    gelijk('operatoren: a EN b', vj('derdenbeslag EN faillissement'), '+derdenbeslag +faillissement');
    gelijk('operatoren: a OF b (elk alternatief tussen haakjes)', vj('derdenbeslag OF faillissement'), '(derdenbeslag) (faillissement)');
    gelijk('operatoren: a NIET b', vj('derdenbeslag NIET faillissement'), '+derdenbeslag -faillissement');
    gelijk('operatoren: samengesteld', vj('abnormale EN (vennootschap OF bedrijf) NIET btw'), '+abnormale +(vennootschap bedrijf) -btw');
    gelijk('operatoren: naast elkaar = EN', vj('abnormale voordelen NIET btw'), '+abnormale +voordelen -btw');
    gelijk('operatoren: groep OF woord', vj('(derdenbeslag EN curator) OF faillissement'), '(+derdenbeslag +curator) (faillissement)');
    gelijk('operatoren: woordgroep en jokerteken', vj('"bericht van beslag" OF derdenbesla*'), '("bericht van beslag") (derdenbesla*)');
    gelijk('operatoren: Frans ET / SAUF', vj('saisie ET faillite SAUF TVA'), '+saisie +faillite -TVA');
    gelijk('operatoren: gewicht blijft rangschikking', vj('>derdenbeslag EN curator'), '>derdenbeslag +curator');
    gelijk('operatoren: zonder operatoren ongewijzigd', OP.naarJuportal('derdenbeslag faillissement'), { expressie: 'derdenbeslag faillissement', vertaald: false, fouten: [] });
    gelijk('operatoren: kleine letters "en/of" zijn gewone woorden', OP.heeftWoordOperatoren('lonen en of vergoedingen'), false);
    const fout = (x) => OP.lees(x).fouten;
    waar('fout: OF aan het begin', fout('OF derdenbeslag').includes('op.fout.ofBegin'));
    waar('fout: EN aan het einde', fout('derdenbeslag EN').includes('op.fout.enEinde'));
    waar('fout: alleen NIET', fout('NIET btw').includes('op.fout.alleenNiet'));
    waar('fout: tegenstrijdig', fout('btw NIET btw').includes('op.fout.tegenstrijdig'));
    waar('fout: NIET in OF-groep', fout('a EN (b OF NIET c)').includes('op.fout.nietInOf'));
    waar('fout: haakje niet gesloten', fout('a EN (b OF c').includes('op.fout.haakje'));
    gelijk('zoekvraag: vertaling bij het versturen', ZV.naarJuportal({ ...ZV.leeg(), expressie: 'derdenbeslag OF faillissement' }).expressie, '(derdenbeslag) (faillissement)');
    gelijk('zoekvraag: koppelteken + operator', ZV.naarJuportal({ ...ZV.leeg(), expressie: 'proces-verbaal NIET btw' }).expressie, '+"proces-verbaal" -btw');
    gelijk('zoektermen: NIET-woord niet markeren', ZV.zoektermen('abnormale NIET vennootschap'), ['abnormale']);
    waar('controle: fout bij foute operator', ZV.controleer({ ...ZV.leeg(), expressie: 'derdenbeslag EN' }).fouten.length === 1);
    waar('controle: valkuil + naast woord zonder teken', ZV.controleer({ ...ZV.leeg(), expressie: 'derdenbeslag +faillissement' }).waarschuwingen.length === 1);
    gelijk('voorstel: + voor elk woord', OP.voorstelPlus('derdenbeslag +faillissement'), '+derdenbeslag +faillissement');
    gelijk('uitleg: EN en NIET', OP.uitleg('derdenbeslag NIET faillissement', JE.t, 'AND'), 'Beslissingen met ‘derdenbeslag’, maar zonder ‘faillissement’.');
    gelijk('uitleg: OF', OP.uitleg('derdenbeslag OF faillissement', JE.t, 'AND'), 'Beslissingen met ‘derdenbeslag’ of ‘faillissement’.');
    gelijk('uitleg: valkuil zonder operatoren', OP.uitleg('derdenbeslag +faillissement', JE.t, 'AND'), 'Beslissingen met ‘faillissement’, bij voorkeur ook met ‘derdenbeslag’.');
    gelijk('zoekhulp: invulvakken', OP.bouw({ alle: 'abnormale voordelen', zin: 'goede trouw', eenVan: 'vennootschap bedrijf', geen: 'btw' }),
      'abnormale EN voordelen EN "goede trouw" EN (vennootschap OF bedrijf) NIET btw');
    gelijk('woordenlijst: NL → FR (voorstel)', JE.woordenlijst.inExpressie('"abnormale of goedgunstige voordelen"').map((x) => x.vertaling), ['avantages anormaux ou bénévoles']);
    gelijk('woordenlijst: al aanwezig → geen voorstel', JE.woordenlijst.inExpressie('beroepskosten OF "frais professionnels"').length, 0);

    const leeg = ZV.leeg();
    const ctl = (extra) => ZV.controleer({ ...leeg, ...extra });
    waar('controle: korte woorden geweigerd', ctl({ expressie: 'btw' }).fouten.length === 1);
    waar('controle: 2 woorden van 3 tekens ok', ctl({ expressie: 'btw akte' }).fouten.length === 0, JSON.stringify(ctl({ expressie: 'btw akte' })));
    waar('controle: enkel stopwoorden', ctl({ expressie: 'de het van' }).fouten.length === 1);
    waar('controle: aanhalingsteken open', ctl({ expressie: '"bericht van beslag' }).fouten.some((f) => /aanhalingsteken/.test(f)));
    waar('controle: haakjes', ctl({ expressie: '(derdenbeslag faillissement' }).fouten.some((f) => /haakjes/.test(f)));
    waar('controle: jokerteken vooraan', ctl({ expressie: '*beslag' }).waarschuwingen.length === 1);
    waar('controle: niets ingevuld', ctl({}).fouten.some((f) => /minstens één zoekcriterium/.test(f)));
    waar('controle: rolnummer te kort', ctl({ rolnummer: 'C.1' }).fouten.some((f) => /rolnummer/.test(f)));
    waar('controle: alleen ECLI is genoeg', ctl({ ecli: 'CASS:2020' }).fouten.length === 0);
    gelijk('zoektermen voor markering', ZV.zoektermen('+derdenbeslag -faillissement "bericht van beslag" derdenbesla*'), ['derdenbeslag', 'bericht van beslag', 'derdenbesla*']);

    // ------------------------------------------------------------ citeerwijze
    gelijk('citaat cassatie', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F' }), 'Cass. 5 juni 2020, C.19.0550.F.');
    gelijk('citaat zonder rolnummer', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: '' }), 'Cass. 5 juni 2020.');
    // ------------------------------------------------------------ lettertypes (K 101)
    const LT = JE.lettertypes;
    gelijk('lettertypes: 11 meegeleverd + 5 systeem', [LT.lijst.filter((x) => !x.systeem).length, LT.lijst.filter((x) => x.systeem).length], [11, 5]);
    gelijk('lettertypes: unieke id\'s', new Set(LT.lijst.map((x) => x.id)).size, LT.lijst.length);
    gelijk('lettertypes: groepen', LT.groepen.map((g) => LT.lijst.filter((x) => x.groep === g && !x.systeem).map((x) => x.naam)), [
      ['Source Serif 4', 'Literata', 'Merriweather', 'EB Garamond', 'Libre Baskerville'], ['Inter', 'Source Sans 3', 'IBM Plex Sans'], ['Atkinson Hyperlegible', 'Lexend', 'OpenDyslexic']]);
    gelijk('lettertypes: oude instelling "serif" → Georgia (systeem)', LT.zoek('serif').id, 'sys-georgia');
    gelijk('lettertypes: onbekend → standaard in de stapel', LT.stapel('bestaat-niet'), LT.stapel(LT.STANDAARD));
    waar('lettertypes: meegeleverd lettertype met eigen familienaam en terugval', /^"MJGA Inter", /.test(LT.stapel('inter')), LT.stapel('inter'));
    waar('lettertypes: alle paden in een eigen map, alleen .ttf/.woff2', LT.lijst.filter((x) => !x.systeem).every((x) => x.bestanden.every((b) => /^[a-z0-9-]+\/[A-Za-z0-9-]+\.(ttf|woff2)$/.test(b.pad))));
    gelijk('citaat: naam "constructor" geeft geen functietekst (BR-14)', JE.citaat.afkorting('constructor', {}), 'constructor');
    gelijk('patroon aantal: 1.234 resultaten (BR-13)', (JE.patronen.resultaten.aantal.exec('1.234 resultaten - 1 - 20') || [])[1], '1.234');
    gelijk('patroon aantal: 42 resultaten', (JE.patronen.resultaten.aantal.exec('42 resultaten - 1-20') || [])[1], '42');
    gelijk('citaat eigen afkorting', JE.citaat.maak({ rechtscollege: 'Ondernemingsrechtbank Gent', datum: '2025-05-20', rolnummer: 'O/19/00135' }, { afkortingen: { 'Ondernemingsrechtbank Gent': 'Ondern. Gent (afd. Gent)' } }), 'Ondern. Gent (afd. Gent) 20 mei 2025, O/19/00135.');
    gelijk('citaat met ECLI-sjabloon', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F', ecli: 'ECLI:BE:CASS:2020:ARR.20200605.1F.3' }, { sjabloon: '{rechtscollege} {datum}, {rolnummer}, {ecli}.' }), 'Cass. 5 juni 2020, C.19.0550.F, ECLI:BE:CASS:2020:ARR.20200605.1F.3.');

    // ------------------------------------------------------------ formulier invullen (op een nagebootst formulier)
    const doc = new DOMParser().parseFromString(`<form name="options">
      <input name="latitude" value="50.8"><input name="longitude" value="4.3"><input name="accuracy"><input name="altitude"><input name="altitudeAccuracy">
      <input name="TEXPRESSION"><input type="checkbox" name="TRECHTEXTE"><input type="checkbox" name="TRECHECLITITRE">
      <input type="checkbox" name="TRECHMOCLELIB"><input type="checkbox" name="TRECHRESUME"><input type="checkbox" name="TRECHNOTE"><input type="checkbox" name="TRECHPUBLIC">
      <input type="checkbox" name="TRECHLANGNL"><input type="checkbox" name="TRECHLANGFR"><input type="checkbox" name="TRECHLANGDE">
      <input name="TRECHECLINUMERO"><input type="checkbox" name="TRECHECLIADDLINK"><input name="TRECHNOROLE">
      <input name="TRECHDECISIONDE"><input name="TRECHDECISIONA"><input name="TRECHPUBLICATDE"><input name="TRECHPUBLICATA">
      <input name="TRECHBASELEGDATE"><input name="TRECHBASELEGNUM"><input name="TRECHBASELEGART">
      ${['COMBOTHESCAS1[]', 'COMBOTHESCAS[]', 'COMBOTHESUTU1[]', 'COMBOTHESUTU[]', 'COMBOBASELEGALE[]', 'COMBOJUSTELJURID[]', 'COMBOFIELDLAW[]', 'COMBOECLITYPEDEC[]', 'COMBOECLIANNEE[]']
        .map((n) => `<select multiple name="${n}"><option value="">--</option><option value="1">een</option><option value="09">Belastingrecht</option></select>`).join('')}
      ${[['TRECHMODE', 'BOOLEAN NATURAL'], ['TRECHOPER', 'AND OR'], ['TRECHSCORE', '0 1 5'], ['TRECHLIMIT', '1000 25000'], ['TRECHNPPAGE', '20 50 100'],
        ['TRECHORDER', 'SCORE DATEDEC'], ['TRECHDESCASC', 'DESC ASC'], ['TRECHSHOWFICHES', 'ALL MATCH']]
        .map(([n, w]) => w.split(' ').map((v) => `<input type="radio" name="${n}" value="${v}">`).join('')).join('')}
      ${['TRECHBALLOON', 'TRECHHILIGHT', 'TRECHSHOWRESUME', 'TRECHSHOWTHECAS', 'TRECHSHOWTHEUTU', 'TRECHSHOWMOTLIB', 'TRECHSHOWBASLEG'].map((n) => `<input type="checkbox" name="${n}">`).join('')}
      <button name="action" value="tok">Zoeken</button></form>`, 'text/html');
    const form = JE.juportal.zoekFormulier(doc);
    const params = ZV.naarJuportal({ ...leeg, expressie: 'proces-verbaal', rolnummer: 'C.04.0614.N', rechtsgebieden: ['09'] });
    const vul = JE.juportal.vulFormulier(form, params);
    waar('formulier: alle velden gevonden', vul.ok, vul.ontbrekend.join(', '));
    gelijk('formulier: expressie', form.TEXPRESSION.value, '"proces-verbaal"');
    gelijk('formulier: rolnummer', form.TRECHNOROLE.value, 'C%04%0614%N');
    gelijk('formulier: rechtsgebied gekozen', [...form['COMBOFIELDLAW[]'].selectedOptions].map((o) => o.value), ['09']);
    gelijk('formulier: locatie leeg (privacy)', [form.latitude.value, form.longitude.value], ['', '']);
    gelijk('formulier: 100 per pagina', form.querySelector('input[name=TRECHNPPAGE]:checked').value, '100');
    const vul2 = JE.juportal.vulFormulier(form, { ...params, perPagina: '777' });
    waar('formulier: onbekende waarde gemeld', !vul2.ok && vul2.ontbrekend.includes('TRECHNPPAGE=777'));
    // ------------------------------------------------------------ labels die de gebruiker ongedaan maakte
    gelijk('koppelteken: uitzondering respecteren', ZV.koppeltekensAfschermen('proces-verbaal nietigheid', ['proces-verbaal']).expressie, 'proces-verbaal nietigheid');
    gelijk('naarJuportal: geen interne velden', ['geenAanhalingstekens', 'datumInTekst', 'wetsartikelTekst'].filter((k) => k in ZV.naarJuportal({ ...leeg, wetsartikelTekst: 'x' })), []);

    // ------------------------------------------------------------ beveiliging: onbetrouwbare Juportal-inhoud (regel 14)
    const kwaad = new DOMParser().parseFromString(`<div><p>tekst <img src=x onerror="alert(1)"> <script>alert(2)<\/script>
      <a href="javascript:alert(3)">js-link</a> <a href="http://example.org/">http-link</a> <a href="https://example.org/x" onclick="alert(4)">https-link</a>
      <a href="/content/ECLI:BE:CASS:2020:ARR.20200605.1F.3/NL" onmouseover="alert(5)">ecli</a> <b style="color:red">vet</b> <iframe src="https://evil.example"></iframe>
      &lt;script&gt;tekst&lt;/script&gt;</p></div>`, 'text/html');
    // Wat er na verwerking ECHT in de DOM komt (structuur → JE.bouwInhoud), als HTML uitgelezen.
    const naarHtml = (inhoud) => { const d = document.createElement('div'); d.append(JE.bouwInhoud(inhoud)); return d.innerHTML; };
    const veilig = naarHtml(JE.juportal.veiligeInhoud([...kwaad.body.firstChild.childNodes]));
    waar('veilig: geen event-handlers', !/on(error|click|mouseover)\s*=/i.test(veilig), veilig);
    waar('veilig: geen script, img of iframe', !/<(script|img|iframe)/i.test(veilig), veilig);
    waar('veilig: geen javascript:-link', !/javascript:/i.test(veilig), veilig);
    waar('veilig: http-link niet als link', !/href="http:/.test(veilig), veilig);
    waar('veilig: https-link extern met noopener', /href="https:\/\/example\.org\/x" target="_blank" rel="noopener noreferrer"/.test(veilig), veilig);
    waar('veilig: ECLI-link blijft', /href="https:\/\/juportal\.be\/content\/ECLI:BE:CASS:2020:ARR\.20200605\.1F\.3\/NL" class="je-ecli"/.test(veilig), veilig);
    waar('veilig: geen style-attribuut', !/style=/.test(veilig), veilig);
    waar('veilig: tekst "<script>" blijft ontsnapt', /&lt;script&gt;tekst&lt;\/script&gt;/.test(veilig), veilig);
    gelijk('veiligeUrl: javascript: geweigerd', JE.juportal.veiligeUrl('javascript:alert(1)'), '');
    gelijk('veiligeUrl: ander domein geweigerd', JE.juportal.veiligeUrl('https://evil.example/content/x'), '');
    gelijk('veiligeUrl: http geweigerd', JE.juportal.veiligeUrl('http://juportal.be/content/x'), '');
    gelijk('veiligeUrl: relatief naar Juportal', JE.juportal.veiligeUrl('/content/ECLI:BE:CASS:2020:ARR.20200605.1F.3/NL'), 'https://juportal.be/content/ECLI:BE:CASS:2020:ARR.20200605.1F.3/NL');
    const resKwaad = JE.juportal.leesResultaten(new DOMParser().parseFromString(
      (await (await fetch('fixtures/resultaten.html')).text()).replace('href="/content/ECLI:BE:ORGNT:2025:JUG.20250520.1/NL?HiLi=X"', 'href="javascript:alert(1)"'), 'text/html'));
    gelijk('resultaten: javascript:-link vervangen door veilige Juportal-link', resKwaad.resultaten[0].url, 'https://juportal.be/content/ECLI:BE:ORGNT:2025:JUG.20250520.1/NL');

    // ------------------------------------------------------------ fase 2: tekst, koppen, voetnoten
    const koppen = (d) => d.blokken.filter((b) => b.soort !== 'p').map((b) => `${b.soort}:${b.tekst}`);
    const tNl = JE.juportal.leesTekst(await pagina('beslissing-cassatie-nl.html'));
    gelijk('cassatie NL: koppen', koppen(tNl), [
      'kop1:I. RECHTSPLEGING VOOR HET HOF', 'kop1:II. CASSATIEMIDDELEN', 'kop1:III. BESLISSING VAN HET HOF',
      'kop2:Beoordeling', 'kop2:Eerste middel', 'kop2:Tweede middel', 'kop2:Vordering tot gemeenverklaring', 'kop1:Dictum']);
    waar('cassatie NL: kernoverweging "Krachtens artikel" herkend', tNl.blokken.some((b) => b.soort === 'p' && JE.patronen.beslissing.kern.some((re) => re.test(b.tekst)) && /^1\.\s*Krachtens/.test(b.tekst)));
    waar('cassatie NL: "faalt naar recht" herkend', tNl.blokken.some((b) => /faalt naar recht/.test(b.tekst) && JE.patronen.beslissing.kern.some((re) => re.test(b.tekst))));
    gelijk('cassatie NL: geen voetnoten', Object.keys(tNl.noten).length, 0);
    const tFr = JE.juportal.leesTekst(await pagina('beslissing-cassatie-fr.html'));
    gelijk('cassatie FR: koppen', koppen(tFr), [
      'kop1:I. La procédure devant la Cour', 'kop1:II. Le moyen de cassation', 'kop1:III. La décision de la Cour', 'kop2:Sur le moyen :', 'kop1:Par ces motifs,']);
    // ------------------------------------------------------------ R 19: preciezer citeren
    gelijk('citaat: Grondwettelijk Hof met nr. en B-paragraaf', JE.citaat.maak({ rechtscollege: 'Grondwettelijk Hof', hofCode: 'GHCC', datum: '2021-12-16', rolnummer: '184/2021', nummer: 'B.5.2' }), 'GwH 16 december 2021, nr. 184/2021, B.5.2.');
    gelijk('citaat: Cassatie met punt', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', hofCode: 'CASS', datum: '2023-01-09', rolnummer: 'C.22.0231.N', nummer: 'punt 5' }), 'Cass. 9 januari 2023, C.22.0231.N, punt 5.');
    gelijk('citaat: punt vóór de conclusie', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', hofCode: 'CASS', datum: '2023-01-09', rolnummer: 'C.22.0231.N', nummer: 'punt 5', conclusie: 'adv.-gen. H. Modelman' }), 'Cass. 9 januari 2023, C.22.0231.N, punt 5, concl. adv.-gen. H. Modelman.');

    // ------------------------------------------------------------ R 7: citaten
    const CIT = JE.citaten;
    const cit = (x) => CIT.inAlinea(x).bereiken.map(([b, e]) => x.slice(b, e));
    gelijk('citaten: “…”', cit('Het Hof zegt: “de sanctie geldt [de eiseres] niet”. Daarna.'), ['“de sanctie geldt [de eiseres] niet”']);
    gelijk('citaten: « … » met spaties', cit('L\'arrêt considère que « la confiance […] est factice », et rejette.'), ['« la confiance […] est factice »']);
    gelijk('citaten: „…“', cit('Er staat „onverminderd de kosten“ in de wet.'), ['„onverminderd de kosten“']);
    gelijk('citaten: "…" en \'…\'', cit('Hij zegt "niet juist" en \'te laat\' te zijn.'), ['"niet juist"', '\'te laat\'']);
    gelijk('citaten: apostroffen zijn geen citaat', cit('l’arrêt d’une société, zo\'n zaak, \'s avonds en aujourd’hui'), []);
    gelijk('citaten: geneste citaten → alleen het buitenste', cit('« il dit “oui” puis “non” » fin'), ['« il dit “oui” puis “non” »']);
    gelijk('citaten: niet gesloten → niets', cit('Het Hof zegt: “de sanctie geldt niet.'), []);
    gelijk('citaten: citaatblok over alinea\'s', CIT.inAlineas(['“Eerste regel', 'tweede regel', 'derde regel”.', 'Gewone tekst.']).map((x) => x.length), [1, 1, 1, 0]);
    gelijk('citaten: open zonder slot → geen blok', CIT.inAlineas(['“Eerste regel', 'tweede regel.']).map((x) => x.length), [0, 0]);
    const citatenIn = async (bestand) => {
      const tk = JE.juportal.leesTekst(await pagina(bestand));
      return CIT.inAlineas(tk.blokken.map((b) => b.tekst)).flatMap((r, i) => r.map(([b, e]) => tk.blokken[i].tekst.slice(b, e)));
    };
    const citFr = await citatenIn('beslissing-cassatie-fr.html');
    waar('citaten FR: « la condition de cessation de paiement […] est admise par [la demanderesse] »', citFr.some((c) => /^« la condition de cessation de paiement \[…\] est admise par \[la demanderesse\] »$/.test(c)), JSON.stringify(citFr.slice(0, 4)));
    waar('citaten FR: geen apostroffen (l’arrêt) als citaat', !citFr.some((c) => /^’|^l’/.test(c)));
    const citNl = await citatenIn('beslissing-cassatie-nl.html');
    waar('citaten NL: “onverminderd de kosten …”', citNl.some((c) => /^“onverminderd de kosten van de tegen hem ingestelde rechtspleging/.test(c)), JSON.stringify(citNl));
    const citFeit = await citatenIn('beslissing-feitenrechter.html');
    waar('citaten feitenrechter: "de afgifte van een afschrift van de akte …"', citFeit.some((c) => /^"de afgifte van een afschrift van de akte/.test(c)), JSON.stringify(citFeit));

    // ------------------------------------------------------------ R 3: markeringen (verankering, export)
    const MK = JE.markeringen;
    const mkTekst = 'Het middel faalt. Het middel faalt naar recht, want de belasting is verschuldigd. Het middel faalt opnieuw.';
    const tweede = mkTekst.indexOf('Het middel faalt', 5);
    const anker2 = MK.anker(mkTekst, tweede, tweede + 'Het middel faalt'.length);
    gelijk('markeringen: tweede van drie gelijke zinnen teruggevonden via prefix/suffix', MK.zoek(mkTekst, anker2), [tweede, tweede + 16]);
    gelijk('markeringen: ook na extra tekst ervoor', MK.zoek('Inleiding. ' + mkTekst, anker2), [tweede + 11, tweede + 27]);
    gelijk('markeringen: andere witruimte', MK.zoek('Het  middel\nfaalt naar recht', { exact: 'middel faalt naar', prefix: '', suffix: '' }), [5, 22]);
    gelijk('markeringen: niet gevonden → null', MK.zoek(mkTekst, { exact: 'bestaat niet', prefix: '', suffix: '' }), null);
    gelijk('markeringen: overlap weg (eerste wint)', MK.zonderOverlap([[5, 10], [0, 6], [12, 14]]).map((r) => r.slice(0, 2)), [[0, 6], [12, 14]]);
    gelijk('markeringen: ongeldige kleur geweigerd', MK.schoon({ kleur: 'oranje', exact: 'x y' }), null);
    const mkS = MK.schoon({ id: 'abc123', kleur: 'geel', exact: 'tekst', prefix: 'p'.repeat(100), nr: '<b>', taal: 'XX', notitie: 5 });
    gelijk('markeringen: zuiveren (prefix ingekort, nr/taal/notitie gecontroleerd)', [mkS.prefix.length, mkS.nr, mkS.taal, mkS.notitie], [32, '', 'NL', '']);
    gelijk('markeringen: back-up met vreemde sleutels en links gezuiverd', Object.keys(MK.schoonAlles({ 'ECLI:BE:CASS:2020:ARR.20200605.1F.3': { info: { url: 'javascript:alert(1)' }, items: [{ kleur: 'rood', exact: 'abc' }] }, '__proto__': { items: [] }, 'x': {} })), ['ECLI:BE:CASS:2020:ARR.20200605.1F.3']);
    gelijk('markeringen: link in info alleen naar Juportal', MK.schoonInfo({ url: 'https://evil.example/' }).url, '');
    const tNL = (k) => JE.t(k);
    gelijk('markeringen: export als citaat met referentie en nummer',
      MK.alsCitaten([{ info: { rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F' }, m: MK.schoon({ kleur: 'geel', exact: 'Het  middel\nfaalt.', nr: '5', notitie: 'kern' }) }],
        (info, nr) => JE.citaat.vanInfo(info, nr, {}, (n) => `punt ${n}`), { betekenis: (k) => MK.betekenis(k, {}, tNL) }),
      '“Het middel faalt.” (Cass. 5 juni 2020, C.19.0550.F, punt 5.)\n[Kernoverweging] kern');
    gelijk('markeringen: eigen betekenis gaat voor', MK.betekenis('rood', { rood: 'Tegen de fiscus' }, tNL), 'Tegen de fiscus');

    // ------------------------------------------------------------ R 4 / R 6: bibliotheek, zip en export
    gelijk('zip: CRC-32 van "123456789"', JE.zip.crc32(new TextEncoder().encode('123456789')).toString(16), 'cbf43926');
    const zipBlob = JE.zip.maak([{ naam: 'a/b:c.txt', data: 'hallo' }, { naam: 'a/b:c.txt', data: 'x' }]);
    const zipBytes = new Uint8Array(await zipBlob.arrayBuffer());
    gelijk('zip: begint met lokale kop en eindigt met einde centrale map', [zipBytes[0], zipBytes[1], zipBytes[zipBytes.length - 22], zipBytes[zipBytes.length - 21]], [0x50, 0x4b, 0x50, 0x4b]);
    gelijk('zip: veilige en unieke namen', [JE.zip.veiligeNaam('../x/y.pdf', new Set()), (() => { const g = new Set(); JE.zip.veiligeNaam('a.pdf', g); return JE.zip.veiligeNaam('A.pdf', g); })()], ['-x-y.pdf', 'A (2).pdf']);
    const bibS = JE.bibliotheek.schoon({ ecli: 'ECLI:BE:CASS:2020:ARR.20200605.1F.3', url: 'javascript:alert(1)', blokken: [{ soort: 'script', tekst: 'x', inhoud: [{ t: 'script', v: 'x' }, { t: '#', v: 'tekst' }, { t: 'a', href: 'javascript:x', k: [{ t: '#', v: 'link' }] }] }], dossiers: ['  A ', 'A', 5] });
    gelijk('bibliotheek: zuiveren (soort, knopen, links, dossiers)', [bibS.url, bibS.blokken[0].soort, JSON.stringify(bibS.blokken[0].inhoud), bibS.dossiers, bibS.hofCode], ['', 'p', '[{"t":"#","v":"tekst"},{"t":"b","k":[{"t":"#","v":"link"}]}]', ['A'], 'CASS']);
    gelijk('bibliotheek: ongeldig ECLI geweigerd', JE.bibliotheek.schoon({ ecli: 'ECLI:BE:x' }), null);
    const bibL = [{ ecli: 'a', hofCode: 'ORGNT', datum: '2024-01-01', tijd: 1, volgorde: null }, { ecli: 'b', hofCode: 'CASS', datum: '2010-01-01', tijd: 3, volgorde: null }, { ecli: 'c', hofCode: 'CASS', datum: '2020-01-01', tijd: 2, volgorde: null }];
    gelijk('bibliotheek: automatisch = hoogste rechtscollege, dan nieuw → oud', JE.bibliotheek.sorteer(bibL, 'auto').map((x) => x.ecli), ['c', 'b', 'a']);
    gelijk('bibliotheek: handmatig onthouden, rest automatisch erna', JE.bibliotheek.sorteer(bibL.map((x) => (x.ecli === 'a' ? { ...x, volgorde: 0 } : x)), 'handmatig').map((x) => x.ecli), ['a', 'c', 'b']);
    gelijk('bibliotheek: zoeken zonder accenten, ook in notities', JE.bibliotheek.zoek([{ ecli: 'x', dossiers: [], blokken: [{ tekst: 'Het prêt à taux zéro' }] }, { ecli: 'y', dossiers: [], blokken: [] }], 'PRET zero', {}).map((x) => x.b.ecli).concat(JE.bibliotheek.zoek([{ ecli: 'y', dossiers: [], blokken: [] }], 'geheim', { y: 'geheime notitie' }).map((x) => x.b.ecli)), ['x', 'y']);
    const instT = { citeerSjabloon: '{rechtscollege} {datum}, {rolnummer}.', afkortingen: {} };
    gelijk('export: bestandsnaam in citeerwijze (L 108)', JE.uitvoer.bestandsnaam({ rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F', ecli: 'E' }, instT, '.pdf'), 'Cass. 2020-06-05 C.19.0550.F.pdf');
    gelijk('export: GwH-nummer uit ECLI', JE.uitvoer.referentie({ rechtscollege: 'Grondwettelijk Hof', hofCode: 'GHCC', datum: '2021-01-14', ecli: 'ECLI:BE:GHCC:2021:ARR.005' }, instT), 'GwH 14 januari 2021, nr. 5/2021.');
    waar('export: CSV met BOM en geen formules', (() => { const c = JE.uitvoer.csv([{ rechtscollege: '=HYPERLINK("x")', ecli: 'ECLI:BE:CASS:2020:ARR.1', datum: '2020-01-01' }], instT, ['a', 'b', 'c', 'd', 'e', 'f']); return c.startsWith(String.fromCharCode(0xfeff)) && c.includes(`"'=HYPERLINK(""x"")"`); })());
    waar('export: HTML-bestand escapet de tekst', !JE.uitvoer.htmlBestand({ ecli: 'E', rechtscollege: '<script>', blokken: [{ soort: 'p', tekst: '<img onerror=x>', inhoud: [] }] }, instT, { gedownload: '', bron: '' }).includes('<img'));

    // ------------------------------------------------------------ R 13: Franse citeerwijze (voorstel)
    JE.citaat.zetTaal('FR');
    gelijk('citeren FR: Cass., 5 juin 2020, C.19.0550.F.', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2020-06-05', rolnummer: 'C.19.0550.F' }, {}), 'Cass., 5 juin 2020, C.19.0550.F.');
    gelijk('citeren FR: 1er + C.C. + n°', JE.citaat.maak({ rechtscollege: 'Grondwettelijk Hof', hofCode: 'GHCC', datum: '2021-07-01', rolnummer: '99/2021' }, {}), 'C.C., 1er juillet 2021, n° 99/2021.');
    gelijk('citeren FR: zetels vertaald (voorstel)', ['Hof van beroep van Gent', 'Arbeidshof van Luik', 'Rechtbank eerste aanleg Oost-Vlaanderen', 'Ondernemingsrechtbank Gent', 'Tribunal de première instance de Liège'].map((x) => JE.citaat.afkorting(x)), ['Gand', 'C. trav. Liège', 'Civ. Flandre orientale', 'Entr. Gand', 'Civ. Liège']);
    gelijk('citeren FR: punt → point', JE.citaat.punt('5'), 'point 5');
    JE.citaat.zetTaal('NL');
    gelijk('citeren NL: Franse naam → Nederlandse afkorting', ['Cour d\'appel de Liège', 'Cour du travail de Mons', 'Tribunal de l\'entreprise de Liège'].map((x) => JE.citaat.afkorting(x)), ['Luik', 'Arbh. Bergen', 'Ondern. Luik']);

    // ------------------------------------------------------------ R 10 / R 18: Fisconetplus en rechtsleer
    const fis = JE.links.fisconet('49', 'Wetboek van Inkomstenbelastingen', 'NL');
    gelijk('Fisconetplus: zoeklink artikel (vastgesteld patroon, zonder aanhalingstekens)', fis.artikel.url, 'https://www.minfin.fgov.be/myminfin-web/pages/public/fisconet/search/nl/Artikel%2049%20WIB%2092');
    gelijk('Fisconetplus: niet-fiscaal wetboek → geen link', JE.links.fisconet('1382', 'Burgerlijk Wetboek', 'NL'), null);
    gelijk('rechtsleer: AFT 1983 → archief AFT', JE.rechtsleer.link('A.F.T.', '1983'), { url: 'https://bib.kuleuven.be/rbib/collectie/archieven/aft', soort: 'zoeklink' });
    gelijk('rechtsleer: na 2000 → geen link; kleine letters → geen link', [JE.rechtsleer.link('TFR', '2005'), JE.rechtsleer.link('rw', '1990')], [null, null]);
    waar('rechtsleer: patroon herkent "R.W" en "C&FP" (punt erna hoort bij het verwijzingspatroon)', ['R.W', 'RW', 'C&FP'].every((x) => new RegExp(`^(?:${JE.rechtsleer.patroon()})$`, 'u').test(x)));

    // ------------------------------------------------------------ R 22: zelftest op een bewaarde beslissing
    const zt = JE.zelftest.controleerBeslissing(await pagina('beslissing-cassatie-fr.html'));
    gelijk('zelftest: herkent een cassatiearrest volledig', zt.filter((x) => !x.ok).map((x) => x.functie), []);
    gelijk('zelftest: lege pagina → alles ✗', JE.zelftest.controleerBeslissing(new DOMParser().parseFromString('<p>x</p>', 'text/html')).filter((x) => x.ok).length, 0);

    // ------------------------------------------------------------ R 17: links naar andere bronnen
    gelijk('links: Kamerstuk 54-2864/001 → pdf (vastgesteld patroon)', JE.links.kamerStuk('54', '2864', '001').url, 'https://www.dekamer.be/FLWB/PDF/54/2864/54K2864001.pdf');
    gelijk('links: Kamerstuk met nummer van 3 cijfers → geen link (niet vastgesteld)', JE.links.kamerStuk('55', '123', '001'), null);
    gelijk('links: HvJ C-123/45 → zoeklink', JE.links.hvj('C-123/45'), { url: 'https://curia.europa.eu/juris/liste.jsf?num=C-123/45', soort: 'zoeklink' });
    gelijk('links: EHRM-nummer ongeldig → geen link', JE.links.ehrm('12a/45'), null);

    // ------------------------------------------------------------ B 51 / B 147: taalversies en uitlijning
    const tVert = JE.juportal.leesTekst(await pagina('beslissing-cassatie-nl-vertaling.html'));
    const tv = (bestand, taal) => pagina(bestand).then((d) => JE.juportal.taalversies(JE.juportal.leesBeslissing(d), taal));
    const vFr = await tv('beslissing-cassatie-fr.html', 'FR');
    gelijk('taalversies: FR-origineel met NL-vertaling', [vFr.talen, vFr.origineel, vFr.isVertaling, vFr.ontbreekt], [['FR', 'NL'], 'FR', false, []]);
    const vVert = await tv('beslissing-cassatie-nl-vertaling.html', 'NL');
    gelijk('taalversies: NL-vertaling van FR-origineel', [vVert.talen, vVert.origineel, vVert.isVertaling, vVert.andere[0] && vVert.andere[0].url], [['NL', 'FR'], 'FR', true, 'https://juportal.be/content/ECLI:BE:CASS:2020:ARR.20200605.1F.3/FR']);
    const vNl = await tv('beslissing-cassatie-nl.html', 'NL');
    gelijk('taalversies: "Vertaling … nog niet beschikbaar" = alleen NL', [vNl.talen, vNl.ontbreekt], [['NL'], ['FR']]);
    const vFeit = await tv('beslissing-feitenrechter.html', 'NL');
    gelijk('taalversies: geen rij Versie(s) = alleen NL', [vFeit.talen, vFeit.ontbreekt], [['NL'], ['FR']]);
    gelijk('taalversies: javascript:-link genegeerd', JE.juportal.taalversies({ versiesLinks: [{ tekst: 'Origineel FR', url: 'javascript:alert(1)' }] }, 'NL').talen, ['NL']);
    const uit = JE.juportal.lijnTalenUit(tVert.blokken, tFr.blokken);
    waar('uitlijning NL-vertaling ↔ FR: per alinea of per kop', uit.wijze === 'alinea' || uit.wijze === 'gemengd', uit.wijze + ' NL=' + JSON.stringify(koppen(tVert)) + ' FR=' + JSON.stringify(koppen(tFr)) + ` n=${tVert.blokken.length}/${tFr.blokken.length}`);
    waar('uitlijning: koppen staan op dezelfde rij', uit.rijen.filter((r) => r.kop).every((r) => r.a.length === 1 && r.b.length === 1), JSON.stringify(uit.rijen.filter((r) => r.kop).map((r) => [r.a.map((x) => x.tekst), r.b.map((x) => x.tekst)])));
    const telBlokken = (z) => uit.rijen.reduce((n, r) => n + r[z].length, 0);
    gelijk('uitlijning: geen blok verloren', [telBlokken('a'), telBlokken('b')], [tVert.blokken.length, tFr.blokken.length]);
    const k = (x) => ({ soort: 'kop1', tekst: x, inhoud: [] });
    const p = (x) => ({ soort: 'p', tekst: x, inhoud: [] });
    gelijk('uitlijning: ongelijk aantal alinea\'s → per kop', JE.juportal.lijnTalenUit([k('I'), p('a'), p('b')], [k('I'), p('x')]).rijen.map((r) => [r.a.length, r.b.length]), [[1, 1], [2, 1]]);
    gelijk('uitlijning: andere opbouw → geheel', JE.juportal.lijnTalenUit([k('I'), p('a')], [p('x'), p('y'), p('z')]).wijze, 'geheel');
    const extra = JE.juportal.lijnTalenUit([k('I. Rechtspleging'), p('a'), k('II. Middel'), p('b'), k('Beoordeling'), p('c'), k('III. Beslissing'), p('d')], [k('I. La procédure'), p('x'), k('II. Le moyen'), p('y'), p('y2'), k('III. La décision'), p('z')]);
    gelijk('uitlijning: extra kop aan één kant schuift mee, volgende kop weer op één rij', extra.rijen.filter((r) => r.kop).map((r) => [r.a[0] && r.a[0].tekst, r.b[0] && r.b[0].tekst]), [['I. Rechtspleging', 'I. La procédure'], ['II. Middel', 'II. Le moyen'], ['III. Beslissing', 'III. La décision']]);

    const tFeit = JE.juportal.leesTekst(await pagina('beslissing-feitenrechter.html'));
    const kFeit = koppen(tFeit);
    waar('feitenrechter: "I. Voorgaanden" en "II.Beoordeling" als hoofdstuk', kFeit.includes('kop1:I. Voorgaanden') && kFeit.includes('kop1:II.Beoordeling'), JSON.stringify(kFeit));
    waar('feitenrechter: "A. In hoofdorde…" als tussenkop', kFeit.some((k) => /^kop2:A\. In hoofdorde/.test(k)), JSON.stringify(kFeit));
    waar('feitenrechter: "OM DEZE REDENEN"', kFeit.includes('kop1:OM DEZE REDENEN'), JSON.stringify(kFeit));
    waar('feitenrechter: geen koppen in de hoofding (partijen)', !kFeit.some((k) => /appellant|SCHELFHOUT/.test(k)), JSON.stringify(kFeit));
    const tConc = JE.juportal.leesTekst(await pagina('conclusie-om-nl.html'));
    gelijk('conclusie: 11 voetnoten', Object.keys(tConc.noten).length, 11);
    const noot2 = (() => { const d = document.createElement('div'); d.append(JE.bouwInhoud(tConc.noten['2'])); return d.innerHTML; })();
    waar('conclusie: voetnoot 2 met link naar arrest', /href="https:\/\/juportal\.be\/content\/ECLI:BE:CASS:2008:ARR\.20080926\.2\/NL"/.test(noot2), noot2);
    waar('conclusie: voetnoot zonder "(2)" vooraan', /^Cass\. 26 september 2008/.test(JE.inhoudTekst(tConc.noten['2'])), JE.inhoudTekst(tConc.noten['2']));
    // JE.el: event-attributen geweigerd, gevaarlijke links weggelaten, tekst blijft tekst.
    let geweigerd = false;
    try { JE.el('a', { onclick: 'alert(1)' }); } catch (e) { geweigerd = true; }
    waar('JE.el: onclick geweigerd', geweigerd);
    gelijk('JE.el: javascript:-href weggelaten', JE.el('a', { href: 'javascript:alert(1)' }).hasAttribute('href'), false);
    gelijk('JE.el: tekst blijft tekst', JE.el('p', null, '<img src=x onerror=alert(1)>').children.length, 0);
    waar('conclusie: verwijzing "(1)" in de tekst', tConc.blokken.some((b) => /derde\(1\)/.test(b.tekst)));
    waar('conclusie: scheidingslijn niet in de tekst', !tConc.blokken.some((b) => /^_{5,}$/.test(b.tekst)));
    gelijk('conclusie: advocaat-generaal', conc.advocaatGeneraal, 'Tester');
    gelijk('cassatie NL: titel advocaat-generaal', nl.advocaatGeneraalTitel, 'Advocaat-generaal');
    gelijk('referentie met conclusie', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2023-01-09', rolnummer: 'C.22.0231.N', conclusie: JE.citaat.conclusieNaam('Hendrik Modelman', 'Advocaat-generaal') }),
      'Cass. 9 januari 2023, C.22.0231.N, concl. adv.-gen. H. Modelman.');
    gelijk('referentie: conclusie uitgeschakeld', JE.citaat.maak({ rechtscollege: 'Hof van Cassatie', datum: '2023-01-09', rolnummer: 'C.22.0231.N', conclusie: 'adv.-gen. H. Modelman' }, { metConclusie: false }),
      'Cass. 9 januari 2023, C.22.0231.N.');
    gelijk('conclusienaam FR', JE.citaat.conclusieNaam('Philippe Modèle', "L'avocat général".replace("L'", '')), 'adv.-gen. P. Modèle');
    const fichesNl = JE.juportal.leesFiches(await pagina('beslissing-cassatie-nl.html'));
    waar('fiches gelezen', fichesNl.length >= 3 && fichesNl[0].rijen.length >= 1, JSON.stringify(fichesNl.slice(0, 1)));
    const annFr = JE.juportal.leesAnnotaties(await pagina('beslissing-cassatie-fr.html'));
    waar('annotaties gelezen', annFr && /Revue pratique des sociétés/.test(annFr[0].tekst), JSON.stringify(annFr));

    // ------------------------------------------------------------ zoeken op artikel (sectie N)
    gelijk('artikel: kaal nummer', ZV.artikelNormaal('49'), '49');
    gelijk('artikel: art. 49', ZV.artikelNormaal('art. 49'), '49');
    gelijk('artikel: paragraaf weg (vastgesteld op Juportal)', ZV.artikelNormaal('344, § 1'), '344');
    gelijk('artikel: §2 zonder spatie', ZV.artikelNormaal('art. 344 §2'), '344');
    gelijk('artikel: WER-notatie', ZV.artikelNormaal('XX.99, eerste lid'), 'XX.99');
    gelijk('artikel: undecies', ZV.artikelNormaal('1385 undecies'), '1385undecies');
    gelijk('artikel: lid weg', ZV.artikelNormaal('artikel 1017, vierde lid'), '1017');
    const a1 = ZV.artikelUitTekst('beroepskosten art. 49 WIB 92 bewijs');
    gelijk('zoekbalk: art. 49 WIB 92 herkend', a1 && [a1.artikel, a1.juportal, a1.expressie], ['49', 'Wetboek van Inkomstenbelastingen', 'beroepskosten bewijs']);
    const a2 = ZV.artikelUitTekst('artikel 1385undecies Ger.W.');
    gelijk('zoekbalk: Ger.W.', a2 && [a2.artikel, a2.juportal], ['1385undecies', 'Gerechtelijk Wetboek']);
    const a3 = ZV.artikelUitTekst('art. 344, § 1 CIR 92');
    gelijk('zoekbalk: FR-afkorting met paragraaf', a3 && [a3.artikel, a3.juportal], ['344', 'Wetboek van Inkomstenbelastingen']);
    gelijk('zoekbalk: geen artikel zonder "art"', ZV.artikelUitTekst('WIB beroepskosten'), null);
    const zArt = { ...leeg, basisWet: ['Q0lS'], basisWetArt: '344, § 1', talen: { NL: true, FR: false, DE: false } };
    const variant = ZV.tekstVariant(zArt, ['Wetboek van Inkomstenbelastingen']);
    waar('vangnet: tekstvariant bevat "artikel 344" WIB', variant.includes('("artikel 344" WIB)'), variant);
    const plan = ZV.zoekplan(zArt, ['Wetboek van Inkomstenbelastingen']);
    gelijk('vangnet: twee zoekopdrachten', plan.map((d) => d.id), ['wet', 'tekst']);
    gelijk('vangnet: deel 1 op het gegeven', [plan[0].params.basisWet, plan[0].params.basisWetArt], [['Q0lS'], '344']);
    gelijk('vangnet: deel 2 zonder wettelijke bepaling', [plan[1].params.basisWet, plan[1].params.basisWetArt], [[], '']);
    gelijk('vangnet uit: één zoekopdracht', ZV.zoekplan({ ...zArt, ookInTekst: false }, ['Wetboek van Inkomstenbelastingen']).map((d) => d.id), ['hoofd']);
    gelijk('vangnet: onbekend wetboek → geen tweede', ZV.zoekplan({ ...zArt, basisWet: ['TA=='] }, ['Wet']).map((d) => [d.id, !!d.geenVangnet]), [['wet', true]]);
    waar('controle: artikel zonder wetboek', ZV.controleer({ ...leeg, basisWetArt: '49' }).waarschuwingen.length === 1);

    const WB = JE.wetboeken;
    const groep = (waarde, tekst) => WB.groepVan({ waarde, tekst });
    gelijk('groep: WIB fiscaal', groep('Q0lS', 'Wetboek van Inkomstenbelastingen'), 'fiscaal');
    gelijk('groep: WIGB met tikfout fiscaal', groep('Q1RJUg==', 'Wetboek met Inkomstenbelasingen Gelijkgestelde Belastingen'), 'fiscaal');
    gelijk('groep: Ger.W. federaal', groep('Q0pVRA==', 'Gerechtelijk Wetboek'), 'federaal');
    gelijk('groep: Wet = algemeen type', groep('TA==', 'Wet'), 'types');
    gelijk('groep: Gecoordineerde Wetten = algemeen type', groep('TEM=', 'Gecoordineerde Wetten'), 'types');
    gelijk('groep: Grondwet 1994', groep('TkM=', 'Grondwet 1994'), 'grondwet');
    gelijk('groep: Decreet Vlaamse Raad', groep('RENGTA==', 'Decreet Vlaamse Raad'), 'gewest');
    gelijk('groep: Richtlijn EG/EU', groep('RFJF', 'Richtlijn EG/EU'), 'europees');
    gelijk('groep: rechtsbeginsel (code PGD)', groep('UEdEfDM2MzI=', 'Algemeen rechtsbeginsel "non bis in idem"'), 'beginselen');
    gelijk('groep: Grondwettelijk Hof niet bij Grondwet', groep('Q0NPTg==', 'Grondwettelijk Hof'), 'overige');
    gelijk('leesbaar label', WB.leesbaar('Wetboek met Inkomstenbelasingen Gelijkgestelde Belastingen'), 'Wetboek met Inkomstenbelastingen Gelijkgestelde Belastingen');
    gelijk('datum nodig: Wet ja, WIB nee', [WB.vraagtDatum({ waarde: 'TA==', tekst: 'Wet' }), WB.vraagtDatum({ waarde: 'Q0lS', tekst: 'Wetboek van Inkomstenbelastingen' })], [true, false]);
    gelijk('volgnummer: KB met nummer', WB.vraagtNummer({ tekst: 'Koninklijk Besluit met nummer' }), true);
    const wl = new JE.WetboekLijst(document.createElement('div'), { items: [] });
    const bundels = wl.bundels([
      { waarde: 'a', tekst: 'Algemeen rechtsbeginsel van het verbod van ongerechtvaardigde verrijking', aantal: 2 },
      { waarde: 'b', tekst: 'Algemeen rechtsbeginsel van het verbod van ongerechtvaardigde verrijking', aantal: 1 },
      { waarde: 'c', tekst: 'Algemeen rechtsbeginsel van de verrijking zonder oorzaak', aantal: 3 },
      { waarde: 'd', tekst: 'Algemeen rechtsbeginsel van de scheiding der machten', aantal: 1 },
    ]);
    gelijk('beginselen: varianten gebundeld', bundels.map((b) => b.leden.map((x) => x.waarde).join('')), ['abc', 'd']);
    waar('zoeken op afkorting: "CIR" vindt het WIB', wl.past({ waarde: 'Q0lS', tekst: 'Wetboek van Inkomstenbelastingen' }, ['cir']));
    waar('zoeken op afkorting: "Ger.W" vindt het Ger.W.', wl.past({ waarde: 'Q0pVRA==', tekst: 'Gerechtelijk Wetboek' }, ['gerw']));

    // ------------------------------------------------------------ vertalingen
    const htmlSleutels = new Set();
    for (const pagina of ['../src/pages/zoeken.html', '../src/pages/opties.html', '../src/pages/privacy.html']) {
      const d = new DOMParser().parseFromString(await (await fetch(pagina)).text(), 'text/html');
      for (const attr of ['data-t', 'data-t-html', 'data-t-title', 'data-t-placeholder', 'data-t-aria']) {
        d.querySelectorAll(`[${attr}]`).forEach((el) => htmlSleutels.add(el.getAttribute(attr)));
      }
    }
    const zonderFR = [...htmlSleutels].filter((k) => !(k in JE.teksten.FR));
    gelijk('vertaling: elke HTML-tekst heeft een Franse versie', zonderFR, []);
    const zonderFRjs = Object.keys(JE.teksten.NL).filter((k) => !(k in JE.teksten.FR));
    gelijk('vertaling: elke JS-tekst heeft een Franse versie', zonderFRjs, []);
    const jsBronnen = await Promise.all(['../src/pages/zoeken.js', '../src/shared/zoekvraag.js', '../src/pages/rondleiding.js', '../src/pages/keuzelijst.js', '../src/pages/opties.js', '../src/pages/wetboeklijst.js', '../src/content/beslissing.js']
      .map((p) => fetch(p).then((r) => r.text())));
    const gebruikt = new Set();
    for (const bron of jsBronnen) for (const m of bron.matchAll(/\bt\('([\w.]+)'/g)) gebruikt.add(m[1]);
    for (const bron of jsBronnen) for (const m of bron.matchAll(/JE\.t\('([\w.]+)'/g)) gebruikt.add(m[1]);
    const ontbrekend = [...gebruikt].filter((k) => !(k in JE.teksten.NL) && !k.endsWith('.')); // "sort.kort." en "via." worden aangevuld
    gelijk('vertaling: alle gebruikte sleutels bestaan in NL', ontbrekend, []);
    JE.zetTaal('FR');
    gelijk('vertaling: FR met variabele', JE.t('res.titel', { totaal: 42, geladen: 20 }), '42 résultats · 20 chargés');
    JE.zetTaal('NL');

    // ------------------------------------------------------------ contrast WCAG AA (K 98), licht en donker thema
    const lum = (hex) => {
      const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const paren = [['tekst', 'wit'], ['tekst', 'vlak'], ['zacht', 'wit'], ['zacht', 'vlak'], ['accent', 'wit'], ['accent', 'vlak'],
      ['knop-tekst', 'accent'], ['tekst', 'accent-licht'], ['accent', 'accent-licht'], ['fout', 'fout-licht'], ['let-op', 'let-op-licht'],
      ['ok', 'ok-licht'], ['tekst', 'markeer']];
    for (const thema of ['licht', 'donker']) {
      document.documentElement.dataset.thema = thema;
      const st = getComputedStyle(document.documentElement);
      const kleur = (n) => st.getPropertyValue('--' + n).trim();
      const slecht = paren.map(([v, a]) => [v, a, contrast(kleur(v), kleur(a))]).filter(([, , c]) => c < 4.5)
        .map(([v, a, c]) => `${v} op ${a}: ${c.toFixed(2)}`);
      gelijk(`contrast WCAG AA (4,5:1), thema ${thema}`, slecht, []);
    }
    delete document.documentElement.dataset.thema;
  } catch (e) {
    uitslagen.push({ naam: 'onverwachte fout', ok: false, detail: e.stack || String(e) });
  }

  const ok = uitslagen.filter((u) => u.ok).length;
  const samenvatting = `TESTS: ${ok}/${uitslagen.length} geslaagd`;
  document.title = samenvatting;
  document.getElementById('samenvatting').textContent = samenvatting;
  document.getElementById('uitslag').innerHTML = uitslagen.map((u) =>
    `<li class="${u.ok ? 'ok' : 'nok'}">${u.ok ? '✓' : '✗'} ${JE.html(u.naam)}${u.detail ? `<pre>${JE.html(u.detail)}</pre>` : ''}</li>`).join('');
})();
