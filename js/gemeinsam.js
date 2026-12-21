(() => {
  'use strict';
  const mailDomain = 'auktion-hohenstaufen.de';
  const email = 'mail@' + mailDomain;
  // Auf GitHub Pages bleibt das Formular eine rein lokale Vorschau. Nur die
  // HTTPS-Auftritte des Auktionshauses verwenden den eigenen PHP-Endpunkt.
  const direkt = location.protocol === 'https:' &&
    ['auktion-hohenstaufen.staging.ctl.de', mailDomain, 'www.' + mailDomain].includes(location.hostname);
  if (direkt) {
    const formular = document.querySelector('#einlieferung-dialog form');
    if (formular) formular.dataset.endpoint = 'einlieferung.php';
    const hosting = document.getElementById('ds-hosting');
    if (hosting) hosting.hidden = false;
    document.getElementById('ds-github')?.remove();
    document.getElementById('ds-vorschau')?.remove();
  }
  const footer = document.getElementById('kontakt');
  if (!footer) return;

  // Das gemeinsame Kontaktfenster nutzt die Kontaktdaten und Linkziele der Fußzeile.
  // Ohne JavaScript führt der Anker weiterhin direkt zu den Kontaktdaten.
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="kontakt-karte" aria-labelledby="kh-titel" aria-describedby="kh-details">
      <div class="kh-block">
        <button class="kh-close" type="button" aria-label="Kontakt schließen" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
        <div class="kh-kopf">
          <div class="kh-marke"><i></i>Auktionshaus Hohenstaufen</div>
          <h2 id="kh-titel">Kontakt<span>.</span></h2>
          <div class="kh-zug" aria-hidden="true"></div>
        </div>
        <div id="kh-details">
          <div class="kh-info">
            <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>Anschrift</h3>
            <p>Rosenstrasse 15<br>73033 Göppingen</p>
            <small class="kh-fax"></small>
          </div>
        </div>
        <div class="kh-aktion">
          <a class="kh-tel">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H4a2 2 0 0 0-2 2c1 10 7 16 17 17a2 2 0 0 0 2-2v-4l-5-2-2.5 2a16 16 0 0 1-5.5-5.5L10 8Z"/></svg>
            <span><small>Anrufen</small></span>
            <svg class="kh-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 20 4M5 4h15v15"/></svg>
          </a>
          <a class="kh-mail">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v15H2zM2.5 6l9.5 7L21.5 6"/></svg>
            <span><small>E-Mail schreiben</small></span>
            <svg class="kh-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 20 4M5 4h15v15"/></svg>
          </a>
        </div>
      </div>
    </dialog>`);
  const karte = document.getElementById('kontakt-karte');
  const telefon = footer.querySelector('.kontakt-telefon');
  const post = footer.querySelector('.kontakt-mail');
  for (const [ziel, quelle] of [['.kh-tel', telefon], ['.kh-mail', post]]) {
    const link = karte.querySelector(ziel);
    link.href = quelle.getAttribute('href');
    link.querySelector('span').append(quelle.textContent);
  }
  karte.querySelector('.kh-fax').textContent = footer.querySelector('.kontakt-fax').textContent;
  const details = karte.querySelector('#kh-details');
  for (const abschnitt of footer.querySelectorAll('.kontakt-zeiten > div')) {
    const block = abschnitt.cloneNode(true);
    block.className = 'kh-info kh-zeiten';
    block.querySelector('h3').insertAdjacentHTML('afterbegin',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/></svg>');
    details.append(block);
  }

  let ausloeser;
  function kontaktOeffnen(link) {
    ausloeser = link;
    karte.showModal();
    karte.scrollTop = 0;
  }
  document.querySelectorAll('a[href="#kontakt"]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', karte.id);
    link.addEventListener('click', event => {
      event.preventDefault();
      kontaktOeffnen(link);
    });
  });
  karte.querySelector('.kh-close').addEventListener('click', () => karte.close());
  karte.addEventListener('click', event => {
    if (event.target === karte) karte.close();
  });
  karte.addEventListener('close', () => {
    // Im mobilen Menü ist der auslösende Link nach der Auswahl verborgen.
    const ziel = ausloeser.offsetWidth ? ausloeser : document.querySelector('.hs-menu-btn');
    ziel.focus({preventScroll:true});
  });
  // Direktlinks, etwa von der Fehlerseite, nur beim ersten Aufruf öffnen.
  if (location.hash === '#kontakt') {
    history.replaceState(history.state, '', location.href.split('#')[0]);
    kontaktOeffnen(document.querySelector('.hs-links a[href="#kontakt"]'));
  }

  // Die Website übergibt nur einen Entwurf. Gesendet wird im E-Mail-Programm.
  function entwurf(empfaenger, betreff, nachricht) {
    const url = 'mailto:' + empfaenger + '?subject=' + encodeURIComponent(betreff)
      + '&body=' + encodeURIComponent(nachricht.replace(/\r?\n/g, '\r\n'));
    window.location.href = url;
  }

  const adresse = footer.querySelector('#hs-mail');
  adresse.required = true;
  adresse.autocomplete = 'email';
  adresse.form.querySelector('button').type = 'submit';
  adresse.form.addEventListener('submit', event => {
    event.preventDefault();
    if (document.documentElement.lang === 'en') {
      entwurf(email, 'Newsletter subscription', 'Hello,\n\nPlease add '
        + adresse.value.trim() + ' to your newsletter mailing list.\n\nThank you!');
      return;
    }
    entwurf(email, 'Anmeldung zum Newsletter', 'Guten Tag,\n\nbitte nehmen Sie die E-Mail-Adresse '
      + adresse.value.trim() + ' in Ihren Newsletter-Verteiler auf.\n\nVielen Dank!');
  });

  const dialog = document.createElement('dialog');
  dialog.className = 'anfrage';
  dialog.setAttribute('aria-labelledby', 'anfrage-titel');
  dialog.innerHTML = '<form>'
    + '<header><h2 id="anfrage-titel">Kontakt.</h2><button type="button" aria-label="Schließen">×</button></header>'
    + '<label>Ihr Name<input autocomplete="name" name="name" maxlength="90" required></label>'
    + '<label>Ihre E-Mail-Adresse<input type="email" autocomplete="email" name="email" maxlength="180" required></label>'
    + '<label>Betreff<input name="betreff" required maxlength="100" value="Anfrage zur Auktion"></label>'
    + '<label>Ihre Nachricht<textarea rows="5" name="nachricht" maxlength="1200" required></textarea></label>'
    + '<button type="submit">E-Mail öffnen <span aria-hidden="true">→</span></button>'
    + '</form>';
  footer.appendChild(dialog);
  footer.querySelector('[data-anfrage]').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('[type=button]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.target);
    // Nur dieses Formular adressiert das Info-Postfach im Mailprogramm.
    entwurf('info@' + mailDomain, data.get('betreff').trim(), data.get('nachricht').trim()
      + '\n\n' + data.get('name').trim() + '\n' + data.get('email').trim());
  });

  // Das Jahr der Vorschau folgt dem im CMS eingetragenen Haupttermin.
  function jahrAktualisieren(daten) {
    const jahr = String(daten.auktion_datum || '').match(/\b(?:19|20)\d{2}\b/);
    if (!jahr) return;
    document.querySelectorAll('a[href$="#vorschau-2027"], #vs-h').forEach(el => {
      for (const text of el.childNodes) {
        if (text.nodeType === Node.TEXT_NODE) text.nodeValue = text.nodeValue.replace('2027', jahr[0]);
      }
    });
  }
  // Auch bei direkt bearbeiteten CMS-Daten nur vollständige, sichere Ziele übernehmen.
  function gebotsziel(wert, mailErlaubt = false) {
    if (typeof wert !== 'string') return null;
    const ziel = wert.trim();
    if (mailErlaubt && /^mailto:[\w.+-]+@[\w.-]+\.[\w-]+$/i.test(ziel)) return new URL(ziel);
    if (!/^https:\/\/[^/?#@:\\\s]/i.test(ziel) || /[\s\\]/.test(ziel)) return null;
    try {
      const url = new URL(ziel);
      return url.username || url.password ? null : url;
    } catch { return null; }
  }

  if (document.getElementById('vorschau')) {
    // Bei leerem Feld bleibt das Fenster bedienbar, der Link hat kein Ziel.
    function gebotslink(selector, ziel) {
      const link = document.querySelector(selector);
      if (!ziel) {
        link.removeAttribute('href');
        link.setAttribute('aria-disabled', 'true');
      } else {
        link.href = ziel.href;
        link.removeAttribute('aria-disabled');
      }
      if (ziel?.protocol === 'https:') {
        link.target = '_blank';
        link.rel = 'noopener';
      } else {
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    }

    const vorabText = document.getElementById('vorgebot-text');
    const vorabStandard = vorabText.innerHTML;
    const vorabButton = document.querySelector('#vorgebot-hinweis .btn');
    const vorabLabel = vorabButton.firstChild.nodeValue;
    document.addEventListener('ahhs:termin', event => {
      const vorab = gebotsziel(event.detail.online_vorgebote_link, true);
      gebotslink('#lot-hinweis .btn', gebotsziel(event.detail.online_bieten_link));
      gebotslink('#vorgebot-hinweis .btn', vorab);
      const mail = vorab?.protocol === 'mailto:';
      vorabButton.firstChild.nodeValue = !vorab ? vorabLabel :
        mail ? 'Vorgebot per E-Mail senden ' : 'Vorgebot online abgeben ';
      vorabText.innerHTML = mail
        ? 'Ab etwa <strong>zwei Wochen vor Auktionsbeginn</strong> können Sie uns Ihr Vorgebot per E-Mail senden. Bitte nennen Sie die Katalognummer, die Bezeichnung des Loses und Ihr Höchstgebot.'
        : vorabStandard;
      jahrAktualisieren(event.detail);
    });
  } else {
    fetch('daten/vorschau.json', {cache: 'no-cache'}).then(r => r.json()).then(jahrAktualisieren)
      .catch(() => { /* Bei einem Lesefehler bleibt der ursprüngliche Text stehen. */ });
  }
})();
