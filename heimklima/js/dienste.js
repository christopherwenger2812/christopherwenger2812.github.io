'use strict';
/* Heimklima – Verlauf aus dem Script, Tuya-Status, Telegram.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Verlauf aus dem Script ----------
   Das Script misst alle 10 Minuten (wenn eingeschaltet). Die App holt das
   höchstens alle 10 Minuten und legt es mit den eigenen Werten zusammen. */
let scriptVerlaufZeit = 0, sammelnInfo = null;
const zehnMin = () => Math.floor(Date.now() / 600000);

/* Zwei Verläufe vereinen: je Raum und 10-Minuten-Feld ein Wert, a hat Vorrang.
   Unbrauchbare Einträge fallen raus, älter als 3 Tage auch. */
/* 3 Tage im 10-Minuten-Raster, ältere Werte bis 30 Tage als Stundenmittel – wie im Script */
function verdichten(liste) {
  const jetzt = zehnMin(), fein = jetzt - 3 * 144, grob = jetzt - 30 * 144, std = new Map(), aus = [];
  for (const p of liste) {
    if (p[0] <= grob) continue;
    if (p[0] > fein) { aus.push(p); continue; }
    const b = Math.floor(p[0] / 6) * 6; if (!std.has(b)) std.set(b, []); std.get(b).push(p[1]);
  }
  return [...std.entries()].sort((x, y) => x[0] - y[0]).map(([b, w]) => [b, Math.round(w.reduce((s, x) => s + x, 0) / w.length * 10) / 10]).concat(aus);
}
function verlaufVereinen(a, b) {
  const grenze = zehnMin() - 30 * 144, aus = {};
  for (const quelle of [b, a]) {
    if (!quelle || typeof quelle !== 'object') continue;
    for (const [raum, liste] of Object.entries(quelle).slice(0, 60)) {
      if (!Array.isArray(liste)) continue;
      const name = String(raum).slice(0, 40), m = aus[name] || (aus[name] = new Map());
      for (const p of liste) if (Array.isArray(p) && Number.isInteger(p[0]) && p[0] > grenze && Number.isFinite(p[1]) && Math.abs(p[1]) < 100) m.set(p[0], Math.round(p[1] * 10) / 10);
    }
  }
  const ende = {};
  for (const [raum, m] of Object.entries(aus)) if (m.size) ende[raum] = verdichten([...m.entries()].sort((x, y) => x[0] - y[0]));
  return ende;
}
const verlaufPunkte = v => Object.values(v).reduce((n, l) => n + l.length, 0);

async function scriptVerlaufHolen(erzwingen) {
  if (!erzwingen && Date.now() - scriptVerlaufZeit < 600000) return;
  scriptVerlaufZeit = Date.now();
  try {
    const d = await rufen({ action: 'verlauf' });
    sammelnInfo = d.sammeln || null;
    verlaufSetzen(verlaufVereinen(verlaufHolen(), d.raeume));
    if (sicht !== 'raeume') zeichnen();
    if (sicht === 'statistik') statistikLaden();
  } catch (e) { /* älteres Script oder offline: dann eben nur die eigenen Werte */ }
}

async function sammelnStandHolen() {
  await scriptVerlaufHolen(true);
  const an = !!(sammelnInfo && sammelnInfo.an);
  $('btnSammeln').textContent = an ? 'Ausschalten' : 'Einschalten';
  $('btnSammeln').disabled = !sammelnInfo;
  $('sammelnStand').textContent = !sammelnInfo ? 'Stand unbekannt. Ist das Script auf dem neuesten Stand?'
    : !an ? 'Ausgeschaltet.'
    : sammelnInfo.fehler ? 'Eingeschaltet, letzte Messung ist fehlgeschlagen: ' + String(sammelnInfo.fehler).slice(0, 160)
    : sammelnInfo.zuletzt ? 'Eingeschaltet. Letzte Messung um ' + new Date(sammelnInfo.zuletzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr.'
    : 'Eingeschaltet, noch keine Messung.';
  einstUebersichtZeichnen();
}
$('btnSammeln').addEventListener('click', async () => {
  const an = !!(sammelnInfo && sammelnInfo.an);
  $('btnSammeln').disabled = true;
  try { const d = await rufen({ action: an ? 'sammelnaus' : 'sammelnan' }); sammelnInfo = d.sammeln; toast(an ? 'Verlauf im Script ausgeschaltet' : 'Verlauf im Script eingeschaltet'); }
  catch (e) { toast(e.message); }
  sammelnStandHolen();
});

/* ---------- Tuya-Status ----------
   Das Script liefert die Access ID, vom Secret nur die letzten 4 Zeichen,
   und das Ergebnis der letzten Verbindungsprüfung. */
const REGIONEN = { eu: 'Mitteleuropa', weu: 'Westeuropa', us: 'USA West', ueu: 'USA Ost', cn: 'China', in: 'Indien' };
const uhrzeit = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function tuyaStatusZeigen() {
  const t = tuyaStand, hat = !!(cfg.key && t && t.hinterlegt);
  $('tuyaStatus').hidden = $('tuyaPruefZeile').hidden = $('tuyaNeuHinweis').hidden = !hat;
  if (!hat) return;
  $('tsId').textContent = t.id || ('…' + (t.idEnde || ''));
  $('tsSec').textContent = '•••• ' + (t.secretEnde || '');
  $('tsReg').textContent = REGIONEN[t.region] || t.region || 'Mitteleuropa';
  const p = t.pruefung;
  $('tsVerb').textContent = !p ? 'Noch nicht geprüft' : p.ok
    ? 'Verbunden, ' + p.geraete + (p.mehr ? '+' : '') + (p.geraete === 1 ? ' Gerät' : ' Geräte') + ' (geprüft ' + uhrzeit(p.zeit) + ' Uhr)'
    : 'Fehler: ' + p.fehler + ' (geprüft ' + uhrzeit(p.zeit) + ' Uhr)';
  $('tsVerb').className = p && !p.ok ? 'offen' : '';
  einstUebersichtZeichnen();
}
async function tuyaPruefen() {
  $('btnTuyaPruefen').disabled = true; $('tsVerb').textContent = 'Prüfe …';
  try { const d = await rufen({ action: 'tuyapruefen' }); tuyaStand = d.tuya; }
  catch (e) { toast(e.message); }
  finally { $('btnTuyaPruefen').disabled = false; tuyaStatusZeigen(); }
}
/* Beim Öffnen der Einstellungen automatisch prüfen, wenn die letzte Prüfung älter als 10 Minuten ist */
function tuyaAutoPruefen() {
  const p = tuyaStand && tuyaStand.pruefung;
  if (!p || Date.now() - p.zeit > 600000) tuyaPruefen();
}
$('btnTuyaPruefen').addEventListener('click', tuyaPruefen);

/* ---------- Telegram ----------
   Der Bot-Schlüssel geht einmal ans Script und kommt nie zurück. Die App sieht
   nur den Namen des Bots, des Chats und ob die Warnung an ist. */
let tg = null;
function tgZeigen() {
  const t = tg, hat = !!(t && t.hinterlegt);
  $('tgStatus').hidden = !t;
  if (t) {
    $('tgsBot').textContent = hat ? '@' + t.bot : 'Noch keiner';
    $('tgsChat').textContent = !hat ? '–' : t.chat ? t.chatName : 'Noch nicht verbunden';
    $('tgsAn').textContent = !t.an ? 'Aus'
      : t.fehler ? 'An, letzte Prüfung fehlgeschlagen: ' + String(t.fehler).slice(0, 140)
      : t.zuletzt ? 'An, zuletzt geprüft um ' + uhrzeit(t.zuletzt) + ' Uhr' : 'An';
    $('tgsAn').className = t.an && t.fehler ? 'offen' : '';
  }
  $('tgForm').hidden = hat;
  $('btnTgChat').hidden = !hat || !!(t && t.chat);
  $('btnTgTest').hidden = $('btnTgAn').hidden = !(hat && t.chat);
  $('btnTgWeg').hidden = !hat;
  $('btnTgAn').textContent = t && t.an ? 'Warnung ausschalten' : 'Warnung einschalten';
  $('btnTgMorgen').hidden = !(hat && t.chat);
  $('btnTgMorgen').textContent = t && t.morgen ? 'Morgen-Nachricht aus' : 'Morgen-Nachricht um 7 Uhr';
  einstUebersichtZeichnen();
  if (t) { $('tgsMorgen').textContent = !t.morgen ? 'Aus' : t.morgenFehler ? 'An, zuletzt fehlgeschlagen: ' + String(t.morgenFehler).slice(0, 120) : 'An, täglich um 7:00 Uhr'; $('tgsMorgen').className = t.morgen && t.morgenFehler ? 'offen' : ''; }
}
async function tgAktion(payload, ok) {
  meldung('mTg', '');
  document.querySelectorAll('#tgKarte button').forEach(b => b.disabled = true);
  try { const d = await rufen(payload); if (d.telegram) tg = d.telegram; if (ok) meldung('mTg', ok, 'ok'); return true; }
  catch (e) { meldung('mTg', e.message, 'fehler'); return false; }
  finally { document.querySelectorAll('#tgKarte button').forEach(b => b.disabled = false); tgZeigen(); }
}
async function tgStandHolen() { try { const d = await rufen({ action: 'tgstand' }); tg = d.telegram; } catch (e) { tg = null; } tgZeigen(); }
$('tgForm').addEventListener('submit', async e => {
  e.preventDefault();
  const token = $('tgToken').value.trim();
  if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(token)) return meldung('mTg', 'Der Bot-Schlüssel sieht nicht richtig aus (Zahlen, Doppelpunkt, Buchstaben).', 'fehler');
  await tgAktion({ action: 'tgzugang', token }, 'Bot gespeichert.');
  $('tgToken').value = '';                                   // Schlüssel nie im Feld stehen lassen
  if (tg && tg.hinterlegt && !tg.chat) meldung('mTg', 'Bot gespeichert. Schick ihm jetzt in Telegram „/start“ und tippe dann auf „Chat verbinden“.', 'ok');
});
$('btnTgChat').addEventListener('click', () => tgAktion({ action: 'tgchat' }, 'Chat verbunden. Schick dir zur Probe eine Testnachricht.'));
$('btnTgTest').addEventListener('click', () => tgAktion({ action: 'tgtest' }, 'Testnachricht verschickt.'));
$('btnTgMorgen').addEventListener('click', () => { const an = !(tg && tg.morgen); tgAktion({ action: an ? 'morgenan' : 'morgenaus' }, an ? 'Morgen-Nachricht kommt täglich um 7 Uhr.' : 'Morgen-Nachricht ausgeschaltet.'); });
$('btnTgAn').addEventListener('click', () => { const an = !(tg && tg.an); tgAktion({ action: an ? 'pushan' : 'pushaus' }, an ? 'Warnung eingeschaltet.' : 'Warnung ausgeschaltet.'); });
$('btnTgWeg').addEventListener('click', async () => {
  if (!await frage('Telegram-Bot entfernen?', 'Bot-Schlüssel und Chat werden aus dem Script gelöscht, die Warnung geht aus. Den Bot selbst löschst du bei Bedarf über BotFather.', 'Entfernen')) return;
  tgAktion({ action: 'tgloeschen' }, 'Bot entfernt.');
});
