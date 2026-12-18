(() => {
  'use strict';
  const email = 'mail@auktion-hohenstaufen.de';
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
          <div class="kh-info">
            <h3><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/></svg>Öffnungszeiten</h3>
            <p class="kh-zeiten"></p>
            <small>Vorbesichtigung an Auktionstagen <span>ab 9:00 Uhr</span></small>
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
  karte.querySelector('.kh-zeiten').append(footer.querySelector('.kontakt-zeiten').cloneNode(true));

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
  function entwurf(betreff, nachricht) {
    const url = 'mailto:' + email + '?subject=' + encodeURIComponent(betreff)
      + '&body=' + encodeURIComponent(nachricht.replace(/\r?\n/g, '\r\n'));
    window.location.href = url;
  }

  const adresse = footer.querySelector('#hs-mail');
  adresse.required = true;
  adresse.autocomplete = 'email';
  adresse.form.querySelector('button').type = 'submit';
  adresse.form.addEventListener('submit', event => {
    event.preventDefault();
    const hinweis = document.getElementById('testansicht');
    if (hinweis) {
      hinweis.showModal();
      return;
    }
    entwurf('Anmeldung zum Newsletter', 'Guten Tag,\n\nbitte nehmen Sie die E-Mail-Adresse '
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
    + '<p>Ihr E-Mail-Programm öffnet einen Entwurf an <a href="mailto:' + email + '">' + email
    + '</a>. Dort können Sie Anhänge ergänzen und die Nachricht selbst absenden.</p>'
    + '<button type="submit">E-Mail öffnen <span aria-hidden="true">→</span></button>'
    + '</form>';
  footer.appendChild(dialog);
  footer.querySelector('[data-anfrage]').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('[type=button]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.target);
    entwurf(data.get('betreff').trim(), data.get('nachricht').trim()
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
  if (document.getElementById('vorschau')) {
    document.addEventListener('ahhs:termin', event => jahrAktualisieren(event.detail));
  } else {
    fetch('daten/vorschau.json', {cache: 'no-cache'}).then(r => r.json()).then(jahrAktualisieren)
      .catch(() => { /* Bei einem Lesefehler bleibt der ursprüngliche Text stehen. */ });
  }
})();

document.addEventListener('click', function (event) {
  if (event.target.closest('a[href="#testansicht"]')) {
    event.preventDefault();
    document.getElementById('testansicht').showModal();
  }
});
