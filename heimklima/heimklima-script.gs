/**
 * Heimklima – Google-Script
 * Vermittelt zwischen der App und der Tuya-Cloud. Die Tuya-Cloud nimmt nur
 * signierte Anfragen an und lässt keine Browser anderer Seiten zu – deshalb
 * läuft jeder Abruf über dieses Script.
 *
 * Dazu gehört gemeinsam.js (Umrechnung, Raumwerte) – „Script-Code kopieren“ in der
 * App hängt sie automatisch unten an. Ohne sie läuft das Script nicht.
 *
 * Bereitstellen: Bereitstellen → Neue Bereitstellung → Web-App,
 * Ausführen als „Ich“, Zugriff „Jeder“. Die URL (endet auf /exec) kommt in die App.
 *
 * Geheimnisse (Tuya Access ID/Secret, Telegram-Bot-Schlüssel) stehen nur in den
 * Script-Eigenschaften. Zurück an die App gehen sie nie.
 */

var VERSION_ = '2026.12.13-2';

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
   Absender-Adresse). Nach 30 falschen Schlüsseln in einer Stunde ist Pause.
   Damit du dich dabei nicht selbst aussperrst – wer die Script-URL kennt, könnte
   sonst mit Absicht falsche Schlüssel schicken –, bekommt jedes Gerät nach einer
   erfolgreichen Anmeldung eine zufällige Gerätemarke. Mit gültiger Marke und
   richtigem Schlüssel geht es auch während der Pause weiter; ohne Marke kann
   während der Pause niemand weiterraten. Gespeichert werden nur die SHA-256 der
   Marken (höchstens 10 Geräte, die ältesten fallen raus). */
var FEHL_GRENZE_ = 30, FEHL_SEK_ = 3600;
function sha_(t) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t), Utilities.Charset.UTF_8)); }
function markeOk_(marke) {
  if (!/^[a-f0-9]{48}$/.test(String(marke || ''))) return false;
  var l = []; try { l = JSON.parse(PropertiesService.getScriptProperties().getProperty('GERAETE_MARKEN') || '[]'); } catch (e) {}
  var h = sha_(marke);
  return l.some(function (x) { return gleich_(x, h); });
}
function markeNeu_() {
  var m = '';
  for (var i = 0; i < 3; i++) m += Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var props = PropertiesService.getScriptProperties(), l = [];
  try { l = JSON.parse(props.getProperty('GERAETE_MARKEN') || '[]'); } catch (e) {}
  l.push(sha_(m)); props.setProperty('GERAETE_MARKEN', JSON.stringify(l.slice(-10)));
  return m;
}

/* Liefert '' bei Erfolg, sonst den Grund. Bei „stat“ ohne gültige Marke legt es
   eine neue an (p._neueMarke), die handle_ an die Antwort hängt. */
function zugangOk_(p) {
  var cache = CacheService.getScriptCache();
  var fehl = Number(cache.get('FEHLVERSUCHE') || 0);
  var key = String(p.key || '');
  if (!/^[a-f0-9]{64}$/.test(key)) return 'Ungültiger Zugangsschlüssel';
  var mitMarke = markeOk_(p.marke);
  if (fehl >= FEHL_GRENZE_ && !mitMarke) return 'Zu viele falsche Anmeldungen. Bitte in einer Stunde erneut versuchen.';
  var props = PropertiesService.getScriptProperties();
  var ist = sha_(key);
  var soll = props.getProperty('KEY_HASH') || '';
  if (!soll) {
    /* LockService: Zwei Geräte, die sich gleichzeitig zum ersten Mal melden,
       dürfen nicht beide „der Erste“ sein. */
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      soll = props.getProperty('KEY_HASH') || '';
      if (!soll) { props.setProperty('KEY_HASH', ist); if (p.action === 'stat') p._neueMarke = markeNeu_(); return ''; }
    } finally { lock.releaseLock(); }
  }
  /* Neue Marken nur bei „stat“ (Start und Verbinden der App) – sonst würde jede
     Anfrage ohne Marke eine anlegen und die Liste ältere Geräte verdrängen */
  if (gleich_(soll, ist)) { if (!mitMarke && p.action === 'stat') p._neueMarke = markeNeu_(); return ''; }
  cache.put('FEHLVERSUCHE', String(fehl + 1), FEHL_SEK_);
  Utilities.sleep(1500);                       // jeder Fehlversuch kostet Zeit – bremst Durchprobieren
  return 'Falsches App-Passwort. Nach einem neuen Passwort im Script-Editor einmal die Funktion zugangZuruecksetzen ausführen.';
}

/* Im Editor ausführen, wenn du das App-Passwort geändert hast. */
function zugangZuruecksetzen() {
  PropertiesService.getScriptProperties().deleteProperty('KEY_HASH');
  PropertiesService.getScriptProperties().deleteProperty('GERAETE_MARKEN');
  CacheService.getScriptCache().remove('FEHLVERSUCHE');
  return 'Zugang zurückgesetzt. Das nächste Gerät, das sich meldet, legt das Passwort neu fest.';
}

function handle_(p) {
  var fehler = zugangOk_(p);
  if (fehler) return out_({ ok: false, error: fehler, zugang: true });
  var antwort = aktion_(p);
  /* Neue Gerätemarke mitschicken – die App merkt sie sich */
  if (p._neueMarke) {
    try { var o = JSON.parse(antwort.getContent()); o.marke = p._neueMarke; return out_(o); } catch (e) {}
  }
  return antwort;
}

function aktion_(p) {
  switch (String(p.action || '')) {
    case 'stat':          return out_({ ok: true, version: VERSION_, tuya: tuyaStand_() });
    case 'tuyazugang':    return tuyaZugang_(p);
    case 'tuyaloeschen':  return tuyaLoeschen_();
    case 'geraete':       var gd = geraeteGecacht_(p.frisch === true); gd.abwesend = abwesendStand_(); gd.praesenz = praesenzMerken_(gd); return out_(gd);
    case 'befehl':        return befehl_(p);
    case 'szene':         return szene_(p);
    case 'dashlesen':     var dl = dashLesen_(); return out_({ ok: true, dash: dl.dash, stand: dl.stand });
    case 'dashspeichern': return dashSpeichern_(p);
    case 'verlauf':       return out_({ ok: true, raeume: verlaufLesen_(), sammeln: sammelnStand_() });
    case 'sammelnan':     return sammelnAn_();
    case 'sammelnaus':    return sammelnAus_();
    case 'tuyapruefen':   return tuyaPruefen_();
    case 'tgstand':       return out_({ ok: true, telegram: tgStand_() });
    case 'tgzugang':      return tgZugang_(p);
    case 'tgchat':        return tgChat_();
    case 'tgtest':        return tgTest_();
    case 'tgloeschen':    return tgLoeschen_();
    case 'pushan':        return pushSchalten_(true);
    case 'pushaus':       return pushSchalten_(false);
    case 'morgenan':      return morgenSchalten_(true);
    case 'morgenaus':     return morgenSchalten_(false);
    case 'abwesend':      return abwesend_(p);
    case 'automationen':  return automationen_();
    case 'automation':    return automation_(p);
    case 'protokoll':     return protokoll_(p);
    case 'statistik':     return statistik_();
    case 'heizplan':      return heizplan_(p);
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
  /* Räume als { zu: {geräteId: Raumname}, reihe: [Raumnamen in Tuya-Reihenfolge] }.
     Ältere Zwischenstände (nur die Zuordnung) gelten als veraltet und werden neu geholt. */
  var raeume = null, reihe = [], szenen = [], heim = '';
  try {
    var rc = JSON.parse(cache.get('TUYA_RAEUME') || 'null');
    if (rc && rc.zu && Array.isArray(rc.reihe)) { raeume = rc.zu; reihe = rc.reihe; }
    szenen = JSON.parse(cache.get('TUYA_SZENEN') || '[]'); heim = cache.get('TUYA_HEIM') || '';
  } catch (e4) {}
  if (!raeume && geraete.length) {
    raeume = {};
    var geklappt = false;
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
          /* Die Raumliste kommt in der Reihenfolge, in der die Räume im Zuhause stehen */
          var rn = String(rs[x].name || '').slice(0, 40);
          if (rn && reihe.indexOf(rn) < 0) reihe.push(rn);
          var dv = tuya_('GET', '/v1.0/homes/' + heim + '/rooms/' + rs[x].room_id + '/devices', null) || [];
          for (var y = 0; y < dv.length; y++) raeume[dv[y].id] = rs[x].name;
        }
        var sz = tuya_('GET', '/v1.1/homes/' + heim + '/scenes', null) || [];
        szenen = sz.map(function (z) { return { id: String(z.scene_id), name: String(z.name || '') }; });
        geklappt = true;
      }
    } catch (e5) { /* ohne Räume geht es auch: dann nach Gerätenamen */ }
    /* Hat der Abruf nicht geklappt, nur 10 Minuten merken statt 6 Stunden –
       sonst fehlen die Räume nach einem kurzen Tuya-Aussetzer den halben Tag. */
    var dauer = geklappt ? 21600 : 600;
    cache.put('TUYA_RAEUME', JSON.stringify({ zu: raeume, reihe: reihe }), dauer);
    cache.put('TUYA_SZENEN', JSON.stringify(szenen), dauer);
    cache.put('TUYA_HEIM', heim, dauer);
  }
  return { ok: true, zeit: Date.now(), szenen: szenen, raumReihe: reihe, geraete: geraete.map(function (g) {
    return { id: String(g.id), name: String(g.custom_name || g.name || g.product_name || ''), kat: String(g.category || ''),
             online: g.isOnline !== false && g.online !== false,
             raum: (raeume && raeume[g.id]) || '', status: status[g.id] || [], skalen: skalen[g.id] || {} };
  }) };
}

/* Geräteabruf mit kurzem Zwischenspeicher: App (alle 2 Min.) und Wächter (alle
   5 Min.) fragen sonst unabhängig voneinander bei Tuya – das kostet doppelt vom
   Abruf-Kontingent. Ist der letzte Abruf höchstens 2 Minuten alt, bekommt die
   App ihn ohne neuen Abruf. Nach einem Befehl wird er verworfen, damit der neue
   Zustand sofort ankommt. Der Wächter holt immer frisch. */
var GERAETE_SEK_ = 120;
function geraeteGecacht_(frisch) {
  var cache = CacheService.getScriptCache();
  if (!frisch) {
    var alt = cache.get('GERAETE_STAND');
    if (alt) { try { var o = JSON.parse(alt); if (Date.now() - o.zeit < GERAETE_SEK_ * 1000) { o.zwischengespeichert = true; return o; } } catch (e) {} }
  }
  var d = geraete_();
  var text = JSON.stringify(d);
  if (text.length < 95000) cache.put('GERAETE_STAND', text, GERAETE_SEK_);   // ein Cache-Eintrag darf höchstens 100 KB groß sein
  return d;
}
function geraeteVerwerfen_() { CacheService.getScriptCache().remove('GERAETE_STAND'); }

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
  props.deleteProperty('TUYA_PRUEFUNG');
  return out_({ ok: true, tuya: tuyaStand_() });
}

function tuyaLoeschen_() {
  var props = PropertiesService.getScriptProperties();
  ['TUYA_ID', 'TUYA_SECRET', 'TUYA_REGION', 'TUYA_PRUEFUNG'].forEach(function (k) { props.deleteProperty(k); });
  tuyaCacheLeeren_();
  return out_({ ok: true, tuya: tuyaStand_() });
}

/* Die App erfährt die Access ID, vom Secret aber nur die letzten 4 Zeichen –
   das ganze Secret verlässt das Script nie. Dazu das Ergebnis der letzten Prüfung. */
function tuyaStand_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('TUYA_ID') || '', sec = props.getProperty('TUYA_SECRET') || '';
  var pr = null; try { pr = JSON.parse(props.getProperty('TUYA_PRUEFUNG') || 'null'); } catch (e) {}
  return { hinterlegt: !!(id && sec), id: id, idEnde: id ? id.slice(-4) : '', secretEnde: sec ? sec.slice(-4) : '', region: props.getProperty('TUYA_REGION') || 'eu', pruefung: pr };
}

/* Verbindung prüfen: Anmeldung bei Tuya und Anzahl der Geräte im verknüpften Konto */
function tuyaPruefen_() {
  var props = PropertiesService.getScriptProperties(), pr;
  try {
    tuyaToken_(true);
    var r = tuya_('GET', '/v1.0/iot-01/associated-users/devices?size=50', null) || {};
    var n = (r.devices || r.list || []).length;
    pr = { ok: true, zeit: Date.now(), geraete: n, mehr: !!r.has_more, fehler: '' };
  } catch (e) {
    pr = { ok: false, zeit: Date.now(), geraete: 0, fehler: String(e && e.message || e).replace(/^Tuya: /, '').slice(0, 200) };
  }
  props.setProperty('TUYA_PRUEFUNG', JSON.stringify(pr));
  return out_({ ok: true, tuya: tuyaStand_() });
}

function tuyaCacheLeeren_() {
  CacheService.getScriptCache().removeAll(['TUYA_TOKEN', 'TUYA_SPEZ', 'TUYA_RAEUME', 'TUYA_SZENEN', 'TUYA_HEIM', 'TUYA_KATS', 'GERAETE_STAND']);
}

/* ---------- Steuern ----------
   Nur diese Gerätearten und nur diese Codes lassen sich aus der App schalten.
   Alles andere (Kindersicherung, Kalibrierung, Werkseinstellungen …) bleibt
   der Tuya-App vorbehalten – auch wenn jemand die App-Anfrage verändert. */
var BEFEHLE_ = {
  wkf: ['temp_set', 'mode', 'window_check', 'holiday_temp_set'], wk: ['temp_set', 'mode', 'window_check', 'holiday_temp_set'],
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

/* Einen Befehl prüfen und ausführen. Gibt '' zurück, wenn er rausging, sonst
   den Grund. Geprüft wird gegen Freigabeliste und Spezifikation des Geräts,
   nicht gegen Annahmen der App. Wird auch vom Abwesend-Knopf benutzt. */
function befehlAusfuehren_(id, code, wert) {
  if (!/^[A-Za-z0-9]{6,40}$/.test(id)) return 'Unbekanntes Gerät';
  var cache = CacheService.getScriptCache(), kats = {}, skalen = {};
  try { kats = JSON.parse(cache.get('TUYA_KATS') || '{}'); skalen = JSON.parse(cache.get('TUYA_SPEZ') || '{}'); } catch (e) {}
  var kat = kats[id];
  if (!kat) kat = String((tuya_('GET', '/v1.0/devices/' + id, null) || {}).category || '');
  var erlaubt = BEFEHLE_[kat] || [];
  if (erlaubt.indexOf(code) === -1) return 'Das lässt sich bei diesem Gerät nicht aus Heimklima steuern.';
  var spez = skalen[id] && skalen[id][code] ? skalen[id] : spezLesen_(id);
  var s = spez[code];
  if (!s || !s.schreib) return 'Das Gerät kennt diese Einstellung nicht.';
  if (s.typ === 'Boolean') {
    if (typeof wert !== 'boolean') return 'Ungültiger Wert';
  } else if (s.typ === 'Integer') {
    wert = Math.round(Number(wert));
    if (!isFinite(wert) || (s.min != null && wert < s.min) || (s.max != null && wert > s.max)) return 'Wert außerhalb des erlaubten Bereichs';
  } else if (s.typ === 'Enum') {
    wert = String(wert);
    if (!s.range || s.range.indexOf(wert) === -1) return 'Diesen Modus kennt das Gerät nicht.';
  } else return 'Diese Einstellung wird nicht unterstützt.';
  tuya_('POST', '/v1.0/devices/' + id + '/commands', { commands: [{ code: code, value: wert }] });
  geraeteVerwerfen_();
  return '';
}

function befehl_(p) {
  var fehler = befehlAusfuehren_(String(p.id || ''), String(p.code || ''), p.wert);
  return out_(fehler ? { ok: false, error: fehler } : { ok: true });
}

/* ---------- Abwesend ----------
   Stellt alle erreichbaren Thermostate auf 16 °C und merkt sich vorher deren
   Soll-Werte (im Script, damit „Zurück“ auch von einem anderen Gerät oder per
   Schnellzugriff klappt). Hat jemand in der Zwischenzeit von Hand verstellt,
   überschreibt „Zurück“ das wieder mit dem gemerkten Wert. */
var ABWESEND_GRAD_ = 16;
function abwesendStand_() {
  var props = PropertiesService.getScriptProperties(), alt = {};
  try { alt = JSON.parse(props.getProperty('ABWESEND_ALT') || '{}'); } catch (e) {}
  return { an: props.getProperty('ABWESEND_AN') === '1', seit: Number(props.getProperty('ABWESEND_SEIT') || 0), anzahl: Object.keys(alt).length, grad: ABWESEND_GRAD_,
           grund: props.getProperty('ABWESEND_GRUND') === 'homeoffice' ? 'homeoffice' : 'abwesend' };
}
function abwesend_(p) {
  var props = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var an = p.an === true, fehler = [];
    if (an) {
      if (props.getProperty('ABWESEND_AN') === '1') { props.setProperty('ABWESEND_GRUND', p.grund === 'homeoffice' ? 'homeoffice' : 'abwesend'); return out_({ ok: true, abwesend: abwesendStand_() }); }
      var d = geraete_(), alt = {};
      for (var i = 0; i < d.geraete.length; i++) {
        var g = d.geraete[i];
        if ((g.kat !== 'wkf' && g.kat !== 'wk') || !g.online) continue;
        var w = werte_(g), s = (g.skalen || {}).temp_set;
        if (!('temp_set' in w.st) || !s) continue;
        var f = Math.pow(10, Number(s.scale) || 0), ziel = Math.round(ABWESEND_GRAD_ * f);
        if (s.min != null) ziel = Math.max(ziel, s.min);
        if (s.max != null) ziel = Math.min(ziel, s.max);
        try { var x = befehlAusfuehren_(g.id, 'temp_set', ziel); if (x) fehler.push(g.name + ': ' + x); else alt[g.id] = Number(w.st.temp_set); }
        catch (e) { fehler.push(g.name + ': ' + String(e.message || e)); }
      }
      /* Homeoffice heizt wie „niemand da“ (das Büro hat keine Heizung) – technisch wie Abwesend, nur anders benannt */
      props.setProperties({ ABWESEND_ALT: JSON.stringify(alt), ABWESEND_AN: '1', ABWESEND_SEIT: String(Date.now()), ABWESEND_GRUND: p.grund === 'homeoffice' ? 'homeoffice' : 'abwesend' });
    } else {
      var merk = {}; try { merk = JSON.parse(props.getProperty('ABWESEND_ALT') || '{}'); } catch (e2) {}
      var offen = {};
      for (var id in merk) {
        try { var y = befehlAusfuehren_(id, 'temp_set', merk[id]); if (y) { fehler.push(y); offen[id] = merk[id]; } }
        catch (e3) { fehler.push(String(e3.message || e3)); offen[id] = merk[id]; }
      }
      /* Was nicht zurückgestellt werden konnte (Gerät offline …), bleibt gemerkt für den nächsten Versuch */
      if (Object.keys(offen).length) props.setProperty('ABWESEND_ALT', JSON.stringify(offen));
      else { props.deleteProperty('ABWESEND_ALT'); props.setProperty('ABWESEND_AN', '0'); props.deleteProperty('ABWESEND_SEIT'); props.deleteProperty('ABWESEND_GRUND'); }
    }
    return out_({ ok: true, abwesend: abwesendStand_(), fehler: fehler.slice(0, 10) });
  } finally { lock.releaseLock(); }
}

/* ---------- Automationen der Tuya-App ----------
   Nur auflisten und ein-/ausschalten. Was sie tun, bleibt in der Tuya-App. */
function heimId_() {
  var heim = CacheService.getScriptCache().get('TUYA_HEIM') || '';
  if (!heim) { geraete_(); heim = CacheService.getScriptCache().get('TUYA_HEIM') || ''; }
  if (!heim) throw new Error('Kein Zuhause in der Tuya-App gefunden.');
  return heim;
}
function automationen_() {
  var heim = heimId_();
  var liste = tuya_('GET', '/v1.0/homes/' + heim + '/automations', null) || [];
  var aus = (Array.isArray(liste) ? liste : []).slice(0, 50).map(function (a) {
    return { id: String(a.automation_id || a.id || ''), name: String(a.name || 'Automation').slice(0, 60), an: a.enabled !== false };
  }).filter(function (a) { return /^[A-Za-z0-9]{1,40}$/.test(a.id); });
  CacheService.getScriptCache().put('TUYA_AUTOS', JSON.stringify(aus.map(function (a) { return a.id; })), 21600);
  return out_({ ok: true, automationen: aus });
}
function automation_(p) {
  var id = String(p.id || ''), bekannt = [];
  try { bekannt = JSON.parse(CacheService.getScriptCache().get('TUYA_AUTOS') || '[]'); } catch (e) {}
  if (bekannt.indexOf(id) === -1) return out_({ ok: false, error: 'Automation unbekannt – bitte zuerst aktualisieren.' });
  tuya_('PUT', '/v1.0/homes/' + heimId_() + '/automations/' + id + '/actions/' + (p.an === true ? 'enable' : 'disable'), null);
  return out_({ ok: true });
}

/* ---------- Geräteprotokoll ----------
   Zustandswechsel der letzten 24 Stunden, wie Tuya sie speichert. Wie weit Tuya
   zurück speichert, hängt vom Tarif des Cloud-Projekts ab. */
function protokoll_(p) {
  var id = String(p.id || ''), kats = {};
  try { kats = JSON.parse(CacheService.getScriptCache().get('TUYA_KATS') || '{}'); } catch (e) {}
  if (!/^[A-Za-z0-9]{6,40}$/.test(id) || !kats[id]) return out_({ ok: false, error: 'Unbekanntes Gerät – bitte zuerst aktualisieren.' });
  var bis = Date.now(), von = bis - 24 * 3600000;
  var r = tuya_('GET', '/v1.0/devices/' + id + '/logs?type=7&start_time=' + von + '&end_time=' + bis + '&size=100', null) || {};
  var logs = (r.logs || []).slice(0, 100).map(function (l) {
    return { code: String(l.code || ''), wert: typeof l.value === 'object' ? JSON.stringify(l.value) : String(l.value), zeit: Number(l.event_time) || 0 };
  });
  return out_({ ok: true, eintraege: logs });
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
  geraeteVerwerfen_();
  return out_({ ok: true });
}

/* ---------- Wächter: Verlauf, Statistik, Warnungen ----------
   Ein einziger Zeit-Auslöser ruft alle 5 Minuten waechter() auf – auch wenn die
   App auf keinem Gerät offen ist. Ein Abruf bei Tuya bedient alles:
   Temperaturverlauf (je Raum ein Wert pro 10 Minuten, 3 Tage, Format
   { Raum: [[Zehnminuten-Nummer, °C], …] }), Heizdauer und Lüften (14 Tage),
   Telegram-Warnungen (offenes Fenster, offline, Batterie) und die Morgen-Nachricht.
   Was davon läuft, steht in SAMMELN_AN, PUSH_AN und MORGEN_AN; der Auslöser
   existiert, solange eins davon an ist. */

/* Messwerte eines Geräts umrechnen. Die Skala sagt, durch wie viel geteilt wird
   (215 mit Skala 1 = 21,5 °C); fehlt sie, gelten Temperaturen über 60 als Zehntel. */
/* Umrechnung und Raumwerte kommen aus gemeinsam.js (wird beim Kopieren angehängt),
   damit App und Script garantiert gleich rechnen. Diese Hüllen halten nur die
   bisherigen Namen im Script. */
function werte_(g) {
  var st = hkStatus(g);
  return { st: st, zahl: function (c, grenze) { return hkZahl(g, st, c, grenze); }, therm: hkThermostat(g) };
}

/* Raumtemperatur wie in der App: bevorzugt vom Sensor, weil der Fühler im
   Thermostat direkt am warmen Heizkörper sitzt; sonst vom Thermostat. */
function raumTemperaturen_(d) {
  var rw = hkRaumWerte(d.geraete), aus = {};
  for (var r in rw) if (rw[r].temp !== null) aus[r] = rw[r].temp;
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

/* Verlauf: die letzten 3 Tage im 10-Minuten-Raster, ältere Werte bis 30 Tage als
   Stundenmittel. Fein über 30 Tage würde die Script-Eigenschaften (500 KB
   insgesamt) sprengen; für einen Monatsverlauf reicht eine Stunde Auflösung. */
function verdichten_(liste, jetzt) {
  var fein = jetzt - 3 * 144, grob = jetzt - 30 * 144, std = {}, aus = [];
  for (var i = 0; i < liste.length; i++) {
    var p = liste[i]; if (!p || p[0] <= grob) continue;
    if (p[0] > fein) { aus.push(p); continue; }
    var b = Math.floor(p[0] / 6) * 6; (std[b] = std[b] || []).push(p[1]);
  }
  var alt = Object.keys(std).map(Number).sort(function (x, y) { return x - y; }).map(function (b) {
    var w = std[b]; return [b, Math.round(w.reduce(function (s, x) { return s + x; }, 0) / w.length * 10) / 10];
  });
  return alt.concat(aus);
}
function verlaufEintragen_(d) {
  var temps = raumTemperaturen_(d);
  var jetzt = Math.floor(Date.now() / 600000);
  var v = verlaufLesen_(), aus = {};
  for (var raum in v) {
    var a = verdichten_(v[raum] || [], jetzt);
    if (a.length) aus[raum] = a;
  }
  for (var r in temps) {
    var name = String(r).slice(0, 40), t = Math.round(temps[r] * 10) / 10;
    var liste = aus[name] || [];
    /* Zwei Läufe im selben 10-Minuten-Feld: der spätere Wert gilt */
    if (liste.length && liste[liste.length - 1][0] === jetzt) liste[liste.length - 1][1] = t; else liste.push([jetzt, t]);
    aus[name] = liste;
  }
  verlaufSchreiben_(aus);
}

/* ---------- Präsenz und „niemand da“ ----------
   Merkt sich, wann ein Präsenz- oder Bewegungsmelder zuletzt jemanden gesehen hat.
   Läuft seit 2 Stunden die Heizung, ohne dass jemand da war, schlägt Telegram
   „Abwesend“ vor – einmal je Abwesenheit, nicht nachts (22–7 Uhr), weil der
   Sensor im Wohnzimmer Schlafende im Schlafzimmer nicht sieht. */
var NIEMAND_STD_ = 2;
function praesenzMerken_(d) {
  var props = PropertiesService.getScriptProperties(), sensor = false, da = false;
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], st = werte_(g).st;
    if ('presence_state' in st) { sensor = true; if (st.presence_state === 'presence' || st.presence_state === true) da = true; }
    if ('pir' in st) { sensor = true; if (st.pir === 'pir') da = true; }
  }
  if (da) props.setProperty('PRAESENZ_ZULETZT', String(Date.now()));
  return { sensor: sensor, da: da, zuletzt: Number(props.getProperty('PRAESENZ_ZULETZT') || 0) };
}
function niemandPruefen_(praes, lage) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now();
  if (!praes.sensor || !praes.zuletzt || praes.da || props.getProperty('ABWESEND_AN') === '1') return;
  var stunde = Number(Utilities.formatDate(new Date(jetzt), TZ_, 'H'));
  if (stunde >= 22 || stunde < 7) return;
  var raeume = Object.keys(lage.heizt);
  if (!raeume.length || jetzt - praes.zuletzt < NIEMAND_STD_ * 3600000) return;
  if (props.getProperty('NIEMAND_GEMELDET') === String(praes.zuletzt)) return;
  var r = tgSenden_('Heimklima', 'Seit ' + Math.floor((jetzt - praes.zuletzt) / 3600000) + ' Stunden war niemand zu Hause, die Heizung läuft aber (' + raeume.sort().join(', ') + '). In Heimklima „Abwesend“ einschalten?');
  if (!r.ok) throw new Error(r.error);
  props.setProperty('NIEMAND_GEMELDET', String(praes.zuletzt));
}

/* ---------- Frostwarnung ----------
   Fällt ein Raum unter 14 °C (z. B. Fenster offen im Urlaub), kommt eine
   Nachricht – je Raum höchstens eine am Tag. */
var FROST_GRAD_ = 14;
function frostPruefen_(d) {
  var props = PropertiesService.getScriptProperties(), heute = tag_(Date.now());
  var stand = {}; try { stand = JSON.parse(props.getProperty('FROST_STAND') || '{}'); } catch (e) {}
  var temps = raumTemperaturen_(d), neu = {}, meldungen = [];
  for (var r in temps) {
    if (temps[r] >= FROST_GRAD_) continue;
    if (stand[r] === heute) { neu[r] = heute; continue; }
    meldungen.push('Frostgefahr: ' + r + ' hat nur noch ' + komma_(temps[r]) + ' °C.'); neu[r] = heute;
  }
  if (meldungen.length) { var res = tgSenden_('Heimklima', meldungen.join('\n')); if (!res.ok) throw new Error(res.error); }
  props.setProperty('FROST_STAND', JSON.stringify(neu));
}

/* ---------- Heizplan ----------
   Die Tuya-Automationen mit Zeitplan (Bedingung „Zeit“) und ihre Aktionen auf
   Thermostate, damit die App einen lesbaren Wochenplan zeigen kann. Nur lesen.
   loops: 7 Zeichen, Sonntag bis Samstag, „1“ = an diesem Tag. Eine Stunde gecacht. */
function heizplan_(p) {
  var cache = CacheService.getScriptCache();
  if (!p.neu) { var alt = cache.get('TUYA_PLAN'); if (alt) { try { return out_({ ok: true, plan: JSON.parse(alt) }); } catch (e) {} } }
  var heim = heimId_();
  var liste = tuya_('GET', '/v1.0/homes/' + heim + '/automations', null) || [];
  var plan = [];
  (Array.isArray(liste) ? liste : []).slice(0, 40).forEach(function (a) {
    var id = String(a.automation_id || a.id || '');
    if (!/^[A-Za-z0-9]{1,40}$/.test(id)) return;
    var det;
    try { det = tuya_('GET', '/v1.0/homes/' + heim + '/automations/' + id, null) || {}; } catch (e) { return; }
    var zeiten = [], aktionen = [];
    (det.conditions || []).forEach(function (c) {
      var ex = c.expr || (c.display && c.display.expr) || {};
      if (Number(c.entity_type) === 6 && ex.time) zeiten.push({ tage: String(ex.loops || '1111111').slice(0, 7), zeit: String(ex.time).slice(0, 5) });
    });
    (det.actions || []).forEach(function (x) {
      var ep = x.executor_property || {};
      for (var code in ep) if (['temp_set', 'mode', 'switch_led'].indexOf(code) !== -1) aktionen.push({ id: String(x.entity_id || ''), code: code, wert: ep[code] });
    });
    if (zeiten.length || aktionen.length) plan.push({ id: id, name: String(det.name || a.name || '').slice(0, 60), an: det.enabled !== false && a.enabled !== false, zeiten: zeiten.slice(0, 10), aktionen: aktionen.slice(0, 30) });
  });
  var text = JSON.stringify(plan);
  if (text.length < 95000) cache.put('TUYA_PLAN', text, 3600);
  return out_({ ok: true, plan: plan });
}

/* Daten, die größer als ein Eintrag (9 KB) werden können, gestückelt speichern */
function speicherLesen_(name, leer) {
  var props = PropertiesService.getScriptProperties();
  var n = Number(props.getProperty(name + '_N') || 0), text = '';
  for (var i = 0; i < n; i++) text += props.getProperty(name + '_' + i) || '';
  try { return text ? JSON.parse(text) : leer; } catch (e) { return leer; }
}
function speicherSchreiben_(name, obj) {
  var text = JSON.stringify(obj), props = PropertiesService.getScriptProperties();
  var alt = Number(props.getProperty(name + '_N') || 0), neu = {}, n = 0;
  for (var i = 0; i < text.length; i += 8000) neu[name + '_' + (n++)] = text.slice(i, i + 8000);
  neu[name + '_N'] = String(n);
  props.setProperties(neu);
  for (var j = n; j < alt; j++) props.deleteProperty(name + '_' + j);
}
var TZ_ = 'Europe/Berlin';
function tag_(ms) { return Utilities.formatDate(new Date(ms), TZ_, 'yyyy-MM-dd'); }
function komma_(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }

/* Wo heizt es gerade (Soll über Ist), und wie feucht ist es je Raum */
function lage_(d) {
  var rw = hkRaumWerte(d.geraete), heizt = {}, feuchte = {};
  for (var r in rw) {
    if (rw[r].heizt) heizt[r] = rw[r].heizt;
    if (rw[r].feuchte !== null) feuchte[r] = Math.round(rw[r].feuchte);
  }
  return { heizt: heizt, feuchte: feuchte };
}

/* Fenster verfolgen: seit wann offen, ob dabei geheizt wurde, Feuchte beim Öffnen.
   Beim Schließen entsteht ein Lüft-Eintrag (für Statistik und „hat das Lüften
   gereicht?“). Mit Push: eine Nachricht, wenn 5 Minuten offen und die Heizung läuft. */
var FENSTER_MIN_ = 5;
function fensterVerfolgen_(d, lage, pushAn, statAn) {
  var props = PropertiesService.getScriptProperties();
  var stand = {}; try { stand = JSON.parse(props.getProperty('FENSTER_STAND') || '{}'); } catch (e) { stand = {}; }
  var jetzt = Date.now(), neu = {}, meldungen = [], fertig = [], gesehen = {};
  for (var k = 0; k < d.geraete.length; k++) {
    var f = d.geraete[k], wf = werte_(f);
    if (!('doorcontact_state' in wf.st)) continue;
    gesehen[f.id] = f;
    if (wf.st.doorcontact_state !== true) continue;                 // zu
    var alt = stand[f.id] || { seit: jetzt, gemeldet: false, geheizt: false, fVor: lage.feuchte[f.raum] };
    var e = { seit: alt.seit, gemeldet: !!alt.gemeldet, geheizt: !!alt.geheizt, fVor: alt.fVor };
    var h = lage.heizt[f.raum];
    if (h) e.geheizt = true;
    var minuten = Math.floor((jetzt - e.seit) / 60000);
    if (pushAn && !e.gemeldet && h && minuten >= FENSTER_MIN_) {
      meldungen.push('Fenster offen: ' + f.name + (f.raum ? ' im ' + f.raum : '') + ', seit ' + minuten + ' Minuten. Die Heizung läuft dort (Soll ' +
        komma_(h.soll) + ' °C, Ist ' + komma_(h.ist) + ' °C).');
      e.gemeldet = true;
    }
    neu[f.id] = e;
  }
  /* Eben noch offen, jetzt zu: Lüften beendet */
  for (var id in stand) if (!neu[id] && gesehen[id]) {
    var g = gesehen[id], s = stand[id];
    fertig.push({ id: id, name: String(g.name).slice(0, 60), raum: String(g.raum || '').slice(0, 40), von: s.seit, bis: jetzt, geheizt: !!s.geheizt,
                  fVor: s.fVor == null ? null : s.fVor, fNach: lage.feuchte[g.raum] == null ? null : lage.feuchte[g.raum] });
  }
  props.setProperty('FENSTER_STAND', JSON.stringify(neu));
  if (statAn && fertig.length) {
    var grenze = jetzt - 14 * 86400000;
    var liste = speicherLesen_('LUEFTEN', []).filter(function (x) { return x && x.bis > grenze; }).concat(fertig).slice(-800);
    speicherSchreiben_('LUEFTEN', liste);
  }
  if (meldungen.length) {
    var r = tgSenden_('Heimklima', meldungen.join('\n'));
    /* Ging die Nachricht nicht raus, beim nächsten Lauf noch einmal versuchen */
    if (!r.ok) { for (var id2 in neu) if (neu[id2].gemeldet && !(stand[id2] && stand[id2].gemeldet)) neu[id2].gemeldet = false; props.setProperty('FENSTER_STAND', JSON.stringify(neu)); throw new Error(r.error); }
  }
}

/* Heizdauer: Minuten je Raum und Tag, in denen Soll über Ist lag. Gezählt wird
   die Zeit seit dem letzten Lauf (höchstens 10 Minuten), damit ein zusätzlicher
   Lauf nichts doppelt zählt und eine Pause nichts erfindet. */
function heizdauerZaehlen_(lage) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now();
  var letzt = Number(props.getProperty('HEIZ_ZULETZT') || 0);
  var min = letzt ? Math.min(10, Math.max(0, (jetzt - letzt) / 60000)) : 5;
  props.setProperty('HEIZ_ZULETZT', String(jetzt));
  var hd = speicherLesen_('HEIZDAUER', {}), heute = tag_(jetzt);
  var tage = Object.keys(hd).sort();
  while (tage.length > 14) delete hd[tage.shift()];
  var t = hd[heute] || (hd[heute] = {});
  for (var raum in lage.heizt) t[raum] = Math.round(((t[raum] || 0) + min) * 10) / 10;
  speicherSchreiben_('HEIZDAUER', hd);
}

/* Gerätegesundheit: offline seit mindestens 30 Minuten oder Batterie schwach
   (höchstens 20 % bzw. „low“). Je Gerät und Problem höchstens eine Nachricht pro Tag. */
function batterie_(g) {
  var w = werte_(g), st = w.st;
  var codes = ['battery_percentage', 'va_battery', 'battery_value', 'residual_electricity'];
  for (var i = 0; i < codes.length; i++) if (codes[i] in st && isFinite(Number(st[codes[i]]))) {
    var v = Number(st[codes[i]]); return { prozent: v, schwach: v <= 20 };
  }
  if ('battery_state' in st) return { zustand: String(st.battery_state), schwach: String(st.battery_state).toLowerCase() === 'low' };
  return null;
}
function gesundheit_(d, pushAn) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now(), heute = tag_(jetzt);
  var stand = {}; try { stand = JSON.parse(props.getProperty('GESUND_STAND') || '{}'); } catch (e) {}
  var neu = {}, meldungen = [];
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], alt = stand[g.id] || {};
    var e = {};
    if (!g.online) {
      e.offSeit = alt.offSeit || jetzt;
      if (jetzt - e.offSeit >= 30 * 60000 && alt.offGemeldet !== heute) { meldungen.push(g.name + (g.raum ? ' (' + g.raum + ')' : '') + ' ist seit ' + Math.round((jetzt - e.offSeit) / 60000) + ' Minuten offline.'); e.offGemeldet = heute; }
      else if (alt.offGemeldet) e.offGemeldet = alt.offGemeldet;
    }
    var b = batterie_(g);
    if (b && b.schwach) {
      if (alt.battGemeldet !== heute) { meldungen.push('Batterie schwach: ' + g.name + (g.raum ? ' (' + g.raum + ')' : '') + (b.prozent != null ? ', ' + b.prozent + ' %' : '') + '.'); e.battGemeldet = heute; }
      else e.battGemeldet = alt.battGemeldet;
    }
    if (Object.keys(e).length) neu[g.id] = e;
  }
  if (pushAn && meldungen.length) {
    var r = tgSenden_('Heimklima', meldungen.join('\n'));
    if (!r.ok) throw new Error(r.error);                              // Stand nicht speichern: nächster Lauf versucht es wieder
  }
  if (!pushAn) for (var id in neu) { delete neu[id].offGemeldet; delete neu[id].battGemeldet; }
  props.setProperty('GESUND_STAND', JSON.stringify(neu));
}

/* Morgen-Nachricht: einmal am Tag ab 7:00 Uhr (deutsche Zeit, unabhängig von der
   Zeitzone des Script-Projekts). Kommt der Lauf um 7 Uhr nicht durch, holt ein
   späterer bis 9 Uhr sie nach. */
var MORGEN_STUNDE_ = 7;
function morgen_(d, lage) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now();
  var heute = tag_(jetzt), stunde = Number(Utilities.formatDate(new Date(jetzt), TZ_, 'H'));
  if (stunde < MORGEN_STUNDE_ || stunde >= MORGEN_STUNDE_ + 2 || props.getProperty('MORGEN_TAG') === heute) return;
  var z = ['Guten Morgen!'];
  /* Nachtwerte (0–7 Uhr) aus dem Verlauf; ohne Verlauf die aktuellen Temperaturen */
  var v = verlaufLesen_(), nacht = [];
  for (var raum in v) {
    var w = (v[raum] || []).filter(function (p) { var ms = p[0] * 600000; return tag_(ms) === heute && Number(Utilities.formatDate(new Date(ms), TZ_, 'H')) < MORGEN_STUNDE_; }).map(function (p) { return p[1]; });
    if (w.length) nacht.push(raum + ' ' + komma_(Math.min.apply(null, w)) + '–' + komma_(Math.max.apply(null, w)) + ' °C');
  }
  if (nacht.length) z.push('Heute Nacht: ' + nacht.sort().join(', ') + '.');
  else {
    var temps = raumTemperaturen_(d), jetztListe = [];
    for (var r in temps) jetztListe.push(r + ' ' + komma_(temps[r]) + ' °C');
    if (jetztListe.length) z.push('Gerade: ' + jetztListe.sort().join(', ') + '.');
  }
  var offen = [], schwach = [], aus = [], feucht = [];
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], wg = werte_(g);
    if (wg.st.doorcontact_state === true) offen.push(g.name);
    var b = batterie_(g); if (b && b.schwach) schwach.push(g.name);
    if (!g.online) aus.push(g.name);
  }
  for (var fr in lage.feuchte) if (lage.feuchte[fr] > 60) feucht.push(fr + ' ' + lage.feuchte[fr] + ' %');
  z.push(offen.length ? 'Offen: ' + offen.join(', ') + '.' : 'Alle Fenster sind zu.');
  if (feucht.length) z.push('Hohe Luftfeuchte, lüften: ' + feucht.join(', ') + '.');
  if (schwach.length) z.push('Batterie schwach: ' + schwach.join(', ') + '.');
  if (aus.length) z.push('Offline: ' + aus.join(', ') + '.');
  if (props.getProperty('ABWESEND_AN') === '1') z.push((props.getProperty('ABWESEND_GRUND') === 'homeoffice' ? 'Homeoffice' : 'Abwesend') + ' ist eingeschaltet (' + ABWESEND_GRAD_ + ' °C).');
  var res = tgSenden_('Heimklima', z.slice(1).join('\n') ? z[0] + '\n' + z.slice(1).join('\n') : z[0]);
  if (!res.ok) throw new Error(res.error);
  props.setProperty('MORGEN_TAG', heute);
}

/* Wird vom Zeit-Auslöser gerufen. Fehler (z. B. Tuya kurz nicht erreichbar)
   werden nur gemerkt – der nächste Lauf versucht es einfach wieder. */
function waechter() {
  var props = PropertiesService.getScriptProperties();
  var sammelnAn = props.getProperty('SAMMELN_AN') === '1', pushAn = props.getProperty('PUSH_AN') === '1', morgenAn = props.getProperty('MORGEN_AN') === '1';
  if (!sammelnAn && !pushAn && !morgenAn) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  var merke = function (schluessel, fn) {
    try { fn(); props.deleteProperty(schluessel); } catch (e) { props.setProperty(schluessel, String(e && e.message || e).slice(0, 300)); }
  };
  try {
    var d = geraeteGecacht_(true), lage = lage_(d);
    if (sammelnAn) merke('SAMMELN_FEHLER', function () { verlaufEintragen_(d); heizdauerZaehlen_(lage); props.setProperty('SAMMELN_ZULETZT', String(Date.now())); });
    var praes = praesenzMerken_(d);
    merke(pushAn ? 'PUSH_FEHLER' : 'SAMMELN_FEHLER', function () {
      fensterVerfolgen_(d, lage, pushAn, sammelnAn); gesundheit_(d, pushAn);
      if (pushAn) { niemandPruefen_(praes, lage); frostPruefen_(d); props.setProperty('PUSH_ZULETZT', String(Date.now())); }
    });
    if (morgenAn) merke('MORGEN_FEHLER', function () { morgen_(d, lage); });
  } catch (e) {
    var t = String(e && e.message || e).slice(0, 300);
    if (sammelnAn) props.setProperty('SAMMELN_FEHLER', t);
    if (pushAn) props.setProperty('PUSH_FEHLER', t);
    if (morgenAn) props.setProperty('MORGEN_FEHLER', t);
  } finally { lock.releaseLock(); }
}
/* Ältere Fassung hieß sammeln() – ein noch vorhandener Auslöser darauf läuft so weiter */
function sammeln() { waechter(); }

/* Genau ein Auslöser für waechter(), solange Verlauf, Push oder Morgen-Nachricht
   an ist. Alte Auslöser (sammeln) und doppelte werden entfernt. */
function ausloeserRichten_() {
  var props = PropertiesService.getScriptProperties();
  var noetig = props.getProperty('SAMMELN_AN') === '1' || props.getProperty('PUSH_AN') === '1' || props.getProperty('MORGEN_AN') === '1';
  var da = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'sammeln' || (f === 'waechter' && (!noetig || da++ > 0))) ScriptApp.deleteTrigger(t);
  });
  if (noetig && !da) ScriptApp.newTrigger('waechter').timeBased().everyMinutes(5).create();
}

function statistik_() {
  return out_({ ok: true, heute: tag_(Date.now()), heizdauer: speicherLesen_('HEIZDAUER', {}), lueften: speicherLesen_('LUEFTEN', []) });
}

/* Wer noch den Auslöser der Vorversion hat, gilt als „Verlauf an“ */
function sammelnStand_() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SAMMELN_AN') && ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sammeln'; })) {
    props.setProperty('SAMMELN_AN', '1'); ausloeserRichten_();
  }
  return { an: props.getProperty('SAMMELN_AN') === '1', zuletzt: Number(props.getProperty('SAMMELN_ZULETZT') || 0), fehler: props.getProperty('SAMMELN_FEHLER') || '' };
}
function sammelnAn_() {
  PropertiesService.getScriptProperties().setProperty('SAMMELN_AN', '1');
  ausloeserRichten_(); waechter();
  return out_({ ok: true, sammeln: sammelnStand_() });
}
function sammelnAus_() {
  PropertiesService.getScriptProperties().setProperty('SAMMELN_AN', '0');
  ausloeserRichten_();
  return out_({ ok: true, sammeln: sammelnStand_() });
}

/* ---------- Telegram ----------
   Bot-Schlüssel und Chat stehen nur in den Script-Eigenschaften (TG_TOKEN,
   TG_CHAT). Die App schickt den Schlüssel einmal zum Speichern und bekommt ihn
   nie zurück – nur den Namen des Bots und des Chats. */
function tgApi_(methode, nutzlast) {
  var tok = PropertiesService.getScriptProperties().getProperty('TG_TOKEN') || '';
  if (!tok) throw new Error('Kein Telegram-Bot hinterlegt.');
  var opt = { method: nutzlast ? 'post' : 'get', muteHttpExceptions: true };
  if (nutzlast) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(nutzlast); }
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/' + methode, opt);
  var d = {}; try { d = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  return d;
}
function tgSenden_(titel, text) {
  var chat = PropertiesService.getScriptProperties().getProperty('TG_CHAT') || '';
  if (!chat) return { ok: false, error: 'Kein Telegram-Chat verbunden.' };
  var d = tgApi_('sendMessage', { chat_id: chat, text: titel + '\n' + text });
  return d.ok ? { ok: true } : { ok: false, error: 'Telegram: ' + (d.description || 'Nachricht ging nicht raus') };
}
function tgStand_() {
  var props = PropertiesService.getScriptProperties();
  return { hinterlegt: !!props.getProperty('TG_TOKEN'), bot: props.getProperty('TG_BOT') || '', chat: !!props.getProperty('TG_CHAT'),
           chatName: props.getProperty('TG_CHATNAME') || '', an: props.getProperty('PUSH_AN') === '1',
           zuletzt: Number(props.getProperty('PUSH_ZULETZT') || 0), fehler: props.getProperty('PUSH_FEHLER') || '',
           morgen: props.getProperty('MORGEN_AN') === '1', morgenFehler: props.getProperty('MORGEN_FEHLER') || '' };
}
/* Neuer Bot-Schlüssel: erst bei Telegram prüfen, dann speichern. Ein falscher
   ersetzt den alten nicht. */
function tgZugang_(p) {
  var tok = String(p.token || '').trim();
  if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(tok)) return out_({ ok: false, error: 'Der Bot-Schlüssel sieht nicht richtig aus (Zahlen, Doppelpunkt, Buchstaben – so wie ihn BotFather schickt).' });
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/getMe', { muteHttpExceptions: true });
  var d = {}; try { d = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (!d.ok || !d.result) return out_({ ok: false, error: 'Telegram kennt diesen Bot-Schlüssel nicht.' });
  var props = PropertiesService.getScriptProperties();
  props.setProperties({ TG_TOKEN: tok, TG_BOT: String(d.result.username || d.result.first_name || '').slice(0, 60) });
  props.deleteProperty('TG_CHAT'); props.deleteProperty('TG_CHATNAME');
  tgChatSuchen_();
  return out_({ ok: true, telegram: tgStand_() });
}
/* Die Chat-Nummer kennt der Bot erst, wenn man ihm geschrieben hat. Genommen wird
   der letzte private Chat – Gruppen nicht, damit keine Warnung woanders landet. */
function tgChatSuchen_() {
  var d = tgApi_('getUpdates');
  var u = d && d.ok ? (d.result || []) : [];
  for (var i = u.length - 1; i >= 0; i--) {
    var m = u[i].message || u[i].edited_message;
    if (m && m.chat && m.chat.type === 'private' && m.chat.id) {
      var props = PropertiesService.getScriptProperties();
      props.setProperties({ TG_CHAT: String(m.chat.id), TG_CHATNAME: String(m.chat.first_name || m.chat.username || 'privater Chat').slice(0, 60) });
      return true;
    }
  }
  return false;
}
function tgChat_() {
  if (!tgChatSuchen_()) return out_({ ok: false, error: 'Der Bot hat noch keine Nachricht von dir. Schick ihm in Telegram „/start“ und versuch es dann noch einmal.' });
  return out_({ ok: true, telegram: tgStand_() });
}
function tgTest_() {
  var r = tgSenden_('Heimklima', 'Testnachricht: Die Warnung bei offenem Fenster kommt hier an.');
  return out_(r.ok ? { ok: true, telegram: tgStand_() } : r);
}
function tgLoeschen_() {
  var props = PropertiesService.getScriptProperties();
  ['TG_TOKEN', 'TG_BOT', 'TG_CHAT', 'TG_CHATNAME', 'FENSTER_STAND'].forEach(function (k) { props.deleteProperty(k); });
  props.setProperty('PUSH_AN', '0'); props.setProperty('MORGEN_AN', '0'); ausloeserRichten_();
  return out_({ ok: true, telegram: tgStand_() });
}
function morgenSchalten_(an) {
  var props = PropertiesService.getScriptProperties();
  if (an && !props.getProperty('TG_CHAT')) return out_({ ok: false, error: 'Erst den Telegram-Bot einrichten und den Chat verbinden.' });
  props.setProperty('MORGEN_AN', an ? '1' : '0');
  if (!an) props.deleteProperty('MORGEN_FEHLER');
  ausloeserRichten_();
  return out_({ ok: true, telegram: tgStand_() });
}
function pushSchalten_(an) {
  var props = PropertiesService.getScriptProperties();
  if (an && !props.getProperty('TG_CHAT')) return out_({ ok: false, error: 'Erst den Telegram-Bot einrichten und den Chat verbinden.' });
  props.setProperty('PUSH_AN', an ? '1' : '0');
  if (!an) props.deleteProperty('FENSTER_STAND');
  ausloeserRichten_();
  return out_({ ok: true, telegram: tgStand_() });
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
