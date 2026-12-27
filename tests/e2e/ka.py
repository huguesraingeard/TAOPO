import asyncio, json
from harness3 import *
U="http://localhost:8766/"
async def signup(P,email,h="#account"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]"); await A.fill("dialog [name=email]","hugues.raingeard@gmail.com"); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.wait_for_timeout(1200); await A.wait_for_timeout(1500)
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph")
        print("tabs:", (await C.inner_text(".tabs")).replace("\n"," "))
        await C.click("[data-act=at][data-id=ka]"); await C.wait_for_timeout(300)
        await C.click("[data-act=kaadd]"); await C.wait_for_timeout(300)
        await C.fill("dialog [name=name]","Lola Carmen"); await C.select_option("dialog [name=relation]","parent"); await C.fill("dialog [name=phone]","09171234567"); await C.fill("dialog [name=address]","12 Rizal St, Brgy 5"); await C.fill("dialog textarea","Uses a walker")
        await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(600)
        print("circle:", (await C.inner_text("#main .ka")).replace("\n"," | "))
        await C.click("[data-act=kalink]"); await C.fill("dialog [name=name]","Ben"); await C.fill("dialog [name=email]","ben@test.ph"); await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(600)
        print("invited shown:", "Waiting for them" in await C.inner_text("#main"))
        await C.screenshot(path="ka_tab.png",full_page=True)
        # book for Lola
        await C.click("[data-act=kabook] >> nth=0"); await C.wait_for_timeout(500); print("route:", C.url.split('#')[-1])
        await C.goto(U+"#cat/clean"); await C.wait_for_timeout(500); await C.click("[data-act=pick][data-id=hour]"); await C.wait_for_timeout(400)
        txt=await C.inner_text("#main"); print("svc page ok:", "Relax" in txt or "massage" in txt.lower())
        await C.click("[data-act=tobook]"); await C.wait_for_timeout(300); await C.click(".day >> nth=2"); await C.click(".time >> nth=3"); await C.click("[data-act=towhen]"); await C.wait_for_timeout(400)
        print("details prefilled for Lola:", await C.input_value("[name=name]"), "|", await C.input_value("[name=address]"), "| picker:", await C.locator("[data-act=forpick]").count())
        await C.click("[data-act=forpick][data-id=me]"); await C.wait_for_timeout(300); print("switch to me -> name:", repr(await C.input_value("[name=name]")))
        await C.click("[data-act=forpick] >> nth=1"); await C.wait_for_timeout(300); print("back to Lola:", await C.input_value("[name=name]"))
        await C.click("form[data-form=details] .btnrow button"); await C.wait_for_timeout(300); await C.fill("#payRef","GC12345678"); await C.check("#agree"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(900)
        bk=list(json.loads(await C.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/bookings'].values()); print("booking forMember set:", bool(bk[0].get('forMember')), "| name:", bk[0]['name'])
        # Ben accepts
        B=await newpage(ctx,errs,"BEN"); await signup(B,"ben@test.ph")
        await B.click("[data-act=at][data-id=ka]"); await B.wait_for_timeout(300); print("ben sees request:", "wants to add you" in await B.inner_text("#main"))
        await B.click("[data-act=kaaccept]"); await B.wait_for_timeout(500); print("needs profile first:", "Profile" in (await B.inner_text(".tabs")), "| tab now:", await B.evaluate("document.querySelector('.tabs .on').innerText"))
        db=json.loads(await B.evaluate("localStorage.getItem('mock.db')")); k=list(db['taopo_v3/app/kaanak'].values()); print("kaanak docs:", [(x['name'],x['status'],bool(x['address'])) for x in k])
        await C.goto(U+"#account"); await C.wait_for_timeout(1500); await C.click("[data-act=at][data-id=ka]"); print("owner sees linked Ben:", "Linked account" in await C.inner_text("#main"))
        # calendar + book-for in details
        await C.click("[data-act=at][data-id=cal]"); await C.wait_for_timeout(300); print("calendar:", "cday" in await C.inner_html("#main"))
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
