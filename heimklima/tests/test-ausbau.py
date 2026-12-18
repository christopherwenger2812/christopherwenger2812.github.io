import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, time
exec(open('test-einst.py').read().split('\nasync def main')[0])
J=int(time.time()*1000)
def geraete3():
    g=geraete()
    g[0]['status']+= [{'code':'window_check','value':False},{'code':'holiday_temp_set','value':120}]
    g[0]['skalen'].update({'window_check':{'typ':'Boolean','schreib':True},'holiday_temp_set':{'typ':'Integer','scale':1,'min':50,'max':300,'schreib':True}})
    g[0]['skalen']['mode']['range']=['auto','manual','holiday']
    g[1]['status'].append({'code':'battery_percentage','value':12})
    g[2]['status']=[{'code':'va_temperature','value':212},{'code':'va_humidity','value':66}]
    g.append({'id':'off1','name':'Sensor Bad','kat':'wsdcg','online':False,'raum':'Bad','status':[{'code':'battery_state','value':'middle'}],'skalen':{}})
    return g
A={'an':False,'befehle':[],'autos':[{'id':'A1','name':'Heizen morgens','an':True},{'id':'A2','name':'Nacht absenken','an':False}]}
STAT={'ok':True,'heute':time.strftime('%Y-%m-%d'),
  'heizdauer':{time.strftime('%Y-%m-%d'):{'Wohn-Esszimmer':95,'Schlafzimmer':30},'2026-12-06':{'Wohn-Esszimmer':240,'Schlafzimmer':120}},
  'lueften':[{'id':'fs1','name':'Fenster WZ','raum':'Wohn-Esszimmer','von':J-50*60000,'bis':J-40*60000,'geheizt':True,'fVor':71,'fNach':55},
             {'id':'fs2','name':'Fenster SZ','raum':'Schlafzimmer','von':J-30*3600000,'bis':J-29.8*3600000,'geheizt':False,'fVor':None,'fNach':None}]}
async def route4(r):
    b=json.loads(r.request.post_data or '{}'); a=b.get('action')
    def antw(o): return r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(o))
    ab={'an':A['an'],'seit':J if A['an'] else 0,'anzahl':2,'grad':16}
    if a=='stat': return await antw({'ok':True,'version':'2026.12.17-2','tuya':T['tuya']})
    if a=='geraete': return await antw({'ok':True,'szenen':[{'id':'S1','name':'Nacht'}],'geraete':geraete3(),'abwesend':ab})
    if a=='abwesend': A['an']=b['an']; ab['an']=A['an']; return await antw({'ok':True,'abwesend':ab,'fehler':[]})
    if a=='automationen': return await antw({'ok':True,'automationen':A['autos']})
    if a=='automation': A['autoBefehl']=(b['id'],b['an']); return await antw({'ok':True})
    if a=='protokoll': return await antw({'ok':True,'eintraege':[{'code':'doorcontact_state','wert':'true','zeit':J-3600000},{'code':'doorcontact_state','wert':'false','zeit':J-3000000}]})
    if a=='statistik': return await antw(STAT)
    if a=='befehl': A['befehle'].append((b['id'],b['code'],b['wert'])); return await antw({'ok':True})
    if a=='szene': A['szene']=b['szene']; return await antw({'ok':True})
    if a in ('dashlesen',): return await antw({'ok':True,'dash':None,'stand':''})
    return await route3(r)
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        for scheme in ['light','dark']:
            ctx=await br.new_context(viewport={'width':390,'height':844},color_scheme=scheme,device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
            await pg.route('https://script.google.com/**',route4); S['key']=None; A.update(an=False,befehle=[])
            await pg.goto('http://localhost:8765/heimklima/'); await pg.fill('#inUrl',URL); await pg.fill('#inPass','geheim12345'); await pg.click('#btnVerb')
            await pg.wait_for_selector('#fertigKarte:not([hidden])'); await pg.click('#btnFertig'); await pg.wait_for_selector('.raum'); await pg.wait_for_timeout(800)
            ok('Statuszeile zählt die Hinweise', 'Hinweis' in await pg.text_content('#statusAnzahl'))
            hin=await pg.text_content('#hinweisListe')
            ok('Hinweis Batterie', 'Batterie schwach: Fenster WZ' in hin); ok('Hinweis offline', 'Offline: Sensor Bad' in hin)
            ok('Hinweis Lüft-Ergebnis', 'Feuchte 71 % → 55 %' in hin)
            ok('Altes-Script-Hinweis aus', await pg.is_hidden('#altKarte'))
            await pg.click('#btnAbwesend'); await pg.wait_for_timeout(300); ok('Abwesend an', A['an'] and await pg.get_attribute('#btnAbwesend','aria-pressed')=='true' and '16 °C' in await pg.text_content('#abwText'))
            await pg.click('#btnZuhause'); await pg.wait_for_timeout(300); ok('Zurück', not A['an'] and await pg.get_attribute('#btnZuhause','aria-pressed')=='true')
            await einst(pg,'auto'); await pg.wait_for_selector('#autoKarte.seite-an')
            ok('Automationen gruppiert und zugeklappt', await pg.locator('#autoListe details').count()==2 and await pg.locator('#autoListe details[open]').count()==0)
            for i in range(await pg.locator('#autoListe summary').count()): await pg.locator('#autoListe summary').nth(i).click()
            ok('Automationen gelistet', await pg.locator('#autoListe .zeile-auto').count()==2)
            await pg.click('button[aria-label="Automation Heizen morgens"]'); await pg.wait_for_timeout(300); ok('Automation aus', A.get('autoBefehl')==('A1',False))
            await nav(pg,'raeume'); await raum_auf(pg,'Wohn-Esszimmer')
            await pg.click('button[aria-label="Fenster-Erkennung Thermostat WZ"]'); await pg.wait_for_timeout(300); ok('Fenster-Erkennung an', ('th1','window_check',True) in A['befehle'])
            await pg.click('button[aria-label="Urlaubstemperatur Thermostat WZ wärmer"]'); await pg.wait_for_timeout(300); ok('Urlaubstemperatur 12,5', ('th1','holiday_temp_set',125) in A['befehle'])
            ok('Modus Urlaub als Chip', await pg.locator('#blattInhalt .chip:has-text("Urlaub")').count()>=1)
            ok('Feuchte markiert', 'lüften' in await pg.text_content('#blattInhalt .feuchte'))
            await pg.locator('#blattInhalt summary:has-text("Geräte und Rohwerte")').first.click(); await pg.locator('#blattInhalt button:has-text("Protokoll 24 h")').first.click(); await pg.wait_for_timeout(300)
            ok('Protokoll angezeigt', 'doorcontact_state = true' in await pg.locator('.protokoll').first.text_content())
            await pg.screenshot(path=f'bilder/k-raum-blatt-{scheme}.png')
            await blatt_zu(pg); await pg.screenshot(path=f'bilder/k-raeume-{scheme}.png',full_page=True)
            await nav(pg,'statistik'); await pg.wait_for_selector('#heizBalken .b')
            ok('Heizdauer-Balken', await pg.locator('#heizBalken .b').count()==4 and '1:35 h' in await pg.text_content('#heizBalken'))
            ok('Lüften-Liste', '1× lief dabei die Heizung' in await pg.text_content('#luftListe'))
            ok('Geräteliste', 'bald wechseln' in await pg.text_content('#gesundListe'))
            await pg.screenshot(path=f'bilder/l-statistik-{scheme}.png',full_page=True)
            # Aktion-Kachel
            await neue_seite(pg,'Schnell')
            await pg.click('.kachel.neu'); await pg.click('#dkArten [data-art=aktion]'); await pg.click('#dkListe button:has-text("Abwesend")'); await pg.click('#btnBearbFertig')
            await pg.click('#raster .kachel button:has-text("Einschalten")'); await pg.wait_for_timeout(300); ok('Aktion-Kachel schaltet', A['an'])
            A['an']=False
            # Schnellzugriff
            await pg.goto('http://localhost:8765/heimklima/?aktion=abwesend'); await pg.wait_for_selector('#dlgFrage[open]')
            ok('Schnellzugriff fragt nach', 'Abwesend einschalten' in await pg.text_content('#dfTitel'))
            await pg.click('#dfJa'); await pg.wait_for_timeout(400); ok('Schnellzugriff schaltet', A['an'])
            ok('Adresse bereinigt', '?' not in pg.url)
            await pg.goto('http://localhost:8765/heimklima/?aktion=nacht'); await pg.wait_for_selector('#dlgFrage[open]'); await pg.click('#dfJa'); await pg.wait_for_timeout(300)
            ok('Schnellzugriff Nacht', A.get('szene')=='S1')
            print(scheme,'Fehler:',errs); await ctx.close()
        await br.close()
asyncio.run(main())
