// Zweite Ansicht für das Listenfeld „Bilder“. Sveltia behält die Originalfelder,
// die Bildquellen, die Reihenfolge und den gesamten Speichervorgang.
(function () {
  'use strict';
  const schluessel = 'ahhs.vorschaubilder.ansicht';
  const feld = '[data-key-path="bilder"][data-field-type="list"]';
  const schalter = '.header .start button[aria-controls][aria-expanded]';
  let ansicht = 'liste', werkzeuge, offen, frame;
  try { if (localStorage.getItem(schluessel) === 'matrix') ansicht = 'matrix'; } catch (_) {}

  function einrichten(bilder, leiste) {
    const aktionen = leiste.querySelector('.actions');
    const tasten = aktionen?.querySelectorAll('button');
    if (tasten?.length !== 2) return;
    const [aufklappen, zuklappen] = tasten;
    const wahl = document.createElement('div');
    wahl.className = 'bildansicht';
    wahl.setAttribute('role', 'group');
    wahl.setAttribute('aria-label', 'Ansicht der Vorschaubilder');
    wahl.innerHTML =
      '<button type="button" data-ansicht="liste"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3h2m2 0h10M1 8h2m2 0h10M1 13h2m2 0h10"/></svg>Liste</button>' +
      '<button type="button" data-ansicht="matrix"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z"/></svg>Matrix</button>' +
      '<button type="button" data-zurueck>← Zur Matrix</button>';
    leiste.insertBefore(wahl, aktionen);
    werkzeuge = wahl;
    offen = null;

    function wechseln(wert) {
      ansicht = wert;
      try { localStorage.setItem(schluessel, wert); } catch (_) {}
      const matrix = wert === 'matrix';
      bilder.classList.toggle('bildmatrix', matrix);
      bilder.classList.remove('bilddetails');
      wahl.querySelectorAll('[data-ansicht]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ansicht === wert));
      if (matrix) zuklappen.click();
      else if (offen) offen.classList.remove('bearbeiten');
      offen = null;
    }

    wahl.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-zurueck')) {
        zuklappen.click();
        return;
      }
      if (ansicht === b.dataset.ansicht) return;
      wechseln(b.dataset.ansicht);
      if (ansicht === 'liste') aufklappen.click();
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
    if (!/^#\/collections\/startseite\/entries\/katalog(?:[/?]|$)/.test(location.hash)) return;
    const bilder = document.querySelector(feld);
    const leiste = bilder?.querySelector('.toolbar.top');
    if (!leiste) return;
    if (!leiste.contains(werkzeuge)) einrichten(bilder, leiste);
    if (!bilder.classList.contains('bildmatrix')) return;

    // Sveltia erzeugt Listeneinträge erst beim Scrollen und ersetzt sie nach dem Speichern.
    const neu = bilder.querySelector(schalter + '[aria-expanded="true"]')?.closest('.item-wrapper') || null;
    if (neu === offen) return;
    const vorher = offen;
    vorher?.classList.remove('bearbeiten');
    offen = neu;
    bilder.classList.toggle('bilddetails', !!neu);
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
    if (!frame && location.hash.startsWith('#/collections/startseite/entries/katalog')) {
      frame = requestAnimationFrame(aktualisieren);
    }
  }
  new MutationObserver(planen).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded']
  });
  window.addEventListener('hashchange', planen);
  planen();
})();
