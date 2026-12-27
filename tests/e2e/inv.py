import asyncio, json, datetime, time
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
MN=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
D=lambda n:(MN+datetime.timedelta(days=n)).isoformat()
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def getdb(P): return json.loads(await P.evaluate("localStorage.getItem('mock.db')"))
async def setdb(P,db): await P.evaluate("d=>localStorage.setItem('mock.db',d)",json.dumps(db))
async def tab(A,t): await A.click(f"[data-act=tab][data-id={t}]"); await A.wait_for_timeout(350)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":430,"height":950}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]"); await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.wait_for_timeout(1200); await A.wait_for_timeout(1500)
        H=await newpage(ctx,errs,"HELP"); await signup(H,"ana@test.ph")
        E2=await newpage(ctx,errs,"EMP"); await signup(E2,"ben@test.ph")
        B=await newpage(ctx,errs,"BO"); await signup(B,"carla@test.ph")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph")
        us=json.loads(await A.evaluate("localStorage.getItem('mock.users')")); hu=us['ana@test.ph']['uid']; eu=us['ben@test.ph']['uid']; bu=us['carla@test.ph']['uid']; cu=us['maria@test.ph']['uid']
        db=await getdb(A); now=int(time.time()*1000)
        prov=lambda i,n,uid,**k:{'id':i,'name':n,'phone':'0917000'+i,'skills':['clean'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':18,'rush':True,'kind':'staff','uid':uid,'active':True,'verified':True,'payout':'GCash','payoutAcct':'09171234567',**k}
        db['taopo_v3/app/providers']={'P1':prov('P1','Ana Cruz',hu),'P2':prov('P2','Ben Santos',eu,emp='employee',tin='123-456-789',sss='34-1234567-8'),'P3':prov('P3','Carla Reyes',bu,kind='backoffice',emp='employee',role='hr',salary=30000,skills=[],areas=[],days=['Mon','Tue','Wed','Thu','Fri'],)}
        def bk(i,pid,puid,amt,st='completed',pay='paid',**k):
            return dict(id=i,uid=cu,serviceId='hour',serviceName='Cleaning by the hour',cat='clean',unit='hour',qty=3,helpers=1,sel=[],extra=0,rush=False,rushFee=0,estimate=amt,total=amt,area='Makati',date=D(-3),time='10:00',name='Maria Santos',phone='09171234567',address='Unit 5, Salcedo',landmark='',method='GCash',payRef='GC123456',payOk=True,status=st,paymentStatus=pay,paidAmount=amt if pay=='paid' else 0,providerId=pid,providerUid=puid,providerName='Ana Cruz' if pid=='P1' else 'Ben Santos',helperResp='accepted',finalAmount=amt,history=[{'status':'requested','at':now}],createdAt=now-1000,updatedAt=now-1000)|k
        db['taopo_v3/app/bookings']={'old':bk('old','P1','STALEUID',750,pay='unpaid',method='Cash',payRef=''),'b2':bk('b2','P1',hu,1500),'b3':bk('b3','P2',eu,24000),'b4':bk('b4','P2',eu,9000)}
        db['taopo_v3/app/bookings']['old']['payOk']=False
        await setdb(A,db)
        for P in (A,H,E2,B,C): await P.reload()
        await A.wait_for_timeout(1800)
        # ---- company details + payroll settings
        await tab(A,"billing"); print("billing warn:", "Add your company details" in await A.inner_text("#main"))
        await A.fill("form[data-form=co] [name=name]","Tao Po Home Services Inc."); await A.fill("form[data-form=co] [name=tin]","010-234-567-00000"); await A.fill("form[data-form=co] [name=addr]","12F Ayala Ave, Makati City 1226")
        await A.fill("form[data-form=co] [name=email]","hello@taopo.ph"); await A.fill("form[data-form=co] [name=ptu]","Acknowledgment Certificate No. 0000-0000-0000 · Series INV-000001 to INV-999999")
        await A.click("form[data-form=co] button.btn"); await A.wait_for_timeout(1200)
        st=(await getdb(A))['taopo_v3/app/settings']['main']; print("co saved:", st.get('co',{}).get('name'), st.get('co',{}).get('vat'))
        inv=(await getdb(A)).get('taopo_v3/app/invoices',{}); print("invoices after co saved (auto):", sorted((v['no'],k) for k,v in inv.items()))
        # ---- Record payment (legacy unpaid with stale helper link)
        await tab(A,"requests"); await A.select_option("select[data-filter=status]","all"); await A.wait_for_timeout(300)
        await A.click("[data-act=open][data-id=old]"); await A.wait_for_timeout(400); await A.click("dialog [data-act=markpaid]"); await A.wait_for_timeout(300)
        print("recpay dialog:", await A.locator("dialog form[data-form=recpay]").count())
        await A.fill("dialog [name=ref]","ab"); await A.click("dialog form[data-form=recpay] button.btn"); await A.wait_for_timeout(300); print("short ref error:", (await A.inner_text("dialog #ferr"))[:60])
        await A.select_option("dialog [name=method]","Cash"); await A.fill("dialog [name=ref]","cash-001"); await A.click("dialog form[data-form=recpay] button.btn"); await A.wait_for_timeout(900)
        o=(await getdb(A))['taopo_v3/app/bookings']['old']; print("recorded:", o['paymentStatus'], o['paidAmount'], o['method'], o['payRef'], o['payOk'], "uid healed:", o['providerUid']==hu)
        await A.wait_for_timeout(800); inv=(await getdb(A)).get('taopo_v3/app/invoices',{}); print("invoices now:", sorted((v['no'],k) for k,v in inv.items()), "counter:", (await getdb(A)).get('taopo_v3/app/counters',{}))
        # ---- customer sees invoice
        await C.reload(); await C.wait_for_timeout(1500); await C.goto(U+"#account"); await C.wait_for_timeout(600)
        print("cust inv tab:", await C.locator("[data-act=at][data-id=inv]").count()); await C.click("[data-act=at][data-id=inv]"); await C.wait_for_timeout(300)
        print("cust invoices:", (await C.inner_text("#main")).count("INV-"))
        await C.goto(U+"#invoice/b2"); await C.wait_for_timeout(600); await C.locator("article.inv").screenshot(path="/tmp/taopo_invoice.png")
        print("invoice page:", (await C.inner_text("article.inv"))[:300].replace("\n"," | "))
        # ---- payroll settings
        await tab(A,"payroll"); await A.click("details.panel:has(form[data-form=prs]) summary"); await A.fill("form[data-form=prs] [name=sss]","03-1234567-8"); await A.click("form[data-form=prs] button.btn"); await A.wait_for_timeout(800)
        await tab(A,"payroll"); txt=await A.inner_text("#main"); print("payroll due rows:", txt.count("jobs"), "| bo listed:", "Carla Reyes" in txt)
        # freelancer pay
        await A.click("[data-act=payout][data-id=P1]"); await A.wait_for_timeout(400)
        print("freelancer preview:", (await A.inner_text("#payPrev")).replace("\n"," | ")[:220])
        await A.fill("dialog [name=adj]","100"); await A.wait_for_timeout(200); print("after adj:", (await A.inner_text("#payPrev")).replace("\n"," | ")[-60:])
        await A.click("dialog form[data-form=pay] button.btn"); await A.wait_for_timeout(900)
        # employee pay
        await tab(A,"payroll"); await A.click("[data-act=payout][data-id=P2]"); await A.wait_for_timeout(400)
        await A.fill("dialog [name=ot]","1500"); await A.fill("dialog [name=allow]","1000"); await A.fill("dialog [name=odl]","Cash advance"); await A.fill("dialog [name=oda]","500"); await A.wait_for_timeout(200)
        print("employee preview:", (await A.inner_text("#payPrev")).replace("\n"," | "))
        await A.click("dialog form[data-form=pay] button.btn"); await A.wait_for_timeout(900)
        # backoffice payroll
        await tab(A,"payroll"); await A.click("[data-act=salary][data-id=P3]"); await A.wait_for_timeout(400)
        print("bo preview:", (await A.inner_text("#payPrev")).replace("\n"," | "))
        await A.click("dialog form[data-form=pay] button.btn"); await A.wait_for_timeout(900)
        d=await getdb(A); ps=d.get('taopo_v3/app/payslips',{}); po=d.get('taopo_v3/app/payouts',{})
        for s in ps.values(): print("PAYSLIP", s['name'], s['emp'], "gross",s['gross'],"ded",[(x['k'],x['a']) for x in s['deductions']],"net",s['net'],"er",[(x['k'],x['a']) for x in s['employer']], "ytd13", s['ytd']['thirteenth'])
        print("payouts:", [(x['providerName'],x['amount']) for x in po.values()])
        await tab(A,"payroll"); print("remit panel:", [l for l in (await A.inner_text("#main")).split("\n") if l.startswith(("SSS","PhilHealth","Pag-IBIG","Withholding","EWT"))][:6])
        await A.locator("#main").screenshot(path="/tmp/taopo_payroll.png")
        # ---- helper side
        await H.reload(); await H.wait_for_timeout(1500); await H.goto(U+"#helper"); await H.wait_for_timeout(500); await H.click("[data-act=htab][data-id=earn]"); await H.wait_for_timeout(400)
        print("helper payslips:", (await H.inner_text("#main")).count("PS-"), "| upcoming panel:", await H.locator(".slipup").count())
        sid=[k for k,v in ps.items() if v['name']=='Ana Cruz'][0]
        await H.goto(U+"#payslip/"+sid); await H.wait_for_timeout(500); await H.locator("article.slip").screenshot(path="/tmp/taopo_slip_free.png")
        await H.goto(U+"#helper"); await H.wait_for_timeout(300); await H.click("[data-act=htab][data-id=me]"); await H.wait_for_timeout(300); print("profile slips:", (await H.inner_text("#main")).count("PS-"))
        await H.fill("form[data-form=hprofile] [name=tin]","987-654-321"); await H.click("form[data-form=hprofile] button.btn.block"); await H.wait_for_timeout(600); print("helper tin saved:", (await getdb(H))['taopo_v3/app/providers']['P1'].get('tin'))
        E2s=[k for k,v in ps.items() if v['name']=='Ben Santos'][0]
        await E2.reload(); await E2.wait_for_timeout(1500); await E2.goto(U+"#payslip/"+E2s); await E2.wait_for_timeout(500); await E2.locator("article.slip").screenshot(path="/tmp/taopo_slip_emp.png")
        await B.reload(); await B.wait_for_timeout(1500); await B.goto(U+"#helper"); await B.wait_for_timeout(600)
        print("BO dash:", (await B.inner_text("#main"))[:200].replace("\n"," | "), "| nav:", (await B.inner_text("#bottom")).replace("\n"," "))
        await B.locator("#main").screenshot(path="/tmp/taopo_bo_dash.png")
        # ---- backoffice application
        N=await newpage(ctx,errs,"NEW"); await signup(N,"dan@test.ph","#helper"); await N.goto(U+"#helper"); await N.wait_for_timeout(500)
        await N.click("[data-act=hk][data-v=backoffice]"); await N.wait_for_timeout(300)
        print("BO form: skills", await N.locator("form[data-form=apply] [name=skills]").count(), "| role select", await N.locator("form[data-form=apply] [name=role]").count())
        await N.evaluate("()=>{const i=document.getElementById('photoVal');i.value='data:image/jpeg;base64,AAAA'}")
        await N.fill("form[data-form=apply] [name=name]","Dan Lim"); await N.fill("form[data-form=apply] [name=phone]","09175550000"); await N.select_option("form[data-form=apply] [name=role]","it")
        await N.check("form[data-form=apply] [name=agree]"); await N.click("form[data-form=apply] button.btn.block"); await N.wait_for_timeout(900)
        ap=(await getdb(N))['taopo_v3/app/applications']; a=[v for v in ap.values() if v['name']=='Dan Lim'][0]; print("BO app:", a['kind'], a['role'], a['skills'], a['areas'])
        await A.reload(); await A.wait_for_timeout(1500); await tab(A,"apps"); print("apps row:", [l for l in (await A.inner_text("#main")).split("\n") if "Dan Lim" in l])
        await A.click(f"[data-act=openapp][data-id='{a['id']}']"); await A.wait_for_timeout(300)
        await A.click("dialog button:has-text('Approve')"); await A.wait_for_timeout(900)
        pv=[v for v in (await getdb(A))['taopo_v3/app/providers'].values() if v['name']=='Dan Lim'][0]; print("approved provider:", pv['kind'], pv.get('emp'), repr(pv.get('role')), pv.get('rolePref'))
        await tab(A,"helpers"); await A.click("[data-act=hcat][data-id=bo]"); await A.wait_for_timeout(300); print("BO list:", (await A.inner_text("#main")).count("Backoffice"), [l for l in (await A.inner_text("#main")).split("\n") if "Employee" in l][:3])
        await A.click(f"[data-act=editprov][data-id={pv['id']}]"); await A.wait_for_timeout(300); print("role select default:", await A.locator("dialog [name=role]").input_value())
        await A.evaluate("document.querySelector('dialog form[data-form=prov]').requestSubmit()"); await A.wait_for_timeout(700)
        print("role assigned:", [v for v in (await getdb(A))['taopo_v3/app/providers'].values() if v['name']=='Dan Lim'][0].get('role'))
        # job assignment excludes backoffice
        await tab(A,"requests"); await A.click("[data-act=open][data-id=b2]") if False else None
        print("ERRS:", [x for x in errs if 'favicon' not in x][:6]); await b.close()
asyncio.run(main())
