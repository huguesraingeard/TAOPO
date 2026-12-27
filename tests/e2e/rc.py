import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
MN=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
D=lambda n:(MN+datetime.timedelta(days=n)).isoformat()
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def getdb(P): return json.loads(await P.evaluate("localStorage.getItem('mock.db')"))
async def tab(A,t): await A.click(f"[data-act=tab][data-id={t}]"); await A.wait_for_timeout(350)
def bks(d): return d['taopo_v3/app/bookings']
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":430,"height":950}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]"); await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(2500)
        sv=(await getdb(A)).get('taopo_v3/app/services',{}); print("auto-published services:", len(sv), "babysit" in sv, "eldvisit" in sv)
        H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph")
        us=json.loads(await A.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']; cu=us['maria@test.ph']['uid']
        db=await getdb(A); now=int(time.time()*1000)
        db['taopo_v3/app/providers']={'P1':{'id':'P1','name':'Ana Cruz','phone':'0917000','skills':['clean','baby'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':hu,'active':True,'verified':True},
                                      'P2':{'id':'P2','name':'Bea Lim','phone':'0917001','skills':['clean'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':'x2','active':True,'verified':True}}
        db['taopo_v3/app/bookings']={'past':dict(id='past',uid=cu,serviceId='hour',serviceName='Cleaning by the hour',cat='clean',unit='hour',qty=3,helpers=1,sel=[],extra=0,rush=False,rushFee=0,estimate=750,total=750,area='Makati',date=D(-7),time='10:00',name='Maria Santos',phone='09171234567',address='Unit 5',landmark='',notes='',method='GCash',payRef='GC1111',payOk=True,status='completed',paymentStatus='paid',paidAmount=750,providerId='P1',providerUid=hu,providerName='Ana Cruz',helperResp='accepted',finalAmount=750,history=[{'status':'requested','at':now-9e8},{'status':'completed','at':now-8e8}],createdAt=now-9e8,updatedAt=now-8e8)}
        await A.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db))
        for P in (A,H,C): await P.reload()
        await C.wait_for_timeout(1500)
        await C.goto(U+"#home"); await C.wait_for_timeout(400); txt=await C.inner_text("#main"); print("home cats:", "Babysitting" in txt, "Elder care" in txt)
        # weekly booking with Ana
        await C.goto(U+"#cat/clean"); await C.wait_for_timeout(400); await C.click("[data-act=pick][data-id=hour]"); await C.wait_for_timeout(300); await C.click("[data-act=tobook]"); await C.wait_for_timeout(300)
        await C.click(".day >> nth=2"); await C.click(".time >> nth=3"); await C.wait_for_timeout(200)
        print("repeat chips:", await C.locator("[data-act=freq]").count(), "| helper chips:", await C.locator("[data-act=prefh]").count())
        await C.click("[data-act=freq][data-v=weekly]"); await C.click("[data-act=visits][data-v='4']"); await C.click("[data-act=prefh][data-id=P1]"); await C.wait_for_timeout(200)
        print("dates preview:", await C.inner_text(".recdates"), "| sticky:", (await C.inner_text(".sticky")).replace("\n"," "))
        await C.locator("#main").screenshot(path="/tmp/taopo_rec_when.png")
        await C.click("[data-act=towhen]"); await C.wait_for_timeout(300)
        await C.fill("[name=name]","Maria Santos"); await C.fill("[name=phone]","09171234567"); await C.fill("[name=address]","Unit 5 Makati"); await C.click("form[data-form=details] .btnrow button"); await C.wait_for_timeout(400)
        print("pay btn:", await C.inner_text("[data-act=confirm]"))
        await C.fill("#payRef","GC77778888"); await C.check("#agree"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(1200)
        print("done:", [l for l in (await C.inner_text("#main")).split("\n") if "visits booked" in l])
        L=sorted([x for x in bks(await getdb(C)).values() if x.get('seriesId')],key=lambda x:x['seriesIdx'])
        print("series:", [(x['seriesIdx'],x['date'],x['total'],x['payRef'],x['prefHelper'],x['wk'],x['wkEnd']) for x in L])
        # admin: assign Ana to all + payment check
        await A.reload(); await A.wait_for_timeout(1500); await tab(A,"requests")
        print("admin row:", [l for l in (await A.inner_text("#main")).split("\n") if "🔁" in l][:1])
        await A.click(f"[data-act=open][data-id='{L[0]['id']}']"); await A.wait_for_timeout(400)
        print("preselected:", await A.locator("dialog select[name=providerId]").input_value(), "| assignall btn:", await A.inner_text("dialog [data-act=assignall]"))
        await A.locator("dialog").screenshot(path="/tmp/taopo_rec_admin.png")
        await A.click("dialog [data-act=assignall]"); await A.wait_for_timeout(1200)
        L=sorted([x for x in bks(await getdb(A)).values() if x.get('seriesId')],key=lambda x:x['seriesIdx']); print("assigned:", [x['providerName'] for x in L])
        await A.click(f"[data-act=open][data-id='{L[0]['id']}']"); await A.wait_for_timeout(400); await A.click("dialog [data-act=payok]"); await A.wait_for_timeout(1500)
        L=sorted([x for x in bks(await getdb(A)).values() if x.get('seriesId')],key=lambda x:x['seriesIdx']); print("payOk:", [x['payOk'] for x in L])
        # helper accepts all
        await H.reload(); await H.wait_for_timeout(1500); await H.goto(U+"#helper"); await H.wait_for_timeout(500)
        dd=L[0]['date']
        if not await H.locator(f"[data-act=wkday][data-id='{dd}']").count(): await H.click("[data-act=wknav][data-id='1']"); await H.wait_for_timeout(300)
        await H.click(f"[data-act=wkday][data-id='{dd}'] >> nth=0"); await H.wait_for_timeout(300)
        print("accept-all btn:", await H.locator("[data-act=acceptseries]").count()); await H.click("[data-act=acceptseries] >> nth=0"); await H.wait_for_timeout(1500)
        L=sorted([x for x in bks(await getdb(H)).values() if x.get('seriesId')],key=lambda x:x['seriesIdx']); print("after accept all:", [(x['status'],x['helperResp']) for x in L])
        # customer: move visit 2, cancel visit 3, cancel rest
        await C.reload(); await C.wait_for_timeout(1500); await C.goto(U+"#account"); await C.wait_for_timeout(600)
        await C.click(f"[data-act=move][data-id='{L[1]['id']}']"); await C.wait_for_timeout(300)
        opts=await C.locator("dialog select[name=date] option").all_inner_texts(); print("move days:", len(opts))
        nd=await C.evaluate("()=>[...document.querySelectorAll('dialog select[name=date] option')].map(o=>o.value).find(v=>v!==document.querySelector('dialog select[name=date]').value)")
        await C.select_option("dialog select[name=date]",nd); await C.select_option("dialog select[name=time]","15:00"); await C.click("dialog form[data-form=move] button.btn"); await C.wait_for_timeout(800)
        x=bks(await getdb(C))[L[1]['id']]; print("moved:", x['date'], x['time'], x['status'], x['helperResp'], x['movedFrom'], "| hist", [h['status'] for h in x['history']])
        C.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await C.click(f"[data-act=cancel][data-id='{L[2]['id']}']"); await C.wait_for_timeout(800)
        print("visit3:", bks(await getdb(C))[L[2]['id']]['status'])
        C.once("dialog", lambda d: (print("cancel-all prompt:", d.message), asyncio.ensure_future(d.accept()))[1])
        await C.click(f"[data-act=cancelrest][data-id='{L[0]['id']}']"); await C.wait_for_timeout(1500)
        L=sorted([x for x in bks(await getdb(C)).values() if x.get('seriesId')],key=lambda x:x['seriesIdx']); print("after cancel all:", [x['status'] for x in L])
        # babysitting once + book again with Ana
        await C.goto(U+"#cat/baby"); await C.wait_for_timeout(400); print("baby services:", await C.locator("[data-act=pick]").count())
        await C.goto(U+"#account"); await C.wait_for_timeout(500); await C.click("[data-act=at][data-id=past]"); await C.wait_for_timeout(300)
        await C.click("[data-act=againwith][data-id=past]"); await C.wait_for_timeout(400); await C.click("[data-act=tobook]"); await C.wait_for_timeout(300)
        print("pref preselected:", await C.locator("[data-act=prefh].on").inner_text())
        await C.goto(U+"#svc/babysit"); await C.wait_for_timeout(400); await C.click("[data-act=tobook]"); await C.wait_for_timeout(300); await C.click(".day >> nth=3"); await C.click(".time >> nth=2"); await C.click("[data-act=towhen]"); await C.wait_for_timeout(300)
        await C.fill("[name=name]","Maria Santos"); await C.fill("[name=phone]","09171234567"); await C.fill("[name=address]","Unit 5 Makati"); await C.click("form[data-form=details] .btnrow button"); await C.wait_for_timeout(400)
        await C.fill("#payRef","GC55556666"); await C.check("#agree"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(1000)
        bb=[x for x in bks(await getdb(C)).values() if x['serviceId']=='babysit']; print("babysit booking:", [(x['total'],x['freq'],x['seriesN'],x['wk']) for x in bb])
        print("ERRS:", [x for x in errs if 'favicon' not in x][:6]); await b.close()
asyncio.run(main())
