import os; os.makedirs('bilder', exist_ok=True)
# Außentemperatur, Lüft-Empfehlung, Schimmel, Wetter-Einstellungen, Telegram-Bericht und -Befehle,
# Tuya-Ablaufdatum, Gerätezustand und Grundriss
import asyncio, json, time
from playwright.async_api import async_playwright
exec(open('test-app2.py').read().split('\nasync def main')[0])

K={'ort':'Freudenberg','grenze':65,'aussen':{'temp':3.4,'feuchte':88,'zeit':0,'ort':'Freudenberg'},'feuchteWZ':55,'schimmel':{},'ablauf':'','bericht':False,'aufrufe':[]}
def geraete8():
    l=geraete()
    for g in l:
        if g['id']=='se1': g['status']=[{'code':'va_temperature','value':212},{'code':'va_humidity','value':K['feuchteWZ']}]
        if g['id']=='fs1': g['status']=[{'code':'doorcontact_state','value':False},{'code':'battery_percentage','value':35}]
    return l
async def route8(r):
    b=json.loads(r.request.post_data or '{}'); a=b.get('action'); K['aufrufe'].append(a)
    if b.get('key')!=S['key'] and S['key'] is not None: return await route(r)
    res=None
    if a=='stat': res={'ok':True,'version':'2026.12.22-1','tuya':{'hinterlegt':True,'idEnde':'5678','region':'eu'}}
    elif a=='geraete': res={'ok':True,'szenen':[{'id':'S1','name':'Nacht'}],'geraete':geraete8(),'aussen':K['aussen'],'schimmel':{'grenze':K['grenze'],'raeume':K['schimmel']}}
    elif a=='klima': res={'ok':True,'klima':{'ort':K['ort'],'grenze':K['grenze'],'aussen':K['aussen']}}
    elif a=='wetterort':
        if b['ort']=='Siegen': K['ort']='Siegen (Nordrhein-Westfalen)'; res={'ok':True,'klima':{'ort':K['ort'],'grenze':K['grenze'],'aussen':K['aussen']}}
        else: res={'ok':False,'error':'Diesen Ort kennt die Wettersuche nicht.'}
    elif a=='schimmelgrenze': K['grenze']=b['grenze']; res={'ok':True,'klima':{'ort':K['ort'],'grenze':K['grenze'],'aussen':K['aussen']}}
    elif a=='zustand': res={'ok':True,'batterie':{'fs1':{'prozent':35,'tage':20}},'offline':{'th2':{'anzahl':4,'zuletzt':int(time.time()*1000)}},'ablauf':K['ablauf']}
    elif a=='tuyaablauf': K['ablauf']=b['datum']; res={'ok':True,'ablauf':b['datum']}
    elif a=='statistik': res={'ok':True,'heute':'','heizdauer':{},'lueften':[]}
    elif a=='tgstand': res={'ok':True,'telegram':{'hinterlegt':True,'bot':'heim_bot','chat':True,'chatName':'Christopher','an':True,'zuletzt':0,'fehler':'','morgen':False,'bericht':K['bericht'],'berichtFehler':''}}
    elif a in ('berichtan','berichtaus'): K['bericht']=a=='berichtan'; res={'ok':True,'telegram':{'hinterlegt':True,'bot':'heim_bot','chat':True,'chatName':'Christopher','an':True,'morgen':False,'bericht':K['bericht']}}
    elif a=='berichtjetzt': res={'ok':True}
    elif a=='sammelnstand' or a=='verlauf': res={'ok':True,'raeume':{},'sammeln':{'an':True,'zuletzt':0,'fehler':''}}
    elif a=='automationen': res={'ok':True,'automationen':[]}
    elif a=='heizplan': res={'ok':True,'plan':[]}
    if res is None: return await route(r)
    await r.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'Access-Control-Allow-Origin':'*'})

async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        for scheme in ['light','dark']:
            ctx=await br.new_context(viewport={'width':390,'height':844},color_scheme=scheme,device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
            S.update(key=None,dash=None,stand=''); K.update(ort='Freudenberg',grenze=65,feuchteWZ=55,schimmel={},ablauf='',bericht=False,aufrufe=[])
            await pg.route('https://script.google.com/**',route8); await einrichten(pg); await pg.wait_for_timeout(500)
            # Außentemperatur im Kopf
            ok('Kopf: 3,4° draußen', await pg.text_content('#aussen')=='3,4° draußen' and 'Freudenberg' in await pg.get_attribute('#aussen','title'))
            # Lüft-Empfehlung: drinnen 21,2 °C / 66 %, draußen 3,4 °C / 88 % → draußen viel trockener
            K['feuchteWZ']=66; await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            hin=await pg.text_content('#hinweisListe')
            ok('Lüft-Empfehlung: lohnt sich, mit g je m³', 'Jetzt lüften lohnt sich' in hin and 'g je m³' in hin)
            # Warm und feucht draußen → lohnt nicht
            K['aussen']={'temp':24.0,'feuchte':80,'zeit':0,'ort':'Freudenberg'}; await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            ok('Lüft-Empfehlung: bringt wenig', 'Lüften bringt gerade wenig' in await pg.text_content('#hinweisListe'))
            # Schimmel
            K['schimmel']={'Wohn-Esszimmer':int(time.time()*1000)-4*3600000}; await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            hin=await pg.text_content('#hinweisListe')
            ok('Schimmel-Hinweis mit Dauer und Grenze', 'Schimmelgefahr im Wohn-Esszimmer: seit 4 Stunden über 65 %' in hin and 'Lüften bringt' not in hin)
            K['aussen']={'temp':3.4,'feuchte':88,'zeit':0,'ort':'Freudenberg'}; K['schimmel']={}; K['feuchteWZ']=55
            # Einstellungen: Wetter und Raumklima
            await einst(pg); await pg.wait_for_timeout(500)
            ok('Zeile Wetter und Raumklima', 'Draußen 3,4 °C in Freudenberg, Schimmel ab 65 %' in await pg.text_content('[data-einst=klima]'))
            await pg.click('[data-einst=klima]'); await pg.wait_for_selector('#klimaKarte.seite-an')
            ok('Klima-Seite: aktueller Wert', 'Gerade in Freudenberg: 3,4 °C, 88 % Luftfeuchte' in await pg.text_content('#klAussen'))
            await pg.fill('#klOrt','Nirgendwo'); await pg.click('#btnKlOrt'); await pg.wait_for_timeout(300)
            ok('Unbekannter Ort: Fehlermeldung', 'kennt die Wettersuche nicht' in await pg.text_content('#mKl'))
            await pg.fill('#klOrt','Siegen'); await pg.click('#btnKlOrt'); await pg.wait_for_timeout(300)
            ok('Ort Siegen übernommen', K['ort'].startswith('Siegen') and 'Siegen' in await pg.text_content('#mKl'))
            await pg.click('#klMehr'); await pg.click('#klMehr'); await pg.wait_for_timeout(1200)
            ok('Grenze zweimal +5 → einmal gespeichert 75', K['grenze']==75 and K['aufrufe'].count('schimmelgrenze')==1 and await pg.text_content('#klGrenze')=='75 %')
            await pg.screenshot(path=f'bilder/s-klima-{scheme}.png',full_page=True)
            # Telegram: Wochenbericht und Befehle
            await pg.click('#btnEinstZurueck'); await pg.click('[data-einst=telegram]'); await pg.wait_for_timeout(300)
            ok('Bericht-Knopf und Befehlsliste', await pg.is_visible('#btnTgBericht') and await pg.locator('#tgBefehle').count()==1 and not await pg.is_hidden('#tgBefehle'))
            await pg.click('#btnTgBericht'); await pg.wait_for_timeout(300)
            ok('Wochenbericht eingeschaltet', K['bericht'] and 'sonntags um 18 Uhr' in await pg.text_content('#tgsBericht'))
            await pg.click('#tgBefehle summary'); ok('Befehle erklärt', '/warm Bad 22' in await pg.text_content('#tgBefehle'))
            await pg.screenshot(path=f'bilder/s-telegram-{scheme}.png',full_page=True)
            # Tuya: Ablaufdatum
            await pg.click('#btnEinstZurueck'); await pg.click('[data-einst=tuya]'); await pg.wait_for_selector('#ablaufZeile:not([hidden])')
            await pg.fill('#inAblauf','2027-01-05'); await pg.click('#btnAblauf'); await pg.wait_for_timeout(300)
            ok('Ablaufdatum gespeichert', K['ablauf']=='2027-01-05' and '05.01.2027' in await pg.text_content('#toast'))
            # Statistik: Gerätezustand
            await nav(pg,'statistik'); await pg.wait_for_timeout(800)
            g=await pg.text_content('#statGesund')
            ok('Batterie-Prognose', 'reicht noch etwa 3 Wochen' in g)
            ok('Aussetzer gezählt und als Problem oben', '4× offline in 14 Tagen' in await pg.locator('#gesundListe > .luft').first.text_content() or '4× offline' in g)
            ok('Tuya-Testzeitraum mit Datum', '05.01.2027' in await pg.text_content('#ablaufInfo'))
            await pg.screenshot(path=f'bilder/s-zustand-{scheme}.png',full_page=True)
            # Grundriss
            await nav(pg,'raeume'); await pg.click('#raumWahl [data-rs=plan]'); await pg.wait_for_timeout(300)
            ok('Grundriss mit beiden Räumen (Vorschlag)', await pg.locator('#planFlaeche .plan-raum').count()==2 and await pg.is_hidden('#raeume'))
            await pg.wait_for_timeout(1500)
            ok('Vorschlag gespeichert', S['dash'] and len(S['dash'].get('grundriss',{}))==2)
            await pg.locator('#planFlaeche .plan-raum').first.click(); await pg.wait_for_selector('#dlgRaum[open]')
            ok('Antippen öffnet das Raum-Blatt', True); await blatt_zu(pg)
            await pg.click('#btnPlanBearb'); await pg.click('#planFlaeche .plan-raum:has-text("Schlafzimmer")')
            await pg.click('button[aria-label="Schlafzimmer breiter"]'); await pg.wait_for_timeout(200)
            ok('Überlappung verhindert', 'Da ist schon ein Raum' in await pg.text_content('#toast'))
            await pg.click('button[aria-label="Schlafzimmer nach unten"]'); await pg.click('button[aria-label="Schlafzimmer nach unten"]')
            await pg.click('button[aria-label="Schlafzimmer breiter"]'); await pg.click('button[aria-label="Schlafzimmer höher"]')
            pos=await pg.evaluate("dash.grundriss['Schlafzimmer']")
            ok('Verschoben und vergrößert', pos=={'x':0,'y':2,'b':3,'h':3})
            ok('Fokus bleibt auf dem Knopf', await pg.evaluate("document.activeElement.getAttribute('aria-label')")=='Schlafzimmer höher')
            await pg.click('button:has-text("Aus dem Plan")'); await pg.wait_for_timeout(200)
            ok('Aus dem Plan: als Chip zum Hinzufügen', await pg.locator('#planRest button:has-text("+ Schlafzimmer")').count()==1)
            await pg.click('#planRest button:has-text("+ Schlafzimmer")'); await pg.wait_for_timeout(200)
            ok('Wieder hinzugefügt an erster freier Stelle', await pg.evaluate("JSON.stringify(dash.grundriss['Schlafzimmer'])")=='{"x":0,"y":0,"b":2,"h":2}')
            await pg.screenshot(path=f'bilder/s-plan-bearb-{scheme}.png',full_page=True)
            await pg.click('#btnPlanBearb'); await pg.wait_for_timeout(1500)
            ok('Fertig: Plan gespeichert', S['dash']['grundriss'].get('Schlafzimmer')=={'x':0,'y':0,'b':2,'h':2})
            await pg.locator('#planFlaeche .plan-raum:has-text("Wohn-Esszimmer")').click(); await pg.wait_for_selector('#dlgRaum[open]')
            await pg.locator('#blattInhalt button.schalter').first.click(); await pg.wait_for_timeout(400); await blatt_zu(pg)
            ok('Nach Schalten im Blatt weiter Grundriss', await pg.locator('#planFlaeche .plan-raum').count()==2 and await pg.locator('#raeume .raum').count()==0)
            await pg.screenshot(path=f'bilder/s-plan-{scheme}.png',full_page=True)
            # Ansicht bleibt nach Neuladen
            await pg.reload(); await pg.wait_for_selector('#planFlaeche .plan-raum')
            ok('Grundriss bleibt nach Neuladen', await pg.get_attribute('#raumWahl [data-rs=plan]','aria-pressed')=='true')
            await pg.click('#raumWahl [data-rs=kacheln]'); ok('Zurück zu Kacheln', await pg.locator('#raeume .raum').count()==2)
            print(scheme,'Fehler:',errs); await ctx.close()
        await br.close()
asyncio.run(main())
