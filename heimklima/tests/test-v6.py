import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, time
exec(open('test-ausbau.py').read().split('\nasync def main')[0])
def geraete6():
    g=geraete3()
    g[0]['status']=[x for x in g[0]['status'] if x['code']!='temp_set']+[{'code':'temp_set','value':180}]
    g.append({'id':'th3','name':'Heizkörper Esstisch','kat':'wkf','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'temp_current','value':200},{'code':'temp_set','value':50},{'code':'mode','value':'manual'}],'skalen':g[0]['skalen']})
    g.append({'id':'la2','name':'Lampe Küche','kat':'dj','online':True,'raum':'Küche','status':[{'code':'switch_led','value':True},{'code':'bright_value_v2','value':800}],'skalen':g[3]['skalen']})
    g.append({'id':'th4','name':'Heizkörper Flur','kat':'wkf','online':True,'raum':'Flur','status':[{'code':'temp_current','value':160},{'code':'temp_set','value':50}],'skalen':{'temp_set':{'scale':1,'schreib':True,'typ':'Integer'},'temp_current':{'scale':1}}})
    return g
V={'befehle':[],'dash':None,'stand':'','oob':[]}
STAT['lueften'].append({'id':'fs9','name':'Fenster Schlafzimmer','raum':'Schlafzimmer','von':J-5*3600000,'bis':J-4.9*3600000,'geheizt':False,'fVor':None,'fNach':None})
async def route6(r):
    b=json.loads(r.request.post_data or '{}'); a=b.get('action')
    def antw(o): return r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(o))
    if a=='geraete': return await antw({'ok':True,'szenen':[{'id':'S1','name':'Nacht'}],'geraete':geraete6(),'abwesend':{'an':False,'seit':0,'anzahl':0,'grad':16}})
    if a=='befehl':
        V['befehle'].append((b['id'],b['code'],b['wert']))
        if b['id']=='la2': return await antw({'ok':False,'error':'Tuya: Your controllable device pool quota is insufficient. (POST /v1.0/devices/la2/commands)'})
        return await antw({'ok':True})
    if a=='dashlesen': return await antw({'ok':True,'dash':V['dash'],'stand':V['stand']})
    if a=='dashspeichern':
        if b.get('basis','')!=V['stand']: return await antw({'ok':False,'konflikt':True,'dash':V['dash'],'stand':V['stand'],'error':'x'})
        V['dash']=json.loads(b['dash']); V['stand']=str(time.time()); return await antw({'ok':True,'stand':V['stand']})
    return await route4(r)
async def fbroute6(r):
    u=urlparse(r.request.url)
    if u.netloc=='identitytoolkit.googleapis.com' and u.path.endswith('sendOobCode'):
        b=json.loads(r.request.post_data); V['oob'].append(b); return await r.fulfill(**fbres(200,{'email':b['email']}))
    if u.netloc=='identitytoolkit.googleapis.com' and u.path.endswith('resetPassword'):
        b=json.loads(r.request.post_data)
        if b.get('oobCode')!='CODE1234567890': return await r.fulfill(**fbres(400,{'error':{'message':'INVALID_OOB_CODE'}}))
        if 'newPassword' in b: FB['users']['c@example.de']['pw']=b['newPassword']; V['neuesPw']=True
        return await r.fulfill(**fbres(200,{'email':'c@example.de','requestType':'PASSWORD_RESET'}))
    return await fbroute(r)
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        for scheme in ['light','dark']:
            ctx=await br.new_context(viewport={'width':390,'height':844},color_scheme=scheme,device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
            await pg.route('https://script.google.com/**',route6)
            for hh in ['identitytoolkit','securetoken','firestore']: await pg.route(f'https://{hh}.googleapis.com/**',fbroute6)
            S['key']=None; V.update(befehle=[],dash=None,stand=''); FB['users'].clear(); FB['docs'].clear()
            await pg.goto('http://localhost:8765/heimklima/'); await pg.fill('#inUrl',URL); await pg.fill('#inPass','geheim12345'); await pg.click('#btnVerb')
            await pg.wait_for_selector('#fertigKarte:not([hidden])')
            # Einstellungen als Liste; nach der ersten Einrichtung bleibt „Zu den Räumen“
            ok('Einstellungen als Liste mit Gruppen', await pg.locator('.einst-gruppe').count()>=2 and await pg.is_hidden('#s1') and await pg.is_hidden('#fbKarte'))
            ok('Zeile Abgleich: nicht verbunden', 'Nicht verbunden' in await pg.text_content('[data-einst=abgleich]'))
            ok('Zu den Räumen sichtbar', await pg.is_visible('#btnFertig'))
            await pg.screenshot(path=f'bilder/m-einst-{scheme}.png',full_page=True)
            await pg.click('#btnFertig'); await pg.wait_for_selector('.raum')
            await pg.wait_for_timeout(600)
            # Räume als Kacheln, Steuerung erst im Blatt
            ok('Räume als Kacheln ohne Regler', await pg.locator('#raeume .raum').count()==5 and await pg.locator('button[aria-label$="wärmer"]').count()==0)
            ok('Tastatur/Bildschirmleser: Kachel mit Beschriftung', 'Wohn-Esszimmer' in (await pg.locator('#raeume .raum').filter(has_text='Wohn-Esszimmer').first.get_attribute('aria-label')))
            # (10) Spanne, (8) Frostschutz-Raum
            wz=pg.locator('#raeume .raum').filter(has_text='Wohn-Esszimmer').first
            ok('Soll-Spanne 5,0–18,0', '5,0–18,0' in await wz.locator('.fuss').text_content())
            ok('Flur: Heizung aus (Frostschutz)', 'Frostschutz' in await pg.locator('#raeume .raum').filter(has_text='Flur').first.text_content())
            # (5) Alle Lampen aus im Blatt (Küche-Lampe, Kontingent)
            ok('Kachel zeigt Lampen an', await pg.locator('#raeume .raum').filter(has_text='Küche').first.locator('.lampen-an').count()==1)
            await raum_auf(pg,'Küche')
            await pg.click('#blattInhalt button:has-text("Alle Lampen aus")'); await pg.wait_for_timeout(500)
            ok('(2) Kontingent: Befehl versucht, Gerät auf nur anzeigen', ('la2','switch_led',False) in V['befehle'])
            toast_txt=await pg.text_content('#toast'); ok('(2) deutsche Meldung', 'Gerätekontingent' in toast_txt and 'quota' not in toast_txt)
            await pg.wait_for_timeout(1600); ok('(2) im Dashboard-Dokument gespeichert', V['dash'] and 'la2' in V['dash'].get('ohne',[]))
            ok('(2) Schalter gesperrt + Hinweis', await pg.locator('button[aria-label^="Lampe Küche"]').first.is_disabled() and 'nur anzeigen' in await pg.text_content('#blattInhalt'))
            await raum_auf(pg,'Wohn-Esszimmer')
            # (1) Lampe: Regler erst nach Antippen
            ok('(1) Kein Regler vor Antippen', await pg.locator('input[aria-label="Helligkeit Stehlampe"]').count()==0)
            await pg.click('button[aria-label="Helligkeit Stehlampe einstellen"]'); ok('(1) Regler nach Antippen', await pg.locator('input[aria-label="Helligkeit Stehlampe"]').count()==1)
            # (6) Im Blatt stehen die Modi gleich als Knöpfe da
            ok('(6) Modi im Blatt direkt', await pg.locator('#blattInhalt .chip:has-text("Auto")').count()>=1)
            # (8) Frostschutz am Heizkörper
            ok('(8) Frostschutz-Hinweis', await pg.locator('#blattInhalt .frost').count()>=1)
            await pg.screenshot(path=f'bilder/n-blatt-{scheme}.png')
            await blatt_zu(pg); await pg.screenshot(path=f'bilder/n-raeume-{scheme}.png',full_page=True)
            # (11)/(12) Statistik
            await nav(pg,'statistik'); await pg.wait_for_selector('#gesundListe .luft')
            g=await pg.text_content('#gesundListe'); ok('(11) Probleme oben, Rest zugeklappt', 'bald wechseln' in g and await pg.locator('#gesundListe details').count()<=1)
            l=await pg.text_content('#luftListe'); ok('(12) kein doppelter Raum', 'Fenster Schlafzimmer (Schlafzimmer)' not in l and 'Fenster Schlafzimmer' in l)
            # (9) Kachel Heizkörper mit „Soll“
            await neue_seite(pg,'Test')
            await pg.click('.kachel.neu'); await pg.click('#dkListe button:has-text("Thermostat WZ")'); await pg.click('#btnBearbFertig')
            t=await pg.locator('#raster .kachel').first.text_content(); ok('(9) Kachel beschriftet', 'Soll' in t and 'Ist im Raum' in t)
            # (2) Steuerbare Geräte: wieder einschalten
            await einst(pg,'steuer'); await pg.wait_for_selector('#steuerKarte.seite-an')
            sw=pg.locator('button[aria-label="Steuern Lampe Küche"]'); ok('(2) Liste zeigt aus', await sw.get_attribute('aria-checked')=='false')
            await sw.click(); ok('(2) wieder steuerbar', await sw.get_attribute('aria-checked')=='true')
            # Passwort in Tagwerk geändert: alte Daten unlesbar, Heimklima lädt neu hoch
            FB['users']['c@example.de']={'pw':anmeldewert('altes-passwort-1','c@example.de'),'uid':'uidTagwerkKonto00000000002'+scheme[0]}
            await pg.click('#btnEinstZurueck'); await pg.click('[data-einst=abgleich]')
            await fbForm(pg,False,'altes-passwort-1'); await pg.wait_for_selector('#mFb.ok',timeout=20000)
            alt=json.dumps(list(FB['docs'].values()))
            ok('Kein Passwort-vergessen-Dialog mehr, Link zu Tagwerk', await pg.locator('#dlgReset').count()==0 and await pg.get_attribute('#lnkFbVergessen','href')=='../alltag/')
            FB['users']['c@example.de']['pw']=anmeldewert('neues-passwort-2','c@example.de')
            await pg.click('#btnFbAb'); await pg.click('#dfJa'); await pg.wait_for_timeout(300)
            await fbForm(pg,False,'neues-passwort-2')
            await pg.wait_for_selector('#btnFbNeuHoch:not([hidden])',timeout=20000)
            ok('Neues Passwort, alte Daten unlesbar erkannt', 'nicht entschlüsseln' in (await pg.text_content('#mFb') + await pg.text_content('#fbStatus')))
            await pg.click('#btnFbNeuHoch'); await pg.click('#dfJa'); await pg.wait_for_selector('#mFb.ok',timeout=20000)
            ok('Neu hochgeladen (Daten ersetzt)', json.dumps(list(FB['docs'].values()))!=alt)
            await pg.click('#btnFbJetzt'); await pg.wait_for_timeout(1500); ok('Abgleich danach ohne Fehler', 'Abgeglichen' in await pg.text_content('#mFb'))
            await pg.screenshot(path=f'bilder/o-fb-{scheme}.png',full_page=True)
            print(scheme,'Fehler:',errs); await ctx.close()
        await br.close()
asyncio.run(main())
