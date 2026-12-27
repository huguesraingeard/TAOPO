import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
MN=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
D=lambda n:(MN+datetime.timedelta(days=n)).isoformat()
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def book(C,date_i=2):
    await C.goto(U+"#cat/clean"); await C.wait_for_timeout(500); await C.click("[data-act=pick][data-id=hour]"); await C.wait_for_timeout(300)
    await C.click("[data-act=tobook]"); await C.wait_for_timeout(300); await C.click(f".day >> nth={date_i}"); await C.click(".time >> nth=3"); await C.click("[data-act=towhen]"); await C.wait_for_timeout(300)
    await C.fill("[name=name]","Maria Santos"); await C.fill("[name=phone]","09171234567"); await C.fill("[name=address]","Unit 5 Makati"); await C.click("form[data-form=details] .btnrow button"); await C.wait_for_timeout(400)
def bks(db): return db['taopo_v3/app/bookings']
async def getdb(P): return json.loads(await P.evaluate("localStorage.getItem('mock.db')"))
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]"); await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.wait_for_timeout(1200); await A.wait_for_timeout(1500)
        await A.click("[data-act=tab][data-id=finance]"); await A.wait_for_timeout(300)
        await A.fill("[data-filter=payGcash]","Tao Po · 0917 000 1111"); await A.press("[data-filter=payGcash]","Tab"); await A.wait_for_timeout(500)
        print("settings payGcash:", (await getdb(A))['taopo_v3/app/settings']['main'].get('payGcash'))
        H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph")
        us=json.loads(await H.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']
        db=await getdb(A)
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana','phone':'0917000','skills':['clean'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True}}
        now=int(time.time()*1000)
        db['taopo_v3/app/bookings']={'old':dict(id='old',uid='x',serviceId='hour',serviceName='Hourly cleaning',cat='clean',unit='hour',qty=3,helpers=1,rush=False,rushFee=0,estimate=750,total=750,area='Makati',date=D(4),time='10:00',name='Old',phone='0917',address='A',landmark='',method='Cash',status='confirmed',paymentStatus='unpaid',paidAmount=0,providerId='P1',providerUid=hu,providerName='Ana',helperResp='accepted',finalAmount=750,history=[{'status':'requested','at':now}],createdAt=now,updatedAt=now)}
        await A.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db)); await A.reload(); await H.reload(); await C.reload(); await A.wait_for_timeout(1500)
        # ---- customer checkout
        await book(C)
        txt=await C.inner_text("#main"); print("pay page:", "Pay now to reserve" in txt, "Cash" in txt, "| paybox:", (await C.inner_text("#payBox")).replace("\n"," "), "| btn:", (await C.inner_text("[data-act=confirm]")))
        await C.check("#agree"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(500); print("no ref ->", (await C.inner_text("#ferr")).strip()[:70])
        await C.click("input[name=method][value=Maya]"); await C.wait_for_timeout(200); print("maya box:", (await C.inner_text("#payBox")).replace("\n"," ")[:80])
        await C.click("input[name=method][value=GCash]"); await C.fill("#payRef","1029 3847 5612"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(1000)
        print("done page:", (await C.inner_text("#main"))[:160].replace("\n"," "))
        nb=[x for x in bks(await getdb(C)).values() if x['id']!='old'][0]
        print("new booking:", nb['method'], nb['paymentStatus'], nb['paidAmount'], nb['finalAmount'], nb['payRef'], nb['payOk'])
        # ---- admin: confirm locked, assign, helper accepts -> stays requested; payment ok -> confirmed
        await A.reload(); await A.wait_for_timeout(1500); await A.click("[data-act=tab][data-id=requests]"); await A.wait_for_timeout(300)
        print("admin rows:", (await A.inner_text("#main")).count("Check payment"), "check-payment tags,", (await A.inner_text("#main")).count("Unpaid"), "unpaid tags")
        await A.click(f"[data-act=open][data-id='{nb['id']}']"); await A.wait_for_timeout(400)
        opts=await A.locator("dialog select[name=status] option").all_inner_texts(); print("status options before payment check:", opts, "| lock hint:", await A.locator("dialog .hint.red").count())
        await A.select_option("dialog select[name=providerId]","P1"); await A.evaluate("document.querySelector('dialog form[data-form=assign]').requestSubmit()"); await A.wait_for_timeout(700)
        await H.reload(); await H.wait_for_timeout(1200); await H.goto(U+"#helper"); await H.wait_for_timeout(700)
        await H.click(f"[data-act=jobaccept][data-id='{nb['id']}']"); await H.wait_for_timeout(600)
        x=bks(await getdb(H))[nb['id']]; print("after helper accept (unchecked payment):", x['status'], x['helperResp'])
        await A.reload(); await A.wait_for_timeout(1500); await A.click("[data-act=tab][data-id=requests]"); await A.click(f"[data-act=open][data-id='{nb['id']}']"); await A.wait_for_timeout(400)
        print("payok btn:", (await A.inner_text("dialog [data-act=payok]")))
        await A.click("dialog [data-act=payok]"); await A.wait_for_timeout(600)
        x=bks(await getdb(A))[nb['id']]; print("after payment checked:", x['status'], x['payOk'], [h['status'] for h in x['history']])
        # ---- legacy unpaid: record payment
        A.once("dialog", lambda d: asyncio.ensure_future(d.accept("CASH 0001")))
        await A.click("[data-act=open][data-id=old]"); await A.wait_for_timeout(400)
        print("legacy status opts:", await A.locator("dialog select[name=status] option").all_inner_texts())
        await A.click("dialog [data-act=markpaid]"); await A.wait_for_timeout(300); await A.fill("dialog [name=ref]","CASH 0001"); await A.click("dialog form[data-form=recpay] button.btn"); await A.wait_for_timeout(700)
        x=bks(await getdb(A))['old']; print("legacy after record:", x['paymentStatus'], x['paidAmount'], x.get('payRef'), x.get('payOk'))
        # ---- customer cancels paid booking -> refund due
        C.once("dialog", lambda d: (print("cancel prompt:", d.message), asyncio.ensure_future(d.accept()))[1])
        await C.goto(U+"#account"); await C.wait_for_timeout(700); await C.click("[data-act=cancel]"); await C.wait_for_timeout(700)
        print("card after cancel:", [l for l in (await C.inner_text("#main")).split("\n") if "refund" in l.lower()][:1])
        await A.reload(); await A.wait_for_timeout(1500); await A.click("[data-act=tab][data-id=requests]"); await A.wait_for_timeout(300)
        await A.select_option("select[data-filter=status]","all") if await A.locator("select[data-filter=status]").count() else None
        await A.wait_for_timeout(300); print("refund due tag:", (await A.inner_text("#main")).count("Refund due"))
        # ---- employee vs freelance
        await A.click("[data-act=tab][data-id=providers]") if await A.locator("[data-act=tab][data-id=providers]").count() else await A.click("[data-act=tab][data-id=helpers]")
        await A.wait_for_timeout(300); print("helper row:", (await A.inner_text("#main .arow")).split("\n")[1][:40])
        await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(300); await A.select_option("dialog [name=emp]","employee")
        await A.evaluate("document.querySelector('dialog form[data-form=prov]').requestSubmit()"); await A.wait_for_timeout(700)
        print("emp saved:", (await getdb(A))['taopo_v3/app/providers']['P1'].get('emp'))
        await H.reload(); await H.wait_for_timeout(1300); await H.goto(U+"#helper"); await H.wait_for_timeout(500)
        await H.click("[data-act=htab][data-id=avail]"); await H.wait_for_timeout(300)
        print("employee avail: form", await H.locator("form[data-form=hoff]").count(), "| request btn", await H.locator("#main [data-act=hcontact]").count(), "| text:", "set by Tao Po" in await H.inner_text("#main"))
        await H.locator("#main").screenshot(path="/tmp/taopo_emp_avail.png")
        await H.click("[data-act=htab][data-id=me]"); await H.wait_for_timeout(300)
        print("employee profile day chips:", await H.locator("form[data-form=hprofile] [name=days]").count())
        await H.fill("form[data-form=hprofile] [name=name]","Ana Reyes"); await H.click("form[data-form=hprofile] button.btn.block"); await H.wait_for_timeout(600)
        pv=(await getdb(H))['taopo_v3/app/providers']['P1']; print("employee profile save:", pv['name'], pv['days'][:2], pv['from'], pv['to'])
        # admin sets day off for employee
        await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(300); await A.click("dialog [data-act=admoff]"); await A.wait_for_timeout(300)
        await A.fill("dialog form[data-form=hoff] [name=from]",D(9)); await A.fill("dialog form[data-form=hoff] [name=to]",D(10)); await A.click("dialog form[data-form=hoff] button.btn"); await A.wait_for_timeout(700)
        pv=(await getdb(A))['taopo_v3/app/providers']['P1']; print("admin set off:", pv.get('off'), "| chips in dialog:", await A.locator("dialog .offchip").count())
        await A.click("dialog .offchip [data-act=offdel]"); await A.wait_for_timeout(600); print("admin removed off:", (await getdb(A))['taopo_v3/app/providers']['P1'].get('off'))
        await A.locator("dialog").screenshot(path="/tmp/taopo_adm_off.png")
        # freelance back
        await A.click("[data-act=close]"); await A.click("[data-act=editprov][data-id=P1]"); await A.wait_for_timeout(300); await A.select_option("dialog [name=emp]","freelance")
        await A.evaluate("document.querySelector('dialog form[data-form=prov]').requestSubmit()"); await A.wait_for_timeout(600)
        await H.reload(); await H.wait_for_timeout(1300); await H.goto(U+"#helper"); await H.click("[data-act=htab][data-id=avail]"); await H.wait_for_timeout(300)
        print("freelance avail form:", await H.locator("form[data-form=hoff]").count())
        await C.goto(U+"#book"); await book(C); await C.screenshot(path="/tmp/taopo_pay_page.png",full_page=True)
        print("ERRS:",errs[:5]); await b.close()
asyncio.run(main())
