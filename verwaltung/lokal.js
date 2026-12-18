// Nur für den ersten Aufruf. Spätere Änderungen in den Einstellungen bleiben erhalten.
try {
  if (!localStorage.getItem('sveltia-cms.prefs')) {
    localStorage.setItem('sveltia-cms.prefs', JSON.stringify({locale: 'de', theme: 'dark'}));
  }
} catch {
  // Sveltia verwendet bei deaktiviertem Speicher die Browsereinstellungen.
}
