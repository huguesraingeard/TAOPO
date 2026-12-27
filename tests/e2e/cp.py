import asyncio, json, datetime
from harness3 import *
U="http://localhost:8766/"; ADM="hugues.raingeard@gmail.com"
async def signup(P,email,h="#home"):
    await P.goto(U+h); await P.wait_for_timeout(700)
    await P.click("[data-act=signin]"); await P.fill("dialog [name=email]",email); await P.fill("dialog [name=password]","secret123"); await P.click("dialog button[value=signup]"); await P.wait_for_timeout(1100)
async def book(C,date_i=2):
    await C.goto(U+"#cat/clean"); await C.wait_for_timeout(500); await C.click("[data-act=pick][data-id=hour]"); await C.wait_for_timeout(300)
    await C.click("[data-act=tobook]"); await C.wait_for_timeout(300); await C.click(f".day >> nth={date_i}"); await C.click(".time >> nth=3"); await C.click("[data-act=towhen]"); await C.wait_for_timeout(300)
    await C.fill("[name=name]","Maria Santos"); await C.fill("[name=phone]","09171234567"); await C.fill("[name=address]","Unit 5 Makati"); await C.click("form[data-form=details] .btnrow button"); await C.wait_for_timeout(400)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; A=await newpage(ctx,errs,"ADMIN"); await A.goto(U+"#admin"); await A.wait_for_timeout(1000)
        await A.click("#main [data-act=signin]"); await A.fill("dialog [name=email]",ADM); await A.fill("dialog [name=password]","secret123"); await A.click("dialog button[value=signup]"); await A.wait_for_timeout(900)
        await A.click("[data-act=verify-send]"); await A.click("[data-act=verify-done]"); await A.wait_for_timeout(1800)
        await A.wait_for_timeout(1200); await A.wait_for_timeout(1500)
        await A.click("[data-act=tab][data-id=coupons]"); await A.click("[data-act=newcpn]"); await A.wait_for_timeout(300)
        today=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=8)).date(); end=(today+datetime.timedelta(days=7)).isoformat()
        await A.fill("dialog [name=code]","welcome10"); await A.fill("dialog [name=note]","Launch promo"); await A.fill("dialog [name=value]","10"); await A.fill("dialog [name=maxOff]","300")
        await A.fill("dialog [name=from]",today.isoformat()); await A.fill("dialog [name=to]",end); await A.fill("dialog [name=total]","2"); await A.select_option("dialog [name=audience]","first")
        await A.click("dialog label.chip:has-text('Cleaning')"); await A.screenshot(path="cp_form.png")
        await A.evaluate("document.querySelector('dialog form').requestSubmit()"); await A.wait_for_timeout(700)
        print("coupon saved:", (await A.inner_text("#main")).split("redemptions")[1][:200].replace("\n"," | "))
        await A.screenshot(path="cp_list.png")
        C=await newpage(ctx,errs,"CUST"); await signup(C,"maria@test.ph")
        await book(C); print("pay page has coupon box:", await C.locator("#cpIn").count())
        base=(await C.inner_text(".sum .total")).replace("\n"," "); print("before:", base)
        await C.fill("#cpIn","nope"); await C.click("[data-act=cpapply]"); await C.wait_for_timeout(500); print("bad code:", (await C.inner_text("#ferr")).strip() if await C.locator("#ferr").count() else (await C.inner_text("#toast")))
        await C.fill("#cpIn","welcome10"); await C.click("[data-act=cpapply]"); await C.wait_for_timeout(600)
        print("after:", (await C.inner_text(".sum")).replace("\n"," | ")[:200]); await C.screenshot(path="cp_pay.png",full_page=True)
        await C.fill("#payRef","GC12345678"); await C.check("#agree"); await C.click("[data-act=confirm]"); await C.wait_for_timeout(1000)
        db=json.loads(await C.evaluate("localStorage.getItem('mock.db')")); bk=list(db['taopo_v3/app/bookings'].values())[0]
        print("booking:", bk['estimate'], bk['total'], bk.get('couponCode'), bk.get('discount'), "| used:", db['taopo_v3/app/coupons']['WELCOME10']['used'], "| use docs:", list(db['taopo_v3/app/couponUser'].keys()))
        await book(C,3); await C.fill("#cpIn","WELCOME10"); await C.click("[data-act=cpapply]"); await C.wait_for_timeout(600)
        print("2nd try:", (await C.inner_text("#ferr")).strip())
        await A.reload(); await A.wait_for_timeout(1500); await A.click("[data-act=tab][data-id=coupons]"); print("admin list:", (await A.inner_text("#main .arow")).replace("\n"," | "))
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
