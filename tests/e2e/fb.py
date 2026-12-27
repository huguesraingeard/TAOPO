import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph","#account")
        us=json.loads(await H.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']; cu=us['maria@test.ph']['uid']
        now=int(time.time()*1000); t=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=8)).date()
        def mk(i,hrs,st='completed'):
            d=(t-datetime.timedelta(days=max(0,hrs//24))).isoformat() if st=='completed' else (t+datetime.timedelta(days=2)).isoformat()
            hist=[{'status':'requested','at':now-hrs*3600000-7200000},{'status':st,'at':now-hrs*3600000}] if st=='completed' else [{'status':'confirmed','at':now-1000}]
            return dict(id=f'b{i}',uid=cu,serviceId='massage',serviceName='Relaxation massage',cat='beauty',qty=1,helpers=1,rush=False,rushFee=0,estimate=900,total=900,area='Makati',date=d,time='10:00',name='Maria',phone='09175551234',address='Unit 5',landmark='',method='Cash',status=st,paymentStatus='paid',paidAmount=900,providerId='P1',providerUid=hu,providerName='Ana',helperResp='accepted',helperNote='',finalAmount=900,rating=None,review='',createdAt=1,updatedAt=now,history=hist)
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['beauty'],'areas':['Makati'],'days':['Mon'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True}}
        db['taopo_v3/app/bookings']={'b1':mk(1,1),'b2':mk(2,30),'b3':mk(3,60),'b4':mk(4,0,'confirmed')}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await C.reload(); await C.wait_for_timeout(1800)
        await C.click("[data-act=at][data-id=past]"); await C.wait_for_timeout(300); m=await C.inner_text("#main"); print("past tab has bookings:", "Relaxation" in m)
        print("rate btns:", await C.locator("[data-act=rate]").count(), "| tip btns:", await C.locator("[data-act=tip]").count())
        print("btn labels:", [x.replace("\n"," ") for x in await C.locator("[data-act=rate],[data-act=tip]").all_inner_texts()])
        await C.screenshot(path="fb_account.png",full_page=True)
        await C.click("[data-act=rate] >> nth=0"); await C.wait_for_timeout(300)
        await C.click("dialog label:has-text('A bit late')"); await C.click("dialog label:has-text('Maybe')"); await C.fill("dialog textarea","Good but 10 min late")
        await C.screenshot(path="fb_dialog.png"); await C.evaluate("document.querySelector('dialog form').requestSubmit()"); await C.wait_for_timeout(600)
        await C.click("[data-act=tip] >> nth=0"); await C.click("dialog button.btn.block"); await C.wait_for_timeout(600)
        d2=json.loads(await C.evaluate("localStorage.getItem('mock.db')")); print("feedback:", {k:(v['rating'],v['onTime'],v['again']) for k,v in d2.get('taopo_v3/app/feedback',{}).items()}, "| tips:", len(d2.get('taopo_v3/app/tips',{})))
        print("after: rate btns", await C.locator("[data-act=rate]").count(), "tip btns", await C.locator("[data-act=tip]").count())
        # helper: no rating visible
        await H.reload(); await H.wait_for_timeout(1500); hm=await H.inner_text("#main"); print("helper sees Rating:", "Rating" in hm or "★" in hm, "| Tips stat:", "Tips" in hm)
        # admin
        A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.click("[data-act=tab][data-id=helpers]"); await A.wait_for_timeout(300); print("admin helper row:", (await A.inner_text("#main .arow")).replace("\n"," | "))
        await A.click("[data-act=tab][data-id=requests]"); await A.wait_for_timeout(400)
        await A.select_option("[data-filter=status]","all"); await A.wait_for_timeout(300); await A.click("#main [data-act=open][data-id=b1]"); await A.wait_for_timeout(500); dt=await A.inner_text("dialog")
        print("admin review shows:", all(x in dt for x in ["Customer feedback","A bit late","Maybe","Good but 10 min late","Tip (100%","₱100","Chat: customer and helper"]))
        await A.screenshot(path="fb_admin.png",full_page=True)
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
