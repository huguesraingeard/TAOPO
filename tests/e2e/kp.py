import asyncio
from harness3 import *
U="http://localhost:8766/"
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=__import__("os").environ.get("CHROME","/usr/bin/google-chrome"))
        ctx=await b.new_context(viewport={"width":400,"height":900}); await ctx.route("**/*", route)
        errs=[]; C=await newpage(ctx,errs,"C"); await C.goto(U+"#home"); await C.wait_for_timeout(900)
        print("promo:", await C.locator(".kapromo").count())
        await C.locator(".kapromo").scroll_into_view_if_needed(); await C.screenshot(path="kp_home.png")
        await C.click(".kapromo"); await C.wait_for_timeout(600); print("hash:", await C.evaluate("location.hash")); await C.screenshot(path="kp_page.png",full_page=True)
        await C.click(".kacta button >> nth=0"); await C.wait_for_timeout(600); print("signed-out CTA opens dialog:", await C.locator("dialog[open]").count())
        await C.fill("dialog [name=email]","a@test.ph"); await C.fill("dialog [name=password]","secret123"); await C.click("dialog button[value=signup]"); await C.wait_for_timeout(1200)
        await C.goto(U+"#kapamilya"); await C.wait_for_timeout(700); await C.click(".kacta button >> nth=0"); await C.wait_for_timeout(700)
        print("hash:", await C.evaluate("location.hash"), "| tab on:", await C.inner_text(".tabs button.on"))
        print("order:", await C.evaluate("[...document.querySelectorAll('.page.narrow > *')].slice(0,6).map(e=>e.tagName+'.'+e.className+':'+e.textContent.slice(0,14)).join(' | ')"))
        await C.screenshot(path="kp_acct.png",full_page=True)
        await C.click("[data-act=at][data-id=profile]"); await C.wait_for_timeout(300); await C.screenshot(path="kp_prof.png",full_page=True)
        print("ERRS:",errs[:4]); await b.close()
asyncio.run(main())
