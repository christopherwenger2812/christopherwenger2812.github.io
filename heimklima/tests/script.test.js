const crypto=require('crypto'), fs=require('fs'), vm=require('vm');
var PRAES='presence', TEMP=212, THSOLL=200, FENSTER=true, BATT=80, ONLINE=true, FEUCHTE=55, AUTO_AN=true;
const SECRET='abcdefghijklmnop1234', ID='tuyaid12345678';
globalThis.TTL={};
const props={}, cache={}; let fetches=[], lastCmd=null;
const sha=t=>crypto.createHash('sha256').update(t,'utf8').digest('hex');
const TG={tok:'123456789:AAH'+'x'.repeat(32),gesendet:[],updates:[],kaputt:false};
function tgServer(url,opt){
  const m=url.match(/bot([^/]+)\/(\w+)$/); if(!m||m[1]!==TG.tok) return {ok:false,description:'Unauthorized'};
  if(m[2]==='getMe') return {ok:true,result:{username:'heimklima_bot'}};
  if(m[2]==='getUpdates') return {ok:true,result:TG.updates};
  if(m[2]==='sendMessage'){ if(TG.kaputt) return {ok:false,description:'Bad Request'}; TG.gesendet.push(JSON.parse(opt.payload)); return {ok:true}; }
  return {ok:false};
}
// Fake-Tuya: prüft Signatur unabhängig nach Tuya-Doku
function tuyaServer(url,opt){
  const u=new URL(url); const path=u.pathname+(u.search?u.search:'');
  const h=opt.headers, body=opt.payload||'';
  const sts=opt.method.toUpperCase()+'\n'+sha(body)+'\n\n'+path;
  const exp=crypto.createHmac('sha256',SECRET).update(ID+(h.access_token||'')+h.t+sts).digest('hex').toUpperCase();
  fetches.push(opt.method.toUpperCase()+' '+path);
  if(h.client_id!==ID||h.sign!==exp) return {success:false,msg:'sign invalid'};
  // Query muss sortiert sein
  const keys=[...u.searchParams.keys()]; if(keys.join()!==[...keys].sort().join()) return {success:false,msg:'unsorted'};
  if(u.pathname==='/v1.0/token') return {success:true,result:{access_token:'TOK',expire_time:7200}};
  if(h.access_token!=='TOK') return {success:false,msg:'token invalid'};
  if(u.pathname==='/v1.0/iot-01/associated-users/devices') return {success:true,result:{has_more:false,devices:[
    {id:'th1abc',name:'Thermostat WZ',category:'wkf',owner_id:'H1',status:[{code:'temp_current',value:205},{code:'temp_set',value:THSOLL},{code:'window_check',value:false}]},
    {id:'fs1abc',name:'Fenster WZ',category:'mcs',owner_id:'H1',status:[{code:'doorcontact_state',value:FENSTER},{code:'battery_percentage',value:BATT}]},
    {id:'se1abc',name:'Klima WZ',category:'wsdcg',owner_id:'H1',status:[{code:'va_temperature',value:TEMP},{code:'va_humidity',value:FEUCHTE}]},
    {id:'la1abc',name:'Lampe WZ',category:'dj',owner_id:'H1',status:[{code:'switch_led',value:false},{code:'bright_value_v2',value:500}]},
    {id:'off1abc',name:'Steckdose Flur',category:'cz',owner_id:'H1',online:ONLINE,status:[]},
    {id:'pr1abc',name:'Präsenz WZ',category:'hps',owner_id:'H1',status:[{code:'presence_state',value:PRAES}]}]}};
  if(u.pathname==='/v1.0/devices/la1abc/specifications') return {success:true,result:{functions:[{code:'switch_led',type:'Boolean',values:'{}'},{code:'bright_value_v2',type:'Integer',values:JSON.stringify({min:10,max:1000,scale:0})},{code:'work_mode',type:'Enum',values:JSON.stringify({range:['white','colour']})}],status:[]}};
  if(/\/specifications$/.test(u.pathname)) return {success:true,result:{functions:[{code:'temp_set',type:'Integer',values:JSON.stringify({scale:1,min:50,max:300})},{code:'mode',type:'Enum',values:JSON.stringify({range:['auto','manual','eco','holiday']})},{code:'window_check',type:'Boolean',values:'{}'},{code:'child_lock',type:'Boolean',values:'{}'}],status:[{code:'temp_current',type:'Integer',values:JSON.stringify({scale:1})}]}};
  if(u.pathname==='/v1.0/homes/H1/rooms') return globalThis.RAUM_FEHLER ? {success:false,code:1106,msg:'permission deny'} : {success:true,result:{rooms:[{room_id:'R1',name:'Wohnzimmer'},{room_id:'R2',name:'Arbeitszimmer'}]}};
  if(u.pathname==='/v1.0/homes/H1/rooms/R2/devices') return {success:true,result:[]};
  if(u.pathname==='/v1.0/homes/H1/rooms/R1/devices') return {success:true,result:[{id:'th1abc'},{id:'fs1abc'},{id:'se1abc'},{id:'la1abc'},{id:'off1abc'}]};
  if(u.pathname==='/v1.1/homes/H1/scenes') return {success:true,result:[{scene_id:'S1',name:'Nacht'}]};
  if(u.pathname==='/v1.0/devices/th1abc') return {success:true,result:{category:'wkf'}};
  if(u.pathname==='/v1.0/devices/fs1abc') return {success:true,result:{category:'mcs'}};
  if(u.pathname==='/v1.0/devices/la1abc') return {success:true,result:{category:'dj'}};
  if(/\/v1.0\/devices\/\w+\/commands$/.test(u.pathname)){ lastCmd=JSON.parse(body); if(u.pathname.includes('th1abc')&&lastCmd.commands[0].code==='temp_set') THSOLL=lastCmd.commands[0].value; return {success:true,result:true}; }
  if(u.pathname==='/v1.0/homes/H1/scenes/S1/trigger') return {success:true,result:true};
  if(u.pathname==='/v1.0/homes/H1/automations/A1') return {success:true,result:{name:'Heizen morgens',enabled:true,conditions:[{entity_type:6,expr:{loops:'0111110',time:'06:30'}}],actions:[{entity_id:'th1abc',executor_property:{temp_set:200}}]}};
  if(u.pathname==='/v1.0/homes/H1/automations/A2') return {success:true,result:{name:'Nacht',enabled:false,conditions:[{entity_type:1,expr:{}}],actions:[{entity_id:'la1abc',executor_property:{switch_led:false}}]}};
  if(u.pathname==='/v1.0/homes/H1/automations') return {success:true,result:[{automation_id:'A1',name:'Heizen morgens',enabled:AUTO_AN},{automation_id:'A2',name:'Nacht',enabled:false}]};
  if(/^\/v1.0\/homes\/H1\/automations\/A1\/actions\/(enable|disable)$/.test(u.pathname)){ AUTO_AN=u.pathname.endsWith('enable'); return {success:true,result:true}; }
  if(u.pathname==='/v1.0/devices/fs1abc/logs') return {success:true,result:{logs:[{code:'doorcontact_state',value:true,event_time:Date.now()-3600000},{code:'doorcontact_state',value:false,event_time:Date.now()-3000000}]}};
  return {success:false,msg:'unknown '+u.pathname};
}
const ctx={
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=String(v)},setProperties:o=>Object.assign(props,o),deleteProperty:k=>{delete props[k]},getProperties:()=>({...props})})},
  CacheService:{getScriptCache:()=>({get:k=>cache[k]??null,put:(k,v,t)=>{cache[k]=String(v);globalThis.TTL[k]=t},remove:k=>{delete cache[k]},removeAll:a=>a.forEach(k=>delete cache[k])})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},
  Utilities:{DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},
    formatDate:(d,tz,f)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value])); return f==='H'?String(Number(p.hour)):`${p.year}-${p.month}-${p.day}`;},
    sleep:()=>{}, getUuid:()=>require('crypto').randomUUID(), computeDigest:(a,t)=>[...crypto.createHash('sha256').update(t,'utf8').digest()].map(b=>b>127?b-256:b),
    computeHmacSha256Signature:(t,k)=>[...crypto.createHmac('sha256',k).update(t,'utf8').digest()].map(b=>b>127?b-256:b)},
  UrlFetchApp:{fetch:(url,opt)=>({getContentText:()=>JSON.stringify(url.startsWith('https://api.telegram.org/')?tgServer(url,opt):tuyaServer(url,opt)),getResponseCode:()=>200})},
  ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType(){const o=JSON.parse(t); Object.defineProperty(o,'getContent',{value:()=>t}); return o;}})},
  ScriptApp:{_t:[],getProjectTriggers(){return this._t},deleteTrigger(t){this._t=this._t.filter(x=>x!==t)},newTrigger(f){const self=this;return{timeBased(){return{everyMinutes(m){return{create(){self._t.push({getHandlerFunction:()=>f,m})}}}}}}}},
  Logger:{log(){}}, Date: (()=>{class D extends Date{constructor(...a){a.length?super(...a):super(Date.now()+D.off)} static now(){return Date.now()+D.off}} D.off=0; return D})(), JSON, Math, String, Number, Array, Object, isFinite
};
vm.createContext(ctx); /* Wie in Apps Script: Script und gemeinsame Rechenlogik hintereinander */
const pfad = require('path'), ordner = pfad.join(__dirname, '..');
vm.runInContext(fs.readFileSync(pfad.join(ordner, 'heimklima-script.gs'), 'utf8') + '\n' + fs.readFileSync(pfad.join(ordner, 'gemeinsam.js'), 'utf8'), ctx);
const call=p=>ctx.doPost({postData:{contents:JSON.stringify(p)}});
const K1='a'.repeat(64), K2='b'.repeat(64); let ok=0,bad=0;
const check=(name,c)=>{ if(c){ok++}else{bad++;console.log('FEHLER:',name)} };
let r=call({action:'stat',key:K1}); check('erster Schlüssel angenommen',r.ok&&r.tuya.hinterlegt===false);
const MARKE=r.marke; check('Gerätemarke ausgegeben (nur Hash gespeichert)',/^[a-f0-9]{48}$/.test(MARKE||'')&&!props.GERAETE_MARKEN.includes(MARKE));
r=call({action:'stat',key:K1,marke:MARKE}); check('Mit gültiger Marke keine neue',r.ok&&!r.marke);
check('nur Hash gespeichert',props.KEY_HASH===sha(K1)&&!JSON.stringify(props).includes(K1));
r=call({action:'stat',key:K2}); check('falscher Schlüssel abgelehnt',!r.ok&&r.zugang);
r=call({action:'stat',key:'xyz'}); check('ungültiges Format abgelehnt',!r.ok&&r.zugang);
r=call({action:'geraete',key:K1}); check('ohne Tuya-Zugang Fehlermeldung',!r.ok&&/Kein Tuya-Zugang/.test(r.error));
r=call({action:'tuyazugang',key:K1,id:ID,secret:'falschfalschfalsch12',region:'eu'}); check('falsches Secret abgelehnt, nichts gespeichert',!r.ok&&!props.TUYA_SECRET);
r=call({action:'tuyazugang',key:K1,id:ID,secret:SECRET,region:'eu'}); check('richtiger Zugang gespeichert',r.ok&&r.tuya.hinterlegt&&r.tuya.idEnde==='5678');
check('Secret nicht in Antwort',!JSON.stringify(r).includes(SECRET));
globalThis.TTL={};
r=call({action:'geraete',key:K1}); check('Räume in Tuya-Reihenfolge', JSON.stringify(r.raumReihe)==='["Wohnzimmer","Arbeitszimmer"]' && TTL.TUYA_RAEUME===21600);
check('Geräte geladen',r.ok&&r.geraete.length===6&&r.geraete[0].raum==='Wohnzimmer'&&r.szenen[0].name==='Nacht');
check('Spezifikation mit Bereich',r.geraete[0].skalen.temp_set.scale===1&&r.geraete[0].skalen.mode.range.join()==='auto,manual,eco,holiday'&&r.geraete[0].skalen.temp_set.schreib===true);
check('Lampe Spezifikation',r.geraete[3].skalen.bright_value_v2.max===1000);
fetches=[];
r=call({action:'befehl',key:K1,id:'th1abc',code:'temp_set',wert:215}); check('Soll setzen ok',r.ok&&lastCmd.commands[0].value===215);
check('Befehl nutzt Cache (nur 1 Abruf)',fetches.length===1);
r=call({action:'befehl',key:K1,id:'th1abc',code:'temp_set',wert:400}); check('Soll außerhalb abgelehnt',!r.ok);
r=call({action:'befehl',key:K1,id:'th1abc',code:'mode',wert:'eco'}); check('Modus ok',r.ok&&lastCmd.commands[0].value==='eco');
r=call({action:'befehl',key:K1,id:'th1abc',code:'mode',wert:'turbo'}); check('Unbekannter Modus abgelehnt',!r.ok);
r=call({action:'befehl',key:K1,id:'th1abc',code:'child_lock',wert:true}); check('Kindersicherung gesperrt',!r.ok);
r=call({action:'befehl',key:K1,id:'la1abc',code:'switch_led',wert:true}); check('Lampe an',r.ok&&lastCmd.commands[0].value===true);
r=call({action:'befehl',key:K1,id:'la1abc',code:'switch_led',wert:'true'}); check('Lampe: Text statt bool abgelehnt',!r.ok);
r=call({action:'befehl',key:K1,id:'la1abc',code:'bright_value_v2',wert:750}); check('Helligkeit',r.ok&&lastCmd.commands[0].value===750);
r=call({action:'befehl',key:K1,id:'la1abc',code:'bright_value_v2',wert:5}); check('Helligkeit unter min abgelehnt',!r.ok);
r=call({action:'befehl',key:K1,id:'la1abc',code:'work_mode',wert:'colour'}); check('Nicht freigegebener Code abgelehnt',!r.ok);
r=call({action:'befehl',key:K1,id:'fs1abc',code:'switch_led',wert:true}); check('Fensterkontakt nicht steuerbar',!r.ok);
r=call({action:'befehl',key:K1,id:'../x',code:'temp_set',wert:200}); check('ungültige ID abgelehnt',!r.ok);
// Cache leer: Befehl holt Kategorie und Spezifikation selbst
delete cache.TUYA_KATS; delete cache.TUYA_SPEZ;
r=call({action:'befehl',key:K1,id:'la1abc',code:'switch_led',wert:false}); check('Befehl ohne Cache',r.ok);
// Dashboards
r=call({action:'dashlesen',key:K1}); check('Dashboard leer',r.ok&&r.dash===null&&r.stand==='');
const gross={v:1,seiten:[{id:'a',name:'Wohnzimmer',kacheln:Array.from({length:200},(_,i)=>({id:'k'+i,typ:'geraet',ref:'th1abc',groesse:'k'}))}]};
r=call({action:'dashspeichern',key:K1,dash:JSON.stringify(gross),basis:''}); const st1=r.stand; check('Dashboard gespeichert (gestückelt)',r.ok&&Number(props.DASH_N)>1);
r=call({action:'dashlesen',key:K1}); check('Dashboard gelesen',r.ok&&r.dash.seiten[0].kacheln.length===200&&r.stand===st1);
r=call({action:'dashspeichern',key:K1,dash:JSON.stringify({v:1,seiten:[]}),basis:'alt'}); check('Konflikt erkannt',!r.ok&&r.konflikt&&r.dash.seiten.length===1);
r=call({action:'dashspeichern',key:K1,dash:JSON.stringify({v:1,seiten:[]}),basis:st1}); check('Kleiner speichern räumt Stücke auf',r.ok&&props.DASH_N==='1'&&!props.DASH_1);
r=call({action:'dashspeichern',key:K1,dash:'{kaputt',basis:r.stand}); check('Kaputtes JSON abgelehnt',!r.ok);
r=call({action:'dashspeichern',key:K1,dash:'x'.repeat(70000),basis:''}); check('Zu groß abgelehnt',!r.ok);
r=call({action:'szene',key:K1,szene:'S1'}); check('Szene ok',r.ok);
r=call({action:'szene',key:K1,szene:'S9'}); check('unbekannte Szene abgelehnt',!r.ok);
// Token-Ablauf: Cache-Token ungültig -> neu holen
cache.TUYA_TOKEN='ALT'; r=call({action:'geraete',key:K1}); check('abgelaufener Token wird erneuert',r.ok);
// Sortierung der Query
fetches=[]; try{ctx.tuya_('GET','/v2.0/cloud/thing/device?page_size=20&last_id=x',null)}catch(e){} check('Query sortiert signiert',fetches[0]==='GET /v2.0/cloud/thing/device?last_id=x&page_size=20');
// Sperre nach 10 Fehlversuchen
for(let i=0;i<30;i++) call({action:'stat',key:K2});
r=call({action:'stat',key:K1}); check('Sperre nach 30 Fehlversuchen (ohne Gerätemarke)',!r.ok&&/Zu viele/.test(r.error));
r=call({action:'stat',key:K1,marke:MARKE}); check('Mit Gerätemarke trotz Sperre weiter',r.ok);
r=call({action:'stat',key:K2,marke:MARKE}); check('Marke allein reicht nicht (falscher Schlüssel)',!r.ok);
r=call({action:'stat',key:K1,marke:'f'.repeat(48)}); check('Ausgedachte Marke hilft nicht',!r.ok&&/Zu viele/.test(r.error));
delete cache.FEHLVERSUCHE;
// Verlauf
r=call({action:'verlauf',key:K1}); check('Verlauf leer, Sammeln aus',r.ok&&Object.keys(r.raeume).length===0&&r.sammeln.an===false);
r=call({action:'sammelnan',key:K1}); check('Sammeln an + erster Wert',r.ok&&r.sammeln.an===true&&ctx.ScriptApp._t.length===1);
r=call({action:'sammelnan',key:K1}); check('Nur ein Auslöser',ctx.ScriptApp._t.length===1&&ctx.ScriptApp._t[0].m===5&&ctx.ScriptApp._t[0].getHandlerFunction()==='waechter');
r=call({action:'verlauf',key:K1}); check('Raumtemperatur vom Sensor (21,2)',r.raeume['Wohnzimmer']&&r.raeume['Wohnzimmer'][0][1]===21.2);
ctx.sammeln(); r=call({action:'verlauf',key:K1}); check('Gleiche 10 Min. überschreibt',r.raeume['Wohnzimmer'].length===1);
props.VERLAUF_0=JSON.stringify({Alt:[[1,20]],Wohnzimmer:[[Math.floor(Date.now()/600000)-500,19]]}); props.VERLAUF_N='1';
ctx.sammeln(); r=call({action:'verlauf',key:K1}); check('Uralte Werte entfernt, 3,5 Tage alte als Stundenwert behalten',!r.raeume.Alt&&r.raeume.Wohnzimmer.length===2);
const ow=ctx.UrlFetchApp.fetch; ctx.UrlFetchApp.fetch=()=>{throw new Error('Tuya weg')};
ctx.sammeln(); r=call({action:'verlauf',key:K1}); ctx.UrlFetchApp.fetch=ow; check('Fehler wird gemerkt, Verlauf bleibt',r.sammeln.fehler.includes('Tuya weg')&&r.raeume.Wohnzimmer.length===2);
r=call({action:'sammelnaus',key:K1}); check('Sammeln aus',r.ok&&ctx.ScriptApp._t.length===0);
// Tuya-Status
r=call({action:'stat',key:K1}); check('Status: volle ID, Secret nur Ende',r.tuya.id===ID&&r.tuya.secretEnde==='1234'&&!JSON.stringify(r).includes(SECRET));
r=call({action:'tuyapruefen',key:K1}); check('Verbindung prüfen ok, 6 Geräte',r.ok&&r.tuya.pruefung.ok&&r.tuya.pruefung.geraete===6);
// Telegram
r=call({action:'tgzugang',key:K1,token:'falsch'}); check('TG: falsches Format abgelehnt',!r.ok);
r=call({action:'tgzugang',key:K1,token:'123456789:BBH'+'y'.repeat(32)}); check('TG: unbekannter Bot abgelehnt',!r.ok&&!props.TG_TOKEN);
r=call({action:'tgzugang',key:K1,token:TG.tok}); check('TG: Bot gespeichert, noch kein Chat',r.ok&&r.telegram.bot==='heimklima_bot'&&!r.telegram.chat&&!JSON.stringify(r).includes(TG.tok));
r=call({action:'pushan',key:K1}); check('Push ohne Chat abgelehnt',!r.ok);
TG.updates=[{message:{chat:{id:-100,type:'group',title:'Gruppe'}}},{message:{chat:{id:42,type:'private',first_name:'Christopher'}}},{message:{chat:{id:-200,type:'group'}}}];
r=call({action:'tgchat',key:K1}); check('TG: privater Chat gefunden (keine Gruppe)',r.ok&&props.TG_CHAT==='42'&&r.telegram.chatName==='Christopher');
r=call({action:'tgtest',key:K1}); check('TG: Testnachricht',r.ok&&TG.gesendet.length===1&&TG.gesendet[0].chat_id==='42');
r=call({action:'sammelnan',key:K1}); r=call({action:'pushan',key:K1});
check('Ein Auslöser alle 5 Min. für beides',ctx.ScriptApp._t.length===1&&ctx.ScriptApp._t[0].getHandlerFunction()==='waechter'&&ctx.ScriptApp._t[0].m===5);
// Fenster WZ offen, Thermostat WZ: Soll 20 (200) < Ist 20,5 -> heizt nicht
THSOLL=200; TG.gesendet=[]; ctx.waechter(); check('Fenster offen, Heizung aus: keine Nachricht',TG.gesendet.length===0);
ctx.Date.off=6*60000; ctx.waechter(); check('Nach 6 Min., Heizung aus: keine Nachricht',TG.gesendet.length===0);
const altSoll=JSON.stringify; THSOLL=230; ctx.waechter(); check('Heizung läuft + 6 Min. offen: 1 Nachricht',TG.gesendet.length===1&&/Fenster WZ im Wohnzimmer/.test(TG.gesendet[0].text)&&/Soll 23 °C, Ist 20,5 °C/.test(TG.gesendet[0].text));
ctx.Date.off=11*60000; ctx.waechter(); check('Keine zweite Nachricht für dasselbe Öffnen',TG.gesendet.length===1);
FENSTER=false; ctx.waechter(); check('Fenster zu: Eintrag weg',props.FENSTER_STAND==='{}');
FENSTER=true; ctx.waechter(); check('Wieder offen: zählt neu, noch keine Nachricht',TG.gesendet.length===1);
ctx.Date.off=17*60000; TG.kaputt=true; ctx.waechter(); check('Senden fehlgeschlagen: Fehler gemerkt',/Bad Request/.test(props.PUSH_FEHLER||''));
TG.kaputt=false; ctx.Date.off=22*60000; ctx.waechter(); check('Nächster Lauf holt Nachricht nach',TG.gesendet.length===2&&!props.PUSH_FEHLER);
r=call({action:'verlauf',key:K1}); check('Wächter schreibt auch Verlauf',r.sammeln.an&&r.raeume.Wohnzimmer.length>=1);
r=call({action:'pushaus',key:K1}); check('Push aus, Auslöser bleibt für Verlauf',ctx.ScriptApp._t.length===1);
r=call({action:'sammelnaus',key:K1}); check('Beides aus: kein Auslöser',ctx.ScriptApp._t.length===0);
// Alter Auslöser der Vorversion wird übernommen
ctx.ScriptApp._t=[{getHandlerFunction:()=>'sammeln'}]; delete props.SAMMELN_AN;
r=call({action:'verlauf',key:K1}); check('Alter sammeln-Auslöser -> waechter',r.sammeln.an&&ctx.ScriptApp._t.length===1&&ctx.ScriptApp._t[0].getHandlerFunction()==='waechter');
r=call({action:'tgloeschen',key:K1}); check('TG löschen',r.ok&&!props.TG_TOKEN&&!props.TG_CHAT&&props.PUSH_AN==='0');
ctx.Date.off=0;
// ---- Ausbau: Freigaben, Abwesend, Automationen, Protokoll ----
THSOLL=200; FENSTER=false; ctx.Date.off=0; for(const k of Object.keys(cache)) delete cache[k];
r=call({action:'geraete',key:K1}); check('Geräte mit Abwesend-Stand',r.ok&&r.abwesend&&r.abwesend.an===false);
r=call({action:'befehl',key:K1,id:'th1abc',code:'window_check',wert:true}); check('Fenster-Erkennung schaltbar',r.ok&&lastCmd.commands[0].code==='window_check');
r=call({action:'befehl',key:K1,id:'th1abc',code:'mode',wert:'holiday'}); check('Urlaubsmodus über Modus',r.ok);
r=call({action:'abwesend',key:K1,an:true}); check('Abwesend: 16 °C gesetzt, alter Wert gemerkt',r.ok&&r.abwesend.an&&THSOLL===160&&JSON.parse(props.ABWESEND_ALT).th1abc===200);
r=call({action:'abwesend',key:K1,an:true}); check('Abwesend doppelt: alter Wert bleibt',JSON.parse(props.ABWESEND_ALT).th1abc===200);
r=call({action:'abwesend',key:K1,an:false}); check('Zurück: alter Wert wiederhergestellt',r.ok&&!r.abwesend.an&&THSOLL===200&&!props.ABWESEND_ALT);
r=call({action:'automationen',key:K1}); check('Automationen gelistet',r.ok&&r.automationen.length===2&&r.automationen[0].name==='Heizen morgens'&&r.automationen[0].an===true);
r=call({action:'automation',key:K1,id:'A1',an:false}); check('Automation ausgeschaltet',r.ok&&AUTO_AN===false);
r=call({action:'automation',key:K1,id:'X9',an:true}); check('Unbekannte Automation abgelehnt',!r.ok);
r=call({action:'protokoll',key:K1,id:'fs1abc'}); check('Protokoll 24 h',r.ok&&r.eintraege.length===2&&r.eintraege[0].code==='doorcontact_state');
r=call({action:'protokoll',key:K1,id:'unbekannt99'}); check('Protokoll unbekanntes Gerät abgelehnt',!r.ok);
// ---- Wächter: Heizdauer, Lüften, Gesundheit, Morgen ----
TG.updates=[{message:{chat:{id:42,type:'private',first_name:'Christopher'}}}];
call({action:'tgzugang',key:K1,token:TG.tok}); call({action:'sammelnan',key:K1}); call({action:'pushan',key:K1});
TG.gesendet=[]; delete props.HEIZDAUER_N; delete props.HEIZ_ZULETZT; delete props.LUEFTEN_N; props.FENSTER_STAND='{}'; props.GESUND_STAND='{}';
THSOLL=230; FEUCHTE=68; FENSTER=true; ctx.Date.off=60000; ctx.waechter();               // Fenster auf, heizt, feucht
ctx.Date.off=6*60000; ctx.waechter(); check('Fenster-Push nach 6 Min.',TG.gesendet.some(m=>/Fenster offen/.test(m.text)));
FEUCHTE=54; FENSTER=false; ctx.Date.off=12*60000; ctx.waechter();                        // zu, trockener
r=call({action:'statistik',key:K1});
const e0=r.lueften[r.lueften.length-1];
check('Lüft-Eintrag mit Feuchte vorher/nachher',e0&&e0.name==='Fenster WZ'&&e0.fVor===68&&e0.fNach===54&&e0.geheizt===true);
const heute=Object.keys(r.heizdauer).pop(); check('Heizdauer gezählt (Wohnzimmer > 10 Min.)',r.heizdauer[heute].Wohnzimmer>10);
const hd0=r.heizdauer[heute].Wohnzimmer; ctx.Date.off=13*60000; ctx.waechter(); r=call({action:'statistik',key:K1}); check('Extra-Lauf zählt nur Abstand (≈1 Min.)',r.heizdauer[heute].Wohnzimmer-hd0<=1.1);
TG.gesendet=[]; BATT=15; ONLINE=false; ctx.Date.off=20*60000; ctx.waechter();
check('Batterie schwach gemeldet',TG.gesendet.some(m=>/Batterie schwach: Fenster WZ/.test(m.text)));
check('Offline noch nicht gemeldet (< 30 Min.)',!TG.gesendet.some(m=>/offline/.test(m.text)));
ctx.Date.off=55*60000; ctx.waechter();
check('Offline nach 30 Min. gemeldet',TG.gesendet.some(m=>/Steckdose Flur.*offline/.test(m.text)));
const tagVon=o=>ctx.Utilities.formatDate(new Date(Date.now()+o),'Europe/Berlin','yyyy-MM-dd');
const n1=TG.gesendet.length; ctx.Date.off=60*60000; ctx.waechter();
/* Kurz vor Mitternacht landet der Test am nächsten Tag – dort ist eine neue Meldung richtig */
check('Am selben Tag nicht erneut', tagVon(55*60000)!==tagVon(60*60000) || TG.gesendet.length===n1);
// Morgen-Nachricht: Uhr auf nächsten Tag 7:02 deutscher Zeit stellen
call({action:'morgenan',key:K1});
check('Morgen an + Auslöser',props.MORGEN_AN==='1'&&ctx.ScriptApp._t.length===1);
function berlin(ms){return ctx.Utilities.formatDate(new Date(ms),'Europe/Berlin','H');}
let ziel=Date.now()+86400000; ziel-=ziel%600000; while(berlin(ziel)!=='7') ziel+=600000; ziel+=2*60000;
ctx.Date.off=ziel-Date.now()-3*3600000; ctx.waechter();                                     // 4 Uhr: noch nichts
TG.gesendet=[]; ctx.Date.off=ziel-Date.now(); ctx.waechter();
const mo=TG.gesendet.find(m=>/Guten Morgen/.test(m.text));
check('Morgen-Nachricht um 7 Uhr',!!mo); if(mo) console.log('    '+mo.text.replace(/\n/g,' | '));
TG.gesendet=[]; ctx.Date.off=ziel-Date.now()+30*60000; ctx.waechter(); check('Morgen nur einmal am Tag',!TG.gesendet.some(m=>/Guten Morgen/.test(m.text)));
r=call({action:'tgstand',key:K1}); check('TG-Stand zeigt Morgen',r.telegram.morgen===true);
call({action:'tgloeschen',key:K1}); check('Bot entfernen schaltet Morgen aus',props.MORGEN_AN==='0');
BATT=80; ONLINE=true; FEUCHTE=55; THSOLL=200; FENSTER=true; ctx.Date.off=0;
// ---- Geräte-Cache ----
for(const k of Object.keys(cache)) delete cache[k]; ctx.Date.off=0;
call({action:'geraete',key:K1}); fetches=[];
r=call({action:'geraete',key:K1}); check('Zweiter Abruf aus dem Zwischenspeicher (kein Tuya-Abruf)',r.ok&&r.zwischengespeichert&&fetches.length===0);
r=call({action:'geraete',key:K1,frisch:true}); check('frisch:true holt neu',r.ok&&!r.zwischengespeichert&&fetches.length>0);
call({action:'befehl',key:K1,id:'th1abc',code:'temp_set',wert:200}); check('Befehl verwirft Zwischenspeicher',!cache.GERAETE_STAND);
ctx.Date.off=3*60000; call({action:'geraete',key:K1}); fetches=[]; ctx.Date.off=3*60000+150000; r=call({action:'geraete',key:K1}); check('Nach 2 Min. abgelaufen',!r.zwischengespeichert);
ctx.Date.off=0;

// ---- Ausbau 3: Homeoffice, Präsenz, Frost, Verlauf 30 Tage, Heizplan ----
ctx.Date.off=0; THSOLL=200; FENSTER=false; for(const k of Object.keys(cache)) delete cache[k];
r=call({action:'abwesend',key:K1,an:true,grund:'homeoffice'}); check('Homeoffice an',r.ok&&r.abwesend.an&&r.abwesend.grund==='homeoffice'&&THSOLL===160);
r=call({action:'abwesend',key:K1,an:false}); check('Homeoffice zurück',!r.abwesend.an&&THSOLL===200&&!props.ABWESEND_GRUND);
r=call({action:'geraete',key:K1}); check('Präsenz gemeldet',r.praesenz&&r.praesenz.sensor&&r.praesenz.da&&r.praesenz.zuletzt>0);
r=call({action:'heizplan',key:K1}); check('Heizplan mit Zeit und Aktion',r.ok&&r.plan.length===2&&r.plan[0].zeiten[0].tage==='0111110'&&r.plan[0].zeiten[0].zeit==='06:30'&&r.plan[0].aktionen[0].code==='temp_set');
check('Heizplan gecacht',!!cache.TUYA_PLAN);
// Verlauf: alte Feinwerte werden zu Stundenmitteln, älter als 30 Tage fällt weg
const j=Math.floor(Date.now()/600000);
props.VERLAUF_0=JSON.stringify({Wohnzimmer:[[j-40*144,10],[Math.floor((j-10*144)/6)*6,20],[Math.floor((j-10*144)/6)*6+1,22],[j-5,21]]}); props.VERLAUF_N='1';
call({action:'sammelnan',key:K1});
r=call({action:'verlauf',key:K1}); const w=r.raeume.Wohnzimmer;
check('Verlauf: >30 Tage weg, Stundenmittel 21, Feinwert bleibt',!w.some(p=>p[1]===10)&&w.some(p=>p[1]===21&&p[0]%6===0&&p[0]<j-3*144)&&w.some(p=>p[0]===j-5));
// Niemand da: Uhr auf morgen 12 Uhr deutscher Zeit
TG.updates=[{message:{chat:{id:42,type:'private',first_name:'Christopher'}}}]; call({action:'tgzugang',key:K1,token:TG.tok}); call({action:'pushan',key:K1});
function berlinH(ms){return ctx.Utilities.formatDate(new Date(ms),'Europe/Berlin','H');}
let mittag=Date.now()+86400000; mittag-=mittag%600000; while(berlinH(mittag)!=='12') mittag+=600000;
PRAES='presence'; ctx.Date.off=mittag-Date.now()-3*3600000; ctx.waechter();          // 9 Uhr: jemand da
PRAES='none'; THSOLL=230; TG.gesendet=[]; ctx.Date.off=mittag-Date.now()-1.5*3600000; ctx.waechter();
check('Nach 1,5 Std. noch keine Meldung',!TG.gesendet.some(m=>/niemand/.test(m.text)));
ctx.Date.off=mittag-Date.now()+5*60000; ctx.waechter();
check('Nach >2 Std. ohne Präsenz + Heizung: Vorschlag',TG.gesendet.some(m=>/niemand zu Hause/.test(m.text)));
const nN=TG.gesendet.length; ctx.Date.off=mittag-Date.now()+30*60000; ctx.waechter(); check('Nur einmal je Abwesenheit',TG.gesendet.length===nN);
let nacht=mittag+86400000; while(berlinH(nacht)!=='23') nacht+=600000;
PRAES='presence'; ctx.Date.off=nacht-Date.now()-3*3600000; ctx.waechter(); PRAES='none'; TG.gesendet=[];
ctx.Date.off=nacht-Date.now()+10*60000; ctx.waechter(); check('Nachts keine Meldung',!TG.gesendet.some(m=>/niemand/.test(m.text)));
// Frost
TEMP=125; TG.gesendet=[]; ctx.Date.off=mittag-Date.now()+40*60000; ctx.waechter();
check('Frost unter 14 °C gemeldet',TG.gesendet.some(m=>/Frostgefahr: Wohnzimmer hat nur noch 12,5 °C/.test(m.text)));
const nF=TG.gesendet.length; ctx.Date.off=mittag-Date.now()+50*60000; ctx.waechter(); check('Frost nur einmal am Tag',TG.gesendet.filter(m=>/Frost/.test(m.text)).length===0||TG.gesendet.length===nF);
TEMP=212; PRAES='presence'; THSOLL=200; ctx.Date.off=0; call({action:'tgloeschen',key:K1}); call({action:'sammelnaus',key:K1});
globalThis.RAUM_FEHLER=true; delete cache.TUYA_RAEUME; delete cache.GERAETE_STAND; TTL={};
r=call({action:'geraete',key:K1,frisch:true}); check('Raumabruf fehlgeschlagen: Geräte trotzdem da, nur 10 Min. gemerkt', r.ok&&r.geraete.length===6&&TTL.TUYA_RAEUME===600);
globalThis.RAUM_FEHLER=false;
r=call({action:'tuyaloeschen',key:K1}); check('Zugang löschen',r.ok&&!props.TUYA_ID);
console.log(ok+' ok, '+bad+' Fehler');
