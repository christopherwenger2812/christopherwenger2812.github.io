'use strict';
/* Heimklima – Raumansicht, Abwesend/Homeoffice, Automationen, Hinweise.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Raumansicht ---------- */
function zeichnen() {
  if (!daten || ziehen) return;
  warnungZeigen();
  standZeigen();
  hinweiseZeigen();
  abwesendZeigen();
  if (sicht === 'raeume') raeumeZeichnen(); else if (sicht === 'statistik') statistikZeichnen(); else if (sicht !== 'seiten') seiteZeichnen();
  blattZeichnen();
  statusZeigen();
}

function standZeigen() {
  const offen = daten.raeume.reduce((n, r) => n + r.offen.length, 0);
  const an = daten.geraete.filter(g => g.lampe && g.an).length;
  const uhr = new Date(daten.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('stand').textContent = (offen ? (offen === 1 ? '1 Fenster offen' : offen + ' Fenster offen') : 'Alle Fenster zu') +
    (an ? ', ' + (an === 1 ? '1 Lampe an' : an + ' Lampen an') : '') + (daten.gespeichert ? '. Gespeicherter Stand von ' + uhr + ' Uhr, aktualisiere …' : '. Stand ' + uhr + ' Uhr.');
  $('standZeit').textContent = daten.gespeichert ? uhr + ', lädt …' : uhr;
  $('aussen').hidden = !aussen;
  if (aussen) { $('aussen').textContent = grad(aussen.temp) + '° draußen'; $('aussen').title = 'Draußen in ' + aussen.ort + (aussen.feuchte !== null ? ', ' + aussen.feuchte + ' % Luftfeuchte' : ''); }
}

/* Warnung: Fenster offen, und im selben Raum soll die Heizung wärmer machen */
function warnungZeigen() {
  const r = daten.raeume.filter(x => x.offen.length && x.heizt);
  $('warnung').hidden = !r.length;
  if (!r.length) return;
  $('warnTitel').textContent = r.length === 1 ? 'Fenster offen im ' + r[0].name : 'Fenster offen in ' + r.length + ' Räumen';
  $('warnText').textContent = 'Die Heizung läuft dort. Fenster schließen oder Soll-Temperatur senken. ' + r.map(x => x.name + ': ' + x.offen.map(g => g.name).join(', ')).join('; ');
}

/* Statuszeile: Der wichtigste Punkt steht als ein Satz oben, alles Weitere klappt
   darunter auf. Reihenfolge nach Dringlichkeit: Fehler, Fenster bei laufender
   Heizung, veraltetes Script, dann die übrigen Hinweise. Ohne alles: der Stand. */
let statusAuf = false;
function statusZeigen() {
  const anzahl = $('hinweisListe').children.length * !$('hinweise').hidden;
  const teile = [];
  if (!$('fehlerKarte').hidden) teile.push(['alarm', $('fehlerText').textContent]);
  if (!$('warnung').hidden) teile.push(['alarm', $('warnTitel').textContent + ', die Heizung läuft']);
  if (!$('altKarte').hidden) teile.push(['alarm', 'Das Google-Script ist veraltet']);
  const erster = $('hinweisListe').firstElementChild;
  if (anzahl && erster) teile.push([erster.classList.contains('gut') ? 'gut' : 'hinweis', erster.textContent.replace(/\s+/g, ' ').trim()]);
  const zeile = $('statusZeile');
  const gesamt = teile.length - (anzahl ? 1 : 0) + anzahl;
  if (!teile.length) {
    zeile.dataset.art = 'ruhig';
    $('statusText').textContent = daten ? $('stand').textContent.replace(/\.$/, '') : 'Lade …';
    $('statusAnzahl').textContent = '';
  } else {
    zeile.dataset.art = teile[0][0];
    $('statusText').textContent = teile[0][1];
    $('statusAnzahl').textContent = gesamt > 1 ? '+' + (gesamt - 1) + (gesamt === 2 ? ' Hinweis' : ' Hinweise') : 'Mehr';
  }
  zeile.setAttribute('aria-expanded', String(statusAuf));
  $('statusMehr').hidden = !statusAuf;
}
$('statusZeile').addEventListener('click', () => { statusAuf = !statusAuf; statusZeigen(); });

/* Bei einem Tipp (Lampe, Regler, Modus) nur diese Raumkachel und das offene Blatt
   neu bauen statt der ganzen Seite. Der Fokus bleibt auf dem Element, das man
   bedient hat. Auf Dashboard-Seiten wird wie bisher alles gezeichnet. */
function raumVon(g) { return daten ? daten.raeume.find(r => r.liste.includes(g)) : null; }
function teilZeichnen(r) {
  if (!daten || !r || ziehen) return zeichnen();
  if (sicht !== 'raeume' && blattRaum !== r.name) return zeichnen();
  const alt = document.getElementById('raum-' + encodeURIComponent(r.name));
  if (alt) alt.replaceWith(raumSicht === 'plan' && alt.classList.contains('plan-raum') ? planKachel(r) : raumKachel(r));
  else if (sicht !== 'raeume') seiteZeichnen();
  blattZeichnen();
  standZeigen(); hinweiseZeigen(); statusZeigen();
}

function raeumeZeichnen() {
  /* Kacheln oder Grundriss (js/grundriss.js); ohne Räume immer der Hinweis in der Kachelfläche */
  document.querySelectorAll('#raumWahl [data-rs]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rs === raumSicht)));
  const imPlan = raumSicht === 'plan' && daten.raeume.length > 0;
  $('raeume').hidden = imPlan; $('plan').hidden = !imPlan;
  const box = $('raeume'); box.replaceChildren();
  if (imPlan) grundrissZeichnen(); else for (const r of daten.raeume) box.append(raumKachel(r));
  if (!daten.raeume.length) box.append(h('div', { class: 'karte leer' }, h('p', {}, 'Tuya meldet keine Geräte.'),
    h('p', { class: 'leise klein' }, 'Ist dein Tuya-App-Konto im Cloud-Projekt unter „Devices → Link App Account“ verknüpft?')));
  $('szenenKarte').hidden = !daten.szenen.length;
  $('szenen').replaceChildren(...daten.szenen.map(z => h('button', { class: 'chip gross-chip', type: 'button', onclick: () => szene(z) }, z.name)));
}

/* Lage eines Raums für Farbe und Wort auf der Kachel. Das Wort steht immer dabei,
   damit die Farbe nie allein die Aussage trägt. */
function raumLage(r) {
  if (r.offen.length) return { art: 'offen', text: r.offen.length === 1 ? 'Fenster offen' : r.offen.length + ' Fenster offen' };
  if (r.temp === null) return { art: '', text: '' };
  if (r.temp < FROST_GRAD) return { art: 'kalt', text: 'Frostgefahr' };
  const w = r.name !== 'Ohne Raum' ? wunschFuer(r.name) : null;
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

/* Wunsch-Skala: der Wunschbereich als Band, die Raumtemperatur als Strich.
   Fester Bereich 14–26 °C, damit alle Räume vergleichbar nebeneinander stehen. */
const SKALA_VON = 14, SKALA_BIS = 26;
const skalaPos = t => Math.max(0, Math.min(100, (t - SKALA_VON) / (SKALA_BIS - SKALA_VON) * 100));
function skala(r, gross) {
  if (r.temp === null) return null;
  const w = r.name !== 'Ohne Raum' ? wunschFuer(r.name) : null;
  const band = w ? h('span', { class: 'band', style: 'left:' + skalaPos(w.min) + '%;width:' + Math.max(1.5, skalaPos(w.max) - skalaPos(w.min)) + '%' }) : null;
  const leiste = h('div', { class: 'skala' + (gross ? ' gross-skala' : ''), 'aria-hidden': 'true' }, band, h('span', { class: 'ist', style: 'left:' + skalaPos(r.temp) + '%' }));
  if (!gross) return leiste;
  return [leiste, h('div', { class: 'skalen-text' }, h('span', {}, SKALA_VON + ' °C'),
    h('span', {}, w ? 'Wunsch ' + (w.min === w.max ? grad(w.min) : grad(w.min) + '–' + grad(w.max)) + ' °C' : 'Kein Wunsch eingestellt'), h('span', {}, SKALA_BIS + ' °C'))];
}

const FLAMME = () => { const x = s('svg', { viewBox: '0 0 24 24', class: 'flamme', 'aria-hidden': 'true' }); x.append(s('path', { d: 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z' })); return x; };
const BIRNE = () => { const x = s('svg', { viewBox: '0 0 24 24', class: 'birne', 'aria-hidden': 'true' }); x.append(s('path', { d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z' })); return x; };

/* Kachel im Raster: Name, Lage, Temperatur, Skala, Soll. Antippen öffnet das Blatt. */
function raumKachel(r) {
  const lage = raumLage(r), soll = sollKurz(r);
  const lampenAn = r.lampen.filter(g => g.an).length;
  const offline = r.liste.some(g => !g.online);
  return h('button', { class: 'raum', type: 'button', id: 'raum-' + encodeURIComponent(r.name), 'data-lage': lage.art, 'data-k': 'raum:' + r.name,
    'aria-label': r.name + (r.temp !== null ? ', ' + grad(r.temp) + ' °C' : '') + (lage.text ? ', ' + lage.text : '') + (soll ? ', Soll ' + soll : '') + (r.heizt ? ', heizt' : ''),
    onclick: () => raumOeffnen(r.name) },
    h('span', { class: 'raum-name' }, r.name),
    h('span', { class: 'lage' }, lage.text || (r.liste.length + (r.liste.length === 1 ? ' Gerät' : ' Geräte'))),
    r.temp !== null ? h('span', { class: 'temp' }, grad(r.temp), h('small', {}, '°')) : h('span', { class: 'temp leer' }, '–'),
    skala(r),
    h('span', { class: 'fuss' },
      soll ? h('span', {}, soll === 'Frostschutz' ? soll : ['Soll ', h('b', {}, soll)]) : h('span', {}, r.feuchte !== null ? ['Feuchte ', h('b', {}, Math.round(r.feuchte) + ' %')] : r.therms.length ? '' : 'Ohne Heizung'),
      r.heizt ? FLAMME() : null,
      lampenAn ? h('span', { class: 'lampen-an' }, BIRNE(), String(lampenAn)) : null,
      offline ? h('span', { class: 'aus' }, 'offline') : null));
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
  const oben = d.scrollTop;
  box.replaceChildren(...[raumBlatt(r)].flat(Infinity).filter(Boolean));
  d.scrollTop = oben;
  if (fokus) { const ziel = box.querySelector('[data-k="' + CSS.escape(fokus) + '"]'); if (ziel) ziel.focus({ preventScroll: true }); }
}
$('dlgRaum').addEventListener('close', () => {
  const name = blattRaum; blattRaum = null;
  /* Zurück zur Kachel, damit Tastatur und Bildschirmleser an derselben Stelle weitermachen */
  const k = name && document.getElementById('raum-' + encodeURIComponent(name)); if (k) k.focus({ preventScroll: true });
});
$('blattZu').addEventListener('click', () => $('dlgRaum').close());
/* Tippen auf den abgedunkelten Rand schließt das Blatt */
$('dlgRaum').addEventListener('click', e => { if (e.target === $('dlgRaum')) $('dlgRaum').close(); });

function raumBlatt(r) {
  const lage = raumLage(r);
  const unter = [r.liste.length + (r.liste.length === 1 ? ' Gerät' : ' Geräte'), r.praesenz ? 'jemand da' : null, lage.text || null].filter(Boolean).join(', ');
  const lampenAus = r.lampen.some(g => g.an && g.online && (!nurAnzeige(g) || lampeSzene(g, 'aus')));
  return [
    h('h2', { id: 'blattTitel' }, r.name),
    h('p', { class: 'unterzeile', 'data-lage': lage.art }, unter),
    r.temp !== null ? h('div', { class: 'gross' }, h('span', { class: 'temp' }, grad(r.temp), h('small', {}, '°C')),
      r.feuchte !== null ? h('span', { class: r.feucht ? 'feuchte offen' : 'feuchte' }, Math.round(r.feuchte) + ' % Feuchte' + (r.feucht ? ', lüften' : '')) : null) : null,
    skala(r, true),
    r.therms.length ? h('section', { class: 'gruppe' }, h('h3', {}, r.therms.length === 1 ? 'Heizkörper' : 'Heizkörper (' + r.therms.length + ')'), r.therms.map(thermZeile)) : null,
    r.lampen.length ? h('section', { class: 'gruppe' }, h('h3', {}, 'Lampen'), r.lampen.map(lampenZeile),
      lampenAus ? h('button', { class: 'knopf breit', type: 'button', onclick: () => alleAus(r) }, 'Alle Lampen aus') : null) : null,
    r.fenster.length ? h('section', { class: 'gruppe' }, h('h3', {}, 'Fenster'), r.fenster.map(g => h('div', { class: 'liste-zeile' },
      h('span', { class: 'name' }, g.name), h('span', { class: r.offen.includes(g) ? 'offen fett' : 'leise' }, !g.online ? 'offline' : r.offen.includes(g) ? 'offen' : 'zu')))) : null,
    /* Alle Geräte mit Rohwerten – hilft, wenn ein Gerät andere Codes meldet als erwartet */
    h('details', { class: 'geraete' }, h('summary', {}, 'Geräte und Rohwerte'), r.liste.map(geraetRoh))];
}

function raumWerte(r) {
  return h('div', { class: 'werte' },
    /* Mehrere Heizkörper mit verschiedenen Werten: die Spanne statt eines zufälligen Werts */
    r.sollMax !== null ? (r.sollMax <= 5.5 ? h('span', {}, h('b', {}, 'Heizung aus'), ' (Frostschutz)')
      : h('span', {}, 'Soll ', h('b', {}, (r.sollMin === r.sollMax ? grad(r.sollMax) : grad(r.sollMin) + '–' + grad(r.sollMax)) + ' °C'))) : null,
    r.feuchte !== null ? h('span', { class: r.feucht ? 'offen' : '' }, 'Feuchte ', h('b', { class: r.feucht ? 'offen' : '' }, Math.round(r.feuchte) + ' %'), r.feucht ? ', lüften' : '') : null,
    r.fenster.length ? h('span', { class: r.offen.length ? 'offen' : '' }, r.offen.length ? (r.offen.length === 1 ? '1 Fenster offen' : r.offen.length + ' Fenster offen') : 'Fenster zu') : null,
    r.praesenz ? h('span', {}, 'Jemand da') : null);
}

function thermZeile(g) {
  return h('div', { class: 'steuer' },
    h('div', { class: 'steuer-kopf' }, h('span', { class: 'name' }, g.name, h('span', { class: 'art' }, 'Am Heizkörper ' + grad(g.temp) + ' °C' + (g.heizt ? ', heizt' : '') + (nurAnzeige(g) ? ', nur anzeigen' : ''))),
      g.online ? sollSteuer(g) : h('span', { class: 'aus' }, 'offline')),
    modusSteuer(g, blattRaum !== null), extraSteuer(g));
}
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
  return (g.an ? 'An' : 'Aus') + (g.hellCode ? (g.hell !== null ? ', ' + g.hell + ' %' : '') + (hellOffen.has(g.id) ? '' : ' – Helligkeit: antippen') : '');
}
/* Name antippen klappt den Helligkeitsregler auf und zu */
function lampenKopf(g, titel) {
  const inhalt = [titel, h('span', { class: 'art' }, lampenText(g))];
  if (!g.hellCode || nurAnzeige(g) || !g.online) return h('span', { class: 'name' }, ...inhalt);
  return h('button', { class: 'lampe-kopf name', type: 'button', 'aria-expanded': String(hellOffen.has(g.id)), 'aria-label': 'Helligkeit ' + g.name + (hellOffen.has(g.id) ? ' zuklappen' : ' einstellen'),
    'data-k': 'hell:' + g.id, onclick: () => { if (hellOffen.has(g.id)) hellOffen.delete(g.id); else hellOffen.add(g.id); teilZeichnen(raumVon(g)); } }, ...inhalt);
}
function lampenZeile(g) {
  return h('div', { class: 'steuer' },
    h('div', { class: 'steuer-kopf' }, lampenKopf(g, g.name), schalter(g)),
    hellSteuer(g));
}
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

async function szene(z) {
  try { await rufen({ action: 'szene', szene: z.id }); toast('Szene „' + z.name + '“ ausgelöst'); baldNachladen(); }
  catch (err) { toast(err.message); }
}

/* ---------- Abwesend ----------
   Das Script stellt alle Heizkörper auf 16 °C und merkt sich die alten Werte –
   so klappt „Zurück“ auch von einem anderen Gerät oder per Schnellzugriff. */
function abwesendZeigen() {
  const hat = daten && daten.geraete.some(g => g.therm);
  $('abwesendKarte').hidden = !hat;
  if (!hat) return;
  const an = !!(abwesend && abwesend.an), ho = an && abwesend.grund === 'homeoffice';
  $('btnZuhause').setAttribute('aria-pressed', String(!an));
  $('btnHomeoffice').setAttribute('aria-pressed', String(ho));
  $('btnAbwesend').setAttribute('aria-pressed', String(an && !ho));
  const bis = an && Number(abwesend.bis) > Date.now() ? Number(abwesend.bis) : 0, vh = Number(abwesend && abwesend.vorheizen) || 2;
  const tagUhr = ms => new Date(ms).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ', ' + uhrzeit(ms) + ' Uhr';
  $('abwText').textContent = !an ? '' : 'Alle Heizkörper auf ' + (abwesend.grad || 16) + ' °C' + (abwesend.seit ? ' seit ' + uhrzeit(abwesend.seit) + ' Uhr' : '') + '. ' +
    (bis ? 'Rückkehr ' + tagUhr(bis) + ', ab ' + uhrzeit(bis - vh * 3600000) + ' Uhr wird vorgeheizt.' : '„Zuhause“ stellt die vorherigen Werte wieder her.');
  $('abwText').hidden = !an;
  /* Rückkehr nur bei „Abwesend“; Homeoffice endet ohnehin am selben Tag */
  $('abwAktionen').hidden = !an || ho;
  $('btnRueckkehr').textContent = bis ? 'Rückkehr ändern' : 'Rückkehr eintragen';
  $('btnRueckWeg').hidden = !bis;
}
/* Rückkehr aus dem Urlaub: Datum und Uhrzeit, Vorgabe morgen 18 Uhr */
function rueckkehrDialog() {
  const d = $('dlgRueck'), alt = abwesend && Number(abwesend.bis) > Date.now() ? new Date(Number(abwesend.bis)) : new Date(Date.now() + 86400000);
  const zwei = n => String(n).padStart(2, '0');
  $('drTag').value = alt.getFullYear() + '-' + zwei(alt.getMonth() + 1) + '-' + zwei(alt.getDate());
  $('drTag').min = new Date().toISOString().slice(0, 10);
  $('drZeit').value = abwesend && abwesend.bis ? zwei(alt.getHours()) + ':' + zwei(alt.getMinutes()) : '18:00';
  meldung('mDr', ''); d.showModal();
}
async function rueckkehrSetzen(bis) {
  try { const d = await rufen({ action: 'rueckkehr', bis }); abwesend = d.abwesend || abwesend; abwesendZeigen(); toast(bis ? 'Rückkehr gespeichert' : 'Rückkehr gelöscht'); return true; }
  catch (e) { if ($('dlgRueck').open) meldung('mDr', e.message, 'fehler'); else toast(e.message); return false; }
}
$('btnRueckkehr').addEventListener('click', rueckkehrDialog);
$('btnRueckWeg').addEventListener('click', () => rueckkehrSetzen(0));
$('drAbbr').addEventListener('click', () => $('dlgRueck').close());
$('drOk').addEventListener('click', async () => {
  const ms = new Date($('drTag').value + 'T' + ($('drZeit').value || '18:00')).getTime();
  if (!Number.isFinite(ms)) return meldung('mDr', 'Bitte Tag und Uhrzeit angeben.', 'fehler');
  if (ms < Date.now() + 10 * 60000) return meldung('mDr', 'Die Rückkehr muss in der Zukunft liegen.', 'fehler');
  $('drOk').disabled = true;
  if (await rueckkehrSetzen(ms)) $('dlgRueck').close();
  $('drOk').disabled = false;
});

let abwesendLaeuft = false;
async function abwesendSchalten(an, grund) {
  if (abwesendLaeuft) return;
  abwesendLaeuft = true;
  const knoepfe = ['btnZuhause', 'btnHomeoffice', 'btnAbwesend'];
  knoepfe.forEach(id => { $(id).disabled = true; });
  try {
    const war = !!(abwesend && abwesend.an);
    const d = await rufen({ action: 'abwesend', an, grund: grund === 'homeoffice' ? 'homeoffice' : 'abwesend' });
    abwesend = d.abwesend || null;
    const f = Array.isArray(d.fehler) ? d.fehler : [];
    const name = grund === 'homeoffice' ? 'Homeoffice' : 'Abwesend';
    toast(f.length ? 'Nicht alle Heizkörper geklappt: ' + String(f[0]).slice(0, 90) : an ? (war ? name + ' ist jetzt an' : name + ': alle Heizkörper auf 16 °C') : 'Zuhause: vorherige Werte wiederhergestellt');
    zeichnen(); baldNachladen();
  } catch (e) { toast(e.message); }
  finally { abwesendLaeuft = false; knoepfe.forEach(id => { $(id).disabled = false; }); }
}
/* Ein Wechsel zwischen Abwesend und Homeoffice ändert im Script nur den Namen,
   die gemerkten Werte bleiben – „Zuhause“ stellt also immer den Stand von vorher her. */
$('btnZuhause').addEventListener('click', () => { if (abwesend && abwesend.an) abwesendSchalten(false); });
$('btnHomeoffice').addEventListener('click', () => { if (!(abwesend && abwesend.an && abwesend.grund === 'homeoffice')) abwesendSchalten(true, 'homeoffice'); });
$('btnAbwesend').addEventListener('click', () => { if (!(abwesend && abwesend.an && abwesend.grund !== 'homeoffice')) abwesendSchalten(true); });

/* ---------- Automationen ---------- */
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

const FROST_GRAD = 14, NIEMAND_STD = 2;
/* „40 Minuten“ bzw. „3 Stunden“ für die Feuchte-Hinweise */
const seitText = ms => { const m = Math.max(1, Math.floor(ms / 60000)); return m < 60 ? m + ' Minuten' : Math.floor(m / 60) + (m < 120 ? ' Stunde' : ' Stunden'); };
/* Wunschtemperatur je Raum: eigene Einstellung, sonst die Vorgabe aus deinen Werten
   (Wohnzimmer 18–20 °C, Schlafzimmer 18 °C). null = kein Wunsch. */
function wunschStandard(raum) {
  if (/wohn/i.test(raum)) return { min: 18, max: 20 };
  if (/schlaf/i.test(raum)) return { min: 18, max: 18 };
  return null;
}
function wunschFuer(raum) {
  const w = dash.wunsch && dash.wunsch[raum];
  if (w) return w.aus ? null : w;
  return wunschStandard(raum);
}

/* ---------- Hinweise ----------
   Batterie, offline, hohe Luftfeuchte und das Ergebnis des letzten Lüftens.
   Die Warnung „Fenster offen bei laufender Heizung“ hat ihre eigene Karte oben. */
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

function hinweiseZeigen() {
  const li = [];
  for (const g of daten.geraete) {
    if (g.batterie && g.batterie.schwach) li.push(['warm', 'Batterie schwach: ' + g.name + (g.raum ? ' (' + g.raum + ')' : '') + (g.batterie.prozent != null ? ', ' + g.batterie.prozent + ' %' : '')]);
    if (!g.online) li.push(['warm', 'Offline: ' + g.name + (g.raum ? ' (' + g.raum + ')' : '')]);
  }
  for (const r of daten.raeume) {
    const seit = schimmel.raeume[r.name];
    if (seit) { li.push(['warm', 'Zu feucht im ' + r.name + ': seit ' + seitText(Date.now() - seit) + ' über ' + schimmel.grenze + ' % Luftfeuchte. Stoßlüften und den Raum nicht auskühlen lassen.']); continue; }
    if (!r.feucht || r.offen.length) continue;
    const rat = lueftRat(r);
    li.push(rat ? [rat.lohnt ? 'gut' : 'warm', 'Hohe Luftfeuchte im ' + r.name + ' (' + Math.round(r.feuchte) + ' %). ' + rat.text]
      : ['warm', 'Hohe Luftfeuchte im ' + r.name + ' (' + Math.round(r.feuchte) + ' %). Kurz lüften hilft gegen Schimmel.']);
  }
  const abw = !!(abwesend && abwesend.an);
  for (const r of daten.raeume) {
    if (r.temp === null || r.name === 'Ohne Raum') continue;
    if (r.temp < FROST_GRAD) { li.push(['warm', 'Frostgefahr im ' + r.name + ': nur ' + grad(r.temp) + ' °C.']); continue; }
    const w = wunschFuer(r.name);
    if (!w) continue;
    /* Zu warm zählt nur, wenn die Heizung daran beteiligt ist – Sonne oder Kochen kann man nicht wegregeln */
    if (r.temp > w.max + 0.5 && (r.heizt || (r.sollMax !== null && r.sollMax > w.max)))
      li.push(['warm', 'Wärmer als nötig im ' + r.name + ': ' + grad(r.temp) + ' °C, Wunsch bis ' + grad(w.max) + ' °C. Soll senken spart Gas.']);
    else if (r.temp < w.min - 0.5 && !abw && !r.offen.length)
      li.push(['', 'Kälter als gewünscht im ' + r.name + ': ' + grad(r.temp) + ' °C, Wunsch ab ' + grad(w.min) + ' °C.']);
  }
  /* Über der Heizgrenze (Tagesmittel ab 15 °C) läuft die Heizung noch */
  const heizende = daten.raeume.filter(r => r.heizt && r.name !== 'Ohne Raum');
  if (aussen && aussen.tagesmittel !== null && aussen.tagesmittel >= HEIZGRENZE && heizende.length && !abw)
    li.push(['warm', 'Heute im Mittel ' + grad(aussen.tagesmittel) + ' °C draußen, über der Heizgrenze von ' + HEIZGRENZE + ' °C. Trotzdem heizt es im ' + heizende.map(r => r.name).join(', ') + '. Die Heizung kann aus.']);
  /* Hitze: wärmer als 25 °C im Raum – Fenster zu, wenn es draußen heißer ist, sonst lüften */
  if (aussen) for (const r of daten.raeume) {
    if (r.temp === null || r.temp < HITZE || r.name === 'Ohne Raum') continue;
    if (aussen.temp > r.temp && r.offen.length) li.push(['warm', 'Draußen ist es wärmer als im ' + r.name + ' (' + grad(aussen.temp) + ' gegen ' + grad(r.temp) + ' °C). Fenster schließen hält die Hitze draußen.']);
    else if (aussen.temp <= r.temp - 3 && !r.offen.length) li.push(['gut', 'Jetzt lüften kühlt das ' + r.name + ': draußen ' + grad(aussen.temp) + ' °C, drinnen ' + grad(r.temp) + ' °C.']);
  }
  /* Niemand da, Heizung läuft: Vorschlag mit Knopf */
  if (praesenz && praesenz.sensor && !praesenz.da && praesenz.zuletzt && Date.now() - praesenz.zuletzt >= NIEMAND_STD * 3600000 && !abw && daten.raeume.some(r => r.heizt))
    li.push(['warm', 'Seit ' + Math.floor((Date.now() - praesenz.zuletzt) / 3600000) + ' Stunden war niemand da, die Heizung läuft. ',
      h('button', { class: 'chip', type: 'button', onclick: () => abwesendSchalten(true) }, 'Abwesend einschalten')]);
  /* Lüft-Ergebnis: das letzte Lüften der vergangenen 3 Stunden je Raum, wenn Feuchte vorher und nachher bekannt ist */
  const letzte = new Map();
  for (const e of (stat && stat.lueften) || []) if (e.bis > Date.now() - 3 * 3600000 && e.fVor != null && e.fNach != null) letzte.set(e.raum || e.name, e);
  for (const e of letzte.values()) {
    const besser = e.fNach < e.fVor;
    li.push([e.fNach > 60 ? 'warm' : 'gut', 'Gelüftet im ' + (e.raum || e.name) + ' (' + dauer((e.bis - e.von) / 60000) + '): Feuchte ' + e.fVor + ' % → ' + e.fNach + ' %' +
      (e.fNach > 60 ? '. Noch hoch, nochmal lüften.' : besser ? '. Hat gereicht.' : '.')]);
  }
  $('hinweise').hidden = !li.length;
  $('hinweisListe').replaceChildren(...li.slice(0, 14).map(([art, t, knopf]) => h('li', { class: art }, h('span', {}, t, knopf || null))));
}
