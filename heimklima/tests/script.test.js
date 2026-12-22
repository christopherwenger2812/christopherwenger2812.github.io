const crypto=require('crypto'), fs=require('fs'), vm=require('vm');
var LAMPE=false, AUTOS={}, AUTO_RECHT=true, LOGS_OFFEN=false, PRAES='presence', TEMP=212, THSOLL=200, FENSTER=true, BATT=80, ONLINE=true, FEUCHTE=55, AUTO_AN=true;
const SECRET='abcdefghijklmnop1234', ID='tuyaid12345678';
globalThis.TTL={};
const props={FENSTER_REGEL:'0'}, cache={};   // Fenster-Regel erst in ihrem eigenen Abschnitt an
 let fetches=[], lastCmd=null;
const sha=t=>crypto.createHash('sha256').update(t,'utf8').digest('hex');
const WETTER={temp:3.4,feuchte:88,aus:false,abrufe:0};
function wetterServer(url){
  WETTER.abrufe++;
  if(WETTER.aus) return {code:500,body:{}};
  if(url.startsWith('https://geocoding-api.open-meteo.com/')) return {code:200,body:/name=Siegen/.test(url)?{results:[{name:'Siegen',admin1:'Nordrhein-Westfalen',latitude:50.8748,longitude:8.0243}]}:{}};
  WETTER.urls=(WETTER.urls||[]).concat([url]);
  if(url.startsWith('https://archive-api.open-meteo.com/')){ const u=new URL(url), a=u.searchParams.get('start_date'), b=u.searchParams.get('end_date'), time=[], m=[];
    for(let d=new Date(a+'T12:00:00Z');d<=new Date(b+'T12:00:00Z');d=new Date(d.getTime()+86400000)){ time.push(d.toISOString().slice(0,10)); m.push(4); } return {code:200,body:{daily:{time,temperature_2m_mean:m}}}; }
  if(/past_days=/.test(url)){ const time=[], m=[]; for(let i=14;i>=0;i--){ time.push(new Date(Date.now()-i*86400000).toISOString().slice(0,10)); m.push(6); } return {code:200,body:{daily:{time,temperature_2m_mean:m}}}; }
  return {code:200,body:{current:{temperature_2m:WETTER.temp,relative_humidity_2m:WETTER.feuchte},daily:{time:['x'],temperature_2m_mean:[2.5]}}};
}
const TG={tok:'123456789:AAH'+'x'.repeat(32),gesendet:[],updates:[],kaputt:false};
function tgServer(url,opt){
  const m=url.match(/bot([^/]+)\/(\w+)$/); if(!m||m[1]!==TG.tok) return {ok:false,description:'Unauthorized'};
  if(m[2]==='getMe') return {ok:true,result:{username:'heimklima_bot'}};
  if(m[2]==='getUpdates'){ const off=opt&&opt.payload?Number(JSON.parse(opt.payload).offset||0):0; return {ok:true,result:TG.updates.filter(x=>!off||Number(x.update_id)>=off)}; }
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
    {id:'la1abc',name:'Lampe WZ',category:'dj',owner_id:'H1',status:[{code:'switch_led',value:LAMPE},{code:'bright_value_v2',value:500}]},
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
  if(u.pathname==='/v1.0/homes/H1/automations'&&opt.method.toUpperCase()==='POST'){ if(!AUTO_RECHT) return {success:false,code:1106,msg:'permission deny'}; const id='AUTO'+(Object.keys(AUTOS).length+1); AUTOS[id]=JSON.parse(body); return {success:true,result:id}; }
  if(/^\/v1.0\/homes\/H1\/automations\/AUTO\d+$/.test(u.pathname)&&opt.method.toUpperCase()==='DELETE'){ delete AUTOS[u.pathname.split('/').pop()]; return {success:true,result:true}; }
  if(u.pathname==='/v1.0/devices/fs1abc/logs'&&u.searchParams.get('codes')==='doorcontact_state') return {success:true,result:{logs:LOGS_OFFEN?[{code:'doorcontact_state',value:true,event_time:Date.now()-120000},{code:'doorcontact_state',value:false,event_time:Date.now()-60000}]:[]}};
  if(/\/v1.0\/devices\/\w+\/commands$/.test(u.pathname)){ lastCmd=JSON.parse(body); if(u.pathname.includes('la1abc')&&lastCmd.commands[0].code==='switch_led') LAMPE=lastCmd.commands[0].value; if(u.pathname.includes('th1abc')&&lastCmd.commands[0].code==='temp_set') THSOLL=lastCmd.commands[0].value; return {success:true,result:true}; }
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
    formatDate:(d,tz,f)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value])); const mi=new Intl.DateTimeFormat('en-CA',{timeZone:tz,minute:'2-digit'}).format(d).padStart(2,'0'); if(f==='HH:mm') return p.hour+':'+mi; if(f==='dd.MM. HH:mm') return p.day+'.'+p.month+'. '+p.hour+':'+mi; if(f==='u'){ const w=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'}).format(d); return String(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(w)+1); } return f==='H'?String(Number(p.hour)):`${p.year}-${p.month}-${p.day}`;},
    sleep:()=>{}, getUuid:()=>require('crypto').randomUUID(), computeDigest:(a,t)=>[...crypto.createHash('sha256').update(t,'utf8').digest()].map(b=>b>127?b-256:b),
    computeHmacSha256Signature:(t,k)=>[...crypto.createHmac('sha256',k).update(t,'utf8').digest()].map(b=>b>127?b-256:b)},
  UrlFetchApp:{fetch:(url,opt)=>{ if(/open-meteo\.com\//.test(url)){ const w=wetterServer(url); return {getContentText:()=>JSON.stringify(w.body),getResponseCode:()=>w.code}; }
    return {getContentText:()=>JSON.stringify(url.startsWith('https://api.telegram.org/')?tgServer(url,opt):tuyaServer(url,opt)),getResponseCode:()=>200}; }},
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
r=call({action:'sammelnaus',key:K1}); check('Beides aus, Chat verbunden: Auslöser bleibt für Befehle',ctx.ScriptApp._t.length===1);
r=call({action:'tgloeschen',key:K1}); check('Telegram gelöscht: kein Auslöser mehr',ctx.ScriptApp._t.length===0&&!props.TG_OFFSET);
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
// ---------- Außentemperatur ----------
TG.updates=[{update_id:400,message:{chat:{id:42,type:'private',first_name:'Christopher'}}}]; call({action:'tgzugang',key:K1,token:TG.tok}); call({action:'sammelnan',key:K1}); call({action:'pushan',key:K1});
check('Chat verbunden: alte Nachrichten übersprungen', props.TG_CHAT==='42'&&props.TG_OFFSET==='401');
ctx.Date.off=0; delete cache.WETTER; WETTER.abrufe=0;
r=call({action:'geraete',key:K1,frisch:true}); check('Außentemperatur bei den Geräten', r.aussen&&r.aussen.temp===3.4&&r.aussen.feuchte===88&&r.aussen.ort==='Freudenberg');
call({action:'geraete',key:K1,frisch:true}); check('Wetter 30 Min. zwischengespeichert', WETTER.abrufe===1&&TTL.WETTER===1800);
r=call({action:'wetterort',key:K1,ort:'Nirgendwo'}); check('Unbekannter Ort abgelehnt, alter bleibt', !r.ok&&!props.WETTER_ORT);
r=call({action:'wetterort',key:K1,ort:'Siegen'}); check('Ort Siegen übernommen', r.ok&&/^Siegen/.test(r.klima.ort)&&JSON.parse(props.WETTER_ORT).lat===50.8748);
WETTER.aus=true; delete cache.WETTER; r=call({action:'geraete',key:K1,frisch:true}); check('Wetter weg: Geräte trotzdem da', r.ok&&r.aussen===null&&r.geraete.length===6);
WETTER.aus=false; delete cache.WETTER;
r=call({action:'verlauf',key:K1}); check('Draußen im Verlauf', Array.isArray(r.raeume['Draußen']));
// ---------- Schimmel ----------
r=call({action:'schimmelgrenze',key:K1,grenze:95}); check('Grenze außerhalb abgelehnt', !r.ok);
r=call({action:'schimmelgrenze',key:K1,grenze:65}); check('Grenze 65 gesetzt', r.ok&&r.klima.grenze===65);
TG.gesendet=[]; FEUCHTE=72; FENSTER=false; delete cache.GERAETE_STAND; props.SCHIMMEL_STAND='{}';
const s0=Date.now(); ctx.Date.off=0; ctx.waechter();
ctx.Date.off=2*3600000; ctx.waechter(); check('Schimmel: nach 2 Std. noch nichts', !TG.gesendet.some(m=>/Schimmelgefahr/.test(m.text)));
r=call({action:'geraete',key:K1}); check('App: unter 3 Std. kein Schimmel-Raum', r.schimmel&&!Object.keys(r.schimmel.raeume).length);
ctx.Date.off=3*3600000+60000; ctx.waechter(); check('Schimmel: nach 3 Std. Telegram', TG.gesendet.filter(m=>/Schimmelgefahr im Wohnzimmer/.test(m.text)).length===1);
ctx.Date.off=3*3600000+10*60000; ctx.waechter(); check('Schimmel: nur einmal am Tag', TG.gesendet.filter(m=>/Schimmelgefahr/.test(m.text)).length===1);
r=call({action:'geraete',key:K1}); check('App: Schimmel-Raum mit Beginn', r.schimmel.raeume.Wohnzimmer>0);
FEUCHTE=55; ctx.Date.off=3*3600000+20*60000; ctx.waechter(); check('Feuchte unter Grenze: Stand weg', props.SCHIMMEL_STAND==='{}');
// ---------- Telegram-Befehle ----------
ctx.Date.off=0; TG.gesendet=[]; THSOLL=200; delete cache.GERAETE_STAND;
const jetztS=Math.floor(Date.now()/1000);
TG.updates=[{update_id:500,message:{chat:{id:42,type:'private'},date:jetztS,text:'/status'}},
            {update_id:501,message:{chat:{id:99,type:'private'},date:jetztS,text:'/abwesend'}},
            {update_id:502,message:{chat:{id:42,type:'private'},date:jetztS-3600,text:'/abwesend'}},
            {update_id:503,message:{chat:{id:42,type:'private'},date:jetztS,text:'/warm wohn 22,5'}}];
props.TG_OFFSET='500'; ctx.waechter();
check('Befehl /status beantwortet', TG.gesendet.some(m=>/Draußen: 3,4 °C/.test(m.text)&&/Wohnzimmer: /.test(m.text)));
check('Fremder Chat und alter Befehl ignoriert', props.ABWESEND_AN!=='1');
check('/warm wohn 22,5 → Thermostat 225', THSOLL===225&&TG.gesendet.some(m=>/Wohnzimmer: Thermostat WZ auf 22,5 °C/.test(m.text)));
check('Lesestand weitergezählt', props.TG_OFFSET==='504');
TG.gesendet=[]; ctx.waechter(); check('Kein Befehl doppelt', TG.gesendet.length===0||!TG.gesendet.some(m=>/Thermostat WZ auf/.test(m.text)));
TG.updates.push({update_id:504,message:{chat:{id:42,type:'private'},date:jetztS,text:'/warm Bad 22'}},{update_id:505,message:{chat:{id:42,type:'private'},date:jetztS,text:'/warm wohn 40'}},
                {update_id:506,message:{chat:{id:42,type:'private'},date:jetztS,text:'/szene nac'}},{update_id:507,message:{chat:{id:42,type:'private'},date:jetztS,text:'/quatsch'}});
TG.gesendet=[]; ctx.waechter();
check('/warm unbekannter Raum', TG.gesendet.some(m=>/Keinen Raum mit Heizkörper gefunden/.test(m.text)));
check('/warm außerhalb 5–30', TG.gesendet.some(m=>/zwischen 5 und 30/.test(m.text))&&THSOLL===225);
check('/szene nac → Nacht', TG.gesendet.some(m=>/Szene „Nacht“ ausgelöst/.test(m.text)));
check('Unbekannt → Hilfe', TG.gesendet.some(m=>/Das kann ich/.test(m.text)));
TG.updates.push({update_id:508,message:{chat:{id:42,type:'private'},date:jetztS,text:'/homeoffice'}});
TG.gesendet=[]; ctx.waechter(); check('/homeoffice', props.ABWESEND_AN==='1'&&props.ABWESEND_GRUND==='homeoffice'&&THSOLL===160);
TG.updates.push({update_id:509,message:{chat:{id:42,type:'private'},date:jetztS,text:'/zuhause'}});
TG.gesendet=[]; ctx.waechter(); check('/zuhause stellt zurück', props.ABWESEND_AN==='0'&&THSOLL===225);
// ---------- Gerätezustand ----------
r=call({action:'tuyaablauf',key:K1,datum:'2026-02-30x'}); check('Ungültiges Ablaufdatum abgelehnt', !r.ok);
const in10=new Date(Date.now()+10*86400000).toISOString().slice(0,10);
r=call({action:'tuyaablauf',key:K1,datum:in10}); check('Ablaufdatum gespeichert', r.ok&&props.TUYA_ABLAUF===in10);
TG.gesendet=[]; ctx.waechter(); check('Erinnerung 14 Tage vorher', TG.gesendet.filter(m=>/Tuya-Testzeitraum endet in 10 Tagen/.test(m.text)).length===1);
TG.gesendet=[]; ctx.waechter(); check('Erinnerung nur einmal je Stufe', !TG.gesendet.some(m=>/Testzeitraum/.test(m.text)));
const z0=JSON.parse(ctx.speicherLesen_ ? JSON.stringify(ctx.speicherLesen_('ZUSTAND',{})) : '{}');
ctx.speicherSchreiben_('ZUSTAND',{batt:{fs1abc:[['2026-11-01',60],['2026-11-21',40]]},off:{off1abc:[Date.now()-86400000,Date.now()-3600000]}});
r=call({action:'zustand',key:K1}); check('Batterie-Prognose (1 %/Tag → 40 Tage)', r.batterie.fs1abc.prozent===40&&r.batterie.fs1abc.tage===40);
check('Offline gezählt', r.offline.off1abc.anzahl===2&&r.ablauf===in10);
ONLINE=true; delete cache.GERAETE_STAND; props.GESUND_STAND='{}'; ctx.waechter(); ONLINE=false; delete cache.GERAETE_STAND; ctx.waechter();
r=call({action:'zustand',key:K1}); check('Neuer Offline-Wechsel kommt dazu', r.offline.off1abc.anzahl===3);
check('Batteriewert von heute eingetragen', r.batterie.fs1abc.prozent===BATT);
ONLINE=true;
// ---------- Wochenbericht ----------
r=call({action:'berichtan',key:K1}); check('Wochenbericht an', r.ok&&r.telegram.bericht===true);
const txt=ctx.wochenbericht_(Date.now()); if(process.env.ZEIGEN) console.log(txt); check('Bericht: Heizdauer und Draußen', /Wochenbericht/.test(txt)&&/(Heizdauer diese Woche|Keine Heizdauer)/.test(txt)&&/Draußen im Mittel/.test(txt));
const so=(()=>{ const d=new Date(); for(let i=0;i<8;i++){ const x=new Date(d.getTime()+i*86400000); const t=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',weekday:'short'}).format(x); if(t==='Sun') return x; } })();
const so18=new Date(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(so)+'T18:30:00+01:00').getTime();
TG.gesendet=[]; ctx.Date.off=so18-3*3600000-Date.now(); ctx.waechter(); check('Sonntag 15:30: noch kein Bericht', !TG.gesendet.some(m=>/Wochenbericht/.test(m.text)));
ctx.Date.off=so18-Date.now(); ctx.waechter(); check('Sonntag 18:30: Bericht', TG.gesendet.filter(m=>/Wochenbericht/.test(m.text)).length===1);
ctx.Date.off=so18+20*60000-Date.now(); ctx.waechter(); check('Bericht nur einmal', TG.gesendet.filter(m=>/Wochenbericht/.test(m.text)).length===1);
ctx.Date.off=0;
// ========== Runde 17.12. (2): Befehle, Boost, Urlaub, Stumm, Fenster-Automation, Nacht, Gradtage ==========
ctx.Date.off=0; delete cache.WETTER; delete cache.GERAETE_STAND;
r=call({action:'geraete',key:K1,frisch:true}); check('Tagesmittel beim Wetter', r.aussen&&r.aussen.tagesmittel===2.5);
let uid=600; const tgNeu=t=>{ TG.updates.push({update_id:uid++,message:{chat:{id:42,type:'private'},date:Math.floor(Date.now()/1000),text:t}}); };
const tgLauf=t=>{ TG.gesendet=[]; tgNeu(t); delete cache.GERAETE_STAND; ctx.waechter(); return TG.gesendet.map(m=>m.text).join('\n'); };
let a=tgLauf('/hilfe'); check('Hilfe nennt neue Befehle', /\/boost Raum Grad Minuten/.test(a)&&/\/urlaub/.test(a)&&/\/stumm/.test(a));
check('Antwort mit Knopfleiste', TG.gesendet.some(m=>m.reply_markup&&m.reply_markup.keyboard&&m.reply_markup.keyboard[0][0].text==='/status'));
LAMPE=false; a=tgLauf('/aus'); check('/aus: keine Lampe an', /keine Lampe an/.test(a));
a=tgLauf('/licht wohn an'); check('/licht wohn an', LAMPE===true&&/An: Lampe WZ/.test(a));
a=tgLauf('/aus'); check('/aus schaltet aus', LAMPE===false&&/Aus: Lampe WZ/.test(a));
a=tgLauf('/licht bad an'); check('/licht unbekannter Raum', /Keinen Raum mit Lampe/.test(a));
FENSTER=true; a=tgLauf('/fenster'); check('/fenster listet offene', /Offen:\n• Fenster WZ \(Wohnzimmer\)/.test(a)); FENSTER=false;
// Boost
THSOLL=200; a=tgLauf('/boost wohn 23 30'); check('/boost setzt 23 °C', THSOLL===230&&/für 30 Min\. auf 23 °C/.test(a)&&JSON.parse(props.BOOST).length===1);
a=tgLauf('/boost wohn 23'); check('/boost ohne Minuten: Anleitung', /So geht es: \/boost/.test(a));
a=tgLauf('/boost wohn 23 500'); check('/boost Minuten außerhalb', /zwischen 5 und 240/.test(a));
ctx.Date.off=20*60000; TG.gesendet=[]; delete cache.GERAETE_STAND; ctx.waechter(); check('Boost läuft noch', THSOLL===230);
ctx.Date.off=31*60000; TG.gesendet=[]; delete cache.GERAETE_STAND; ctx.waechter();
check('Boost vorbei: zurück auf 20', THSOLL===200&&TG.gesendet.some(m=>/Boost vorbei, wieder 20 °C/.test(m.text))&&JSON.parse(props.BOOST).length===0);
ctx.Date.off=0;
// Urlaub
const in3=new Date(Date.now()+3*86400000); const dd=String(in3.getUTCDate()).padStart(2,'0')+'.'+String(in3.getUTCMonth()+1).padStart(2,'0')+'.';
a=tgLauf('/urlaub '+dd+' 18:00'); check('/urlaub: Abwesend mit Rückkehr', props.ABWESEND_AN==='1'&&Number(props.ABWESEND_BIS)>Date.now()&&THSOLL===160&&/heizt Heimklima wieder vor/.test(a));
r=call({action:'geraete',key:K1}); check('Rückkehr im Abwesend-Stand', r.abwesend.bis===Number(props.ABWESEND_BIS)&&r.abwesend.vorheizen===2);
const bisU=Number(props.ABWESEND_BIS);
ctx.Date.off=bisU-2*3600000-5*60000-Date.now(); TG.gesendet=[]; delete cache.GERAETE_STAND; ctx.waechter(); check('Vor dem Vorheizen: noch abwesend', props.ABWESEND_AN==='1');
ctx.Date.off=bisU-2*3600000+60000-Date.now(); TG.gesendet=[]; delete cache.GERAETE_STAND; ctx.waechter();
check('2 Std. vorher: zurück und Nachricht', props.ABWESEND_AN==='0'&&THSOLL===200&&!props.ABWESEND_BIS&&TG.gesendet.some(m=>/Willkommen zurück/.test(m.text)));
ctx.Date.off=0;
r=call({action:'rueckkehr',key:K1,bis:Date.now()+86400000}); check('Rückkehr ohne Abwesend abgelehnt', !r.ok);
call({action:'abwesend',key:K1,an:true}); r=call({action:'rueckkehr',key:K1,bis:Date.now()+86400000}); check('Rückkehr aus der App', r.ok&&r.abwesend.bis>0);
r=call({action:'rueckkehr',key:K1,bis:Date.now()+90*86400000}); check('Rückkehr > 60 Tage abgelehnt', !r.ok);
call({action:'abwesend',key:K1,an:false}); check('Zuhause löscht Rückkehr', !props.ABWESEND_BIS);
// Stumm
a=tgLauf('/stumm 1h'); check('/stumm 1h', Number(props.STUMM_BIS)>Date.now()+3500000&&/pausiert bis/.test(a));
props.FENSTER_STAND='{}'; THSOLL=230; FENSTER=true; ctx.Date.off=0; delete cache.GERAETE_STAND; ctx.waechter();
ctx.Date.off=7*60000; TG.gesendet=[]; delete cache.GERAETE_STAND; ctx.waechter(); check('Stumm: keine Fenster-Warnung', !TG.gesendet.some(m=>/Fenster offen/.test(m.text)));
a=tgLauf('/laut'); check('/laut beendet die Pause und Warnung kommt', !props.STUMM_BIS&&TG.gesendet.some(m=>/Fenster offen/.test(m.text)));
FENSTER=false; THSOLL=200; ctx.Date.off=0; delete cache.GERAETE_STAND; ctx.waechter();
a=tgLauf('/geraete'); check('/geraete', /Fenster WZ: Batterie/.test(a)&&/Tuya-Testzeitraum endet/.test(a));
a=tgLauf('/bericht'); check('/bericht', /Wochenbericht/.test(a));
// Fenster-Automation
r=call({action:'fensterautos',key:K1}); check('Fenster-Automation: Raum angeboten', r.ok&&r.raeume.length===1&&r.raeume[0].raum==='Wohnzimmer'&&!r.raeume[0].an);
AUTO_RECHT=false; r=call({action:'fensterauto',key:K1,raum:'Wohnzimmer',an:true}); check('Ohne Tuya-Recht: verständlicher Hinweis', !r.ok&&/Smart Home Scene Linkage/.test(r.error)&&!props.FENSTER_AUTOS.includes('Wohnzimmer'));
AUTO_RECHT=true; THSOLL=210; delete cache.GERAETE_STAND;
r=call({action:'fensterauto',key:K1,raum:'Wohnzimmer',an:true}); const au=AUTOS.AUTO1;
check('Automation angelegt', r.ok&&r.raeume[0].an&&au&&au.conditions[0].display.code==='doorcontact_state'&&au.conditions[0].display.value===true&&au.actions[0].executor_property.temp_set===50&&au.actions[0].action_executor==='dpIssue');
check('Ausgangswert gemerkt', JSON.parse(props.SOLL_LETZT).th1abc===210);
check('Auslöser für die Rückstellung', ctx.ScriptApp._t.length===1);
FENSTER=true; THSOLL=50; delete cache.GERAETE_STAND; ctx.Date.off=60000; ctx.waechter(); check('Fenster auf (Automation hat gesenkt): nichts zurückgestellt', THSOLL===50);
FENSTER=false; delete cache.GERAETE_STAND; ctx.Date.off=6*60000; TG.gesendet=[]; ctx.waechter(); check('Fenster zu: zurück auf 21 °C', THSOLL===210&&TG.gesendet.some(m=>/Thermostat WZ wieder auf 21 °C/.test(m.text)));
// kurz gelüftet zwischen zwei Läufen
THSOLL=50; LOGS_OFFEN=true; delete cache.GERAETE_STAND; ctx.Date.off=11*60000; ctx.waechter(); check('Kurz gelüftet (Protokoll): zurückgestellt', THSOLL===210);
// gewollt auf 5 °C, kein Öffnen im Protokoll
THSOLL=50; LOGS_OFFEN=false; delete cache.GERAETE_STAND; ctx.Date.off=16*60000; ctx.waechter(); check('Ohne Öffnen: 5 °C bleibt', THSOLL===50&&JSON.parse(props.SOLL_LETZT).th1abc===50);
delete cache.GERAETE_STAND; ctx.Date.off=21*60000; ctx.waechter(); check('Danach kein weiteres Zurückstellen', THSOLL===50);
r=call({action:'fensterauto',key:K1,raum:'Wohnzimmer',an:false}); check('Automation entfernt', r.ok&&!r.raeume[0].an&&!AUTOS.AUTO1&&props.FENSTER_AUTOS==='{}');
THSOLL=200; ctx.Date.off=0;
// Nachtheizung
const heute0=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(new Date());
const um23=new Date(heute0+'T23:10:00+01:00').getTime();
THSOLL=240; props.HEIZ_ZULETZT=String(um23-5*60000); ctx.Date.off=um23-Date.now(); delete cache.GERAETE_STAND; ctx.waechter();
r=call({action:'statistik',key:K1}); check('Nachtheizung gezählt', r.heiznacht&&r.heiznacht[heute0]&&r.heiznacht[heute0].Wohnzimmer>0);
THSOLL=200; ctx.Date.off=0;
// Gradtage
WETTER.urls=[]; const v30=new Date(Date.now()-30*86400000).toISOString().slice(0,10), g1=new Date(Date.now()-86400000).toISOString().slice(0,10);
r=call({action:'gradtage',key:K1,von:v30,bis:g1}); check('Gradtage aus Archiv und Vorhersage', r.ok&&Object.keys(r.tage).length>=29&&Object.values(r.tage).some(x=>x===4)&&Object.values(r.tage).some(x=>x===6));
check('Zwei Abrufe (Archiv + jüngste Tage)', WETTER.urls.filter(u=>/archive|past_days/.test(u)).length===2);
WETTER.urls=[]; r=call({action:'gradtage',key:K1,von:v30,bis:g1}); check('Zweites Mal aus dem Speicher', WETTER.urls.length===0&&Object.keys(r.tage).length>=29);
r=call({action:'gradtage',key:K1,von:'x',bis:g1}); check('Ungültiger Zeitraum abgelehnt', !r.ok);
// ========== 22.12.: Fenster-Regel und Ruhezeit „niemand da“ ==========
ctx.Date.off=0; THSOLL=200; FENSTER=false; props.REGEL_STAND='{}'; props.REGEL_GUELTIG='{}'; props.FENSTER_AUTOS='{}'; delete props.STUMM_BIS;
r=call({action:'fensterregel',key:K1,an:true}); check('Fenster-Regel an', r.ok&&r.regel===true&&props.FENSTER_REGEL==='1');
delete cache.GERAETE_STAND; ctx.waechter(); check('Fenster zu: nichts geändert', THSOLL===200);
// Fenster auf, Tuya-Automation hat schon 5 °C gesetzt: Heimklima tut nichts
FENSTER=true; THSOLL=50; delete cache.GERAETE_STAND; ctx.Date.off=5*60000; TG.gesendet=[]; ctx.waechter(); check('Offen, schon 5 °C: nichts', THSOLL===50&&!TG.gesendet.some(m=>/jetzt 5 °C/.test(m.text)));
// 8:00-Automation setzt 17 °C, Fenster noch offen: beim nächsten Lauf zurück auf 5 °C
THSOLL=170; delete cache.GERAETE_STAND; ctx.Date.off=10*60000; TG.gesendet=[]; ctx.waechter();
check('Zeit-Automation überschreibt: wieder 5 °C', THSOLL===50&&TG.gesendet.some(m=>/Fenster offen im Wohnzimmer: Thermostat WZ stand auf 17 °C, jetzt 5 °C/.test(m.text)));
check('Keine zusätzliche „Heizung läuft“-Warnung', !TG.gesendet.some(m=>/Die Heizung läuft dort/.test(m.text)));
// Fenster zu, eigene „Fenster zu“-Automation setzt 17 °C: Heimklima lässt das
FENSTER=false; THSOLL=170; delete cache.GERAETE_STAND; ctx.Date.off=15*60000; TG.gesendet=[]; ctx.waechter(); check('Fenster zu, Tuya setzt den Wert: Heimklima lässt ihn', THSOLL===170&&!TG.gesendet.some(m=>/wieder auf/.test(m.text)));
// Ohne „Fenster zu“-Automation: steht noch auf 5 °C → neuester Wert (17) zurück
FENSTER=true; THSOLL=200; delete cache.GERAETE_STAND; ctx.Date.off=20*60000; ctx.waechter(); check('Wieder offen, 20 °C → 5 °C', THSOLL===50);
FENSTER=true; THSOLL=170; delete cache.GERAETE_STAND; ctx.Date.off=25*60000; ctx.waechter(); check('Während offen 17 °C gesetzt → 5 °C', THSOLL===50);
FENSTER=false; delete cache.GERAETE_STAND; ctx.Date.off=30*60000; TG.gesendet=[]; ctx.waechter(); check('Zu ohne Tuya-Automation: neuester Wert 17 °C', THSOLL===170&&TG.gesendet.some(m=>/Fenster zu im Wohnzimmer: Thermostat WZ wieder auf 17 °C/.test(m.text)));
// Selbst auf 5 °C gestellt bei geschlossenem Fenster: bleibt
THSOLL=50; delete cache.GERAETE_STAND; ctx.Date.off=35*60000; ctx.waechter(); check('Gewollt 5 °C bei geschlossenem Fenster bleibt', THSOLL===50);
// Regel aus: kein Eingriff
r=call({action:'fensterregel',key:K1,an:false}); FENSTER=true; THSOLL=200; delete cache.GERAETE_STAND; ctx.Date.off=40*60000; ctx.waechter(); check('Regel aus: kein Eingriff', THSOLL===200&&r.regel===false);
FENSTER=false; THSOLL=200; ctx.Date.off=0;
// Ruhezeit „niemand da“ bis 8 Uhr
const um0730=new Date(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(new Date())+'T07:30:00+01:00').getTime();
PRAES='none'; props.PRAESENZ_ZULETZT=String(um0730-4*3600000); delete props.NIEMAND_GEMELDET; THSOLL=240;
TG.gesendet=[]; ctx.Date.off=um0730-Date.now(); delete cache.GERAETE_STAND; ctx.waechter(); check('7:30 Uhr: noch Ruhezeit, keine „niemand da“-Meldung', !TG.gesendet.some(m=>/niemand/i.test(m.text)));
TG.gesendet=[]; ctx.Date.off=um0730+3600000-Date.now(); delete cache.GERAETE_STAND; ctx.waechter(); check('8:30 Uhr: Meldung kommt', TG.gesendet.some(m=>/niemand zu Hause/.test(m.text)));
PRAES='presence'; THSOLL=200; ctx.Date.off=0;
globalThis.RAUM_FEHLER=true; delete cache.TUYA_RAEUME; delete cache.GERAETE_STAND; TTL={};
r=call({action:'geraete',key:K1,frisch:true}); check('Raumabruf fehlgeschlagen: Geräte trotzdem da, nur 10 Min. gemerkt', r.ok&&r.geraete.length===6&&TTL.TUYA_RAEUME===600);
globalThis.RAUM_FEHLER=false;
r=call({action:'tuyaloeschen',key:K1}); check('Zugang löschen',r.ok&&!props.TUYA_ID);
console.log(ok+' ok, '+bad+' Fehler');
