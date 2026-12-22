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
/* neu: vom Knopf – das Script vergisst dann Räume, Szenen und Gerätedaten, und die
   App lädt gleich neu. Die automatische Prüfung beim Öffnen spart sich das. */
async function tuyaPruefen(neu) {
  $('btnTuyaPruefen').disabled = true; $('tsVerb').textContent = 'Prüfe …';
  try {
    const d = await rufen({ action: 'tuyapruefen', neu: !!neu }); tuyaStand = d.tuya;
    if (neu && tuyaStand && tuyaStand.pruefung && tuyaStand.pruefung.ok) { await laden(); toast('Verbunden, Räume und Geräte neu geladen'); }
  }
  catch (e) { toast(e.message); }
  finally { $('btnTuyaPruefen').disabled = false; tuyaStatusZeigen(); }
}
/* Beim Öffnen der Einstellungen automatisch prüfen, wenn die letzte Prüfung älter als 10 Minuten ist */
function tuyaAutoPruefen() {
  const p = tuyaStand && tuyaStand.pruefung;
  if (!p || Date.now() - p.zeit > 600000) tuyaPruefen(false);
}
$('btnTuyaPruefen').addEventListener('click', () => tuyaPruefen(true));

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
  $('btnTgBericht').hidden = $('btnTgBerichtJetzt').hidden = $('tgBefehle').hidden = !(hat && t.chat);
  $('btnTgBericht').textContent = t && t.bericht ? 'Wochenbericht aus' : 'Wochenbericht sonntags 18 Uhr';
  if (t) { $('tgsBericht').textContent = !t.bericht ? 'Aus' : t.berichtFehler ? 'An, zuletzt fehlgeschlagen: ' + String(t.berichtFehler).slice(0, 120) : 'An, sonntags um 18 Uhr'; $('tgsBericht').className = t.bericht && t.berichtFehler ? 'offen' : ''; }
  if (t) { $('tgsMorgen').textContent = !t.morgen ? 'Aus' : t.morgenFehler ? 'An, zuletzt fehlgeschlagen: ' + String(t.morgenFehler).slice(0, 120) : 'An, täglich um 7:00 Uhr'; $('tgsMorgen').className = t.morgen && t.morgenFehler ? 'offen' : ''; }
  /* Abend, Nachtruhe, Sofort-Antworten: ältere Scripts kennen sie nicht, dann bleibt alles verborgen */
  const neu = !!(t && t.nachtruhe), bereit = hat && t.chat && neu;
  $('btnTgAbend').hidden = $('btnTgSofort').hidden = $('tgRuhe').hidden = !bereit;
  ['tgsAbend', 'tgsRuhe', 'tgsSofort'].forEach(id => { $(id).hidden = $(id).previousElementSibling.hidden = !neu; });
  if (!neu) return;
  const n = t.nachtruhe, std = h => String(h).padStart(2, '0') + ':00';
  $('btnTgAbend').textContent = t.abend ? 'Abendnachricht aus' : 'Abendnachricht um 22 Uhr';
  $('tgsAbend').textContent = !t.abend ? 'Aus' : t.abendFehler ? 'An, zuletzt fehlgeschlagen: ' + String(t.abendFehler).slice(0, 120) : 'An, täglich um 22:00 Uhr';
  $('tgsAbend').className = t.abend && t.abendFehler ? 'offen' : '';
  $('tgsRuhe').textContent = n.an ? std(n.von) + ' bis ' + std(n.bis) + ' Uhr' : 'Aus';
  $('btnTgRuheAn').textContent = n.an ? 'Nachtruhe aus' : 'Nachtruhe an';
  $('btnTgSofort').textContent = t.sofort ? 'Sofort antworten aus' : 'Sofort antworten';
  $('tgsSofort').textContent = t.sofort ? 'Sofort' : 'Alle 5 Minuten';
  /* Auswahl nur füllen, wenn sie leer ist, sonst springt sie beim Neuzeichnen zurück */
  ['tgRuheVon', 'tgRuheBis'].forEach((id, i) => {
    const s = $(id);
    if (!s.options.length) for (let h = 0; h < 24; h++) s.add(new Option(std(h) + ' Uhr', String(h)));
    if (document.activeElement !== s) s.value = String(i ? n.bis : n.von);
  });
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
$('btnTgBericht').addEventListener('click', () => { const an = !(tg && tg.bericht); tgAktion({ action: an ? 'berichtan' : 'berichtaus' }, an ? 'Wochenbericht kommt sonntags um 18 Uhr.' : 'Wochenbericht ausgeschaltet.'); });
$('btnTgAbend').addEventListener('click', () => { const an = !(tg && tg.abend); tgAktion({ action: an ? 'abendan' : 'abendaus' }, an ? 'Abendnachricht kommt täglich um 22 Uhr.' : 'Abendnachricht ausgeschaltet.'); });
$('tgRuhe').addEventListener('submit', e => {
  e.preventDefault();
  const von = Number($('tgRuheVon').value), bis = Number($('tgRuheBis').value);
  if (von === bis) return meldung('mTg', 'Von und bis dürfen nicht gleich sein.', 'fehler');
  tgAktion({ action: 'nachtruhe', an: true, von, bis }, 'Nachtruhe von ' + von + ' bis ' + bis + ' Uhr.');
});
$('btnTgRuheAn').addEventListener('click', () => { const an = !(tg && tg.nachtruhe && tg.nachtruhe.an); tgAktion({ action: 'nachtruhe', an }, an ? 'Nachtruhe eingeschaltet.' : 'Nachtruhe ausgeschaltet, Warnungen kommen auch nachts.'); });
/* Sofort-Antworten: Telegram schickt jede Nachricht direkt an die Script-Adresse dieser App */
$('btnTgSofort').addEventListener('click', async () => {
  const an = !(tg && tg.sofort);
  if (an && !await frage('Sofort antworten?', 'Telegram schickt Befehle und Knopfdrücke dann direkt an dein Script, die Antwort kommt in wenigen Sekunden statt nach bis zu 5 Minuten. Google leitet solche Aufrufe um; falls Telegram deshalb etwas doppelt schickt, führt das Script es trotzdem nur einmal aus. Klappt es nicht, einfach wieder ausschalten.', 'Einschalten')) return;
  tgAktion(an ? { action: 'tgsofort', an: true, url: cfg.url } : { action: 'tgsofort', an: false }, an ? 'Sofort-Antworten an. Schick dem Bot zur Probe /status.' : 'Sofort-Antworten aus, das Script schaut wieder alle 5 Minuten nach.');
});
$('btnTgBerichtJetzt').addEventListener('click', () => tgAktion({ action: 'berichtjetzt' }, 'Wochenbericht verschickt.'));
$('btnTgAn').addEventListener('click', () => { const an = !(tg && tg.an); tgAktion({ action: an ? 'pushan' : 'pushaus' }, an ? 'Warnung eingeschaltet.' : 'Warnung ausgeschaltet.'); });
$('btnTgWeg').addEventListener('click', async () => {
  if (!await frage('Telegram-Bot entfernen?', 'Bot-Schlüssel und Chat werden aus dem Script gelöscht, die Warnung geht aus. Den Bot selbst löschst du bei Bedarf über BotFather.', 'Entfernen')) return;
  tgAktion({ action: 'tgloeschen' }, 'Bot entfernt.');
});

/* ---------- Wetter und Warnungen ----------
   Ort, Feuchtegrenze und Warnwerte stehen im Script (der Wächter braucht sie auch ohne App). */
let klima = null;
async function klimaLaden() {
  try { const d = await rufen({ action: 'klima' }); klimaSetzen(d.klima); }
  catch (e) { meldung('mKl', e.message, 'fehler'); }
}
function klimaSetzen(k) {
  if (!k || typeof k !== 'object') return;
  const a = k.aussen && Number.isFinite(k.aussen.temp) ? k.aussen : null;
  const w = k.warn && typeof k.warn === 'object' ? k.warn : {};
  klima = { ort: String(k.ort || '').slice(0, 80), grenze: Number.isFinite(k.grenze) ? k.grenze : 65, aussen: a,
    warn: { feuchteMin: Number.isFinite(w.feuchteMin) ? w.feuchteMin : 30, kaelte: Number.isFinite(w.kaelte) ? w.kaelte : 15, kaelteMin: Number.isFinite(w.kaelteMin) ? w.kaelteMin : 30 } };
  $('klAussen').textContent = a ? 'Gerade in ' + klima.ort + ': ' + grad(a.temp) + ' °C' + (Number.isFinite(a.feuchte) ? ', ' + a.feuchte + ' % Luftfeuchte' : '') + '.'
    : 'Ort: ' + klima.ort + '. Gerade kein Wetterwert (Open-Meteo nicht erreichbar).';
  if (document.activeElement !== $('klOrt')) $('klOrt').value = klima.ort.replace(/\s*\(.*\)$/, '');
  $('klGrenze').textContent = klima.grenze + ' %';
  $('klWeniger').disabled = klima.grenze <= 50; $('klMehr').disabled = klima.grenze >= 90;
  warnWerteZeigen();
  einstUebersichtZeichnen();
}
$('klForm').addEventListener('submit', async e => {
  e.preventDefault();
  const ort = $('klOrt').value.trim();
  if (ort.length < 2) return meldung('mKlOrt', 'Bitte einen Ort eingeben.', 'fehler');
  $('btnKlOrt').disabled = true; meldung('mKlOrt', 'Suche den Ort …');
  try { const d = await rufen({ action: 'wetterort', ort }); klimaSetzen(d.klima); meldung('mKlOrt', 'Ort übernommen: ' + klima.ort + '.', 'ok'); }
  catch (err) { meldung('mKlOrt', err.message, 'fehler'); }
  finally { $('btnKlOrt').disabled = false; }
});
/* Grenze in 5er-Schritten, kurz gesammelt, damit mehrfaches Tippen nur einmal speichert */
let grenzeZeit = 0;
function grenzeAendern(um) {
  if (!klima) return;
  klima.grenze = Math.max(50, Math.min(90, klima.grenze + um));
  $('klGrenze').textContent = klima.grenze + ' %';
  $('klWeniger').disabled = klima.grenze <= 50; $('klMehr').disabled = klima.grenze >= 90;
  clearTimeout(grenzeZeit);
  grenzeZeit = setTimeout(async () => {
    try { const d = await rufen({ action: 'schimmelgrenze', grenze: klima.grenze }); klimaSetzen(d.klima); meldung('mKl', 'Gespeichert: Warnung ab ' + klima.grenze + ' %.', 'ok'); }
    catch (err) { meldung('mKl', err.message, 'fehler'); klimaLaden(); }
  }, 700);
}
$('klWeniger').addEventListener('click', () => grenzeAendern(-5));
$('klMehr').addEventListener('click', () => grenzeAendern(5));

/* Warnwerte: Dauer für Feuchte und Kälte, Kältegrenze. Wie bei der Feuchtegrenze
   erst nach kurzer Pause speichern, damit mehrfaches Tippen ein Aufruf bleibt. */
const WARN_BEREICH = { feuchteMin: [10, 360], kaelteMin: [10, 360], kaelte: [10, 20] };
const minText = m => m < 60 ? m + ' Min.' : (m % 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m / 60) + ' Std.';
function warnWerteZeigen() {
  const w = klima.warn;
  $('wFeuchteMin').textContent = minText(w.feuchteMin);
  $('wKaelteMin').textContent = minText(w.kaelteMin);
  $('wKaelte').textContent = grad(w.kaelte) + ' °C';
  for (const b of document.querySelectorAll('[data-warn]')) {
    const [min, max] = WARN_BEREICH[b.dataset.warn], um = Number(b.dataset.um);
    b.disabled = um < 0 ? w[b.dataset.warn] <= min : w[b.dataset.warn] >= max;
  }
}
let warnZeit = 0;
for (const b of document.querySelectorAll('[data-warn]')) b.addEventListener('click', () => {
  if (!klima) return;
  const k = b.dataset.warn, [min, max] = WARN_BEREICH[k];
  klima.warn[k] = Math.max(min, Math.min(max, Math.round((klima.warn[k] + Number(b.dataset.um)) * 2) / 2));
  warnWerteZeigen();
  clearTimeout(warnZeit);
  warnZeit = setTimeout(async () => {
    try {
      const d = await rufen({ action: 'warnwerte', feuchteMin: klima.warn.feuchteMin, kaelte: klima.warn.kaelte, kaelteMin: klima.warn.kaelteMin });
      klimaSetzen(d.klima); meldung('mKl', 'Gespeichert.', 'ok');
    } catch (err) { meldung('mKl', err.message, 'fehler'); klimaLaden(); }
  }, 700);
});

/* ---------- Gerätezustand ----------
   Batterieprognose und Aussetzer aus dem Script, dazu das Ende des Tuya-Testzeitraums */
let zustand = null;
async function zustandLaden() {
  try {
    const d = await rufen({ action: 'zustand' });
    const batt = {}, off = {};
    for (const [id, b] of Object.entries(d.batterie || {}).slice(0, 150)) if (b && Number.isFinite(b.prozent)) batt[id] = { prozent: b.prozent, tage: Number.isFinite(b.tage) ? b.tage : null };
    for (const [id, o] of Object.entries(d.offline || {}).slice(0, 150)) if (o && Number.isFinite(o.anzahl)) off[id] = { anzahl: o.anzahl, zuletzt: Number(o.zuletzt) || 0 };
    zustand = { batterie: batt, offline: off, ablauf: /^\d{4}-\d{2}-\d{2}$/.test(d.ablauf || '') ? d.ablauf : '' };
    if (document.activeElement !== $('inAblauf')) $('inAblauf').value = zustand.ablauf;
    if (daten && sicht === 'statistik') statistikZeichnen();
  } catch (e) { /* älteres Script: ohne Zustand weiter */ }
}
/* Ganze Tage bis zum Ablauf, gerechnet in deutscher Ortszeit (Mittag gegen Zeitumstellung) */
function tageBis(datum) {
  const heute = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }) + 'T12:00:00Z');
  return Math.round((new Date(datum + 'T12:00:00Z') - heute) / 86400000);
}
$('btnAblauf').addEventListener('click', async () => {
  const datum = $('inAblauf').value;
  $('btnAblauf').disabled = true;
  try {
    await rufen({ action: 'tuyaablauf', datum });
    if (zustand) zustand.ablauf = datum;
    toast(datum ? 'Gespeichert: Testzeitraum endet am ' + datum.split('-').reverse().join('.') + '.' : 'Datum entfernt.');
  } catch (e) { toast(e.message); }
  finally { $('btnAblauf').disabled = false; }
});

/* ---------- Fenster-Automation in Tuya ---------- */
let fensterAutos = null, fensterRegel = true;
async function fensterAutosLaden() {
  try { const d = await rufen({ action: 'fensterautos' }); fensterAutosSetzen(d.raeume, d.regel); }
  catch (e) { meldung('mFa', e.message, 'fehler'); }
}
function fensterAutosSetzen(liste, regel) {
  if (typeof regel === 'boolean') fensterRegel = regel;
  $('btnFensterRegel').setAttribute('aria-checked', String(fensterRegel));
  fensterAutos = (Array.isArray(liste) ? liste : []).filter(x => x && x.raum).slice(0, 40).map(x => ({ raum: String(x.raum).slice(0, 40), an: !!x.an,
    fenster: (x.fenster || []).map(String).slice(0, 10), heizkoerper: (x.heizkoerper || []).map(String).slice(0, 10) }));
  $('fensterAutoKarte').hidden = !fensterAutos.length && !$('einrichtung').classList.contains('liste');
  $('fensterAutoListe').replaceChildren(...(fensterAutos.length ? fensterAutos.map(x => h('div', { class: 'zeile-auto' },
    h('span', {}, h('b', {}, x.raum), h('span', { class: 'leise klein', style: 'display:block' }, x.fenster.join(', ') + ' → ' + x.heizkoerper.join(', '))),
    h('button', { class: 'schalter', type: 'button', role: 'switch', 'aria-checked': String(x.an), 'aria-label': 'Fenster-Automation ' + x.raum,
      onclick: e => fensterAutoSchalten(x, e.currentTarget) })))
    : [h('p', { class: 'klein', style: 'margin-top:8px' }, 'Kein Raum hat sowohl einen Fensterkontakt als auch einen Heizkörper.')]));
  einstUebersichtZeichnen();
}
async function fensterAutoSchalten(x, knopf) {
  knopf.disabled = true; meldung('mFa', x.an ? 'Entferne die Automation …' : 'Lege die Automation in Tuya an …');
  try {
    const d = await rufen({ action: 'fensterauto', raum: x.raum, an: !x.an });
    fensterAutosSetzen(d.raeume, d.regel);
    const neu = fensterAutos.find(y => y.raum === x.raum);
    meldung('mFa', neu && neu.an ? 'Angelegt: „Heimklima: Fenster ' + x.raum + '“. Du siehst sie auch in der Smart-Life-App.' : 'Automation für ' + x.raum + ' entfernt.', 'ok');
  } catch (e) { meldung('mFa', e.message, 'fehler'); knopf.disabled = false; }
}
$('btnFensterRegel').addEventListener('click', async () => {
  const b = $('btnFensterRegel'), an = !fensterRegel;
  b.disabled = true;
  try { const d = await rufen({ action: 'fensterregel', an }); fensterAutosSetzen(d.raeume, d.regel); meldung('mFa', an ? 'An: Bei offenem Fenster bleibt die Heizung auf 5 °C.' : 'Aus: Heimklima greift bei offenem Fenster nicht mehr ein.', 'ok'); }
  catch (e) { meldung('mFa', e.message, 'fehler'); }
  finally { b.disabled = false; }
});

/* ---------- Automationen der Tuya-App ----------
   Nur ein- und ausschalten; was sie tun, bleibt in der Tuya-App. */
let autos = null, autosZeit = 0;
async function automationenLaden(erzwingen) {
  if (!erzwingen && Date.now() - autosZeit < 300000) return autosZeichnen();
  autosZeit = Date.now();
  try { const d = await rufen({ action: 'automationen' }); autos = Array.isArray(d.automationen) ? d.automationen : []; }
  catch (e) { autos = null; }
  autosZeichnen();
}
/* Gruppiert nach Raum: Beginnt der Name mit einem Raumnamen (oder dessen erstem
   Wort, etwa „Wohnzimmer“ für „Wohn-Esszimmer“), landet er dort, sonst unter „Weitere“.
   Die Gruppen sind zugeklappt, damit die lange Liste die Seite nicht füllt. */
const autosOffen = new Set();
function autoGruppe(name) {
  const n = name.toLowerCase();
  for (const r of (daten ? daten.raeume : [])) {
    const rn = r.name.toLowerCase();
    if (rn !== 'ohne raum' && (n.startsWith(rn) || n.startsWith(rn.split(/[\s/-]/)[0]))) return r.name;
  }
  const erstes = name.split(/\s+/)[0];
  return erstes.length > 3 ? erstes : 'Weitere';
}
function autosZeichnen() {
  $('autoKarte').hidden = !(autos && autos.length);
  einstUebersichtZeichnen();
  if (!autos) return;
  const gruppen = new Map();
  for (const a of autos) { const k = autoGruppe(a.name); if (!gruppen.has(k)) gruppen.set(k, []); gruppen.get(k).push(a); }
  const namen = [...gruppen.keys()].sort((x, y) => x === 'Weitere' ? 1 : y === 'Weitere' ? -1 : x.localeCompare(y, 'de'));
  $('autoListe').replaceChildren(...namen.map(k => {
    const l = gruppen.get(k), an = l.filter(a => a.an).length;
    const d = h('details', { class: 'geraete' }, h('summary', {}, k + ': ' + an + ' von ' + l.length + ' an'),
      ...l.map(a => h('div', { class: 'zeile-auto' }, h('span', {}, a.name),
        h('button', { class: 'schalter', type: 'button', role: 'switch', 'aria-checked': String(a.an), 'aria-label': 'Automation ' + a.name,
          onclick: async () => {
            const neu = !a.an; a.an = neu; autosZeichnen();
            try { await rufen({ action: 'automation', id: a.id, an: neu }); toast('„' + a.name + '“ ' + (neu ? 'eingeschaltet' : 'ausgeschaltet')); }
            catch (e) { a.an = !neu; autosZeichnen(); toast(e.message); }
          } }))));
    if (autosOffen.has(k)) d.open = true;
    d.addEventListener('toggle', () => { if (d.open) autosOffen.add(k); else autosOffen.delete(k); });
    return d;
  }));
}
