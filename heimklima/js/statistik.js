'use strict';
/* Heimklima – Statistik: Raumvergleich, Heizplan, Heizdauer, Schnellzugriff.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Statistik ---------- */
let stat = null, statZeit = 0;
/* Satzende ohne doppelten Punkt, wenn der Text schon auf „Min.“ endet */
const satz = t => /[.!?]$/.test(t) ? t : t + '.';
const BATT_ZUSTAND = { low: 'niedrig', middle: 'mittel', high: 'voll' };
const battText = b => b.prozent != null ? b.prozent + ' %' : (BATT_ZUSTAND[String(b.zustand).toLowerCase()] || b.zustand);
function dauer(min) {
  min = Math.round(min);
  return min < 60 ? min + ' Min.' : Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0') + ' h';
}
async function statistikLaden(erzwingen) {
  if (!erzwingen && Date.now() - statZeit < 300000) { if (sicht === 'statistik') statistikZeichnen(); return; }
  statZeit = Date.now();
  try {
    const d = await rufen({ action: 'statistik' });
    stat = { heute: String(d.heute || ''), heizdauer: d.heizdauer && typeof d.heizdauer === 'object' ? d.heizdauer : {},
      lueften: (Array.isArray(d.lueften) ? d.lueften : []).filter(e => e && Number.isFinite(e.von) && Number.isFinite(e.bis)).slice(-800) };
  } catch (e) { /* älteres Script oder offline */ }
  if (daten) { hinweiseZeigen(); if (sicht === 'statistik') statistikZeichnen(); }
}

function balkenListe(werte, vorher) {
  const max = Math.max(60, ...werte.map(w => w[1]), ...(vorher ? Object.values(vorher) : []));
  return werte.map(([name, min]) => {
    const v = vorher ? Number(vorher[name] || 0) : null;
    const diff = v ? Math.round((min - v) / v * 100) : null;
    return h('div', { class: 'b' }, h('span', {}, name),
      h('div', { class: 'spur', role: 'img', 'aria-label': name + ': ' + dauer(min) + (v !== null ? ', Vorwoche ' + dauer(v) : '') },
        h('div', { class: 'fill', style: 'width:' + Math.max(1, min / max * 100).toFixed(1) + '%' }),
        v ? h('div', { class: 'vorher', style: 'left:calc(' + (v / max * 100).toFixed(1) + '% - 1px)' }) : null),
      h('span', { class: 'wert' }, dauer(min), v !== null ? h('span', { style: 'display:block;font-size:11.5px' }, v ? (diff > 0 ? '+' : '') + diff + ' % zur Vorwoche' : 'Vorwoche 0') : null));
  });
}

/* ---------- Raumvergleich ----------
   Bis zu 4 Räume, 24 Std. / 7 Tage / 30 Tage. Jeder gewählte Raum behält seine
   Farbe, solange er ausgewählt ist (Farbe folgt dem Raum, nicht der Reihenfolge). */
let vgStd = Number(lesen('heimklima_vg_std', 24)) || 24;
let vgFarben = lesen('heimklima_vg_farben', {});   // Raum → Farbplatz 1–4
function vgSpeichern() { schreiben('heimklima_vg_std', vgStd); schreiben('heimklima_vg_farben', vgFarben); }
$('vgZeit').addEventListener('click', e => { const b = e.target.closest('[data-std]'); if (!b) return; vgStd = Number(b.dataset.std); vgSpeichern(); verlaufVergleichZeichnen(); });
function verlaufVergleichZeichnen() {
  const v = verlaufHolen(), namen = Object.keys(v).filter(r => Array.isArray(v[r]) && v[r].length).sort((a, b) => a.localeCompare(b, 'de'));
  $('statVerlauf').hidden = !namen.length;
  if (!namen.length) return;
  for (const r of Object.keys(vgFarben)) if (!namen.includes(r)) delete vgFarben[r];
  /* Erste Auswahl: die zwei Räume mit den meisten Werten, nicht einfach die alphabetisch ersten */
  if (!Object.keys(vgFarben).length) [...namen].sort((a, b) => v[b].length - v[a].length).slice(0, 2).forEach((r, i) => { vgFarben[r] = i + 1; });
  $('vgZeit').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(Number(c.dataset.std) === vgStd)));
  $('vgRaeume').replaceChildren(...namen.map(r => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!!vgFarben[r]), onclick: () => {
    if (vgFarben[r]) delete vgFarben[r];
    else {
      const frei = [1, 2, 3, 4].find(n => !Object.values(vgFarben).includes(n));
      if (!frei) return toast('Höchstens 4 Räume gleichzeitig');
      vgFarben[r] = frei;
    }
    vgSpeichern(); verlaufVergleichZeichnen();
  } }, vgFarben[r] ? h('span', { class: 'farbe', style: 'background:var(--s' + vgFarben[r] + ')' }) : null, r)));
  const jetzt = zehnMin(), start = jetzt - vgStd * 6, luecke = vgStd > 72 ? 13 : 3;
  const reihen = Object.entries(vgFarben).map(([r, f]) => ({ r, f, p: (v[r] || []).filter(p => p[0] >= start) })).filter(x => x.p.length);
  const box = $('vgDiagramm');
  if (!reihen.length) { box.replaceChildren(h('p', { class: 'leise klein' }, 'Für diesen Zeitraum gibt es noch keine Werte. Mit „Verlauf und Statistik im Script“ sammelt das Script auch, wenn die App zu ist.')); return; }
  const alle = reihen.flatMap(x => x.p.map(p => p[1]));
  const lo = Math.floor(Math.min(...alle) - .5), hi = Math.ceil(Math.max(...alle) + .5);
  const B = 600, H = 220, x = t => (t - start) / (jetzt - start) * B, y = w => 8 + (hi - w) / ((hi - lo) || 1) * (H - 16);
  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Temperaturverlauf ' + reihen.map(x => x.r).join(', ') });
  for (const w of [lo, (lo + hi) / 2, hi]) svg.append(s('line', { x1: 0, x2: B, y1: y(w), y2: y(w), stroke: 'var(--raster)', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }));
  for (const rr of reihen) {
    let d = '', vorher = null;
    for (const p of rr.p) { d += (vorher !== null && p[0] - vorher <= luecke ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1) + ' '; vorher = p[0]; }
    svg.append(s('path', { d: d.trim(), fill: 'none', stroke: 'var(--s' + rr.f + ')', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
    /* Ein einzelner Messwert ergibt keine Linie – dann als Punkt zeigen (als HTML, weil das SVG verzerrt wird) */
    if (rr.p.length === 1) rr.punkt = { x: x(rr.p[0][0]) / B * 100, y: y(rr.p[0][1]) / H * 220 };
  }
  const kreuz = s('line', { y1: 0, y2: H, stroke: 'var(--leise)', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' }); svg.append(kreuz);
  const flaeche = h('div', { class: 'vg' }, svg);
  const lab = w => h('span', { class: 'ylab', style: 'top:' + (y(w) / H * 100) + '%' }, grad(w) + '°');
  flaeche.append(lab(hi), lab(lo));
  for (const rr of reihen) if (rr.punkt) flaeche.append(h('span', { style: 'position:absolute;width:9px;height:9px;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;background:var(--s' + rr.f + ');left:' + rr.punkt.x + '%;top:' + rr.punkt.y + 'px' }));
  /* Namen am Linienende; überlappen sie, werden sie auseinandergeschoben */
  const enden = reihen.map(rr => ({ rr, py: y(rr.p[rr.p.length - 1][1]) / H * 220 })).sort((a, b) => a.py - b.py);
  for (let i = 1; i < enden.length; i++) if (enden[i].py - enden[i - 1].py < 15) enden[i].py = enden[i - 1].py + 15;
  for (const e of enden) flaeche.append(h('span', { class: 'endlab', style: 'top:' + e.py + 'px' }, h('span', { class: 'farbe', style: 'background:var(--s' + e.rr.f + ')' }), e.rr.r));
  const tip = h('div', { class: 'tip', hidden: true }); flaeche.append(tip);
  const zeigen = ev => {
    const rc = svg.getBoundingClientRect(); if (!rc.width) return;
    const t = Math.round(start + (ev.clientX - rc.left) / rc.width * (jetzt - start));
    const zeilen = [];
    let tx = null;
    for (const rr of reihen) {
      let best = null; for (const p of rr.p) if (!best || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
      if (best && Math.abs(best[0] - t) <= luecke) { zeilen.push([rr, best[1]]); if (tx === null) tx = best[0]; }
    }
    if (!zeilen.length) { tip.hidden = true; kreuz.setAttribute('visibility', 'hidden'); return; }
    kreuz.setAttribute('x1', x(tx)); kreuz.setAttribute('x2', x(tx)); kreuz.setAttribute('visibility', 'visible');
    const dt = new Date(tx * 600000);
    tip.replaceChildren(h('div', { style: 'font-weight:650' }, (vgStd > 24 ? dt.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ', ' : '') + uhrzeit(tx * 600000) + ' Uhr'),
      ...zeilen.map(([rr, w]) => h('div', {}, h('span', { class: 'farbe', style: 'background:var(--s' + rr.f + ')' }), rr.r + ': ' + grad(w) + ' °C')));
    tip.hidden = false; tip.style.left = Math.max(80, Math.min(rc.width - 80, x(tx) / B * rc.width)) + 'px';
  };
  svg.addEventListener('pointermove', zeigen); svg.addEventListener('pointerdown', zeigen);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; kreuz.setAttribute('visibility', 'hidden'); });
  const txt = { 24: 'vor 24 Std.', 168: 'vor 7 Tagen', 720: 'vor 30 Tagen' }[vgStd] || '';
  box.replaceChildren(flaeche, h('div', { class: 'vg achse' }, h('span', {}, txt), h('span', {}, 'jetzt')));
}

/* ---------- Heizplan ----------
   Aus den Tuya-Automationen mit Uhrzeit. loops: Sonntag bis Samstag, „1“ = aktiv. */
let plan = null, planZeit = 0;
async function planLaden(erzwingen) {
  if (!erzwingen && Date.now() - planZeit < 600000) return;
  planZeit = Date.now();
  try { const d = await rufen({ action: 'heizplan' }); plan = Array.isArray(d.plan) ? d.plan : []; } catch (e) { plan = null; }
  if (sicht === 'statistik') planZeichnen();
}
const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
function tageText(loops) {
  const l = String(loops || '').padEnd(7, '0');
  if (l === '1111111') return 'Täglich';
  if (l === '0111110') return 'Mo–Fr';
  if (l === '1000001') return 'Sa + So';
  const reihe = [1, 2, 3, 4, 5, 6, 0].filter(i => l[i] === '1').map(i => TAGE[i]);
  return reihe.length ? reihe.join(', ') : 'Einmalig';
}
function aktionText(a) {
  const g = daten && daten.nachId.get(a.id);
  const wer = g ? g.name : 'Gerät';
  if (a.code === 'temp_set') { const f = g && g.faktor ? g.faktor : 10; return wer + ' ' + grad(Number(a.wert) / f) + ' °C'; }
  if (a.code === 'mode') return wer + ': ' + modusName(a.wert);
  if (a.code === 'switch_led') return wer + (a.wert ? ' an' : ' aus');
  return wer;
}
function planZeichnen() {
  if (plan === null) { $('planListe').replaceChildren(h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Lade …')); planLaden(); return; }
  /* Nur Automationen, die Heizkörper stellen */
  const heiz = plan.filter(p => p.aktionen.some(a => a.code === 'temp_set' || a.code === 'mode'));
  $('planListe').replaceChildren(...(heiz.length ? heiz.map(p => h('div', { class: 'plan' },
    h('b', { class: p.an ? '' : 'leise' }, p.name + (p.an ? '' : ' (ausgeschaltet)')),
    h('span', {}, p.zeiten.length ? p.zeiten.map(z => tageText(z.tage) + ' ' + z.zeit + ' Uhr').join('; ') : 'Ohne feste Uhrzeit, wird durch ein Gerät oder eine Bedingung ausgelöst'),
    h('span', { class: 'leise', style: 'display:block' }, p.aktionen.filter(a => a.code !== 'switch_led').map(aktionText).join(', '))))
    : [h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Keine Automationen gefunden, die Heizkörper stellen.')]));
}

function statistikZeichnen() {
  if (!daten) return;
  const hd = (stat && stat.heizdauer) || {}, lf = (stat && stat.lueften) || [];
  $('statLeer').hidden = !!(Object.keys(hd).length || lf.length);
  /* Heizdauer: heute und Summe der letzten 7 Tage je Raum */
  const tage = Object.keys(hd).sort(), heute = (stat && stat.heute) || tage[tage.length - 1];
  const heuteW = Object.entries(hd[heute] || {}).sort((a, b) => b[1] - a[1]);
  /* Diese Woche (letzte 7 Tage inkl. heute) gegen die 7 Tage davor */
  const summe = liste => { const o = {}; for (const t of liste) for (const [r, m] of Object.entries(hd[t] || {})) o[r] = (o[r] || 0) + Number(m || 0); return o; };
  const iTag = tage.indexOf(heute) >= 0 ? tage.indexOf(heute) : tage.length - 1;
  const dieseTage = tage.slice(Math.max(0, iTag - 6), iTag + 1), vorTage = tage.slice(Math.max(0, iTag - 13), Math.max(0, iTag - 6));
  const woche = summe(dieseTage), vorwoche = summe(vorTage);
  const wocheW = Object.entries(woche).sort((a, b) => b[1] - a[1]);
  $('statHeiz').hidden = !tage.length;
  $('heizText').textContent = 'Zeit, in der das Thermostat wärmer wollte, als es im Raum war (Soll über Ist).';
  $('heizBalken').replaceChildren(...[
    h('p', { class: 'klein', style: 'font-weight:650' }, 'Heute'), ...(heuteW.length ? balkenListe(heuteW) : [h('p', { class: 'leise klein' }, 'Heute hat noch kein Raum geheizt.')]),
    h('p', { class: 'klein', style: 'font-weight:650;margin-top:8px' }, 'Diese Woche' + (vorTage.length ? ', Strich = Vorwoche' : '')),
    ...(wocheW.length ? balkenListe(wocheW, vorTage.length ? vorwoche : null) : [h('p', { class: 'leise klein' }, 'Noch keine Werte.')]),
    vorTage.length ? null : h('p', { class: 'leise klein' }, 'Vergleich mit der Vorwoche, sobald 8 Tage gesammelt sind.')].filter(Boolean));   // replaceChildren macht aus null den Text „null“
  verlaufVergleichZeichnen();
  planZeichnen();
  /* Lüften je Fenster */
  const jeF = new Map();
  for (const e of lf) { const k = e.id || e.name; if (!jeF.has(k)) jeF.set(k, []); jeF.get(k).push(e); }
  $('statLuft').hidden = !lf.length;
  $('luftListe').replaceChildren(...[...jeF.values()].sort((a, b) => b.length - a.length).map(l => {
    const summe = l.reduce((n, e) => n + (e.bis - e.von) / 60000, 0), geheizt = l.filter(e => e.geheizt).length, letzt = l[l.length - 1];
    const tag = new Date(letzt.bis).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    return h('div', { class: 'luft' }, h('b', {}, mitRaum(letzt.name, letzt.raum)),
      h('span', { class: 'leise' }, satz(l.length + '× gelüftet, zusammen ' + dauer(summe)) + ' '),
      geheizt ? h('span', { class: 'offen' }, geheizt + '× lief dabei die Heizung. ') : null,
      h('span', { class: 'leise' }, satz('Zuletzt ' + tag + ' ' + uhrzeit(letzt.bis) + ' Uhr, ' + dauer((letzt.bis - letzt.von) / 60000) +
        (letzt.fVor != null && letzt.fNach != null ? ', Feuchte ' + letzt.fVor + ' % → ' + letzt.fNach + ' %' : ''))));
  }));
  /* Geräte: Batterie und Erreichbarkeit, Probleme zuerst */
  const ger = daten.geraete.filter(g => g.batterie || !g.online)
    .sort((a, b) => ((b.batterie && b.batterie.schwach) || !b.online) - ((a.batterie && a.batterie.schwach) || !a.online) || a.name.localeCompare(b.name, 'de'));
  $('statGesund').hidden = !ger.length;
  const problem = g => !g.online || (g.batterie && g.batterie.schwach);
  const zeile = g => h('div', { class: 'luft' }, h('b', { class: problem(g) ? 'offen' : '' }, mitRaum(g.name, g.raum)),
    h('span', { class: 'leise' }, (g.online ? 'Online' : 'Offline') + (g.batterie ? ', Batterie ' + battText(g.batterie) + (g.batterie.schwach ? ' – bald wechseln' : '') : '')));
  const schlecht = ger.filter(problem), gut = ger.filter(g => !problem(g));
  /* Nur Probleme offen zeigen, der Rest steht zugeklappt darunter */
  $('gesundListe').replaceChildren(...[
    ...(schlecht.length ? schlecht.map(zeile) : [h('p', { class: 'klein', style: 'margin-top:8px' }, 'Alle Geräte erreichbar, keine Batterie schwach.')]),
    gut.length ? h('details', { class: 'geraete' }, h('summary', {}, 'Alle anderen Geräte (' + gut.length + '), alles in Ordnung'), ...gut.map(zeile)) : null].filter(Boolean));
}
/* Raum in Klammern nur, wenn er nicht schon im Gerätenamen steckt („Fenster Badezimmer“) */
function mitRaum(name, raum) {
  if (!raum) return name;
  const n = name.toLowerCase(), r = raum.toLowerCase();
  return n.includes(r) || r.split(/[\s/-]+/).some(w => w.length > 3 && n.includes(w)) ? name : name + ' (' + raum + ')';
}

/* ---------- Schnellzugriff ----------
   Langer Druck aufs App-Symbol bietet „Abwesend“, „Zurück“ und „Nacht“ an
   (manifest.webmanifest → shortcuts). Weil so ein Link auch von woanders
   kommen könnte, fragt die App vor dem Schalten einmal nach. */
async function aktionAusAdresse() {
  const a = new URLSearchParams(location.search).get('aktion');
  if (!a) return;
  history.replaceState(null, '', location.pathname);
  if (a === 'abwesend' && await frage('Abwesend einschalten?', 'Alle Heizkörper gehen auf 16 °C. „Zurück“ stellt die jetzigen Werte wieder her.', 'Einschalten')) return abwesendSchalten(true);
  if (a === 'homeoffice' && await frage('Homeoffice einschalten?', 'Alle Heizkörper gehen auf 16 °C, wie wenn niemand da ist. „Zurück“ stellt die jetzigen Werte wieder her.', 'Einschalten')) return abwesendSchalten(true, 'homeoffice');
  if (a === 'zurueck' && await frage('Zurück von abwesend?', 'Die Heizkörper bekommen ihre vorherigen Werte zurück.', 'Zurückstellen')) return abwesendSchalten(false);
  if (a === 'nacht') {
    if (!daten) await laden();
    const z = daten && daten.szenen.find(x => /nacht/i.test(x.name));
    if (!z) return toast('Keine Szene mit „Nacht“ im Namen gefunden.');
    if (await frage('Szene „' + z.name + '“ auslösen?', 'Die Szene aus der Tuya-App wird ausgeführt.', 'Auslösen')) szene(z);
  }
}
