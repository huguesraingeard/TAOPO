import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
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
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph","#account")
        us=json.loads(await H.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']; cu=us['maria@test.ph']['uid']
        now=int(time.time()*1000)
        def mk(i,date,st,pid='P1',puid=hu,resp='accepted'):
            return dict(id=f'b{i}',uid=cu,serviceId='massage',serviceName='Relaxation massage',cat='beauty',qty=1,helpers=1,rush=False,rushFee=0,estimate=900,total=900,area='Makati',date=date,time='10:00',name='Maria',phone='09175551234',address='Unit 5',landmark='',method='Cash',status=st,paymentStatus='unpaid',paidAmount=0,providerId=pid,providerUid=puid,provider='Ana',providerName='Ana',helperResp=resp,finalAmount=900,history=[{'status':'requested','at':now}],createdAt=now,updatedAt=now)
        db=json.loads(await H.evaluate("localStorage.getItem('mock.db')") or '{}')
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['beauty'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True}}
        b3=mk(3,D(2),'requested',pid='',puid='',resp='pending'); b3['provider']='';b3['providerName']=''
        db['taopo_v3/app/bookings']={'b1':mk(1,D(1),'confirmed'),'b2':mk(2,D(5),'confirmed'),'b3':b3}
        await H.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await H.reload(); await C.reload(); await H.wait_for_timeout(1800)
        await H.click("[data-act=htab][data-id=avail]"); await H.wait_for_timeout(300)
        print("days-off panel:", await H.locator("form[data-form=hoff]").count(), "|", (await H.inner_text("#main"))[:300].replace("\n"," "), "| errs", errs[:3])
        # block D+2..D+3 (no jobs on those days; b3 is unassigned so not a conflict)
        await H.fill("form[data-form=hoff] [name=from]",D(2)); await H.fill("form[data-form=hoff] [name=to]",D(3)); await H.click("form[data-form=hoff] button.btn"); await H.wait_for_timeout(700)
        pv=json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']; print("saved off:", pv.get('off'))
        print("chips:", await H.locator(".offchip").count(), "| calendar off cells:", await H.locator(".cday.off").count())
        # conflict: job on D+5
        await H.fill("form[data-form=hoff] [name=from]",D(5)); await H.fill("form[data-form=hoff] [name=to]",""); await H.click("form[data-form=hoff] button.btn"); await H.wait_for_timeout(500)
        print("conflict msg:", (await H.inner_text("form[data-form=hoff] #ferr")).strip()[:90], "| off still:", json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']['off'])
        # hours block D+6 13-17 (no jobs), then conflicting hours on D+1 (job at 10:00)
        await H.fill("form[data-form=hoff] [name=from]",D(6)); await H.fill("form[data-form=hoff] [name=to]",""); await H.check("form[data-form=hoff] input[value=hours]"); await H.select_option("form[data-form=hoff] [name=a]","13"); await H.select_option("form[data-form=hoff] [name=b]","17"); await H.click("form[data-form=hoff] button.btn"); await H.wait_for_timeout(500)
        print("hours saved:", json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1'].get('offHrs'), "| chips:", await H.locator(".offchip").count())
        await H.fill("form[data-form=hoff] [name=from]",D(1)); await H.check("form[data-form=hoff] input[value=hours]"); await H.select_option("form[data-form=hoff] [name=a]","9"); await H.select_option("form[data-form=hoff] [name=b]","12"); await H.click("form[data-form=hoff] button.btn"); await H.wait_for_timeout(400)
        print("hours conflict msg:", (await H.inner_text("form[data-form=hoff] #ferr")).strip()[:80])
        await H.click("[data-act=htab][data-id=jobs]"); await H.wait_for_timeout(300)
        # day toggle on D+7
        await H.click(f"[data-act=hday][data-id='{D(7)}']") if await H.locator(f"[data-act=hday][data-id='{D(7)}']").count() else None
        await H.wait_for_timeout(300)
        if await H.locator("[data-act=offtoggle]").count():
            await H.click("[data-act=offtoggle]"); await H.wait_for_timeout(500); print("toggled day D+7 off:", D(7) in json.loads(await H.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']['off'])
        await H.screenshot(path="ho_helper.png",full_page=True)
        # ADMIN
        A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(800); await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.click("[data-act=tab][data-id=helpers]"); await A.wait_for_timeout(400); print("admin list shows off:", "Off:" in await A.inner_text("#main"))
        await A.click("[data-act=tab][data-id=requests]"); await A.select_option("[data-filter=status]","all"); await A.wait_for_timeout(300); await A.click("#main [data-act=open][data-id=b3]"); await A.wait_for_timeout(500)
        opt=await A.evaluate("(()=>{const o=[...document.querySelectorAll('dialog select[name=providerId] option')].find(x=>x.value==='P1');return o?{t:o.textContent.trim(),dis:o.disabled}:null})()"); print("assign option on off-day:", opt)
        await A.keyboard.press("Escape"); await A.wait_for_timeout(300)
        # block with upcoming jobs
        await A.click("[data-act=tab][data-id=helpers]"); await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(400)
        print("acct control:", "Account control" in await A.inner_text("dialog"))
        await A.click("dialog [data-act=blockdlg]"); await A.wait_for_timeout(400); print("block dialog warns jobs:", "upcoming jobs are assigned" in await A.inner_text("dialog"))
        await A.fill("#blkNote","On hold while we check your documents"); await A.click("dialog [data-act=doblock]"); await A.wait_for_timeout(600)
        pv=json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']; print("blocked:", pv.get('blocked'), pv.get('active'), pv.get('blockNote'), "| off kept:", pv.get('off'))
        await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(300); print("badge/blocked shown:", "Blocked" in await A.inner_text("dialog")); await A.keyboard.press("Escape")
        await H.reload(); await H.wait_for_timeout(1800); hm=await H.inner_text("#main")
        print("helper banner:", "on hold" in hm.lower(), "| note shown:", "documents" in hm, "| accept/checkin buttons:", await H.locator("[data-act=jobaccept],[data-act=checkdlg]").count())
        # remove with jobs -> refused
        await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(300); await A.click("dialog [data-act=removedlg]"); await A.wait_for_timeout(300)
        print("remove refused w/ jobs:", "Reassign these jobs" in await A.inner_text("dialog"), "| confirm btn:", await A.locator("dialog [data-act=doremove]").count()); await A.keyboard.press("Escape")
        # unblock
        await A.click("[data-act=editprov][data-id=P1]"); await A.click("dialog [data-act=unblockprov]"); await A.wait_for_timeout(500)
        pv=json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']; print("unblocked:", pv.get('blocked'), pv.get('active'))
        # cancel jobs then remove
        d2=json.loads(await A.evaluate("localStorage.getItem('mock.db')"))
        for k in ('b1','b2'): d2['taopo_v3/app/bookings'][k]['status']='cancelled'
        await A.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(d2)); await A.reload(); await A.wait_for_timeout(1500)
        await A.click("[data-act=tab][data-id=helpers]"); await A.click("[data-act=editprov][data-id=P1]"); await A.click("dialog [data-act=removedlg]"); await A.wait_for_timeout(300); await A.click("dialog [data-act=doremove]"); await A.wait_for_timeout(600)
        pv=json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']; print("removed:", pv.get('removed'), pv.get('blocked'), pv.get('active'))
        hl=await A.inner_text("#main"); print("hidden from list:", "Ana" not in hl.split("Removed")[0], "| Removed toggle:", "Removed (1)" in hl)
        await A.click("[data-act=hrm]"); await A.wait_for_timeout(300); print("removed list shows Ana:", "Ana" in await A.inner_text("#main"))
        await H.reload(); await H.wait_for_timeout(1800); await H.goto(U+"#helper"); await H.wait_for_timeout(800); print("helper sees closed:", "Helper account closed" in await H.inner_text("#main"), "| bottom nav has Jobs/Dashboard:", "Dashboard" in await H.inner_text("#bottom"))
        await A.click("[data-act=editprov][data-id=P1]"); await A.click("dialog [data-act=restoreprov]"); await A.wait_for_timeout(500)
        pv=json.loads(await A.evaluate("localStorage.getItem('mock.db')"))['taopo_v3/app/providers']['P1']; print("restored:", pv.get('removed'), pv.get('blocked'), pv.get('active'))
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
