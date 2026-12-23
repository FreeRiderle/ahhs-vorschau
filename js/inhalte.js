/* Inhalte aus daten/*.json (gepflegt über /verwaltung/) in die Seiten einsetzen.
   - Startseite: Bildfolge (highlights.json), Auktionsdaten (vorschau.json),
     Vorschau-Laufband + Bildraster mit Vergrößerung (katalog.json)
   - journal.html: neue Beiträge oben in der Liste und im Inhaltsverzeichnis */
(function () {
  'use strict';
  var english = document.documentElement.lang === 'en';
  var uebersetzen = window.ahhsText || function (text) { return text; };
  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  if (english) MONATE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Bildpfad aus dem CMS („/bilder/uploads/x.webp“) relativ zur Seite machen
  function pfad(p) {
    p = String(p || '').trim();
    if (/^(https?:)?\/\//.test(p)) return p;
    return p.replace(/^\/+/, '');
  }
  // Für eigene Bilder mit Endung -2000 gibt es -960/-1440-Varianten
  function srcset(p) {
    var m = /^(.*)-2000\.(jpe?g|webp)$/.exec(p);
    return m ? m[1] + '-960.' + m[2] + ' 960w, ' + m[1] + '-1440.' + m[2] + ' 1440w, ' + p + ' 2000w' : '';
  }
  function datum(d, lang) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    if (!m) return esc(d || '');
    return lang ? (+m[3]) + (english ? ' ' : '. ') + MONATE[m[2] - 1] + ' ' + m[1] : m[3] + '.' + m[2] + '.' + m[1];
  }
  function monat(d) {
    var m = /^(\d{4})-(\d{2})/.exec(d || '');
    return m ? MONATE[m[2] - 1] + ' ' + m[1] : '';
  }
  function slug(b) {
    // Links aus den Meilensteinen bleiben auch bei Änderungen am Titel und Datum erhalten.
    if (/^[a-z][a-z0-9-]*$/.test(b.anker || '')) return b.anker;
    var t = String(b.titel || 'beitrag').toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    return (b.datum ? String(b.datum).slice(0, 10) + '-' : '') + t;
  }
  // Kleiner Markdown-Wandler: Absätze, ## / ### Zwischenüberschriften, **fett**, *kursiv*, [Link](url), Listen
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/|[a-z0-9])[^)\s]*)\)/gi, function (_, t, u) {
        var ext = /^https?:/i.test(u);
        return '<a href="' + u + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + t + '</a>';
      });
  }
  function md(s) {
    var out = [], blocks = String(s || '').replace(/\r/g, '').split(/\n{2,}/);
    blocks.forEach(function (b) {
      b = b.trim();
      if (!b) return;
      var h = /^#{2,4}\s+(.*)$/.exec(b);
      if (h && b.indexOf('\n') < 0) { out.push('<h3 class="j-sub">' + inline(h[1]) + '</h3>'); return; }
      if (/^[-*]\s+/.test(b)) {
        out.push('<ul class="j-ul">' + b.split(/\n(?=[-*]\s+)/).map(function (li) {
          return '<li>' + inline(li.replace(/^[-*]\s+/, '')) + '</li>';
        }).join('') + '</ul>');
        return;
      }
      out.push('<p>' + inline(b).replace(/\n/g, '<br>') + '</p>');
    });
    return out.join('');
  }
  function setze(k, v) {
    document.querySelectorAll('[data-v="' + k + '"]').forEach(function (el) { el.textContent = v; });
  }
  // Zum Vergrößern: zu „-600.jpg“ gibt es eine „-1200.jpg“
  function gross(p) {
    return /-600\.(jpe?g|webp)$/.test(p) ? p.replace(/-600\.(jpe?g|webp)$/, '-1200.$1') : p;
  }
  function laden(name) {
    var gestartet = name === 'highlights' && window.ahhsHighlights;
    return (gestartet || fetch('daten/' + name + '.json', { cache: 'no-cache' })).then(function (r) {
      if (!r) throw new Error('Daten nicht erreichbar');
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function journalSortiert(d) {
    return ((d && d.beitraege) || []).filter(function (b) { return b && b.titel; })
      .sort(function (a, b) { return String(b.datum || '').localeCompare(String(a.datum || '')); });
  }

  function pdfLink(datei, titel) {
    if (!datei || !/\.pdf(?:[?#].*)?$/i.test(datei)) return '';
    var url = new URL(pfad(datei), document.baseURI);
    if (!/^https?:$/.test(url.protocol)) return '';
    return '<a class="ah-pdf" href="' + esc(url.href) + '" target="_blank" rel="noopener">' + esc(titel) + ' (PDF)</a>';
  }

  function termine(d) {
    var vorschauSeite = !!document.getElementById('auktion');
    var ziel = document.getElementById(vorschauSeite ? 'weitere-termine' : 'vergangene-auktionen');
    var liste = (d.auktionen || []).filter(function (a) {
      return a && a.titel && a.status === (vorschauSeite ? 'Vorschau' : 'Vergangen');
    });
    if (!ziel || !liste.length) return;
    ziel.innerHTML = '<h2>' + (vorschauSeite ? 'Weitere Termine.' : 'Vergangene Auktionen.') + '</h2>' +
      liste.map(function (a) {
        var lose = (a.lose || []).map(function (l) {
          return '<li>' + (l.bild ? '<img loading="lazy" src="' + esc(pfad(l.bild)) + '" alt="">' : '') +
            (l.los ? '<span>Los ' + esc(l.los) + '</span>' : '') + esc(l.titel) +
            (l.preis ? '<strong>' + (vorschauSeite ? 'Ausruf ' : 'Zuschlag ') + esc(l.preis) + '</strong>' : '') + '</li>';
        }).join('');
        return '<article><div class="ah-datum">' + esc(a.datum) + '</div><h3>' + esc(a.titel) + '</h3>' +
          (a.info ? '<p>' + esc(a.info) + '</p>' : '') + pdfLink(a.katalog, 'Katalog') +
          pdfLink(a.ergebnisse, 'Ergebnisse') + (lose ? '<ul>' + lose + '</ul>' : '') + '</article>';
      }).join('');
    ziel.hidden = false;
  }

  /* ---------- Startseite: Auktionsdaten und Highlights ---------- */
  // Bei den grauen Studioaufnahmen den freien Rand ermitteln. Die kleine
  // Messfläche wird einmal beim Laden gelesen, angezeigt wird das Original.
  function studioMotiv(img, rahmen) {
    rahmen.classList.remove('is-studio');
    if (img.naturalWidth * 9 !== img.naturalHeight * 16 || !CSS.supports('height', '1cqh')) return;
    var probe = document.createElement('canvas'), w = probe.width = 480, h = probe.height = 270;
    var ctx = probe.getContext('2d'), pixel;
    if (!ctx) return;
    try {
      ctx.drawImage(img, 0, 0, w, h);
      pixel = ctx.getImageData(0, 0, w, h).data;
    } catch (e) { return; } // Fremde oder geschützte Fotos vollständig einpassen.

    var links = w, rechts = 0, oben = h, unten = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var dunkel = Math.min(pixel[i], pixel[i + 1], pixel[i + 2]);
        var hell = Math.max(pixel[i], pixel[i + 1], pixel[i + 2]);
        if (pixel[i + 3] !== 255) return;
        if (dunkel >= 205 && hell <= 243 && hell - dunkel <= 12) continue;
        // Nur bei umlaufendem, neutralem Studiorand vergrößern.
        if (x < 8 || x >= w - 8 || y < 5 || y >= h - 5) return;
        links = Math.min(links, x); rechts = Math.max(rechts, x + 1);
        oben = Math.min(oben, y); unten = Math.max(unten, y + 1);
      }
    }
    if (rechts - links < w / 3 || unten - oben < h / 8) return;
    // Breite oder Höhe begrenzt das Motiv inklusive der sichtbaren Spiegelung.
    // Die Kachel berechnet beim Drehen und Verkleinern die Maße selbst neu.
    rahmen.style.setProperty('--nach-breite', 92 * h / (rechts - links) + 'cqw');
    rahmen.style.setProperty('--nach-hoehe', 91 * h / (unten - oben) + 'cqh');
    rahmen.style.setProperty('--motiv-x', -50 * (links + rechts) / w + '%');
    rahmen.style.setProperty('--motiv-y', -50 * (oben + unten) / h + '%');
    rahmen.classList.add('is-studio');
  }

  var kopfzeile = {};
  function zeigeKopf(daten) {
    Object.assign(kopfzeile, daten);
    var kopf = document.querySelector('#vorschau [data-h="kopf"]');
    if (kopf) kopf.textContent = [kopfzeile.hero_kopf, kopfzeile.auktion_titel, kopfzeile.auktion_datum]
      .map(function (wert) { return uebersetzen(String(wert || '').trim()); })
      .filter(Boolean).join(' · ');
  }
  function auktionsdaten(d) {
    zeigeKopf({auktion_titel: d.auktion_titel, auktion_datum: d.auktion_datum});
    document.dispatchEvent(new CustomEvent('ahhs:termin', {detail: d}));
    ['auktion_titel', 'auktion_tage', 'auktion_datum', 'auktion_info', 'katalog_text'].forEach(function (k) {
      setze(k, d[k] || '');
    });
    if (d.sitzplatz_text?.trim()) setze('sitzplatz_text', d.sitzplatz_text.trim());
    var katalogHinweis = document.querySelector('[data-v="katalog_text"]');
    if (katalogHinweis) {
      var links = pdfLink(d.katalog_pdf, 'Katalog') + (d.dokumente || []).map(function (doc) {
        return pdfLink(doc.datei, doc.titel);
      }).join('');
      if (links) katalogHinweis.insertAdjacentHTML('afterend', links);
    }
  }
  function highlights(d) {
    var hero = document.getElementById('vorschau');
    var objekte = ((d && d.objekte) || []).filter(function (o) { return o && o.bild; });
    if (!objekte.length) { hero.hidden = true; return; }
    zeigeKopf({hero_kopf: d.hero_kopf});
    objekte.forEach(bildtexte);
    var box = hero.querySelector('.hs-slides');
    // Bild, Titel und Los stammen ab der ersten Anzeige aus derselben CMS-Liste.
    var imgs = objekte.map(function (o, k) {
      var src = pfad(o.bild), img = document.createElement('img');
      img.decoding = 'async';
      if (k === 0) img.fetchPriority = 'high';
      img.dataset.src = src;
      var ss = srcset(src);
      if (ss) { img.dataset.srcset = ss; img.sizes = '100vw'; }
      img.width = 2000; img.height = 1250;
      var rahmen = document.createElement('div');
      rahmen.className = 'hs-aufnahme' + (k === 0 ? ' is-on' : '');
      rahmen.appendChild(img);
      box.appendChild(rahmen);
      function hintergrund() {
        if (!img.naturalHeight) return;
        rahmen.style.setProperty('--foto', 'url(' + JSON.stringify(img.currentSrc) + ')');
        studioMotiv(img, rahmen);
      }
      img.addEventListener('load', hintergrund);
      img.className = 'hs-hero-img' + (k === 0 ? ' is-on' : '');
      img.alt = o.alt || o.titel || '';
      return img;
    });
    laden1(imgs[0]);
    var cap = hero.querySelector('.hs-hero-t'), los = hero.querySelector('[data-h="los"]');
    var navi = hero.querySelector('.hs-hero-nav'), i = 0, n = objekte.length;
    function laden1(img) {
      if (!img.dataset.src) return;
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      delete img.dataset.src;
    }
    function text(k) {
      var o = objekte[k];
      cap.innerHTML = '<span class="hs-hero-tt">' + esc(o.titel || '') + '</span>' + (o.details ? '<span class="hs-hero-td">' + esc(o.details) + '</span>' : '');
      los.textContent = [o.los ? 'Los ' + o.los : '', o.preis || ''].filter(Boolean).join(' · ');
    }
    text(0);
    if (n < 2) { navi.hidden = true; return; }
    // Auch bei langsamer Verbindung bekommt das erste Foto seine volle Anzeigezeit.
    if (!imgs[0].complete) {
      hero.classList.add('is-loading');
      var bereit = function () { hero.classList.remove('is-loading'); };
      imgs[0].addEventListener('load', bereit, { once: true });
      imgs[0].addEventListener('error', bereit, { once: true });
    }
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    navi.innerHTML = pfeil(-1, 'Vorheriges Objekt') +
      '<div class="hs-segs">' + objekte.map(function (o, k) {
        return '<button type="button" class="hs-seg" aria-label="Objekt ' + (k + 1) + ' von ' + n + ': ' + esc(o.titel || '') + '"><i></i></button>';
      }).join('') + '</div>' +
      pfeil(1, 'Nächstes Objekt');
    var segs = [].slice.call(navi.querySelectorAll('.hs-seg'));
    function zeige(k) {
      i = (k + n) % n;
      if (i !== 0) hero.classList.remove('is-loading');
      laden1(imgs[i]); laden1(imgs[(i + 1) % n]);
      imgs.forEach(function (im, j) {
        im.classList.toggle('is-on', j === i);
        im.parentElement.classList.toggle('is-on', j === i);
      });
      fortschritt(segs, i);
      text(i);
    }
    segs.forEach(function (s, j) {
      s.addEventListener('click', function () { zeige(j); });
      s.querySelector('i').addEventListener('animationend', function () { if (j === i) zeige(i + 1); });
    });
    navi.querySelectorAll('.hs-hb').forEach(function (b) {
      b.addEventListener('click', function () { zeige(i + +b.dataset.r); });
    });
    if (still) hero.classList.add('is-still');
    var pause = function (v) { hero.classList.toggle('is-paused', v); };
    hero.addEventListener('mouseenter', function () { pause(true); });
    hero.addEventListener('mouseleave', function () { pause(false); });
    hero.addEventListener('focusin', function () { pause(true); });
    hero.addEventListener('focusout', function () { pause(false); });
    hero.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') zeige(i - 1);
      if (e.key === 'ArrowRight') zeige(i + 1);
    });
    // Wischen (Finger/Maus) auf dem Bild
    var sx = null, sy = 0;
    box.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
    box.addEventListener('pointerup', function (e) {
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) zeige(i + (dx < 0 ? 1 : -1));
    });
    box.addEventListener('pointercancel', function () { sx = null; });
    zeige(0);
  }

  function pfeil(richtung, label) {
    var d = richtung < 0 ? 'M21 12H3M10 5l-7 7 7 7' : 'M3 12h18M14 5l7 7-7 7';
    return '<button type="button" class="hs-hb" data-r="' + richtung + '" aria-label="' + label + '">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
      '<path d="' + d + '"/></svg></button>';
  }

  function fortschritt(segs, i) {
    segs.forEach(function (s, j) {
      s.classList.toggle('is-done', j < i);
      s.classList.remove('is-on');
      s.setAttribute('aria-current', j === i ? 'true' : 'false');
    });
    void segs[i].offsetWidth; // Animation neu starten
    segs[i].classList.add('is-on');
  }

  /* ---------- Laufband: läuft links → rechts, mit Maus/Finger verschiebbar (mit Schwung), pausiert bei Hover ---------- */
  var TEMPO = 0.037; // px pro ms, unabhängig von der Zahl der Bilder
  function laufband(w) {
    var t = w && w.querySelector('.hs-lots');
    if (!t || !t.firstElementChild || w.classList.contains('is-js') || !window.requestAnimationFrame) return;
    var auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, half = 0, x = 0, hover = false, drag = null, v = 0, last = 0;
    w.classList.add('is-js');
    function measure() {
      var h = t.firstElementChild.getBoundingClientRect().width;
      if (!h) return;
      // Nach einem ganzen Durchlauf muss immer noch die Fensterbreite gefüllt sein.
      var anzahl = 1 + Math.max(1, Math.ceil(w.clientWidth / h));
      while (t.children.length < anzahl) t.appendChild(t.lastElementChild.cloneNode(true));
      while (t.children.length > anzahl) t.lastElementChild.remove();
      x = half ? x * h / half : -h;
      half = h;
    }
    function wrap() { if (!half) return; while (x > 0) x -= half; while (x <= -half) x += half; }
    function draw() { t.style.transform = 'translate3d(' + x + 'px,0,0)'; }
    function tick(now) {
      var dt = Math.min(now - (last || now), 64); last = now;
      if (!drag && half) {
        if (Math.abs(v) > .02) { x += v * dt; v *= Math.pow(.94, dt / 16); } else { v = 0; if (auto && !hover) x += dt * TEMPO; }
        wrap(); draw();
      }
      requestAnimationFrame(tick);
    }
    w.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    w.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });
    w.addEventListener('pointerdown', function (e) { if (e.button > 0) return; drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: x, lx: e.clientX, lt: e.timeStamp, on: false }; v = 0; });
    w.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx;
      if (!drag.on) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(e.clientY - drag.sy) > Math.abs(dx)) { drag = null; return; }
        drag.on = true; w.classList.add('is-drag');
        try { w.setPointerCapture(e.pointerId); } catch (_) {}
      }
      var dt = e.timeStamp - drag.lt;
      if (dt > 0) v = .8 * v + .2 * ((e.clientX - drag.lx) / dt);
      drag.lx = e.clientX; drag.lt = e.timeStamp;
      x = drag.x0 + dx; wrap(); draw(); e.preventDefault();
    });
    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.on) { w.dataset.gezogen = '1'; setTimeout(function () { delete w.dataset.gezogen; }, 0); }
      if (!drag.on || e.timeStamp - drag.lt > 80) v = 0;
      drag = null; w.classList.remove('is-drag');
    }
    w.addEventListener('pointerup', end);
    w.addEventListener('pointercancel', end);
    w.addEventListener('dragstart', function (e) { e.preventDefault(); });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure(); draw(); requestAnimationFrame(tick);
  }
  function laufbandFuellen(track, html) {
    // Eine für Screenreader und Tastatur ausgeblendete Kopie für die Wiederholung.
    track.innerHTML = '<div class="hs-lots-set">' + html + '</div><div class="hs-lots-set" aria-hidden="true">' +
      html.replace(/alt="[^"]*"/g, 'alt=""').replace(/<button /g, '<button tabindex="-1" ') + '</div>';
    laufband(track.closest('.hs-lots-wrap'));
  }

  /* ---------- Galerie: ganze Seiten mit bis zu drei Reihen ---------- */
  function rasterSeiten(raster) {
    var galerie = raster.closest('.vg-gallery'), bilder = Array.from(raster.children);
    var navi = galerie.querySelector('.vg-nav'), spalten = 0, seite = 0, anzahl = 0;
    navi.innerHTML = pfeil(-1, 'Vorherige Galerieseite') +
      '<span class="vg-seite" aria-atomic="true"></span>' + pfeil(1, 'Nächste Galerieseite');
    var stand = navi.querySelector('.vg-seite');
    function zeige(k, manuell) {
      seite = (k + anzahl) % anzahl;
      var start = seite * spalten * 3, ende = Math.min(start + spalten * 3, bilder.length);
      bilder.forEach(function (b, i) { b.hidden = i < start || i >= ende; });
      // Nur bewusstes Blättern ansagen, nicht die Neueinteilung beim Drehen des Geräts.
      stand.setAttribute('aria-live', manuell ? 'polite' : 'off');
      stand.innerHTML = '<strong>' + (seite + 1) + '</strong> von ' + anzahl;
    }
    function einteilen() {
      var neu = Number(getComputedStyle(raster).getPropertyValue('--spalten'));
      if (neu === spalten) return;
      var erstes = seite * spalten * 3;
      spalten = neu;
      anzahl = Math.ceil(bilder.length / (spalten * 3));
      navi.hidden = anzahl < 2;
      zeige(Math.floor(erstes / (spalten * 3)));
    }
    navi.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) zeige(seite + Number(b.dataset.r), true);
    });
    galerie.addEventListener('keydown', function (e) {
      if (anzahl < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      zeige(seite + (e.key === 'ArrowLeft' ? -1 : 1), true);
      if (raster.contains(e.target)) bilder[seite * spalten * 3].focus({ preventScroll: true });
    });
    var start = null;
    raster.addEventListener('pointerdown', function (e) { start = e.isPrimary && e.button === 0 ? e : null; });
    raster.addEventListener('pointercancel', function () { start = null; });
    raster.addEventListener('pointerup', function (e) {
      if (!start || e.pointerId !== start.pointerId || anzahl < 2) return;
      var dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
      raster.dataset.gezogen = '1';
      setTimeout(function () { delete raster.dataset.gezogen; }, 0);
      zeige(seite + (dx < 0 ? 1 : -1), true);
    });
    window.addEventListener('resize', einteilen);
    einteilen();
  }

  /* ---------- Startseite: Vorschau 2027 – ausgewählte Laufbilder + alle Bilder im Raster ---------- */
  function bildtexte(bild) {
    if (!english) return;
    var gespeicherte = {};
    try { gespeicherte = JSON.parse(bild.englisch || '{}') || {}; } catch (_) { /* frühere CMS-Daten */ }
    ['titel', 'alt', 'details', 'preis'].forEach(function (key) {
      if (typeof bild[key] !== 'string') return;
      // Wie beim Speichern im CMS haben redaktionell geprüfte Begriffe
      // Vorrang vor früher automatisch erzeugten Bildübersetzungen.
      var fachtext = window.AHHS_EN && window.AHHS_EN[bild[key].trim()];
      if (fachtext) { bild[key] = fachtext; return; }
      var eintrag = gespeicherte[key];
      bild[key] = eintrag && eintrag.de === bild[key].trim() && typeof eintrag.en === 'string'
        ? eintrag.en : uebersetzen(bild[key]);
    });
  }
  function katalog(d) {
    var alle = ((d && d.bilder) || []).filter(function (b) { return b && b.bild; });
    alle.forEach(bildtexte);
    if (d.hinweis) setze('katalog_hinweis', d.hinweis);
    var track = document.querySelector('.hs-lots[data-quelle="katalog"]');
    var laufbilder = alle.filter(function (b) { return b.laufbild === true; });
    if (track) track.closest('.hs-lots-wrap').hidden = !laufbilder.length;
    if (track && laufbilder.length) {
      laufbandFuellen(track, laufbilder.map(function (l, k) {
        var beschriftung = (l.titel ? '<span class="hs-lot-t">' + esc(l.titel) + '</span>' : '') +
          (l.details ? '<span class="hs-lot-d">' + esc(l.details) + '</span>' : '') +
          (l.preis || l.los ? '<span class="hs-lot-p"><strong>' + esc(l.preis || '') + '</strong><span>' + (l.los ? 'Los ' + esc(l.los) : '') + '</span></span>' : '');
        return '<figure class="hs-lot"><button type="button" class="hs-lot-z" data-i="' + k + '" aria-label="Vergrößern: ' + esc(l.titel || l.alt || 'Bild ' + (k + 1)) + '">' +
          '<img src="' + esc(pfad(l.bild)) + '" alt="' + esc(l.alt || l.titel || '') + '" width="600" height="450" loading="lazy" decoding="async"></button>' +
          (beschriftung ? '<figcaption>' + beschriftung + '</figcaption>' : '') + '</figure>';
      }).join(''));
      zoomGruppe(track, laufbilder);
    }
    var raster = document.querySelector('[data-katalog-raster]');
    if (raster && alle.length) {
      raster.innerHTML = alle.map(function (b, k) {
        var titel = String(b.titel || '').trim(), alt = String(b.alt || '').trim();
        var name = titel && alt && titel !== alt ? titel + ' – ' + alt : titel || alt;
        return '<button type="button" class="vg-i" data-i="' + k + '" aria-label="Bild ' + (k + 1) + ' von ' + alle.length + ' vergrößern' + (name ? ': ' + esc(name) : '') + '">' +
          '<img src="' + esc(pfad(b.bild)) + '" alt="" width="600" height="450" loading="lazy" decoding="async">' +
          (titel ? '<span class="vg-titel"><span>' + esc(titel) + '</span></span>' : '') + '</button>';
      }).join('');
      rasterSeiten(raster);
      zoomGruppe(raster, alle);
    }
  }

  /* ---------- Vergrößerung (Lightbox): Zoom aus dem Vorschaubild, Pfeile, Wischen, Esc ---------- */
  function zoomGruppe(box, items) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-i]'), w = box.closest('.hs-lots-wrap,[data-katalog-raster]');
      if (!b || !box.contains(b) || (w && w.dataset.gezogen)) return;
      lightbox().open(items, +b.dataset.i, b.querySelector('img'));
    });
  }
  // Das Bild liegt mit object-fit:contain im Ausschnitt. Die Begrenzung
  // berücksichtigt deshalb das Seitenverhältnis des tatsächlichen Fotos.
  function bildZoom(el, img, wechseln) {
    const view = el.querySelector('.lb-viewport');
    const minus = el.querySelector('.lb-minus'), plus = el.querySelector('.lb-plus');
    const reset = el.querySelector('.lb-reset');
    const fingers = new Map();
    let scale = 1, x = 0, y = 0, start = null, lastTap = null;
    const limit = (n, max) => Math.min(max, Math.max(-max, n));
    const clamp = n => Math.max(1, Math.min(5, n));

    function draw() {
      const w = view.clientWidth, h = view.clientHeight;
      const ratio = img.naturalWidth / img.naturalHeight || w / h;
      x = limit(x, Math.max(0, (Math.min(w, h * ratio) * scale - w) / 2));
      y = limit(y, Math.max(0, (Math.min(h, w / ratio) * scale - h) / 2));
      img.style.transition = 'none';
      img.style.transform = scale === 1 ? '' : 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
      view.classList.toggle('is-zoomed', scale > 1);
      const text = Math.round(scale * 100) + '%';
      if (reset.textContent !== text) {
        reset.textContent = text;
        reset.setAttribute('aria-label', text + (english ? ' · Reset zoom' : ' · Zoom zurücksetzen'));
        minus.setAttribute('aria-disabled', String(scale === 1));
        plus.setAttribute('aria-disabled', String(scale === 5));
      }
    }
    function clear() {
      fingers.clear();
      start = lastTap = null;
      x = y = 0;
      scale = 1;
      draw();
    }
    // Beim Zoomen bleibt der Punkt unter Maus oder Fingern am selben Ort.
    function zoom(value, anchor, dest = anchor) {
      const next = clamp(value), factor = next / scale;
      const box = view.getBoundingClientRect();
      const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      x = anchor ? dest.x - cx - (anchor.x - cx - x) * factor : x * factor;
      y = anchor ? dest.y - cy - (anchor.y - cy - y) * factor : y * factor;
      scale = next;
      draw();
    }
    function step(direction) { zoom(scale + direction * .5); }
    minus.onclick = () => step(-1);
    plus.onclick = () => step(1);
    reset.onclick = clear;
    img.addEventListener('load', () => { if (scale > 1) draw(); });
    new ResizeObserver(() => { if (scale > 1 && !el.hidden) draw(); }).observe(view);
    view.addEventListener('wheel', e => {
      if (!e.deltaY) return;
      e.preventDefault();
      const amount = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1);
      zoom(scale * Math.exp(-limit(amount, 180) * .0035), {x:e.clientX, y:e.clientY});
    }, {passive:false});
    const point = e => ({x:e.clientX, y:e.clientY});
    const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
    function pair() {
      const [a,b] = fingers.values();
      return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.max(1, distance(a,b))};
    }
    view.addEventListener('pointerdown', e => {
      if (e.button !== 0 || fingers.size >= 2) return;
      view.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, point(e));
      start = fingers.size === 1 ? {...point(e),time:e.timeStamp,fit:scale===1} : null;
      if (!start) lastTap = null;
    });
    view.addEventListener('pointermove', e => {
      const prev = fingers.get(e.pointerId);
      if (!prev) return;
      const before = fingers.size === 2 && pair();
      const now = point(e);
      fingers.set(e.pointerId, now);
      if (before) {
        const after = pair();
        zoom(scale * after.distance / before.distance, before, after);
      } else if (scale > 1) {
        x += now.x - prev.x;
        y += now.y - prev.y;
        if (start && distance(now, start) > 6) start = null;
        draw();
      }
    });
    function end(e) {
      if (!fingers.delete(e.pointerId)) return;
      const first = start;
      start = null;
      if (e.type !== 'pointerup' || !first || fingers.size) return;
      const now = point(e), dx = now.x - first.x, dy = now.y - first.y;
      if (first.fit && scale === 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        wechseln(dx < 0 ? 1 : -1);
      } else if (distance(first,now) < 7 && e.timeStamp - first.time < 400) {
        if (lastTap && e.timeStamp - lastTap.time < 330 && distance(lastTap,now) < 28) {
          zoom(scale > 1 ? 1 : 2, now);
          lastTap = null;
        } else lastTap = {...now, time:e.timeStamp};
      }
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(name => view.addEventListener(name, end));
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === '+' || e.key === '=') step(1);
      else if (e.key === '-') step(-1);
      else if (e.key === '0') clear();
      else return false;
      return true;
    }
    return {clear, key, active:() => scale > 1};
  }
  var lb = null;
  function lightbox() {
    if (lb) return lb;
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var el = document.createElement('div');
    el.className = 'lb';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Bildansicht');
    el.innerHTML = '<div class="lb-top"><span class="lb-n"></span><div class="lb-tools" role="group" aria-label="Zoom">' +
      '<button type="button" class="lb-minus" aria-label="Zoom verkleinern" title="Zoom verkleinern">−</button>' +
      '<button type="button" class="lb-reset" title="Zoom zurücksetzen"></button>' +
      '<button type="button" class="lb-plus" aria-label="Zoom vergrößern" title="Zoom vergrößern">+</button></div>' +
      '<button type="button" class="lb-x" aria-label="Schließen">✕</button></div>' +
      '<div class="lb-stage"><div class="lb-viewport"><img class="lb-img" alt="" draggable="false"></div><button type="button" class="lb-nav prev" aria-label="Vorheriges Bild">←</button><button type="button" class="lb-nav next" aria-label="Nächstes Bild">→</button></div>' +
      '<div class="lb-cap" aria-live="polite"></div>';
    document.body.appendChild(el);
    var img = el.querySelector('.lb-img'), cap = el.querySelector('.lb-cap'), num = el.querySelector('.lb-n'), stage = el.querySelector('.lb-stage');
    var items = [], i = 0, zurueck = null, timer = 0;
    var zoom = bildZoom(el, img, function (delta) { show(i + delta); });
    function show(k) {
      zoom.clear();
      i = (k + items.length) % items.length;
      var it = items[i], klein = pfad(it.bild), gr = gross(klein);
      img.src = klein;
      img.alt = it.alt || it.titel || '';
      if (gr !== klein) {
        var pre = new Image();
        pre.onload = function () { if (items[i] === it) img.src = gr; };
        pre.src = gr;
      }
      num.textContent = (i + 1) + ' / ' + items.length;
      var p = [it.los ? 'Los ' + it.los : '', it.preis ? 'Ausruf ' + it.preis : ''].filter(Boolean).join(' · ');
      var titel = String(it.bildunterschrift || '').trim() || String(it.alt || '').trim() || String(it.titel || '').trim();
      cap.innerHTML = (titel ? '<span class="t">' + esc(titel) + '</span>' : '') +
        (it.details ? '<span class="d">' + esc(it.details) + '</span>' : '') +
        (p ? '<span class="p">' + esc(p) + '</span>' : '');
      cap.scrollTop = 0;
      [items[(i + 1) % items.length], items[(i - 1 + items.length) % items.length]].forEach(function (n) { new Image().src = gross(pfad(n.bild)); });
    }
    function flip(thumb) {
      var r = thumb.getBoundingClientRect(), b = img.getBoundingClientRect();
      if (!r.width || !b.width) return;
      var ar = (thumb.naturalWidth / thumb.naturalHeight) || (4 / 3);
      var cw = Math.min(b.width, b.height * ar), s = r.width / cw;
      var dx = (r.left + r.width / 2) - (b.left + b.width / 2), dy = (r.top + r.height / 2) - (b.top + b.height / 2);
      img.style.transition = 'none';
      img.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
      img.getBoundingClientRect();
      img.style.transition = 'transform .5s cubic-bezier(.2,.75,.2,1)';
      img.style.transform = '';
    }
    function andere(v) {
      [].forEach.call(document.body.children, function (c) { if (c !== el && c.tagName !== 'SCRIPT') { if (v) c.setAttribute('inert', ''); else c.removeAttribute('inert'); } });
    }
    function open(list, k, thumb) {
      clearTimeout(timer);
      items = list;
      zurueck = document.activeElement;
      el.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      andere(true);
      show(k);
      requestAnimationFrame(function () {
        el.classList.add('is-on');
        if (thumb && !still && !zoom.active()) flip(thumb);
      });
      el.querySelector('.lb-x').focus({ preventScroll: true });
    }
    function close() {
      el.classList.remove('is-on');
      andere(false);
      document.documentElement.style.overflow = '';
      timer = setTimeout(function () { el.hidden = true; img.removeAttribute('src'); }, still ? 0 : 300);
      if (zurueck && zurueck.focus) zurueck.focus({ preventScroll: true });
    }
    el.querySelector('.lb-x').addEventListener('click', close);
    el.querySelector('.prev').addEventListener('click', function () { show(i - 1); });
    el.querySelector('.next').addEventListener('click', function () { show(i + 1); });
    stage.addEventListener('click', function (e) { if (e.target === stage) close(); });
    // Nach Klick oder Fingergeste auf das Foto kann der Fokus am Dokument liegen.
    document.addEventListener('keydown', function (e) {
      if (!el.classList.contains('is-on') || e.defaultPrevented) return;
      if (zoom.key(e)) e.preventDefault();
      else if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(i - 1);
      else if (e.key === 'ArrowRight') show(i + 1);
      else if (e.key === 'Tab') {
        var f = [].slice.call(el.querySelectorAll('button')), a = f.indexOf(document.activeElement);
        e.preventDefault();
        f[a < 0 ? (e.shiftKey ? f.length - 1 : 0) : (a + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    lb = { open: open, close: close };
    return lb;
  }

  /* ---------- journal.html ---------- */
  // Fotos und verlinkte Scans in ihrer Lesereihenfolge öffnen. Beschriftungen
  // erst beim Öffnen lesen, damit die aktuelle Sprachfassung angezeigt wird.
  function journalBilder(root) {
    root.querySelectorAll('.j-art img').forEach(function (foto) {
      var ausloeser = foto.closest('a');
      if (!ausloeser) {
        ausloeser = document.createElement('button');
        ausloeser.type = 'button';
        foto.replaceWith(ausloeser);
        ausloeser.appendChild(foto);
      }
      ausloeser.classList.add('j-open');
      ausloeser.setAttribute('aria-haspopup', 'dialog');
      ausloeser.title = english ? 'Enlarge image' : 'Bild vergrößern';
      var name = foto.alt || foto.closest('.j-art').querySelector('.j-title').textContent;
      ausloeser.setAttribute('aria-label', ausloeser.title + ' · ' + uebersetzen(name));
      ausloeser.addEventListener('click', function (e) {
        if (ausloeser.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
        e.preventDefault();
        var bilder = Array.from(document.querySelectorAll('.j-art .j-open img'));
        var gruppe = bilder.map(function (img) {
          var caption = img.closest('figure')?.querySelector('figcaption');
          return {bild:img.src, alt:img.alt, bildunterschrift:caption?.textContent,
                  titel:img.closest('.j-art').querySelector('.j-title').textContent};
        });
        lightbox().open(gruppe, bilder.indexOf(foto), foto);
      });
    });
  }

  function journalSeite(d) {
    var liste = document.querySelector('main.j-list'), toc = document.querySelector('.j-toc');
    var neu = journalSortiert(d);
    if (!liste || !neu.length) return;
    var frag = document.createDocumentFragment();
    neu.forEach(function (b) {
      var a = document.createElement('article');
      a.className = 'j-art';
      a.id = slug(b);
      var angezeigtesDatum = b.nur_monat ? monat(b.datum) : datum(b.datum, true);
      var kicker = [b.rubrik, b.quelle, angezeigtesDatum].filter(Boolean).map(uebersetzen).join(' · ');
      a.innerHTML = '<p class="j-kicker">' + esc(kicker) + '</p>' +
        '<h2 class="j-title">' + esc(b.titel) + '</h2>' +
        (b.untertitel ? '<p class="j-dek">' + esc(b.untertitel) + '</p>' : '') +
        (b.autor ? '<p class="j-by">' + (english ? 'By ' : 'Von ') + '<strong>' + esc(b.autor) + '</strong></p>' : '') +
        (b.kurztext ? '<p class="j-lead">' + esc(b.kurztext) + '</p>' : '') +
        (b.bild ? '<figure class="j-fig j-fig-wide"><img src="' + esc(pfad(b.bild)) + '" alt="' + esc(b.bild_alt || '') + '" loading="lazy" decoding="async">' +
          (b.bildunterschrift ? '<figcaption>' + esc(b.bildunterschrift) + '</figcaption>' : '') + '</figure>' : '') +
        md(b.text) +
        (b.quelle ? '<p class="j-source">' + (english ? 'Source: ' : 'Quelle: ') + esc(b.quelle) + (angezeigtesDatum ? ', ' + angezeigtesDatum : '') + '</p>' : '') +
        '<a class="j-top" href="#uebersicht">↑ Zur Übersicht</a>';
      frag.appendChild(a);

      if (toc) {
        var jahr = String(b.datum || '').slice(0, 4) || 'Neu';
        var gruppe = [].slice.call(toc.querySelectorAll('.j-year')).filter(function (g) { return g.querySelector('h2').textContent.trim() === jahr; })[0];
        if (!gruppe) {
          gruppe = document.createElement('div');
          gruppe.className = 'j-year';
          gruppe.innerHTML = '<h2>' + esc(jahr) + '</h2><ul></ul>';
          var vor = [].slice.call(toc.querySelectorAll('.j-year')).filter(function (g) { return g.querySelector('h2').textContent.trim() < jahr; })[0];
          toc.insertBefore(gruppe, vor || null);
        }
        var li = document.createElement('li');
        li.innerHTML = '<a href="#' + a.id + '"><span class="j-toc-t">' + esc(b.titel) + '</span><span class="j-toc-m">' + esc([b.rubrik || b.quelle, monat(b.datum)].filter(Boolean).map(uebersetzen).join(' · ')) + '</span></a>';
        li.dataset.neu = '1';
        var ul = gruppe.querySelector('ul'), nach = [].slice.call(ul.children).filter(function (x) { return !x.dataset.neu; })[0];
        ul.insertBefore(li, nach || null);
      }
    });
    journalBilder(frag);
    liste.insertBefore(frag, liste.firstChild);
    if (location.hash) {
      var ziel = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (ziel) ziel.scrollIntoView();
    }
  }

  var aufbau = [];
  var bildfolge = document.getElementById('vorschau');
  if (bildfolge) {
    aufbau.push(laden('highlights').then(highlights).catch(function () {
      bildfolge.hidden = true;
    }));
  }
  if (bildfolge || document.querySelector('[data-v="auktion_datum"]')) {
    aufbau.push(laden('vorschau').then(auktionsdaten).catch(function () {
      document.dispatchEvent(new CustomEvent('ahhs:termin', {detail: {}}));
    }));
  }
  if (document.querySelector('[data-quelle="katalog"]') || document.querySelector('[data-katalog-raster]')) aufbau.push(laden('katalog').then(katalog).catch(function () {}));
  var journal = document.querySelector('main.j-list');
  if (journal) {
    journalBilder(journal);
    laden('journal').then(journalSeite).catch(function () {});
  }
  if (document.querySelector('.ah-termine')) aufbau.push(laden('auktionen').then(termine).catch(function (error) {
    console.error('Die Auktionen konnten nicht angezeigt werden.', error);
  }));
  // Erst nach dem Aufbau der darüberliegenden Abschnitte steht das Sprungziel fest.
  if (location.hash === '#bildergalerie' && document.getElementById('bildergalerie')) {
    var navigiert = false;
    function abbrechen() { navigiert = true; }
    var aktionen = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    aktionen.forEach(function (name) { window.addEventListener(name, abbrechen, { passive: true }); });
    if (document.readyState !== 'complete') aufbau.push(new Promise(function (fertig) {
      window.addEventListener('load', fertig, { once: true });
    }));
    Promise.all(aufbau).then(function () { return document.fonts.ready; }).then(function () {
      requestAnimationFrame(function () {
        aktionen.forEach(function (name) { window.removeEventListener(name, abbrechen); });
        if (!navigiert && location.hash === '#bildergalerie') {
          document.getElementById('bildergalerie').scrollIntoView({ behavior: 'instant' });
        }
      });
    });
  }
})();
