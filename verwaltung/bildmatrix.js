// Zweite Ansicht für Vorschau-Bilder und Highlights. Sveltia behält die Originalfelder,
// die Bildquellen, die Reihenfolge und den gesamten Speichervorgang.
(function () {
  'use strict';
  const bereiche = {
    katalog: { feld: 'bilder', speicher: 'ahhs.vorschaubilder.ansicht', name: 'Vorschaubilder' },
    highlights: { feld: 'objekte', speicher: 'ahhs.highlights.ansicht', name: 'Highlights' }
  };
  const bereich = () => bereiche[location.hash.match(/^#\/collections\/startseite\/entries\/(katalog|highlights)(?:[/?]|$)/)?.[1]];
  const schalter = '.header .start button[aria-controls][aria-expanded]';
  let werkzeuge, offen, frame, auswahlAktualisieren;

  function objektAnzeigen(zusammenfassung, bildpfad) {
    // Der Vorschaulink kann eine temporäre Blob-URL sein. Der Originalpfad
    // stammt deshalb direkt aus dem aktuell bearbeiteten CMS-Eintrag.
    let datei = String(bildpfad || '').split(/[?#]/)[0].split('/').pop();
    try { datei = decodeURIComponent(datei); } catch (_) {}
    const nummer = datei.replace(/\.[^.]+$/, '').replace(/-highlight$/i, '');
    let zeile = zusammenfassung.querySelector('.objektzeile');
    if (!nummer) {
      zeile?.remove();
      return;
    }
    if (!zeile) {
      zeile = document.createElement('span');
      zeile.className = 'objektzeile';
      zeile.innerHTML = 'Objekt <strong class="objektnummer"></strong>';
      zusammenfassung.insertBefore(zeile, zusammenfassung.querySelector('.truncated-text'));
    }
    const wert = zeile.querySelector('.objektnummer');
    if (wert.textContent !== nummer) wert.textContent = nummer;
  }

  function laufbildAnzeigen(kachel, raster, index) {
    if (!raster.ahhsLaufbild) return;
    let eingabe = kachel.querySelector('.laufbildwahl');
    if (!eingabe) {
      // Eigenes Bedienelement außerhalb des anklickbaren und ziehbaren Fotos.
      const zeile = document.createElement('label');
      zeile.className = 'laufbildzeile';
      zeile.innerHTML = '<input class="laufbildwahl" type="checkbox"> Laufbild';
      eingabe = zeile.querySelector('input');
      kachel.append(zeile);
    }
    const objekt = kachel.querySelector('.objektnummer')?.textContent;
    eingabe.setAttribute('aria-label', 'Laufbild für ' + (objekt ? 'Objekt ' + objekt : 'Bild ' + (index + 1)));
    eingabe.checked = raster.ahhsLaufbild(index);
    eingabe.disabled = raster.ahhsNurLesen();
  }

  function sortierung(bilder, wahl) {
    let auswahl = new Set(), anzahl = 0, zug, marke;
    const leiste = document.createElement('div');
    leiste.className = 'bildauswahl';
    leiste.hidden = true;
    leiste.innerHTML =
      '<span role="status"></span>' +
      '<button type="button" aria-label="Auswahl nach vorne verschieben" title="Auswahl nach vorne verschieben" data-schritt="-1">←</button>' +
      '<button type="button" aria-label="Auswahl nach hinten verschieben" title="Auswahl nach hinten verschieben" data-schritt="1">→</button>' +
      '<button type="button" aria-label="Auswahl aufheben" title="Auswahl aufheben" data-leeren>×</button>';
    wahl.before(leiste);
    const status = leiste.querySelector('span');
    const liste = () => bilder.querySelector('.item-list');
    const kacheln = () => Array.from(liste()?.children || []);

    function anzeigen() {
      const raster = liste();
      const aktiv = bilder.classList.contains('bildmatrix') && !!raster?.ahhsSortieren;
      const felder = kacheln();
      if (!aktiv || felder.length !== anzahl) auswahl.clear();
      anzahl = felder.length;
      leiste.hidden = !auswahl.size || bilder.classList.contains('bilddetails');
      const text = auswahl.size + ' gewählt';
      if (status.textContent !== text) status.textContent = text;
      if (!aktiv || bilder.classList.contains('bilddetails')) return;
      felder.forEach((feld, i) => {
        const zusammenfassung = feld.querySelector('.item-body > .summary');
        if (!zusammenfassung) return; // Sveltia lädt entfernte Zeilen beim Scrollen nach.
        objektAnzeigen(zusammenfassung, raster.ahhsBildpfad(i));
        zusammenfassung.draggable = anzahl > 1;
        const kachel = feld.querySelector('.item');
        laufbildAnzeigen(kachel, raster, i);
        let box = kachel.querySelector('.bildwahl');
        if (!box) {
          box = document.createElement('input');
          box.type = 'checkbox';
          box.className = 'bildwahl';
          kachel.append(box);
        }
        box.setAttribute('aria-label', 'Bild ' + (i + 1) + ' auswählen');
        box.checked = auswahl.has(i);
        box.hidden = anzahl < 2;
        feld.classList.toggle('gewaehlt', box.checked);
      });
    }

    bilder.addEventListener('change', e => {
      if (e.target.matches('.laufbildwahl')) {
        const index = kacheln().indexOf(e.target.closest('.item-wrapper'));
        liste().ahhsLaufbildSetzen(index, e.target.checked);
        planen();
        return;
      }
      if (!e.target.matches('.bildwahl')) return;
      const index = kacheln().indexOf(e.target.closest('.item-wrapper'));
      if (e.target.checked) auswahl.add(index);
      else auswahl.delete(index);
      anzeigen();
    });

    // Eine einzige Änderung im CMS, auch bei einer nicht zusammenhängenden Auswahl.
    function anwenden(folge) {
      if (folge.every((quelle, ziel) => quelle === ziel)) return;
      if (!liste()?.ahhsSortieren?.(folge)) return;
      auswahl = new Set(folge.map((quelle, ziel) => auswahl.has(quelle) ? ziel : -1).filter(i => i >= 0));
      planen();
    }

    leiste.addEventListener('click', e => {
      const taste = e.target.closest('button');
      if (!taste) return;
      if (taste.hasAttribute('data-leeren')) {
        auswahl.clear();
        anzeigen();
        return;
      }
      const schritt = Number(taste.dataset.schritt);
      const folge = kacheln().map((_, i) => i);
      // Auf Touchgeräten und per Tastatur um jeweils einen Platz verschieben.
      for (let i = schritt < 0 ? 1 : folge.length - 2; i >= 0 && i < folge.length; i -= schritt) {
        const j = i + schritt;
        if (auswahl.has(folge[i]) && !auswahl.has(folge[j])) [folge[i], folge[j]] = [folge[j], folge[i]];
      }
      anwenden(folge);
    });

    function beenden() {
      marke?.removeAttribute('data-einfuegen');
      marke = zug = null;
      bilder.querySelectorAll('.wird-gezogen').forEach(el => el.classList.remove('wird-gezogen'));
    }

    bilder.addEventListener('dragstart', e => {
      if (!bilder.classList.contains('bildmatrix') || !e.target.closest('.item-body > .summary')) return;
      const felder = kacheln();
      const index = felder.indexOf(e.target.closest('.item-wrapper'));
      if (index < 0 || !e.dataTransfer) return;
      e.stopPropagation();
      zug = auswahl.has(index) ? new Set(auswahl) : new Set([index]);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-ahhs-bild', String(index));
      zug.forEach(i => felder[i].classList.add('wird-gezogen'));
    }, true);

    function ziel(e) {
      const raster = liste();
      let feld = e.target.closest('.item-wrapper');
      // Auch die Lücken zwischen den Fotos und das freie Ende der letzten Zeile
      // sind gültige Ziele. Die Einfügemarke folgt der nächsten Kante.
      if (e.target === raster) {
        let abstand = Infinity;
        for (const kandidat of raster.children) {
          const r = kandidat.getBoundingClientRect();
          const distanz = Math.max(0, r.left - e.clientX, e.clientX - r.right) +
            Math.max(0, r.top - e.clientY, e.clientY - r.bottom);
          if (distanz < abstand) {
            abstand = distanz;
            feld = kandidat;
          }
        }
      }
      if (!feld || feld.parentElement !== raster) {
        marke?.removeAttribute('data-einfuegen');
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const rect = feld.getBoundingClientRect();
      const danach = e.clientX >= rect.left + rect.width / 2;
      if (marke !== feld) marke?.removeAttribute('data-einfuegen');
      marke = feld;
      feld.dataset.einfuegen = danach ? 'nach' : 'vor';
      return e.type === 'drop' ? kacheln().indexOf(feld) + Number(danach) : true;
    }

    bilder.addEventListener('dragover', e => {
      if (zug && ziel(e) !== undefined) e.dataTransfer.dropEffect = 'move';
    }, true);
    bilder.addEventListener('drop', e => {
      if (!zug) return;
      const stelle = ziel(e);
      const reihenfolge = kacheln().map((_, i) => i);
      if (stelle !== undefined && reihenfolge.length === anzahl) {
        const rest = i => !zug.has(i);
        anwenden([
          ...reihenfolge.slice(0, stelle).filter(rest),
          ...reihenfolge.filter(i => zug.has(i)),
          ...reihenfolge.slice(stelle).filter(rest)
        ]);
      }
      beenden();
    }, true);
    bilder.addEventListener('dragend', beenden, true);
    return anzeigen;
  }

  function bildimport(raster, aktionen) {
    const gruppe = document.createElement('div');
    gruppe.className = 'bildimport';
    gruppe.innerHTML =
      '<label title="Nummer der ersten neuen Kachel. Leer lassen, um die Bilder am Ende anzufügen.">' +
      'Ab Position <input type="number" min="1" step="1" inputmode="numeric" placeholder="Ende" autocomplete="off"></label>' +
      '<button type="button" data-mehrere><span aria-hidden="true">+</span> Mehrere Bilder hinzufügen</button>' +
      '<button type="button" data-einzeln><span aria-hidden="true">+</span> Bild hinzufügen</button>' +
      '<input type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/avif,image/gif,.heic,.heif">' +
      '<span role="status" aria-live="polite"></span>';
    aktionen.before(gruppe);
    const position = gruppe.querySelector('input[type=number]');
    const mehrere = gruppe.querySelector('[data-mehrere]');
    const einzeln = gruppe.querySelector('[data-einzeln]');
    const eingabe = gruppe.querySelector('input[type=file]');
    const status = gruppe.querySelector('[role=status]');
    let beschaeftigt = false;

    function aktualisieren() {
      position.max = String(raster.ahhsAnzahl() + 1);
      position.disabled = einzeln.disabled = mehrere.disabled = beschaeftigt || !raster.ahhsEinfuegbar();
    }

    // Die sichtbaren Kacheln zählen ab 1, Sveltia zählt ab 0.
    function startindex() {
      aktualisieren();
      if (position.disabled) return;
      if (!position.validity.valid) {
        status.textContent = 'Bitte eine ganze Zahl von 1 bis ' + position.max + ' eingeben oder das Feld leer lassen.';
        position.setAttribute('aria-invalid', 'true');
        position.focus();
        return;
      }
      position.removeAttribute('aria-invalid');
      status.textContent = '';
      return position.value === '' ? raster.ahhsAnzahl() : position.valueAsNumber - 1;
    }
    position.addEventListener('input', () => {
      position.removeAttribute('aria-invalid');
      status.textContent = '';
    });
    position.addEventListener('keydown', e => {
      if (e.key === 'Enter') e.preventDefault();
    });
    einzeln.addEventListener('click', async () => {
      const index = startindex();
      if (index === undefined) return;
      beschaeftigt = true;
      aktualisieren();
      try {
        if (await raster.ahhsBildEinfuegen(index)) position.value = '';
        else status.textContent = 'Das Bild konnte nicht eingefügt werden.';
      } finally {
        beschaeftigt = false;
        if (raster.isConnected) aktualisieren();
      }
    });
    mehrere.addEventListener('click', () => {
      if (startindex() !== undefined) eingabe.click();
    });
    eingabe.addEventListener('change', async () => {
      const dateien = Array.from(eingabe.files);
      eingabe.value = '';
      if (!dateien.length) return;
      const start = startindex();
      if (start === undefined) return;
      const stapel = raster.ahhsBildimport();
      if (!stapel) {
        status.textContent = 'In dieser Ansicht können gerade keine Bilder hinzugefügt werden.';
        return;
      }
      beschaeftigt = true;
      aktualisieren();
      const pfade = [], fehler = [];
      try {
        // Nacheinander verarbeiten, damit die Reihenfolge erhalten bleibt und
        // der Browser nicht alle hochauflösenden Fotos gleichzeitig entpackt.
        for (const [index, datei] of dateien.entries()) {
          if (!raster.isConnected) return;
          status.textContent = 'Bild ' + (index + 1) + ' von ' + dateien.length + ' wird vorbereitet …';
          try {
            const { value } = await stapel.load(datei);
            if (value) pfade.push(value);
            else fehler.push(datei.name);
          } catch (_) {
            fehler.push(datei.name);
          }
        }
        if (pfade.length && !stapel.insert(pfade, start)) {
          status.textContent = 'Die Bilder konnten nicht übernommen werden. Bitte erneut auswählen.';
          return;
        }
        if (pfade.length) position.value = '';
        const erfolg = pfade.length === 1 ? '1 Bild auf Platz ' + (start + 1) + ' eingefügt.' :
          pfade.length + ' Bilder auf den Plätzen ' + (start + 1) + ' bis ' + (start + pfade.length) + ' eingefügt.';
        status.textContent = (pfade.length ? erfolg + ' Bitte speichern.' : '') +
          (fehler.length ? ' Nicht übernommen: ' + fehler.join(', ') : '');
        planen();
      } finally {
        beschaeftigt = false;
        if (raster.isConnected) aktualisieren();
      }
    });
    return aktualisieren;
  }

  function einrichten(bilder, leiste, eintrag) {
    const aktionen = leiste.querySelector('.actions');
    const raster = bilder.querySelector('.item-list');
    if (!aktionen || !raster?.ahhsAufklappen) return;
    let ansicht = 'liste';
    try { if (localStorage.getItem(eintrag.speicher) === 'matrix') ansicht = 'matrix'; } catch (_) {}
    const wahl = document.createElement('div');
    wahl.className = 'bildansicht';
    wahl.setAttribute('role', 'group');
    wahl.setAttribute('aria-label', 'Ansicht der ' + eintrag.name);
    wahl.innerHTML =
      '<button type="button" data-ansicht="liste"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3h2m2 0h10M1 8h2m2 0h10M1 13h2m2 0h10"/></svg>Liste</button>' +
      '<button type="button" data-ansicht="matrix"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z"/></svg>Matrix</button>' +
      '<button type="button" data-zurueck>← Zur Matrix</button>';
    leiste.insertBefore(wahl, aktionen);
    const importAktualisieren = eintrag.feld === 'bilder' && raster.ahhsEinfuegbar
      ? bildimport(raster, aktionen) : null;
    werkzeuge = wahl;
    const sortierungAktualisieren = sortierung(bilder, wahl);
    auswahlAktualisieren = () => {
      importAktualisieren?.();
      sortierungAktualisieren();
    };
    offen = null;

    function wechseln(wert) {
      ansicht = wert;
      try { localStorage.setItem(eintrag.speicher, wert); } catch (_) {}
      const matrix = wert === 'matrix';
      bilder.classList.toggle('bildmatrix', matrix);
      bilder.classList.remove('bilddetails');
      wahl.querySelectorAll('[data-ansicht]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ansicht === wert));
      if (matrix) raster.ahhsAufklappen(false);
      else if (offen) offen.classList.remove('bearbeiten');
      offen = null;
      planen();
    }

    wahl.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-zurueck')) {
        raster.ahhsAufklappen(false);
        return;
      }
      if (ansicht === b.dataset.ansicht) return;
      wechseln(b.dataset.ansicht);
      if (ansicht === 'liste') raster.ahhsAufklappen(true);
    });
    // Ein Klick auf das Foto nutzt denselben Aufklappknopf wie die Liste.
    bilder.addEventListener('click', e => {
      if (ansicht !== 'matrix' || offen || !e.target.closest('.item-body .summary')) return;
      const taste = e.target.closest('.item')?.querySelector(schalter);
      if (!taste) return;
      e.stopPropagation();
      taste.click();
    }, true);
    wechseln(ansicht);
  }

  function aktualisieren() {
    frame = null;
    const eintrag = bereich();
    if (!eintrag) return;
    const bilder = document.querySelector('[data-key-path="' + eintrag.feld + '"][data-field-type="list"]');
    const leiste = bilder?.querySelector('.toolbar.top');
    if (!leiste) return;
    if (!leiste.contains(werkzeuge)) einrichten(bilder, leiste, eintrag);
    auswahlAktualisieren?.();
    if (!bilder.classList.contains('bildmatrix')) return;

    // Sveltia erzeugt Listeneinträge erst beim Scrollen und ersetzt sie nach dem Speichern.
    const neu = bilder.querySelector(schalter + '[aria-expanded="true"]')?.closest('.item-wrapper') || null;
    if (neu === offen) return;
    const vorher = offen;
    vorher?.classList.remove('bearbeiten');
    offen = neu;
    bilder.classList.toggle('bilddetails', !!neu);
    auswahlAktualisieren?.();
    if (neu) {
      neu.classList.add('bearbeiten');
      bilder.scrollIntoView({ block: 'start' });
      werkzeuge.querySelector('[data-zurueck]').focus({ preventScroll: true });
    } else if (vorher?.isConnected) {
      vorher.scrollIntoView({ block: 'center' });
      vorher.querySelector(schalter)?.focus({ preventScroll: true });
    }
  }

  function planen() {
    if (!frame && bereich()) {
      frame = requestAnimationFrame(aktualisieren);
    }
  }
  new MutationObserver(planen).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded']
  });
  window.addEventListener('hashchange', planen);
  planen();
})();
