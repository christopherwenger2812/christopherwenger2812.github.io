import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, time, datetime
exec(open('test-v6.py').read().split('\nasync def main')[0])
J10=int(time.time()*1000//600000)
def geraete7():
    g=geraete6()
    g[0]['status']=[x for x in g[0]['status'] if x['code']!='temp_set']+[{'code':'temp_set','value':230}]   # Wohn-Esszimmer heizt
    for x in g:
        if x['id']=='la2': x['id']='la2abc'
    g.append({'id':'se9','name':'Sensor Keller','kat':'wsdcg','online':True,'raum':'Keller','status':[{'code':'va_temperature','value':125}],'skalen':{'va_temperature':{'scale':1}}})
    return g
W={'grund':None,'szene':None,'verzoegern':0}
tage=[(datetime.date.today()-datetime.timedelta(days=i)).isoformat() for i in range(13,-1,-1)]
STAT['heizdauer']={t:{'Wohn-Esszimmer':60+i*5,'Schlafzimmer':30} for i,t in enumerate(tage)}
STAT['heute']=tage[-1]
VERL={'Wohn-Esszimmer':[[ (J10-29*144)//6*6 + k*6, 19+(k%5)*0.3] for k in range(0,29*24,3)]+[[J10-k,21.2] for k in range(400,0,-1)],
      'Schlafzimmer':[[J10-k,17+((k//20)%3)*0.4] for k in range(140,0,-1)],
      'Küche':[[J10-k,18.5] for k in range(100,0,-1)]}
PLAN=[{'id':'A1','name':'Heizen morgens','an':True,'zeiten':[{'tage':'0111110','zeit':'06:30'}],'aktionen':[{'id':'th1','code':'temp_set','wert':200}]},
      {'id':'A2','name':'Wochenende','an':False,'zeiten':[{'tage':'1000001','zeit':'08:00'}],'aktionen':[{'id':'th2','code':'temp_set','wert':190}]},
      {'id':'A3','name':'Licht aus','an':True,'zeiten':[{'tage':'1111111','zeit':'23:00'}],'aktionen':[{'id':'la1','code':'switch_led','wert':False}]}]
async def route7(r):
    b=json.loads(r.request.post_data or '{}'); a=b.get('action')
    def antw(o): return r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(o))
    if a=='geraete':
        if W['verzoegern']: await asyncio.sleep(W['verzoegern'])
        ab={'an':A['an'],'seit':J if A['an'] else 0,'anzahl':2,'grad':16,'grund':W['grund'] or 'abwesend'}
        return await antw({'ok':True,'szenen':[{'id':'S1','name':'Nacht'},{'id':'SK1','name':'Küche an'},{'id':'SK0','name':'Küche aus'}],'geraete':geraete7(),'abwesend':ab,
                           'praesenz':{'sensor':True,'da':False,'zuletzt':J-3*3600000}})
    if a=='abwesend': A['an']=b['an']; W['grund']=b.get('grund'); return await antw({'ok':True,'abwesend':{'an':A['an'],'seit':J,'anzahl':2,'grad':16,'grund':b.get('grund') or 'abwesend'},'fehler':[]})
    if a=='szene': W['szene']=b['szene']; return await antw({'ok':True})
    if a=='verlauf': return await antw({'ok':True,'raeume':VERL,'sammeln':{'an':True,'zuletzt':J,'fehler':''}})
    if a=='heizplan': return await antw({'ok':True,'plan':PLAN})
    if a=='stat': return await antw({'ok':True,'version':'2026.12.09-2','tuya':T['tuya']})
    return await route6(r)
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        for scheme in ['light','dark']:
            ctx=await br.new_context(viewport={'width':390,'height':844},color_scheme=scheme,device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
            await pg.route('https://script.google.com/**',route7)
            S['key']=None; A.update(an=False); W.update(grund=None,szene=None,verzoegern=0); V.update(befehle=[],dash={'v':1,'seiten':[],'ohne':['la2abc']},stand='1')
            await pg.goto('http://localhost:8765/heimklima/'); await pg.fill('#inUrl',URL); await pg.fill('#inPass','geheim12345'); await pg.click('#btnVerb')
            await pg.wait_for_selector('#fertigKarte:not([hidden])'); await pg.click('#btnFertig'); await pg.wait_for_selector('.raum'); await pg.wait_for_timeout(1200)
            hin=await pg.text_content('#hinweisListe')
            ok('Wärmer als nötig', 'Wärmer als nötig im Wohn-Esszimmer' in hin)
            ok('Kälter als gewünscht', 'Kälter als gewünscht im Schlafzimmer' in hin)
            ok('Frostgefahr', 'Frostgefahr im Keller' in hin)
            ok('Niemand da mit Knopf', 'niemand da' in hin and await pg.locator('#hinweisListe button:has-text("Abwesend einschalten")').count()==1)
            wz=pg.locator('#raeume .raum').filter(has_text='Wohn-Esszimmer').first
            ok('Kachel: offenes Fenster geht vor „Zu warm“', await wz.get_attribute('data-lage')=='offen' and 'Fenster offen' in await wz.text_content())
            ok('Lage „Zu warm“ in Worten', await pg.evaluate("raumLage({name:'Wohn-Esszimmer',offen:[],temp:22.4,sollMax:21}).text")=='Zu warm')
            ok('Kachel: „Zu kalt“ im Schlafzimmer', await pg.locator('#raeume .raum').filter(has_text='Schlafzimmer').first.get_attribute('data-lage')=='kalt')
            await raum_auf(pg,'Wohn-Esszimmer')
            ok('Wunsch im Blatt', 'Wunsch 18,0–20,0 °C' in await pg.text_content('#blattInhalt .skalen-text'))
            # Lampe über Szene (la2 ist „nur anzeigen“)
            await raum_auf(pg,'Küche')
            ok('Alle Lampen aus auch per Szene', await pg.locator('#blattInhalt button:has-text("Alle Lampen aus")').count()==1)
            ok('Lampe per Szene: Text', 'schaltet über Szenen' in await pg.text_content('#blattInhalt'))
            await pg.click('button[aria-label="Lampe Küche ausschalten"]'); await pg.wait_for_timeout(300)
            ok('Lampe per Szene: „Küche aus“ ausgelöst', W['szene']=='SK0')
            await blatt_zu(pg)
            # Homeoffice
            await pg.click('#btnHomeoffice'); await pg.wait_for_timeout(300)
            ok('Homeoffice', W['grund']=='homeoffice' and await pg.get_attribute('#btnHomeoffice','aria-pressed')=='true')
            await pg.click('#btnAbwesend'); await pg.wait_for_timeout(300)
            ok('Wechsel zu Abwesend ändert nur den Namen', A['an'] and W['grund']=='abwesend' and await pg.get_attribute('#btnAbwesend','aria-pressed')=='true')
            await pg.click('#btnZuhause'); await pg.wait_for_timeout(300); ok('Zuhause: zurück', not A['an'])
            await pg.screenshot(path=f'bilder/p-raeume-{scheme}.png',full_page=True)
            # Statistik
            await nav(pg,'statistik'); await pg.wait_for_selector('#vgDiagramm svg'); await pg.wait_for_timeout(600)
            ok('Vergleich: Standard = Räume mit den meisten Werten', await pg.locator('#vgDiagramm path').count()==2 and 'Wohn-Esszimmer' in await pg.text_content('#vgDiagramm'))
            await pg.click('#vgRaeume .chip:has-text("Küche")'); ok('Vergleich: 3 Linien', await pg.locator('#vgDiagramm path').count()==3)
            await pg.click('#vgZeit [data-std="720"]'); ok('30 Tage', 'vor 30 Tagen' in await pg.text_content('#vgDiagramm'))
            svg=pg.locator('#vgDiagramm svg'); b=await svg.bounding_box(); await pg.mouse.move(b['x']+b['width']*0.9,b['y']+50); await pg.wait_for_timeout(200)
            ok('Tooltip mit Werten', '°C' in await pg.locator('#vgDiagramm .tip').text_content())
            ok('Heizplan Mo–Fr', 'Mo–Fr 06:30 Uhr' in await pg.text_content('#planListe') and 'Thermostat WZ 20,0 °C' in await pg.text_content('#planListe'))
            ok('Heizplan: ausgeschaltet markiert, Licht-Automation weg', '(ausgeschaltet)' in await pg.text_content('#planListe') and 'Licht aus' not in await pg.text_content('#planListe'))
            ok('Woche vs. Vorwoche', '% zur Vorwoche' in await pg.text_content('#heizBalken') and await pg.locator('#heizBalken .vorher').count()>=1 and 'null' not in await pg.text_content('#statistikAnsicht'))
            await pg.screenshot(path=f'bilder/q-statistik-{scheme}.png',full_page=True)
            # Einstellungen: Wunsch ändern, Szenenwahl
            await einst(pg,'wunsch'); await pg.wait_for_selector('#wunschKarte.seite-an')
            await pg.click('button[aria-label="Wohn-Esszimmer max wärmer"]'); await pg.wait_for_timeout(1500)
            ok('Wunsch gespeichert', V['dash'].get('wunsch',{}).get('Wohn-Esszimmer',{}).get('max')==20.5)
            await pg.click('#btnEinstZurueck'); await pg.click('[data-einst=steuer]')
            sel=pg.locator('select[aria-label="Szene zum Ausschalten von Lampe Küche"]')
            ok('Szenenwahl zeigt Automatik', 'Automatisch: Küche aus' in await sel.locator('option').first.text_content())
            await sel.select_option('__keine'); await pg.wait_for_timeout(1500)
            ok('Szenenwahl gespeichert', V['dash'].get('lszenen',{}).get('la2abc',{}).get('aus')=='')
            await pg.screenshot(path=f'bilder/r-einst-{scheme}.png',full_page=True)
            # Schnellstart: Neu laden mit langsamer Antwort
            W['verzoegern']=4
            await pg.goto('http://localhost:8765/heimklima/'); await pg.wait_for_selector('#ansicht:not([hidden])',timeout=2500)
            ok('Schnellstart: gespeicherter Stand sofort', 'Gespeicherter Stand' in await pg.text_content('#stand'))
            await pg.wait_for_function if False else None
            await pg.wait_for_timeout(5500); ok('danach frische Daten', 'Gespeicherter Stand' not in await pg.text_content('#stand'))
            W['verzoegern']=0
            print(scheme,'Fehler:',errs); await ctx.close()
        await br.close()
asyncio.run(main())
