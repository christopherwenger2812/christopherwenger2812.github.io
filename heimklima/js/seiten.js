'use strict';
/* Heimklima – Eigene Seiten, Dashboards und Kacheln, Verlauf.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Seiten und Dashboards ----------
   Aufbau: { v: 1, seiten: [{ id, name, kacheln: [{ id, typ, ref, groesse }] }] }
   typ: geraet (ref = Geräte-ID), raum (ref = Raumname), szene (ref = Szenen-ID), verlauf (ref = Raumname)
   groesse: k (klein), b (breit), g (groß) */
const TYPEN = ['geraet', 'raum', 'szene', 'verlauf', 'aktion'], AKTIONEN = ['abwesend'], GROESSEN = ['k', 'b', 'g'];
const neueId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* Alles, was vom Script oder aus dem Speicher kommt, wird hier geprüft und
   zurechtgestutzt – kaputte Einträge fallen raus, statt die App zu blockieren */
function dashNorm(d) {
  const seiten = [];
  for (const sx of (d && Array.isArray(d.seiten) ? d.seiten : []).slice(0, 30)) {
    if (!sx || typeof sx !== 'object') continue;
    const id = /^[a-z0-9]{4,20}$/.test(sx.id) ? sx.id : neueId();
    const kacheln = [];
    for (const k of (Array.isArray(sx.kacheln) ? sx.kacheln : []).slice(0, 80)) {
      if (!k || !TYPEN.includes(k.typ) || typeof k.ref !== 'string' || !k.ref || k.ref.length > 60) continue;
      if (k.typ === 'aktion' && !AKTIONEN.includes(k.ref)) continue;
      kacheln.push({ id: /^[a-z0-9]{4,20}$/.test(k.id) ? k.id : neueId(), typ: k.typ, ref: k.ref, groesse: GROESSEN.includes(k.groesse) ? k.groesse : 'k' });
    }
    seiten.push({ id, name: String(sx.name || 'Seite').slice(0, 30), kacheln });
  }
  /* ohne: Geräte, die nur angezeigt und nicht gesteuert werden */
  const ohne = (d && Array.isArray(d.ohne) ? d.ohne : []).filter(x => typeof x === 'string' && /^[A-Za-z0-9]{6,40}$/.test(x)).slice(0, 300);
  /* wunsch: Wunschtemperatur je Raum { min, max } oder { aus: true } für „kein Wunsch“ */
  const wunsch = {};
  for (const [r, w] of Object.entries(d && d.wunsch && typeof d.wunsch === 'object' ? d.wunsch : {}).slice(0, 60)) {
    if (!w || typeof w !== 'object') continue;
    if (w.aus === true) { wunsch[String(r).slice(0, 40)] = { aus: true }; continue; }
    const mn = Number(w.min), mx = Number(w.max);
    if (Number.isFinite(mn) && Number.isFinite(mx) && mn >= 10 && mx <= 26 && mn <= mx) wunsch[String(r).slice(0, 40)] = { min: mn, max: mx };
  }
  /* lszenen: Szenen zum Schalten von Lampen, die Tuya nicht direkt steuern lässt; '' = keine */
  const lszenen = {};
  for (const [id, z] of Object.entries(d && d.lszenen && typeof d.lszenen === 'object' ? d.lszenen : {}).slice(0, 200)) {
    if (!/^[A-Za-z0-9]{6,40}$/.test(id) || !z || typeof z !== 'object') continue;
    const ok = x => typeof x === 'string' && (x === '' || /^[A-Za-z0-9]{1,40}$/.test(x));
    lszenen[id] = { an: ok(z.an) ? z.an : null, aus: ok(z.aus) ? z.aus : null };
  }
  /* grundriss: Lage der Räume in der Grundriss-Ansicht (js/grundriss.js) */
  return { v: 1, seiten, ohne, wunsch, lszenen, grundriss: planNorm(d && d.grundriss) };
}

const lokal = lesen(DASH_LOKAL, {});
let dash = dashNorm(lokal.dash), dashStand = String(lokal.stand || ''), dashOffen = !!lokal.offen;
let sicht = String(lesen(SICHT, 'raeume')), bearbeiten = false;

function dashLokal() { schreiben(DASH_LOKAL, { dash, stand: dashStand, offen: dashOffen }); }

async function dashLaden() {
  if (fbAktiv()) return fbAbgleichAlles();
  /* Ungespeicherte Änderungen von diesem Gerät gehen vor – sie werden gleich nachgeschickt */
  if (dashOffen) return dashSpeichernJetzt();
  try {
    const d = await rufen({ action: 'dashlesen' });
    if (d.dash) dash = dashNorm(d.dash);
    dashStand = String(d.stand || ''); dashLokal(); leisteZeichnen(); zeichnen();
  } catch (err) { /* ohne Verbindung bleibt die Fassung auf dem Gerät */ }
}

/* Änderungen sammeln und nach kurzer Pause speichern */
let dashZeit;
function dashGeaendert() {
  dashOffen = true; dashLokal();
  clearTimeout(dashZeit); dashZeit = setTimeout(dashSpeichernJetzt, 1200);
}
let dashSpeichert = false;
async function dashSpeichernJetzt() {
  if (dashSpeichert) return;
  dashSpeichert = true;
  try {
    if (fbAktiv()) {
      try { await fbAbgleich('dash', dashMischen); fbFehlerWeg(); }
      catch (e) { fbFehlerZeigen(e); toast('Noch nicht gespeichert – wird nachgeholt, sobald Firebase erreichbar ist'); }
      return;
    }
    const d = await rufen({ action: 'dashspeichern', dash: JSON.stringify(dash), basis: dashStand });
    dashStand = String(d.stand || ''); dashOffen = false; dashLokal();
  } catch (err) {
    if (err.antwort && err.antwort.konflikt) {
      /* Ein anderes Gerät war schneller: dessen Fassung übernehmen, damit nichts überschrieben wird */
      dash = dashNorm(err.antwort.dash); dashStand = String(err.antwort.stand || ''); dashOffen = false; dashLokal();
      if (!festeSicht(sicht) && !dash.seiten.some(x => x.id === sicht)) sicht = 'raeume';
      leisteZeichnen(); zeichnen();
      toast('Auf einem anderen Gerät geändert – diese Fassung wurde übernommen');
    } else if (!err.zugang) toast('Noch nicht gespeichert – wird nachgeholt, sobald das Script erreichbar ist');
  } finally { dashSpeichert = false; }
}

function aktSeite() { return dash.seiten.find(x => x.id === sicht) || null; }
/* Feste Ansichten: Räume, Statistik und „seiten“ (Eigene Seiten, solange es keine gibt) */
function festeSicht(id) { return id === 'raeume' || id === 'statistik' || id === 'seiten'; }
const LETZTE_SEITE = 'heimklima_seite';

/* Die Leiste zeigt nur noch die eigenen Seiten – Räume und Statistik stehen unten */
function leisteZeichnen() {
  if (!festeSicht(sicht) && !aktSeite()) sicht = dash.seiten.length ? dash.seiten[0].id : 'seiten';
  const reiter = (id, text) => h('button', { class: 'reiter', type: 'button', 'aria-current': sicht === id ? 'page' : null, onclick: () => sichtWechseln(id) }, text);
  $('leiste').replaceChildren(...dash.seiten.map(x => reiter(x.id, x.name)),
    h('button', { class: 'reiter neu', type: 'button', onclick: seiteNeu, 'aria-label': 'Neue Seite anlegen' }, '+ Seite'));
  $('leiste').hidden = !dash.seiten.length;
  $('seitenLeer').hidden = sicht !== 'seiten';
  $('btnBearb').hidden = festeSicht(sicht) || !$('einrichtung').hidden;
  $('btnBearb').setAttribute('aria-pressed', String(bearbeiten));
  navZeigen();
}

function sichtWechseln(id) {
  sicht = id; bearbeiten = false; schreiben(SICHT, id);
  if (!festeSicht(id)) schreiben(LETZTE_SEITE, id);
  $('raumAnsicht').hidden = id !== 'raeume'; $('statistikAnsicht').hidden = id !== 'statistik'; $('seitenAnsicht').hidden = id === 'raeume' || id === 'statistik';
  if (id === 'statistik') statistikLaden();
  leisteZeichnen(); zeichnen();
  window.scrollTo(0, 0);
}

function zeigeAnsicht() {
  $('einrichtung').hidden = true; $('ansicht').hidden = false;
  $('btnLaden').hidden = false;
  sichtWechseln(sicht);
}

/* ---------- Navigation unten ----------
   Sichtbar, sobald Script und Tuya eingerichtet sind. Während der ersten
   Einrichtung fehlt sie, dort führt „Zu den Räumen“ weiter. */
function navZeigen() {
  const bereit = !!(cfg.key && tuyaStand && tuyaStand.hinterlegt) || !!daten;
  $('unten').hidden = !bereit;
  document.body.classList.toggle('mit-nav', bereit);
  const aktiv = !$('einrichtung').hidden ? 'einst' : sicht === 'raeume' || sicht === 'statistik' ? sicht : 'seiten';
  document.querySelectorAll('#unten [data-nav]').forEach(b => { if (b.dataset.nav === aktiv) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
document.querySelectorAll('#unten [data-nav]').forEach(b => b.addEventListener('click', () => {
  const ziel = b.dataset.nav;
  if (ziel === 'einst') return;              // Einstellungen: eigener Klick-Handler in der Einrichtung
  let id = ziel;
  if (ziel === 'seiten') {
    const letzte = String(lesen(LETZTE_SEITE, ''));
    id = dash.seiten.some(x => x.id === letzte) ? letzte : dash.seiten.length ? dash.seiten[0].id : 'seiten';
  }
  if (!$('einrichtung').hidden) { sicht = id; zeigeAnsicht(); if (!daten) { laden(); dashLaden(); } return; }
  sichtWechseln(id);
}));
$('btnErsteSeite').addEventListener('click', () => seiteNeu());

function nameAbfragen(titel, ok, wert) {
  return new Promise(fertig => {
    const d = $('dlgName');
    $('dnTitel').textContent = titel; $('dnOk').textContent = ok; $('dnName').value = wert || '';
    const ende = w => { d.close(); $('dnForm').onsubmit = $('dnAbbr').onclick = null; fertig(w); };
    $('dnForm').onsubmit = e => { e.preventDefault(); const n = $('dnName').value.trim().slice(0, 30); if (n) ende(n); };
    $('dnAbbr').onclick = () => ende(null); d.oncancel = () => ende(null);
    d.showModal(); $('dnName').focus();
  });
}

async function seiteNeu() {
  if (dash.seiten.length >= 30) return toast('Mehr als 30 Seiten gehen nicht');
  const name = await nameAbfragen('Neue Seite', 'Anlegen');
  if (!name) return;
  const sx = { id: neueId(), name, kacheln: [] };
  dash.seiten.push(sx); dashGeaendert();
  sichtWechseln(sx.id); bearbeiten = true; leisteZeichnen(); zeichnen();
}

$('btnBearb').addEventListener('click', () => { bearbeiten = !bearbeiten; leisteZeichnen(); zeichnen(); });
$('btnBearbFertig').addEventListener('click', () => { bearbeiten = false; leisteZeichnen(); zeichnen(); });
$('btnUmbenennen').addEventListener('click', async () => {
  const sx = aktSeite(); if (!sx) return;
  const name = await nameAbfragen('Seite umbenennen', 'Umbenennen', sx.name);
  if (name && name !== sx.name) { sx.name = name; dashGeaendert(); leisteZeichnen(); }
});
$('btnSeiteWeg').addEventListener('click', async () => {
  const sx = aktSeite(); if (!sx) return;
  if (!await frage('Seite „' + sx.name + '“ löschen?', 'Die Seite und ihre ' + sx.kacheln.length + ' Kacheln werden gelöscht. Deine Geräte bleiben, wie sie sind.', 'Löschen')) return;
  dash.seiten = dash.seiten.filter(x => x.id !== sx.id); dashGeaendert();
  sichtWechseln('raeume'); toast('Seite gelöscht');
});

/* ---------- Kacheln ---------- */
const kachelNodes = new Map();

function seiteZeichnen() {
  const sx = aktSeite(), box = $('raster');
  $('seitenAnsicht').classList.toggle('bearbeiten', bearbeiten);
  kachelNodes.clear(); box.replaceChildren();
  if (!sx) return;
  for (const k of sx.kacheln) { const n = kachelBauen(k); kachelNodes.set(k.id, n); box.append(n); }
  if (bearbeiten || !sx.kacheln.length)
    box.append(h('button', { class: 'karte kachel neu', type: 'button', onclick: kachelDialog }, '+ Kachel hinzufügen'));
}

function werkzeug(k) {
  const naechste = { k: 'b', b: 'g', g: 'k' }, namen = { k: 'Klein', b: 'Breit', g: 'Groß' };
  return h('div', { class: 'werkzeug' },
    h('button', { class: 'wz griff', type: 'button', 'aria-label': 'Ziehen zum Verschieben', title: 'Ziehen zum Verschieben', onpointerdown: e => ziehStart(e, k) },
      svgIcon('M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01')),
    h('button', { class: 'wz', type: 'button', 'aria-label': 'Größe: ' + namen[k.groesse] + ', tippen für ' + namen[naechste[k.groesse]],
      onclick: () => { k.groesse = naechste[k.groesse]; dashGeaendert(); zeichnen(); } }, namen[k.groesse][0]),
    h('button', { class: 'wz', type: 'button', 'aria-label': 'Kachel entfernen',
      onclick: () => { const sx = aktSeite(); sx.kacheln = sx.kacheln.filter(x => x.id !== k.id); dashGeaendert(); zeichnen(); } },
      svgIcon('M6 6l12 12M18 6L6 18')));
}
function svgIcon(d) { const v = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); v.append(s('path', { d })); return v; }

function kachelBauen(k) {
  const g = k.groesse;
  const huelle = (klasse, ...inhalt) => h('article', { class: 'karte kachel ' + g + (klasse ? ' ' + klasse : ''), 'data-id': k.id }, werkzeug(k), ...inhalt);
  if (k.typ === 'aktion' && k.ref === 'abwesend') {
    const an = !!(abwesend && abwesend.an);
    return huelle(an ? 'lampe-an' : '', h('p', { class: 'unter' }, 'Aktion'), h('h3', {}, an ? 'Abwesend ist an' : 'Abwesend'),
      h('p', { class: 'unter' }, an ? 'Heizkörper auf ' + (abwesend.grad || 16) + ' °C' : 'Alle Heizkörper auf 16 °C'),
      h('div', { class: 'fuss bedienen' }, h('button', { class: 'knopf' + (an ? '' : ' haupt'), type: 'button', onclick: () => abwesendSchalten(!an) }, an ? 'Zurück' : 'Einschalten')));
  }
  if (k.typ === 'szene') {
    const z = daten.szenen.find(x => x.id === k.ref);
    if (!z) return huelle('fehlt', h('h3', {}, 'Szene nicht gefunden'), h('p', { class: 'unter' }, 'Wurde sie in der Tuya-App gelöscht?'));
    const n = huelle('szene', h('p', { class: 'unter' }, 'Szene'), h('h3', {}, z.name), h('p', { class: 'unter fuss' }, 'Tippen zum Auslösen'));
    n.setAttribute('role', 'button'); n.tabIndex = 0;
    const los = e => { if (!bearbeiten && !e.target.closest('.werkzeug')) szene(z); };
    n.addEventListener('click', los); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); los(e); } });
    return n;
  }
  if (k.typ === 'raum' || k.typ === 'verlauf') {
    const r = daten.raeume.find(x => x.name === k.ref);
    if (k.typ === 'verlauf') return huelle('', h('h3', {}, k.ref), h('p', { class: 'unter' }, 'Temperatur, letzte ' + (g === 'k' ? '12' : '24') + ' Stunden'), verlaufDiagramm(k.ref, g === 'k' ? 12 : 24));
    if (!r) return huelle('fehlt', h('h3', {}, k.ref), h('p', { class: 'unter' }, 'Diesen Raum meldet Tuya gerade nicht.'));
    /* Wie die Raumkacheln: Lage als Farbe und Wort, Wunsch-Skala */
    const lage = raumLage(r);
    const n = huelle('raum-k', h('h3', {}, r.name), lage.text ? h('span', { class: 'lage' }, lage.text) : null,
      r.temp !== null ? h('div', { class: g === 'k' ? 'mittel' : 'gross' }, grad(r.temp), h('small', {}, '°C')) : null,
      skala(r), raumWerte(r));
    n.dataset.lage = lage.art;
    if (g !== 'k') { for (const t of r.therms) n.append(thermZeile(t)); }
    if (g === 'g') { for (const l of r.lampen) n.append(lampenZeile(l)); }
    return n;
  }
  const d = daten.nachId.get(k.ref);
  if (!d) return huelle('fehlt', h('h3', {}, 'Gerät nicht gefunden'), h('p', { class: 'unter' }, 'Wurde es in der Tuya-App entfernt?'));
  const kopf = h('div', { class: 'steuer-kopf' }, h('span', {}, h('h3', {}, d.name), h('span', { class: 'unter' }, d.raum || d.art)), d.online ? null : h('span', { class: 'aus' }, 'offline'));
  if (d.therm) {
    const n = huelle('pegel', kopf,
      h('div', { class: 'mittel' }, grad(d.temp), h('small', {}, '°C')), h('span', { class: 'unter' }, 'Ist im Raum'),
      h('div', { class: 'fuss' }, h('span', { class: 'unter' }, 'Soll' + (nurAnzeige(d) ? ' (nur anzeigen)' : '')), sollSteuer(d)), g !== 'k' ? modusSteuer(d) : null);
    n.style.setProperty('--pegel', tempFarbe(d.temp));
    return n;
  }
  if (d.lampe) {
    const n = huelle(d.an ? 'lampe-an' : '', h('div', { class: 'steuer-kopf' }, g !== 'k' ? lampenKopf(d, h('h3', {}, d.name)) : h('span', {}, h('h3', {}, d.name), h('span', { class: 'unter' }, lampenText(d).replace(' – Helligkeit: antippen', ''))), schalter(d)),
      g !== 'k' ? h('div', { class: 'fuss' }, hellSteuer(d)) : null);
    return n;
  }
  if (d.fenster !== null) return huelle('', kopf, h('div', { class: 'mittel fuss' + (d.fenster ? ' offen' : '') }, d.fenster ? 'Offen' : 'Zu'));
  if (d.temp !== null || d.feuchte !== null) return huelle('', kopf,
    d.temp !== null ? h('div', { class: 'mittel' }, grad(d.temp), h('small', {}, '°C')) : null,
    d.feuchte !== null ? h('div', { class: 'werte fuss' }, h('span', {}, 'Feuchte ', h('b', {}, Math.round(d.feuchte) + ' %'))) : null);
  if (d.praesenz !== null) return huelle('', kopf, h('div', { class: 'mittel fuss' }, d.praesenz ? 'Jemand da' : 'Niemand'));
  return huelle('', kopf, h('p', { class: 'unter fuss' }, d.online ? 'Online' : 'Offline'));
}

/* Kachel-Dialog: erst die Art wählen, dann das Gerät, den Raum oder die Szene */
let dkArt = 'geraet';
function kachelDialog() {
  if (!daten) return toast('Erst Geräte laden');
  dkListeZeichnen(); $('dlgKachel').showModal();
}
$('dkArten').addEventListener('click', e => {
  const b = e.target.closest('[data-art]'); if (!b) return;
  dkArt = b.dataset.art; $('dkArten').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
  dkListeZeichnen();
});
$('dkZu').addEventListener('click', () => $('dlgKachel').close());
function dkListeZeichnen() {
  let eintraege = [];
  if (dkArt === 'geraet') eintraege = [...daten.geraete].sort((a, b) => (a.raum || '~').localeCompare(b.raum || '~', 'de') || a.name.localeCompare(b.name, 'de'))
    .map(g => ({ ref: g.id, name: g.name, unter: (g.raum ? g.raum + ', ' : '') + g.art }));
  else if (dkArt === 'raum' || dkArt === 'verlauf') eintraege = daten.raeume.filter(r => r.name !== 'Ohne Raum' && (dkArt === 'raum' || r.temp !== null))
    .map(r => ({ ref: r.name, name: r.name, unter: r.liste.length + ' Geräte' + (r.temp !== null ? ', ' + grad(r.temp) + ' °C' : '') }));
  else if (dkArt === 'aktion') eintraege = [{ ref: 'abwesend', name: 'Abwesend', unter: 'Alle Heizkörper auf 16 °C und zurück' }];
  else eintraege = daten.szenen.map(z => ({ ref: z.id, name: z.name, unter: 'Szene aus der Tuya-App' }));
  $('dkListe').replaceChildren(...(eintraege.length ? eintraege.map(x => h('button', { type: 'button', onclick: () => kachelDazu(dkArt, x.ref, x.name) }, x.name, h('span', {}, x.unter)))
    : [h('p', { class: 'leise klein' }, dkArt === 'szene' ? 'Tuya meldet keine Szenen. Lege sie in der Tuya-App unter „Szenen“ an.' : 'Nichts gefunden.')]));
}
function kachelDazu(typ, ref, name) {
  const sx = aktSeite(); if (!sx) return;
  if (sx.kacheln.length >= 80) return toast('Mehr als 80 Kacheln pro Seite gehen nicht');
  /* Verlauf und Räume mit Steuerung brauchen Platz, darum starten sie breit */
  sx.kacheln.push({ id: neueId(), typ, ref, groesse: typ === 'verlauf' ? 'b' : 'k' });
  dashGeaendert(); $('dlgKachel').close(); zeichnen(); toast('„' + name + '“ hinzugefügt');
}

/* Ziehen: Beim Ziehen wird nur das Ziel markiert, umsortiert wird beim Loslassen.
   Live umsortieren springt bei gemischten Größen hin und her, weil „dense“ das
   Raster nach jedem Tausch neu packt und dann eine andere Kachel unter dem Finger liegt.
   Nahe am oberen oder unteren Rand scrollt die Seite mit, damit auch weit
   entfernte Plätze erreichbar sind. */
let ziehen = null;
function ziehStart(e, k) {
  if (!bearbeiten) return;
  e.preventDefault();
  ziehen = { id: k.id, ziel: null, y: e.clientY, x: e.clientX };
  kachelNodes.get(k.id).classList.add('zieht');
  window.addEventListener('pointermove', ziehBewegen);
  window.addEventListener('pointerup', ziehEnde, { once: true });
  window.addEventListener('pointercancel', ziehAbbruch, { once: true });
  requestAnimationFrame(ziehScrollen);
}
function zielSetzen(id) {
  if (!ziehen || ziehen.ziel === id) return;
  if (ziehen.ziel && kachelNodes.get(ziehen.ziel)) kachelNodes.get(ziehen.ziel).classList.remove('ziel');
  ziehen.ziel = id;
  if (id && kachelNodes.get(id)) kachelNodes.get(id).classList.add('ziel');
}
function zielPruefen() {
  const el = document.elementFromPoint(ziehen.x, ziehen.y);
  const kn = el && el.closest('.kachel[data-id]');
  zielSetzen(kn && kn.dataset.id !== ziehen.id ? kn.dataset.id : null);
}
function ziehBewegen(e) { if (!ziehen) return; ziehen.x = e.clientX; ziehen.y = e.clientY; zielPruefen(); }
function ziehScrollen() {
  if (!ziehen) return;
  const rand = 80, y = ziehen.y, hoch = window.innerHeight;
  const schritt = y < rand ? -Math.ceil((rand - y) / 6) : y > hoch - rand ? Math.ceil((y - (hoch - rand)) / 6) : 0;
  if (schritt) { window.scrollBy(0, schritt); zielPruefen(); }
  requestAnimationFrame(ziehScrollen);
}
function ziehAufraeumen() {
  window.removeEventListener('pointermove', ziehBewegen);
  window.removeEventListener('pointerup', ziehEnde);
  window.removeEventListener('pointercancel', ziehAbbruch);
  const n = ziehen && kachelNodes.get(ziehen.id); if (n) n.classList.remove('zieht');
  zielSetzen(null);
}
function ziehAbbruch() { ziehAufraeumen(); ziehen = null; }
function ziehEnde() {
  if (!ziehen) return;
  const { id, ziel } = ziehen;
  ziehAufraeumen(); ziehen = null;
  const sx = aktSeite(); if (!sx || !ziel) return;
  const von = sx.kacheln.findIndex(x => x.id === id), nach = sx.kacheln.findIndex(x => x.id === ziel);
  if (von < 0 || nach < 0) return;
  /* Nach unten gezogen landet die Kachel hinter dem Ziel, nach oben davor */
  const [item] = sx.kacheln.splice(von, 1); sx.kacheln.splice(nach, 0, item);
  dashGeaendert(); zeichnen();
}

/* ---------- Verlauf ----------
   Temperaturen werden auf diesem Gerät gesammelt, solange die App offen ist:
   je Raum ein Wert pro 10 Minuten, 3 Tage lang. */
function verlaufMerken() {
  const v = verlaufHolen(), jetzt = Math.floor(Date.now() / 600000), grenze = jetzt - 30 * 144;
  for (const r of daten.raeume) {
    if (r.temp === null || r.name === 'Ohne Raum') continue;
    const a = Array.isArray(v[r.name]) ? v[r.name].filter(p => Array.isArray(p) && p[0] > grenze) : [];
    if (a.length && a[a.length - 1][0] === jetzt) a[a.length - 1][1] = r.temp; else a.push([jetzt, r.temp]);
    v[r.name] = a;
  }
  for (const k of Object.keys(v)) if (!Array.isArray(v[k]) || !v[k].length || v[k][v[k].length - 1][0] < grenze) delete v[k];
  verlaufSetzen(verlaufVereinen(v, {}));
}

function verlaufDiagramm(raum, stunden) {
  const roh = (verlaufHolen()[raum] || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const jetzt = Math.floor(Date.now() / 600000), start = jetzt - stunden * 6;
  const pkt = roh.filter(p => p[0] >= start);
  const box = h('div', { class: 'verlauf' });
  if (pkt.length < 2) { box.append(h('p', { class: 'unter fuss' }, 'Noch zu wenige Werte. Heimklima sammelt die Temperatur, solange die App offen ist.')); return box; }
  const werte = pkt.map(p => p[1]);
  const lo = Math.floor(Math.min(...werte) - .5), hi = Math.ceil(Math.max(...werte) + .5);
  const B = 300, H = 120, x = t => (t - start) / (jetzt - start || 1) * B, y = v => 6 + (hi - v) / ((hi - lo) || 1) * (H - 12);
  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Temperatur im ' + raum + ' von ' + grad(Math.min(...werte)) + ' bis ' + grad(Math.max(...werte)) + ' Grad' });
  for (const v of [lo, (lo + hi) / 2, hi]) svg.append(s('line', { x1: 0, x2: B, y1: y(v), y2: y(v), stroke: 'var(--raster)', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }));
  /* Lücken über 30 Minuten (App war zu) werden nicht überbrückt */
  let d = '', vorher = null;
  for (const p of pkt) { d += (vorher !== null && p[0] - vorher <= 3 ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1) + ' '; vorher = p[0]; }
  svg.append(s('path', { d: d.trim(), fill: 'none', stroke: 'var(--kurve)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
  const kreuz = s('line', { y1: 0, y2: H, stroke: 'var(--leise)', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
  svg.append(kreuz);
  const tip = h('div', { class: 'tip', hidden: true });
  const zeigen = e => {
    const rr = svg.getBoundingClientRect(); if (!rr.width) return;
    const t = start + (e.clientX - rr.left) / rr.width * (jetzt - start);
    let best = pkt[0]; for (const p of pkt) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
    kreuz.setAttribute('x1', x(best[0])); kreuz.setAttribute('x2', x(best[0])); kreuz.setAttribute('visibility', 'visible');
    const uhr = new Date(best[0] * 600000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    tip.textContent = uhr + ' Uhr: ' + grad(best[1]) + ' °C'; tip.hidden = false;
    tip.style.left = Math.max(50, Math.min(rr.width - 50, x(best[0]) / B * rr.width)) + 'px';
  };
  const weg = () => { kreuz.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  svg.addEventListener('pointermove', zeigen); svg.addEventListener('pointerdown', zeigen); svg.addEventListener('pointerleave', weg);
  const lab = v => h('span', { class: 'ylab', style: 'top:' + (y(v) / H * 100) + '%' }, grad(v) + '°');
  const flaeche = h('div', { style: 'position:relative;flex:1;display:flex;min-height:80px' }, svg, lab(hi), lab(lo));
  box.append(tip, flaeche, h('div', { class: 'achse' }, h('span', {}, 'vor ' + stunden + ' h'), h('span', {}, 'jetzt')));
  return box;
}

/* Verlauf im Speicher halten: Er kann bis etwa 100 KB groß sein, und jede
   Verlaufs-Kachel und der Raumvergleich lasen ihn sonst bei jedem Neuzeichnen
   einzeln aus localStorage und entpackten ihn neu. */
let verlaufSpeicher = null;
function verlaufHolen() { if (!verlaufSpeicher) verlaufSpeicher = lesen(VERLAUF, {}); return verlaufSpeicher; }
function verlaufSetzen(v) { verlaufSpeicher = v; schreiben(VERLAUF, v); }
/* Ein zweiter Tab mit Heimklima hat geschrieben: neu lesen */
window.addEventListener('storage', e => { if (e.key === VERLAUF) verlaufSpeicher = null; });
