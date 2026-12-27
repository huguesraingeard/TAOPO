import asyncio, json, datetime
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]")
        await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1500)
        today=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=8)).date(); db=json.loads(await A.evaluate("localStorage.getItem('mock.db')") or '{}') 
        bk={}
        def mk(i,off,st,pay,total,prov,cat,rush=False,method='Cash',time='10:00'):
            d=(today+datetime.timedelta(days=off)).isoformat()
            bk[f'b{i}']=dict(id=f'b{i}',uid='u',serviceId='massage',serviceName='Relaxation massage',cat=cat,qty=1,helpers=1,rush=rush,rushFee=1000 if rush else 0,estimate=total,total=total,area='Makati',date=d,time='rush' if rush else time,name='Maria',phone='0917',address='x',method=method,status=st,paymentStatus=pay,paidAmount=total if pay=='paid' else 0,providerId=prov,providerName='Ana' if prov else '',finalAmount=total if st in('completed','confirmed','in_progress') else None,createdAt=1,updatedAt=1,history=[])
        mk(1,0,'requested','unpaid',900,'','beauty'); mk(2,0,'confirmed','unpaid',1500,'P1','clean',time='13:00'); mk(3,-2,'completed','paid',2000,'P1','clean',method='GCash')
        mk(4,-3,'completed','unpaid',1200,'P1','beauty'); mk(5,-1,'cancelled','unpaid',800,'','car'); mk(6,0,'requested','unpaid',2500,'','aircon',rush=True)
        db['taopo_v3/app/bookings']=bk; db['taopo_v3/app/providers']={'P1':dict(id='P1',name='Ana',phone='1',skills=['clean'],areas=['Makati'],days=['Mon'],**{'from':8,'to':18},rush=True,kind='staff',active=True,verified=True)}
        await A.evaluate("d=>localStorage.setItem('mock.db',d)", json.dumps(db)); await A.reload(); await A.wait_for_timeout(1800)
        await A.goto(U+"#admin"); await A.wait_for_timeout(800)
        await A.click("[data-act=tab][data-id=calendar]"); await A.wait_for_timeout(400); await A.screenshot(path="cal.png",full_page=True)
        print("ADMIN week cols:", await A.locator(".wk .wkcol").count(), "events:", await A.locator(".wkev").count(), "flagged:", await A.locator(".wkev.flag").count())
        await A.locator("#main").screenshot(path="/tmp/taopo_wk_admin.png")
        await A.click("[data-act=tab][data-id=finance]"); await A.wait_for_timeout(400); await A.screenshot(path="fin.png",full_page=True)
        print((await A.inner_text("#main"))[:520].replace("\n"," | "))
        print("ERRS:",errs[:5]); await b.close()
asyncio.run(main())
