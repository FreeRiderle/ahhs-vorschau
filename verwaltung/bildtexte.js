// Englische Fassungen beim Speichern im Redaktionssystem erzeugen.
// Das Sprachmodell läuft nur hier im Worker, ohne Text oder Bilder zu versenden.
(() => {
  'use strict';
  let engine;
  const translations = new Map();
  const terms = new Map(Object.entries({
    'dampflok':'steam locomotive', 'dampflokomotive':'steam locomotive',
    'elektrolok':'electric locomotive', 'e-lok':'electric locomotive',
    'tenderlok':'tank engine', 'schlepptenderlokomotive':'tender locomotive',
    'personenwagen':'passenger coach', 'güterwagen':'goods wagon', 'gepäckwagen':'luggage van',
    'speisewagen':'dining car', 'kesselwagen':'tank wagon', 'güterzug':'goods train',
    'panzerzug':'armoured train', 'amerikanischer panzerzug':'American armoured train',
    'am. panzerzug':'American armoured train', 'kaiserwagen':'“Kaiser” coach',
    'feuerspritze':'fire pumper', 'dampf-feuerspritze':'steam fire pumper',
    'linienschiff':'battleship', 'limousine':'limousine',
    'stellwerk':'signal box', 'bahnsteig':'platform', 'bahnhof':'station',
    'kastenbrücke':'box girder bridge', 'lokomotive':'locomotive', 'lok':'locomotive',
    'dampfmaschine':'steam engine', 'blechspielzeug':'tinplate toy', 'raddampfer':'paddle steamer'
  }));
  function model() {
    if (!engine) engine = import('./uebersetzung/translator.js').then(({LatencyOptimisedTranslator}) =>
      new LatencyOptimisedTranslator({
        registryUrl: new URL('uebersetzung/modelle.json', document.baseURI).href,
        useNativeIntGemm: false, downloadTimeout: 120000, cacheSize: 128
      }));
    return engine;
  }
  async function translatePart(text) {
    if (!text || !/[\p{L}]/u.test(text)) return text;
    const known = window.AHHS_EN[text] || terms.get(text.toLowerCase()) || translations.get(text);
    if (known) return known;
    const translator = await model();
    const result = await translator.translate({from:'de', to:'en', text, html:false});
    const en = result.target.text.trim();
    if (!en) throw new Error('Kein Übersetzungsergebnis erhalten.');
    translations.set(text, en);
    return en;
  }
  // Spurnummern in beiden Sprachen einheitlich schreiben. Spur 00, H0 und
  // Schmalspur-Zusätze sind eigene Bezeichnungen und bleiben erhalten.
  const gaugeNames = new Map(Object.entries({
    null:'0', o:'0', eins:'1', i:'1', zwei:'2', ii:'2', drei:'3', iii:'3',
    vier:'4', iv:'4', fünf:'5', v:'5', sechs:'6', sieben:'7', acht:'8', neun:'9',
    ho:'H0', h0:'H0', n:'N', z:'Z', tt:'TT', g:'G'
  }));
  function gauges(text) {
    return text.replace(/\bspur(?:\s*-\s*|\s*)(\d+[emfi]?|H0[emfi]?|HO|TT|N|Z|G|O|I{1,3}|IV|V|null|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun)\b/giu,
      (_, code) => 'Spur ' + (gaugeNames.get(code.toLowerCase()) || code));
  }
  async function translate(text) {
    // Freie Beschreibungen im Zusammenhang übersetzen. Bei Objektnamen
    // bleiben Hersteller, Spurweiten, Modellnummern und Schiffsnamen exakt.
    const fixed = /\b(?:Märklin|Bing|Doll|Issmayer|Hausser|Kraus-Fandor|Schoenner)\b|\bSpur (?:H?0[emfi]?|\d+[emfi]?|N|Z|G|TT)\b|\bH0[emfi]?\b|„[^“]+“|"[^"]+"|\b(?:[A-Z]{1,4} ?)?\d[\d./-]*[A-Za-z]?\b/gu;
    const pieces = [];
    let start = 0;
    for (const match of text.matchAll(fixed)) {
      const phrase = text.slice(start, match.index);
      pieces.push(await part(phrase));
      pieces.push(match[0].replace(/^Spur\s*/, 'Gauge ').replace(/^„(.+)“$/, '“$1”'));
      start = match.index + match[0].length;
    }
    pieces.push(await part(text.slice(start)));
    return pieces.join('').trim();
  }
  async function part(s) {
    const core = s.trim();
    if (!core) return s;
    const result = await translatePart(core);
    return s.replace(core, () => result);
  }

  window.CMS.registerEventListener({name:'preSave', async handler({entry}) {
    const field = {'daten/katalog.json':'bilder', 'daten/highlights.json':'objekte'}[entry.get('path')];
    if (!field) return;
    let data = entry.get('data');
    const images = data.get(field);
    if (!images?.size) return;
    let status;
    try {
      for (let i=0; i<images.size; i++) {
        const image = images.get(i);
        const previous = image.get('englisch');
        let old = {};
        try { old = JSON.parse(previous || '{}') || {}; } catch (_) { /* bei Bedarf erneuern */ }
        const current = {};
        for (const key of ['titel','alt','details']) {
          const value = image.get(key) || '';
          const normalized = gauges(value);
          if (normalized !== value) data = data.setIn([field, i, key], normalized);
          const de = normalized.trim();
          if (!de || window.AHHS_EN[de]) continue;
          if (old[key]?.de === de && old[key].en) { current[key] = old[key]; continue; }
          if (!status) {
            status = document.createElement('div');
            status.setAttribute('role','status');
            status.style.cssText = 'position:fixed;inset:auto 12px 12px;z-index:2147483647;margin:auto;width:fit-content;padding:14px 20px;background:#202124;color:#fff;pointer-events:none';
            status.textContent = 'Bildtexte werden auf diesem Gerät ins Englische übersetzt …';
            document.body.append(status);
          }
          current[key] = {de, en:await translate(de)};
        }
        const path = [field, i, 'englisch'];
        if (Object.keys(current).length) data = data.setIn(path, JSON.stringify(current));
        else if (previous) data = data.deleteIn(path);
      }
      return data;
    } catch (error) {
      engine?.then(t => t.delete()).catch(() => {});
      engine = null;
      throw new Error('Die englischen Bildtexte konnten nicht erstellt werden. Bitte erneut speichern.', {cause:error});
    } finally { status?.remove(); }
  }});
})();
