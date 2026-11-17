import sys, asyncio
from playwright.async_api import async_playwright
from PIL import Image
URL="http://127.0.0.1:8778/forge.html"; OUT=sys.argv[1]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        ctx=await b.new_context(viewport={"width":420,"height":900},device_scale_factor=2)
        await ctx.add_init_script("window.__threeBase='three/'; if(!localStorage.getItem('forge.v1')) localStorage.setItem('forge.v1', JSON.stringify({warmup:false,cooldown:false,rest:10,voice:false}))")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type=="error" and "fonts.g" not in m.text and "ERR_TUNNEL" not in m.text else None)
        await pg.goto(URL, wait_until="domcontentloaded"); await pg.wait_for_timeout(800)
        await pg.evaluate("curProg=PROGRAMS.h[0];curFormat='circuit';launch([EX.pompes,EX.squats,EX.planche],'pilote 3D')")
        await pg.wait_for_timeout(11000)
        info=lambda: pg.evaluate("({t:document.querySelector('#ex-title').textContent,canvas:!!document.querySelector('#ex3d canvas'),state:b3dState,fig:document.querySelector('#exfig').className,sw:document.querySelector('#figsw').textContent,swHidden:document.querySelector('#figsw').hidden})")
        print("1",await info()); await pg.screenshot(path=f"{OUT}/V6-1.png")
        await pg.click("#figsw"); await pg.wait_for_timeout(600); print("2D",await info()); await pg.screenshot(path=f"{OUT}/V6-2.png")
        await pg.click("#figsw"); await pg.wait_for_timeout(900)
        await pg.click("#nextbtn"); await pg.wait_for_timeout(500); await pg.click("text=Passer le repos"); await pg.wait_for_timeout(1800)
        print("2",await info()); await pg.screenshot(path=f"{OUT}/V6-3.png")
        await pg.click("#nextbtn"); await pg.wait_for_timeout(500); await pg.click("text=Passer le repos"); await pg.wait_for_timeout(900)
        print("3",await info())
        await pg.evaluate("endWorkout(true)"); await pg.wait_for_timeout(300); await pg.click("#ov-done .btn"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-v=lib]').click(); showDetail('tractions')"); await pg.wait_for_timeout(2000)
        print("fiche",await pg.evaluate("({canvas:!!document.querySelector('#det3d canvas')})")); await pg.screenshot(path=f"{OUT}/V6-4.png")
        print("ERREURS:",errs)
        ims=[Image.open(f"{OUT}/V6-{i}.png").resize((420,900)) for i in (1,2,3,4)]
        o=Image.new('RGB',(1680,900)); [o.paste(im,(i*420,0)) for i,im in enumerate(ims)]; o.save(f"{OUT}/V6-all.png")
        await b.close()
asyncio.run(main())
