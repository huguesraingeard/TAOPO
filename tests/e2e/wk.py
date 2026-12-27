import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"
MN=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
D=lambda n:(MN+datetime.timedelta(days=n)).isoformat()
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        A=await newpage(ctx,errs,"ADM"); await signup(A,"hugues.raingeard@gmail.com")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph","#account")
        us=json.loads(await H.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']; cu=us['maria@test.ph']['uid']
        now=int(time.time()*1000)
        def mk(i,date,time_,st='requested',resp='pending',svc='massage',name='Relaxation massage'):
            return dict(id=f'b{i}',uid=cu,serviceId=svc,serviceName=name,cat='beauty',qty=1,helpers=1,rush=False,rushFee=0,estimate=900,total=900,area='Makati',date=date,time=time_,name='Maria',phone='09175551234',address='Unit 5',landmark='',method='Cash',status=st,paymentStatus='unpaid',paidAmount=0,providerId='P1',providerUid=hu,provider='Ana',providerName='Ana',helperResp=resp,finalAmount=900,history=[{'status':'requested','at':now}],createdAt=now,updatedAt=now)
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['beauty'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True,'offHrs':[D(1)+'|13-17']}}
        db['taopo_v3/app/bookings']={'b1':mk(1,D(1),'10:00'),'b2':mk(2,D(1),'10:00',name='Hilot massage'),'b3':mk(3,D(2),'14:00')}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await C.reload(); await H.wait_for_timeout(1800)
        # helper accepts b1
        await H.goto(U+"#helper"); await H.wait_for_timeout(800)
        print("PAGE:", (await H.inner_text("#main"))[:400].replace("\n"," "), "errs", errs[:3])
        print("week grid on helper dash:", await H.locator(".wk .wkcol").count(), "events:", await H.locator(".wkev").count(), "offblocks:", await H.locator(".wkoff").count())
        print("nav btns:", await H.locator("[data-act=wknav]").count(), (await H.evaluate("document.querySelector('.wk')?.outerHTML.slice(0,400)")))
        await H.click("[data-act=wknav][data-id='1']"); await H.wait_for_timeout(200); await H.click("[data-act=wknav][data-id='0']"); await H.wait_for_timeout(200)
        if not await H.locator(f"[data-act=wkday][data-id='{D(2)}']").count(): await H.click("[data-act=wknav][data-id='1']"); await H.wait_for_timeout(300)
        await H.click(f"[data-act=wkday][data-id='{D(2)}'] >> nth=0"); await H.wait_for_timeout(300)
        await H.click("[data-act=jobaccept][data-id=b1]"); await H.wait_for_timeout(400)
        await H.wait_for_timeout(500)
        bk=json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/bookings']
        print("after accept:", bk['b1']['status'], bk['b1']['helperResp'], [h['status'] for h in bk['b1']['history']])
        await H.click("[data-act=jobdecline][data-id=b3]"); await H.wait_for_timeout(300)
        await H.fill("dialog [name=note]","sick"); await H.click("dialog button.btn:not(.light)"); await H.wait_for_timeout(600)
        bk=json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/bookings']
        print("after decline:", bk['b3']['status'], bk['b3']['helperResp'])
        # decline b3? it is requested, stays requested
        await C.goto(U+"#account"); await C.wait_for_timeout(600)
        print("customer sees b1 badge:", (await C.inner_text("#main"))[:200].replace("\n"," "))
        await H.locator(".wk").screenshot(path="/tmp/taopo_wk_helper.png")
        await C.click("[data-act=at][data-id=cal]") if await C.locator("[data-act=at][data-id=cal]").count() else None
        await C.wait_for_timeout(400); await C.screenshot(path="/tmp/taopo_wk_cust.png")
        await A.goto(U+"#admin"); await A.reload(); await A.wait_for_timeout(2200)
        await A.click("[data-act=tab][data-id=calendar]") if await A.locator("[data-act=tab][data-id=calendar]").count() else print("no cal tab btn", (await A.inner_text("body"))[:200])
        await A.wait_for_timeout(500)
        print("ADMIN week cols:", await A.locator(".wk .wkcol").count(), "events:", await A.locator(".wkev").count(), "flagged:", await A.locator(".wkev.flag").count())
        await A.locator("#main").screenshot(path="/tmp/taopo_wk_admin.png")
        print("ERRS:",errs)
        await b.close()
asyncio.run(main())
