'use strict';
/* Heimklima – Abgleich über das Firebase-Konto von Tagwerk.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Firebase ----------
   Bewusst ohne das Firebase-SDK, wie in Tagwerk: Die REST-Schnittstellen reichen
   für Anmeldung und Datenbank, und die App bleibt eine Datei ohne Fremdcode.
   Alles wird auf dem Gerät mit AES-GCM verschlüsselt; Firebase sieht nur Zufallsdaten.
   Dokumente unter nutzer/{uid}/heimklima/: einst (Script-URL + Schlüssel),
   dash (Dashboards), verlauf (Temperaturen). Jedes Schreiben nennt den Stand, auf
   dem es beruht – hat ein anderes Gerät inzwischen geschrieben, lehnt Firestore
   ab, und die App führt erst zusammen. */
const FB_AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const FB_TOKEN = 'https://securetoken.googleapis.com/v1/token';
const FB_DB = 'https://firestore.googleapis.com/v1/';

let fb = lesen(FB_SPEICHER, {});
if (!fb || typeof fb !== 'object') fb = {};
let fbStand = lesen(FB_STAND, {}), fbSchl = null, fbToken = null, fbTokenBis = 0, fbLetzt = 0, fbLaeuft = null, fbFehlerText = '';

const zuB64 = b => { let t = ''; for (const x of new Uint8Array(b)) t += String.fromCharCode(x); return btoa(t); };
const ausB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
/* fb.tagwerk: angemeldet nach dem neuen Verfahren im Firebase-Projekt von Tagwerk.
   Ältere Anmeldungen (eigenes Heimklima-Projekt) gelten als abgemeldet, bis man
   einmal neu verbindet – die Daten auf dem Gerät bleiben und werden dann hochgeladen. */
function fbAktiv() { return !!(fb.tagwerk && fb.uid && fb.keyB64 && fb.refresh && fb.projectId && fb.apiKey && !fb.neu); }
function fbAltesProjekt() { return !!(fb.uid && !fb.tagwerk); }

/* Tagwerk liegt auf derselben Adresse und merkt sich seine Firebase-Anmeldung in
   organizer_fbcfg. Ist Tagwerk hier angemeldet (neues Schlüsselverfahren v2),
   kann Heimklima ohne Passworteingabe mitfahren. Nur lesen, nie dort schreiben. */
function tagwerkCfg() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem('organizer_fbcfg') || 'null'); } catch (e) { return null; }
  if (!c || typeof c !== 'object') return null;
  const t = {
    apiKey: String(c.apiKey || '').trim(), projectId: String(c.projectId || '').trim(), email: String(c.email || '').trim(),
    uid: String(c.uid || ''), refresh: String(c.refresh || ''), keyB64: String(c.keyB64 || ''), an: !!c.on && (Number(c.v) || 1) >= 2
  };
  t.bereit = t.an && /^AIza[0-9A-Za-z_-]{30,50}$/.test(t.apiKey) && /^[a-z0-9-]{4,40}$/.test(t.projectId) &&
    /^[A-Za-z0-9]{10,128}$/.test(t.uid) && t.refresh.length > 20 && /^[A-Za-z0-9+/]{43}=$/.test(t.keyB64);
  return t;
}
function fbMerken() { schreiben(FB_SPEICHER, fb); }

/* Firebase bekommt als Passwort nur einen davon abgeleiteten Wert; daraus lässt
   sich der Datenschlüssel nicht zurückrechnen (anderes Salz) – auch nicht von Google.
   Gleiche Ableitung wie in Tagwerk, damit dasselbe Konto mit demselben Passwort passt. */
async function fbAnmeldewert(pass, mail) {
  const enc = new TextEncoder(), basis = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('alltag-anmeldung|' + mail.trim().toLowerCase()), iterations: 250000 }, basis, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/* Grundschlüssel genau wie Tagwerk (Stufe 2). Er wird als Text auf dem Gerät
   gemerkt, damit „angemeldet bleiben“ ohne erneute Passworteingabe geht. */
async function fbDatenschluessel(pass, uid) {
  const enc = new TextEncoder(), basis = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('alltag-schluessel-2|' + uid), iterations: 250000 }, basis, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
/* Heimklima verschlüsselt nicht direkt mit Tagwerks Schlüssel, sondern mit einem
   per HKDF davon abgeleiteten. So passt ein Heimklima-Dokument nie als Tagwerk-
   Eintrag (und umgekehrt), obwohl beide am selben Passwort hängen. */
async function fbSchluessel() {
  if (!fbSchl) {
    const basis = await crypto.subtle.importKey('raw', ausB64(fb.keyB64), 'HKDF', false, ['deriveKey']);
    fbSchl = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('heimklima'), info: new TextEncoder().encode('heimklima-daten-v1') },
      basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  return fbSchl;
}

/* Firebase meldet englische Kürzel – hier in verständliche Sätze */
function fbFehlerSatz(d, status) {
  const m = String((d && d.error && (d.error.message || d.error.status)) || '').split(' ')[0].replace(/:$/, '');
  const satz = {
    EMAIL_EXISTS: 'Für diese E-Mail gibt es schon ein Konto. Bitte „Anmelden“ nehmen.',
    EMAIL_NOT_FOUND: 'Kein Konto mit dieser E-Mail. Das Konto legst du in Tagwerk an (Einstellungen → Abgleich).',
    INVALID_PASSWORD: 'E-Mail oder Passwort stimmt nicht.', INVALID_LOGIN_CREDENTIALS: 'E-Mail oder Passwort stimmt nicht.',
    INVALID_EMAIL: 'Die E-Mail-Adresse sieht nicht richtig aus.', USER_DISABLED: 'Dieses Konto ist in Firebase gesperrt.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche. Firebase sperrt kurz – bitte später erneut versuchen.',
    OPERATION_NOT_ALLOWED: 'In der Firebase-Konsole ist „E-Mail/Passwort“ noch nicht eingeschaltet (Authentication → Sign-in method).',
    CONFIGURATION_NOT_FOUND: 'In der Firebase-Konsole ist Authentication noch nicht eingerichtet.',
    API_KEY_INVALID: 'Der apiKey stimmt nicht.', PERMISSION_DENIED: 'Die Firestore-Regeln lassen das nicht zu. Bitte in Tagwerk die Firestore-Regeln kopieren und in der Firebase-Konsole einsetzen.',
    NOT_FOUND: 'Projekt oder Datenbank nicht gefunden. Stimmt die Projekt-ID, und ist Firestore angelegt?',
    TOKEN_EXPIRED: 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.', INVALID_REFRESH_TOKEN: 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.',
    USER_NOT_FOUND: 'Das Firebase-Konto gibt es nicht mehr. Bitte in Tagwerk neu anmelden.'
  }[m];
  if (!satz && /API key not valid/i.test(JSON.stringify(d || {}))) return 'Der apiKey stimmt nicht.';
  return satz || ('Firebase meldet ' + (m || 'Fehler ' + status));
}

async function fbHolen(url, opt) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try {
    let res;
    try { res = await fetch(url, { ...opt, signal: ctl.signal, cache: 'no-store', credentials: 'omit' }); }
    catch (e) { throw new Error(e.name === 'AbortError' ? 'Firebase antwortet nicht (Zeitüberschreitung).' : 'Keine Verbindung zu Firebase.'); }
    let d = null; try { d = await res.json(); } catch (e) {}
    return { res, d };
  } finally { clearTimeout(to); }
}

/* Der Zugangs-Token gilt eine Stunde und wird mit dem Erneuerungs-Token frisch geholt */
async function fbTokenHolen() {
  fbTagwerkNachziehen();
  if (fbToken && Date.now() < fbTokenBis - 60000) return fbToken;
  const { res, d } = await fbHolen(FB_TOKEN + '?key=' + encodeURIComponent(fb.apiKey), {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(fb.refresh) });
  if (!res.ok || !d || !d.id_token) {
    const satz = fbFehlerSatz(d, res.status);
    if (/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED/.test(JSON.stringify(d || {}))) { fb.neu = true; fbMerken(); }
    throw new Error(satz);
  }
  fbToken = d.id_token; fbTokenBis = Date.now() + (Number(d.expires_in) || 3600) * 1000;
  if (d.refresh_token && d.refresh_token !== fb.refresh) { fb.refresh = d.refresh_token; fbMerken(); }
  return fbToken;
}

/* Über Tagwerk verbunden: Meldet man sich in Tagwerk neu an (etwa nach neuem
   Passwort), ändern sich Token und Schlüssel dort. Dasselbe Konto vorausgesetzt,
   übernimmt Heimklima sie still, statt mit einer abgelaufenen Anmeldung zu hängen. */
function fbTagwerkNachziehen() {
  if (fb.quelle !== 'tagwerk') return;
  const t = tagwerkCfg();
  if (!t || !t.bereit || t.uid !== fb.uid || t.projectId !== fb.projectId) return;
  if (t.refresh !== fb.refresh) { fb.refresh = t.refresh; fbToken = null; fb.neu = false; }
  if (t.keyB64 !== fb.keyB64) { fb.keyB64 = t.keyB64; fbSchl = null; }
  fbMerken();
}

const fbDocUrl = name => FB_DB + 'projects/' + encodeURIComponent(fb.projectId) + '/databases/(default)/documents/nutzer/' + encodeURIComponent(fb.uid) + '/heimklima/' + name;

async function fbLesen(name) {
  const { res, d } = await fbHolen(fbDocUrl(name), { headers: { Authorization: 'Bearer ' + await fbTokenHolen() } });
  if (res.status === 404 && d && d.error && d.error.status === 'NOT_FOUND' && /Document/i.test(d.error.message || '')) return { wert: null, zeit: null };
  if (!res.ok || !d) throw new Error(fbFehlerSatz(d, res.status));
  const f = d.fields || {};
  try {
    const iv = ausB64(f.iv.stringValue), daten = ausB64(f.data.stringValue);
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await fbSchluessel(), daten);
    return { wert: JSON.parse(new TextDecoder().decode(klar)), zeit: String(d.updateTime || '') };
  } catch (e) {
    const f = new Error('Die Daten in Firebase lassen sich mit diesem Passwort nicht entschlüsseln (Passwort in Tagwerk geändert oder zurückgesetzt?). Verbinde Heimklima neu oder fange mit „Daten dieses Geräts hochladen“ in Firebase neu an.');
    f.unlesbar = true; throw f;
  }
}

/* Nur den Stand (updateTime) eines Dokuments, ohne zu entschlüsseln – fürs Überschreiben */
async function fbZeit(name) {
  const { res, d } = await fbHolen(fbDocUrl(name), { headers: { Authorization: 'Bearer ' + await fbTokenHolen() } });
  if (res.status === 404) return null;
  if (!res.ok || !d) throw new Error(fbFehlerSatz(d, res.status));
  return String(d.updateTime || '');
}

/* Nach einem neuen Passwort sind die alten Daten unlesbar. Dann die Daten dieses
   Geräts mit dem neuen Schlüssel hochladen und die alten damit ersetzen. */
let fbUnlesbar = false;
async function fbNeuHochladen() {
  if (!await frage('Daten dieses Geräts hochladen?', 'Die bisherigen, nicht mehr lesbaren Daten in Firebase werden durch Dashboards, Verlauf und Script-Zugang dieses Geräts ersetzt.', 'Hochladen')) return;
  $('btnFbNeuHoch').disabled = true; meldung('mFb', 'Lade hoch …');
  try {
    const werte = { einst: cfg.key ? { url: cfg.url, key: cfg.key, stand: Date.now() } : {}, dash, verlauf: verlaufHolen() };
    for (const name of ['einst', 'dash', 'verlauf']) {
      for (let v = 0; v < 3; v++) {
        try { fbStand[name] = await fbSchreiben(name, werte[name], await fbZeit(name)); break; }
        catch (e) { if (!e.konflikt || v === 2) throw e; }
      }
    }
    schreiben(FB_STAND, fbStand); dashOffen = false; dashLokal();
    fbUnlesbar = false; fbFehlerWeg(); fbLetzt = Date.now();
    meldung('mFb', 'Hochgeladen. Andere Geräte melden sich einmal mit dem neuen Passwort an.', 'ok');
  } catch (e) { meldung('mFb', e.message, 'fehler'); }
  finally { $('btnFbNeuHoch').disabled = false; fbStatusZeigen(); zeigeEinrichtungWennOffen(); }
}
function zeigeEinrichtungWennOffen() { if (!$('einrichtung').hidden) zeigeEinrichtung(); }

$('btnFbNeuHoch').addEventListener('click', fbNeuHochladen);

async function fbSchreiben(name, wert, zeit) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const geheim = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await fbSchluessel(), new TextEncoder().encode(JSON.stringify(wert)));
  const bed = zeit ? 'currentDocument.updateTime=' + encodeURIComponent(zeit) : 'currentDocument.exists=false';
  const { res, d } = await fbHolen(fbDocUrl(name) + '?' + bed, {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + await fbTokenHolen(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { iv: { stringValue: zuB64(iv) }, data: { stringValue: zuB64(geheim) } } }) });
  if (!res.ok) {
    const st = d && d.error && d.error.status;
    /* Jemand anderes hat seit unserem Lesen geschrieben (oder das Dokument angelegt) */
    if (res.status === 409 || st === 'FAILED_PRECONDITION' || st === 'ALREADY_EXISTS' || st === 'ABORTED' || (zeit && res.status === 404)) { const e = new Error('Konflikt'); e.konflikt = true; throw e; }
    throw new Error(fbFehlerSatz(d, res.status));
  }
  return String((d && d.updateTime) || '');
}

/* Lesen → zusammenführen → nur wenn nötig schreiben. Bei Konflikt von vorn. */
async function fbAbgleich(name, mischen) {
  for (let versuch = 0; versuch < 4; versuch++) {
    const r = await fbLesen(name);
    const m = mischen(r.wert, r.zeit) || {};
    let zeit = r.zeit;
    if (m.hoch !== undefined) {
      try { zeit = await fbSchreiben(name, m.hoch, r.zeit); }
      catch (e) { if (e.konflikt) continue; throw e; }
    }
    fbStand[name] = zeit; schreiben(FB_STAND, fbStand);
    if (m.danach) m.danach();
    return;
  }
  throw new Error('Der Abgleich klappt gerade nicht – zu viele gleichzeitige Änderungen. Gleich noch einmal versuchen.');
}

/* Einstellungen: Der neuere Stand gewinnt. Ein Schlüssel, den das Script gerade
   abgelehnt hat, wird nicht aus Firebase zurückgeholt. */
function einstMischen(r) {
  const lokal = { url: cfg.url, key: cfg.key, stand: Number(lesen(CFG_STAND, 0)) || 0 };
  const gut = r && typeof r === 'object' && urlOk(String(r.url || '')) && /^[a-f0-9]{64}$/.test(String(r.key || ''));
  if (!gut) return lokal.key ? { hoch: lokal } : {};
  if (r.key !== lesen(ABGELEHNT, '') && (!lokal.key || Number(r.stand) > lokal.stand))
    return { danach() { cfg = { url: r.url, key: r.key, marke: cfg.url === r.url ? cfg.marke : '' }; cfgSchreiben(cfg); schreiben(CFG_STAND, Number(r.stand) || Date.now()); } };
  if (lokal.key && lokal.stand > Number(r.stand)) return { hoch: lokal };
  return {};
}
function schluesselAbgelehnt() { schreiben(ABGELEHNT, cfg.key); cfg.key = ''; cfgSchreiben(cfg); }

/* Dashboards: Eigene, noch nicht abgeglichene Änderungen gehen nur hoch, wenn
   seitdem kein anderes Gerät geschrieben hat – sonst gilt dessen Fassung. */
function dashMischen(r, zeit) {
  const fertig = () => { dashOffen = false; dashLokal(); };
  if (!r) return (dash.seiten.length || dashOffen) ? { hoch: dash, danach: fertig } : {};
  if (zeit && zeit === fbStand.dash && !dashOffen) return {};
  if (dashOffen && zeit === fbStand.dash) return { hoch: dash, danach: fertig };
  const ueberschrieben = dashOffen;
  return { danach() {
    dash = dashNorm(r); fertig();
    if (!festeSicht(sicht) && !dash.seiten.some(x => x.id === sicht)) sicht = 'raeume';
    if (!ziehen) { leisteZeichnen(); zeichnen(); }
    if (ueberschrieben) toast('Auf einem anderen Gerät geändert – diese Fassung wurde übernommen');
  } };
}

function verlaufMischen(r) {
  const alt = verlaufVereinen(r || {}, {}), neu = verlaufVereinen(verlaufHolen(), r || {});
  return { hoch: verlaufPunkte(neu) !== verlaufPunkte(alt) ? neu : undefined, danach() { verlaufSetzen(neu); } };
}

/* Alles abgleichen – höchstens einmal pro Minute, außer es wird verlangt */
async function fbAbgleichAlles(erzwingen) {
  if (!fbAktiv()) return;
  if (fbLaeuft) return erzwingen ? fbLaeuft : undefined;
  if (!erzwingen && Date.now() - fbLetzt < 60000) return;
  fbLaeuft = (async () => {
    try {
      await fbAbgleich('einst', einstMischen);
      await fbAbgleich('dash', dashMischen);
      await fbAbgleich('verlauf', verlaufMischen);
      fbLetzt = Date.now(); fbFehlerWeg(); fbUnlesbar = false;
    } catch (e) { fbUnlesbar = !!e.unlesbar; fbFehlerZeigen(e); if (erzwingen) throw e; }
    finally { fbLaeuft = null; fbStatusZeigen(); }
  })();
  return fbLaeuft;
}
function fbFehlerZeigen(e) { fbFehlerText = String(e && e.message || e).slice(0, 220); fbStatusZeigen(); }
function fbFehlerWeg() { fbFehlerText = ''; }

function fbStatusZeigen() {
  const an = fbAktiv();
  $('fbAus').hidden = an; $('fbAn').hidden = !an;
  if (!an) {
    const t = tagwerkCfg();
    $('fbTagwerk').hidden = !(t && t.bereit);
    if (t && t.bereit) $('fbTagwerkMail').textContent = t.email || 'deinem Konto';
    $('fbUmzug').hidden = !fbAltesProjekt();
    /* Vorbelegen: zuerst Tagwerks Projekt, sonst was hier zuletzt stand – aber nie
       das alte eigene Heimklima-Projekt */
    const alt = fbAltesProjekt() ? {} : fb;
    if (!$('fbPid').value) $('fbPid').value = (t && t.projectId) || alt.projectId || '';
    if (!$('fbKey').value) $('fbKey').value = (t && t.apiKey) || alt.apiKey || '';
    if (!$('fbMail').value) $('fbMail').value = (t && t.email) || fb.email || '';
    if (fb.neu) meldung('mFb', 'Die Firebase-Anmeldung ist abgelaufen. Bitte neu verbinden.', 'fehler');
    return;
  }
  $('btnFbNeuHoch').hidden = !fbUnlesbar;
  const uhr = fbLetzt ? new Date(fbLetzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
  $('fbStatus').textContent = 'Verbunden mit dem Tagwerk-Konto ' + fb.email + '. ' + (fbFehlerText ? 'Letzter Abgleich fehlgeschlagen: ' + fbFehlerText : uhr ? 'Zuletzt abgeglichen um ' + uhr + ' Uhr.' : 'Noch nicht abgeglichen.');
}

/* Anmelden mit dem Tagwerk-Konto. Registrieren gibt es nur in Tagwerk, damit das
   Konto dort sauber eingerichtet ist (Prüfwert, Zusammenführen). */
async function fbAnmelden() {
  const pid = $('fbPid').value.trim(), apiKey = $('fbKey').value.trim(), mail = $('fbMail').value.trim(), pass = $('fbPass').value;
  if (!/^[a-z0-9-]{4,40}$/.test(pid)) return meldung('mFb', 'Die Projekt-ID sieht nicht richtig aus (Kleinbuchstaben, Ziffern, Bindestriche).', 'fehler');
  if (!/^AIza[0-9A-Za-z_-]{30,50}$/.test(apiKey)) return meldung('mFb', 'Der apiKey sieht nicht richtig aus (beginnt mit AIza).', 'fehler');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return meldung('mFb', 'Die E-Mail-Adresse sieht nicht richtig aus.', 'fehler');
  if (!pass) return meldung('mFb', 'Bitte dein Tagwerk-Passwort eingeben.', 'fehler');
  $('btnFbAn').disabled = true; meldung('mFb', 'Melde an …');
  try {
    const { res, d } = await fbHolen(FB_AUTH + 'signInWithPassword?key=' + encodeURIComponent(apiKey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: mail, password: await fbAnmeldewert(pass, mail), returnSecureToken: true }) });
    if (!res.ok || !d || !d.localId) throw new Error(fbFehlerSatz(d, res.status));
    const schl = await fbDatenschluessel(pass, d.localId);
    await fbUebernehmen({ projectId: pid, apiKey, email: mail, uid: d.localId, refresh: d.refreshToken, keyB64: zuB64(await crypto.subtle.exportKey('raw', schl)), quelle: 'passwort' },
      d.idToken, Number(d.expiresIn) || 3600);
  } catch (e) { meldung('mFb', e.message, 'fehler'); }
  finally { $('btnFbAn').disabled = false; $('fbPass').value = ''; fbStatusZeigen(); }
}

/* Ohne Passwort: Anmeldung und Schlüssel von Tagwerk auf diesem Gerät übernehmen */
async function fbMitTagwerk() {
  const t = tagwerkCfg();
  if (!t || !t.bereit) { meldung('mFb', 'Tagwerk ist auf diesem Gerät nicht (mehr) beim Abgleich angemeldet.', 'fehler'); return fbStatusZeigen(); }
  $('btnFbTagwerk').disabled = true; meldung('mFb', 'Verbinde …');
  try { await fbUebernehmen({ projectId: t.projectId, apiKey: t.apiKey, email: t.email, uid: t.uid, refresh: t.refresh, keyB64: t.keyB64, quelle: 'tagwerk' }); }
  catch (e) { meldung('mFb', e.message, 'fehler'); }
  finally { $('btnFbTagwerk').disabled = false; fbStatusZeigen(); }
}

/* Gemeinsamer Abschluss beider Wege. fbStand leeren: Beim ersten Abgleich gibt es
   im neuen Projekt noch nichts, und die Daten dieses Geräts werden hochgeladen. */
async function fbUebernehmen(neu, token, gueltig) {
  fb = { ...neu, tagwerk: true };
  fbMerken(); fbSchl = null; fbToken = token || null; fbTokenBis = token ? Date.now() + gueltig * 1000 : 0;
  fbStand = {}; schreiben(FB_STAND, fbStand); fbUnlesbar = false;
  meldung('mFb', 'Verbunden. Gleiche ab …');
  await fbAbgleichAlles(true);
  meldung('mFb', 'Verbunden und abgeglichen.', 'ok');
  await nachFbAnmeldung();
}

/* Kam der Script-Zugang aus Firebase, gleich weiter zu den Räumen */
async function nachFbAnmeldung() {
  if (!cfg.key) return zeigeEinrichtung();
  try {
    const d = await rufen({ action: 'stat' }); tuyaStand = d.tuya || null; versionPruefen(d.version);
    if (tuyaStand && tuyaStand.hinterlegt && $('ansicht').hidden && !daten) { zeigeAnsicht(); laden(); return; }
  } catch (e) { if (e.zugang) { schluesselAbgelehnt(); meldung('m2', e.message, 'fehler'); } }
  zeigeEinrichtung();
}

function fbAbmelden() {
  fb = { projectId: fb.projectId, apiKey: fb.apiKey, email: fb.email };   // Projekt und E-Mail bleiben fürs nächste Anmelden stehen (betrifft Tagwerk nicht)
  fbMerken(); fbSchl = null; fbToken = null; fbStand = {}; schreiben(FB_STAND, fbStand); fbLetzt = 0; fbFehlerText = '';
}

$('fbForm').addEventListener('submit', e => { e.preventDefault(); fbAnmelden(); });
$('btnFbTagwerk').addEventListener('click', fbMitTagwerk);
$('btnFbJetzt').addEventListener('click', async () => {
  $('btnFbJetzt').disabled = true;
  try { await fbAbgleichAlles(true); meldung('mFb', 'Abgeglichen.', 'ok'); } catch (e) { meldung('mFb', e.message, 'fehler'); }
  finally { $('btnFbJetzt').disabled = false; }
});
$('btnFbAb').addEventListener('click', async () => {
  if (!await frage('Bei Firebase abmelden?', 'Dieses Gerät gleicht dann nicht mehr ab. Die Daten in Firebase und auf diesem Gerät bleiben erhalten.', 'Abmelden')) return;
  fbAbmelden(); meldung('mFb', 'Abgemeldet.'); fbStatusZeigen();
});

/* Solange die App sichtbar ist, alle 2 Minuten neu holen. Seltener schont das
   Tageskontingent bei Tuya und Google; im Hintergrund wird gar nicht abgerufen. */
setInterval(() => { if (document.visibilityState === 'visible' && !$('ansicht').hidden && !ziehen) laden(); }, 120000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('ansicht').hidden && daten && Date.now() - daten.zeit > 60000) { laden(); dashLaden(); }
});
