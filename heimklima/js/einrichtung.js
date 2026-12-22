'use strict';
/* Heimklima – Einrichtung: Script anlegen, verbinden, Tuya-Zugang.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Einrichtung ---------- */
function zeigeEinrichtung() {
  $('einrichtung').hidden = false; $('ansicht').hidden = true;
  $('btnLaden').hidden = true; $('btnBearb').hidden = true; $('btnStatExport').hidden = true;
  szenenZeigen();
  if ($('dlgRaum').open) $('dlgRaum').close();
  $('inUrl').value = cfg.url;
  const verbunden = !!cfg.key;
  $('s2').classList.toggle('fertig', verbunden);
  $('btnTrennen').hidden = !verbunden;
  $('btnVerb').textContent = verbunden ? 'Neu verbinden' : 'Verbinden';
  $('btnTuya').disabled = !verbunden;
  const hat = !!(tuyaStand && tuyaStand.hinterlegt);
  $('s3').classList.toggle('fertig', hat);
  $('btnTuyaWeg').hidden = !hat;
  $('tuyaStand').textContent = !verbunden ? 'Erst verbinden, dann den Zugang eintragen.' : hat ? '' : 'Noch kein Zugang hinterlegt.';
  $('tuyaStand').hidden = verbunden && hat;
  tuyaStatusZeigen();
  if (tuyaStand && tuyaStand.region) $('inTreg').value = tuyaStand.region;
  $('fertigKarte').hidden = !(verbunden && hat);
  fbStatusZeigen();
  $('sammelnKarte').hidden = !(verbunden && hat);
  $('tgKarte').hidden = !(verbunden && hat);
  $('klimaKarte').hidden = $('warnKarte').hidden = !(verbunden && hat);
  $('fensterAutoKarte').hidden = !(verbunden && hat);
  $('wartungKarte').hidden = !(verbunden && hat);
  $('alexaKarte').hidden = !(verbunden && hat) || alexa === false;
  $('ablaufZeile').hidden = !(verbunden && hat);
  if (verbunden && hat) { sammelnStandHolen(); tgStandHolen(); tuyaAutoPruefen(); klimaLaden(); zustandLaden(); fensterAutosLaden(); wartungLaden(); alexaLaden(); }
  $('btnFertig').textContent = daten ? 'Zurück' : 'Zu den Räumen';
  /* Ist alles eingerichtet, schrumpfen die Schritte auf eine Zeile mit „Ändern“ */
  const alles = verbunden && hat;
  $('einrTitel').textContent = 'Einrichten';
  $('kopfTitel').textContent = alles ? 'Einstellungen' : 'Heimklima';
  $('einrText').textContent = alles ? 'Alles eingerichtet. Zum Ändern einen Bereich mit „Ändern“ aufklappen.' : 'Heimklima spricht über ein eigenes Google-Script mit der Tuya-Cloud. Das richtest du einmal ein.';
  $('btnZurueckOben').hidden = true;
  /* Eingerichtet: Einstellungen als gruppierte Liste, jeder Bereich eine eigene Unterseite.
     Während der ersten Einrichtung bleiben die Schritte untereinander stehen. */
  $('einrichtung').classList.toggle('liste', alles);
  $('einrichtung').classList.toggle('unterseite', alles && !!einstSeite);
  document.querySelectorAll('#einrichtung [data-seite]').forEach(k => k.classList.toggle('seite-an', alles && k.dataset.seite === einstSeite));
  $('einrText').hidden = alles;
  $('btnEinstZurueck').hidden = !(alles && einstSeite);
  document.querySelector('#einrichtung .kopfkarte').hidden = alles && !einstSeite;     // in der Liste steht der Titel schon im Kopf
  if (alles && einstSeite) $('einrTitel').textContent = (EINST_SEITEN.find(x => x.key === einstSeite) || { titel: 'Einstellungen' }).titel;
  $('fertigKarte').classList.toggle('versteckt', alles && (!!daten || !!einstSeite));   // nach der ersten Einrichtung bleibt „Zu den Räumen“ stehen
  const zu = (id, wenn) => $(id).classList.toggle('zu', !alles && !!wenn && !einstOffen.has(id));
  zu('s1', verbunden); zu('s2', verbunden); zu('s3', hat);
  zu('fbKarte', (fbAktiv() || alles) && !fbUnlesbar && !fb.neu);
  $('kurzFb').textContent = fbAktiv() ? 'Abgleich über Tagwerk: ' + fb.email : fbAltesProjekt() ? 'Abgleich: bitte mit Tagwerk neu verbinden' : 'Abgleich über Tagwerk: nicht verbunden';
  $('kurzFb').classList.toggle('nein', !fbAktiv());
  const p = tuyaStand && tuyaStand.pruefung;
  $('kurzTuya').textContent = 'Tuya-Zugang hinterlegt' + (p && p.ok ? ', ' + p.geraete + ' Geräte' : '');
  steuerListeZeichnen();
  wunschListeZeichnen();
  if (alles) automationenLaden();          // für die Zeile „Automationen“, 5 Minuten zwischengespeichert
  einstUebersichtZeichnen();
  leisteZeichnen();
}

/* ---------- Einstellungen als Liste ----------
   Jede Zeile führt in eine Unterseite mit den bisherigen Karten (data-seite).
   Rechts steht kurz der Stand, farbig: grün eingerichtet, rot fehlt etwas, grau aus. */
let einstSeite = null, scriptVersion = '';
const EINST_SEITEN = [
  { gruppe: 'Verbindung', key: 'script', titel: 'Google-Script', text: () => scriptAlt ? ['offen', 'Veraltet'] : ['gut', 'Verbunden'] },
  { key: 'tuya', titel: 'Tuya', text: () => {
    const p = tuyaStand && tuyaStand.pruefung;
    return p && p.ok ? ['gut', p.geraete + (p.geraete === 1 ? ' Gerät' : ' Geräte')] : p ? ['offen', 'Fehler'] : ['gut', 'Hinterlegt']; } },
  { key: 'abgleich', titel: 'Abgleich über Tagwerk', text: () => fbAktiv() ? [fbFehlerText ? 'offen' : 'gut', fbFehlerText ? 'Fehler' : 'An'] : [fbAltesProjekt() ? 'offen' : 'aus', fbAltesProjekt() ? 'Neu verbinden' : 'Aus'] },
  { gruppe: 'Heizen', key: 'wunsch', titel: 'Wunschtemperaturen', text: () => {
    const n = daten ? daten.raeume.filter(r => wunschFuer(r.name)).length : 0;
    return ['', n ? (n === 1 ? '1 Raum' : n + ' Räume') : 'Keine']; } },
  { key: 'steuer', titel: 'Steuerbare Geräte', text: () => {
    const l = daten ? daten.geraete.filter(g => g.therm || g.lampe) : [];
    return ['', l.filter(g => !nurAnzeige(g)).length + ' von ' + l.length]; } },
  { key: 'fensterauto', titel: 'Fenster und Heizung', text: () => !fensterAutos ? ['', '']
    : !fensterAutos.length ? ['aus', 'Kein Raum'] : fensterRegel ? ['gut', '5 °C halten'] : fensterAutos.some(x => x.an) ? ['gut', 'Tuya-Automation'] : ['aus', 'Aus'] },
  { key: 'auto', titel: 'Automationen', text: () => ['', autos ? autos.filter(a => a.an).length + ' von ' + autos.length + ' an' : ''] },
  { gruppe: 'Benachrichtigen', key: 'telegram', titel: 'Telegram', text: () => {
    const t = tg;
    if (!t) return ['', ''];
    if (!t.hinterlegt) return ['aus', 'Kein Bot'];
    if (!t.chat) return ['offen', 'Chat fehlt'];
    return t.an && t.fehler ? ['offen', 'Fehler'] : t.an ? ['gut', 'Verbunden'] : ['aus', 'Warnung aus']; } },
  { key: 'alexa', titel: 'Alexa', text: () => !alexa ? ['', ''] : !alexa.hinterlegt ? ['aus', 'Nicht eingerichtet'] : alexa.fehler ? ['offen', 'Fehler'] : alexa.an ? ['gut', 'An'] : ['aus', 'Aus'] },
  { key: 'warnungen', titel: 'Warnungen', text: () => !klima ? ['', ''] : ['', klima.grenze + ' %, ' + grad(klima.warn.kaelte).replace(',0', '') + ' °C'] },
  { key: 'klima', titel: 'Wetter', text: () => !klima ? ['', ''] : ['', klima.ort.replace(/\s*\(.*\)$/, '')] },
  { gruppe: 'Haus', key: 'wartung', titel: 'Wartung', text: () => {
    if (!wartung) return ['', ''];
    const n = wartungFaellig().length;
    return n ? ['offen', n === 1 ? '1 fällig' : n + ' fällig'] : ['gut', 'Alles erledigt']; } },
  { gruppe: 'Daten', key: 'sammeln', titel: 'Verlauf und Statistik', text: () => {
    const an = !!(sammelnInfo && sammelnInfo.an);
    return !sammelnInfo ? ['', ''] : an && sammelnInfo.fehler ? ['offen', 'Fehler'] : an ? ['gut', 'An'] : ['aus', 'Aus']; } }
];
function einstUebersichtZeichnen() {
  const box = $('einstUebersicht');
  const liste = $('einrichtung').classList.contains('liste') && !einstSeite;
  box.hidden = !liste;
  if (!liste) return;
  const teile = [];
  let gruppe = null;
  for (const e of EINST_SEITEN) {
    const karten = [...document.querySelectorAll('#einrichtung [data-seite="' + e.key + '"]')];
    if (!karten.length || karten.every(k => k.hidden)) continue;
    if (e.gruppe) { gruppe = h('div', { class: 'einst-gruppe' }); teilen(teile, e.gruppe, gruppe); }
    const [art, text] = e.text();
    gruppe.append(h('button', { class: 'einst-zeile', type: 'button', 'data-einst': e.key, onclick: () => einstOeffnen(e.key) },
      h('span', { class: 'name' }, e.titel), h('span', { class: 'wert' + (art ? ' ' + art : '') }, text), PFEIL()));
  }
  /* App: Version und Updatesuche direkt in der Liste, ohne Unterseite */
  const app = h('div', { class: 'einst-gruppe' },
    h('div', { class: 'einst-zeile' }, h('span', { class: 'name' }, 'Version'), h('span', { class: 'wert' }, APP_VERSION || 'unbekannt')),
    h('button', { class: 'einst-zeile', type: 'button', id: 'btnUpdate', onclick: updateSuchen },
      h('span', { class: 'name link' }, 'Nach Updates suchen'), h('span', { class: 'wert' + (updateStand.art ? ' ' + updateStand.art : ''), 'aria-live': 'polite' }, updateStand.text)));
  teilen(teile, 'App', app);
  box.replaceChildren(...teile);
}
const PFEIL = () => symbol('M9 6l6 6-6 6', 'pfeil');
function teilen(teile, titel, gruppe) { teile.push(h('h2', { class: 'einst-titel' }, titel), gruppe); }
function einstOeffnen(key) {
  einstSeite = key; zeigeEinrichtung(); window.scrollTo(0, 0);
  const k = document.querySelector('#einrichtung .seite-an'); if (k) { const f = k.querySelector('button:not([hidden]), input, select'); if (f && key !== 'script') f.focus({ preventScroll: true }); }
}
$('btnEinstZurueck').addEventListener('click', () => {
  const war = einstSeite; einstSeite = null; zeigeEinrichtung();
  const z = document.querySelector('[data-einst="' + war + '"]'); if (z) z.focus({ preventScroll: true });
});
function wunschListeZeichnen() {
  const raeume = daten ? daten.raeume.filter(r => r.name !== 'Ohne Raum' && (r.temp !== null || r.therms.length)) : [];
  $('wunschKarte').hidden = !raeume.length || $('fertigKarte').hidden;
  const setzen = (raum, w) => { dash.wunsch = { ...(dash.wunsch || {}), [raum]: w }; dashGeaendert(); wunschListeZeichnen(); };
  $('wunschListe').replaceChildren(...raeume.map(r => {
    const w = wunschFuer(r.name);
    const stepper = (wert, feld) => h('div', { class: 'soll' },
      h('button', { type: 'button', 'aria-label': r.name + ' ' + feld + ' kälter', onclick: () => {
        const n = { min: w.min, max: w.max }; n[feld] = Math.max(10, n[feld] - 0.5); if (n.min > n.max) n.max = n.min; setzen(r.name, n); } }, '−'),
      h('output', {}, grad(wert), h('small', {}, ' °C')),
      h('button', { type: 'button', 'aria-label': r.name + ' ' + feld + ' wärmer', onclick: () => {
        const n = { min: w.min, max: w.max }; n[feld] = Math.min(26, n[feld] + 0.5); if (n.max < n.min) n.min = n.max; setzen(r.name, n); } }, '+'));
    return h('div', { class: 'luft' },
      h('div', { class: 'steuer-kopf' }, h('b', {}, r.name),
        h('button', { class: 'schalter', type: 'button', role: 'switch', 'aria-checked': String(!!w), 'aria-label': 'Wunschtemperatur ' + r.name,
          onclick: () => setzen(r.name, w ? { aus: true } : (wunschStandard(r.name) || { min: 19, max: 21 })) })),
      w ? h('div', { class: 'zeile', style: 'margin-top:6px;gap:14px' }, h('span', { class: 'klein leise' }, 'von'), stepper(w.min, 'min'), h('span', { class: 'klein leise' }, 'bis'), stepper(w.max, 'max')) : h('span', { class: 'leise klein' }, 'Kein Wunsch, keine Hinweise'));
  }));
}
const einstOffen = new Set();
document.querySelectorAll('[data-auf]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); einstOffen.add(b.dataset.auf); zeigeEinrichtung(); }));
$('btnZurueckOben').addEventListener('click', () => $('btnFertig').click());

/* Steuerbare Geräte: Heizkörper und Lampen mit Schalter „steuern“ */
function steuerListeZeichnen() {
  const l = daten ? daten.geraete.filter(g => g.therm || g.lampe).sort((a, b) => (b.therm - a.therm) || (a.raum || '~').localeCompare(b.raum || '~', 'de') || a.name.localeCompare(b.name, 'de')) : [];
  $('steuerKarte').hidden = !l.length || $('fertigKarte').hidden;
  $('steuerListe').replaceChildren(...l.map(g => {
    const zeile = h('div', { class: 'zeile-auto' },
      h('span', {}, mitRaum(g.name, g.raum), h('span', { class: 'art', style: 'display:block' }, g.therm ? 'Heizkörper' : 'Lampe')),
      h('button', { class: 'schalter', type: 'button', role: 'switch', 'aria-checked': String(!nurAnzeige(g)), 'aria-label': 'Steuern ' + g.name,
        onclick: () => { steuerungAus(g.id, !nurAnzeige(g)); steuerListeZeichnen(); } }));
    if (!g.lampe || !nurAnzeige(g) || !daten.szenen.length) return zeile;
    /* Lampe ohne direkte Steuerung: Szene fürs Ein- und Ausschalten wählen */
    const wahl = zustand => {
      const eigen = dash.lszenen && dash.lszenen[g.id] ? dash.lszenen[g.id][zustand] : null;
      const auto = szeneAuto(g, zustand);
      const sel = h('select', { 'aria-label': 'Szene zum ' + (zustand === 'an' ? 'Einschalten' : 'Ausschalten') + ' von ' + g.name },
        h('option', { value: '__auto' }, 'Automatisch: ' + (auto ? auto.name : 'keine gefunden')),
        h('option', { value: '__keine' }, 'Keine Szene'),
        ...daten.szenen.map(z => h('option', { value: z.id }, z.name)));
      sel.value = eigen === '' ? '__keine' : eigen || '__auto';
      sel.addEventListener('change', () => {
        const alt = (dash.lszenen && dash.lszenen[g.id]) || { an: null, aus: null };
        dash.lszenen = { ...(dash.lszenen || {}), [g.id]: { ...alt, [zustand]: sel.value === '__auto' ? null : sel.value === '__keine' ? '' : sel.value } };
        dashGeaendert(); zeichnen();
      });
      return h('label', { class: 'feld' }, h('span', {}, zustand === 'an' ? 'Einschalten mit Szene' : 'Ausschalten mit Szene'), sel);
    };
    return h('div', { class: 'luft' }, zeile, h('div', { style: 'display:grid;gap:8px;margin-top:6px' }, wahl('an'), wahl('aus')));
  }));
}

$('btnCode').addEventListener('click', async () => {
  /* Das Script besteht aus zwei Dateien: heimklima-script.gs und gemeinsam.js
     (Rechenlogik, die auch die App nutzt). Beide gehören zusammen ins Script. */
  try {
    const teile = await Promise.all(['heimklima-script.gs', 'gemeinsam.js'].map(async f => {
      const res = await fetch(f, { cache: 'no-store' }); if (!res.ok) throw 0; return res.text();
    }));
    await navigator.clipboard.writeText(teile[0] + '\n\n' + teile[1]);
    toast('Script-Code kopiert');
  } catch (e) { toast('Kopieren hat nicht geklappt – die Dateien heimklima-script.gs und gemeinsam.js liegen im Ordner der App.'); }
});

$('s2').addEventListener('submit', async e => {
  e.preventDefault();
  const url = $('inUrl').value.trim(), pass = $('inPass').value;
  if (!urlOk(url)) return meldung('m2', 'Die URL stimmt nicht. Sie beginnt mit https://script.google.com/macros/s/ und endet auf /exec.', 'fehler');
  if (pass.length < 10) return meldung('m2', 'Das Passwort braucht mindestens 10 Zeichen.', 'fehler');
  $('btnVerb').disabled = true; meldung('m2', 'Verbinde …');
  try {
    const neu = { url, key: await schluessel(pass) };
    const d = await rufen({ action: 'stat' }, neu);
    cfg = neu; cfgSchreiben(cfg); schreiben(CFG_STAND, Date.now()); schreiben(ABGELEHNT, ''); tuyaStand = d.tuya || null; versionPruefen(d.version);
    fbAbgleichAlles(true);
    $('inPass').value = '';
    meldung('m2', 'Verbunden.', 'ok');
  } catch (err) { meldung('m2', err.message, 'fehler'); }
  finally { $('btnVerb').disabled = false; zeigeEinrichtung(); }
});

$('btnTrennen').addEventListener('click', async () => {
  if (!await frage('Auf diesem Gerät trennen?', 'Script-URL und Schlüssel werden von diesem Gerät entfernt, die Firebase-Anmeldung auch. Script, Tuya-Zugang, Dashboards und die Daten in Firebase bleiben, wie sie sind.', 'Trennen')) return;
  /* Firebase mit abmelden – sonst brächte der nächste Abgleich den Zugang gleich zurück */
  fbAbmelden(); cfg = { url: '', key: '' }; tuyaStand = null; daten = null; cfgSchreiben(cfg);
  try { localStorage.removeItem(LETZTE); } catch (e) {}
  meldung('m2', 'Auf diesem Gerät getrennt.'); zeigeEinrichtung();
});

$('s3').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('inTid').value.trim(), secret = $('inTsec').value.trim();
  if (!/^[A-Za-z0-9]{10,64}$/.test(id)) return meldung('m3', 'Die Access ID sieht nicht richtig aus (nur Buchstaben und Ziffern).', 'fehler');
  if (!/^[A-Za-z0-9]{16,64}$/.test(secret)) return meldung('m3', 'Das Access Secret sieht nicht richtig aus (nur Buchstaben und Ziffern).', 'fehler');
  $('btnTuya').disabled = true; meldung('m3', 'Frage bei Tuya nach …');
  try {
    const d = await rufen({ action: 'tuyazugang', id, secret, region: $('inTreg').value });
    tuyaStand = d.tuya; $('inTid').value = '';
    meldung('m3', 'Zugang geprüft und im Script gespeichert.', 'ok');
  } catch (err) { meldung('m3', err.message, 'fehler'); }
  finally { $('inTsec').value = ''; zeigeEinrichtung(); }   // Secret nie im Feld stehen lassen
});

$('btnTuyaWeg').addEventListener('click', async () => {
  if (!await frage('Tuya-Zugang löschen?', 'Access ID und Secret werden aus dem Script gelöscht. Heimklima zeigt dann nichts mehr, bis du sie neu einträgst.', 'Löschen')) return;
  try { const d = await rufen({ action: 'tuyaloeschen' }); tuyaStand = d.tuya; meldung('m3', 'Zugang gelöscht.'); }
  catch (err) { meldung('m3', err.message, 'fehler'); }
  zeigeEinrichtung();
});

$('btnFertig').addEventListener('click', () => { zeigeAnsicht(); laden(); dashLaden(); });
$('btnEinst').addEventListener('click', () => { bearbeiten = false; einstSeite = null; zeigeEinrichtung(); window.scrollTo(0, 0); });

/* Versionen wie „2026.12.09-10“ als Zahlen vergleichen. Als Text verglichen wäre
   „-10“ kleiner als „-9“, weil „1“ vor „9“ kommt. */
function versionVergleich(a, b) {
  const teile = v => String(v || '').split(/[.-]/).map(x => Number(x) || 0);
  const x = teile(a), y = teile(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}
function versionPruefen(v) { scriptVersion = String(v || '').slice(0, 20); scriptAltSetzen(!v || versionVergleich(v, SCRIPT_MIN) < 0); }

/* ---------- Updates der App ----------
   Vergleicht die Version in dieser Seite mit der auf GitHub. GitHub Pages lässt
   Dateien bis zu 10 Minuten im Browser-Zwischenspeicher liegen; deshalb holt
   „Aktualisieren“ jede Datei einmal am Zwischenspeicher vorbei, bevor die Seite
   neu lädt. Sonst kämen neue und alte Dateien gemischt an. */
let updateStand = { art: '', text: '' };
function updateStandSetzen(art, text) { updateStand = { art, text }; einstUebersichtZeichnen(); }
async function onlineVersion() {
  const res = await fetch('index.html', { cache: 'no-store' });
  if (!res.ok) throw new Error('GitHub antwortet mit Fehler ' + res.status + '.');
  const m = (await res.text()).match(/<meta name="app-version" content="([0-9.-]{6,20})">/);
  if (!m) throw new Error('Keine Versionsangabe gefunden.');
  return m[1];
}
async function updateSuchen() {
  updateStandSetzen('', 'Suche …');
  let neu;
  try { neu = await onlineVersion(); }
  catch (e) { updateStandSetzen('offen', 'Nicht erreichbar'); toast(e.message.startsWith('GitHub') || e.message.startsWith('Keine') ? e.message : 'Keine Verbindung zu GitHub.'); return; }
  if (versionVergleich(neu, APP_VERSION) <= 0) return updateStandSetzen('gut', 'Aktuell');
  updateStandSetzen('offen', 'Neu: ' + neu);
  if (await frage('Update auf ' + neu + '?', 'Heimklima lädt die neue Fassung und startet neu. Deine Einstellungen und Seiten bleiben.', 'Aktualisieren')) appAktualisieren();
}
async function appAktualisieren() {
  updateStandSetzen('', 'Lädt …');
  const dateien = ['./', 'index.html', 'stil.css', 'gemeinsam.js', 'manifest.webmanifest', 'sw.js', ...[...document.scripts].map(x => x.getAttribute('src')).filter(Boolean)];
  await Promise.all([...new Set(dateien)].map(f => fetch(f, { cache: 'reload' }).catch(() => null)));
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) {}
  location.reload();
}
