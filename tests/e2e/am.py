import asyncio, json
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1500)
        await A.click("[data-act=tab][data-id=helpers]"); await A.click("[data-act=addme]"); await A.wait_for_timeout(300)
        await A.fill("dialog [name=name]","Hugues"); await A.fill("dialog [name=phone]","0917123456")
        await A.evaluate("document.querySelectorAll('dialog [name=skills]')[0].click();document.querySelectorAll('dialog [name=areas]')[0].click()")
        await A.evaluate("document.querySelector('dialog form').requestSubmit()"); await A.wait_for_timeout(1000)
        pv=list(json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers'].values()); print("provider linked:", pv[0]['uid'] is not None and pv[0]['uid']!='')
        print("admin header btns:", await A.inner_text("#main .vhead"))
        await A.click("#main [data-act=view][data-id=helper]"); await A.wait_for_timeout(600); print("helper view:", "Jobs done" in await A.inner_text("#main"), "|", (await A.inner_text("#header")).replace("\n"," "))
        await A.click("#header a.pill.dark"); await A.wait_for_timeout(600); print("console again:", "Operations" in await A.inner_text("#main"))
        await A.click("#header a.pill.dark")
        await A.wait_for_timeout(400); await A.click("#main [data-act=view][data-id=customer]"); await A.wait_for_timeout(600); print("customer home:", "Operations" not in await A.inner_text("#main") and "Jobs done" not in await A.inner_text("#main"), "|", (await A.inner_text("#header")).replace("\n"," "))
        await A.goto(U+"#account"); await A.wait_for_timeout(500); print("account:", "My details" in await A.inner_text("#main"), "Open console" in await A.inner_text("#main"))
        print("ERRS:",errs[:5]); await b.close()
asyncio.run(main())
