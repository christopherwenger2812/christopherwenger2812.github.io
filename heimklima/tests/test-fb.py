import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, time, re, itertools
from urllib.parse import urlparse, parse_qs, unquote
from playwright.async_api import async_playwright
exec(open('test-app2.py').read().split('\nasync def einrichten')[0])   # geraete(), S, route (Script-Nachbau)
URL='https://script.google.com/macros/s/AKfyTEST_123/exec'
FB={'users':{},'docs':{},'n':itertools.count(1),'tok':{}}
def fbres(status,obj): return dict(status=status,content_type='application/json',body=json.dumps(obj),headers={'Access-Control-Allow-Origin':'*'})
async def fbroute(r):
    u=urlparse(r.request.url); q=parse_qs(u.query); m=r.request.method
    if m=='OPTIONS': return await r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'})
    if u.netloc=='identitytoolkit.googleapis.com':
        b=json.loads(r.request.post_data); e=b['email']
        if u.path.endswith('signUp'):
            if e in FB['users']: return await r.fulfill(**fbres(400,{'error':{'message':'EMAIL_EXISTS'}}))
            FB['users'][e]={'pw':b['password'],'uid':'uid%d'%next(FB['n'])}
        usr=FB['users'].get(e)
        if not usr: return await r.fulfill(**fbres(400,{'error':{'message':'EMAIL_NOT_FOUND'}}))
        if usr['pw']!=b['password']: return await r.fulfill(**fbres(400,{'error':{'message':'INVALID_LOGIN_CREDENTIALS'}}))
        t='tok-'+usr['uid']; FB['tok'][t]=usr['uid']
        return await r.fulfill(**fbres(200,{'localId':usr['uid'],'idToken':t,'refreshToken':'ref-'+usr['uid'],'expiresIn':'3600'}))
    if u.netloc=='securetoken.googleapis.com':
        rt=parse_qs(r.request.post_data)['refresh_token'][0]; uid=rt[4:]; t='tok-'+uid; FB['tok'][t]=uid
        return await r.fulfill(**fbres(200,{'id_token':t,'refresh_token':rt,'expires_in':'3600','user_id':uid}))
    if u.netloc=='firestore.googleapis.com':
        auth=r.request.headers.get('authorization','')[7:]; uid=FB['tok'].get(auth)
        mm=re.search(r'/documents/nutzer/([^/]+)/heimklima/([a-z]+)$',unquote(u.path))
        if not uid or not mm or mm.group(1)!=uid: return await r.fulfill(**fbres(403,{'error':{'code':403,'status':'PERMISSION_DENIED','message':'Missing or insufficient permissions.'}}))
        key=(uid,mm.group(2)); doc=FB['docs'].get(key)
        if m=='GET':
            if not doc: return await r.fulfill(**fbres(404,{'error':{'code':404,'status':'NOT_FOUND','message':'Document "x" not found.'}}))
            return await r.fulfill(**fbres(200,{'fields':doc['fields'],'updateTime':doc['t']}))
        if m=='PATCH':
            if 'currentDocument.exists' in q and doc: return await r.fulfill(**fbres(409,{'error':{'code':409,'status':'ALREADY_EXISTS','message':'exists'}}))
            if 'currentDocument.updateTime' in q and (not doc or doc['t']!=q['currentDocument.updateTime'][0]): return await r.fulfill(**fbres(400,{'error':{'code':400,'status':'FAILED_PRECONDITION','message':'precondition'}}))
            t='2026-12-07T13:%02d:00.%06dZ'%(next(FB['n'])%60,next(FB['n'])); FB['docs'][key]={'fields':json.loads(r.request.post_data)['fields'],'t':t}
            return await r.fulfill(**fbres(200,{'updateTime':t}))
    await r.fulfill(status=500)
_alt_route=route
async def route2(r):
    b=json.loads(r.request.post_data or '{}')
    if b.get('action')=='verlauf':
        j=int(time.time()*1000//600000)
        return await r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},
          body=json.dumps({'ok':True,'raeume':{'Wohn-Esszimmer':[[j-30,19.5],[j-29,19.6]],'Schlafzimmer':[[j-30,17.1]]},'sammeln':{'an':True,'zuletzt':int(time.time()*1000),'fehler':''}}))
    return await _alt_route(r)
import hashlib, base64
def anmeldewert(pw,mail): return hashlib.pbkdf2_hmac('sha256',pw.encode(),('alltag-anmeldung|'+mail.strip().lower()).encode(),250000).hex()
def tagwerkKey(pw,uid): return base64.b64encode(hashlib.pbkdf2_hmac('sha256',pw.encode(),('alltag-schluessel-2|'+uid).encode(),250000)).decode()
# Konto gibt es schon (in Tagwerk angelegt) – Heimklima registriert nicht mehr selbst
FB['users']['c@example.de']={'pw':anmeldewert('firebase-pass-123','c@example.de'),'uid':'uidTagwerkKonto00000000001x'}
def ok(n,c): print(('OK   ' if c else 'FEHLER ')+n)
async def geraet(br, csp_aus):
    ctx=await br.new_context(viewport={'width':390,'height':844},bypass_csp=csp_aus); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    await pg.route('https://script.google.com/**',route2)
    for h in ['identitytoolkit','securetoken','firestore']: await pg.route(f'https://{h}.googleapis.com/**',fbroute)
    return ctx,pg,errs
async def fbForm(pg,neu,pw='firebase-pass-123'):
    if not await pg.locator('#fbForm').is_visible(): await pg.click('#fbAus summary')
    await pg.fill('#fbPid','alltag-test'); await pg.fill('#fbKey','AIza'+'x'*35); await pg.fill('#fbMail','c@example.de'); await pg.fill('#fbPass',pw)
    await pg.click('#btnFbAn')
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        # Gerät A: Script einrichten, Seite anlegen, dann Firebase registrieren
        A,pa,ea=await geraet(br,True)
        await pa.goto('http://localhost:8765/heimklima/'); await pa.fill('#inUrl',URL); await pa.fill('#inPass','geheim12345'); await pa.click('#btnVerb')
        await pa.wait_for_selector('#fertigKarte:not([hidden])')
        await pa.wait_for_timeout(800); ok('Sammeln-Karte zeigt Stand', 'Eingeschaltet' in (await pa.text_content('#sammelnStand') or '')); await pa.screenshot(path='bilder/i-einstellungen.png',full_page=True)
        await pa.click('#btnFertig'); await pa.wait_for_selector('.raum')
        await neue_seite(pa,'Wohnzimmer')
        await pa.click('.kachel.neu'); await pa.click('#dkListe button:has-text("Stehlampe")'); await pa.click('#btnBearbFertig'); await pa.wait_for_timeout(1500)
        await einst(pa,'abgleich'); await fbForm(pa,True); await pa.wait_for_selector('#mFb.ok',timeout=20000)
        print('   ',await pa.text_content('#fbStatus'))
        docs=[k[1] for k in FB['docs']]; ok('Firestore hat einst, dash, verlauf', sorted(docs)==['dash','einst','verlauf'])
        roh=json.dumps(list(FB['docs'].values())); key=json.loads(await pa.evaluate("localStorage.getItem('heimklima_cfg')"))['key']
        ok('Nur verschlüsselt (kein Klartext)', 'Wohnzimmer' not in roh and key not in roh and 'script.google' not in roh)
        ok('Firebase kennt das Passwort nicht', 'firebase-pass-123' not in json.dumps(FB['users']))
        ok('Im Konto von Tagwerk abgelegt', all(k[0]=='uidTagwerkKonto00000000001x' for k in FB['docs']))
        vl=json.loads(await pa.evaluate("localStorage.getItem('heimklima_verlauf')") or '{}')
        ok('Script-Verlauf übernommen', 'Schlafzimmer' in vl)
        # Gerät B: frisch, MIT CSP, nur Firebase-Anmeldung
        B,pb,eb=await geraet(br,False)
        await pb.goto('http://localhost:8765/heimklima/'); await pb.wait_for_selector('#einrichtung:not([hidden])')
        await fbForm(pb,False,'falsches-pass-99'); await pb.wait_for_selector('#mFb.fehler'); ok('Falsches Passwort abgelehnt', 'stimmt nicht' in await pb.text_content('#mFb'))
        await fbForm(pb,False); await pb.wait_for_selector('#ansicht:not([hidden]) .raum',timeout=20000)
        ok('B: direkt bei den Räumen', await pb.is_visible('#unten'))
        await nav(pb,'seiten'); await pb.wait_for_selector('.reiter:has-text("Wohnzimmer")',timeout=10000)
        # B fügt Kachel hinzu -> A bekommt sie
        await pb.click('.reiter:has-text("Wohnzimmer")'); await pb.click('#btnBearb'); await pb.click('.kachel.neu'); await pb.click('#dkListe button:has-text("Thermostat WZ")'); await pb.click('#btnBearbFertig'); await pb.wait_for_timeout(2000)
        await pa.click('#btnFbJetzt'); await pa.wait_for_timeout(1500); await nav(pa,'seiten'); await pa.click('.reiter:has-text("Wohnzimmer")')
        n=await pa.locator('#raster .kachel[data-id]').count(); ok('A sieht Kachel von B (2 Kacheln)', n==2)
        # Konflikt: A ändert, B hat vorher geändert -> A übernimmt B
        await pb.click('#btnBearb'); await pb.locator('#raster .kachel[data-id]').nth(0).locator('.wz').nth(2).click(); await pb.wait_for_timeout(2000)  # B entfernt Kachel
        await pa.click('#btnBearb'); await pa.click('.kachel.neu'); await pa.click('#dkArten [data-art=szene]'); await pa.click('#dkListe button:has-text("Nacht")'); await pa.wait_for_timeout(2500)
        n=await pa.locator('#raster .kachel[data-id]').count(); ok('Konflikt: A übernimmt Fassung von B (1 Kachel)', n==1)
        # Gerät C: Tagwerk ist dort angemeldet -> ohne Passwort verbinden, liest dieselben Daten
        C,pc,ec=await geraet(br,False)
        await pc.goto('http://localhost:8765/heimklima/')
        await pc.evaluate("v=>localStorage.setItem('organizer_fbcfg',v)", json.dumps({'on':True,'v':2,'apiKey':'AIza'+'x'*35,'projectId':'alltag-test','email':'c@example.de','uid':'uidTagwerkKonto00000000001x','refresh':'ref-uidTagwerkKonto00000000001x','keyB64':tagwerkKey('firebase-pass-123','uidTagwerkKonto00000000001x')}))
        await pc.reload(); await pc.wait_for_selector('#einrichtung:not([hidden])')
        (await pc.click('[data-auf=fbKarte]')) if await pc.is_visible('[data-auf=fbKarte]') else None
        ok('C: Knopf „Mit Tagwerk verbinden“ sichtbar', await pc.is_visible('#btnFbTagwerk'))
        ok('C: Projekt aus Tagwerk vorbelegt', await pc.input_value('#fbPid')=='alltag-test')
        await pc.screenshot(path='bilder/i-fb-tagwerk.png',full_page=True)
        await pc.click('#btnFbTagwerk'); await pc.wait_for_selector('#ansicht:not([hidden]) .raum',timeout=20000)
        await nav(pc,'seiten'); await pc.wait_for_timeout(300)
        ok('C: über Tagwerk verbunden, Seite von A da', await pc.locator('.reiter:has-text("Wohnzimmer")').count()==1)
        ok('C: Tagwerk-Speicher unverändert', json.loads(await pc.evaluate("localStorage.getItem('organizer_fbcfg')"))['refresh']=='ref-uidTagwerkKonto00000000001x')
        # Gerät D: alte Anmeldung im eigenen Heimklima-Projekt -> Umzugshinweis
        D,pd,ed=await geraet(br,False)
        await pd.goto('http://localhost:8765/heimklima/')
        await pd.evaluate("localStorage.setItem('heimklima_fb', JSON.stringify({projectId:'heimklima-alt',apiKey:'AIza'+'y'.repeat(35),email:'c@example.de',uid:'altUid123',refresh:'r'.repeat(40),keyB64:'A'.repeat(43)+'='}))")
        await pd.reload(); await pd.wait_for_selector('#einrichtung:not([hidden])'); (await pd.click('[data-auf=fbKarte]')) if await pd.is_visible('[data-auf=fbKarte]') else None
        ok('D: Umzugshinweis sichtbar', await pd.is_visible('#fbUmzug'))
        ok('D: altes Projekt nicht vorbelegt', await pd.input_value('#fbPid')=='')
        await pd.screenshot(path='bilder/i-fb-umzug.png',full_page=True)
        # Abgelehnter Schlüssel wird nicht zurückgeholt
        S['key']='anders'
        await pb.reload(); await pb.wait_for_selector('#einrichtung:not([hidden])'); await pb.wait_for_timeout(500)
        await pb.reload(); await pb.wait_for_selector('#einrichtung:not([hidden])',timeout=10000)
        ok('Abgelehnter Schlüssel kommt nicht zurück (bleibt in Einrichtung)', await pb.is_visible('#s2'))
        print('Fehler A:',ea); print('Fehler B:',eb); print('Fehler C:',ec); print('Fehler D:',ed)
        await br.close()
asyncio.run(main())
