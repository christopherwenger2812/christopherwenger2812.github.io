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
    zeigeAnsicht(); $('fehlerText').textContent = err.message; $('fehlerKarte').hidden = false; statusZeigen();
  }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
