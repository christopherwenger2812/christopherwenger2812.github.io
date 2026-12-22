'use strict';
/* Heimklima – Statistik: Raumvergleich, Heizplan, Heizdauer, Schnellzugriff.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Statistik ---------- */
let stat = null, statZeit = 0;
async function statistikLaden(erzwingen) {
  if (!erzwingen && Date.now() - statZeit < 300000) { if (sicht === 'statistik') statistikZeichnen(); return; }
  statZeit = Date.now();
  try {
    zustandLaden();
    const d = await rufen({ action: 'statistik' });
    stat = { heute: String(d.heute || ''), heizdauer: d.heizdauer && typeof d.heizdauer === 'object' ? d.heizdauer : {},
      lueften: (Array.isArray(d.lueften) ? d.lueften : []).filter(e => e && Number.isFinite(e.von) && Number.isFinite(e.bis)).slice(-800),
      heiznacht: d.heiznacht && typeof d.heiznacht === 'object' ? d.heiznacht : {} };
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
  $('planListe').replaceChildren(...(heiz.length ? heiz.map(p => h('div', { class: 'luft' },
    h('b', { class: p.an ? '' : 'leise' }, p.name + (p.an ? '' : ' (ausgeschaltet)')),
    h('span', {}, p.zeiten.length ? p.zeiten.map(z => tageText(z.tage) + ' ' + z.zeit + ' Uhr').join('; ') : 'Ohne feste Uhrzeit, wird durch ein Gerät oder eine Bedingung ausgelöst'),
    h('span', { class: 'leise', style: 'display:block' }, p.aktionen.filter(a => a.code !== 'switch_led').map(aktionText).join(', '))))
    : [h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Keine Automationen gefunden, die Heizkörper stellen.')]));
}

/* ---------- Reiter ----------
   Fünf Bereiche statt einer langen Seite. Der zuletzt gewählte bleibt gemerkt. */
const STAT_REITER = ['temperatur', 'heizen', 'lueften', 'gas', 'geraete'], STAT_TAB = 'heimklima_stat_tab';
let statTab = STAT_REITER.includes(lesen(STAT_TAB, '')) ? lesen(STAT_TAB, '') : 'heizen';
function statReiterZeigen() {
  document.querySelectorAll('#statReiter [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === statTab)));
  document.querySelectorAll('#statistikAnsicht .karte[data-tab]').forEach(k => k.classList.toggle('versteckt', k.dataset.tab !== statTab));
}
$('statReiter').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  statTab = b.dataset.tab; schreiben(STAT_TAB, statTab); statistikZeichnen();
});
/* Große Kennzahl oben im Reiter: eine Zahl und ein Satz dazu */
function kennzahl(zahl, einheit, text, gut) {
  $('statZahl').hidden = false;
  $('statZahl').replaceChildren(h('span', { class: 'zahl gross-zahl' }, zahl, einheit ? h('small', {}, einheit) : null), h('span', { class: 'leise' }, text, gut ? [' ', h('b', { class: gut[0] }, gut[1])] : null));
}

function statistikZeichnen() {
  if (!daten) return;
  statReiterZeigen();
  $('statZahl').hidden = true;
  const hd = (stat && stat.heizdauer) || {}, lf = (stat && stat.lueften) || [];
  $('statLeer').hidden = !!(Object.keys(hd).length || lf.length) || !['heizen', 'lueften'].includes(statTab);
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
  if (statTab === 'heizen' && wocheW.length) {
    const ges = Object.values(woche).reduce((a, b) => a + b, 0), vor = Object.values(vorwoche).reduce((a, b) => a + b, 0);
    const pr = vorTage.length && vor ? Math.round((ges - vor) / vor * 100) : null;
    kennzahl(dauer(ges).replace(' h', '').replace(' Min.', ''), ges < 60 ? ' Min.' : ' h', 'in den letzten 7 Tagen geheizt' + (pr === null ? '.' : ','),
      pr === null ? null : pr === 0 ? ['', 'gleich wie davor'] : [pr < 0 ? 'gut' : 'offen', Math.abs(pr) + ' % ' + (pr < 0 ? 'weniger' : 'mehr') + ' als davor']);
  }
  if (statTab === 'lueften' && lf.length) {
    const mit = lf.filter(e => e.geheizt).length;
    kennzahl(lf.length + '×', '', 'in 14 Tagen gelüftet' + (mit ? ',' : ', nie bei laufender Heizung.'), mit ? ['offen', mit + '× lief dabei die Heizung'] : null);
  }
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
  nachtZeichnen();
  gasZeichnen();
  /* Gerätezustand: Batterie mit Prognose, Aussetzer der letzten 14 Tage, Probleme zuerst.
     „Bald“ heißt: schwach, oder laut Prognose in höchstens 30 Tagen leer. */
  const zb = id => zustand && zustand.batterie[id], zo = id => zustand && zustand.offline[id];
  const ger = daten.geraete.filter(g => g.batterie || !g.online || zo(g.id));
  const bald = g => !!(g.batterie && (g.batterie.schwach || (zb(g.id) && zb(g.id).tage !== null && zb(g.id).tage <= 30)));
  const wackelt = g => !!(zo(g.id) && zo(g.id).anzahl >= 3);
  const problem = g => !g.online || bald(g) || wackelt(g);
  const prognose = t => t === null ? '' : t <= 1 ? ', fast leer' : t < 14 ? ', reicht noch etwa ' + t + ' Tage' : t < 70 ? ', reicht noch etwa ' + Math.round(t / 7) + ' Wochen' : ', reicht noch etwa ' + Math.round(t / 30) + ' Monate';
  const zeile = g => {
    const b = zb(g.id), o = zo(g.id);
    return h('div', { class: 'luft' }, h('b', { class: problem(g) ? 'offen' : '' }, mitRaum(g.name, g.raum)),
      h('span', { class: 'leise' }, (g.online ? 'Online' : 'Offline') +
        (g.batterie ? ', Batterie ' + battText(g.batterie) + (b ? prognose(b.tage) : '') + (g.batterie.schwach ? ', bald wechseln' : '') : '') +
        (o ? ', ' + (o.anzahl === 1 ? '1× offline' : o.anzahl + '× offline') + ' in 14 Tagen' : '') + '.'));
  };
  ger.sort((a, b) => problem(b) - problem(a) || a.name.localeCompare(b.name, 'de'));
  const schlecht = ger.filter(problem), gut = ger.filter(g => !problem(g));
  /* Tuya-Testzeitraum: ohne ihn ruft Heimklima nichts mehr ab */
  const ab = zustand && zustand.ablauf, rest = ab ? tageBis(ab) : null;
  $('ablaufInfo').replaceChildren(...(ab ? [h('div', { class: 'luft' }, h('b', { class: rest <= 14 ? 'offen' : '' }, 'Tuya-Testzeitraum'),
    h('span', { class: 'leise' }, rest < 0 ? 'Abgelaufen am ' + ab.split('-').reverse().join('.') + '. Auf iot.tuya.com verlängern.'
      : 'Endet am ' + ab.split('-').reverse().join('.') + (rest === 0 ? ', also heute.' : ', in ' + rest + (rest === 1 ? ' Tag.' : ' Tagen.')) + (rest <= 14 ? ' Jetzt auf iot.tuya.com verlängern.' : '')))]
    : [h('div', { class: 'luft' }, h('b', {}, 'Tuya-Testzeitraum'), h('span', { class: 'leise' }, 'Ende unbekannt. Trag es unter Einstellungen → Tuya ein, dann erinnert dich Heimklima rechtzeitig.'))]));
  $('statGesund').hidden = false;
  /* Nur Probleme offen zeigen, der Rest steht zugeklappt darunter */
  $('gesundListe').replaceChildren(...[
    ...(schlecht.length ? schlecht.map(zeile) : [h('p', { class: 'klein', style: 'margin-top:8px' }, 'Alle Geräte erreichbar, keine Batterie bald leer.')]),
    gut.length ? h('details', { class: 'geraete' }, h('summary', {}, 'Alle anderen Geräte (' + gut.length + '), alles in Ordnung'), ...gut.map(zeile)) : null].filter(Boolean));
}

/* ---------- Nachts geheizt ----------
   Räume, in denen in den letzten 7 Nächten im Schnitt mindestens eine Stunde
   geheizt wurde. Dazu die mittlere Nachttemperatur aus dem Verlauf. */
function nachtZeichnen() {
  const hn = (stat && stat.heiznacht) || {}, naechte = Object.keys(hn).sort().slice(-7);
  const je = {};
  for (const t of naechte) for (const [r, m] of Object.entries(hn[t] || {})) if (r !== '-' && Number.isFinite(m)) je[r] = (je[r] || 0) + m;
  const v = verlaufHolen(), nachtMittel = raum => {
    const w = (v[raum] || []).filter(p => { const s = new Date(p[0] * 600000).getHours(); return (s >= 22 || s < 6) && p[0] > Date.now() / 600000 - 7 * 144; }).map(p => p[1]);
    return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
  };
  const zeilen = Object.entries(je).map(([r, m]) => [r, m / naechte.length]).filter(([, m]) => m >= 60).sort((a, b) => b[1] - a[1]);
  $('statNacht').hidden = !naechte.length;
  $('nachtListe').replaceChildren(...(zeilen.length ? zeilen.map(([r, m]) => {
    const t = nachtMittel(r);
    return h('div', { class: 'luft' }, h('b', {}, r), h('span', { class: 'leise' }, 'Im Schnitt ' + dauer(m) + ' je Nacht geheizt' + (t !== null ? ', nachts ' + grad(t) + ' °C' : '') +
      '. Eine Nachtabsenkung, etwa 17 °C von 22 bis 6 Uhr als Tuya-Automation mit Uhrzeit, spart hier Gas.'));
  }) : [h('p', { class: 'klein', style: 'margin-top:8px' }, 'Nachts wurde kaum geheizt, hier gibt es nichts abzusenken.')]));
}

/* ---------- Gasverbrauch je Heizgradtag ----------
   Zählerstände kommen aus Tagwerk (gleiche Adresse, organizer_meters/organizer_readings,
   nur lesen). Heimklima rechnet je Ableseabstand: kWh = m³ × Umrechnungsfaktor aus
   Tagwerk, Heizgradtage nach VDI 3807 (20 °C minus Tagesmittel, nur Tage unter 15 °C). */
let gasGrad = null, gasGradHolt = false;
function tagwerkGas() {
  let meters = [], readings = [];
  try { meters = JSON.parse(localStorage.getItem('organizer_meters') || '[]'); readings = JSON.parse(localStorage.getItem('organizer_readings') || '[]'); } catch (e) { return null; }
  const m = (Array.isArray(meters) ? meters : []).find(x => x && x.kind === 'gas' && x.id != null);
  if (!m) return null;
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const st = (Array.isArray(readings) ? readings : []).filter(r => r && String(r.meter) === String(m.id) && re.test(r.date) && Number.isFinite(Number(r.value)))
    .map(r => ({ tag: r.date, wert: Number(r.value) })).sort((a, b) => a.tag < b.tag ? -1 : 1);
  return { name: String(m.name || 'Gas').slice(0, 40), faktor: Number(m.factor) > 0 ? Number(m.factor) : 10, staende: st };
}
const tagPlus = (t, n) => new Date(new Date(t + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
async function gasGradHolen(von, bis) {
  if (gasGradHolt) return;
  gasGradHolt = true;
  try { const d = await rufen({ action: 'gradtage', von, bis }); gasGrad = { von, bis, tage: d.tage || {}, ort: String(d.ort || '') }; }
  catch (e) { gasGrad = { von, bis, tage: {}, fehler: e.message }; }
  finally { gasGradHolt = false; if (sicht === 'statistik') gasZeichnen(); }
}
/* Je Ableseabstand: m³, kWh, Heizgradtage. Unter 3 Tagen oder bei Zählerrücksprung
   wird der Abstand übersprungen; je Heizgradtag nur mit genug Wetterdaten. */
function gasZeitraeume(g, st, gradTage) {
  const zeitraeume = [];
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1], b = st[i], tage = Math.round((new Date(b.tag) - new Date(a.tag)) / 86400000);
    if (tage < 3 || b.wert < a.wert) continue;
    let gt = 0, fehlt = 0;
    for (let t = a.tag; t < b.tag; t = tagPlus(t, 1)) { const m = gradTage[t]; if (!Number.isFinite(m)) { fehlt++; continue; } if (m < 15) gt += 20 - m; }
    const m3 = b.wert - a.wert, kwh = m3 * g.faktor;
    zeitraeume.push({ von: a.tag, bis: b.tag, tage, m3, kwh, gt, fehlt, jeGt: gt >= 20 && fehlt <= tage / 5 ? kwh / gt : null });
  }
  return zeitraeume;
}
function gasZeichnen() {
  const box = $('gasInhalt'), g = tagwerkGas();
  $('statKosten').hidden = true;
  if (!g || g.staende.length < 2) {
    box.replaceChildren(h('p', { class: 'klein', style: 'margin-top:8px' }, !g ? 'Auf diesem Gerät gibt es in Tagwerk keinen Gaszähler. Leg ihn in Tagwerk unter Zähler an und trag Ablesungen ein, dann rechnet Heimklima hier mit.'
      : 'In Tagwerk steht erst ' + (g.staende.length ? 'eine Ablesung' : 'keine Ablesung') + ' für „' + g.name + '“. Ab zwei Ablesungen geht es los.'));
    return;
  }
  /* Höchstens 3 Jahre zurück, so weit reicht der Speicher der Gradtage */
  const grenze = tagPlus(new Date().toISOString().slice(0, 10), -1095);
  const st = g.staende.filter(x => x.tag >= grenze);
  if (st.length < 2) { box.replaceChildren(h('p', { class: 'klein' }, 'Die Ablesungen sind älter als 3 Jahre.')); return; }
  /* Wetter ab der ersten Ablesung bzw. dem Vorjahr des Abrechnungsjahres bis heute (für Schätzung und Prognose) */
  const heute = new Date().toISOString().slice(0, 10), vjStart = tagPlus(abrechnungsJahr(dash.kosten ? dash.kosten.start : 1, heute).von, -366);
  const von = st[0].tag < vjStart ? st[0].tag : vjStart, bis = heute;
  if (!gasGrad || gasGrad.von !== von || gasGrad.bis !== bis) { box.replaceChildren(h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Hole Außentemperaturen …')); gasGradHolen(von, bis); return; }
  if (gasGrad.fehler) { box.replaceChildren(h('p', { class: 'klein offen', style: 'margin-top:8px' }, gasGrad.fehler)); return; }
  const zeitraeume = gasZeitraeume(g, st, gasGrad.tage);
  if (!zeitraeume.length) { box.replaceChildren(h('p', { class: 'klein' }, 'Die Ablesungen liegen zu dicht beieinander (mindestens 3 Tage Abstand).')); return; }
  const datum = t => t.split('-').reverse().join('.').replace(/^(\d\d\.\d\d\.)\d\d(\d\d)$/, '$1$2');
  const zahl = (x, n) => x.toLocaleString('de-DE', { maximumFractionDigits: n || 0 });
  /* Vergleich: letzter Zeitraum mit Heizbedarf gegen den Schnitt der Zeiträume davor */
  const mit = zeitraeume.filter(z => z.jeGt !== null), letzt = mit[mit.length - 1], davor = mit.slice(0, -1);
  const schnitt = davor.length ? davor.reduce((s, z) => s + z.kwh, 0) / davor.reduce((s, z) => s + z.gt, 0) : null;
  const diff = letzt && schnitt ? Math.round((letzt.jeGt - schnitt) / schnitt * 100) : null;
  const max = Math.max(...mit.map(z => z.jeGt), 1);
  box.replaceChildren(
    letzt ? h('p', { class: 'klein', style: 'margin-top:10px' }, h('b', {}, zahl(letzt.jeGt, 1) + ' kWh je Heizgradtag'), ' vom ' + datum(letzt.von) + ' bis ' + datum(letzt.bis) +
      (diff !== null ? ', ' + (diff === 0 ? 'gleich wie' : Math.abs(diff) + ' % ' + (diff < 0 ? 'weniger als' : 'mehr als')) + ' im Schnitt davor.' : '.')) : null,
    h('div', { class: 'balken' }, ...zeitraeume.slice(-8).map(z => h('div', { class: 'b' },
      h('span', {}, datum(z.von) + '–' + datum(z.bis)),
      z.jeGt !== null ? h('div', { class: 'spur', role: 'img', 'aria-label': zahl(z.jeGt, 1) + ' kWh je Heizgradtag' }, h('div', { class: 'fill', style: 'width:' + Math.max(1, z.jeGt / max * 100).toFixed(1) + '%' })) : h('span', { class: 'leise klein' }, z.gt < 20 ? 'kaum Heizbedarf' : 'Wetterdaten fehlen'),
      h('span', { class: 'wert' }, z.jeGt !== null ? zahl(z.jeGt, 1) : '–', h('span', { style: 'display:block;font-size:11.5px' }, zahl(z.m3, 1) + ' m³, ' + zahl(z.gt) + ' Gt'))))),
    h('p', { class: 'leise klein', style: 'margin-top:10px' }, 'Zähler „' + g.name + '“, ' + zahl(g.faktor, 2) + ' kWh je m³ (Faktor aus Tagwerk). Außentemperatur von Open-Meteo' + (gasGrad.ort ? ' für ' + gasGrad.ort : '') + '.'));
  const mod = gasModell(zeitraeume);
  $('kostenInhalt').replaceChildren(...kostenKarte(g, st, mod));
  $('vorjahrInhalt').replaceChildren(...(vorjahrKarte(g, st, mod) || []));
  $('statKosten').hidden = false;
}


/* ---------- Heizkosten und Vorjahresvergleich ----------
   Modell je Tag: kWh = Grundlast + k × Heizgradtage. Die Grundlast ist Warmwasser
   und Kochen, k der Heizanteil. Beides wird aus den Ableseabständen geschätzt
   (kleinste Quadrate); mit zu wenigen Ablesungen gibt es nur k. Damit lässt sich
   der gemessene Verbrauch eines Abstands auf seine Tage verteilen (kalte Tage
   bekommen mehr), die Zeit seit der letzten Ablesung schätzen und der Rest des
   Abrechnungsjahres mit dem Wetter vom Vorjahr hochrechnen. */
function gasModell(zr) {
  const ok = zr.filter(z => z.fehlt <= z.tage / 5);
  if (!ok.length) return null;
  const st = ok.reduce((s, z) => s + z.tage * z.tage, 0), sg = ok.reduce((s, z) => s + z.tage * z.gt, 0), gg = ok.reduce((s, z) => s + z.gt * z.gt, 0);
  const sk = ok.reduce((s, z) => s + z.tage * z.kwh, 0), gk = ok.reduce((s, z) => s + z.gt * z.kwh, 0), det = st * gg - sg * sg;
  if (ok.length >= 3 && det > 1e-6) {
    const grund = (sk * gg - gk * sg) / det, k = (st * gk - sg * sk) / det;
    if (grund >= 0 && k > 0) return { grund, k };
  }
  const kwh = ok.reduce((s, z) => s + z.kwh, 0), gt = ok.reduce((s, z) => s + z.gt, 0), tage = ok.reduce((s, z) => s + z.tage, 0);
  return gt > 0 ? { grund: 0, k: kwh / gt } : { grund: kwh / tage, k: 0 };
}
/* Heizgradtage eines Tages; fehlt das Wetter (Zukunft, heute), gilt derselbe Tag im Vorjahr */
function gtTag(gradTage, t) {
  for (const x of [t, tagPlus(t, -364), tagPlus(t, -728)]) { const m = gradTage[x]; if (Number.isFinite(m)) return m < 15 ? 20 - m : 0; }
  return null;
}
/* kWh je Tag: gemessen (auf die Tage des Abstands verteilt) oder geschätzt */
function gasTage(st, gradTage, mod, g, bis) {
  const aus = {}, schaetz = t => { const x = gtTag(gradTage, t); return x === null ? null : mod.grund + mod.k * x; };
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1], b = st[i];
    if (b.wert < a.wert) continue;
    const kwh = (b.wert - a.wert) * g.faktor, tage = [];
    for (let t = a.tag; t < b.tag; t = tagPlus(t, 1)) tage.push([t, schaetz(t)]);
    const summe = tage.reduce((s, [, x]) => s + (x ?? 0), 0);
    for (const [t, x] of tage) aus[t] = { kwh: summe > 0 ? kwh * (x ?? 0) / summe : kwh / tage.length, gemessen: true };
  }
  for (let t = st.length ? st[st.length - 1].tag : bis; t <= bis; t = tagPlus(t, 1)) if (!aus[t]) { const x = schaetz(t); if (x !== null) aus[t] = { kwh: x, gemessen: false }; }
  return aus;
}
const KOSTEN_MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function abrechnungsJahr(start, heute) {
  const j = Number(heute.slice(0, 4)), mm = String(start).padStart(2, '0');
  let von = j + '-' + mm + '-01'; if (von > heute) von = (j - 1) + '-' + mm + '-01';
  return { von, bis: tagPlus(hkTagPlusMonate(von, 12), -1) };
}
/* Rechnung für Anzeige und Export: { fehler } oder alle Zahlen des Abrechnungsjahres */
function kostenRechnen(g, st, mod) {
  const k = dash.kosten, heute = new Date().toISOString().slice(0, 10);
  if (!k) return { fehler: 'ohneTarif' };
  if (!mod) return { fehler: 'ohneModell' };
  const aj = abrechnungsJahr(k.start, heute), tage = gasTage(st, gasGrad.tage, mod, g, aj.bis);
  const letzteAbl = st[st.length - 1].tag, monate = [];
  for (let m = 0; m < 12; m++) {
    const von = hkTagPlusMonate(aj.von, m), bis = tagPlus(hkTagPlusMonate(aj.von, m + 1), -1);
    let kwh = 0, art = 'gemessen', fehlt = 0;
    for (let t = von; t <= bis; t = tagPlus(t, 1)) { const x = tage[t]; if (!x) { fehlt++; continue; } kwh += x.kwh; if (!x.gemessen) art = t > heute ? 'prognose' : 'geschaetzt'; }
    if (fehlt > 3) art = 'luecke';
    monate.push({ von, kwh, art, euro: kwh * k.preis / 100 + k.grund });
  }
  if (monate.some(x => x.art === 'luecke')) return { fehler: 'luecke', aj };
  const jahrKwh = monate.reduce((s, x) => s + x.kwh, 0), jahrEuro = monate.reduce((s, x) => s + x.euro, 0), abschl = 12 * k.abschlag, diff = jahrEuro - abschl;
  const bisher = monate.filter(x => x.von <= heute).reduce((s, x) => s + x.euro, 0);
  return { k, aj, monate, jahrKwh, jahrEuro, abschl, diff, bisher, letzteAbl, mod };
}
function kostenKarte(g, st, mod) {
  const zahl = (x, n) => x.toLocaleString('de-DE', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 });
  const form = kostenForm(), r = kostenRechnen(g, st, mod);
  if (r.fehler === 'ohneTarif') return [h('p', { class: 'klein', style: 'margin-top:8px' }, 'Trag deinen Gastarif ein (steht auf der letzten Abrechnung), dann rechnet Heimklima Kosten und Nachzahlung hoch.'), form];
  if (r.fehler === 'ohneModell') return [h('p', { class: 'klein' }, 'Für die Hochrechnung fehlen noch Ablesungen mit Wetterdaten.'), form];
  if (r.fehler === 'luecke') return [h('p', { class: 'klein' }, 'Für das Abrechnungsjahr ab ' + r.aj.von.split('-').reverse().join('.') + ' fehlen Ablesungen oder Wetterdaten. Trag in Tagwerk eine Ablesung von vor dem ' + r.aj.von.split('-').reverse().join('.') + ' ein.'), form];
  const { k, aj, monate, jahrKwh, jahrEuro, abschl, diff, bisher, letzteAbl } = r, max = Math.max(...monate.map(x => x.euro), 1);
  return [
    h('p', { class: 'kosten-ergebnis', 'data-art': k.abschlag ? (diff > 0 ? 'warm' : 'passend') : '' },
      k.abschlag ? (Math.abs(diff) < 25 ? 'Passt etwa zum Abschlag' : diff > 0 ? 'Voraussichtlich ' + zahl(diff) + ' € Nachzahlung' : 'Voraussichtlich ' + zahl(-diff) + ' € Guthaben') : 'Etwa ' + zahl(jahrEuro) + ' € im Jahr'),
    h('p', { class: 'klein' }, 'Abrechnungsjahr ' + aj.von.split('-').reverse().join('.') + ' bis ' + aj.bis.split('-').reverse().join('.') + ': etwa ' + zahl(jahrKwh) + ' kWh, ' + zahl(jahrEuro) + ' €' +
      (k.abschlag ? ', Abschläge ' + zahl(abschl) + ' €' : '') + '. Bisher ' + zahl(bisher) + ' €.'),
    h('div', { class: 'balken kosten' }, monate.map(x => h('div', { class: 'b', 'data-art': x.art },
      h('span', {}, KOSTEN_MONATE[Number(x.von.slice(5, 7)) - 1] + ' ' + x.von.slice(2, 4)),
      h('div', { class: 'spur', role: 'img', 'aria-label': zahl(x.euro) + ' Euro, ' + (x.art === 'gemessen' ? 'gemessen' : x.art === 'prognose' ? 'Prognose' : 'geschätzt') }, h('div', { class: 'fill', style: 'width:' + Math.max(1, x.euro / max * 100).toFixed(1) + '%' })),
      h('span', { class: 'wert' }, zahl(x.euro) + ' €')))),
    h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Kräftige Balken: gemessen (bis zur letzten Ablesung am ' + letzteAbl.split('-').reverse().join('.') + '). Blasse: geschätzt mit dem Wetter, für die Zukunft mit dem Wetter vom Vorjahr. ' +
      'Grundlast etwa ' + zahl(mod.grund, 1) + ' kWh am Tag (Warmwasser, Kochen), dazu ' + zahl(mod.k, 1) + ' kWh je Heizgradtag.'),
    form];
}
/* Vorjahr: dieselben Tage (Abrechnungsjahresbeginn bis letzte Ablesung) ein Jahr früher.
   Wetterbereinigt heißt: der Heizanteil des Vorjahres auf die Heizgradtage von jetzt
   umgerechnet, die Grundlast bleibt. So zählt nur, was ihr anders gemacht habt. */
function vorjahrRechnen(g, st, mod) {
  if (!mod) return null;
  const heute = new Date().toISOString().slice(0, 10), start = dash.kosten ? dash.kosten.start : 1, aj = abrechnungsJahr(start, heute);
  const bis = tagPlus(st[st.length - 1].tag, -1), vjVon = tagPlus(aj.von, -364 - (aj.von.slice(5) === '03-01' ? 1 : 0)), vjBis = tagPlus(bis, -364);
  const tage = gasTage(st, gasGrad.tage, mod, g, bis);
  const summe = (von, b) => { let kwh = 0, gt = 0, fehlt = 0, n = 0; for (let t = von; t <= b; t = tagPlus(t, 1)) { n++; const x = tage[t], m = gasGrad.tage[t]; if (!x || !x.gemessen || !Number.isFinite(m)) { fehlt++; continue; } kwh += x.kwh; gt += m < 15 ? 20 - m : 0; } return { kwh, gt, fehlt, n }; };
  const jetzt = summe(aj.von, bis), vj = summe(vjVon, vjBis);
  if (bis < aj.von || jetzt.n < 14) return { fehler: 'zuFrueh' };
  if (vj.fehlt > vj.n / 10 || jetzt.fehlt > jetzt.n / 10) return { fehler: 'ohneVorjahr', vjVon, vjBis };
  const grundVj = mod.grund * vj.n, bereinigt = grundVj + (vj.kwh - grundVj) * (vj.gt > 0 ? jetzt.gt / vj.gt : 1);
  const roh = Math.round((jetzt.kwh - vj.kwh) / vj.kwh * 100), ber = Math.round((jetzt.kwh - bereinigt) / bereinigt * 100), kaelte = vj.gt > 0 ? Math.round((jetzt.gt - vj.gt) / vj.gt * 100) : 0;
  return { aj, bis, vjVon, vjBis, jetzt, vj, bereinigt, roh, ber, kaelte };
}
function vorjahrKarte(g, st, mod) {
  const r = vorjahrRechnen(g, st, mod);
  if (!r) return null;
  const zahl = (x, n) => x.toLocaleString('de-DE', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 });
  const kopf = h('h3', { class: 'unter-titel' }, 'Vergleich mit dem Vorjahr');
  if (r.fehler === 'zuFrueh') return [kopf, h('p', { class: 'leise klein' }, 'Das Abrechnungsjahr hat gerade erst angefangen. Ab etwa zwei Wochen mit Ablesungen gibt es einen Vergleich.')];
  if (r.fehler === 'ohneVorjahr') return [kopf, h('p', { class: 'leise klein' }, 'Für den Vergleich fehlen Ablesungen aus dem Vorjahr (' + r.vjVon.split('-').reverse().join('.') + ' bis ' + r.vjBis.split('-').reverse().join('.') + ').')];
  const { aj, bis, jetzt, vj, roh, ber, kaelte } = r;
  const pz = x => x === 0 ? 'gleich viel' : Math.abs(x) + ' % ' + (x < 0 ? 'weniger' : 'mehr');
  return [kopf,
    h('p', { class: 'kosten-ergebnis', 'data-art': ber <= -3 ? 'passend' : ber >= 3 ? 'warm' : '' }, ber <= -3 ? Math.abs(ber) + ' % gespart' : ber >= 3 ? Math.abs(ber) + ' % mehr verbraucht' : 'Etwa wie im Vorjahr', h('span', { class: 'klein leise' }, ' wetterbereinigt')),
    h('p', { class: 'klein' }, 'Vom ' + aj.von.split('-').reverse().join('.') + ' bis ' + bis.split('-').reverse().join('.') + ': ' + zahl(jetzt.kwh) + ' kWh, im Vorjahr ' + zahl(vj.kwh) + ' kWh (' + pz(roh) + '). ' +
      'Das Wetter war ' + (kaelte === 0 ? 'gleich kalt' : Math.abs(kaelte) + ' % ' + (kaelte < 0 ? 'milder' : 'kälter')) + ' (' + zahl(jetzt.gt) + ' statt ' + zahl(vj.gt) + ' Heizgradtage). Bei gleichem Wetter hättet ihr ' + pz(ber) + ' verbraucht.')];
}
/* Tarif: im Dashboard-Dokument, damit er auf allen Geräten gleich ist */
function kostenForm() {
  const k = dash.kosten || { preis: '', grund: '', abschlag: '', start: 1 };
  const feld = (id, text, wert, einheit, schritt) => h('label', { class: 'feld' }, h('span', {}, text + ' (' + einheit + ')'),
    h('input', { type: 'number', id, inputmode: 'decimal', step: schritt, min: '0', value: wert === '' ? '' : String(wert) }));
  const monat = h('select', { id: 'koStart' }, KOSTEN_MONATE.map((m, i) => { const o = h('option', { value: String(i + 1) }, ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][i]); if (i + 1 === k.start) o.selected = true; return o; }));
  const f = h('form', { id: 'koForm', autocomplete: 'off', style: 'display:grid;gap:10px;margin-top:10px' },
    feld('koPreis', 'Arbeitspreis', k.preis, 'Cent je kWh', '0.01'), feld('koGrund', 'Grundpreis', k.grund, '€ je Monat', '0.01'),
    feld('koAbschlag', 'Abschlag', k.abschlag, '€ je Monat', '1'), h('label', { class: 'feld' }, h('span', {}, 'Abrechnungsjahr beginnt im'), monat),
    h('div', { class: 'zeile' }, h('button', { class: 'knopf', type: 'submit' }, 'Tarif speichern')));
  f.addEventListener('submit', e => {
    e.preventDefault();
    const n = id => Number(String($(id).value).replace(',', '.'));
    const neu = kostenNorm({ preis: n('koPreis'), grund: n('koGrund') || 0, abschlag: n('koAbschlag') || 0, start: n('koStart') });
    if (!neu) return toast('Bitte einen Arbeitspreis zwischen 1 und 100 Cent je kWh eintragen.');
    dash.kosten = neu; dashGeaendert(); toast('Tarif gespeichert'); gasZeichnen();
  });
  return h('details', { class: 'geraete', open: !dash.kosten ? true : null }, h('summary', {}, dash.kosten ? 'Tarif: ' + String(dash.kosten.preis).replace('.', ',') + ' ct/kWh, ' + String(dash.kosten.abschlag).replace('.', ',') + ' € Abschlag' : 'Tarif eintragen'), f);
}
function kostenNorm(k) {
  if (!k || typeof k !== 'object') return null;
  const preis = Number(k.preis), grund = Number(k.grund), abschlag = Number(k.abschlag), start = Math.round(Number(k.start));
  if (!(preis >= 1 && preis <= 100) || !(grund >= 0 && grund <= 200) || !(abschlag >= 0 && abschlag <= 2000) || !(start >= 1 && start <= 12)) return null;
  const r = x => Math.round(x * 100) / 100;
  return { preis: r(preis), grund: r(grund), abschlag: r(abschlag), start };
}

/* ---------- Export ----------
   Alles, was die Statistik zeigt, als JSON-Datei zum Auswerten oder Aufheben.
   Zeiten als ISO-Text, damit Excel, Python & Co. sie ohne Umrechnen lesen.
   Keine Zugangsdaten, keine Geräte-IDs – nur Raumnamen, Werte und Zeiten. */
const iso = ms => new Date(ms).toISOString();
const rund = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
function statistikExport() {
  const v = verlaufHolen(), verlauf = {};
  for (const [raum, pkt] of Object.entries(v)) {
    if (!Array.isArray(pkt)) continue;
    verlauf[raum] = pkt.filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => ({ zeit: iso(p[0] * 600000), temp: p[1] }));
  }
  const lf = ((stat && stat.lueften) || []).map(e => ({ fenster: String(e.name || ''), raum: String(e.raum || ''), von: iso(e.von), bis: iso(e.bis),
    minuten: Math.round((e.bis - e.von) / 60000), heizungLief: !!e.geheizt,
    feuchteVorher: Number.isFinite(e.fVor) ? e.fVor : null, feuchteNachher: Number.isFinite(e.fNach) ? e.fNach : null }));
  /* Gas nur, wenn die Außentemperaturen für genau diese Ablesungen schon geholt sind */
  let gas = null;
  const g = tagwerkGas();
  if (g && g.staende.length >= 2 && gasGrad && !gasGrad.fehler) {
    const st = g.staende.filter(x => x.tag >= gasGrad.von && x.tag <= gasGrad.bis);
    gas = { zaehler: g.name, kwhJeM3: g.faktor, ort: gasGrad.ort || null, zeitraeume: gasZeitraeume(g, st, gasGrad.tage).map(z => ({
      von: z.von, bis: z.bis, tage: z.tage, m3: rund(z.m3, 3), kwh: rund(z.kwh, 1), heizgradtage: rund(z.gt, 1),
      tageOhneWetter: z.fehlt, kwhJeHeizgradtag: z.jeGt !== null ? rund(z.jeGt, 2) : null })) };
    gas = { ...gas, ...gasExportNeu(g, st, gasZeitraeume(g, st, gasGrad.tage)) };
  }
  return {
    app: 'Heimklima', version: APP_VERSION, erstellt: iso(Date.now()),
    hinweise: { temperaturverlauf: 'je Raum ein Wert pro 10 Minuten in °C', heizdauerMinuten: 'Tag → Raum → Minuten mit Soll über Ist',
      nachtsGeheiztMinuten: 'Nacht (Datum des Abends) → Raum → Minuten von 22 bis 6 Uhr', lueften: 'aus 5-Minuten-Messungen, auf etwa 5 Minuten genau',
      heizkosten: 'Monate „gemessen“ aus Ablesungen, „geschätzt“ und „prognose“ mit dem Wetter (Zukunft: Wetter vom Vorjahr)',
      draussen: 'Zeiten der Vorhersage in Ortszeit Berlin; Pollen in Körnern je m³, Luft als Europäischer Luftqualitätsindex' },
    temperaturverlauf: verlauf,
    heizdauerMinuten: (stat && stat.heizdauer) || {},
    nachtsGeheiztMinuten: (stat && stat.heiznacht) || {},
    lueften: lf,
    gas,
    raeumeJetzt: raeumeExport(),
    wartung: (wartung || []).map(p => ({ titel: p.titel, regel: wartungRegel(p), zuletzt: p.zuletzt || null, erledigt: p.verlauf, faelligAb: hkWartungFaellig(p, heuteTag()) })),
    draussen: draussenExport()
  };
}
/* Heizkosten und Vorjahr wie auf dem Gas-Reiter; null, wenn dort nur ein Hinweis steht */
function gasExportNeu(g, st, zr) {
  const mod = gasModell(zr), k = kostenRechnen(g, st, mod), v = vorjahrRechnen(g, st, mod);
  return {
    modell: mod ? { grundlastKwhJeTag: rund(mod.grund, 2), kwhJeHeizgradtag: rund(mod.k, 2) } : null,
    heizkosten: k.fehler ? null : {
      tarif: { arbeitspreisCentJeKwh: k.k.preis, grundpreisEuroJeMonat: k.k.grund, abschlagEuroJeMonat: k.k.abschlag, abrechnungsjahrAb: k.aj.von, abrechnungsjahrBis: k.aj.bis },
      monate: k.monate.map(x => ({ monat: x.von.slice(0, 7), kwh: rund(x.kwh, 1), euro: rund(x.euro, 2), art: x.art === 'geschaetzt' ? 'geschätzt' : x.art })),
      jahrKwh: rund(k.jahrKwh, 0), jahrEuro: rund(k.jahrEuro, 2), abschlaegeEuro: rund(k.abschl, 2), bisherEuro: rund(k.bisher, 2),
      nachzahlungEuro: k.k.abschlag ? rund(k.diff, 2) : null, letzteAblesung: k.letzteAbl },
    vorjahr: !v || v.fehler ? null : { von: v.aj.von, bis: v.bis, kwh: rund(v.jetzt.kwh, 0), heizgradtage: rund(v.jetzt.gt, 0),
      vorjahrVon: v.vjVon, vorjahrBis: v.vjBis, vorjahrKwh: rund(v.vj.kwh, 0), vorjahrHeizgradtage: rund(v.vj.gt, 0),
      vorjahrBereinigtKwh: rund(v.bereinigt, 0), aenderungProzent: v.roh, aenderungBereinigtProzent: v.ber, wetterKaelterProzent: v.kaelte }
  };
}
/* Je Raum der Stand beim Export: Wohlfühlen und Feuchte an der kältesten Wandstelle */
function raeumeExport() {
  if (!daten) return null;
  return {
    zeit: iso(daten.zeit || Date.now()), draussenTemp: aussen ? aussen.temp : null, annahmeWand: 'Temperaturfaktor fRsi ' + HK_FRSI + ' (teilsaniert, kälteste Stelle)',
    raeume: daten.raeume.filter(r => r.name !== 'Ohne Raum' && r.temp !== null).map(r => {
      const w = wohlfuehl(r), wand = wandRisiko(r);
      return { raum: r.name, temp: r.temp, feuchte: r.feuchte, wohlfuehlen: w ? w.text : null, ampel: w ? w.ampel : null,
               wandTemp: wand ? wand.wand : null, wandFeuchte: wand ? wand.rhWand : null, schimmelAbRaumfeuchte: wand ? wand.grenze : null, wandStufe: wand ? wand.stufe : null };
    })
  };
}
/* Draußen, so wie zuletzt geholt (sonst null): Warnungen, Lüftzeit, Vorhersage, Luft und Pollen */
function draussenExport() {
  if (!drauss || drauss.fehler) return null;
  const best = besteLueftzeit(drauss.stunden);
  return {
    geholt: iso(draussZeit || Date.now()), ort: drauss.ort,
    warnungen: drauss.warnungen.liste.map(x => ({ titel: x.kopf, stufe: x.stufe, ab: x.ab ? iso(x.ab) : null, bis: x.bis ? iso(x.bis) : null, text: x.text, rat: x.rat })),
    besteLueftzeit: best ? { tag: best.stunden[0].slice(0, 10), von: best.von, bis: best.bis, draussenGJeM3: rund(best.g, 1), draussenTemp: rund(best.t, 1) } : null,
    stunden: drauss.stunden, luft: drauss.luft
  };
}
$('btnStatExport').addEventListener('click', () => {
  const inhalt = statistikExport();
  const url = URL.createObjectURL(new Blob([JSON.stringify(inhalt, null, 2)], { type: 'application/json' }));
  const a = h('a', { href: url, download: 'heimklima-statistik-' + new Date().toLocaleDateString('sv-SE') + '.json' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);                  // Android braucht die Adresse noch kurz nach dem Klick
  toast(inhalt.gas ? 'Statistik exportiert' : 'Statistik exportiert, ohne Gas (keine Zählerdaten auf diesem Gerät)');
});
