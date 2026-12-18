'use strict';
/* Heimklima – Grundriss: die Räume als Rechtecke auf einem Raster aus 6 Spalten.
   Umschaltbar neben den Kacheln. Lage und Größe stehen in dash.grundriss
   ({ Raum: { x, y, b, h } }, Zählung ab 0) und gleichen sich wie die Dashboards ab.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */

const PLAN_SPALTEN = 6, PLAN_ZEILEN = 40, RAUMSICHT = 'heimklima_raumsicht';
let raumSicht = lesen(RAUMSICHT, 'kacheln') === 'plan' ? 'plan' : 'kacheln';
let planBearbeiten = false, planWahl = null;

/* Für dashNorm: nur gültige Rechtecke innerhalb des Rasters */
function planNorm(g) {
  const aus = {};
  for (const [r, p] of Object.entries(g && typeof g === 'object' ? g : {}).slice(0, 60)) {
    if (!p || typeof p !== 'object') continue;
    const x = Math.round(p.x), y = Math.round(p.y), b = Math.round(p.b), hh = Math.round(p.h);
    if (![x, y, b, hh].every(Number.isFinite) || x < 0 || y < 0 || b < 1 || hh < 1 || x + b > PLAN_SPALTEN || y + hh > PLAN_ZEILEN || hh > 6) continue;
    aus[String(r).slice(0, 40)] = { x, y, b, h: hh };
  }
  return aus;
}

const planRaeume = () => (daten ? daten.raeume.filter(r => r.name !== 'Ohne Raum') : []);
const planDaten = () => dash.grundriss || (dash.grundriss = {});
const ueberlappt = (a, c) => a.x < c.x + c.b && c.x < a.x + a.b && a.y < c.y + c.h && c.y < a.y + a.h;
function planFrei(name, pos) {
  if (pos.x < 0 || pos.y < 0 || pos.b < 1 || pos.h < 1 || pos.x + pos.b > PLAN_SPALTEN || pos.y + pos.h > PLAN_ZEILEN || pos.h > 6) return false;
  return Object.entries(planDaten()).every(([n, p]) => n === name || !ueberlappt(pos, p));
}
/* Erste freie Stelle von oben links, bevorzugt 2 × 2 Felder */
function freiePosition(name) {
  for (const [b, hh] of [[2, 2], [1, 1]])
    for (let y = 0; y < PLAN_ZEILEN - hh; y++)
      for (let x = 0; x + b <= PLAN_SPALTEN; x++) if (planFrei(name, { x, y, b, h: hh })) return { x, y, b, h: hh };
  return null;
}
/* Erster Aufruf ohne Plan: alle Räume der Reihe nach, drei nebeneinander */
function planVorschlag() {
  if (Object.keys(planDaten()).length) return;
  planRaeume().forEach((r, i) => { planDaten()[r.name] = { x: (i % 3) * 2, y: Math.floor(i / 3) * 2, b: 2, h: 2 }; });
  if (Object.keys(planDaten()).length) dashGeaendert();
}

function raumSichtSetzen(s) {
  raumSicht = s; schreiben(RAUMSICHT, s);
  planBearbeiten = false; planWahl = null;
  raeumeZeichnen();
}

/* Wird statt raeumeZeichnen() für die Raumfläche benutzt */
function grundrissZeichnen() {
  planVorschlag();
  const p = planDaten(), raeume = planRaeume();
  const drin = raeume.filter(r => p[r.name]);
  const zeilen = Math.max(4, ...drin.map(r => p[r.name].y + p[r.name].h)) + (planBearbeiten ? 2 : 0);
  const flaeche = $('planFlaeche');
  flaeche.style.gridTemplateRows = 'repeat(' + zeilen + ', var(--plan-zeile))';
  flaeche.classList.toggle('bearbeiten', planBearbeiten);
  flaeche.replaceChildren(...drin.map(r => planKachel(r)));
  if (planWahl && !p[planWahl]) planWahl = null;
  /* Räume ohne Platz im Plan: beim Bearbeiten zum Hinzufügen, sonst als Hinweis */
  const rest = raeume.filter(r => !p[r.name]);
  $('planRest').replaceChildren(...(!rest.length ? [] : planBearbeiten
    ? [h('p', { class: 'leise klein' }, 'Noch nicht im Plan, antippen zum Hinzufügen:'),
       h('div', { class: 'szenen' }, rest.map(r => h('button', { class: 'chip', type: 'button', onclick: () => planHinzu(r.name) }, '+ ' + r.name)))]
    : [h('p', { class: 'leise klein' }, 'Nicht im Plan: ' + rest.map(r => r.name).join(', ') + '.')]));
  $('btnPlanBearb').textContent = planBearbeiten ? 'Fertig' : 'Plan bearbeiten';
  $('btnPlanBearb').classList.toggle('haupt', planBearbeiten);
  werkzeugZeigen();
}

function planKachel(r) {
  const pos = planDaten()[r.name], lage = raumLage(r), soll = sollKurz(r);
  const gewaehlt = planBearbeiten && planWahl === r.name;
  return h('button', { class: 'raum plan-raum' + (pos.h === 1 ? ' flach' : '') + (pos.b === 1 ? ' schmal' : ''), type: 'button',
    id: 'raum-' + encodeURIComponent(r.name), 'data-lage': lage.art, 'data-k': 'raum:' + r.name,
    style: 'grid-column:' + (pos.x + 1) + ' / span ' + pos.b + ';grid-row:' + (pos.y + 1) + ' / span ' + pos.h,
    'aria-pressed': planBearbeiten ? String(gewaehlt) : null,
    'aria-label': r.name + (r.temp !== null ? ', ' + grad(r.temp) + ' °C' : '') + (lage.text ? ', ' + lage.text : '') + (soll ? ', Soll ' + soll : '') + (r.heizt ? ', heizt' : ''),
    onclick: () => { if (planBearbeiten) { planWahl = gewaehlt ? null : r.name; grundrissZeichnen(); } else raumOeffnen(r.name); } },
    h('span', { class: 'raum-name' }, r.name),
    r.temp !== null ? h('span', { class: 'temp' }, grad(r.temp), h('small', {}, '°')) : h('span', { class: 'temp leer' }, '–'),
    h('span', { class: 'lage' }, lage.text, r.heizt ? FLAMME() : null));
}

/* Werkzeuge für den gewählten Raum: verschieben und Größe ändern, feldweise.
   Knöpfe statt Ziehen, weil das auf dem Handy genauer ist. */
function werkzeugZeigen() {
  const box = $('planWerkzeug');
  box.hidden = !planBearbeiten;
  if (!planBearbeiten) return;
  if (!planWahl) { box.replaceChildren(h('p', { class: 'leise klein' }, 'Einen Raum antippen, um ihn zu verschieben oder seine Größe zu ändern.')); return; }
  const pos = planDaten()[planWahl];
  const knopf = (text, label, dx, dy, db, dh) => h('button', { class: 'wz', type: 'button', 'aria-label': label,
    onclick: () => planAendern(dx, dy, db, dh) }, text);
  box.replaceChildren(
    h('p', { class: 'klein' }, h('b', {}, planWahl), ' – ' + pos.b + ' × ' + pos.h + ' Felder'),
    h('div', { class: 'plan-knoepfe' },
      h('span', { class: 'gruppe-wz', role: 'group', 'aria-label': 'Verschieben' },
        knopf('←', planWahl + ' nach links', -1, 0, 0, 0), knopf('↑', planWahl + ' nach oben', 0, -1, 0, 0),
        knopf('↓', planWahl + ' nach unten', 0, 1, 0, 0), knopf('→', planWahl + ' nach rechts', 1, 0, 0, 0)),
      h('span', { class: 'gruppe-wz', role: 'group', 'aria-label': 'Größe' },
        knopf('B−', planWahl + ' schmaler', 0, 0, -1, 0), knopf('B+', planWahl + ' breiter', 0, 0, 1, 0),
        knopf('H−', planWahl + ' niedriger', 0, 0, 0, -1), knopf('H+', planWahl + ' höher', 0, 0, 0, 1)),
      h('button', { class: 'knopf weg', type: 'button', onclick: planEntfernen }, 'Aus dem Plan')));
}
function planAendern(dx, dy, db, dh) {
  const alt = planDaten()[planWahl]; if (!alt) return;
  const neu = { x: alt.x + dx, y: alt.y + dy, b: alt.b + db, h: alt.h + dh };
  if (!planFrei(planWahl, neu)) return toast(neu.x < 0 || neu.y < 0 || neu.x + neu.b > PLAN_SPALTEN ? 'Der Plan endet hier' : neu.b < 1 || neu.h < 1 ? 'Kleiner geht nicht' : neu.h > 6 ? 'Höher geht nicht' : 'Da ist schon ein Raum');
  planDaten()[planWahl] = neu; dashGeaendert(); grundrissZeichnen();
  /* Fokus auf demselben Knopf lassen, damit man mehrmals hintereinander tippen kann */
  const ziel = [...$('planWerkzeug').querySelectorAll('button')].find(b => b.getAttribute('aria-label') && b.getAttribute('aria-label').endsWith(
    dx < 0 ? 'links' : dx > 0 ? 'rechts' : dy < 0 ? 'oben' : dy > 0 ? 'unten' : db < 0 ? 'schmaler' : db > 0 ? 'breiter' : dh < 0 ? 'niedriger' : 'höher'));
  if (ziel) ziel.focus({ preventScroll: true });
}
function planHinzu(name) {
  const pos = freiePosition(name);
  if (!pos) return toast('Kein Platz mehr im Plan');
  planDaten()[name] = pos; planWahl = name; dashGeaendert(); grundrissZeichnen();
}
function planEntfernen() {
  if (!planWahl) return;
  delete planDaten()[planWahl]; planWahl = null; dashGeaendert(); grundrissZeichnen();
}

$('btnPlanBearb').addEventListener('click', () => { planBearbeiten = !planBearbeiten; planWahl = null; grundrissZeichnen(); });
document.querySelectorAll('#raumWahl [data-rs]').forEach(b => b.addEventListener('click', () => raumSichtSetzen(b.dataset.rs)));
