import asyncio, json
from harness3 import *
U="http://localhost:8766/"
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; H=await newpage(ctx,errs,"HELP"); await H.goto(U+"#helper"); await H.wait_for_timeout(800)
        await H.click("[data-act=signin]"); await H.fill("dialog [name=email]","cleaner@test.ph"); await H.fill("dialog [name=password]","secret123"); await H.click("dialog button[value=signup]"); await H.wait_for_timeout(1200)
        huid=await H.evaluate("JSON.parse(localStorage.getItem('mock.users'))['cleaner@test.ph'].uid")
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/applications']={huid:dict(id=huid,uid=huid,email='cleaner@test.ph',kind='individual',name='Rosa Cleaner',phone='09175550000',skills=['clean'],areas=['Makati'],days=['Mon'],**{'from':8,'to':18},rush=False,payout='GCash',idType='x',exp='1-3',bizName='',bizType='',regNo='',workers=0,status='approved',reviewNote='',createdAt=1,photo='')}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await H.wait_for_timeout(2000)
        txt=await H.inner_text("#main"); print("auto dashboard:", "Jobs" in await H.inner_text("#bottom"), "|", txt[:100].replace("\n"," "))
        print("provider doc:", list(json.loads(await H.evaluate("localStorage.getItem('mock.db')")).get('taopo_v3/app/providers',{}).keys())==[huid])
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
