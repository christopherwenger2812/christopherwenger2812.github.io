'use strict';
/* Heimklima – Räume: Liste mit Wunsch-Skala, Raum-Blatt, Szenen-Leiste, Hinweise.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */

/* ---------- Zeichnen ---------- */
function zeichnen() {
  if (!daten || ziehen) return;
  standZeigen();
  hinweiseZeigen();
  if (sicht === 'raeume') raeumeZeichnen(); else if (sicht === 'statistik') statistikZeichnen(); else if (sicht === 'draussen') draussenZeichnen(); else if (sicht !== 'seiten') seiteZeichnen();
  szenenZeigen();
  blattZeichnen();
}

/* Bei einem Tipp (Lampe, Regler, Modus) nur diese Raumzeile und das offene Blatt
   neu bauen statt der ganzen Seite. Der Fokus bleibt auf dem Element, das man
   bedient hat. Auf Dashboard-Seiten wird wie bisher alles gezeichnet. */
function raumVon(g) { return daten ? daten.raeume.find(r => r.liste.includes(g)) : null; }
function teilZeichnen(r) {
  if (!daten || !r || ziehen) return zeichnen();
  if (sicht !== 'raeume' && blattRaum !== r.name) return zeichnen();
  const alt = document.getElementById('raum-' + encodeURIComponent(r.name));
  if (alt) alt.replaceWith(alt.classList.contains('plan-raum') ? planKachel(r) : raumZeile(r));
  else if (sicht !== 'raeume' && sicht !== 'draussen') seiteZeichnen();
  blattZeichnen();
  standZeigen(); hinweiseZeigen();
}

/* Unter der Liste: wann der Stand geholt wurde. Im Kopf: die Außentemperatur. */
function standZeigen() {
  const offen = daten.raeume.reduce((n, r) => n + r.offen.length, 0);
  const an = daten.geraete.filter(g => g.lampe && g.an).length;
  const uhr = uhrzeit(daten.zeit);
  $('stand').textContent = (daten.gespeichert ? 'Gespeicherter Stand von ' + uhr + ' Uhr, aktualisiere …' : 'Stand ' + uhr + ' Uhr') +
    ', ' + (offen ? (offen === 1 ? '1 Fenster offen' : offen + ' Fenster offen') : 'alle Fenster zu') + (an ? ', ' + (an === 1 ? '1 Lampe an' : an + ' Lampen an') : '') + '.';
  $('aussen').hidden = !aussen;
  if (aussen) {
    $('aussen').replaceChildren(h('b', {}, grad(aussen.temp) + '°'), ' draußen');
    $('aussen').title = 'Draußen in ' + aussen.ort + (aussen.feuchte !== null ? ', ' + aussen.feuchte + ' % Luftfeuchte' : '');
  }
}

/* ---------- Räume als Liste ---------- */
function raeumeZeichnen() {
  /* Liste oder Grundriss (js/grundriss.js); ohne Räume immer der Hinweis in der Liste */
  document.querySelectorAll('#raumWahl [data-rs]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rs === raumSicht)));
  const imPlan = raumSicht === 'plan' && daten.raeume.length > 0;
  $('raeume').hidden = imPlan; $('plan').hidden = !imPlan;
  const box = $('raeume'); box.replaceChildren();
  if (imPlan) grundrissZeichnen(); else box.append(...daten.raeume.map(raumZeile));
  if (!daten.raeume.length) box.append(h('div', { class: 'karte leer' }, h('p', {}, 'Tuya meldet keine Geräte.'),
    h('p', { class: 'leise klein' }, 'Ist dein Tuya-App-Konto im Cloud-Projekt unter „Devices → Link App Account“ verknüpft?')));
}

/* Lage eines Raums für Farbe und Wort. Das Wort steht immer dabei, damit die
   Farbe nie allein die Aussage trägt. */
function raumLage(r) {
  if (r.offen.length) return { art: 'offen', text: r.offen.length === 1 ? 'Fenster offen' : r.offen.length + ' Fenster offen' };
  if (r.temp === null) return { art: '', text: '' };
  if (r.temp < FROST_GRAD) return { art: 'kalt', text: 'Frostgefahr' };
  const w = wunschFuer(r.name);
  if (w) {
    if (r.temp < w.min - 0.5) return { art: 'kalt', text: 'Zu kalt' };
    if (r.temp > w.max + 0.5) return { art: 'warm', text: 'Zu warm' };
    return { art: 'passend', text: 'Passt' };
  }
  if (r.sollMax !== null && r.sollMax <= 5.5) return { art: '', text: 'Heizung aus' };
  return { art: '', text: '' };
}
function sollKurz(r) {
  if (r.sollMax === null) return null;
  if (r.sollMax <= 5.5) return 'Frostschutz';
  return r.sollMin === r.sollMax ? grad(r.sollMax) : grad(r.sollMin) + '–' + grad(r.sollMax);
}
/* Eine Zeile unter dem Raumnamen: Lage und was die Heizung tut */
function raumUnterzeile(r) {
  const lage = raumLage(r), soll = sollKurz(r);
  const heiz = r.heizt && r.sollMax !== null ? 'heizt auf ' + grad(r.sollMax) : soll && soll !== 'Frostschutz' ? 'Soll ' + soll : soll === 'Frostschutz' && lage.text !== 'Heizung aus' ? 'Heizung aus' : null;
  const teile = [lage.text || null, heiz].filter(Boolean);
  if (!teile.length) teile.push(r.feuchte !== null ? 'Feuchte ' + Math.round(r.feuchte) + ' %' : r.liste.length + (r.liste.length === 1 ? ' Gerät' : ' Geräte'));
  const t = teile.join(', ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* Wunsch-Skala: der Wunschbereich als Band, die Raumtemperatur als Strich.
   Fester Bereich 10–28 °C, damit alle Räume vergleichbar untereinander stehen. */
const SKALA_VON = 10, SKALA_BIS = 28;
const skalaPos = t => Math.max(0, Math.min(100, (t - SKALA_VON) / (SKALA_BIS - SKALA_VON) * 100));
function skala(r, gross) {
  if (r.temp === null) return null;
  const w = wunschFuer(r.name);
  const band = w ? h('span', { class: 'band', style: 'left:' + skalaPos(w.min) + '%;width:' + Math.max(1.5, skalaPos(w.max) - skalaPos(w.min)) + '%' }) : null;
  return h('div', { class: 'skala' + (gross ? ' gross-skala' : ''), 'aria-hidden': 'true' }, band, h('span', { class: 'ist', style: 'left:' + skalaPos(r.temp) + '%' }));
}

const symbol = (pfad, klasse) => { const x = s('svg', { viewBox: '0 0 24 24', class: klasse, 'aria-hidden': 'true' }); x.append(s('path', { d: pfad })); return x; };
const FLAMME = () => symbol('M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z', 'flamme');
const BIRNE = () => symbol('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z', 'birne');

/* Zeile der Liste: Name, Lage, Temperatur, Skala. Antippen öffnet das Blatt. */
/* Wohlfühl-Ampel und Wand-Feuchte je Raum (Rechnung in gemeinsam.js) */
const AMPEL_TEXT = { gruen: 'Wohlfühlen: gut', gelb: 'Wohlfühlen: geht so', rot: 'Wohlfühlen: schlecht' };
function wohlfuehl(r) { return hkWohlfuehl(r.temp, r.feuchte); }
function wandRisiko(r) { return aussen && r.feuchte !== null ? hkWand(r.temp, r.feuchte, aussen.temp) : null; }
function ampelPunkt(r) {
  const w = wohlfuehl(r);
  return w ? h('span', { class: 'ampel', 'data-ampel': w.ampel, role: 'img', 'aria-label': 'Wohlfühlen: ' + w.text, title: w.text }) : null;
}
function raumZeile(r) {
  const lage = raumLage(r), unter = raumUnterzeile(r);
  const lampenAn = r.lampen.filter(g => g.an).length, offline = r.liste.some(g => !g.online);
  return h('button', { class: 'raum', type: 'button', id: 'raum-' + encodeURIComponent(r.name), 'data-lage': lage.art, 'data-k': 'raum:' + r.name,
    'aria-label': r.name + (r.temp !== null ? ', ' + grad(r.temp) + ' °C' : '') + ', ' + unter + (lampenAn ? ', ' + lampenAn + (lampenAn === 1 ? ' Lampe an' : ' Lampen an') : '') + (offline ? ', ein Gerät offline' : ''),
    onclick: () => raumOeffnen(r.name) },
    h('span', { class: 'raum-text' }, h('span', { class: 'raum-name' }, r.name, ampelPunkt(r)),
      h('span', { class: 'lage' }, unter, r.heizt ? FLAMME() : null, lampenAn ? h('span', { class: 'lampen-an' }, BIRNE(), String(lampenAn)) : null, offline ? h('span', { class: 'aus' }, 'offline') : null)),
    r.temp !== null ? h('span', { class: 'temp zahl' }, grad(r.temp), h('small', {}, '°')) : h('span', { class: 'temp zahl leer' }, '–'),
    skala(r));
}

/* ---------- Szenen-Leiste ----------
   Alle Szenen aus der Tuya-App, in der Reihenfolge von dort, über der Raumliste
   (fest am unteren Rand verdeckten sie die Räume). Ein Tipp löst aus, die Kachel
   bestätigt kurz mit einem Haken. */
const SZENEN_SYMBOL = [
  [/nacht|schlaf/i, 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  [/morgen|aufsteh|wach/i, 'M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4M7 16a5 5 0 0 1 10 0M3 20h18'],
  [/aus|off/i, 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'],
  [/film|tv|kino/i, 'M4 6h16v12H4zM10 9.5v5l4-2.5z'],
  [/heiz|warm/i, 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z']
];
const szenenSymbol = name => (SZENEN_SYMBOL.find(([re]) => re.test(name)) || [null, 'M13 3L5 13h6l-1 8 8-10h-6z'])[1];
let szeneFertig = null;
function szenenZeigen() {
  const an = !!daten && sicht === 'raeume' && daten.szenen.length > 0 && !$('ansicht').hidden;
  $('szenenLeiste').hidden = !an;
  if (!an) return;
  $('szenen').replaceChildren(...daten.szenen.map(z => {
    const fertig = szeneFertig === z.id;
    return h('button', { class: 'szene' + (fertig ? ' fertig' : ''), type: 'button', 'data-k': 'szene:' + z.id, 'aria-label': fertig ? z.name + ' ausgelöst' : 'Szene ' + z.name + ' auslösen',
      onclick: () => szene(z) }, symbol(fertig ? 'M5 12.5l4.5 4.5L19 7' : szenenSymbol(z.name)), h('span', {}, fertig ? 'Ausgelöst' : z.name));
  }));
}
let szenenZeit;
async function szene(z) {
  try {
    await rufen({ action: 'szene', szene: z.id });
    szeneFertig = z.id; szenenZeigen(); toast('Szene „' + z.name + '“ ausgelöst');
    clearTimeout(szenenZeit); szenenZeit = setTimeout(() => { szeneFertig = null; if (daten) szenenZeigen(); }, 1800);
    baldNachladen();
  } catch (err) { toast(err.message); }
}

/* ---------- Raum als Blatt von unten ---------- */
let blattRaum = null;
function raumOeffnen(name) {
  blattRaum = name;
  blattZeichnen();
  const d = $('dlgRaum');
  if (!d.open) d.showModal();
  $('blattZu').focus({ preventScroll: true });
}
function blattZeichnen() {
  const d = $('dlgRaum');
  if (!blattRaum || !daten) return;
  const r = daten.raeume.find(x => x.name === blattRaum);
  if (!r) { if (d.open) d.close(); return; }
  const box = $('blattInhalt');
  const fokus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  const offen = [...box.querySelectorAll('details[data-k]')].filter(x => x.open).map(x => x.dataset.k);
  const oben = d.scrollTop;
  box.replaceChildren(...[raumBlatt(r)].flat(Infinity).filter(Boolean));
  for (const k of offen) { const x = box.querySelector('details[data-k="' + CSS.escape(k) + '"]'); if (x) x.open = true; }
  d.scrollTop = oben;
  if (fokus) { const ziel = box.querySelector('[data-k="' + CSS.escape(fokus) + '"]'); if (ziel) ziel.focus({ preventScroll: true }); }
}
$('dlgRaum').addEventListener('close', () => {
  const name = blattRaum; blattRaum = null;
  /* Zurück zur Zeile, damit Tastatur und Bildschirmleser an derselben Stelle weitermachen */
  const k = name && document.getElementById('raum-' + encodeURIComponent(name)); if (k) k.focus({ preventScroll: true });
});
$('blattZu').addEventListener('click', () => $('dlgRaum').close());
/* Tippen auf den abgedunkelten Rand schließt das Blatt */
$('dlgRaum').addEventListener('click', e => { if (e.target === $('dlgRaum')) $('dlgRaum').close(); });

/* Wohlfühlen und Schimmelrisiko an der kältesten Stelle der Außenwand */
function klimaZeile(r) {
  const w = wohlfuehl(r), wand = wandRisiko(r);
  if (!w && !wand) return null;
  return h('div', { class: 'klima-zeile karte-innen' },
    w ? h('p', {}, ampelPunkt(r), h('b', {}, w.text.charAt(0).toUpperCase() + w.text.slice(1)), ' ', h('span', { class: 'leise' }, 'aus ' + grad(r.temp) + ' °C' + (r.feuchte !== null ? ' und ' + Math.round(r.feuchte) + ' % Feuchte' : ''))) : null,
    wand ? h('p', { class: 'klein', 'data-stufe': wand.stufe },
      wand.stufe === 'gefahr' ? 'Schimmelgefahr an kalten Stellen: ' : wand.stufe === 'achtung' ? 'Kalte Stellen werden feucht: ' : 'Kalte Stellen trocken genug: ',
      'In Ecken und an der Fensterlaibung ist es bei ' + grad(aussen.temp) + ' °C draußen etwa ' + grad(wand.wand) + ' °C kalt, dort ' + wand.rhWand + ' % Feuchte. Schimmel ab 80 %, das heißt hier ab ' + wand.grenze + ' % Raumfeuchte.') : null);
}
function raumBlatt(r) {
  const lage = raumLage(r), w = wunschFuer(r.name);
  const seit = r.offen.length ? fensterSeit(r) : null;
  const unter = r.offen.length ? lage.text + (seit ? ' seit ' + seit : '') : [lage.text || null, r.praesenz ? 'jemand da' : null].filter(Boolean).join(', ');
  const lampenAus = r.lampen.some(g => g.an && g.online && (!nurAnzeige(g) || lampeSzene(g, 'aus')));
  const verlauf = r.temp !== null && (verlaufHolen()[r.name] || []).length > 1;
  return [
    h('h2', { id: 'blattTitel' }, r.name),
    unter ? h('p', { class: 'unterzeile', 'data-lage': lage.art }, unter.charAt(0).toUpperCase() + unter.slice(1)) : null,
    r.temp !== null ? h('div', { class: 'gross-wert' }, h('span', { class: 'temp zahl' }, grad(r.temp), h('small', {}, '°')),
      h('span', { class: 'neben' },
        r.feuchte !== null ? h('span', { class: r.feucht ? 'offen' : '' }, h('b', {}, Math.round(r.feuchte) + ' %'), ' Feuchte' + (r.feucht ? ', lüften' : '')) : null,
        h('span', {}, w ? 'Wunsch ' + (w.min === w.max ? grad(w.min) : grad(w.min) + ' bis ' + grad(w.max)) + ' °C' : 'Kein Wunsch eingestellt'))) : null,
    skala(r, true),
    klimaZeile(r),
    verlauf ? h('div', { class: 'blatt-verlauf' }, verlaufDiagramm(r.name, 24)) : null,
    r.therms.length ? h('section', { class: 'gruppe', 'aria-label': 'Heizkörper' }, r.therms.map(thermKarte)) : null,
    r.lampen.length ? h('section', { class: 'gruppe', 'aria-label': 'Lampen' }, r.lampen.map(lampenKarte),
      lampenAus ? h('button', { class: 'knopf breit', type: 'button', onclick: () => alleAus(r) }, 'Alle Lampen aus') : null) : null,
    r.fenster.length ? h('section', { class: 'gruppe karte-innen', 'aria-label': 'Fenster' }, r.fenster.map(g => h('div', { class: 'liste-zeile' },
      h('span', { class: 'name' }, g.name), h('span', { class: r.offen.includes(g) ? 'offen fett' : 'leise' }, !g.online ? 'offline' : r.offen.includes(g) ? 'offen' : 'zu')))) : null,
    /* Selten gebraucht: zugeklappt. Rohwerte helfen, wenn ein Gerät andere Codes meldet als erwartet. */
    h('details', { class: 'mehr', 'data-k': 'mehr:' + r.name }, h('summary', {}, r.therms.some(g => extraSteuer(g).length) ? 'Fenster-Erkennung, Urlaubstemperatur, Protokoll' : 'Geräte, Rohwerte, Protokoll'),
      r.therms.map(g => { const x = extraSteuer(g); return x.length ? h('div', { class: 'steuer' }, h('b', {}, g.name), x) : null; }),
      r.liste.map(geraetRoh))];
}
/* Seit wann ist ein Fenster des Raums offen? Aus dem Fenster-Stand des Scripts, sonst unbekannt */
function fensterSeit(r) {
  const t = Math.min(...r.offen.map(g => (fensterOffenSeit && fensterOffenSeit[g.id]) || Infinity));
  if (!Number.isFinite(t)) return null;
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  return m < 60 ? m + ' Min.' : dauer(m);
}

/* Kurzfassung für eigene Seiten: Soll, Feuchte, Fenster, Präsenz */
function raumWerte(r) {
  return h('div', { class: 'werte' },
    /* Mehrere Heizkörper mit verschiedenen Werten: die Spanne statt eines zufälligen Werts */
    r.sollMax !== null ? (r.sollMax <= 5.5 ? h('span', {}, h('b', {}, 'Heizung aus'), ' (Frostschutz)')
      : h('span', {}, 'Soll ', h('b', {}, (r.sollMin === r.sollMax ? grad(r.sollMax) : grad(r.sollMin) + '–' + grad(r.sollMax)) + ' °C'))) : null,
    r.feuchte !== null ? h('span', { class: r.feucht ? 'offen' : '' }, 'Feuchte ', h('b', { class: r.feucht ? 'offen' : '' }, Math.round(r.feuchte) + ' %'), r.feucht ? ', lüften' : '') : null,
    r.fenster.length ? h('span', { class: r.offen.length ? 'offen' : '' }, r.offen.length ? (r.offen.length === 1 ? '1 Fenster offen' : r.offen.length + ' Fenster offen') : 'Fenster zu') : null,
    r.praesenz ? h('span', {}, 'Jemand da') : null);
}

/* Heizkörper im Blatt: Name, Messwert, Soll mit Plus und Minus, darunter der Modus */
function thermKarte(g) {
  return h('div', { class: 'steuer karte-innen' },
    h('div', { class: 'steuer-kopf' }, h('span', { class: 'name' }, g.name, h('span', { class: 'art' }, 'Misst ' + grad(g.temp) + ' °C' + (g.heizt ? ', heizt' : '') + (nurAnzeige(g) ? ', nur anzeigen' : ''))),
      g.online ? sollSteuer(g) : h('span', { class: 'aus' }, 'offline')),
    modusSteuer(g, true));
}
/* Auf eigenen Seiten: wie im Blatt, mit den Extras gleich darunter */
function thermZeile(g) { const k = thermKarte(g); k.classList.remove('karte-innen'); k.append(...extraSteuer(g)); return k; }

/* Eingebaute Fenster-offen-Erkennung und Urlaubstemperatur – nur wenn das Modell sie hat */
function extraSteuer(g) {
  const teile = [];
  if (nurAnzeige(g)) return teile;
  if (g.fensterErk !== null && g.fensterErk !== undefined)
    teile.push(h('div', { class: 'steuer-kopf bedienen' }, h('span', { class: 'klein' }, 'Fenster-Erkennung des Thermostats'),
      h('button', { class: 'schalter', type: 'button', role: 'switch', 'aria-checked': String(g.fensterErk), 'aria-label': 'Fenster-Erkennung ' + g.name, disabled: !g.online,
        onclick: async () => { const neu = !g.fensterErk; g.fensterErk = neu; teilZeichnen(raumVon(g)); if (await befehl(g, 'window_check', neu)) toast(g.name + ': Fenster-Erkennung ' + (neu ? 'an' : 'aus')); else { g.fensterErk = !neu; zeichnen(); } } })));
  if (g.urlaub && g.urlaub.soll !== null) {
    const u = g.urlaub, out = h('output', {}); sollText(out, u.soll);
    const stellen = async d => {
      const neu = Math.min(u.max, Math.max(u.min, Math.round((u.soll + d) * 2) / 2)); if (neu === u.soll) return;
      const alt = u.soll; u.soll = neu; sollText(out, neu);
      if (await befehl(g, 'holiday_temp_set', Math.round(neu * u.faktor))) toast(g.name + ': Urlaub ' + grad(neu) + ' °C'); else { u.soll = alt; sollText(out, alt); }
    };
    teile.push(h('div', { class: 'steuer-kopf bedienen' }, h('span', { class: 'klein' }, 'Urlaubstemperatur'),
      h('div', { class: 'soll' }, h('button', { type: 'button', 'aria-label': 'Urlaubstemperatur ' + g.name + ' kälter', disabled: !g.online, onclick: () => stellen(-0.5) }, '−'), out,
        h('button', { type: 'button', 'aria-label': 'Urlaubstemperatur ' + g.name + ' wärmer', disabled: !g.online, onclick: () => stellen(0.5) }, '+'))));
  }
  return teile;
}

function lampenText(g) {
  if (!g.online) return 'offline';
  if (nurAnzeige(g)) return (g.an ? 'An' : 'Aus') + (lampeSzene(g, 'an') || lampeSzene(g, 'aus') ? ', schaltet über Szenen' : ', nur anzeigen');
  return (g.an ? 'An' : 'Aus') + (g.hellCode ? (g.hell !== null ? ', ' + g.hell + ' %' : '') + (hellOffen.has(g.id) ? '' : ', Helligkeit: antippen') : '');
}
/* Name antippen klappt den Helligkeitsregler auf und zu */
function lampenKopf(g, titel) {
  const inhalt = [titel, h('span', { class: 'art' }, lampenText(g))];
  if (!g.hellCode || nurAnzeige(g) || !g.online) return h('span', { class: 'name' }, ...inhalt);
  return h('button', { class: 'lampe-kopf name', type: 'button', 'aria-expanded': String(hellOffen.has(g.id)), 'aria-label': 'Helligkeit ' + g.name + (hellOffen.has(g.id) ? ' zuklappen' : ' einstellen'),
    'data-k': 'hell:' + g.id, onclick: () => { if (hellOffen.has(g.id)) hellOffen.delete(g.id); else hellOffen.add(g.id); teilZeichnen(raumVon(g)); } }, ...inhalt);
}
function lampenKarte(g) {
  return h('div', { class: 'steuer karte-innen' + (g.an ? ' lampe-an' : '') },
    h('div', { class: 'steuer-kopf' }, BIRNE(), lampenKopf(g, g.name), schalter(g)), hellSteuer(g));
}
function lampenZeile(g) { const k = lampenKarte(g); k.classList.remove('karte-innen'); return k; }

/* Alle Lampen eines Raums aus – nur die, die an und steuerbar sind */
async function alleAus(r) {
  const l = r.lampen.filter(g => g.an && g.online && (!nurAnzeige(g) || lampeSzene(g, 'aus')));
  if (!l.length) return;
  for (const g of l) g.an = false;
  teilZeichnen(r);
  let ok = 0;
  const szenenErledigt = new Set();            // eine Szene schaltet oft mehrere Lampen – nur einmal auslösen
  for (const g of l) {
    if (nurAnzeige(g)) {
      const z = lampeSzene(g, 'aus');
      if (szenenErledigt.has(z.id)) { ok++; continue; }
      try { await rufen({ action: 'szene', szene: z.id }); szenenErledigt.add(z.id); ok++; } catch (e) { g.an = true; toast(e.message); }
      continue;
    }
    if (await befehl(g, g.schaltCode, false)) ok++; else g.an = true;
  }
  baldNachladen();
  teilZeichnen(r);
  if (ok) toast(r.name + ': ' + (ok === 1 ? '1 Lampe' : ok + ' Lampen') + ' ausgeschaltet');
}

function geraetRoh(g) {
  const roh = h('dl', { class: 'roh' });
  const codes = Object.keys(g.st).sort();
  for (const c of codes) roh.append(h('dt', {}, c), h('dd', {}, JSON.stringify(g.st[c])));
  if (!codes.length) roh.append(h('dt', {}, '–'), h('dd', {}, 'keine Werte gemeldet'));
  const prot = h('div', { class: 'protokoll' });
  const knopf = h('button', { class: 'chip', type: 'button', onclick: async () => {
    knopf.disabled = true; prot.replaceChildren('Lade …');
    try {
      const d = await rufen({ action: 'protokoll', id: g.id });
      const e = (Array.isArray(d.eintraege) ? d.eintraege : []).sort((a, b) => b.zeit - a.zeit);
      prot.replaceChildren(...(e.length ? e.map(x => h('span', {}, uhrzeit(x.zeit) + ' Uhr  ' + String(x.code) + ' = ' + String(x.wert).slice(0, 60)))
        : [h('span', {}, 'Tuya hat für die letzten 24 Stunden nichts gespeichert. Je nach Tarif des Cloud-Projekts gibt es kein Protokoll.')]));
    } catch (err) { prot.replaceChildren(err.message); }
    finally { knopf.disabled = false; }
  } }, 'Protokoll 24 h');
  return h('div', { class: 'geraet' }, h('div', { class: 'steuer-kopf' }, h('span', {}, g.name, h('span', { class: 'art' }, g.art + (g.batterie ? ', Batterie ' + battText(g.batterie) : ''))), g.online ? null : h('span', { class: 'aus' }, 'offline')), roh, h('div', { style: 'margin-top:6px' }, knopf), prot);
}

/* ---------- Wunschtemperaturen ----------
   Eigene Einstellung je Raum, sonst die Vorgabe aus deinen Werten
   (Wohnzimmer 18–20 °C, Schlafzimmer 18 °C). null = kein Wunsch. */
const FROST_GRAD = 14, NIEMAND_STD = 2;
function wunschStandard(raum) {
  if (/wohn/i.test(raum)) return { min: 18, max: 20 };
  if (/schlaf/i.test(raum)) return { min: 18, max: 18 };
  return null;
}
function wunschFuer(raum) {
  if (raum === 'Ohne Raum') return null;
  const w = dash.wunsch && dash.wunsch[raum];
  if (w) return w.aus ? null : w;
  return wunschStandard(raum);
}

/* ---------- Hinweise ----------
   Jeder Hinweis hat eine kurze Zeile (oben über den Räumen) und einen ganzen Satz
   (in der aufgeklappten Liste). Reihenfolge nach Dringlichkeit: Fehler, offenes
   Fenster bei laufender Heizung, veraltetes Script, dann der Rest. */
let fehlerMeldung = '', scriptAlt = false, hinweiseAuf = false;
function fehlerSetzen(text) { fehlerMeldung = String(text || ''); if (daten || fehlerMeldung) hinweiseZeigen(); }
function scriptAltSetzen(alt) { scriptAlt = !!alt; if (daten) hinweiseZeigen(); }

/* Absolute Feuchte in g Wasser je m³ (Magnus-Formel). Entscheidend fürs Lüften:
   Kalte Außenluft mit 90 % trägt oft weniger Wasser als warme Raumluft mit 60 %. */
const HEIZGRENZE = 15, HITZE = 25;           // Heizgrenze: Entscheidung Christopher (Tagesmittel)
function wasserGehalt(t, rf) { return 6.112 * Math.exp(17.67 * t / (t + 243.5)) * rf * 2.1674 / (273.15 + t); }
function lueftRat(r) {
  if (!aussen || aussen.feuchte === null || r.temp === null || r.feuchte === null) return null;
  const innen = wasserGehalt(r.temp, r.feuchte), draussen = wasserGehalt(aussen.temp, aussen.feuchte);
  const z = x => String(Math.round(x * 10) / 10).replace('.', ',');
  if (draussen < innen - 1) return { lohnt: true, text: 'Jetzt lüften lohnt sich: Die Luft draußen trägt weniger Wasser (' + z(draussen) + ' statt ' + z(innen) + ' g je m³).' };
  return { lohnt: false, text: 'Lüften bringt gerade wenig, die Luft draußen ist ähnlich feucht (' + z(draussen) + ' statt ' + z(innen) + ' g je m³). Später noch einmal versuchen.' };
}

function hinweiseSammeln() {
  const li = [], dazu = (art, kurz, lang, raum) => li.push({ art, kurz, lang: lang || kurz, raum: raum || null });
  if (fehlerMeldung) dazu('alarm', 'Keine Verbindung', fehlerMeldung);
  if (daten) for (const r of daten.raeume.filter(x => x.offen.length && x.heizt))
    dazu('alarm', r.name + ': Fenster offen, heizt', 'Fenster offen im ' + r.name + ' (' + r.offen.map(g => g.name).join(', ') + '), die Heizung läuft dort. Fenster schließen oder Soll senken.', r.name);
  for (const p of wartungFaellig()) dazu('warm', 'Wartung: ' + p.titel, 'Wartung fällig: ' + p.titel + ' (' + wartungRegel(p) + '). Unter Einstellungen → Wartung abhaken.');
  if (scriptAlt) dazu('alarm', 'Google-Script veraltet', 'Das Google-Script ist veraltet. Unter Einstellungen → Google-Script den Code neu kopieren, im Editor ersetzen und eine neue Version bereitstellen.');
  if (!daten) return li;
  for (const r of daten.raeume) {
    if (r.name === 'Ohne Raum') continue;
    const seit = schimmel.raeume[r.name];
    const wand = wandRisiko(r);
    if (wand && wand.stufe === 'gefahr' && !seit && !r.offen.length)
      dazu('warm', r.name + ': Schimmelgefahr an kalten Stellen', 'Schimmelgefahr im ' + r.name + ': In Ecken und an der Fensterlaibung liegt die Feuchte bei etwa ' + wand.rhWand + ' %. Unter ' + wand.grenze + ' % Raumfeuchte bleibt es dort trocken. Lüften und den Raum nicht auskühlen lassen.', r.name);
    if (seit) { dazu('warm', r.name + ': zu feucht', 'Zu feucht im ' + r.name + ': seit ' + seitText(Date.now() - seit) + ' über ' + schimmel.grenze + ' % Luftfeuchte. Stoßlüften und den Raum nicht auskühlen lassen.', r.name); continue; }
    if (!r.feucht || r.offen.length) continue;
    const rat = lueftRat(r), kurz = r.name + ': ' + Math.round(r.feuchte) + ' % Feuchte';
    dazu(rat && rat.lohnt ? 'gut' : 'warm', kurz + (rat && rat.lohnt ? ', lüften' : ''), 'Hohe Luftfeuchte im ' + r.name + ' (' + Math.round(r.feuchte) + ' %). ' + (rat ? rat.text : 'Kurz lüften hilft gegen Schimmel.'), r.name);
  }
  for (const r of daten.raeume) {
    if (r.temp === null || r.name === 'Ohne Raum') continue;
    if (r.temp < FROST_GRAD) { dazu('kalt', r.name + ': Frostgefahr', 'Frostgefahr im ' + r.name + ': nur ' + grad(r.temp) + ' °C.', r.name); continue; }
    const w = wunschFuer(r.name);
    if (!w) continue;
    /* Zu warm zählt nur, wenn die Heizung daran beteiligt ist – Sonne oder Kochen kann man nicht wegregeln */
    if (r.temp > w.max + 0.5 && (r.heizt || (r.sollMax !== null && r.sollMax > w.max)))
      dazu('warm', r.name + ': wärmer als nötig', 'Wärmer als nötig im ' + r.name + ': ' + grad(r.temp) + ' °C, Wunsch bis ' + grad(w.max) + ' °C. Soll senken spart Gas.', r.name);
    else if (r.temp < w.min - 0.5 && !r.offen.length)
      dazu('kalt', r.name + ': zu kalt', 'Kälter als gewünscht im ' + r.name + ': ' + grad(r.temp) + ' °C, Wunsch ab ' + grad(w.min) + ' °C.', r.name);
  }
  for (const g of daten.geraete) {
    if (g.batterie && g.batterie.schwach) dazu('warm', 'Batterie schwach: ' + g.name, 'Batterie schwach: ' + g.name + (g.raum ? ' (' + g.raum + ')' : '') + (g.batterie.prozent != null ? ', ' + g.batterie.prozent + ' %' : '') + '.', g.raum);
    if (!g.online) dazu('warm', 'Offline: ' + g.name, 'Offline: ' + g.name + (g.raum ? ' (' + g.raum + ')' : '') + '.', g.raum);
  }
  /* Über der Heizgrenze (Tagesmittel ab 15 °C) läuft die Heizung noch */
  const heizende = daten.raeume.filter(r => r.heizt && r.name !== 'Ohne Raum');
  if (aussen && aussen.tagesmittel !== null && aussen.tagesmittel >= HEIZGRENZE && heizende.length)
    dazu('warm', 'Heizung kann aus', 'Heute im Mittel ' + grad(aussen.tagesmittel) + ' °C draußen, über der Heizgrenze von ' + HEIZGRENZE + ' °C. Trotzdem heizt es im ' + heizende.map(r => r.name).join(', ') + '. Die Heizung kann aus.');
  /* Hitze: wärmer als 25 °C im Raum – Fenster zu, wenn es draußen heißer ist, sonst lüften */
  if (aussen) for (const r of daten.raeume) {
    if (r.temp === null || r.temp < HITZE || r.name === 'Ohne Raum') continue;
    if (aussen.temp > r.temp && r.offen.length) dazu('warm', r.name + ': Fenster schließen', 'Draußen ist es wärmer als im ' + r.name + ' (' + grad(aussen.temp) + ' gegen ' + grad(r.temp) + ' °C). Fenster schließen hält die Hitze draußen.', r.name);
    else if (aussen.temp <= r.temp - 3 && !r.offen.length) dazu('gut', r.name + ': lüften kühlt', 'Jetzt lüften kühlt das ' + r.name + ': draußen ' + grad(aussen.temp) + ' °C, drinnen ' + grad(r.temp) + ' °C.', r.name);
  }
  /* Niemand da, Heizung läuft */
  if (praesenz && praesenz.sensor && !praesenz.da && praesenz.zuletzt && Date.now() - praesenz.zuletzt >= NIEMAND_STD * 3600000 && daten.raeume.some(r => r.heizt))
    dazu('warm', 'Niemand da, Heizung läuft', 'Seit ' + Math.floor((Date.now() - praesenz.zuletzt) / 3600000) + ' Stunden war niemand da, die Heizung läuft.');
  /* Lüft-Ergebnis: das letzte Lüften der vergangenen 3 Stunden je Raum, wenn Feuchte vorher und nachher bekannt ist */
  const letzte = new Map();
  for (const e of (stat && stat.lueften) || []) if (e.bis > Date.now() - 3 * 3600000 && e.fVor != null && e.fNach != null) letzte.set(e.raum || e.name, e);
  for (const e of letzte.values()) {
    const raum = e.raum || e.name, noch = e.fNach > 60;
    dazu(noch ? 'warm' : 'gut', raum + ': ' + (noch ? 'nochmal lüften' : 'gelüftet, ' + e.fVor + ' → ' + e.fNach + ' %'), 'Gelüftet im ' + raum + ' (' + dauer((e.bis - e.von) / 60000) + '): Feuchte ' + e.fVor + ' % → ' + e.fNach + ' %' +
      (noch ? '. Noch hoch, nochmal lüften.' : e.fNach < e.fVor ? '. Hat gereicht.' : '.'), e.raum);
  }
  return li;
}

const HINWEIS_SYMBOL = { alarm: 'M4 3h16v18H4zM4 12h16M12 3v18', kalt: 'M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11', warm: 'M12 3l9.5 17h-19L12 3zM12 10v4M12 17.5v.01',
  gut: 'M5 12.5l4.5 4.5L19 7', '': 'M12 8v.01M11 12h1v5h1' };
function hinweiseZeigen() {
  const li = hinweiseSammeln(), oben = li.slice(0, 2), rest = li.length - oben.length;
  /* Ein Tipp auf eine Zeile mit Raum öffnet den Raum, sonst klappt die Liste auf */
  const zeile = x => h('button', { class: 'hinweis-zeile', type: 'button', 'data-art': x.art, title: x.lang,
    onclick: () => { if (x.raum && daten && daten.raeume.some(r => r.name === x.raum)) raumOeffnen(x.raum); else { hinweiseAuf = !hinweiseAuf; hinweiseZeigen(); } } },
    symbol(HINWEIS_SYMBOL[x.art] || HINWEIS_SYMBOL['']), h('span', { class: 'text' }, x.kurz));
  const mehr = rest > 0 || li.some(x => x.lang !== x.kurz)
    ? h('button', { class: 'hinweis-mehr', type: 'button', 'aria-expanded': String(hinweiseAuf), 'aria-controls': 'hinweisListe', onclick: () => { hinweiseAuf = !hinweiseAuf; hinweiseZeigen(); } },
      hinweiseAuf ? 'Weniger' : rest > 0 ? '+' + rest + (rest === 1 ? ' weiterer' : ' weitere') : 'Mehr dazu') : null;
  $('hinweisZeilen').replaceChildren(...oben.map(zeile), mehr || '');
  $('hinweise').hidden = !li.length || sicht !== 'raeume';
  $('hinweisListe').hidden = !hinweiseAuf;
  $('hinweisListe').replaceChildren(...li.slice(0, 20).map(x => h('li', { class: x.art }, x.lang)));
}

/* „40 Minuten“ bzw. „3 Stunden“ für die Feuchte-Hinweise */
const seitText = ms => { const m = Math.max(1, Math.floor(ms / 60000)); return m < 60 ? m + ' Minuten' : Math.floor(m / 60) + (m < 120 ? ' Stunde' : ' Stunden'); };
