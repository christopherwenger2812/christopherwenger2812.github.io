'use strict';
/* Heimklima – Start: alles verdrahten und loslegen.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Start ---------- */
(async function start() {
  if (!cfg.key && fbAktiv()) { try { await fbAbgleichAlles(true); } catch (e) {} }
  if (!cfg.key) return zeigeEinrichtung();
  /* Schnellstart: den zuletzt geladenen Stand sofort zeigen, frische Daten folgen */
  const letzte = lesen(LETZTE, null);
  if (letzte && letzte.d && Number.isFinite(letzte.zeit)) { try { datenSetzen(letzte.d, letzte.zeit, true); zeigeAnsicht(); } catch (e) { daten = null; } }
  try {
    const d = await rufen({ action: 'stat' }); tuyaStand = d.tuya || null; versionPruefen(d.version);
    if (!tuyaStand || !tuyaStand.hinterlegt) return zeigeEinrichtung();
    if ($('ansicht').hidden) zeigeAnsicht();
    laden().then(aktionAusAdresse); dashLaden();
  } catch (err) {
    /* Nur ein abgelehnter Schlüssel führt zurück zur Einrichtung. Ohne Netz
       bleibt die Ansicht stehen und zeigt den Grund. */
    if (err.zugang) { schluesselAbgelehnt(); zeigeEinrichtung(); meldung('m2', err.message, 'fehler'); return; }
    zeigeAnsicht(); fehlerSetzen(err.message);
  }
})();

/* ---------- Schnellzugriff ----------
   Langer Druck aufs App-Symbol bietet die Szene „Nacht“ an (manifest.webmanifest →
   shortcuts). Weil so ein Link auch von woanders kommen könnte, fragt die App
   vor dem Auslösen einmal nach. */
async function aktionAusAdresse() {
  const a = new URLSearchParams(location.search).get('aktion');
  if (!a) return;
  history.replaceState(null, '', location.pathname);
  if (a !== 'nacht') return;
  if (!daten) await laden();
  const z = daten && daten.szenen.find(x => /nacht/i.test(x.name));
  if (!z) return toast('Keine Szene mit „Nacht“ im Namen gefunden.');
  if (await frage('Szene „' + z.name + '“ auslösen?', 'Die Szene aus der Tuya-App wird ausgeführt.', 'Auslösen')) szene(z);
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
