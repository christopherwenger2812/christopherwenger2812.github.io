import os; os.makedirs('bilder', exist_ok=True)
# Urlaub mit Rückkehr, Heizgrenze und Hitze, Fenster-Automation, Nachts geheizt, Gas je Heizgradtag,
# Raumkachel auf eigenen Seiten, Telegram-Befehlsliste
import asyncio, json, time
from datetime import date, timedelta
from playwright.async_api import async_playwright
exec(open('test-v8.py').read().split('\nasync def main')[0])

N={'regel':True,'temp':212,'fenster':False,'abw':None,'autos':{'Wohn-Esszimmer':False},'autoFehler':None,'gradAufrufe':0,'heiznacht':{}}
def geraete9():
    l=geraete8()
    for g in l:
        if g['id']=='se1': g['status']=[{'code':'va_temperature','value':N['temp']},{'code':'va_humidity','value':50}]
        if g['id']=='fs1': g['status']=[{'code':'doorcontact_state','value':N['fenster']},{'code':'battery_percentage','value':80}]
    return l
async def route9(r):
    b=json.loads(r.request.post_data or '{}'); a=b.get('action'); res=None
    if S['key'] is None or b.get('key')==S['key']:
        if a=='geraete': res={'ok':True,'szenen':[{'id':'S1','name':'Nacht'}],'geraete':geraete9(),'aussen':K['aussen'],'schimmel':{'grenze':65,'raeume':{}},'abwesend':N['abw']}
        elif a=='abwesend':
            N['abw']={'an':b['an'],'seit':int(time.time()*1000),'grad':16,'grund':b.get('grund') or 'abwesend','bis':0,'vorheizen':2} if b['an'] else None
            res={'ok':True,'abwesend':N['abw'] or {'an':False},'fehler':[]}
        elif a=='rueckkehr':
            if not N['abw']: res={'ok':False,'error':'Erst „Abwesend“ einschalten.'}
            else: N['abw']['bis']=b['bis']; res={'ok':True,'abwesend':N['abw']}
        elif a=='fensterregel': N['regel']=b['an']; res={'ok':True,'regel':N['regel'],'raeume':[{'raum':'Wohn-Esszimmer','fenster':['Fenster WZ'],'heizkoerper':['Thermostat WZ'],'an':N['autos']['Wohn-Esszimmer']}]}
        elif a=='fensterautos': res={'ok':True,'regel':N['regel'],'raeume':[{'raum':'Wohn-Esszimmer','fenster':['Fenster WZ'],'heizkoerper':['Thermostat WZ'],'an':N['autos']['Wohn-Esszimmer']}]}
        elif a=='fensterauto':
            if N['autoFehler']: res={'ok':False,'error':N['autoFehler']}
            else: N['autos'][b['raum']]=b['an']; res={'ok':True,'raeume':[{'raum':'Wohn-Esszimmer','fenster':['Fenster WZ'],'heizkoerper':['Thermostat WZ'],'an':N['autos']['Wohn-Esszimmer']}]}
        elif a=='statistik': res={'ok':True,'heute':'','heizdauer':{},'lueften':[],'heiznacht':N['heiznacht']}
        elif a=='gradtage':
            N['gradAufrufe']+=1; tage={}
            d=date.fromisoformat(b['von'])
            while d.isoformat()<=b['bis']:
                tage[d.isoformat()]=5.0 if d.isoformat()<'2026-12-01' else 2.0; d+=timedelta(days=1)
            res={'ok':True,'tage':tage,'ort':'Freudenberg'}
    if res is None: return await route8(r)
    await r.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'Access-Control-Allow-Origin':'*'})

async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        for scheme in ['light','dark']:
            ctx=await br.new_context(viewport={'width':390,'height':844},color_scheme=scheme,device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
            S.update(key=None,stand='',dash={'v':1,'seiten':[{'id':'abend1','name':'Abends','kacheln':[{'id':'k1abc','typ':'raum','ref':'Wohn-Esszimmer','groesse':'b'}]}]})
            K.update(aussen={'temp':3.4,'feuchte':88,'tagesmittel':4.0,'zeit':0,'ort':'Freudenberg'},aufrufe=[])
            N.update(regel=True,temp=212,fenster=False,abw=None,autos={'Wohn-Esszimmer':False},autoFehler=None,gradAufrufe=0,heiznacht={})
            await pg.route('https://script.google.com/**',route9); await einrichten(pg); await pg.wait_for_timeout(500)
            # Urlaub mit Rückkehr
            ok('Ohne Abwesend kein Rückkehr-Knopf', await pg.is_hidden('#abwAktionen'))
            await pg.click('#btnAbwesend'); await pg.wait_for_timeout(300)
            ok('Abwesend: Knopf „Rückkehr eintragen“', await pg.is_visible('#btnRueckkehr') and await pg.text_content('#btnRueckkehr')=='Rückkehr eintragen')
            await pg.click('#btnRueckkehr'); await pg.wait_for_selector('#dlgRueck[open]')
            ok('Dialog mit Vorgabe 18:00', await pg.input_value('#drZeit')=='18:00')
            morgen=(date.today()+timedelta(days=2)).isoformat()
            await pg.fill('#drTag',morgen); await pg.fill('#drZeit','17:30'); await pg.click('#drOk'); await pg.wait_for_timeout(300)
            t=await pg.text_content('#abwText')
            ok('Rückkehr gespeichert und angezeigt', N['abw']['bis']>time.time()*1000 and 'Rückkehr' in t and 'ab 15:30 Uhr wird vorgeheizt' in t)
            ok('Knopf heißt jetzt „Rückkehr ändern“', await pg.text_content('#btnRueckkehr')=='Rückkehr ändern' and await pg.is_visible('#btnRueckWeg'))
            await pg.screenshot(path=f'bilder/t-urlaub-{scheme}.png')
            await pg.click('#btnRueckWeg'); await pg.wait_for_timeout(300)
            ok('Rückkehr gelöscht', N['abw']['bis']==0 and 'Zuhause' in await pg.text_content('#abwText'))
            await pg.click('#btnHomeoffice'); await pg.wait_for_timeout(300)
            ok('Homeoffice: kein Rückkehr-Knopf', await pg.is_hidden('#abwAktionen'))
            await pg.click('#btnZuhause'); await pg.wait_for_timeout(300)
            # Heizgrenze
            K['aussen']={'temp':17.0,'feuchte':60,'tagesmittel':16.2,'zeit':0,'ort':'Freudenberg'}
            await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            hin=await pg.text_content('#hinweisListe')
            ok('Heizgrenze: Heizung kann aus', 'über der Heizgrenze von 15 °C' in hin and 'Die Heizung kann aus' in hin)
            # Hitze: drinnen 26,5, draußen 30, Fenster offen
            N.update(temp=265,fenster=True); K['aussen']={'temp':30.0,'feuchte':40,'tagesmittel':24,'zeit':0,'ort':'Freudenberg'}
            await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            ok('Hitze: Fenster schließen', 'Fenster schließen hält die Hitze draußen' in await pg.text_content('#hinweisListe'))
            N.update(fenster=False); K['aussen']={'temp':19.0,'feuchte':60,'tagesmittel':20,'zeit':0,'ort':'Freudenberg'}
            await pg.click('#btnLaden'); await pg.wait_for_timeout(600)
            ok('Hitze: lüften kühlt', 'Jetzt lüften kühlt das Wohn-Esszimmer' in await pg.text_content('#hinweisListe'))
            N.update(temp=212); K['aussen']={'temp':3.4,'feuchte':88,'tagesmittel':4.0,'zeit':0,'ort':'Freudenberg'}
            await pg.click('#btnLaden'); await pg.wait_for_timeout(500)
            # Fenster-Automation
            await einst(pg); await pg.wait_for_timeout(500)
            ok('Zeile Fenster und Heizung', '5 °C halten an' in await pg.text_content('[data-einst=fensterauto]') and '0 von 1 Räumen' in await pg.text_content('[data-einst=fensterauto]'))
            await pg.click('[data-einst=fensterauto]'); await pg.wait_for_selector('#fensterAutoKarte.seite-an')
            ok('Raum mit Fenster und Heizkörper', 'Fenster WZ → Thermostat WZ' in await pg.text_content('#fensterAutoListe'))
            ok('Schalter 5 °C halten an', await pg.get_attribute('#btnFensterRegel','aria-checked')=='true')
            await pg.click('#btnFensterRegel'); await pg.wait_for_timeout(300)
            ok('Schalter aus', not N['regel'] and await pg.get_attribute('#btnFensterRegel','aria-checked')=='false' and 'greift' in await pg.text_content('#mFa'))
            await pg.click('#btnFensterRegel'); await pg.wait_for_timeout(300); ok('Wieder an', N['regel'])
            N['autoFehler']='Tuya lässt Heimklima keine Automationen anlegen. Im Cloud-Projekt … „Smart Home Scene Linkage“ hinzufügen.'
            await pg.click('button[aria-label="Fenster-Automation Wohn-Esszimmer"]'); await pg.wait_for_timeout(300)
            ok('Fehler verständlich angezeigt', 'Smart Home Scene Linkage' in await pg.text_content('#mFa') and not N['autos']['Wohn-Esszimmer'])
            N['autoFehler']=None
            await pg.click('button[aria-label="Fenster-Automation Wohn-Esszimmer"]'); await pg.wait_for_timeout(300)
            ok('Automation angelegt', N['autos']['Wohn-Esszimmer'] and await pg.get_attribute('button[aria-label="Fenster-Automation Wohn-Esszimmer"]','aria-checked')=='true' and 'Angelegt' in await pg.text_content('#mFa'))
            await pg.screenshot(path=f'bilder/t-fensterauto-{scheme}.png',full_page=True)
            await pg.click('#btnEinstZurueck'); ok('Zeile zeigt 1 von 1', '1 von 1 Räumen' in await pg.text_content('[data-einst=fensterauto]'))
            # Telegram: neue Befehle erklärt
            await pg.click('[data-einst=telegram]'); await pg.wait_for_timeout(300)
            txt=await pg.text_content('#tgBefehle')
            ok('Befehlsliste mit /boost, /urlaub, /stumm', '/boost Bad 23 45' in txt and '/urlaub 03.01. 18:00' in txt and '/stumm 2h' in txt)
            # Statistik: Nachts geheizt + Gas je Heizgradtag
            heute=date.today()
            N['heiznacht']={ (heute-timedelta(days=i)).isoformat(): {'Wohn-Esszimmer':150,'Schlafzimmer':10} for i in range(1,8) }
            await pg.evaluate("""()=>{ localStorage.setItem('organizer_meters', JSON.stringify([{id:'g1',kind:'gas',name:'Gaszähler',unit:'m³',factor:10}]));
              localStorage.setItem('organizer_readings', JSON.stringify([{id:'a',meter:'g1',date:'2026-11-01',value:1000},{id:'b',meter:'g1',date:'2026-12-01',value:1150},{id:'c',meter:'g1',date:'2026-12-15',value:1230}])); }""")
            await nav(pg,'statistik'); await pg.evaluate('statistikLaden(true)'); await pg.wait_for_timeout(1200)
            nacht=await pg.text_content('#statNacht')
            ok('Nachts geheizt: Wohn-Esszimmer, nicht Schlafzimmer', 'Wohn-Esszimmer' in nacht and 'Nachtabsenkung' in nacht and 'Schlafzimmer' not in nacht)
            gas=await pg.text_content('#gasInhalt')
            ok('Gas: 3,2 kWh je Heizgradtag, 5 % weniger', '3,2 kWh je Heizgradtag' in gas and '5 % weniger als' in gas)
            ok('Gas: Zeiträume mit m³ und Gradtagen', '150 m³, 450 Gt' in gas and '80 m³, 252 Gt' in gas)
            ok('Gradtage nur einmal geholt', N['gradAufrufe']==1)
            await pg.screenshot(path=f'bilder/t-statistik-{scheme}.png',full_page=True)
            # Eigene Seite: Raumkachel im neuen Stil
            await nav(pg,'seiten'); await pg.wait_for_selector('.kachel.raum-k')
            ok('Raumkachel mit Lage und Skala', await pg.locator('.kachel.raum-k .skala').count()==1 and await pg.locator('.kachel.raum-k[data-lage]').count()==1)
            await pg.screenshot(path=f'bilder/t-seite-{scheme}.png',full_page=True)
            # Ohne Gaszähler: Hinweis
            await pg.evaluate("()=>localStorage.removeItem('organizer_meters')"); await nav(pg,'statistik'); await pg.wait_for_timeout(300)
            ok('Ohne Gaszähler: Hinweis auf Tagwerk', 'keinen Gaszähler' in await pg.text_content('#gasInhalt'))
            print(scheme,'Fehler:',errs); await ctx.close()
        await br.close()
asyncio.run(main())
