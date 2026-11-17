import sys, asyncio
from playwright.async_api import async_playwright
from PIL import Image
OUT=sys.argv[1]; shots=sys.argv[2:]   # ex:t ...
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg=await b.new_page(viewport={"width":520,"height":520}); errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None)
        ims=[]
        for s in shots:
            ex,t=s.split(':')
            await pg.goto(f"http://127.0.0.1:8779/test.html?ex={ex}&t={t}")
            try: await pg.wait_for_function("document.title!==''",timeout=60000)
            except Exception as e: errs.append('timeout')
            await pg.wait_for_timeout(700)
            f=f"{OUT}/3d-{ex}-{t}.png"; await pg.screenshot(path=f); ims.append(Image.open(f))
            print(s, await pg.title())
        o=Image.new('RGB',(520*len(ims),520)); [o.paste(im,(i*520,0)) for i,im in enumerate(ims)]; o.save(f"{OUT}/3d-sheet.png")
        print('ERR',errs[:6]); await b.close()
asyncio.run(main())
