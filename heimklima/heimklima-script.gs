/**
 * Heimklima – Google-Script
 * Vermittelt zwischen der App und der Tuya-Cloud. Die Tuya-Cloud nimmt nur
 * signierte Anfragen an und lässt keine Browser anderer Seiten zu – deshalb
 * läuft jeder Abruf über dieses Script.
 *
 * Bereitstellen: Bereitstellen → Neue Bereitstellung → Web-App,
 * Ausführen als „Ich“, Zugriff „Jeder“. Die URL (endet auf /exec) kommt in die App.
 *
 * Geheimnisse (Tuya Access ID/Secret, später der Telegram-Bot) stehen nur in den
 * Script-Eigenschaften. Zurück an die App gehen sie nie.
 */

var VERSION_ = '2026.12.07-3';

function doGet(e) {
  return out_({ ok: true, app: 'heimklima', version: VERSION_ });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return sicher_(function () { return handle_(body); });
}

/* Ohne diesen Mantel beantwortet Google einen Programmfehler mit einer
   HTML-Seite ohne CORS-Kopfzeilen. In der App käme dann nur „Failed to fetch“
   an und niemand wüsste, woran es lag. */
function sicher_(fn) {
  try { return fn(); }
  catch (err) {
    var t = String(err && err.message || err);
    if (/autoris|authoriz|permission|Berechtigung/i.test(t))
      t = 'Dem Script fehlen Berechtigungen. Im Editor einmal die Funktion tuyaTest ausführen, zustimmen und danach eine neue Version bereitstellen.';
    return out_({ ok: false, error: t });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Zugang zur App ----------
   Die App schickt einen Schlüssel, den sie aus deinem App-Passwort rechnet
   (PBKDF2, 32 Byte als Hex). Gespeichert wird hier nur dessen SHA-256 – wer die
   Script-Eigenschaften sieht, kennt damit weder Passwort noch Schlüssel.
   Den ersten Schlüssel, der sich meldet, merkt sich das Script; danach kommt nur
   noch durch, wer denselben kennt. Zum Zurücksetzen (neues Passwort) im Editor
   die Funktion zugangZuruecksetzen ausführen. */

function hex_(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) { var b = (bytes[i] + 256) % 256; s += (b < 16 ? '0' : '') + b.toString(16); }
  return s;
}

/* Vergleicht ohne Abkürzung: Ein Vergleich, der beim ersten Unterschied
   abbricht, verrät über die Dauer, wie viel schon stimmte. */
function gleich_(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/* Fehlversuche zählen für alle gemeinsam (Google verrät dem Script keine
   Absender-Adresse). Nach 10 falschen Schlüsseln in 15 Minuten ist für
   15 Minuten Pause – Raten wird damit praktisch aussichtslos. */
function zugangOk_(p) {
  var cache = CacheService.getScriptCache();
  var fehl = Number(cache.get('FEHLVERSUCHE') || 0);
  if (fehl >= 10) return 'Zu viele falsche Anmeldungen. Bitte in 15 Minuten erneut versuchen.';
  var key = String(p.key || '');
  if (!/^[a-f0-9]{64}$/.test(key)) return 'Ungültiger Zugangsschlüssel';
  var props = PropertiesService.getScriptProperties();
  var ist = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key, Utilities.Charset.UTF_8));
  var soll = props.getProperty('KEY_HASH') || '';
  if (!soll) {
    /* LockService: Zwei Geräte, die sich gleichzeitig zum ersten Mal melden,
       dürfen nicht beide „der Erste“ sein. */
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      soll = props.getProperty('KEY_HASH') || '';
      if (!soll) { props.setProperty('KEY_HASH', ist); return ''; }
    } finally { lock.releaseLock(); }
  }
  if (gleich_(soll, ist)) return '';
  cache.put('FEHLVERSUCHE', String(fehl + 1), 900);
  return 'Falsches App-Passwort. Nach einem neuen Passwort im Script-Editor einmal die Funktion zugangZuruecksetzen ausführen.';
}

/* Im Editor ausführen, wenn du das App-Passwort geändert hast. */
function zugangZuruecksetzen() {
  PropertiesService.getScriptProperties().deleteProperty('KEY_HASH');
  CacheService.getScriptCache().remove('FEHLVERSUCHE');
  return 'Zugang zurückgesetzt. Das nächste Gerät, das sich meldet, legt das Passwort neu fest.';
}

function handle_(p) {
  var fehler = zugangOk_(p);
  if (fehler) return out_({ ok: false, error: fehler, zugang: true });
  switch (String(p.action || '')) {
    case 'stat':          return out_({ ok: true, version: VERSION_, tuya: tuyaStand_() });
    case 'tuyazugang':    return tuyaZugang_(p);
    case 'tuyaloeschen':  return tuyaLoeschen_();
    case 'geraete':       return out_(geraete_());
    case 'befehl':        return befehl_(p);
    case 'szene':         return szene_(p);
    case 'dashlesen':     var dl = dashLesen_(); return out_({ ok: true, dash: dl.dash, stand: dl.stand });
    case 'dashspeichern': return dashSpeichern_(p);
    case 'verlauf':       return out_({ ok: true, raeume: verlaufLesen_(), sammeln: sammelnStand_() });
    case 'sammelnan':     return sammelnAn_();
    case 'sammelnaus':    return sammelnAus_();
    default:              return out_({ ok: false, error: 'Unbekannte Aktion – ist das Script auf dem neuesten Stand?' });
  }
}

/* ---------- Tuya-Cloud ----------
   Übernommen aus dem Tagwerk-Script (dort gegen einen Nachbau mit geprüfter
   Signatur getestet). Zugang in TUYA_ID, TUYA_SECRET, TUYA_REGION. */

function tuyaBasis_() {
  var r = String(PropertiesService.getScriptProperties().getProperty('TUYA_REGION') || 'eu').toLowerCase();
  var hosts = { eu: 'openapi.tuyaeu.com', us: 'openapi.tuyaus.com', cn: 'openapi.tuyacn.com', in: 'openapi.tuyain.com', weu: 'openapi-weaz.tuyaeu.com', ueu: 'openapi-ueaz.tuyaus.com' };
  return 'https://' + (hosts[r] || hosts.eu);
}

/* Signatur nach Tuya: Methode, SHA-256 des Körpers, leere Kopfzeilen, Pfad */
function tuyaRoh_(method, path, body, token) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('TUYA_ID'), secret = props.getProperty('TUYA_SECRET');
  if (!id || !secret) throw new Error('Kein Tuya-Zugang hinterlegt – bitte in der App unter Einstellungen eintragen.');
  /* Tuya rechnet die Signatur mit alphabetisch sortierten Abfrage-Parametern.
     Unsortiert lehnt es mit „sign invalid“ ab. Signiert und abgerufen wird
     dieselbe Adresse. */
  var teile = path.split('?');
  if (teile.length > 1) path = teile[0] + '?' + teile.slice(1).join('?').split('&').filter(String).sort(function (a, b) {
    var ka = a.split('=')[0], kb = b.split('=')[0]; return ka < kb ? -1 : ka > kb ? 1 : 0;
  }).join('&');
  var text = body ? JSON.stringify(body) : '';
  var t = String(Date.now());
  var zuSignieren = method + '\n' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)) + '\n\n' + path;
  var sign = hex_(Utilities.computeHmacSha256Signature(id + (token || '') + t + zuSignieren, secret, Utilities.Charset.UTF_8)).toUpperCase();
  var headers = { client_id: id, sign: sign, t: t, sign_method: 'HMAC-SHA256' };
  if (token) headers.access_token = token;
  var opt = { method: method.toLowerCase(), headers: headers, muteHttpExceptions: true };
  if (body) { opt.contentType = 'application/json'; opt.payload = text; }
  var res = JSON.parse(UrlFetchApp.fetch(tuyaBasis_() + path, opt).getContentText() || '{}');
  /* Mit Pfad in der Meldung sieht man, welcher Abruf scheitert (ohne Geheimnisse) */
  if (!res.success) throw new Error('Tuya: ' + (res.msg || res.code || 'unbekannter Fehler') + ' (' + method + ' ' + path.split('?')[0] + ')');
  return res.result;
}

function tuyaToken_(neu) {
  var c = CacheService.getScriptCache();
  var tok = neu ? null : c.get('TUYA_TOKEN');
  if (tok) return tok;
  var r = tuyaRoh_('GET', '/v1.0/token?grant_type=1', null, '');
  c.put('TUYA_TOKEN', r.access_token, Math.max(60, Math.min(21600, (Number(r.expire_time) || 7200) - 120)));
  return r.access_token;
}

function tuya_(method, path, body) {
  try { return tuyaRoh_(method, path, body, tuyaToken_(false)); }
  catch (e) {
    if (!/token/i.test(String(e.message))) throw e;
    return tuyaRoh_(method, path, body, tuyaToken_(true));      // Token abgelaufen: einmal neu holen
  }
}

/* Geräte mit Ständen, Skalen, Räumen und Szenen. Skalen und Räume ändern sich
   selten und werden sechs Stunden zwischengespeichert. */
function geraete_() {
  /* Die Geräte des verknüpften App-Kontos kommen mit den Namen aus der Tuya-App
     und gleich mit ihren Ständen. Die allgemeine Cloud-Liste kennt nur
     Werksnamen – sie bleibt als Rückweg. */
  var geraete = [], key = '', seiten = 0;
  try {
    do {
      var r = tuya_('GET', '/v1.0/iot-01/associated-users/devices?size=50' + (key ? '&last_row_key=' + key : ''), null) || {};
      var ds = r.devices || r.list || [];
      for (var i = 0; i < ds.length; i++) geraete.push(ds[i]);
      key = r.has_more && r.last_row_key && /^[A-Za-z0-9_-]+$/.test(String(r.last_row_key)) ? String(r.last_row_key) : '';
      seiten++;
    } while (key && seiten < 6);
  } catch (eA) { geraete = []; }
  if (!geraete.length) {
    var last = '';
    seiten = 0;
    do {
      var r2 = tuya_('GET', '/v2.0/cloud/thing/device?page_size=20' + (last ? '&last_id=' + last : ''), null) || [];
      for (var i2 = 0; i2 < r2.length; i2++) geraete.push(r2[i2]);
      last = r2.length === 20 && /^[A-Za-z0-9_-]+$/.test(String(r2[r2.length - 1].id || '')) ? String(r2[r2.length - 1].id) : '';
      seiten++;
    } while (last && seiten < 6);
  }
  var status = {}, ohne = [];
  for (var s0 = 0; s0 < geraete.length; s0++) {
    if (Array.isArray(geraete[s0].status)) status[geraete[s0].id] = geraete[s0].status; else ohne.push(geraete[s0]);
  }
  /* Stände nur für Geräte, die sie nicht schon mitgebracht haben – je 20 gesammelt */
  for (var s = 0; s < ohne.length && s < 100; s += 20) {
    var gruppe = ohne.slice(s, s + 20);
    try {
      var st = tuya_('GET', '/v1.0/devices/status?device_ids=' + gruppe.map(function (g) { return g.id; }).join(','), null);
      if (!Array.isArray(st)) throw new Error('unerwartete Antwort');
      for (var j = 0; j < st.length; j++) status[st[j].id] = st[j].status || [];
    } catch (eS) {
      for (var j2 = 0; j2 < gruppe.length; j2++) {
        try { status[gruppe[j2].id] = tuya_('GET', '/v1.0/devices/' + gruppe[j2].id + '/status', null) || []; } catch (eS2) { status[gruppe[j2].id] = []; }
      }
    }
  }
  var cache = CacheService.getScriptCache();
  var skalen = {};
  try { skalen = JSON.parse(cache.get('TUYA_SPEZ') || '{}'); } catch (e) { skalen = {}; }
  var neueSkalen = false;
  for (var k = 0; k < geraete.length; k++) {
    var g = geraete[k];
    if (skalen[g.id] || (MESSEN_.indexOf(g.category) === -1 && !BEFEHLE_[g.category])) continue;
    try { skalen[g.id] = spezLesen_(g.id); neueSkalen = true; } catch (e3) { skalen[g.id] = {}; }
  }
  if (neueSkalen) cache.put('TUYA_SPEZ', JSON.stringify(skalen), 21600);
  /* Kategorie und Fähigkeiten je Gerät merken, damit ein Befehl (z. B. vom
     Helligkeitsregler) nicht jedes Mal zwei Abrufe bei Tuya braucht */
  var kats = {};
  for (var k2 = 0; k2 < geraete.length; k2++) kats[geraete[k2].id] = String(geraete[k2].category || '');
  cache.put('TUYA_KATS', JSON.stringify(kats), 21600);
  var raeume = null, szenen = [], heim = '';
  try { raeume = JSON.parse(cache.get('TUYA_RAEUME') || 'null'); szenen = JSON.parse(cache.get('TUYA_SZENEN') || '[]'); heim = cache.get('TUYA_HEIM') || ''; } catch (e4) {}
  if (!raeume && geraete.length) {
    raeume = {};
    try {
      /* Das Zuhause steht als owner_id an den Geräten; nur wenn nicht, über den Nutzer */
      var zaehl = {};
      for (var o = 0; o < geraete.length; o++) if (geraete[o].owner_id) zaehl[geraete[o].owner_id] = (zaehl[geraete[o].owner_id] || 0) + 1;
      var heimIds = Object.keys(zaehl).sort(function (a, b) { return zaehl[b] - zaehl[a]; });
      if (!heimIds.length && geraete[0].uid) heimIds = (tuya_('GET', '/v1.0/users/' + geraete[0].uid + '/homes', null) || []).map(function (h) { return String(h.home_id); });
      if (heimIds.length) {
        heim = String(heimIds[0]);
        var rl = tuya_('GET', '/v1.0/homes/' + heim + '/rooms', null) || {};
        var rs = rl.rooms || [];
        for (var x = 0; x < rs.length; x++) {
          var dv = tuya_('GET', '/v1.0/homes/' + heim + '/rooms/' + rs[x].room_id + '/devices', null) || [];
          for (var y = 0; y < dv.length; y++) raeume[dv[y].id] = rs[x].name;
        }
        var sz = tuya_('GET', '/v1.1/homes/' + heim + '/scenes', null) || [];
        szenen = sz.map(function (z) { return { id: String(z.scene_id), name: String(z.name || '') }; });
      }
    } catch (e5) { /* ohne Räume geht es auch: dann nach Gerätenamen */ }
    cache.put('TUYA_RAEUME', JSON.stringify(raeume), 21600);
    cache.put('TUYA_SZENEN', JSON.stringify(szenen), 21600);
    cache.put('TUYA_HEIM', heim, 21600);
  }
  return { ok: true, zeit: Date.now(), szenen: szenen, geraete: geraete.map(function (g) {
    return { id: String(g.id), name: String(g.custom_name || g.name || g.product_name || ''), kat: String(g.category || ''),
             online: g.isOnline !== false && g.online !== false,
             raum: (raeume && raeume[g.id]) || '', status: status[g.id] || [], skalen: skalen[g.id] || {} };
  }) };
}

/* Tuya-Zugang aus der App: nur schreiben, nie zurückgeben. Ein neuer Zugang
   ersetzt den alten erst, wenn Tuya ihn annimmt. */
function tuyaZugang_(p) {
  var id = String(p.id || '').trim(), secret = String(p.secret || '').trim(), region = String(p.region || 'eu').toLowerCase();
  if (!/^[A-Za-z0-9]{10,64}$/.test(id)) return out_({ ok: false, error: 'Die Access ID sieht nicht richtig aus (nur Buchstaben und Ziffern).' });
  if (!/^[A-Za-z0-9]{16,64}$/.test(secret)) return out_({ ok: false, error: 'Das Access Secret sieht nicht richtig aus (nur Buchstaben und Ziffern).' });
  if (['eu', 'us', 'cn', 'in', 'weu', 'ueu'].indexOf(region) === -1) region = 'eu';
  var props = PropertiesService.getScriptProperties();
  var alt = { TUYA_ID: props.getProperty('TUYA_ID'), TUYA_SECRET: props.getProperty('TUYA_SECRET'), TUYA_REGION: props.getProperty('TUYA_REGION') };
  props.setProperties({ TUYA_ID: id, TUYA_SECRET: secret, TUYA_REGION: region });
  tuyaCacheLeeren_();
  try { tuyaToken_(true); }
  catch (e) {
    for (var k in alt) { if (alt[k]) props.setProperty(k, alt[k]); else props.deleteProperty(k); }
    tuyaCacheLeeren_();
    return out_({ ok: false, error: 'Tuya hat den Zugang abgelehnt: ' + String(e.message || e).replace(/^Tuya: /, '') });
  }
  return out_({ ok: true, tuya: tuyaStand_() });
}

function tuyaLoeschen_() {
  var props = PropertiesService.getScriptProperties();
  ['TUYA_ID', 'TUYA_SECRET', 'TUYA_REGION'].forEach(function (k) { props.deleteProperty(k); });
  tuyaCacheLeeren_();
  return out_({ ok: true, tuya: tuyaStand_() });
}

/* Die App erfährt nur, ob ein Zugang da ist, und die letzten 4 Zeichen der ID */
function tuyaStand_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('TUYA_ID') || '';
  return { hinterlegt: !!(id && props.getProperty('TUYA_SECRET')), idEnde: id ? id.slice(-4) : '', region: props.getProperty('TUYA_REGION') || 'eu' };
}

function tuyaCacheLeeren_() {
  CacheService.getScriptCache().removeAll(['TUYA_TOKEN', 'TUYA_SPEZ', 'TUYA_RAEUME', 'TUYA_SZENEN', 'TUYA_HEIM', 'TUYA_KATS']);
}

/* ---------- Steuern ----------
   Nur diese Gerätearten und nur diese Codes lassen sich aus der App schalten.
   Alles andere (Kindersicherung, Kalibrierung, Werkseinstellungen …) bleibt
   der Tuya-App vorbehalten – auch wenn jemand die App-Anfrage verändert. */
var BEFEHLE_ = {
  wkf: ['temp_set', 'mode'], wk: ['temp_set', 'mode'],
  dj: ['switch_led', 'bright_value_v2', 'bright_value'], dd: ['switch_led', 'bright_value_v2', 'bright_value'],
  xdd: ['switch_led', 'bright_value_v2', 'bright_value'], fwd: ['switch_led', 'bright_value_v2', 'bright_value'],
  dc: ['switch_led', 'bright_value_v2', 'bright_value'], gyd: ['switch_led', 'bright_value_v2', 'bright_value'],
  tgq: ['switch_led_1', 'bright_value_1'], tgkg: ['switch_led_1', 'bright_value_1']
};
/* Geräte, deren Messwerte (Skalen) die App zum Umrechnen braucht */
var MESSEN_ = ['wkf', 'wk', 'wsdcg', 'temp'];

/* Spezifikation eines Geräts: je Code Art (Boolean/Integer/Enum), Skala,
   Bereich bzw. erlaubte Werte, und ob er sich schalten lässt (functions) */
function spezLesen_(id) {
  var spec = tuya_('GET', '/v1.0/devices/' + id + '/specifications', null) || {};
  var aus = {};
  function nimm(liste, schreib) {
    for (var f = 0; f < liste.length; f++) {
      var c = String(liste[f].code || ''); if (!c) continue;
      var v = {}; try { v = JSON.parse(liste[f].values || '{}'); } catch (e) {}
      var alt = aus[c] || {};
      aus[c] = { typ: String(liste[f].type || alt.typ || ''), scale: Number(v.scale) || 0, min: v.min, max: v.max, step: v.step,
                 range: Array.isArray(v.range) ? v.range.slice(0, 20).map(String) : alt.range, schreib: !!(schreib || alt.schreib) };
    }
  }
  nimm(spec.status || [], false);
  nimm(spec.functions || [], true);
  return aus;
}

function befehl_(p) {
  var id = String(p.id || ''), code = String(p.code || '');
  if (!/^[A-Za-z0-9]{6,40}$/.test(id)) return out_({ ok: false, error: 'Unbekanntes Gerät' });
  var cache = CacheService.getScriptCache(), kats = {}, skalen = {};
  try { kats = JSON.parse(cache.get('TUYA_KATS') || '{}'); skalen = JSON.parse(cache.get('TUYA_SPEZ') || '{}'); } catch (e) {}
  var kat = kats[id];
  if (!kat) kat = String((tuya_('GET', '/v1.0/devices/' + id, null) || {}).category || '');
  var erlaubt = BEFEHLE_[kat] || [];
  if (erlaubt.indexOf(code) === -1) return out_({ ok: false, error: 'Das lässt sich bei diesem Gerät nicht aus Heimklima steuern.' });
  var spez = skalen[id] && skalen[id][code] ? skalen[id] : spezLesen_(id);
  var s = spez[code];
  if (!s || !s.schreib) return out_({ ok: false, error: 'Das Gerät kennt diese Einstellung nicht.' });
  var wert = p.wert;
  /* Wert gegen die Spezifikation des Geräts prüfen, nicht gegen Annahmen der App */
  if (s.typ === 'Boolean') {
    if (typeof wert !== 'boolean') return out_({ ok: false, error: 'Ungültiger Wert' });
  } else if (s.typ === 'Integer') {
    wert = Math.round(Number(wert));
    if (!isFinite(wert) || (s.min != null && wert < s.min) || (s.max != null && wert > s.max)) return out_({ ok: false, error: 'Wert außerhalb des erlaubten Bereichs' });
  } else if (s.typ === 'Enum') {
    wert = String(wert);
    if (!s.range || s.range.indexOf(wert) === -1) return out_({ ok: false, error: 'Diesen Modus kennt das Gerät nicht.' });
  } else return out_({ ok: false, error: 'Diese Einstellung wird nicht unterstützt.' });
  tuya_('POST', '/v1.0/devices/' + id + '/commands', { commands: [{ code: code, value: wert }] });
  return out_({ ok: true });
}

/* ---------- Dashboards ----------
   Liegen in den Script-Eigenschaften. Ein Eintrag darf dort höchstens 9 KB
   groß sein, deshalb wird gestückelt (DASH_0, DASH_1 …). Insgesamt höchstens
   64 KB – das reicht für Hunderte Kacheln. DASH_STAND erkennt, ob ein anderes
   Gerät inzwischen gespeichert hat. */
function dashLesen_() {
  var props = PropertiesService.getScriptProperties();
  var n = Number(props.getProperty('DASH_N') || 0), text = '';
  for (var i = 0; i < n; i++) text += props.getProperty('DASH_' + i) || '';
  var dash = null;
  try { dash = text ? JSON.parse(text) : null; } catch (e) { dash = null; }
  return { dash: dash, stand: props.getProperty('DASH_STAND') || '' };
}
function dashSpeichern_(p) {
  var text = String(p.dash || '');
  if (text.length > 65000) return out_({ ok: false, error: 'Die Dashboards sind zu groß zum Speichern.' });
  var d;
  try { d = JSON.parse(text); } catch (e) { return out_({ ok: false, error: 'Ungültige Dashboards' }); }
  if (!d || d.v !== 1 || !Array.isArray(d.seiten) || d.seiten.length > 30) return out_({ ok: false, error: 'Ungültige Dashboards' });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties();
    var jetzt = props.getProperty('DASH_STAND') || '';
    if (jetzt && String(p.basis || '') !== jetzt) {
      var akt = dashLesen_();
      return out_({ ok: false, konflikt: true, dash: akt.dash, stand: akt.stand, error: 'Auf einem anderen Gerät geändert' });
    }
    var alt = Number(props.getProperty('DASH_N') || 0), neu = {}, n = 0;
    for (var i = 0; i < text.length; i += 8000) neu['DASH_' + (n++)] = text.slice(i, i + 8000);
    var stand = String(Date.now());
    neu.DASH_N = String(n); neu.DASH_STAND = stand;
    props.setProperties(neu);
    for (var j = n; j < alt; j++) props.deleteProperty('DASH_' + j);
    return out_({ ok: true, stand: stand });
  } finally { lock.releaseLock(); }
}

/* Szene auslösen: nur Szenen, die der letzte Geräteabruf gemeldet hat */
function szene_(p) {
  var cache = CacheService.getScriptCache();
  var heim = cache.get('TUYA_HEIM') || '';
  var sz = String(p.szene || '');
  if (!heim || !/^[A-Za-z0-9]{1,40}$/.test(sz)) return out_({ ok: false, error: 'Szene unbekannt – bitte zuerst aktualisieren.' });
  var bekannt = [];
  try { bekannt = JSON.parse(cache.get('TUYA_SZENEN') || '[]'); } catch (e) {}
  if (!bekannt.some(function (z) { return z.id === sz; })) return out_({ ok: false, error: 'Szene unbekannt – bitte zuerst aktualisieren.' });
  tuya_('POST', '/v1.0/homes/' + heim + '/scenes/' + sz + '/trigger', null);
  return out_({ ok: true });
}

/* ---------- Temperaturverlauf ----------
   Ein Zeit-Auslöser ruft alle 10 Minuten sammeln() auf – auch wenn die App auf
   keinem Gerät offen ist. Je Raum ein Wert pro 10 Minuten, 3 Tage lang, im
   Format { Raum: [[Zehnminuten-Nummer, °C], …] }. Gestückelt wie die Dashboards,
   weil ein Eintrag in den Script-Eigenschaften höchstens 9 KB groß sein darf. */

/* Raumtemperatur wie in der App: bevorzugt vom Sensor, weil der Fühler im
   Thermostat direkt am warmen Heizkörper sitzt; sonst vom Thermostat. */
function raumTemperaturen_(d) {
  var sensor = {}, therm = {};
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], raum = g.raum;
    if (!raum || !g.online) continue;
    var st = {}; for (var j = 0; j < g.status.length; j++) st[g.status[j].code] = g.status[j].value;
    var zahl = function (c) {
      if (!(c in st) || !isFinite(Number(st[c])) || st[c] === null) return null;
      var sk = g.skalen && g.skalen[c] && isFinite(Number(g.skalen[c].scale)) ? Math.pow(10, Number(g.skalen[c].scale)) : null;
      var v = Number(st[c]); return sk ? v / sk : (v > 60 ? v / 10 : v);
    };
    var t = zahl('va_temperature'); if (t === null) t = zahl('temp_current_external');
    if (t !== null && g.kat !== 'wkf' && g.kat !== 'wk') { if (!(raum in sensor)) sensor[raum] = t; continue; }
    if (g.kat === 'wkf' || g.kat === 'wk') { var tt = t !== null ? t : zahl('temp_current'); if (tt !== null && !(raum in therm)) therm[raum] = tt; }
  }
  var aus = {};
  for (var r in therm) aus[r] = therm[r];
  for (var r2 in sensor) aus[r2] = sensor[r2];
  return aus;
}

function verlaufLesen_() {
  var props = PropertiesService.getScriptProperties();
  var n = Number(props.getProperty('VERLAUF_N') || 0), text = '';
  for (var i = 0; i < n; i++) text += props.getProperty('VERLAUF_' + i) || '';
  try { var v = text ? JSON.parse(text) : {}; return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}

function verlaufSchreiben_(v) {
  var text = JSON.stringify(v), props = PropertiesService.getScriptProperties();
  var alt = Number(props.getProperty('VERLAUF_N') || 0), neu = {}, n = 0;
  for (var i = 0; i < text.length; i += 8000) neu['VERLAUF_' + (n++)] = text.slice(i, i + 8000);
  neu.VERLAUF_N = String(n);
  props.setProperties(neu);
  for (var j = n; j < alt; j++) props.deleteProperty('VERLAUF_' + j);
}

/* Wird vom Zeit-Auslöser gerufen. Fehler (z. B. Tuya kurz nicht erreichbar)
   werden nur gemerkt – der nächste Lauf versucht es einfach wieder. */
function sammeln() {
  var props = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var temps = raumTemperaturen_(geraete_());
    var jetzt = Math.floor(Date.now() / 600000), grenze = jetzt - 3 * 144;
    var v = verlaufLesen_(), aus = {};
    for (var raum in v) {
      var a = (v[raum] || []).filter(function (p) { return p && p[0] > grenze; });
      if (a.length) aus[raum] = a;
    }
    for (var r in temps) {
      var name = String(r).slice(0, 40), t = Math.round(temps[r] * 10) / 10;
      var liste = aus[name] || [];
      if (liste.length && liste[liste.length - 1][0] === jetzt) liste[liste.length - 1][1] = t; else liste.push([jetzt, t]);
      aus[name] = liste;
    }
    verlaufSchreiben_(aus);
    props.setProperty('SAMMELN_ZULETZT', String(Date.now()));
    props.deleteProperty('SAMMELN_FEHLER');
  } catch (e) {
    props.setProperty('SAMMELN_FEHLER', String(e && e.message || e).slice(0, 300));
  } finally { lock.releaseLock(); }
}

function sammelnStand_() {
  var props = PropertiesService.getScriptProperties();
  var an = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sammeln'; });
  return { an: an, zuletzt: Number(props.getProperty('SAMMELN_ZULETZT') || 0), fehler: props.getProperty('SAMMELN_FEHLER') || '' };
}

/* Genau ein Auslöser: Vorhandene für sammeln() erst entfernen, damit
   mehrfaches Einschalten nicht mehrfach abfragt */
function sammelnAn_() {
  sammelnAus_();
  ScriptApp.newTrigger('sammeln').timeBased().everyMinutes(10).create();
  sammeln();
  return out_({ ok: true, sammeln: sammelnStand_() });
}
function sammelnAus_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sammeln') ScriptApp.deleteTrigger(t); });
  return out_({ ok: true, sammeln: { an: false, zuletzt: 0, fehler: '' } });
}

/* Im Editor ausführen, wenn etwas nicht klappt. Prüft Anmeldung und Abrufe
   einzeln und schreibt das Ergebnis ins Protokoll – ohne Secret und ohne Token,
   die Ausgabe kann man also weitergeben. */
function tuyaTest() {
  var z = [], props = PropertiesService.getScriptProperties();
  z.push('Rechenzentrum: ' + tuyaBasis_() + ', ID endet auf ' + String(props.getProperty('TUYA_ID') || '').slice(-4));
  var tok = '';
  try { tok = tuyaToken_(true); z.push('Anmeldung: ok'); } catch (e) { z.push('Anmeldung: ' + e.message); }
  var pfade = ['/v1.0/iot-01/associated-users/devices?size=50', '/v2.0/cloud/thing/device?page_size=20'];
  for (var i = 0; i < pfade.length && tok; i++) {
    try { var r = tuyaRoh_('GET', pfade[i], null, tok); z.push(pfade[i] + ': ok, ' + (Array.isArray(r) ? r.length : (r && r.devices ? r.devices.length : 0)) + ' Geräte'); }
    catch (e) { z.push(pfade[i] + ': ' + e.message); }
  }
  Logger.log(z.join('\n'));
  return z.join(' | ');
}
