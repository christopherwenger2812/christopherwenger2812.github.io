import os; os.makedirs('bilder', exist_ok=True)
# Punkt 5: Tippen baut nur die betroffene Raumkarte neu, Fokus bleibt
import asyncio, json
from playwright.async_api import async_playwright
exec(open('test-app2.py').read().split('\nasync def main')[0])
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(); ctx=await br.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.route('https://script.google.com/**',route); await einrichten(pg)
        await pg.evaluate("document.querySelectorAll('.raum').forEach(r=>r.dataset.alt='1')")
        await raum_auf(pg,'Wohn-Esszimmer')
        sw=pg.locator('#blattInhalt button.schalter').first
        k=await sw.get_attribute('data-k'); vor=await sw.get_attribute('aria-checked')
        rid='raum-'+await pg.evaluate("encodeURIComponent('Wohn-Esszimmer')")
        await sw.focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(800)
        neu=await pg.evaluate("[...document.querySelectorAll('#raeume .raum')].filter(r=>!r.dataset.alt).map(r=>r.id)")
        ok('Nur die eine Raumkachel neu gebaut', neu==[rid])
        ok('Schalter im Blatt umgestellt', await pg.get_attribute(f'#blattInhalt [data-k="{k}"]','aria-checked')!=vor)
        ok('Fokus bleibt auf dem Schalter', await pg.evaluate("document.activeElement.dataset.k")==k)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok('Escape schließt das Blatt, Fokus zurück auf der Kachel', await pg.locator('#dlgRaum[open]').count()==0 and await pg.evaluate("document.activeElement.id")==rid)
        reihe=await pg.evaluate("raeumeBilden([{raum:'Bad'},{raum:'Arbeitszimmer'},{raum:''},{raum:'Wohnzimmer'}].map(g=>({...g,fenster:null})),{},['Wohnzimmer','Bad']).map(r=>r.name)")
        ok('Räume in Tuya-Reihenfolge, Rest alphabetisch, Ohne Raum zuletzt', reihe==['Wohnzimmer','Bad','Arbeitszimmer','Ohne Raum'])
        print('Fehler:',errs); await br.close()
asyncio.run(main())
