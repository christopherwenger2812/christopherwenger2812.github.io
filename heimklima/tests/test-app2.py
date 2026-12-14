import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, time
from playwright.async_api import async_playwright
URL='https://script.google.com/macros/s/AKfyTEST_123/exec'
def geraete():
    return [
 {'id':'th1','name':'Thermostat WZ','kat':'wkf','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'temp_current','value':205},{'code':'temp_set','value':220},{'code':'mode','value':'manual'}],'skalen':{'temp_set':{'scale':1,'min':50,'max':300,'schreib':True,'typ':'Integer'},'temp_current':{'scale':1},'mode':{'typ':'Enum','range':['auto','manual','eco'],'schreib':True}}},
 {'id':'fs1','name':'Fenster WZ','kat':'mcs','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'doorcontact_state','value':True}],'skalen':{}},
 {'id':'se1','name':'Klima WZ','kat':'wsdcg','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'va_temperature','value':212},{'code':'va_humidity','value':55}],'skalen':{'va_temperature':{'scale':1}}},
 {'id':'la1','name':'Stehlampe','kat':'dj','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'switch_led','value':False},{'code':'bright_value_v2','value':500}],'skalen':{'switch_led':{'typ':'Boolean','schreib':True},'bright_value_v2':{'typ':'Integer','min':10,'max':1000,'scale':0,'schreib':True}}},
 {'id':'th2','name':'Thermostat SZ','kat':'wkf','online':True,'raum':'Schlafzimmer','status':[{'code':'temp_current','value':170},{'code':'temp_set','value':180}],'skalen':{'temp_set':{'scale':1,'schreib':True},'temp_current':{'scale':1}}},
 {'id':'pr','name':'Präsenz','kat':'hps','online':True,'raum':'Wohn-Esszimmer','status':[{'code':'presence_state','value':'presence'}],'skalen':{}}]
S={'key':None,'dash':None,'stand':'','befehle':[],'konflikt':False}
async def route(r):
    b=json.loads(r.request.post_data or '{}'); k=b.get('key')
    if S['key'] is None: S['key']=k
    a=b['action']
    if k!=S['key']: res={'ok':False,'error':'Falsches App-Passwort.','zugang':True}
    elif a=='stat': res={'ok':True,'version':'2026.12.07-2','tuya':{'hinterlegt':True,'idEnde':'5678','region':'eu'}}
    elif a=='tuyazugang': res={'ok':True,'tuya':{'hinterlegt':True,'idEnde':'5678','region':'eu'}}
    elif a=='geraete': res={'ok':True,'szenen':[{'id':'S1','name':'Nacht'}],'geraete':geraete()}
    elif a=='befehl': S['befehle'].append((b['id'],b['code'],b['wert'])); res={'ok':True}
    elif a=='szene': res={'ok':True}
    elif a=='dashlesen': res={'ok':True,'dash':S['dash'],'stand':S['stand']}
    elif a=='dashspeichern':
        if S['konflikt']:
            S['konflikt']=False; res={'ok':False,'konflikt':True,'dash':{'v':1,'seiten':[{'id':'fremd123','name':'Vom PC','kacheln':[]}]},'stand':'999','error':'Konflikt'}
            S['dash']=res['dash']; S['stand']='999'
        elif b.get('basis','')!=S['stand']: res={'ok':False,'konflikt':True,'dash':S['dash'],'stand':S['stand'],'error':'x'}
        else: S['dash']=json.loads(b['dash']); S['stand']=str(time.time()); res={'ok':True,'stand':S['stand']}
    else: res={'ok':False,'error':'Unbekannte Aktion'}
    await r.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'Access-Control-Allow-Origin':'*'})
# Hilfen für den Aufbau mit Raumkacheln, Raum-Blatt, Navigation unten und Einstellungs-Liste
async def blatt_zu(pg):
    if await pg.locator('#dlgRaum[open]').count(): await pg.click('#blattZu'); await pg.wait_for_timeout(100)
async def raum_auf(pg,name):
    await blatt_zu(pg)
    await pg.click(f'#raeume .raum:has(.raum-name:text-is("{name}"))'); await pg.wait_for_selector('#dlgRaum[open]')
async def status_auf(pg):
    if await pg.get_attribute('#statusZeile','aria-expanded')!='true': await pg.click('#statusZeile')
async def nav(pg,ziel):
    await blatt_zu(pg); await pg.click(f'#unten [data-nav={ziel}]'); await pg.wait_for_timeout(150)
async def einst(pg,key=None):
    await nav(pg,'einst')
    if key: await pg.click(f'[data-einst={key}]')
async def neue_seite(pg,name):
    await nav(pg,'seiten')
    if await pg.is_visible('#btnErsteSeite'): await pg.click('#btnErsteSeite')
    else: await pg.click('#leiste .reiter.neu')
    await pg.fill('#dnName',name); await pg.click('#dnOk')
async def alle_auf(pg):   # früher: alle Räume aufklappen – heute gibt es Kacheln, nichts zu tun
    pass
async def einrichten(pg):
    await pg.goto('http://localhost:8765/heimklima/')
    await pg.wait_for_selector('#einrichtung:not([hidden])')
    await pg.fill('#inUrl',URL); await pg.fill('#inPass','geheim12345'); await pg.click('#btnVerb')
    await pg.wait_for_selector('#fertigKarte:not([hidden])'); await pg.click('#btnFertig'); await pg.wait_for_selector('.raum')
def ok(name,c): print(('OK   ' if c else 'FEHLER ')+name)
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch()
        ctx=await br.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
        pg=await ctx.new_page(); errs=[]
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.route('https://script.google.com/**',route)
        await einrichten(pg)
        ok('Statuszeile nennt das offene Fenster', 'Fenster offen' in await pg.text_content('#statusText') and await pg.get_attribute('#statusZeile','data-art')=='alarm')
        await status_auf(pg)
        ok('Warnung offenes Fenster', await pg.is_visible('#warnung'))
        await raum_auf(pg,'Wohn-Esszimmer')
        print('   ', await pg.text_content('#warnTitel'))
        # Soll zweimal +
        plus=pg.locator('button[aria-label="Thermostat WZ wärmer"]').first
        await plus.click(); await plus.click(); await pg.wait_for_timeout(1300)
        ok('Soll gesammelt: 1 Befehl temp_set 230', S['befehle']==[('th1','temp_set',230)])
        await pg.click('#blattInhalt .modi >> text=Eco'); await pg.wait_for_timeout(300)
        ok('Modus eco', S['befehle'][-1]==('th1','mode','eco'))
        await pg.click('button[aria-label="Stehlampe einschalten"]'); await pg.wait_for_timeout(300)
        ok('Lampe an', S['befehle'][-1]==('la1','switch_led',True))
        await pg.click('button[aria-label="Helligkeit Stehlampe einstellen"]')
        sl=pg.locator('input[aria-label="Helligkeit Stehlampe"]').first
        await sl.fill('80'); await pg.wait_for_timeout(300)
        ok('Helligkeit 80% -> 802', ('la1','bright_value_v2',802) in S['befehle'])
        await pg.screenshot(path='bilder/d-raeume.png',full_page=True)
        # Neue Seite
        await neue_seite(pg,'Wohnzimmer')
        await pg.wait_for_selector('.kachel.neu')
        for art,name in [('geraet','Stehlampe'),('geraet','Thermostat WZ'),('raum','Wohn-Esszimmer'),('szene','Nacht'),('verlauf','Wohn-Esszimmer'),('geraet','Fenster WZ')]:
            await pg.click('.kachel.neu'); await pg.click(f'#dkArten [data-art={art}]'); await pg.click(f'#dkListe button:has-text("{name}")')
        n=await pg.locator('#raster .kachel[data-id]').count(); ok('6 Kacheln', n==6)
        # Größe Raum-Kachel auf groß
        raum=pg.locator('#raster .kachel[data-id]').nth(2)
        await raum.locator('.wz').nth(1).click(); await raum.locator('.wz').nth(1).click()
        ok('Raum-Kachel groß', 'g' in (await pg.locator('#raster .kachel[data-id]').nth(2).get_attribute('class')).split())
        # Ziehen: Kachel 0 (Stehlampe) auf Position von Kachel 3
        g0=pg.locator('#raster .kachel[data-id]').nth(0).locator('.griff'); await g0.scroll_into_view_if_needed(); await pg.mouse.wheel(0,-150); await pg.wait_for_timeout(200); b0=await g0.bounding_box()
        t3=await pg.locator('#raster .kachel[data-id]').nth(1).bounding_box()
        await pg.mouse.move(b0['x']+10,b0['y']+10); await pg.mouse.down()
        await pg.mouse.move(t3['x']+t3['width']/2,t3['y']+t3['height']/2,steps=12); await pg.mouse.up()
        namen=[await pg.locator('#raster .kachel[data-id]').nth(i).locator('h3').first.text_content() for i in range(6)]
        print('    Reihenfolge:',namen)
        ok('Ziehen verschoben', namen[0]!='Stehlampe')
        await pg.screenshot(path='bilder/e-bearbeiten.png',full_page=True)
        await pg.click('#btnBearbFertig'); await pg.wait_for_timeout(1700)
        ok('Dashboard im Script gespeichert', S['dash'] and S['dash']['seiten'][0]['name']=='Wohnzimmer' and len(S['dash']['seiten'][0]['kacheln'])==6)
        ok('Reihenfolge gespeichert', S['dash']['seiten'][0]['kacheln'][0]['typ']!='geraet' or S['dash']['seiten'][0]['kacheln'][0]['ref']!='la1')
        # Lampe in Kachel schalten
        await pg.click('#raster button[aria-label="Stehlampe ausschalten"], #raster button[aria-label="Stehlampe einschalten"]'); await pg.wait_for_timeout(300)
        ok('Lampe aus Kachel geschaltet', S['befehle'][-1][1]=='switch_led')
        await pg.screenshot(path='bilder/f-dashboard-hell.png',full_page=True)
        # Neues Gerät (anderer Browser) lädt Dashboard vom Script
        ctx2=await br.new_context(viewport={'width':900,'height':700},color_scheme='dark',device_scale_factor=1.5); pg2=await ctx2.new_page()
        pg2.on('pageerror',lambda e: errs.append(str(e)))
        await pg2.route('https://script.google.com/**',route)
        S['key']=None; S['key']=None
        await einrichten(pg2); await pg2.wait_for_timeout(500); await nav(pg2,'seiten')
        ok('Seite auf zweitem Gerät', await pg2.locator('.reiter:has-text("Wohnzimmer")').count()==1)
        await pg2.click('.reiter:has-text("Wohnzimmer")'); await pg2.wait_for_selector('#raster .kachel[data-id]')
        await pg2.screenshot(path='bilder/g-dashboard-dunkel-quer.png',full_page=True)
        # Konflikt: Gerät 1 ändert, Script meldet Konflikt
        S['konflikt']=True
        await pg.click('#btnBearb'); await pg.locator('#raster .kachel[data-id]').nth(0).locator('.wz').nth(2).click(); await pg.wait_for_timeout(1800)
        ok('Konflikt: fremde Fassung übernommen', await pg.locator('.reiter:has-text("Vom PC")').count()==1)
        print('Konsolenfehler:', errs)
        await br.close()
asyncio.run(main())
