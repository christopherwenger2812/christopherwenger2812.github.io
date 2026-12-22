'use strict';
/* Heimklima – Seite „Draußen“: Wetter, amtliche Warnungen (DWD), beste Lüftzeit,
   Pollen und Luftqualität (Open-Meteo). Die Daten holt das Script und merkt sie
   sich; die App fragt höchstens alle 10 Minuten nach. Alles hier ist nur Anzeige. */
let drauss = null, draussZeit = 0, draussLaedt = false;
async function draussenLaden(erzwingen) {
  if (draussLaedt || (!erzwingen && drauss && Date.now() - draussZeit < 600000)) { if (sicht === 'draussen') draussenZeichnen(); return; }
  draussLaedt = true;
  if (sicht === 'draussen' && !drauss) draussenZeichnen();
  try { drauss = draussenPruefen(await rufen({ action: 'draussen' })); draussZeit = Date.now(); }
  catch (e) { if (!drauss) drauss = { fehler: e.message }; }
  finally { draussLaedt = false; }
  draussenMarke();
  if (sicht === 'draussen') draussenZeichnen();
}
/* Antwort des Scripts prüfen und auf das Nötige kürzen: Texte vom DWD kommen
   nur als Text auf die Seite (h() setzt textContent, nie HTML). */
function draussenPruefen(d) {
  const zahl = x => Number.isFinite(x) ? x : null, txt = (x, n) => String(x == null ? '' : x).slice(0, n);
  const zeit = x => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x) ? x : null;
  const stunden = (Array.isArray(d.stunden) ? d.stunden : []).slice(0, 48).filter(s => s && zeit(s.t)).map(s => ({ t: s.t, temp: zahl(s.temp), rh: zahl(s.rh), regenP: zahl(s.regenP), regen: zahl(s.regen), wind: zahl(s.wind), boe: zahl(s.boe), code: zahl(s.code) }));
  const luft = (Array.isArray(d.luft) ? d.luft : []).slice(0, 48).filter(s => s && zeit(s.t)).map(s => {
    const p = {}; for (const [k, v] of Object.entries(s.pollen && typeof s.pollen === 'object' ? s.pollen : {}).slice(0, 8)) p[txt(k, 20)] = zahl(v);
    return { t: s.t, aqi: zahl(s.aqi), pm25: zahl(s.pm25), pm10: zahl(s.pm10), pollen: p };
  });
  const w = d.warnungen && typeof d.warnungen === 'object' ? d.warnungen : {};
  const warn = (Array.isArray(w.liste) ? w.liste : []).slice(0, 8).map(x => ({ kopf: txt(x.kopf, 120), text: txt(x.text, 600), rat: txt(x.rat, 400), stufe: Math.max(1, Math.min(4, Number(x.stufe) || 1)), ab: zahl(x.ab), bis: zahl(x.bis) }))
    .filter(x => x.kopf && !(x.bis && x.bis < Date.now()));
  return { ort: txt(d.ort, 60), stunden, luft, warnungen: { ort: w.ort ? txt(w.ort, 60) : null, liste: warn, fehler: txt(w.fehler, 200) },
           vorhersageFehler: txt(d.vorhersageFehler, 120), luftFehler: txt(d.luftFehler, 120) };
}
/* Punkt am Reiter „Draußen“, solange eine Warnung ab Stufe 2 (markant) gilt */
function draussenMarke() {
  const b = document.querySelector('#unten [data-nav=draussen]');
  if (b) b.classList.toggle('mit-marke', !!(drauss && drauss.warnungen && drauss.warnungen.liste.some(x => x.stufe >= 2)));
}

/* Stunde aus 'JJJJ-MM-TTTHH:MM' (Ortszeit Berlin, so liefert Open-Meteo) */
const draussStd = t => Number(t.slice(11, 13));
function berlinJetzt() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { tag: p.year + '-' + p.month + '-' + p.day, std: Number(p.hour) };
}

/* ---------- Beste Lüftzeit ----------
   Gesucht sind zwei Stunden zwischen 7 und 21 Uhr, in denen die Luft draußen am
   wenigsten Wasser trägt, gemessen in g je m³ (absolute Feuchte, sonst wären
   kalte Stunden mit hoher relativer Feuchte falsch bewertet). Stunden mit
   wahrscheinlichem Regen oder Sturmböen fallen weg. Bei fast gleicher Trockenheit
   gewinnt die wärmere Zeit, weil dann beim Lüften weniger Wärme verloren geht.
   Verglichen wird mit dem Mittel der Räume, die Feuchte messen. */
function innenFeuchte() {
  const r = daten ? daten.raeume.filter(x => x.temp !== null && x.feuchte !== null && x.name !== 'Ohne Raum') : [];
  if (!r.length) return null;
  return { g: r.reduce((s, x) => s + hkAbsFeuchte(x.temp, x.feuchte), 0) / r.length, raeume: r.length };
}
function besteLueftzeit(stunden) {
  const jetzt = berlinJetzt();
  let tag = jetzt.tag, ab = Math.max(7, jetzt.std);
  if (ab > 19) { tag = stunden.map(s => s.t.slice(0, 10)).find(t => t > jetzt.tag) || null; ab = 7; }
  if (!tag) return null;
  const kand = stunden.filter(s => s.t.slice(0, 10) === tag && draussStd(s.t) >= ab && draussStd(s.t) <= 20 && s.temp !== null && s.rh !== null);
  let best = null;
  for (let i = 0; i + 1 < kand.length; i++) {
    const a = kand[i], b = kand[i + 1];
    if (draussStd(b.t) !== draussStd(a.t) + 1) continue;
    if ([a, b].some(s => (s.regenP || 0) >= 60 || (s.boe || 0) >= 60)) continue;
    const g = (hkAbsFeuchte(a.temp, a.rh) + hkAbsFeuchte(b.temp, b.rh)) / 2, t = (a.temp + b.temp) / 2;
    const wert = g - 0.05 * t;                                      // 1 °C wärmer zählt wie 0,05 g/m³ trockener
    if (!best || wert < best.wert) best = { wert, g, t, von: draussStd(a.t), bis: draussStd(b.t) + 1, stunden: [a.t, b.t] };
  }
  if (best) best.morgen = tag !== jetzt.tag;
  return best;
}

/* ---------- Pollen und Luft ----------
   Stufen für Pollen (Körner je m³) grob nach den Belastungsklassen des
   Polleninformationsdienstes; Luftqualität nach dem Europäischen Index (EAQI). */
function pollenStufe(n) { return n === null || n < 1 ? null : n < 10 ? 'gering' : n < 50 ? 'mittel' : 'hoch'; }
function aqiStufe(a) {
  if (a === null) return null;
  return a <= 20 ? { text: 'gut', art: 'passend' } : a <= 40 ? { text: 'ordentlich', art: 'passend' } : a <= 60 ? { text: 'mäßig', art: 'warm' }
    : a <= 80 ? { text: 'schlecht', art: 'alarm' } : { text: 'sehr schlecht', art: 'alarm' };
}
/* Höchstwert je Pollenart im Lüftfenster (oder heute) */
function pollenIn(luft, zeiten) {
  const aus = {};
  for (const s of luft.filter(x => zeiten.includes(x.t))) for (const [k, v] of Object.entries(s.pollen)) if (v !== null) aus[k] = Math.max(aus[k] || 0, v);
  return aus;
}

/* ---------- Zeichnen ---------- */
const WETTER_TEXT = c => c === null ? '' : c === 0 ? 'klar' : c <= 2 ? 'leicht bewölkt' : c === 3 ? 'bedeckt' : c <= 48 ? 'Nebel' : c <= 57 ? 'Niesel' : c <= 67 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Schauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
function draussenZeichnen() {
  const box = $('draussenInhalt');
  if (!drauss) return box.replaceChildren(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Hole Wetter, Warnungen und Pollen …')));
  if (drauss.fehler) return box.replaceChildren(h('div', { class: 'karte' }, h('p', { class: 'offen' }, drauss.fehler)));
  const d = drauss, jetzt = berlinJetzt(), kz = jetzt.tag + 'T' + String(jetzt.std).padStart(2, '0') + ':00';
  const nun = d.stunden.find(s => s.t === kz) || d.stunden[0] || null;
  const z = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const karten = [];

  /* Jetzt */
  if (nun) karten.push(h('div', { class: 'karte draussen-jetzt' },
    h('div', { class: 'gross-wert' }, h('span', { class: 'temp zahl' }, grad(nun.temp), h('small', {}, '°')),
      h('span', { class: 'neben' }, h('b', {}, WETTER_TEXT(nun.code)), nun.rh !== null ? h('span', {}, Math.round(nun.rh) + ' % Feuchte, ' + z(hkAbsFeuchte(nun.temp, nun.rh)) + ' g/m³') : null,
        nun.wind !== null ? h('span', {}, 'Wind ' + Math.round(nun.wind) + ' km/h' + (nun.boe !== null ? ', Böen ' + Math.round(nun.boe) : '')) : null)),
    h('p', { class: 'leise klein', style: 'margin-top:8px' }, d.ort + ', Vorhersage von Open-Meteo')));
  else if (d.vorhersageFehler) karten.push(h('div', { class: 'karte' }, h('p', { class: 'offen' }, d.vorhersageFehler)));

  /* Warnungen */
  const w = d.warnungen;
  karten.push(h('div', { class: 'karte' }, h('h2', {}, 'Wetterwarnungen'),
    w.liste.length ? w.liste.map(x => h('div', { class: 'warnung', 'data-stufe': String(x.stufe) },
      h('b', {}, x.kopf.replace(/^Amtliche (UNWETTER)?WARNUNG vor /i, (m, u) => u ? 'Unwetter: ' : '').replace(/^./, c => c.toUpperCase())),
      x.ab || x.bis ? h('p', { class: 'klein leise' }, (x.ab ? 'ab ' + draussZeitText(x.ab) : '') + (x.bis ? ' bis ' + draussZeitText(x.bis) : '')) : null,
      x.text ? h('p', { class: 'klein' }, x.text) : null,
      x.rat ? h('p', { class: 'klein leise' }, x.rat) : null))
      : h('p', { class: w.fehler ? 'offen klein' : 'leise klein', style: 'margin-top:6px' }, w.fehler || 'Keine Warnungen' + (w.ort ? ' für ' + w.ort : '') + '.'),
    h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Amtliche Warnungen des Deutschen Wetterdienstes' + (w.ort && w.liste.length ? ' für ' + w.ort : '') + '.')));

  /* Lüftzeit */
  const best = besteLueftzeit(d.stunden), innen = innenFeuchte();
  const lz = [h('h2', {}, 'Beste Lüftzeit')];
  if (!best) lz.push(h('p', { class: 'leise klein', style: 'margin-top:6px' }, 'Heute gibt es keine trockenen zwei Stunden ohne Regen oder Sturm mehr.'));
  else {
    const pol = pollenIn(d.luft, best.stunden), viel = Object.entries(pol).filter(([, v]) => pollenStufe(v) === 'hoch').map(([k]) => k);
    const lohnt = !innen || innen.g - best.g >= 1;
    lz.push(h('p', { class: 'lueft-zeit zahl' }, (best.morgen ? 'Morgen ' : 'Heute ') + best.von + '–' + best.bis + ' Uhr'),
      h('p', { class: 'klein' }, 'Draußen dann etwa ' + grad(best.t) + ' °C und ' + z(best.g) + ' g Wasser je m³' + (innen ? ', drinnen im Mittel ' + z(innen.g) + ' g.' : '.')),
      h('p', { class: 'klein ' + (lohnt ? '' : 'leise') }, !innen ? '' : lohnt ? 'Stoßlüften holt dann trockenere Luft herein: 5 bis 10 Minuten, Fenster ganz auf, Heizung dabei runter.'
        : 'Draußen ist es dann kaum trockener als drinnen. Lüften bringt frische Luft, gegen Feuchte aber wenig.'),
      viel.length ? h('p', { class: 'klein', 'data-stufe': 'achtung' }, 'Viele Pollen (' + viel.join(', ') + '): nur kurz lüften, etwa 5 Minuten.') : null);
  }
  karten.push(h('div', { class: 'karte' }, lz));

  /* Pollen und Luft heute */
  const heuteZeiten = d.luft.filter(s => s.t.slice(0, 10) === jetzt.tag).map(s => s.t);
  const pol = pollenIn(d.luft, heuteZeiten), polListe = Object.entries(pol).filter(([, v]) => pollenStufe(v)).sort((a, b) => b[1] - a[1]);
  const lnun = d.luft.find(s => s.t === kz) || null, aqiMax = Math.max(...d.luft.filter(s => heuteZeiten.includes(s.t) && s.aqi !== null).map(s => s.aqi), -1);
  const st = aqiStufe(lnun ? lnun.aqi : null), stMax = aqiStufe(aqiMax >= 0 ? aqiMax : null);
  karten.push(h('div', { class: 'karte' }, h('h2', {}, 'Pollen und Luft'),
    d.luftFehler ? h('p', { class: 'offen klein' }, d.luftFehler) : [
      h('dl', { class: 'status', style: 'margin-top:8px' },
        h('dt', {}, 'Luft jetzt'), h('dd', { 'data-art': st ? st.art : '' }, st ? st.text + ' (Index ' + Math.round(lnun.aqi) + ')' : '–'),
        h('dt', {}, 'Heute schlechteste'), h('dd', { 'data-art': stMax ? stMax.art : '' }, stMax ? stMax.text : '–'),
        lnun && lnun.pm25 !== null ? [h('dt', {}, 'Feinstaub'), h('dd', {}, 'PM2,5 ' + z(lnun.pm25) + ' · PM10 ' + z(lnun.pm10 ?? 0) + ' µg/m³')] : null,
        ...(polListe.length ? polListe.map(([k, v]) => [h('dt', {}, k), h('dd', { 'data-art': pollenStufe(v) === 'hoch' ? 'alarm' : pollenStufe(v) === 'mittel' ? 'warm' : '' }, pollenStufe(v) + ' (bis ' + Math.round(v) + ' je m³)')])
          : [h('dt', {}, 'Pollen'), h('dd', {}, 'heute keine')])),
      h('p', { class: 'leise klein', style: 'margin-top:8px' }, 'Pollen gibt es nur in der Pollensaison (Erle, Birke, Gräser, Beifuß, Ambrosia). Daten: Copernicus über Open-Meteo.')]));

  /* Die nächsten 12 Stunden */
  const ab = d.stunden.findIndex(s => s.t >= kz), naechste = d.stunden.slice(Math.max(0, ab), Math.max(0, ab) + 12);
  if (naechste.length) karten.push(h('div', { class: 'karte' }, h('h2', {}, 'Nächste 12 Stunden'),
    h('div', { class: 'stunden', role: 'list' }, naechste.map(s => h('div', { class: 'stunde', role: 'listitem', 'aria-label': draussStd(s.t) + ' Uhr, ' + grad(s.temp) + ' Grad, Regen ' + (s.regenP ?? 0) + ' Prozent' },
      h('span', { class: 'leise' }, draussStd(s.t) + ' Uhr'), h('b', { class: 'zahl' }, grad(s.temp) + '°'),
      h('span', { class: (s.regenP || 0) >= 50 ? 'regen' : 'leise' }, (s.regenP ?? 0) + ' %'))))));
  box.replaceChildren(...karten);
}
function draussZeitText(ms) {
  const d = new Date(ms), heute = new Date();
  const tag = d.toDateString() === heute.toDateString() ? 'heute' : d.toDateString() === new Date(heute.getTime() + 86400000).toDateString() ? 'morgen' : d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  return tag + ' ' + uhrzeit(ms) + ' Uhr';
}
