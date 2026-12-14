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
