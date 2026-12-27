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
        now=int(time.time()*1000); MN=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=8)).date();today=MN.isoformat()
        def mk(i,date,st):
            return dict(id=f'b{i}',uid=cu,serviceId='massage',serviceName='Relaxation massage',cat='beauty',qty=1,helpers=1,rush=False,rushFee=0,estimate=900,total=900,area='Makati',date=date,time='10:00',name='Maria',phone='09175551234',address='Unit 5',landmark='',method='Cash',status=st,paymentStatus='unpaid',paidAmount=0,providerId='P1',providerUid=hu,providerName='Ana',helperResp='accepted',helperNote='',finalAmount=900,rating=None,review='',createdAt=1,updatedAt=now-5000,history=[{'status':'requested','at':now-9000},{'status':'confirmed','at':now-5000}])
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['beauty'],'areas':['Makati'],'days':['Mon'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True}}
        db['taopo_v3/app/bookings']={'b1':mk(1,today,'confirmed'),'b2':mk(2,(MN+datetime.timedelta(days=3)).isoformat(),'confirmed')}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await C.reload(); await H.wait_for_timeout(1800); await C.wait_for_timeout(1500)
        print("nav:", (await H.inner_text("#bottom")).replace("\n"," "))
        print("check-in buttons:", await H.locator("[data-act=checkdlg]").count(), "| future job hint:", "opens on the job day" in await H.inner_text("#main"))
        await H.click("[data-act=checkdlg][data-k=in]"); await H.wait_for_timeout(300); await H.click("dialog [data-act=checkin]"); await H.wait_for_timeout(700)
        m=await H.inner_text("#main"); print("after check-in: out btn", await H.locator("[data-act=checkdlg][data-k=out]").count(), "| clock:", "Checked in" in m)
        await C.goto(U+"#account"); await C.wait_for_timeout(300); await C.click("[data-act=at][data-id=up]"); await C.wait_for_timeout(500)
        cm=await C.inner_text("#main"); print("customer sees check-in:", "Checked in" in cm, "| In progress badge:", "progress" in cm.lower(), "| unread:", "cnt" in await C.inner_html("#main") or "<i>" in await C.inner_html(".tabs"))
        await H.click("[data-act=checkdlg][data-k=out]"); await H.wait_for_timeout(300); await H.click("dialog [data-act=checkout]"); await H.wait_for_timeout(700)
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')")); b1=db['taopo_v3/app/bookings']['b1']; print("b1:", b1['status'], bool(b1.get('checkInAt')), bool(b1.get('checkOutAt')), [h['status'] for h in b1['history']], "| chat msgs:", [c['text'][:22] for c in db['taopo_v3/app/chats'].values()])
        await H.click("[data-act=htab][data-id=me]"); await H.wait_for_timeout(300); print("profile back btn:", await H.locator(".backdash").count()); await H.click(".backdash"); await H.wait_for_timeout(300); print("back on dashboard:", "Jobs done" in await H.inner_text("#main"))
        A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        # put b2 into progress live to test live panel
        d2=json.loads(await A.evaluate("localStorage.getItem('mock.db')")); d2['taopo_v3/app/bookings']['b2'].update(status='in_progress',checkInAt=now-1800000,history=d2['taopo_v3/app/bookings']['b2']['history']+[{'status':'in_progress','at':now-1800000}]); await A.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(d2)); await A.reload(); await A.wait_for_timeout(1800)
        print("admin live now:", "Live now" in await A.inner_text("#main"), "|", (await A.inner_text("#main")).split("Live now")[1][:120].replace("\n"," ") if "Live now" in await A.inner_text("#main") else '')
        await A.click("[data-act=tab][data-id=requests]"); await A.select_option("[data-filter=status]","all"); await A.wait_for_timeout(300); await A.click("#main [data-act=open][data-id=b1]"); await A.wait_for_timeout(400)
        dt=await A.inner_text("dialog"); print("admin timeline:", "helper check-in" in dt, "helper check-out" in dt, "Time on site" in dt)
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
