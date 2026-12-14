import os; os.makedirs('bilder', exist_ok=True)
import json, asyncio, sys
exec(open('test-app2.py').read().split('\nasync def main')[0])
async def namen(pg): return [await pg.locator('#raster .kachel[data-id] h3').nth(i).text_content() for i in range(6)]
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(); ctx=await br.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.route('https://script.google.com/**',route); await einrichten(pg)
        await neue_seite(pg,'T')
        for art,name in [('geraet','Stehlampe'),('geraet','Thermostat WZ'),('raum','Wohn-Esszimmer'),('szene','Nacht'),('verlauf','Wohn-Esszimmer'),('geraet','Fenster WZ')]:
            await pg.click('.kachel.neu'); await pg.click(f'#dkArten [data-art={art}]'); await pg.click(f'#dkListe button:has-text("{name}")')
        raum=pg.locator('#raster .kachel[data-id]').nth(2)
        await raum.locator('.wz').nth(1).click(); await raum.locator('.wz').nth(1).click()
        # 1) Kurzer Zug ohne Rand: Stehlampe auf Thermostat (Index 1)
        g=pg.locator('#raster .kachel[data-id]').nth(0).locator('.griff'); await g.scroll_into_view_if_needed()
        await pg.mouse.wheel(0,-150); await pg.wait_for_timeout(200)
        b=await g.bounding_box(); t=await pg.locator('#raster .kachel[data-id]').nth(1).bounding_box()
        print('Start y',round(b['y']),'Ziel y',round(t['y']+t['height']/2))
        await pg.mouse.move(b['x']+21,b['y']+21); await pg.mouse.down()
        await pg.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2,steps=8); await pg.mouse.up()
        n=await namen(pg); print('1 Kurzer Zug', 'GRÜN' if n[:2]==['Thermostat WZ','Stehlampe'] else 'ROT', n)
        # 2) Langer Zug mit Auto-Scroll: Thermostat (jetzt Index 0) ans Ende
        await pg.mouse.wheel(0,-5000); await pg.wait_for_timeout(300)
        g=pg.locator('#raster .kachel[data-id]').nth(0).locator('.griff'); b=await g.bounding_box()
        await pg.mouse.move(b['x']+21,b['y']+21); await pg.mouse.down()
        await pg.mouse.move(200,835,steps=6); await pg.wait_for_timeout(2500)   # am Rand halten -> scrollt
        letzte=pg.locator('#raster .kachel[data-id]').nth(5); lb=await letzte.bounding_box()
        print('   letzte Kachel jetzt y',round(lb['y']),'(sichtbar:',0<lb['y']<844,')')
        await pg.mouse.move(lb['x']+lb['width']/2,lb['y']+min(lb['height']/2,60),steps=6); await pg.mouse.up()
        n=await namen(pg); print('2 Auto-Scroll', 'GRÜN' if n[5]=='Thermostat WZ' else 'ROT', n)
        # 3) Loslassen ohne Ziel ändert nichts
        vorher=await namen(pg)
        g=pg.locator('#raster .kachel[data-id]').nth(0).locator('.griff'); await g.scroll_into_view_if_needed(); b=await g.bounding_box()
        await pg.mouse.move(b['x']+21,b['y']+21); await pg.mouse.down(); await pg.mouse.move(b['x']+25,b['y']+25); await pg.mouse.up()
        print('3 Ohne Ziel', 'GRÜN' if await namen(pg)==vorher else 'ROT')
        print('Fehler:',errs); await br.close()
asyncio.run(main())
