/* Heimklima – gemeinsame Rechenlogik für App und Google-Script.
   Diese Datei lädt die App direkt (index.html), und „Script-Code kopieren“ hängt
   sie an heimklima-script.gs an. So rechnen App und Script garantiert gleich –
   vorher stand dieselbe Logik zweimal da und konnte auseinanderlaufen.
   Kein DOM, nichts Browser-spezifisches: Sie muss auch im Google-Script laufen. */

/* Status-Liste eines Geräts ([{code, value}, …]) als Objekt code → Wert */
function hkStatus(g) {
  var st = {}, l = g && Array.isArray(g.status) ? g.status : [];
  for (var i = 0; i < l.length; i++) if (l[i] && typeof l[i].code === 'string') st[l[i].code] = l[i].value;
  return st;
}

/* Messwert umrechnen. Die Skala sagt, durch wie viel geteilt wird (215 mit Skala 1
   = 21,5 °C). Fehlt sie, gelten Temperaturen über 60 bzw. Feuchte über 100 als Zehntel. */
function hkZahl(g, st, code, grenze) {
  if (!(code in st) || st[code] === null || !isFinite(Number(st[code]))) return null;
  var sk = g && g.skalen && g.skalen[code];
  var v = Number(st[code]);
  if (sk && isFinite(Number(sk.scale))) return v / Math.pow(10, Number(sk.scale));
  return v > (grenze || 60) ? v / 10 : v;
}

function hkThermostat(g) { return !!g && (g.kat === 'wkf' || g.kat === 'wk'); }

/* Werte je Raum aus der Geräteliste:
   temp    – bevorzugt vom Sensor, weil der Fühler im Thermostat direkt am warmen
             Heizkörper sitzt; sonst vom Thermostat
   feuchte – vom ersten Gerät, das sie meldet
   heizt   – { soll, ist }, wenn ein Thermostat wärmer will, als es misst (Soll über Ist);
             das Ventil selbst meldet nicht jedes Thermostat
   Geräte, die offline sind, zählen nicht – ihre Werte sind veraltet. */
function hkRaumWerte(geraete) {
  var aus = {};
  for (var i = 0; i < (geraete || []).length; i++) {
    var g = geraete[i];
    if (!g || !g.raum || g.online === false) continue;
    var r = aus[g.raum] || (aus[g.raum] = { temp: null, tempSensor: false, feuchte: null, heizt: null });
    var st = hkStatus(g), therm = hkThermostat(g);
    var t = hkZahl(g, st, 'va_temperature');
    if (t === null) t = hkZahl(g, st, 'temp_current_external');
    if (t !== null && !therm) { if (!r.tempSensor) { r.temp = t; r.tempSensor = true; } }
    else if (therm && !r.tempSensor && r.temp === null) {
      var tt = t !== null ? t : hkZahl(g, st, 'temp_current');
      if (tt !== null) r.temp = tt;
    }
    if (r.feuchte === null) {
      var f = hkZahl(g, st, 'va_humidity', 100);
      if (f === null) f = hkZahl(g, st, 'humidity_value', 100);
      if (f !== null) r.feuchte = f;
    }
    if (therm) {
      var soll = hkZahl(g, st, 'temp_set'), ist = hkZahl(g, st, 'temp_current');
      if (soll !== null && ist !== null && soll > ist) r.heizt = { soll: soll, ist: ist };
    }
  }
  return aus;
}

/* ---------- Luftfeuchte und Wände ----------
   Sättigungsdampfdruck nach Magnus (hPa) – Grundlage für Taupunkt, absolute Feuchte
   und die Feuchte direkt an einer kalten Wand. */
function hkSaettigung(t) { return 6.112 * Math.exp(17.62 * t / (243.12 + t)); }
/* Gramm Wasser je m³ Luft. Draußen und drinnen vergleichbar, anders als die relative
   Feuchte: kalte Luft mit 90 % trägt oft weniger Wasser als warme mit 50 %. */
function hkAbsFeuchte(t, rh) { return 216.7 * (rh / 100 * hkSaettigung(t)) / (273.15 + t); }
function hkTaupunkt(t, rh) { var a = Math.log(Math.max(rh, 1) / 100 * hkSaettigung(t) / 6.112); return 243.12 * a / (17.62 - a); }

/* Wie kalt die Außenwand innen ist und wie feucht die Luft direkt daran.
   fRsi ist der Temperaturfaktor der Wand: 0,7 passt zu einem teilsanierten Haus
   (80er bis 2000er, Mindestwert der DIN 4108-2 an Wärmebrücken); ungedämmter
   Altbau liegt eher bei 0,6, gut gedämmter Neubau bei 0,8 und mehr.
   Schimmel wächst, wenn die Feuchte an der Wand länger über 80 % liegt. */
var HK_FRSI = 0.7;
function hkWand(ti, rh, te, frsi) {
  if (ti === null || rh === null || te === null || !isFinite(ti) || !isFinite(rh) || !isFinite(te) || te >= ti) return null;
  var f = frsi || HK_FRSI, wand = ti - (1 - f) * (ti - te);
  var rhWand = Math.min(100, rh * hkSaettigung(ti) / hkSaettigung(wand));
  var grenze = 80 * hkSaettigung(wand) / hkSaettigung(ti);                 // Raumfeuchte, ab der es an der Wand kritisch wird
  return { wand: Math.round(wand * 10) / 10, rhWand: Math.round(rhWand), grenze: Math.round(grenze),
           stufe: rhWand >= 80 ? 'gefahr' : rhWand >= 70 ? 'achtung' : 'gut' };
}

/* Wohlfühl-Stufe aus Temperatur und Feuchte, angelehnt an das Behaglichkeitsfeld
   nach Leusden/Freymark (etwa 19–23 °C bei 35–65 %). Gibt die wichtigste Abweichung
   zurück; ampel: gruen, gelb, rot. */
function hkWohlfuehl(t, rh) {
  if (t === null || !isFinite(t)) return null;
  var r = rh === null || !isFinite(rh) ? null : rh;
  if (t < 16) return { text: 'kalt', ampel: 'rot' };
  if (r !== null && r > 70) return { text: t >= 22 ? 'schwül' : 'zu feucht', ampel: 'rot' };
  if (t > 26) return { text: 'zu warm', ampel: 'rot' };
  if (r !== null && r < 30) return { text: 'zu trocken', ampel: 'rot' };
  if (t < 18) return { text: 'kühl', ampel: 'gelb' };
  if (r !== null && r > 65) return { text: t >= 22 ? 'etwas schwül' : 'etwas feucht', ampel: 'gelb' };
  if (r !== null && r < 35) return { text: 'etwas trocken', ampel: 'gelb' };
  if (t > 24) return { text: 'warm', ampel: 'gelb' };
  return { text: 'behaglich', ampel: 'gruen' };
}

/* ---------- Wartung ----------
   Ein Punkt hat entweder einen festen Monat (jedes Jahr, etwa „Heizkörper entlüften“
   im Oktober) oder einen Abstand in Monaten ab dem letzten Erledigen. Tage als
   'JJJJ-MM-TT'. Gibt den Tag zurück, ab dem der Punkt fällig ist. */
function hkTagPlusMonate(tag, monate) {
  var d = new Date(tag + 'T12:00:00Z'), m = d.getUTCMonth() + monate, j = d.getUTCFullYear() + Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  var letzter = new Date(Date.UTC(j, m + 1, 0)).getUTCDate();
  return j + '-' + (m < 9 ? '0' : '') + (m + 1) + '-' + ('0' + Math.min(d.getUTCDate(), letzter)).slice(-2);
}
function hkWartungFaellig(p, heute) {
  if (p.monat >= 1 && p.monat <= 12) {
    /* Fester Monat: der jüngste Monatserste bis heute, außer es ist schon in den
       6 Monaten davor erledigt – dann der im nächsten Jahr */
    var j = Number(heute.slice(0, 4)), mm = (p.monat < 10 ? '0' : '') + p.monat;
    var stichtag = j + '-' + mm + '-01';
    if (stichtag > heute) stichtag = (j - 1) + '-' + mm + '-01';
    if (p.zuletzt && p.zuletzt >= hkTagPlusMonate(stichtag, -6)) stichtag = (Number(stichtag.slice(0, 4)) + 1) + '-' + mm + '-01';
    return stichtag;
  }
  return p.zuletzt ? hkTagPlusMonate(p.zuletzt, Math.max(1, p.monate || 12)) : heute;
}
