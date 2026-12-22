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

var VERSION_ = '2026.12.22-2';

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
    case 'geraete':       var gd = geraeteGecacht_(p.frisch === true); gd.abwesend = abwesendStand_(); gd.praesenz = praesenzMerken_(gd);
                          gd.aussen = wetter_(); gd.schimmel = schimmelFuerApp_(); return out_(gd);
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
    case 'klima':         return out_({ ok: true, klima: klimaStand_() });
    case 'wetterort':     return wetterOrtSetzen_(p);
    case 'schimmelgrenze': return schimmelGrenzeSetzen_(p);
    case 'warnwerte': return warnWerteSetzen_(p);
    case 'zustand':       return zustand_();
    case 'tuyaablauf':    return tuyaAblauf_(p);
    case 'berichtan':     return berichtSchalten_(true);
    case 'berichtaus':    return berichtSchalten_(false);
    case 'gradtage':      return gradtage_(p);
    case 'fensterautos':  return fensterAutos_();
    case 'fensterauto':   return fensterAuto_(p);
    case 'fensterregel':  return fensterRegelSchalten_(p.an === true);
    case 'rueckkehr':     return rueckkehr_(p);
    case 'berichtjetzt':  var br = tgSenden_('Heimklima', wochenbericht_(Date.now())); return out_(br.ok ? { ok: true } : br);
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
  if (code === 'temp_set') sollMerken_(id, wert);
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
           grund: props.getProperty('ABWESEND_GRUND') === 'homeoffice' ? 'homeoffice' : 'abwesend', bis: Number(props.getProperty('ABWESEND_BIS') || 0),
           vorheizen: VORHEIZ_STD_ };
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
      else { props.deleteProperty('ABWESEND_ALT'); props.setProperty('ABWESEND_AN', '0'); props.deleteProperty('ABWESEND_SEIT'); props.deleteProperty('ABWESEND_GRUND'); props.deleteProperty('ABWESEND_BIS'); }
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
/* „Draußen“ läuft im Verlauf wie ein Raum mit, so steht die Außentemperatur
   im Raumvergleich und im Wochenbericht zur Verfügung. */
function verlaufEintragen_(d) {
  var temps = raumTemperaturen_(d);
  var w = wetter_(); if (w && !('Draußen' in temps)) temps['Draußen'] = w.temp;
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
  if (stunde >= 22 || stunde < 8) return;                            // nachts schlaft ihr: 22 bis 8 Uhr nichts melden
  var raeume = Object.keys(lage.heizt);
  if (!raeume.length || jetzt - praes.zuletzt < NIEMAND_STD_ * 3600000) return;
  if (props.getProperty('NIEMAND_GEMELDET') === String(praes.zuletzt)) return;
  var r = tgSenden_('Heimklima', 'Seit ' + Math.floor((jetzt - praes.zuletzt) / 3600000) + ' Stunden war niemand zu Hause, die Heizung läuft aber (' + raeume.sort().join(', ') + '). In Heimklima „Abwesend“ einschalten?');
  if (!r.ok) throw new Error(r.error);
  props.setProperty('NIEMAND_GEMELDET', String(praes.zuletzt));
}

/* ---------- Warnwerte ----------
   Kälte- und Feuchte-Warnung melden erst, wenn der Wert eine Weile am Stück
   über- bzw. unterschritten ist – kurzes Lüften oder Duschen soll nicht gleich
   eine Nachricht auslösen. Grenze und Dauer stellt Christopher in der App ein. */
var WARN_VORGABE_ = { feuchteMin: 30, kaelte: 15, kaelteMin: 30 };
function warnWerte_() {
  var w = {}; try { w = JSON.parse(PropertiesService.getScriptProperties().getProperty('WARN_WERTE') || '{}') || {}; } catch (e) {}
  var o = {};
  o.feuchteMin = minutenOk_(w.feuchteMin) ? Number(w.feuchteMin) : WARN_VORGABE_.feuchteMin;
  o.kaelteMin = minutenOk_(w.kaelteMin) ? Number(w.kaelteMin) : WARN_VORGABE_.kaelteMin;
  o.kaelte = isFinite(w.kaelte) && w.kaelte >= 10 && w.kaelte <= 20 ? Number(w.kaelte) : WARN_VORGABE_.kaelte;
  return o;
}
function minutenOk_(m) { return typeof m === 'number' && isFinite(m) && m >= 10 && m <= 360 && m % 5 === 0; }
function warnWerteSetzen_(p) {
  var w = warnWerte_();
  if (p.feuchteMin !== undefined) { if (!minutenOk_(Number(p.feuchteMin))) return out_({ ok: false, error: 'Die Dauer muss zwischen 10 und 360 Minuten liegen.' }); w.feuchteMin = Number(p.feuchteMin); }
  if (p.kaelteMin !== undefined) { if (!minutenOk_(Number(p.kaelteMin))) return out_({ ok: false, error: 'Die Dauer muss zwischen 10 und 360 Minuten liegen.' }); w.kaelteMin = Number(p.kaelteMin); }
  if (p.kaelte !== undefined) {
    var k = Math.round(Number(p.kaelte) * 2) / 2;
    if (!isFinite(k) || k < 10 || k > 20) return out_({ ok: false, error: 'Die Kältegrenze muss zwischen 10 und 20 °C liegen.' });
    w.kaelte = k;
  }
  PropertiesService.getScriptProperties().setProperty('WARN_WERTE', JSON.stringify(w));
  return out_({ ok: true, klima: klimaStand_() });
}
/* „30 Minuten“, „2 Stunden“, „1:30 Stunden“ für Nachrichten */
function dauerText_(ms) {
  var min = Math.floor(ms / 60000);
  if (min < 60) return min + ' Minuten';
  var st = Math.floor(min / 60), r = min % 60;
  return r < 5 ? st + (st === 1 ? ' Stunde' : ' Stunden') : st + ':' + (r < 10 ? '0' : '') + r + ' Stunden';
}

/* ---------- Kältewarnung ----------
   Liegt ein Raum länger als die eingestellte Dauer (Vorgabe 30 Minuten) unter
   der Grenze (Vorgabe 15 °C), kommt eine Nachricht – je Raum höchstens eine am
   Tag. Ersetzt die frühere Frostwarnung (14 °C sofort) und kommt wie sie auch
   bei /stumm durch, weil ein auskühlender Raum (Fenster offen im Urlaub) zählt. */
function kaeltePruefen_(d) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now(), heute = tag_(jetzt), w = warnWerte_();
  var stand = {}; try { stand = JSON.parse(props.getProperty('KAELTE_STAND') || '{}') || {}; } catch (e) {}
  var temps = raumTemperaturen_(d), neu = {}, meldungen = [];
  for (var r in temps) {
    if (temps[r] >= w.kaelte) continue;
    var alt = stand[r] || {}, e = { seit: Number(alt.seit) || jetzt };
    if (alt.gemeldet) e.gemeldet = alt.gemeldet;
    if (jetzt - e.seit >= w.kaelteMin * 60000 && e.gemeldet !== heute) {
      meldungen.push('Zu kalt im ' + r + ': seit ' + dauerText_(jetzt - e.seit) + ' unter ' + komma_(w.kaelte) + ' °C (jetzt ' + komma_(temps[r]) + ' °C). Fenster offen oder Heizung aus?');
      e.gemeldet = heute;
    }
    neu[r] = e;
  }
  if (meldungen.length) { var res = tgSenden_('Heimklima', meldungen.join('\n')); if (!res.ok) throw new Error(res.error); }
  props.setProperty('KAELTE_STAND', JSON.stringify(neu));
  props.deleteProperty('FROST_STAND');                                 // Stand der alten Frostwarnung, wird nicht mehr gebraucht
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
    if (pushAn && !e.gemeldet && h && minuten >= FENSTER_MIN_ && !(lage.geregelt || {})[f.raum]) {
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
  /* Nachts (22–6 Uhr) extra zählen, für den Vorschlag „Nachtabsenkung“. Eine Nacht
     gehört zum Abend, an dem sie beginnt. */
  var stunde = Number(Utilities.formatDate(new Date(jetzt), TZ_, 'H'));
  if (stunde >= 22 || stunde < 6) {
    var hn = speicherLesen_('HEIZNACHT', {}), nacht = stunde < 6 ? tag_(jetzt - 6 * 3600000) : heute;
    var nt = Object.keys(hn).sort(); while (nt.length > 14) delete hn[nt.shift()];
    var n = hn[nacht] || (hn[nacht] = {});
    for (var r2 in lage.heizt) n[r2] = Math.round(((n[r2] || 0) + min) * 10) / 10;
    if (!Object.keys(n).length) n['-'] = 0;                            // Nacht ohne Heizen trotzdem zählen
    speicherSchreiben_('HEIZNACHT', hn);
  }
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
  var neu = {}, meldungen = [], offlineNeu = [];
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], alt = stand[g.id] || {};
    var e = {};
    if (!g.online) {
      if (!alt.offSeit) offlineNeu.push(g.id);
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
  zustandMerken_(d, offlineNeu);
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

/* ---------- Außentemperatur ----------
   Von Open-Meteo (kostenlos, ohne Schlüssel, nur für private Nutzung). Kein
   Tuya-Aufruf. Der Ort steht in WETTER_ORT, Vorgabe Freudenberg (57258).
   30 Minuten zwischengespeichert; schlägt der Abruf fehl, gibt es einfach keinen Wert. */
var WETTER_VORGABE_ = { name: 'Freudenberg', lat: 50.8997, lon: 7.8667 };
function wetterOrt_() {
  try { var o = JSON.parse(PropertiesService.getScriptProperties().getProperty('WETTER_ORT') || 'null'); if (o && isFinite(o.lat) && isFinite(o.lon)) return o; } catch (e) {}
  return WETTER_VORGABE_;
}
function wetter_() {
  var cache = CacheService.getScriptCache(), alt = cache.get('WETTER');
  if (alt) { try { return JSON.parse(alt); } catch (e) {} }
  var o = wetterOrt_();
  try {
    var res = UrlFetchApp.fetch('https://api.open-meteo.com/v1/forecast?latitude=' + o.lat + '&longitude=' + o.lon +
      '&current=temperature_2m,relative_humidity_2m&daily=temperature_2m_mean&forecast_days=1&timezone=Europe%2FBerlin', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return null;
    var roh = JSON.parse(res.getContentText() || '{}') || {}, c = roh.current || {};
    var tm = roh.daily && Array.isArray(roh.daily.temperature_2m_mean) ? Number(roh.daily.temperature_2m_mean[0]) : NaN;
    var t = Number(c.temperature_2m), f = Number(c.relative_humidity_2m);
    if (!isFinite(t) || t < -60 || t > 60) return null;
    /* tagesmittel: erwartetes Mittel des heutigen Tages – für „über der Heizgrenze“ */
    var w = { temp: Math.round(t * 10) / 10, feuchte: isFinite(f) ? Math.round(f) : null, tagesmittel: isFinite(tm) ? Math.round(tm * 10) / 10 : null, zeit: Date.now(), ort: String(o.name).slice(0, 60) };
    cache.put('WETTER', JSON.stringify(w), 1800);
    return w;
  } catch (e) { return null; }
}
/* Ort ändern: Name (z. B. „Siegen“) über die Ortssuche von Open-Meteo in Koordinaten umwandeln */
function wetterOrtSetzen_(p) {
  var name = String(p.ort || '').trim().slice(0, 60);
  if (name.length < 2) return out_({ ok: false, error: 'Bitte einen Ort eingeben.' });
  var res = UrlFetchApp.fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&countryCode=DE&name=' + encodeURIComponent(name), { muteHttpExceptions: true });
  var r = {}; try { r = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  var t = r && r.results && r.results[0];
  if (!t || !isFinite(t.latitude) || !isFinite(t.longitude)) return out_({ ok: false, error: 'Diesen Ort kennt die Wettersuche nicht. Bitte den Ortsnamen ohne Postleitzahl eingeben.' });
  var o = { name: String(t.name || name).slice(0, 60) + (t.admin1 ? ' (' + String(t.admin1).slice(0, 40) + ')' : ''), lat: Math.round(t.latitude * 10000) / 10000, lon: Math.round(t.longitude * 10000) / 10000 };
  PropertiesService.getScriptProperties().setProperty('WETTER_ORT', JSON.stringify(o));
  CacheService.getScriptCache().remove('WETTER');
  speicherSchreiben_('GRADTAGE', {});                                 // Gradtage gelten für den alten Ort
  return out_({ ok: true, klima: klimaStand_() });
}

/* ---------- Schimmel ----------
   Liegt die Luftfeuchte eines Raums länger als die eingestellte Dauer (Vorgabe
   30 Minuten, siehe Warnwerte) über der Grenze (Vorgabe 65 %): Hinweis in der
   App und mit Push eine Telegram-Nachricht, je Raum höchstens eine am Tag. */
function schimmelGrenze_() {
  var g = Number(PropertiesService.getScriptProperties().getProperty('SCHIMMEL_GRENZE') || 65);
  return isFinite(g) && g >= 50 && g <= 90 ? g : 65;
}
function schimmelStand_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SCHIMMEL_STAND') || '{}') || {}; } catch (e) { return {}; }
}
function schimmelPruefen_(lage, pushAn) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now(), heute = tag_(jetzt), grenze = schimmelGrenze_();
  var stand = schimmelStand_(), neu = {}, meldungen = [], dauer = warnWerte_().feuchteMin * 60000;
  for (var r in lage.feuchte) {
    if (lage.feuchte[r] < grenze) continue;
    var alt = stand[r] || {}, e = { seit: alt.seit || jetzt };
    if (alt.gemeldet) e.gemeldet = alt.gemeldet;
    if (pushAn && jetzt - e.seit >= dauer && e.gemeldet !== heute) {
      meldungen.push('Zu feucht im ' + r + ': seit ' + dauerText_(jetzt - e.seit) + ' über ' + grenze + ' % Luftfeuchte (jetzt ' + lage.feuchte[r] + ' %). Stoßlüften und den Raum nicht auskühlen lassen.');
      e.gemeldet = heute;
    }
    neu[r] = e;
  }
  if (meldungen.length) { var res = tgSenden_('Heimklima', meldungen.join('\n')); if (!res.ok) throw new Error(res.error); }
  props.setProperty('SCHIMMEL_STAND', JSON.stringify(neu));
}
/* Für die App: Räume, die schon die eingestellte Dauer über der Grenze liegen */
function schimmelFuerApp_() {
  var st = schimmelStand_(), aus = {}, jetzt = Date.now(), dauer = warnWerte_().feuchteMin * 60000;
  for (var r in st) if (st[r] && jetzt - st[r].seit >= dauer) aus[r] = st[r].seit;
  return { grenze: schimmelGrenze_(), raeume: aus };
}
function klimaStand_() {
  var o = wetterOrt_();
  return { ort: o.name, grenze: schimmelGrenze_(), warn: warnWerte_(), aussen: wetter_() };
}
function schimmelGrenzeSetzen_(p) {
  var g = Math.round(Number(p.grenze));
  if (!isFinite(g) || g < 50 || g > 90) return out_({ ok: false, error: 'Die Grenze muss zwischen 50 und 90 % liegen.' });
  PropertiesService.getScriptProperties().setProperty('SCHIMMEL_GRENZE', String(g));
  return out_({ ok: true, klima: klimaStand_() });
}

/* ---------- Gerätezustand ----------
   Batteriestand einmal am Tag je Gerät (60 Tage) für eine grobe Prognose, und
   wann Geräte offline gingen (14 Tage). Klein genug für eine Eigenschaft. */
function zustandMerken_(d, offlineNeu) {
  var jetzt = Date.now(), heute = tag_(jetzt);
  var z = speicherLesen_('ZUSTAND', { batt: {}, off: {} });
  if (!z.batt) z.batt = {}; if (!z.off) z.off = {};
  var bekannt = {};
  for (var i = 0; i < d.geraete.length; i++) {
    var g = d.geraete[i], b = batterie_(g); bekannt[g.id] = true;
    if (!b || b.prozent == null) continue;
    var l = z.batt[g.id] || [], letzt = l[l.length - 1];
    if (letzt && letzt[0] === heute) letzt[1] = Math.min(letzt[1], b.prozent); else l.push([heute, b.prozent]);
    z.batt[g.id] = l.slice(-60);
  }
  var grenze = jetzt - 14 * 86400000;
  offlineNeu.forEach(function (id) { (z.off[id] = z.off[id] || []).push(jetzt); });
  for (var id in z.off) { z.off[id] = z.off[id].filter(function (t) { return t > grenze; }).slice(-50); if (!z.off[id].length || !bekannt[id]) delete z.off[id]; }
  for (var id2 in z.batt) if (!bekannt[id2]) delete z.batt[id2];
  speicherSchreiben_('ZUSTAND', z);
}
/* Prognose: Abfall pro Tag aus erstem und letztem Wert der letzten 60 Tage.
   Erst ab 7 Tagen Abstand und 2 Prozentpunkten Abfall, sonst ist das Raten. */
function battPrognose_(l) {
  if (!l || l.length < 2) return null;
  var a = l[0], b = l[l.length - 1];
  var tage = (new Date(b[0]) - new Date(a[0])) / 86400000;
  if (tage < 7 || a[1] - b[1] < 2) return null;
  return Math.max(0, Math.round(b[1] / ((a[1] - b[1]) / tage)));
}
function zustand_() {
  var z = speicherLesen_('ZUSTAND', { batt: {}, off: {} }), batt = {};
  for (var id in z.batt || {}) { var l = z.batt[id]; batt[id] = { prozent: l[l.length - 1][1], tage: battPrognose_(l) }; }
  var off = {};
  for (var id2 in z.off || {}) off[id2] = { anzahl: z.off[id2].length, zuletzt: z.off[id2][z.off[id2].length - 1] };
  return out_({ ok: true, batterie: batt, offline: off, ablauf: PropertiesService.getScriptProperties().getProperty('TUYA_ABLAUF') || '' });
}
/* Ende des Tuya-Testzeitraums: liefert Tuya nicht über die Schnittstelle, deshalb von Hand */
function tuyaAblauf_(p) {
  var props = PropertiesService.getScriptProperties(), dat = String(p.datum || '');
  if (!dat) { props.deleteProperty('TUYA_ABLAUF'); props.deleteProperty('ABLAUF_GEMELDET'); return out_({ ok: true, ablauf: '' }); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dat) || isNaN(new Date(dat + 'T12:00:00Z'))) return out_({ ok: false, error: 'Ungültiges Datum.' });
  props.setProperty('TUYA_ABLAUF', dat); props.deleteProperty('ABLAUF_GEMELDET');
  return out_({ ok: true, ablauf: dat });
}
/* Erinnerung 14 und 3 Tage vorher, jeweils einmal */
function ablaufPruefen_() {
  var props = PropertiesService.getScriptProperties(), dat = props.getProperty('TUYA_ABLAUF');
  if (!dat) return;
  var rest = Math.ceil((new Date(dat + 'T12:00:00Z') - new Date(tag_(Date.now()) + 'T12:00:00Z')) / 86400000);
  var stufe = rest <= 3 ? '3' : rest <= 14 ? '14' : '';
  if (!stufe || props.getProperty('ABLAUF_GEMELDET') === stufe || rest < 0) return;
  var r = tgSenden_('Heimklima', 'Der Tuya-Testzeitraum endet ' + (rest === 0 ? 'heute' : rest === 1 ? 'morgen' : 'in ' + rest + ' Tagen') +
    ' (' + dat.split('-').reverse().join('.') + '). Auf iot.tuya.com unter Cloud → Cloud Services → IoT Core die Verlängerung beantragen, sonst kann Heimklima nichts mehr abrufen.');
  if (!r.ok) throw new Error(r.error);
  props.setProperty('ABLAUF_GEMELDET', stufe);
}

/* ---------- Wochenbericht ----------
   Sonntags ab 18 Uhr (bis 21 Uhr nachgeholt), wenn eingeschaltet (BERICHT_AN).
   Woche = Montag bis heute; verglichen mit derselben Spanne der Vorwoche. */
var BERICHT_STUNDE_ = 18;
function wochenTage_(jetzt, versatz) {
  var tage = [], heute = new Date(tag_(jetzt) + 'T12:00:00Z');
  var wt = (heute.getUTCDay() + 6) % 7;                               // Montag = 0
  for (var i = 0; i <= wt; i++) tage.push(tag_(heute.getTime() - (wt - i + versatz * 7) * 86400000));
  return tage;
}
function wochenbericht_(jetzt) {
  var z = [], diese = wochenTage_(jetzt, 0), vor = wochenTage_(jetzt, 1);
  var hd = speicherLesen_('HEIZDAUER', {}), sum = function (tage) {
    var je = {}; tage.forEach(function (t) { var x = hd[t] || {}; for (var r in x) je[r] = (je[r] || 0) + x[r]; }); return je; };
  var a = sum(diese), b = sum(vor), raeume = Object.keys(a).concat(Object.keys(b)).filter(function (r, i, l) { return l.indexOf(r) === i; }).sort();
  var std = function (min) { return komma_(min / 60) + ' Std.'; };
  if (raeume.length) {
    var ges = 0, gesV = 0;
    z.push('Heizdauer diese Woche (Vorwoche):');
    raeume.forEach(function (r) { ges += a[r] || 0; gesV += b[r] || 0; z.push('• ' + r + ': ' + std(a[r] || 0) + ' (' + std(b[r] || 0) + ')'); });
    if (gesV > 0) { var pr = Math.round((ges - gesV) / gesV * 100); z.push('Zusammen ' + std(ges) + ', ' + (pr === 0 ? 'gleich wie' : Math.abs(pr) + ' % ' + (pr > 0 ? 'mehr als' : 'weniger als')) + ' in der Vorwoche.'); }
  } else z.push('Keine Heizdauer gemessen (Verlauf und Statistik eingeschaltet?).');
  /* Außentemperatur erklärt oft den Unterschied zur Vorwoche */
  var v = verlaufLesen_(), d = v['Draußen'] || [], mittel = function (tage) {
    var w = d.filter(function (p) { return tage.indexOf(tag_(p[0] * 600000)) !== -1; }).map(function (p) { return p[1]; });
    return w.length ? w.reduce(function (s, x) { return s + x; }, 0) / w.length : null; };
  var ma = mittel(diese), mb = mittel(vor);
  if (ma !== null) z.push('Draußen im Mittel ' + komma_(ma) + ' °C' + (mb !== null ? ' (Vorwoche ' + komma_(mb) + ' °C)' : '') + '.');
  var lf = speicherLesen_('LUEFTEN', []).filter(function (x) { return x && diese.indexOf(tag_(x.von)) !== -1; });
  if (lf.length) {
    var mitHeiz = lf.filter(function (x) { return x.geheizt; }).length;
    z.push('Gelüftet: ' + lf.length + '×' + (mitHeiz ? ', davon ' + mitHeiz + '× bei laufender Heizung' : ', nie bei laufender Heizung') + '.');
  }
  var hn = speicherLesen_('HEIZNACHT', {}), naechte = Object.keys(hn).filter(function (t) { return diese.indexOf(t) !== -1; }), jeRaum = {};
  naechte.forEach(function (t) { for (var r in hn[t]) if (r !== '-') jeRaum[r] = (jeRaum[r] || 0) + hn[t][r]; });
  var nachts = Object.keys(jeRaum).filter(function (r) { return jeRaum[r] / naechte.length >= 60; }).sort();
  if (nachts.length) z.push('Nachts geheizt (je Nacht): ' + nachts.map(function (r) { return r + ' ' + std(jeRaum[r] / naechte.length); }).join(', ') + '. Eine Nachtabsenkung spart hier Gas.');
  var sch = schimmelStand_(), schR = Object.keys(sch);
  if (schR.length) z.push('Gerade über ' + schimmelGrenze_() + ' % Feuchte: ' + schR.sort().join(', ') + '.');
  return 'Wochenbericht\n' + z.join('\n');
}
function berichtPruefen_() {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now(), heute = tag_(jetzt);
  var wt = Number(Utilities.formatDate(new Date(jetzt), TZ_, 'u'));      // 7 = Sonntag
  var stunde = Number(Utilities.formatDate(new Date(jetzt), TZ_, 'H'));
  if (wt !== 7 || stunde < BERICHT_STUNDE_ || stunde >= BERICHT_STUNDE_ + 3 || props.getProperty('BERICHT_TAG') === heute) return;
  var r = tgSenden_('Heimklima', wochenbericht_(jetzt));
  if (!r.ok) throw new Error(r.error);
  props.setProperty('BERICHT_TAG', heute);
}
function berichtSchalten_(an) {
  var props = PropertiesService.getScriptProperties();
  if (an && !props.getProperty('TG_CHAT')) return out_({ ok: false, error: 'Erst den Telegram-Bot einrichten und den Chat verbinden.' });
  props.setProperty('BERICHT_AN', an ? '1' : '0');
  ausloeserRichten_();
  return out_({ ok: true, telegram: tgStand_() });
}

/* ---------- Gradtage ----------
   Tagesmittel der Außentemperatur für den Gasverbrauch je Heizgradtag. Ältere Tage
   aus dem Archiv von Open-Meteo, die letzten Tage aus der Vorhersage-Schnittstelle
   (das Archiv hängt einige Tage hinterher). Einmal geholt, bleibt ein Tag gespeichert. */
function gradtage_(p) {
  var von = String(p.von || ''), bis = String(p.bis || ''), re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(von) || !re.test(bis) || von > bis) return out_({ ok: false, error: 'Ungültiger Zeitraum.' });
  var gestern = tag_(Date.now() - 86400000);
  if (bis > gestern) bis = gestern;
  var tageZwischen = function (a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000); };
  if (tageZwischen(von, bis) > 1100) von = tag_(new Date(bis + 'T12:00:00Z').getTime() - 1100 * 86400000);
  var g = speicherLesen_('GRADTAGE', {}), fehlt = [];
  for (var d = von; d <= bis; d = tag_(new Date(d + 'T12:00:00Z').getTime() + 86400000)) if (!(d in g)) fehlt.push(d);
  if (fehlt.length) {
    var o = wetterOrt_(), grenze = tag_(Date.now() - 7 * 86400000);
    var holen = function (url) {
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return;
      var dd = (JSON.parse(res.getContentText() || '{}') || {}).daily || {};
      (dd.time || []).forEach(function (t, i) { var v = Number((dd.temperature_2m_mean || [])[i]); if (isFinite(v) && t <= gestern) g[t] = Math.round(v * 10) / 10; });
    };
    var alt = fehlt.filter(function (t) { return t <= grenze; }), jung = fehlt.filter(function (t) { return t > grenze; });
    if (alt.length) holen('https://archive-api.open-meteo.com/v1/archive?latitude=' + o.lat + '&longitude=' + o.lon + '&start_date=' + alt[0] + '&end_date=' + alt[alt.length - 1] + '&daily=temperature_2m_mean&timezone=Europe%2FBerlin');
    if (jung.length) holen('https://api.open-meteo.com/v1/forecast?latitude=' + o.lat + '&longitude=' + o.lon + '&daily=temperature_2m_mean&past_days=14&forecast_days=1&timezone=Europe%2FBerlin');
    var schl = Object.keys(g).sort(); while (schl.length > 1200) delete g[schl.shift()];
    speicherSchreiben_('GRADTAGE', g);
  }
  var aus = {};
  for (var t2 in g) if (t2 >= von && t2 <= bis) aus[t2] = g[t2];
  return out_({ ok: true, tage: aus, ort: wetterOrt_().name });
}

/* ---------- Fenster-Automation in Tuya ----------
   Je Raum eine Tuya-Automation „Fenster auf → Heizkörper auf Frostschutz“. Sie
   wirkt sofort und ohne Abruf-Kontingent. Den alten Wert stellt das Script her,
   wenn alle Fenster des Raums wieder zu sind (beim nächsten Lauf, bis 5 Minuten).
   SOLL_LETZT merkt den letzten echten Sollwert je Thermostat. */
function frostRoh_(g) {
  var s = (g.skalen || {}).temp_set || {}, v = Math.round(5 * Math.pow(10, Number(s.scale) || 0));
  return s.min != null ? Math.max(v, s.min) : v;
}
function sollMerken_(id, wert) {
  var props = PropertiesService.getScriptProperties(), m = {};
  try { m = JSON.parse(props.getProperty('SOLL_LETZT') || '{}'); } catch (e) {}
  m[id] = Number(wert); props.setProperty('SOLL_LETZT', JSON.stringify(m));
}
function fensterRaeume_(d) {
  var r = {};
  d.geraete.forEach(function (g) {
    if (!g.raum) return;
    var st = werte_(g).st, x = r[g.raum] || (r[g.raum] = { fenster: [], therms: [] });
    if ('doorcontact_state' in st) x.fenster.push(g);
    if ((g.kat === 'wkf' || g.kat === 'wk') && 'temp_set' in st && (g.skalen || {}).temp_set) x.therms.push(g);
  });
  for (var k in r) if (!r[k].fenster.length || !r[k].therms.length) delete r[k];
  return r;
}
function fensterAutosLesen_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('FENSTER_AUTOS') || '{}') || {}; } catch (e) { return {}; } }
function fensterAutos_() {
  var d = geraeteGecacht_(false), fr = fensterRaeume_(d), autos = fensterAutosLesen_();
  return out_({ ok: true, regel: fensterRegelAn_(), raeume: Object.keys(fr).sort().map(function (raum) {
    return { raum: raum, fenster: fr[raum].fenster.map(function (g) { return g.name; }), heizkoerper: fr[raum].therms.map(function (g) { return g.name; }), an: !!autos[raum] };
  }) });
}
function fensterAuto_(p) {
  var raum = String(p.raum || '').slice(0, 40), an = p.an === true;
  var props = PropertiesService.getScriptProperties(), autos = fensterAutosLesen_(), heim = heimId_();
  var d = geraeteGecacht_(true), fr = fensterRaeume_(d)[raum];
  if (an && !fr) return out_({ ok: false, error: 'In diesem Raum gibt es kein Fenster mit Heizkörper.' });
  try {
    if (autos[raum]) { try { tuya_('DELETE', '/v1.0/homes/' + heim + '/automations/' + autos[raum], null); } catch (e) { /* in der Tuya-App schon gelöscht */ } delete autos[raum]; }
    if (an) {
      var body = { name: 'Heimklima: Fenster ' + raum, background: '', match_type: 1,
        conditions: fr.fenster.slice(0, 10).map(function (g, i) { return { entity_type: 1, entity_id: g.id, order_num: i + 1, display: { code: 'doorcontact_state', operator: '==', value: true } }; }),
        actions: fr.therms.slice(0, 10).map(function (g) { return { action_executor: 'dpIssue', entity_id: g.id, executor_property: { temp_set: frostRoh_(g) } }; }) };
      var res = tuya_('POST', '/v1.0/homes/' + heim + '/automations', body);
      var aid = typeof res === 'string' ? res : String((res && (res.automation_id || res.id)) || '');
      if (!/^[A-Za-z0-9]{1,40}$/.test(aid)) throw new Error('Tuya hat keine Automation angelegt.');
      autos[raum] = aid;
      /* Ausgangswerte merken, damit nach dem ersten Lüften zurückgestellt werden kann */
      fr.therms.forEach(function (g) { var v = Number(werte_(g).st.temp_set); if (v > frostRoh_(g)) sollMerken_(g.id, v); });
    }
  } catch (e) {
    props.setProperty('FENSTER_AUTOS', JSON.stringify(autos));
    var m = String(e && e.message || e);
    return out_({ ok: false, error: /permission|not authorized|1106|no permission/i.test(m)
      ? 'Tuya lässt Heimklima keine Automationen anlegen. Im Cloud-Projekt auf iot.tuya.com unter „Service API“ den Dienst „Smart Home Scene Linkage“ hinzufügen und es dann noch einmal versuchen.' : m });
  }
  props.setProperty('FENSTER_AUTOS', JSON.stringify(autos));
  CacheService.getScriptCache().remove('TUYA_PLAN');
  ausloeserRichten_();
  return fensterAutos_();
}
/* Im Wächter: Raum zu → Sollwert von vorher, falls die Automation ihn auf Frostschutz gesetzt hat.
   Wurde nur kurz gelüftet (auf und zu zwischen zwei Läufen), zeigt das Geräteprotokoll
   des Fensters, ob es offen war. Ohne Öffnen gilt ein Frostschutz-Wert als gewollt. */
function fensterRueckstellen_(d) {
  var autos = fensterAutosLesen_(); if (!Object.keys(autos).length) return [];
  var props = PropertiesService.getScriptProperties(), fr = fensterRaeume_(d), meldungen = [];
  var soll = {}, raumAuf = {};
  try { soll = JSON.parse(props.getProperty('SOLL_LETZT') || '{}'); raumAuf = JSON.parse(props.getProperty('FENSTER_RAUM') || '{}'); } catch (e) {}
  var letzterLauf = Number(props.getProperty('FENSTER_LAUF') || 0) || Date.now() - 10 * 60000, gestellt = {};
  for (var raum in autos) {
    var x = fr[raum]; if (!x) continue;
    var offen = x.fenster.some(function (g) { return werte_(g).st.doorcontact_state === true; });
    if (offen) {
      if (!raumAuf[raum]) { raumAuf[raum] = {}; x.therms.forEach(function (g) { if (soll[g.id] != null) raumAuf[raum][g.id] = soll[g.id]; }); }
      /* Hat eine Zeit-Automation während des Lüftens einen neuen Wert gesetzt, gilt der */
      x.therms.forEach(function (g) { var v = Number(werte_(g).st.temp_set); if (v > frostRoh_(g)) raumAuf[raum][g.id] = v; });
      continue;
    }
    var vorher = raumAuf[raum]; delete raumAuf[raum];
    x.therms.forEach(function (g) {
      var jetzt = Number(werte_(g).st.temp_set), frost = frostRoh_(g), ziel = vorher ? vorher[g.id] : soll[g.id];
      if (jetzt === frost && ziel != null && ziel > frost && g.online) {
        var warOffen = !!vorher;
        if (!warOffen) {
          /* Kurz gelüftet? Im Protokoll der Fenster nachsehen */
          warOffen = x.fenster.some(function (f) {
            try { var l = tuya_('GET', '/v1.0/devices/' + f.id + '/logs?type=7&codes=doorcontact_state&start_time=' + (letzterLauf - 60000) + '&end_time=' + Date.now() + '&size=20', null) || {};
                  return (l.logs || []).some(function (e) { return e.code === 'doorcontact_state' && (e.value === true || e.value === 'true'); }); }
            catch (e2) { return false; }
          });
        }
        if (warOffen) {
          var f2 = befehlAusfuehren_(g.id, 'temp_set', ziel); if (!f2) gestellt[g.id] = true;
          meldungen.push(f2 ? g.name + ': Zurückstellen ging nicht (' + f2 + ')' : g.name + ' wieder auf ' + komma_(ziel / Math.pow(10, Number(((g.skalen || {}).temp_set || {}).scale) || 0)) + ' °C');
          return;
        }
        soll[g.id] = jetzt;                                             // ohne Öffnen: gewollt auf Frostschutz
      } else if (jetzt !== frost && isFinite(jetzt)) soll[g.id] = jetzt;
    });
  }
  /* Zurückgestellte Thermostate hat befehlAusfuehren_ schon in SOLL_LETZT eingetragen */
  var neu = {}; try { neu = JSON.parse(props.getProperty('SOLL_LETZT') || '{}'); } catch (e3) {}
  for (var id in soll) if (!gestellt[id]) neu[id] = soll[id];
  props.setProperties({ SOLL_LETZT: JSON.stringify(neu), FENSTER_RAUM: JSON.stringify(raumAuf), FENSTER_LAUF: String(Date.now()) });
  return meldungen;
}

/* ---------- Fenster-Regel ----------
   Ist ein Fenster offen und steht ein Heizkörper im selben Raum trotzdem über 5 °C
   (etwa weil eine Zeit-Automation in Tuya umgestellt hat), stellt Heimklima ihn beim
   nächsten Lauf auf 5 °C. Nach dem Schließen setzt die eigene „Fenster zu“-Automation
   in Tuya den Wert (Entscheidung Christopher). Nur wenn danach noch 5 °C stehen, stellt
   Heimklima den zuletzt gültigen Wert her. Räume mit Heimklima-Fenster-Automation
   stellt fensterRueckstellen_ zurück. Schalter: FENSTER_REGEL (Vorgabe an). */
function fensterRegelAn_() { return PropertiesService.getScriptProperties().getProperty('FENSTER_REGEL') !== '0'; }
function fensterRegel_(d, lage) {
  if (!fensterRegelAn_()) return [];
  var props = PropertiesService.getScriptProperties(), fr = fensterRaeume_(d), autos = fensterAutosLesen_(), meldungen = [];
  var st = {}, gueltig = {}, ohne = [];
  try { st = JSON.parse(props.getProperty('REGEL_STAND') || '{}') || {}; gueltig = JSON.parse(props.getProperty('REGEL_GUELTIG') || '{}') || {}; } catch (e) {}
  try { ohne = (dashLesen_().dash || {}).ohne || []; } catch (e2) {}
  var neu = {};
  for (var raum in fr) {
    var x = fr[raum], offen = x.fenster.some(function (g) { return werte_(g).st.doorcontact_state === true; });
    var warOffen = !!(st[raum] && st[raum].offen);
    x.therms.forEach(function (g) {
      if (!g.online || ohne.indexOf(g.id) !== -1) return;              // „nur anzeigen“ lässt sich nicht steuern
      var jetzt = Number(werte_(g).st.temp_set), frost = frostRoh_(g), fak = Math.pow(10, Number(((g.skalen || {}).temp_set || {}).scale) || 0);
      if (!isFinite(jetzt)) return;
      if (offen && jetzt > frost) {
        gueltig[g.id] = jetzt;
        var f = befehlAusfuehren_(g.id, 'temp_set', frost);
        if (!f) { gueltig[g.id] = jetzt; (lage.geregelt = lage.geregelt || {})[raum] = true; }
        meldungen.push(f ? g.name + ': Absenken ging nicht (' + f + ')' : 'Fenster offen im ' + raum + ': ' + g.name + ' stand auf ' + komma_(jetzt / fak) + ' °C, jetzt 5 °C.');
      } else if (!offen) {
        if (warOffen && jetzt === frost && gueltig[g.id] > frost && !autos[raum]) {
          /* Keine „Fenster zu“-Automation hat gegriffen: selbst zurückstellen */
          var f2 = befehlAusfuehren_(g.id, 'temp_set', gueltig[g.id]);
          meldungen.push(f2 ? g.name + ': Zurückstellen ging nicht (' + f2 + ')' : 'Fenster zu im ' + raum + ': ' + g.name + ' wieder auf ' + komma_(gueltig[g.id] / fak) + ' °C.');
        } else if (jetzt > frost) gueltig[g.id] = jetzt;
      }
    });
    neu[raum] = { offen: offen };
  }
  props.setProperties({ REGEL_STAND: JSON.stringify(neu), REGEL_GUELTIG: JSON.stringify(gueltig) });
  return meldungen;
}
function fensterRegelSchalten_(an) {
  PropertiesService.getScriptProperties().setProperty('FENSTER_REGEL', an ? '1' : '0');
  ausloeserRichten_();
  return fensterAutos_();
}

/* ---------- Boost, Urlaub, Stumm ----------
   Boost: ein Raum für eine Weile wärmer, danach zurück. Urlaub: Abwesend mit
   Rückkehr; 2 Stunden vorher stellt das Script die alten Werte wieder her.
   Stumm: Warnungen pausieren (Kältewarnung kommt trotzdem). Alles im Wächter geprüft. */
var VORHEIZ_STD_ = 2;
function boostLesen_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('BOOST') || '[]') || []; } catch (e) { return []; } }
function boostPruefen_() {
  var props = PropertiesService.getScriptProperties(), liste = boostLesen_(), jetzt = Date.now();
  if (!liste.length) return [];
  var faellig = liste.filter(function (b) { return b.bis <= jetzt; }), rest = liste.filter(function (b) { return b.bis > jetzt; });
  if (!faellig.length) return [];
  props.setProperty('BOOST', JSON.stringify(rest));
  var abw = props.getProperty('ABWESEND_AN') === '1', merk = {}, z = [];
  if (abw) { try { merk = JSON.parse(props.getProperty('ABWESEND_ALT') || '{}'); } catch (e) {} }
  faellig.forEach(function (b) {
    /* Während Abwesend: nicht schalten, sondern den Wert für „Zuhause“ richtigstellen */
    if (abw) { if (b.id in merk) merk[b.id] = b.alt; z.push(b.name + ': Boost vorbei, nach „Zuhause“ wieder ' + komma_(b.grad) + ' °C'); return; }
    var f = befehlAusfuehren_(b.id, 'temp_set', b.alt);
    z.push(f ? b.name + ': Zurückstellen ging nicht (' + f + ')' : b.name + ': Boost vorbei, wieder ' + komma_(b.grad) + ' °C');
  });
  if (abw) props.setProperty('ABWESEND_ALT', JSON.stringify(merk));
  return z;
}
function urlaubPruefen_() {
  var props = PropertiesService.getScriptProperties(), bis = Number(props.getProperty('ABWESEND_BIS') || 0);
  if (!bis || props.getProperty('ABWESEND_AN') !== '1' || Date.now() < bis - VORHEIZ_STD_ * 3600000) return '';
  var r = intern_(abwesend_({ an: false }));
  props.deleteProperty('ABWESEND_BIS');
  return r.ok ? 'Willkommen zurück! Heimklima heizt vor: alle Heizkörper wieder auf den Werten von vorher.' + (r.fehler && r.fehler.length ? ' Nicht geklappt: ' + r.fehler.join('; ') : '')
              : 'Vorheizen ging nicht: ' + r.error;
}
/* Rückkehr aus der App: ms-Zeitpunkt oder 0 zum Löschen */
function rueckkehr_(p) {
  var props = PropertiesService.getScriptProperties(), bis = Number(p.bis) || 0;
  if (!bis) { props.deleteProperty('ABWESEND_BIS'); return out_({ ok: true, abwesend: abwesendStand_() }); }
  if (props.getProperty('ABWESEND_AN') !== '1') return out_({ ok: false, error: 'Erst „Abwesend“ einschalten.' });
  if (bis < Date.now() + 10 * 60000 || bis > Date.now() + 60 * 86400000) return out_({ ok: false, error: 'Die Rückkehr muss zwischen jetzt und 60 Tagen liegen.' });
  props.setProperty('ABWESEND_BIS', String(Math.round(bis)));
  ausloeserRichten_();
  return out_({ ok: true, abwesend: abwesendStand_() });
}
function stumm_() { return Number(PropertiesService.getScriptProperties().getProperty('STUMM_BIS') || 0) > Date.now(); }

/* ---------- Telegram-Befehle ----------
   Der Wächter holt alle 5 Minuten neue Nachrichten ab (getUpdates). Ausgeführt
   wird nur, was aus dem verbundenen privaten Chat kommt und höchstens 30 Minuten
   alt ist. Der Lesestand wird vor dem Ausführen gespeichert, damit ein Befehl
   auch bei einem Fehler nie zweimal läuft. Nur Befehle, die die App auch kann. */
function intern_(antwort) { try { return JSON.parse(antwort.getContent()); } catch (e) { return { ok: false, error: 'Interner Fehler' }; } }
function tgBefehle_() {
  var props = PropertiesService.getScriptProperties(), chat = props.getProperty('TG_CHAT');
  if (!chat || !props.getProperty('TG_TOKEN')) return;
  var d = tgApi_('getUpdates', { offset: Number(props.getProperty('TG_OFFSET') || 0), timeout: 0, allowed_updates: ['message'] });
  if (!d || !d.ok || !Array.isArray(d.result) || !d.result.length) return;
  var offset = Number(props.getProperty('TG_OFFSET') || 0), auftraege = [];
  d.result.forEach(function (u) {
    offset = Math.max(offset, Number(u.update_id) + 1);
    var m = u.message;
    if (!m || !m.chat || String(m.chat.id) !== chat || typeof m.text !== 'string') return;
    if (Date.now() - Number(m.date) * 1000 > 30 * 60000) return;
    if (m.text.charAt(0) === '/') auftraege.push(m.text.slice(0, 200));
  });
  props.setProperty('TG_OFFSET', String(offset));
  auftraege.slice(0, 5).forEach(function (t) {
    var antwort;
    try { antwort = tgBefehl_(t); } catch (e) { antwort = 'Das hat nicht geklappt: ' + String(e && e.message || e).slice(0, 200); }
    if (antwort) tgSenden_('Heimklima', antwort, true);
  });
}
function tgBefehl_(text) {
  var teile = text.trim().split(/\s+/), cmd = teile[0].toLowerCase().replace(/@.*$/, ''), rest = teile.slice(1);
  if (cmd === '/status') return tgStatus_();
  if (cmd === '/abwesend' || cmd === '/homeoffice') {
    var r = intern_(abwesend_({ an: true, grund: cmd === '/homeoffice' ? 'homeoffice' : 'abwesend' }));
    return r.ok ? (cmd === '/homeoffice' ? 'Homeoffice' : 'Abwesend') + ' ist an: alle Heizkörper auf ' + ABWESEND_GRAD_ + ' °C.' + (r.fehler && r.fehler.length ? ' Nicht geklappt: ' + r.fehler.join('; ') : '') : r.error;
  }
  if (cmd === '/zuhause') {
    if (PropertiesService.getScriptProperties().getProperty('ABWESEND_AN') !== '1') return 'Du bist schon auf „Zuhause“.';
    var z = intern_(abwesend_({ an: false }));
    return z.ok ? 'Zuhause: die vorherigen Werte sind wiederhergestellt.' + (z.fehler && z.fehler.length ? ' Nicht geklappt: ' + z.fehler.join('; ') : '') : z.error;
  }
  if (cmd === '/warm') return tgWarm_(rest);
  if (cmd === '/szene') return tgSzene_(rest.join(' '));
  if (cmd === '/aus') return tgLicht_(null, false);
  if (cmd === '/licht') {
    var was = String(rest[rest.length - 1] || '').toLowerCase();
    if (['an', 'ein', 'aus'].indexOf(was) === -1 || rest.length < 2) return 'So geht es: /licht Raum an oder /licht Raum aus, z. B. /licht Küche aus';
    return tgLicht_(rest.slice(0, -1).join(' '), was !== 'aus');
  }
  if (cmd === '/fenster') return tgFenster_();
  if (cmd === '/boost') return tgBoost_(rest);
  if (cmd === '/urlaub') return tgUrlaub_(rest);
  if (cmd === '/stumm') return tgStumm_(rest[0]);
  if (cmd === '/laut') { PropertiesService.getScriptProperties().deleteProperty('STUMM_BIS'); return 'Warnungen sind wieder an.'; }
  if (cmd === '/bericht') return wochenbericht_(Date.now());
  if (cmd === '/geraete') return tgGeraete_();
  return 'Das kann ich:\n/status – Räume, Fenster, Hinweise\n/fenster – was offen ist\n/aus – alle Lampen aus\n/licht Raum an|aus\n/warm Raum Grad – z. B. /warm Bad 22\n' +
    '/boost Raum Grad Minuten – z. B. /boost Bad 23 45\n/abwesend, /homeoffice, /zuhause\n/urlaub Datum [Uhrzeit] – z. B. /urlaub 03.01. 18:00\n/szene Name – z. B. /szene Nacht\n' +
    '/stumm [Dauer] – Warnungen pausieren, z. B. /stumm 2h; /laut beendet das\n/bericht – Wochenbericht jetzt\n/geraete – Batterien, Aussetzer, Tuya-Ablauf';
}
/* Raum finden: genau oder eindeutiger Anfang, ohne Groß-/Kleinschreibung */
function raumFinden_(namen, eingabe) {
  var e = String(eingabe || '').toLowerCase().trim();
  var t = namen.filter(function (r) { return r.toLowerCase() === e; });
  if (!t.length) t = namen.filter(function (r) { return r.toLowerCase().indexOf(e) === 0; });
  return t;
}
function schaltCode_(g) { return (BEFEHLE_[g.kat] || []).filter(function (c) { return /^switch_led/.test(c); })[0] || ''; }
/* Lampen schalten: direkt, oder bei „nur anzeigen“ über die in der App gewählte Szene */
function tgLicht_(raumEingabe, an) {
  var d = geraeteGecacht_(true), dash = {}; try { dash = dashLesen_().dash || {}; } catch (e) {}
  var ohne = dash.ohne || [], lsz = dash.lszenen || {};
  var lampen = d.geraete.filter(function (g) { return schaltCode_(g) && g.online; });
  var bezug = 'alle Räume';
  if (raumEingabe !== null) {
    var raeume = lampen.map(function (g) { return g.raum; }).filter(function (r, i, l) { return r && l.indexOf(r) === i; });
    var t = raumFinden_(raeume, raumEingabe);
    if (t.length !== 1) return t.length ? 'Mehrere Räume passen: ' + t.join(', ') : 'Keinen Raum mit Lampe gefunden. Räume: ' + raeume.sort().join(', ');
    lampen = lampen.filter(function (g) { return g.raum === t[0]; }); bezug = t[0];
  } else lampen = lampen.filter(function (g) { return werte_(g).st[schaltCode_(g)] === true; });
  if (!lampen.length) return raumEingabe === null ? 'Es ist keine Lampe an.' : 'Keine erreichbare Lampe im ' + bezug + '.';
  var ok = [], fehler = [], szenen = {};
  lampen.forEach(function (g) {
    if (ohne.indexOf(g.id) !== -1) {
      var sz = lsz[g.id] && lsz[g.id][an ? 'an' : 'aus'];
      if (!sz) { fehler.push(g.name + ': nur anzeigen, keine Szene gewählt'); return; }
      if (!szenen[sz]) { var r = intern_(szene_({ szene: sz })); szenen[sz] = true; if (!r.ok) { fehler.push(g.name + ': ' + r.error); return; } }
      ok.push(g.name); return;
    }
    var f = befehlAusfuehren_(g.id, schaltCode_(g), an); if (f) fehler.push(g.name + ': ' + f); else ok.push(g.name);
  });
  return (ok.length ? (an ? 'An: ' : 'Aus: ') + ok.join(', ') + '.' : 'Nichts geschaltet.') + (fehler.length ? ' Nicht geklappt: ' + fehler.join('; ') : '');
}
function tgFenster_() {
  var d = geraeteGecacht_(false), stand = {}, jetzt = Date.now();
  try { stand = JSON.parse(PropertiesService.getScriptProperties().getProperty('FENSTER_STAND') || '{}'); } catch (e) {}
  var offen = d.geraete.filter(function (g) { return werte_(g).st.doorcontact_state === true; });
  if (!offen.length) return 'Alle Fenster sind zu.';
  return 'Offen:\n' + offen.map(function (g) {
    var s = stand[g.id] && stand[g.id].seit;
    return '• ' + g.name + (g.raum ? ' (' + g.raum + ')' : '') + (s ? ', seit ' + Math.max(1, Math.round((jetzt - s) / 60000)) + ' Min.' : '');
  }).join('\n');
}
/* /boost Raum Grad Minuten: beides Pflicht (Entscheidung Christopher) */
function tgBoost_(rest) {
  var min = Number(rest[rest.length - 1]), grad = Number(String(rest[rest.length - 2] || '').replace(',', '.')), name = rest.slice(0, -2).join(' ');
  if (!name || !isFinite(grad) || !isFinite(min)) return 'So geht es: /boost Raum Grad Minuten, z. B. /boost Bad 23 45';
  if (grad < 5 || grad > 30) return 'Bitte eine Temperatur zwischen 5 und 30 °C.';
  if (min < 5 || min > 240) return 'Bitte zwischen 5 und 240 Minuten.';
  var d = geraeteGecacht_(true), ohne = []; try { ohne = (dashLesen_().dash || {}).ohne || []; } catch (e) {}
  var therms = d.geraete.filter(function (g) { return (g.kat === 'wkf' || g.kat === 'wk') && g.raum && (g.skalen || {}).temp_set; });
  var raeume = therms.map(function (g) { return g.raum; }).filter(function (r, i, l) { return l.indexOf(r) === i; });
  var t = raumFinden_(raeume, name);
  if (t.length !== 1) return t.length ? 'Mehrere Räume passen: ' + t.join(', ') : 'Keinen Raum mit Heizkörper gefunden. Räume: ' + raeume.sort().join(', ');
  var liste = boostLesen_(), bis = Date.now() + Math.round(min) * 60000, ok = [], fehler = [];
  therms.filter(function (g) { return g.raum === t[0]; }).forEach(function (g) {
    if (!g.online) { fehler.push(g.name + ': offline'); return; }
    if (ohne.indexOf(g.id) !== -1) { fehler.push(g.name + ': nur anzeigen'); return; }
    var s = g.skalen.temp_set, fak = Math.pow(10, Number(s.scale) || 0), alt = Number(werte_(g).st.temp_set);
    var vorhanden = liste.filter(function (b) { return b.id === g.id; })[0];
    var f = befehlAusfuehren_(g.id, 'temp_set', Math.round(Math.round(grad * 2) / 2 * fak));
    if (f) { fehler.push(g.name + ': ' + f); return; }
    /* Läuft schon ein Boost: der ursprüngliche Wert bleibt das Ziel */
    if (vorhanden) vorhanden.bis = bis; else liste.push({ id: g.id, name: String(g.name).slice(0, 60), alt: alt, grad: alt / fak, bis: bis });
    ok.push(g.name);
  });
  PropertiesService.getScriptProperties().setProperty('BOOST', JSON.stringify(liste.slice(-20)));
  ausloeserRichten_();
  return (ok.length ? t[0] + ': ' + ok.join(', ') + ' für ' + Math.round(min) + ' Min. auf ' + komma_(Math.round(grad * 2) / 2) + ' °C, danach zurück (auf etwa 5 Minuten genau).' : 'Nichts geändert.') +
    (fehler.length ? ' Nicht geklappt: ' + fehler.join('; ') : '');
}
/* /urlaub 03.01. [18:00] – ohne Jahr das nächste passende Datum, ohne Uhrzeit 18 Uhr */
function tgUrlaub_(rest) {
  var m = String(rest[0] || '').match(/^(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?$/), u = String(rest[1] || '18:00').match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m || !u) return 'So geht es: /urlaub Datum [Uhrzeit], z. B. /urlaub 03.01. 18:00';
  var jetzt = Date.now(), heuteJahr = Number(tag_(jetzt).slice(0, 4));
  var jahr = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : heuteJahr;
  var zwei = function (x) { return ('0' + x).slice(-2); };
  var zeit = function (j) { return berlinMs_(j + '-' + zwei(m[2]) + '-' + zwei(m[1]), Number(u[1]), Number(u[2] || 0)); };
  var bis = zeit(jahr);
  if (!m[3] && bis < jetzt) bis = zeit(jahr + 1);
  if (!isFinite(bis) || Number(m[1]) > 31 || Number(m[2]) > 12 || Number(u[1]) > 23) return 'Das Datum verstehe ich nicht. Beispiel: /urlaub 03.01. 18:00';
  if (bis < jetzt + 3 * 3600000 || bis > jetzt + 60 * 86400000) return 'Die Rückkehr muss zwischen 3 Stunden und 60 Tagen in der Zukunft liegen.';
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('ABWESEND_AN') !== '1') { var r = intern_(abwesend_({ an: true, grund: 'abwesend' })); if (!r.ok) return r.error; }
  else props.setProperty('ABWESEND_GRUND', 'abwesend');
  props.setProperty('ABWESEND_BIS', String(bis)); ausloeserRichten_();
  var fmt = function (ms) { return Utilities.formatDate(new Date(ms), TZ_, 'dd.MM. HH:mm'); };
  return 'Abwesend bis ' + fmt(bis) + ' Uhr, alle Heizkörper auf ' + ABWESEND_GRAD_ + ' °C. Ab ' + fmt(bis - VORHEIZ_STD_ * 3600000) + ' Uhr heizt Heimklima wieder vor.';
}
/* Zeitpunkt aus deutscher Ortszeit (Winter- und Sommerzeit) */
function berlinMs_(tag, std, min) {
  var basis = new Date(tag + 'T' + ('0' + std).slice(-2) + ':' + ('0' + min).slice(-2) + ':00Z').getTime();
  for (var vers = 1; vers <= 2; vers++) {
    var x = basis - vers * 3600000;
    if (Utilities.formatDate(new Date(x), TZ_, 'H') === String(std) && tag_(x) === tag) return x;
  }
  return basis - 3600000;
}
function tgStumm_(dauer) {
  var m = String(dauer || '2h').toLowerCase().match(/^(\d{1,3})\s*(h|std|m|min)?$/);
  if (!m) return 'So geht es: /stumm 2h oder /stumm 30m';
  var min = Number(m[1]) * (m[2] && m[2].charAt(0) === 'm' ? 1 : 60);
  if (min < 5 || min > 24 * 60) return 'Bitte zwischen 5 Minuten und 24 Stunden.';
  var bis = Date.now() + min * 60000;
  PropertiesService.getScriptProperties().setProperty('STUMM_BIS', String(bis));
  return 'Warnungen pausiert bis ' + Utilities.formatDate(new Date(bis), TZ_, 'HH:mm') + ' Uhr (die Kältewarnung kommt trotzdem). /laut beendet die Pause.';
}
function tgGeraete_() {
  var d = geraeteGecacht_(false), z = speicherLesen_('ZUSTAND', { batt: {}, off: {} }), zeilen = [];
  d.geraete.forEach(function (g) {
    var b = batterie_(g), l = (z.batt || {})[g.id], o = (z.off || {})[g.id], t = [];
    if (!g.online) t.push('offline');
    if (b && b.prozent != null) { var pg = battPrognose_(l); t.push('Batterie ' + b.prozent + ' %' + (pg !== null ? ' (etwa ' + pg + ' Tage)' : '')); }
    else if (b && b.schwach) t.push('Batterie schwach');
    if (o && o.length) t.push(o.length + '× offline in 14 Tagen');
    if (t.length) zeilen.push('• ' + g.name + ': ' + t.join(', '));
  });
  var ab = PropertiesService.getScriptProperties().getProperty('TUYA_ABLAUF');
  if (ab) zeilen.push('Tuya-Testzeitraum endet am ' + ab.split('-').reverse().join('.') + '.');
  return zeilen.length ? zeilen.join('\n') : 'Keine Batterie- oder Verbindungswerte.';
}
function tgStatus_() {
  var d = geraeteGecacht_(false), rw = hkRaumWerte(d.geraete), z = [], offen = [];
  Object.keys(rw).sort().forEach(function (r) {
    var x = rw[r]; if (x.temp === null) return;
    z.push('• ' + r + ': ' + komma_(x.temp) + ' °C' + (x.feuchte !== null ? ', ' + Math.round(x.feuchte) + ' %' : '') + (x.heizt ? ', heizt auf ' + komma_(x.heizt.soll) + ' °C' : ''));
  });
  d.geraete.forEach(function (g) { if (werte_(g).st.doorcontact_state === true) offen.push(g.name); });
  var w = wetter_(), ab = abwesendStand_();
  if (w) z.unshift('Draußen: ' + komma_(w.temp) + ' °C' + (w.feuchte != null ? ', ' + w.feuchte + ' %' : ''));
  z.push(offen.length ? 'Offen: ' + offen.join(', ') : 'Alle Fenster sind zu.');
  if (ab.an) z.push((ab.grund === 'homeoffice' ? 'Homeoffice' : 'Abwesend') + ' ist an' + (ab.bis ? ' bis ' + Utilities.formatDate(new Date(ab.bis), TZ_, 'dd.MM. HH:mm') + ' Uhr' : '') + '.');
  if (stumm_()) z.push('Warnungen pausiert bis ' + Utilities.formatDate(new Date(Number(PropertiesService.getScriptProperties().getProperty('STUMM_BIS'))), TZ_, 'HH:mm') + ' Uhr.');
  var sch = Object.keys(schimmelFuerApp_().raeume);
  if (sch.length) z.push('Schimmelgefahr: ' + sch.join(', '));
  return z.join('\n');
}
/* /warm Raum Grad: alle steuerbaren Thermostate des Raums. Raumname ohne
   Groß-/Kleinschreibung, Anfang reicht („wohn“ → Wohn-Esszimmer), muss eindeutig sein. */
function tgWarm_(rest) {
  var grad = Number(String(rest[rest.length - 1] || '').replace(',', '.')), name = rest.slice(0, -1).join(' ').toLowerCase();
  if (!name || !isFinite(grad)) return 'So geht es: /warm Raum Grad, z. B. /warm Bad 22';
  if (grad < 5 || grad > 30) return 'Bitte eine Temperatur zwischen 5 und 30 °C.';
  var d = geraeteGecacht_(true), raeume = {};
  var ohne = []; try { ohne = (dashLesen_().dash || {}).ohne || []; } catch (e) {}
  d.geraete.forEach(function (g) { if ((g.kat === 'wkf' || g.kat === 'wk') && g.raum) (raeume[g.raum] = raeume[g.raum] || []).push(g); });
  var treffer = Object.keys(raeume).filter(function (r) { return r.toLowerCase() === name; });
  if (!treffer.length) treffer = Object.keys(raeume).filter(function (r) { return r.toLowerCase().indexOf(name) === 0; });
  if (treffer.length !== 1) return treffer.length ? 'Mehrere Räume passen: ' + treffer.join(', ') + '. Bitte genauer.' : 'Keinen Raum mit Heizkörper gefunden, der so heißt. Räume: ' + Object.keys(raeume).sort().join(', ');
  var ok = [], fehler = [];
  raeume[treffer[0]].forEach(function (g) {
    if (!g.online) { fehler.push(g.name + ': offline'); return; }
    if (ohne.indexOf(g.id) !== -1) { fehler.push(g.name + ': nur anzeigen'); return; }
    var s = (g.skalen || {}).temp_set; if (!s) return;
    var ziel = Math.round(Math.round(grad * 2) / 2 * Math.pow(10, Number(s.scale) || 0));
    var x = befehlAusfuehren_(g.id, 'temp_set', ziel); if (x) fehler.push(g.name + ': ' + x); else ok.push(g.name);
  });
  return (ok.length ? treffer[0] + ': ' + ok.join(', ') + ' auf ' + komma_(Math.round(grad * 2) / 2) + ' °C.' : 'Nichts geändert.') + (fehler.length ? ' Nicht geklappt: ' + fehler.join('; ') : '');
}
function tgSzene_(name) {
  name = String(name || '').trim().toLowerCase();
  if (!name) return 'So geht es: /szene Name, z. B. /szene Nacht';
  var d = geraeteGecacht_(false), sz = d.szenen || [];
  var t = sz.filter(function (z) { return z.name.toLowerCase() === name; });
  if (!t.length) t = sz.filter(function (z) { return z.name.toLowerCase().indexOf(name) === 0; });
  if (t.length !== 1) return t.length ? 'Mehrere Szenen passen: ' + t.map(function (z) { return z.name; }).join(', ') : 'Keine Szene gefunden. Szenen: ' + sz.map(function (z) { return z.name; }).join(', ');
  var r = intern_(szene_({ szene: t[0].id }));
  return r.ok ? 'Szene „' + t[0].name + '“ ausgelöst.' : r.error;
}

/* Wird vom Zeit-Auslöser gerufen. Fehler (z. B. Tuya kurz nicht erreichbar)
   werden nur gemerkt – der nächste Lauf versucht es einfach wieder. */
function waechter() {
  var props = PropertiesService.getScriptProperties();
  var sammelnAn = props.getProperty('SAMMELN_AN') === '1', pushAn = props.getProperty('PUSH_AN') === '1', morgenAn = props.getProperty('MORGEN_AN') === '1';
  var berichtAn = props.getProperty('BERICHT_AN') === '1', chatDa = !!props.getProperty('TG_CHAT');
  var zeitAuftrag = boostLesen_().length > 0 || !!props.getProperty('ABWESEND_BIS'), autosDa = Object.keys(fensterAutosLesen_()).length > 0 || fensterRegelAn_();
  if (!sammelnAn && !pushAn && !morgenAn && !berichtAn && !chatDa && !zeitAuftrag && !autosDa) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  var merke = function (schluessel, fn) {
    try { fn(); props.deleteProperty(schluessel); } catch (e) { props.setProperty(schluessel, String(e && e.message || e).slice(0, 300)); }
  };
  /* Telegram-Befehle zuerst und ohne Tuya-Abruf – sie brauchen nur bei Bedarf Geräte */
  if (chatDa) { try { tgBefehle_(); props.deleteProperty('BEFEHL_FEHLER'); } catch (e0) { props.setProperty('BEFEHL_FEHLER', String(e0 && e0.message || e0).slice(0, 300)); } }
  /* Boost-Ende und Urlaubs-Rückkehr: brauchen Tuya nur, wenn etwas fällig ist */
  if (zeitAuftrag) merke('ZEIT_FEHLER', function () {
    var z = boostPruefen_(), u = urlaubPruefen_();
    if (u) z.push(u);
    if (z.length && chatDa) tgSenden_('Heimklima', z.join('\n'));
  });
  if (!sammelnAn && !pushAn && !morgenAn && !berichtAn && !autosDa) { lock.releaseLock(); return; }
  try {
    var d = geraeteGecacht_(true), lage = lage_(d);
    /* Stumm: Warnungen pausieren, Kältewarnung ausgenommen */
    var warnAn = pushAn && !stumm_();
    if (autosDa) merke('AUTO_FEHLER', function () { var z = fensterRueckstellen_(d); if (z.length && warnAn) tgSenden_('Heimklima', 'Fenster zu: ' + z.join(', ') + '.'); });
    merke('REGEL_FEHLER', function () { var z = fensterRegel_(d, lage); if (z.length && warnAn) tgSenden_('Heimklima', z.join('\n')); });
    if (sammelnAn) merke('SAMMELN_FEHLER', function () { verlaufEintragen_(d); heizdauerZaehlen_(lage); props.setProperty('SAMMELN_ZULETZT', String(Date.now())); });
    merke('KLIMA_FEHLER', function () { schimmelPruefen_(lage, warnAn); });
    var praes = praesenzMerken_(d);
    merke(pushAn ? 'PUSH_FEHLER' : 'SAMMELN_FEHLER', function () {
      fensterVerfolgen_(d, lage, warnAn, sammelnAn); gesundheit_(d, warnAn);
      if (pushAn) { if (warnAn) { niemandPruefen_(praes, lage); ablaufPruefen_(); } kaeltePruefen_(d); props.setProperty('PUSH_ZULETZT', String(Date.now())); }
    });
    if (morgenAn) merke('MORGEN_FEHLER', function () { morgen_(d, lage); });
    if (berichtAn) merke('BERICHT_FEHLER', function () { berichtPruefen_(); });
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
  /* Mit verbundenem Telegram-Chat läuft er auch für die Befehle */
  var noetig = props.getProperty('SAMMELN_AN') === '1' || props.getProperty('PUSH_AN') === '1' || props.getProperty('MORGEN_AN') === '1' ||
    props.getProperty('BERICHT_AN') === '1' || !!props.getProperty('TG_CHAT') || !!props.getProperty('ABWESEND_BIS') ||
    boostLesen_().length > 0 || Object.keys(fensterAutosLesen_()).length > 0 ||
    (fensterRegelAn_() && !!props.getProperty('TUYA_ID'));
  var da = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'sammeln' || (f === 'waechter' && (!noetig || da++ > 0))) ScriptApp.deleteTrigger(t);
  });
  if (noetig && !da) ScriptApp.newTrigger('waechter').timeBased().everyMinutes(5).create();
}

function statistik_() {
  return out_({ ok: true, heute: tag_(Date.now()), heizdauer: speicherLesen_('HEIZDAUER', {}), lueften: speicherLesen_('LUEFTEN', []), heiznacht: speicherLesen_('HEIZNACHT', {}) });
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
/* Feste Knöpfe unter dem Eingabefeld: antippen statt tippen */
var TG_TASTEN_ = { keyboard: [[{ text: '/status' }, { text: '/fenster' }, { text: '/aus' }], [{ text: '/abwesend' }, { text: '/zuhause' }, { text: '/geraete' }]],
                   resize_keyboard: true, is_persistent: true };
function tgSenden_(titel, text, tasten) {
  var chat = PropertiesService.getScriptProperties().getProperty('TG_CHAT') || '';
  if (!chat) return { ok: false, error: 'Kein Telegram-Chat verbunden.' };
  var nutz = { chat_id: chat, text: titel + '\n' + text };
  if (tasten) nutz.reply_markup = TG_TASTEN_;
  var d = tgApi_('sendMessage', nutz);
  return d.ok ? { ok: true } : { ok: false, error: 'Telegram: ' + (d.description || 'Nachricht ging nicht raus') };
}
function tgStand_() {
  var props = PropertiesService.getScriptProperties();
  return { hinterlegt: !!props.getProperty('TG_TOKEN'), bot: props.getProperty('TG_BOT') || '', chat: !!props.getProperty('TG_CHAT'),
           chatName: props.getProperty('TG_CHATNAME') || '', an: props.getProperty('PUSH_AN') === '1',
           zuletzt: Number(props.getProperty('PUSH_ZULETZT') || 0), fehler: props.getProperty('PUSH_FEHLER') || '',
           morgen: props.getProperty('MORGEN_AN') === '1', morgenFehler: props.getProperty('MORGEN_FEHLER') || '',
           bericht: props.getProperty('BERICHT_AN') === '1', berichtFehler: props.getProperty('BERICHT_FEHLER') || '',
           befehlFehler: props.getProperty('BEFEHL_FEHLER') || '' };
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
      props.setProperties({ TG_CHAT: String(m.chat.id), TG_CHATNAME: String(m.chat.first_name || m.chat.username || 'privater Chat').slice(0, 60),
                            TG_OFFSET: String((Number(u[u.length - 1].update_id) || 0) + 1) });     // alte Nachrichten nicht als Befehle ausführen
      ausloeserRichten_();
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
  ['TG_TOKEN', 'TG_BOT', 'TG_CHAT', 'TG_CHATNAME', 'TG_OFFSET', 'FENSTER_STAND'].forEach(function (k) { props.deleteProperty(k); });
  props.setProperty('PUSH_AN', '0'); props.setProperty('MORGEN_AN', '0'); props.setProperty('BERICHT_AN', '0'); ausloeserRichten_();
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
