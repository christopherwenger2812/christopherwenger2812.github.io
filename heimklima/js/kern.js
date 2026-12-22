'use strict';
/* Heimklima: Räume mit Steuerung für Heizkörper und Lampen, dazu eigene Dashboards.
   Alle Gerätedaten kommen über das eigene Google-Script von der Tuya-Cloud. */

const SCRIPT_MIN = '2026.12.22-10';
const APP_VERSION = (document.querySelector('meta[name="app-version"]') || {}).content || '';      // ältere Scripts kennen u. a. Tuya-Raumreihenfolge, Außentemperatur, Schimmel, Wochenbericht und Gerätezustand nicht
const SPEICHER = 'heimklima_cfg', DASH_LOKAL = 'heimklima_dash', VERLAUF = 'heimklima_verlauf', SICHT = 'heimklima_sicht';
const CFG_STAND = 'heimklima_cfgstand', ABGELEHNT = 'heimklima_abgelehnt', FB_SPEICHER = 'heimklima_fb', FB_STAND = 'heimklima_fbstand';
const $ = id => document.getElementById(id);

/* ---------- Grundlagen ---------- */

/* Einstellungen: nur Script-URL und der abgeleitete Schlüssel. Kein Passwort,
   kein Tuya-Secret – die liegen im Kopf bzw. im Script. */
/* marke: Gerätemarke vom Script. Mit ihr kommt dieses Gerät auch durch, wenn das
   Script nach vielen Fehlversuchen (von wem auch immer) eine Pause einlegt. */
function cfgLesen() {
  try { const c = JSON.parse(localStorage.getItem(SPEICHER) || '{}'); return { url: String(c.url || ''), key: /^[a-f0-9]{64}$/.test(c.key || '') ? c.key : '', marke: /^[a-f0-9]{48}$/.test(c.marke || '') ? c.marke : '' }; }
  catch (e) { return { url: '', key: '', marke: '' }; }
}
function cfgSchreiben(c) { try { localStorage.setItem(SPEICHER, JSON.stringify({ url: c.url, key: c.key, marke: c.marke || '' })); } catch (e) {} }
function lesen(k, f) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? f : v; } catch (e) { return f; } }
function schreiben(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
let cfg = cfgLesen();
let tuyaStand = null;

/* Aus dem Passwort wird mit PBKDF2 ein Schlüssel. Die 200.000 Runden machen
   Durchprobieren teuer, falls jemand den Schlüssel von diesem Gerät liest. */
async function schluessel(pass) {
  const enc = new TextEncoder();
  const basis = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('heimklima-v1'), iterations: 200000 }, basis, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function urlOk(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u); }

/* Alle Aufrufe per POST: In einer GET-Adresse stünde der Schlüssel in
   Verläufen und Protokollen. text/plain vermeidet die CORS-Vorabfrage,
   die Apps Script nicht beantwortet. */
async function rufen(payload, c = cfg) {
  if (!urlOk(c.url)) throw new Error('Die Script-URL stimmt nicht. Sie beginnt mit https://script.google.com/macros/s/ und endet auf /exec.');
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
  try {
    let res;
    try { res = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...payload, key: c.key, marke: c.marke || undefined }), signal: ctl.signal, cache: 'no-store', credentials: 'omit' }); }
    catch (e) { throw new Error(e.name === 'AbortError' ? 'Das Script antwortet nicht (Zeitüberschreitung).' : 'Keine Verbindung zum Script. Bist du online, und ist die Web-App für „Jeder“ freigegeben?'); }
    if (!res.ok) throw new Error('Das Script antwortet mit Fehler ' + res.status + '.');
    let d;
    try { d = await res.json(); } catch (e) { throw new Error('Unerwartete Antwort. Ist die Web-App für „Jeder“ freigegeben und neu bereitgestellt?'); }
    if (!d || d.ok !== true) {
      const f = new Error(String((d && d.error) || 'Das Script meldet einen Fehler.').slice(0, 300));
      f.zugang = !!(d && d.zugang); f.antwort = d || {};
      if (/Unbekannte Aktion/.test(f.message)) scriptAltSetzen(true);
      throw f;
    }
    if (typeof d.marke === 'string' && /^[a-f0-9]{48}$/.test(d.marke)) { c.marke = d.marke; if (c === cfg) cfgSchreiben(cfg); }
    return d;
  } finally { clearTimeout(to); }
}

/* ---------- Texte ---------- */
const grad = t => t === null || t === undefined ? '–' : t.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const uhrzeit = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
/* Satzende ohne doppelten Punkt, wenn der Text schon auf „Min.“ endet */
const satz = t => /[.!?]$/.test(t) ? t : t + '.';
function dauer(min) {
  min = Math.round(min);
  return min < 60 ? min + ' Min.' : Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0') + ' h';
}
const BATT_ZUSTAND = { low: 'niedrig', middle: 'mittel', high: 'voll' };
const battText = b => b.prozent != null ? b.prozent + ' %' : (BATT_ZUSTAND[String(b.zustand).toLowerCase()] || b.zustand);
/* Raum in Klammern nur, wenn er nicht schon im Gerätenamen steckt („Fenster Badezimmer“) */
function mitRaum(name, raum) {
  if (!raum) return name;
  const n = name.toLowerCase(), r = raum.toLowerCase();
  return n.includes(r) || r.split(/[\s/-]+/).some(w => w.length > 3 && n.includes(w)) ? name : name + ' (' + raum + ')';
}

let toastZeit;
function toast(t) {
  const el = $('toast'); el.textContent = t; el.classList.add('zeigen');
  clearTimeout(toastZeit); toastZeit = setTimeout(() => el.classList.remove('zeigen'), 3200);
}
function meldung(id, text, art) { const el = $(id); el.textContent = text || ''; el.className = 'meldung' + (art ? ' ' + art : ''); }

/* DOM-Bausteine nur über textContent: Gerätenamen kommen aus der Tuya-App
   und landen so nie als HTML auf der Seite. */
function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs) { const el = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v); return el; }

/* Eigene Rückfrage statt confirm(): passt zum Look und sagt auf dem Knopf, was passiert */
function frage(titel, text, ja) {
  return new Promise(ok => {
    const d = $('dlgFrage');
    $('dfTitel').textContent = titel; $('dfText').textContent = text; $('dfJa').textContent = ja;
    const fertig = w => { d.close(); $('dfJa').onclick = $('dfNein').onclick = null; ok(w); };
    $('dfJa').onclick = () => fertig(true); $('dfNein').onclick = () => fertig(false);
    d.oncancel = () => fertig(false);
    d.showModal();
  });
}
