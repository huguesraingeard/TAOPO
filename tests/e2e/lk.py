import asyncio, json
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; H=await newpage(ctx,errs,"HELP"); await H.goto(U+"#helper"); await H.wait_for_timeout(800)
        await H.click("[data-act=signin]"); await H.fill("dialog [name=email]","cleaner@test.ph"); await H.fill("dialog [name=password]","secret123"); await H.click("dialog button[value=signup]"); await H.wait_for_timeout(1200)
        huid=await H.evaluate("JSON.parse(localStorage.getItem('mock.users'))['cleaner@test.ph'].uid")
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/applications']={huid:dict(id=huid,uid=huid,email='cleaner@test.ph',kind='individual',name='Rosa Cleaner',phone='09175550000',skills=['clean'],areas=['Makati'],days=['Mon'],**{'from':8,'to':18},rush=False,payout='GCash',idType='x',exp='1-3',bizName='',bizType='',regNo='',workers=0,status='approved',reviewNote='',createdAt=1,photo='data:image/jpeg;base64,AA')}
        db['taopo_v3/app/providers']={'OLD':{'id':'OLD','name':'Rosa Cleaner','phone':'09175550000','skills':['clean'],'areas':['Makati'],'days':['Mon'],'from':8,'to':18,'rush':False,'kind':'individual','active':True,'verified':True}}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await H.wait_for_timeout(1500)
        print("before link:", "Jobs done" in await H.inner_text("#main"), "|", (await H.inner_text("#main"))[:120].replace("\n"," "))
        A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(2000)
        print("linked uid:", json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['OLD'].get('uid')==huid)
        await H.reload(); await H.wait_for_timeout(1500); print("after link:", "Jobs done" in await H.inner_text("#main"), "|", (await H.inner_text("#bottom")).replace("\n"," "))
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
