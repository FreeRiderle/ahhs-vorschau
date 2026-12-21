// Sprache im Link mitführen. Keine Cookies und kein externer Übersetzungsdienst.
(() => {
  'use strict';
  const english = new URLSearchParams(location.search).get('lang') === 'en';
  const button = document.querySelector('.hs-language');
  const label = document.createElement('span');
  label.className = 'hs-language-label';
  label.textContent = english ? 'Current language' : 'Aktuelle Sprache';
  const code = document.createElement('span');
  code.className = 'hs-language-code';
  code.textContent = english ? 'EN' : 'DE';
  button.replaceChildren(label, code);
  button.title = english ? 'Switch to German' : 'Auf Englisch wechseln';
  button.setAttribute('aria-label', label.textContent + ' ' + code.textContent + '. ' + button.title);
  button.hidden = false;
  button.addEventListener('click', () => {
    const url = new URL(location.href);
    if (english) url.searchParams.delete('lang');
    else url.searchParams.set('lang', 'en');
    location.assign(url);
  });
  if (!english) return;
  document.documentElement.lang = 'en';
  const dict = window.AHHS_EN;
  // Dieselben Texte erscheinen in Navigation, CMS, Galerien und Dialogen.
  // Nur bekannte Texte ersetzen, niemals HTML oder Formulareingaben auswerten.
  function translate(s) {
    const key = s.trim().replace(/\s+/g, ' ');
    if (!key) return s;
    let value = dict[key];
    if (value === undefined) {
      // Zusammengesetzte, nummerierte Steuerelemente.
      value = key
        .replace(/^Bild (\d+) von (\d+) vergrößern/, 'Enlarge image $1 of $2')
        .replace(/^Objekt (\d+) von (\d+)/, 'Item $1 of $2')
        .replace(/^Vergrößern: Bild (\d+)$/, 'Enlarge image $1')
        .replace(/^Vergrößern: /, 'Enlarge: ')
        .replace(/^von (\d+)$/, 'of $1')
        .replace(/^Auktion (\d{4}), Blatt (\d+) von (\d+) vergrößern$/, 'Enlarge sheet $2 of $3 from the $1 auction')
        .replace(/^Blatt (\d+) \/ (\d+)$/, 'Sheet $1 / $2')
        .replace(/^Ergebnisblatt (\d+) der Auktion (\d{4})$/, 'Results sheet $1 from the $2 auction')
        .replace(/^Sie haben (\d+) Fotos ausgewählt\. Höchstens 25 Fotos sind möglich\./, 'You selected $1 photos. You can upload up to 25.')
        .replace(/Die Fotos überschreiten zusammen 15 MB\. Bitte wählen Sie kleinere Dateien\./, 'The photos exceed the combined limit of 15 MB. Please choose smaller files.')
        .replace(/Ihre bisherige Auswahl bleibt erhalten\.$/, 'Your previous selection has been kept.')
        .replace(/^(\d{1,3}(?:\.\d{3})+) €$/, (_, n) => '€' + n.replaceAll('.', ','));
      if (value === key) return s;
    }
    return s.slice(0, s.length - s.trimStart().length) + value + s.slice(s.trimEnd().length);
  }
  window.ahhsText = translate;
  const attrs = ['title', 'alt', 'placeholder', 'aria-label', 'aria-description', 'aria-roledescription'];
  function attribute(el, name) {
    const before = el.getAttribute(name);
    if (!before) return;
    const after = translate(before);
    if (after !== before) el.setAttribute(name, after);
  }
  function link(a) {
    const pdf = a.closest('[data-pdf-en]');
    if (pdf) {
      a.href = pdf.dataset.pdfEn;
      a.hreflang = 'en';
      return;
    }
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    const url = new URL(href, document.baseURI);
    if (url.protocol === 'mailto:' && url.searchParams.has('subject')) {
      const subject = url.searchParams.get('subject');
      if (dict[subject]) {
        url.searchParams.set('subject', dict[subject]);
        a.href = url.href.replaceAll('+', '%20');
      }
    } else if (url.origin === location.origin && url.pathname.endsWith('.html')) {
      url.searchParams.set('lang', 'en');
      a.href = url.href;
    }
  }
  function render(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const current = node.data;
      const translated = translate(current);
      if (translated !== current) node.data = translated;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,noscript,svg,[translate="no"],.hs-language')) return;
    for (const name of attrs) attribute(node, name);
    if (node.matches('textarea')) return;
    if (node.matches('a[href]')) link(node);
    if (node.matches('meta[name=description],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"],meta[name="twitter:image:alt"]')) attribute(node, 'content');
    if (node.matches('input[name=betreff]')) attribute(node, 'value');
    for (const child of node.childNodes) render(child);
  }

  document.querySelector('meta[property="og:locale"]').content = 'en_GB';
  render(document.documentElement);
  // Auch nachgeladene Archivblätter, Formularhinweise und geänderte Bildtitel.
  // Keine Beobachtung von Animationen, CSS, Dateiinhalten oder Eingabewerten.
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') attribute(change.target, change.attributeName);
      else if (change.type === 'characterData') render(change.target);
      else for (const item of change.addedNodes) render(item);
    }
  }).observe(document.body, {subtree:true, childList:true, characterData:true, attributeFilter:attrs});
})();
