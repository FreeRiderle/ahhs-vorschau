// Die gemeinsame Seitenlogik setzt den Versand-Endpunkt nur für den Webserver.
(() => {
  'use strict';
  const dialog = document.getElementById('einlieferung-dialog');
  const form = dialog.querySelector('form');
  const eingabe = form.querySelector('input[type=file]');
  const ablage = form.querySelector('.el-drop');
  const fotofehler = document.createElement('small');
  fotofehler.className = 'el-fotofehler';
  fotofehler.setAttribute('role', 'alert');
  ablage.append(fotofehler);
  const galerie = form.querySelector('.el-bilder');
  const status = form.querySelector('.el-status');
  const senden = form.querySelector('[type=submit]');
  const titel = dialog.querySelector('#el-titel');
  const danke = dialog.querySelector('.el-danke');
  const dankTitel = dialog.querySelector('#el-dank-titel');
  const dankText = dialog.querySelector('#el-dank-text');
  const fotos = [];
  let beschaeftigt = false;

  function meldung(text, fehler = false) {
    status.textContent = text;
    status.toggleAttribute('data-fehler', fehler);
    if (text) status.focus();
  }

  function beschriften() {
    senden.querySelector('span').textContent = form.dataset.endpoint ? 'Anfrage senden' : 'Anfrage prüfen';
    if (form.dataset.endpoint) {
      form.querySelector('.el-hinweis').textContent =
        '* Pflichtfelder. Ihre Angaben und Fotos gehen per E-Mail an das Auktionshaus.';
    }
  }
  beschriften();
  function dankAnzeigen(bestaetigung) {
    form.reset();
    [...fotos].forEach(entfernen);
    dankText.textContent = bestaetigung === true
      ? 'Wir haben Ihnen eine Bestätigungs-E-Mail gesendet.'
      : 'Ihre Anfrage ist eingegangen. Auch ohne Bestätigungs-E-Mail müssen Sie nichts weiter tun.';
    form.hidden = titel.hidden = true;
    danke.hidden = false;
    dialog.setAttribute('aria-labelledby', dankTitel.id);
    dialog.scrollTop = 0;
    if (dialog.open) dankTitel.focus({preventScroll:true});
  }

  document.querySelectorAll('[aria-controls="einlieferung-dialog"]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      if (!danke.hidden) {
        danke.hidden = true;
        form.hidden = titel.hidden = false;
        dialog.setAttribute('aria-labelledby', titel.id);
      }
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  });
  dialog.querySelector('.el-zu').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener('input', () => meldung(''));

  function entfernen(foto) {
    fotofehler.textContent = '';
    URL.revokeObjectURL(foto.url);
    foto.element.remove();
    fotos.splice(fotos.indexOf(foto), 1);
  }

  function anzeigen(datei) {
    const element = document.createElement('figure');
    const bild = document.createElement('img');
    const weg = document.createElement('button');
    const foto = {datei, element, url:URL.createObjectURL(datei)};
    fotos.push(foto);
    bild.alt = datei.name;
    bild.src = foto.url;
    weg.type = 'button';
    weg.textContent = '×';
    weg.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Remove ' + datei.name : datei.name + ' entfernen');
    weg.addEventListener('click', () => {
      entfernen(foto);
      meldung('');
      eingabe.focus({preventScroll:true});
    });
    element.append(bild, weg);
    galerie.append(element);
  }

  async function hinzufuegen(dateien) {
    if (beschaeftigt || !dateien.length) return;
    const alle = [...fotos.map(f => f.datei), ...dateien];
    const fehler = [];
    if (alle.length > 25) fehler.push('Sie haben ' + alle.length + ' Fotos ausgewählt. Höchstens 25 Fotos sind möglich.');
    if (alle.reduce((summe, datei) => summe + datei.size, 0) > 15 * 1024 * 1024)
      fehler.push('Die Fotos überschreiten zusammen 15 MB. Bitte wählen Sie kleinere Dateien.');
    fotofehler.textContent = '';
    meldung('');
    if (fehler.length) {
      fotofehler.textContent = fehler.join(' ') + (fotos.length ? ' Ihre bisherige Auswahl bleibt erhalten.' : '');
      fotofehler.scrollIntoView({block:'nearest'});
      return;
    }
    beschaeftigt = true;
    senden.disabled = true;
    eingabe.disabled = true;
    try {
      // Vor der Vorschau die gesamte neue Auswahl prüfen. Frühere Fotos bleiben erhalten.
      for (const datei of dateien) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(datei.type)) throw new Error();
        const bild = new Image();
        bild.src = URL.createObjectURL(datei);
        try { await bild.decode(); } finally { URL.revokeObjectURL(bild.src); }
      }
      dateien.forEach(anzeigen);
    } catch {
      meldung('Die neue Auswahl enthält ein ungültiges Bild. Bitte verwenden Sie JPG, PNG oder WebP.', true);
    } finally {
      beschaeftigt = false;
      eingabe.disabled = false;
      senden.disabled = false;
    }
  }
  eingabe.addEventListener('change', () => {
    const neu = Array.from(eingabe.files);
    eingabe.value = '';
    hinzufuegen(neu);
  });
  ablage.addEventListener('dragover', event => {
    event.preventDefault();
    ablage.classList.add('is-over');
  });
  ablage.addEventListener('dragleave', () => ablage.classList.remove('is-over'));
  ablage.addEventListener('drop', event => {
    event.preventDefault();
    ablage.classList.remove('is-over');
    hinzufuegen(Array.from(event.dataTransfer.files));
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (beschaeftigt || form.hidden) return;
    fotofehler.textContent = '';
    for (const feld of form.querySelectorAll('input[required]:not([type=checkbox]),textarea[required]')) {
      if (!feld.value.trim()) {
        meldung('Bitte füllen Sie die mit * markierten Felder aus.', true);
        feld.focus();
        return;
      }
    }
    if (!form.dataset.endpoint) {
      meldung('Ihre Angaben sind vollständig. In der Vorschau wird nichts verschickt.');
      return;
    }
    const daten = new FormData(form);
    if (document.documentElement.lang === 'en') daten.set('sprache', 'en');
    daten.delete('fotos[]');
    daten.set('fotoanzahl', String(fotos.length));
    for (const foto of fotos) daten.append('fotos[]', foto.datei);
    beschaeftigt = true;
    for (const feld of form.elements) feld.disabled = true;
    senden.querySelector('span').textContent = 'Wird gesendet …';
    meldung('');
    try {
      const antwort = await fetch(form.dataset.endpoint, {
        method:'POST', body:daten, mode:'same-origin', redirect:'error',
        headers:{'X-AHHS-Formular':'Einlieferung'}, signal:AbortSignal.timeout(90000)
      });
      const ergebnis = await antwort.json().catch(() => null);
      if (!antwort.ok || ergebnis?.ok !== true) {
        meldung(ergebnis?.fehler || 'Versand fehlgeschlagen. Ihre Angaben und Fotos bleiben für einen neuen Versuch erhalten.', true);
        return;
      }
      dankAnzeigen(ergebnis.bestaetigung);
    } catch {
      meldung('Der Versand konnte nicht bestätigt werden. Ihre Angaben sind noch im Formular.', true);
    } finally {
      beschaeftigt = false;
      for (const feld of form.elements) feld.disabled = false;
      beschriften();
    }
  });
})();
