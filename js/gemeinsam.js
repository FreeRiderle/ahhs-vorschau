(() => {
  'use strict';
  const email = 'info@auktion-hohenstaufen.de';
  const footer = document.getElementById('kontakt');
  if (!footer) return;

  // Die Website übergibt nur einen Entwurf. Gesendet wird im E-Mail-Programm.
  function entwurf() {
    document.getElementById('testansicht').showModal();
  }

  const adresse = footer.querySelector('#hs-mail');
  adresse.required = true;
  adresse.autocomplete = 'email';
  adresse.form.querySelector('button').type = 'submit';
  adresse.form.addEventListener('submit', event => {
    event.preventDefault();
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
    + '<p>Ihr E-Mail-Programm öffnet einen Entwurf an <a href="#testansicht">' + email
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
