import asyncio, json, datetime
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def signup(P,email,hash_="#home"):
    await P.goto(U+hash_); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph","#bookings")
        users=json.loads(await H.evaluate("localStorage.getItem('mock.users')")); hu=users['ana@test.ph']['uid']; cu=users['maria@test.ph']['uid']
        t=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=8)).date()
        def mk(i,off,st):
            return dict(id=f'b{i}',uid=cu,serviceId='massage',serviceName='Relaxation massage',cat='beauty',qty=1,helpers=1,rush=False,rushFee=0,estimate=900,total=900,area='Makati',date=(t+datetime.timedelta(days=off)).isoformat(),time='10:00',name='Maria',phone='09175551234',address='Unit 5',landmark='',method='Cash',status=st,paymentStatus='unpaid',paidAmount=0,providerId='P1',providerUid=hu,providerName='Ana',helperResp='pending',helperNote='',finalAmount=900,rating=None,review='',createdAt=1,updatedAt=1,history=[])
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['beauty'],'areas':['Makati'],'days':['Mon'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True}}
        db['taopo_v3/app/bookings']={'b1':mk(1,1,'confirmed'),'b2':mk(2,-3,'completed')}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await C.reload(); await H.wait_for_timeout(1800); await C.wait_for_timeout(1500)
        # helper sees no customer phone
        hm=await H.inner_text("#main"); print("helper sees phone:", "09175551234" in hm, "| tel links:", await H.locator("#main a[href^='tel:']").count())
        # customer tabs
        print("cust tabs:", (await C.inner_text(".tabs")).replace("\n"," "))
        await C.click("[data-id=past]"); await C.wait_for_timeout(300); print("past has completed:", "Relaxation" in await C.inner_text("#main"))
        await C.click("[data-id=up]"); await C.wait_for_timeout(300)
        await C.click("[data-act=chat][data-id='booking:b1']"); await C.wait_for_timeout(300)
        await C.fill("dialog [name=text]","Please call me on 09175551234"); await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(300)
        print("blocked phone msg:", (await C.inner_text("dialog #ferr")).strip()[:60])
        await C.fill("dialog [name=text]","Hi Ana, gate code is on the wall"); await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(500)
        await C.screenshot(path="ch_cust.png")
        await C.click("[data-act=close]"); await C.click("[data-id=chat]"); await C.wait_for_timeout(300)
        await C.click("[data-act=chat][data-id^='support:']"); await C.fill("dialog [name=text]","Can I change my time?"); await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(500); await C.click("[data-act=close]")
        # helper sees + replies
        await H.reload(); await H.wait_for_timeout(1500)
        print("helper unread badge:", "cnt" in await H.inner_html("#main"))
        await H.click("[data-act=chat][data-id='booking:b1']"); await H.wait_for_timeout(300); print("helper sees msg:", "gate code" in await H.inner_text("dialog"))
        await H.fill("dialog [name=text]","On my way tomorrow 10am"); await H.evaluate("document.querySelector('dialog form').requestSubmit()"); await H.wait_for_timeout(500); await H.click("[data-act=close]")
        await H.click("[data-act=hcontact] >> nth=0"); await H.wait_for_timeout(300); print("helper->admin chat title:", (await H.inner_text("dialog .dhead")).strip()); await H.fill("dialog [name=text]","Running late on b1"); await H.evaluate("document.querySelector('dialog form').requestSubmit()"); await H.wait_for_timeout(500); await H.click("[data-act=close]")
        await C.reload(); await C.wait_for_timeout(1500); await C.click("[data-act=chat][data-id='booking:b1']"); await C.wait_for_timeout(300); print("cust sees helper reply:", "On my way" in await C.inner_text("dialog")); await C.click("[data-act=close]")
        # admin review
        A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.click("[data-act=tab][data-id=chats]"); await A.wait_for_timeout(400); rows=await A.locator("#main .arow").count(); print("admin chat threads:", rows)
        await A.screenshot(path="ch_admin.png")
        await A.click("#main .arow >> nth=0"); await A.wait_for_timeout(300); await A.fill("dialog [name=text]","Tao Po here, we got it"); await A.evaluate("document.querySelector('dialog form').requestSubmit()"); await A.wait_for_timeout(500)
        print("admin can phone-share:", (await A.inner_text("dialog")).count("Tao Po"))
        dbf=json.loads(await A.evaluate("localStorage.getItem('mock.db')")); ch=dbf['taopo_v3/app/chats']; print("saved chats:", len(ch), sorted({(c['thread'],c['side']) for c in ch.values()}))
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
