'use strict';
/* Heimklima – Geräte aufbereiten und steuern.
   Alle Dateien teilen sich einen gemeinsamen Bereich (klassische Skripte, kein
   Build-Schritt); Reihenfolge der Einbindung siehe index.html. */
/* ---------- Geräte ---------- */
const ARTEN = { wkf: 'Heizkörperthermostat', wk: 'Thermostat', wsdcg: 'Temperatur- und Feuchtesensor', temp: 'Temperatursensor',
  mcs: 'Fenster- oder Türkontakt', pir: 'Bewegungsmelder', hps: 'Präsenzsensor', wxkg: 'Taster', cz: 'Steckdose', pc: 'Steckdosenleiste',
  dj: 'Lampe', dd: 'Lichtstreifen', xdd: 'Deckenleuchte', fwd: 'Stimmungslicht', dc: 'Lichterkette', gyd: 'Lampe mit Bewegungsmelder',
  tgq: 'Dimmer', tgkg: 'Dimmschalter', kg: 'Schalter' };
const LAMPEN = ['dj', 'dd', 'xdd', 'fwd', 'dc', 'gyd', 'tgq', 'tgkg'];
const MODI = { auto: 'Auto', manual: 'Manuell', eco: 'Eco', comfort: 'Komfort', holiday: 'Urlaub', off: 'Aus', on: 'An', program: 'Programm',
  temp_auto: 'Auto', temporary: 'Kurzzeit', smart: 'Smart', hold: 'Halten', frost: 'Frostschutz', boost: 'Boost', home: 'Zuhause', away: 'Abwesend' };
const modusName = m => MODI[m] || MODI[String(m).toLowerCase()] || String(m);

/* Die Skala sagt, durch wie viel geteilt wird (215 mit Skala 1 = 21,5 °C).
   Fehlt sie, gilt: Temperaturen über 60 bzw. Feuchte über 100 sind Zehntel. */
function aufbereiten(g) {
  /* Umrechnung aus gemeinsam.js – dieselbe wie im Script */
  const st = hkStatus(g);
  const sp = g.skalen && typeof g.skalen === 'object' ? g.skalen : {};
  const faktor = c => sp[c] && Number.isFinite(Number(sp[c].scale)) ? Math.pow(10, Number(sp[c].scale)) : null;
  const zahl = (c, grenze = 60) => hkZahl(g, st, c, grenze);
  const kat = String(g.kat || '');
  const therm = kat === 'wkf' || kat === 'wk', lampe = LAMPEN.includes(kat);
  const o = {
    id: String(g.id || ''), name: String(g.name || 'Gerät').slice(0, 60), raum: String(g.raum || '').slice(0, 40), kat,
    art: ARTEN[kat] || 'Gerät (' + (kat || 'unbekannt') + ')', online: g.online !== false, st, sp, therm, lampe,
    temp: zahl('va_temperature') ?? zahl('temp_current_external') ?? (therm ? zahl('temp_current') : null),
    feuchte: zahl('va_humidity', 100) ?? zahl('humidity_value', 100),
    fenster: 'doorcontact_state' in st ? st.doorcontact_state === true : null,
    praesenz: 'presence_state' in st ? (st.presence_state === 'presence' || st.presence_state === true) : ('pir' in st ? st.pir === 'pir' : null)
  };
  if (therm) {
    const f = faktor('temp_set') || 1, t = sp.temp_set || {};
    o.soll = zahl('temp_set'); o.faktor = f;
    o.min = Number.isFinite(Number(t.min)) ? t.min / f : 5; o.max = Number.isFinite(Number(t.max)) ? t.max / f : 30;
    o.sollBar = !!(t.schreib || 'temp_set' in st);
    o.modus = 'mode' in st ? String(st.mode) : null;
    o.modi = sp.mode && sp.mode.schreib && Array.isArray(sp.mode.range) ? sp.mode.range.slice(0, 8) : [];
    /* Nur zeigen, was das Thermostat meldet und schalten lässt */
    o.fensterErk = sp.window_check && sp.window_check.schreib ? st.window_check === true : null;
    if (sp.holiday_temp_set && sp.holiday_temp_set.schreib) {
      const hs = sp.holiday_temp_set, hf = faktor('holiday_temp_set') || 1;
      o.urlaub = { soll: zahl('holiday_temp_set'), faktor: hf, min: Number.isFinite(Number(hs.min)) ? hs.min / hf : 5, max: Number.isFinite(Number(hs.max)) ? hs.max / hf : 30 };
    }
  }
  /* Batterie: Prozent oder grober Zustand, je nach Gerät */
  const bc = ['battery_percentage', 'va_battery', 'battery_value', 'residual_electricity'].find(c => c in st && Number.isFinite(Number(st[c])));
  o.batterie = bc ? { prozent: Number(st[bc]), schwach: Number(st[bc]) <= 20 }
    : 'battery_state' in st ? { zustand: String(st.battery_state), schwach: String(st.battery_state).toLowerCase() === 'low' } : null;
  if (lampe) {
    /* Je nach Modell heißt der Schalter switch_led oder switch_led_1 (Dimmer),
       die Helligkeit bright_value_v2 (10–1000), bright_value (25–255) oder bright_value_1 */
    o.schaltCode = ['switch_led', 'switch_led_1'].find(c => c in st || (sp[c] && sp[c].schreib)) || 'switch_led';
    o.an = st[o.schaltCode] === true;
    o.hellCode = ['bright_value_v2', 'bright_value', 'bright_value_1'].find(c => c in st || (sp[c] && sp[c].schreib)) || null;
    if (o.hellCode) {
      const b = sp[o.hellCode] || {}, std = o.hellCode === 'bright_value' ? [25, 255] : [10, 1000];
      o.hMin = Number.isFinite(Number(b.min)) ? Number(b.min) : std[0]; o.hMax = Number.isFinite(Number(b.max)) ? Number(b.max) : std[1];
      const v = Number(st[o.hellCode]);
      o.hell = Number.isFinite(v) ? Math.max(1, Math.min(100, Math.round((v - o.hMin) / ((o.hMax - o.hMin) || 1) * 100))) : null;
    }
  }
  return o;
}

/* Farbe der Temperatur: unter 17 °C kalt, bis 21 °C mild, darüber warm */
function tempFarbe(t) { return t === null ? 'var(--linie)' : t < 17 ? 'var(--kalt)' : t < 21 ? 'var(--mild)' : 'var(--warm)'; }

/* Räume aus den Geräten zusammenfassen. Raumtemperatur bevorzugt vom Sensor,
   weil der Fühler im Thermostat direkt am warmen Heizkörper sitzt. */
/* Temperatur, Feuchte und „heizt“ je Raum kommen aus gemeinsam.js (hkRaumWerte) –
   dieselbe Rechnung wie im Script, damit Anzeige, Statistik und Telegram übereinstimmen */
/* reihe: Raumnamen in der Reihenfolge aus Tuya (Smart Life). Räume, die dort
   fehlen, kommen alphabetisch dahinter, „Ohne Raum“ immer ans Ende. */
function raeumeBilden(geraete, rw, reihe) {
  const platz = new Map((reihe || []).map((n, i) => [n, i]));
  const m = new Map();
  for (const g of geraete) { const k = g.raum || 'Ohne Raum'; if (!m.has(k)) m.set(k, []); m.get(k).push(g); }
  return [...m.entries()].map(([name, liste]) => {
    const w = (rw && rw[name]) || { temp: null, feuchte: null, heizt: null };
    const temp = w.temp, feuchte = w.feuchte;
    const therms = liste.filter(g => g.therm), lampen = liste.filter(g => g.lampe);
    const fenster = liste.filter(g => g.fenster !== null);
    const offen = fenster.filter(g => g.fenster);
    const heizt = !!w.heizt;
    return { name, liste, temp, feuchte, therms, lampen, fenster, offen, heizt,
      soll: (therms.find(t => t.soll !== null) || {}).soll ?? null,
      sollMin: therms.some(t => t.soll !== null) ? Math.min(...therms.filter(t => t.soll !== null).map(t => t.soll)) : null,
      sollMax: therms.some(t => t.soll !== null) ? Math.max(...therms.filter(t => t.soll !== null).map(t => t.soll)) : null,
      praesenz: liste.some(g => g.praesenz === true), feucht: feuchte !== null && feuchte > 60 };
  }).sort((a, b) => {
    if (a.name === 'Ohne Raum' || b.name === 'Ohne Raum') return a.name === 'Ohne Raum' ? 1 : -1;
    const pa = platz.has(a.name) ? platz.get(a.name) : Infinity, pb = platz.has(b.name) ? platz.get(b.name) : Infinity;
    return pa !== pb ? (pa < pb ? -1 : 1) : a.name.localeCompare(b.name, 'de');
  });
}

let daten = null, laedt = false;

function datenSetzen(d, zeit, gespeichert) {
  const geraete = (Array.isArray(d.geraete) ? d.geraete : []).slice(0, 150).map(aufbereiten);
  praesenz = d.praesenz && typeof d.praesenz === 'object' ? d.praesenz : null;
  const roh = (Array.isArray(d.geraete) ? d.geraete : []).slice(0, 150);
  /* Außentemperatur (Open-Meteo über das Script) und Räume mit Schimmelgefahr */
  const a = d.aussen && typeof d.aussen === 'object' && Number.isFinite(d.aussen.temp) ? d.aussen : null;
  aussen = a ? { temp: a.temp, feuchte: Number.isFinite(a.feuchte) ? a.feuchte : null, tagesmittel: Number.isFinite(a.tagesmittel) ? a.tagesmittel : null,
    ort: String(a.ort || '').slice(0, 60), zeit: Number(a.zeit) || 0 } : null;
  const sm = d.schimmel && typeof d.schimmel === 'object' ? d.schimmel : null;
  schimmel = { grenze: sm && Number.isFinite(sm.grenze) ? sm.grenze : 65, raeume: {} };
  if (sm && sm.raeume && typeof sm.raeume === 'object') for (const [r, seit] of Object.entries(sm.raeume).slice(0, 60)) if (Number.isFinite(seit)) schimmel.raeume[String(r).slice(0, 40)] = seit;
  /* Seit wann ist welches Fenster offen (aus dem Fenster-Stand des Scripts) */
  fensterOffenSeit = {};
  for (const [id, seit] of Object.entries(d.fensterSeit && typeof d.fensterSeit === 'object' ? d.fensterSeit : {}).slice(0, 60)) if (Number.isFinite(seit)) fensterOffenSeit[String(id).slice(0, 40)] = seit;
  daten = { zeit, gespeichert, geraete, nachId: new Map(geraete.map(g => [g.id, g])), raeume: raeumeBilden(geraete, hkRaumWerte(roh), Array.isArray(d.raumReihe) ? d.raumReihe.map(n => String(n).slice(0, 40)).slice(0, 60) : []),
    szenen: (Array.isArray(d.szenen) ? d.szenen : []).filter(z => z && z.id && z.name).slice(0, 20).map(z => ({ id: String(z.id), name: String(z.name).slice(0, 40) })) };
}
const LETZTE = 'heimklima_letzte';
let praesenz = null, aussen = null, schimmel = { grenze: 65, raeume: {} }, fensterOffenSeit = {};
async function laden(manuell) {
  if (laedt) return;
  laedt = true; $('btnLaden').classList.add('dreht'); $('btnLaden').disabled = true;
  try {
    /* Von Hand aktualisiert: am Zwischenspeicher des Scripts vorbei frisch von Tuya,
       samt Räumen und Szenen (sonst erst nach bis zu 6 Stunden) */
    const d = await rufen({ action: 'geraete', frisch: !!manuell, neu: !!manuell });
    datenSetzen(d, Date.now(), false);
    /* Für den nächsten Start merken: Dann steht sofort der letzte Stand da,
       statt erst auf Tuya zu warten. Enthält nur Gerätenamen und Messwerte. */
    schreiben(LETZTE, { zeit: daten.zeit, d: { geraete: d.geraete, szenen: d.szenen, raumReihe: d.raumReihe, praesenz: d.praesenz, fensterSeit: d.fensterSeit, aussen: d.aussen, schimmel: d.schimmel } });
    verlaufMerken();
    fehlerMeldung = '';
    zeichnen();
    if (dashOffen) dashSpeichernJetzt();
    scriptVerlaufHolen().then(() => fbAbgleichAlles());
    statistikLaden();
    if (manuell) toast('Aktualisiert');
  } catch (err) {
    fehlerSetzen(err.message);
    if (err.zugang) { schluesselAbgelehnt(); zeigeEinrichtung(); meldung('m2', err.message, 'fehler'); }
  } finally { laedt = false; $('btnLaden').classList.remove('dreht'); $('btnLaden').disabled = false; }
}
$('btnLaden').addEventListener('click', () => { laden(true); if (sicht === 'draussen') draussenLaden(true); });

/* Nach einem Befehl dauert es ein paar Sekunden, bis Tuya den neuen Stand meldet.
   Mehrere Befehle kurz hintereinander lösen nur einen Abruf aus. */
let nachladenZeit;
function baldNachladen() { clearTimeout(nachladenZeit); nachladenZeit = setTimeout(() => laden(), 6000); }

/* ---------- Steuern ---------- */
async function befehl(g, code, wert) {
  if (nurAnzeige(g)) { toast(g.name + ' ist auf „nur anzeigen“ gestellt (Einstellungen → Steuerbare Geräte).'); return false; }
  try { await rufen({ action: 'befehl', id: g.id, code, wert }); baldNachladen(); return true; }
  catch (err) {
    /* Der kostenlose Tuya-Zugang lässt nur eine begrenzte Zahl Geräte steuern.
       Statt bei jedem Tippen dieselbe englische Meldung: Gerät auf „nur anzeigen“
       stellen – das lässt sich in den Einstellungen wieder ändern. */
    if (/device pool quota|quota is insufficient/i.test(err.message)) {
      steuerungAus(g.id, true);
      toast('Tuya lässt „' + g.name + '“ nicht steuern: Das Gerätekontingent deines Cloud-Projekts ist voll. Der Schalter ist jetzt ausgeblendet, ändern unter Einstellungen.');
    } else toast(g.name + ': ' + err.message);
    return false;
  }
}

/* Geräte ohne Steuerung stehen im Dashboard-Dokument (dash.ohne) und gleichen
   so über Script bzw. Firebase auf alle Geräte ab */
function nurAnzeige(g) { return !!(g && dash && Array.isArray(dash.ohne) && dash.ohne.includes(g.id)); }
function steuerungAus(id, aus) {
  const l = new Set(dash.ohne || []);
  if (aus) l.add(id); else l.delete(id);
  dash.ohne = [...l]; dashGeaendert(); zeichnen();
}
/* Aufgeklappt-Zustände: Helligkeitsregler, Modus-Auswahl (auf Dashboard-Seiten) */
const hellOffen = new Set(), modiOffen = new Set();

/* Soll in halben Grad. Mehrmals tippen wird gesammelt und erst nach einer
   kurzen Pause geschickt – sonst gingen bei 21 → 23 vier Befehle raus. */
const sollZeit = new Map();
function sollAendern(g, d, ausgabe) {
  if (g.soll === null) return;
  const neu = Math.min(g.max, Math.max(g.min, Math.round((g.soll + d) * 2) / 2));
  if (neu === g.soll) return toast(d > 0 ? 'Höchstwert erreicht' : 'Tiefstwert erreicht');
  const alt = sollZeit.has(g.id) ? sollZeit.get(g.id).alt : g.soll;
  g.soll = neu; document.querySelectorAll('[data-soll="' + g.id + '"]').forEach(o => sollText(o, neu));
  clearTimeout((sollZeit.get(g.id) || {}).t);
  sollZeit.set(g.id, { alt, t: setTimeout(async () => {
    sollZeit.delete(g.id);
    const ok = await befehl(g, 'temp_set', Math.round(neu * g.faktor));
    if (ok) toast(g.name + ': ' + grad(neu) + ' °C');
    else { g.soll = alt; document.querySelectorAll('[data-soll="' + g.id + '"]').forEach(o => sollText(o, alt)); }
  }, 900) });
}
/* 5 °C und weniger ist praktisch „aus“ mit Frostschutz – so steht es auch da */
function sollText(o, v) { o.replaceChildren(...[grad(v), h('small', {}, ' °C'), v !== null && v <= 5.5 ? h('small', { class: 'frost' }, 'Frostschutz') : null].filter(Boolean)); }

function sollSteuer(g) {
  const out = h('output', { 'data-soll': g.id, 'aria-live': 'polite' }); sollText(out, g.soll);
  const aus = !g.online || g.soll === null || nurAnzeige(g);
  return h('div', { class: 'soll bedienen' },
    h('button', { type: 'button', 'aria-label': g.name + ' kälter', disabled: aus, onclick: () => sollAendern(g, -0.5) }, '−'),
    out,
    h('button', { type: 'button', 'aria-label': g.name + ' wärmer', disabled: aus, onclick: () => sollAendern(g, 0.5) }, '+'));
}

/* direkt: im Raum-Blatt ist Platz, da stehen die Modi gleich als Knöpfe da */
function modusSteuer(g, direkt) {
  if (!g.modi.length || nurAnzeige(g)) return null;
  if (!direkt && !modiOffen.has(g.id)) return h('div', { class: 'bedienen' }, h('button', { class: 'modus-knopf', type: 'button', 'aria-expanded': 'false', disabled: !g.online,
    'data-k': 'modus:' + g.id, onclick: () => { modiOffen.add(g.id); teilZeichnen(raumVon(g)); } }, 'Modus: ' + (g.modus ? modusName(g.modus) : 'unbekannt') + ' – ändern'));
  return h('div', { class: 'modi bedienen', role: 'group', 'aria-label': 'Modus ' + g.name },
    g.modi.map(m => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(g.modus === m), disabled: !g.online,
      onclick: async ev => {
        if (g.modus === m) return;
        const alt = g.modus; g.modus = m; ev.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.textContent === modusName(m))));
        if (await befehl(g, 'mode', m)) { toast(g.name + ': ' + modusName(m)); modiOffen.delete(g.id); teilZeichnen(raumVon(g)); } else { g.modus = alt; teilZeichnen(raumVon(g)); }
      } }, modusName(m))));
}

function schalter(g) {
  /* Nicht steuerbare Lampen schalten über Szenen, wenn es passende gibt */
  const perSzene = nurAnzeige(g) && lampeSzene(g, g.an ? 'aus' : 'an');
  return h('button', { class: 'schalter bedienen', type: 'button', role: 'switch', 'aria-checked': String(g.an), 'data-k': 'schalter:' + g.id,
    'aria-label': g.name + (g.an ? ' ausschalten' : ' einschalten'), disabled: !g.online || (nurAnzeige(g) && !perSzene),
    onclick: async ev => { ev.stopPropagation(); await lampeUmschalten(g); } });
}
async function lampeUmschalten(g) {
  const neu = !g.an;
  if (nurAnzeige(g)) {
    const z = lampeSzene(g, neu ? 'an' : 'aus');
    if (!z) return toast('Für „' + g.name + '“ gibt es keine Szene zum ' + (neu ? 'Einschalten' : 'Ausschalten') + '.');
    g.an = neu; teilZeichnen(raumVon(g));
    try { await rufen({ action: 'szene', szene: z.id }); baldNachladen(); }
    catch (e) { g.an = !neu; teilZeichnen(raumVon(g)); toast(e.message); }
    return;
  }
  g.an = neu; teilZeichnen(raumVon(g));
  if (!await befehl(g, g.schaltCode, neu)) { g.an = !neu; teilZeichnen(raumVon(g)); }
}

/* Szenen zu Lampen finden: gleiche Wörter im Namen (ohne „Lampe“, „Licht“ …) plus
   „an/ein/on“ bzw. „aus/off“. „Lampe Flur Wohnzimmer“ passt so zu „Flur an“.
   Eine eigene Zuordnung (Einstellungen → Steuerbare Geräte) geht immer vor;
   '' heißt dort „keine Szene“. */
const FUELL = new Set(['lampe', 'lampen', 'licht', 'leuchte', 'leuchten', 'light', 'lamp', 'the', 'und', 'der', 'die', 'das']);
const AN_W = new Set(['an', 'ein', 'on', 'einschalten']), AUS_W = new Set(['aus', 'off', 'ausschalten']);
const woerter = t => String(t).toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean);
function szeneAuto(g, zustand) {
  const lw = woerter(g.name).filter(w => w.length > 2 && !FUELL.has(w) && !AN_W.has(w) && !AUS_W.has(w));
  let best = null, bestWert = 0;
  for (const z of (daten ? daten.szenen : [])) {
    const zw = woerter(z.name);
    if (!zw.some(w => (zustand === 'an' ? AN_W : AUS_W).has(w))) continue;
    const treffer = lw.filter(w => zw.includes(w)).length;
    if (treffer > bestWert) { best = z; bestWert = treffer; }
  }
  return best;
}
function lampeSzene(g, zustand) {
  const eigen = dash.lszenen && dash.lszenen[g.id] && dash.lszenen[g.id][zustand];
  if (eigen === '') return null;
  if (eigen) return (daten ? daten.szenen : []).find(z => z.id === eigen) || null;
  return szeneAuto(g, zustand);
}

/* Helligkeit: Der Regler erscheint erst nach Antippen der Lampe. Sonst verschiebt
   ein Wisch beim Scrollen den Regler und schickt ungewollt einen Befehl. */
function hellSteuer(g) {
  if (!g.hellCode || nurAnzeige(g) || !hellOffen.has(g.id)) return null;
  const out = h('output', {}, (g.hell ?? '–') + ' %');
  const r = h('input', { type: 'range', min: '1', max: '100', step: '1', value: String(g.hell ?? 50), 'aria-label': 'Helligkeit ' + g.name, disabled: !g.online });
  r.addEventListener('input', () => { out.textContent = r.value + ' %'; });
  r.addEventListener('change', async () => {
    const p = Number(r.value), alt = g.hell; g.hell = p;
    const roh = Math.round(g.hMin + p / 100 * (g.hMax - g.hMin));
    /* Heller stellen bei ausgeschalteter Lampe schaltet sie gleich mit ein */
    const ok = await befehl(g, g.hellCode, roh);
    if (!ok) { g.hell = alt; r.value = String(alt ?? 50); out.textContent = (alt ?? '–') + ' %'; return; }
    if (!g.an) { g.an = true; await befehl(g, g.schaltCode, true); teilZeichnen(raumVon(g)); }
  });
  return h('div', { class: 'hell bedienen' }, r, out);
}
