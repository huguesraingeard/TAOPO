import os
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
BUILD=os.environ.get("TAOPO_ROOT",os.path.abspath(os.path.join(HERE,"..","..")))
MOCK=open(os.path.join(HERE,"mockfb2.js")).read()
async def route(r):
    u=r.request.url
    if "gstatic.com/firebasejs" in u:
        return await r.fulfill(body=MOCK if "app-compat" in u else "", content_type="text/javascript")
    if u.startswith("http://localhost:8766/"):
        p=u.split("localhost:8766/")[1].split("#")[0].split("?")[0] or "index.html"
        fp=os.path.join(BUILD,p)
        if os.path.exists(fp):
            ext=p.rsplit(".",1)[-1]
            ct={"html":"text/html","js":"text/javascript","css":"text/css","svg":"image/svg+xml","webp":"image/webp","jpeg":"image/jpeg","webmanifest":"application/manifest+json","png":"image/png"}.get(ext,"application/octet-stream")
            return await r.fulfill(body=open(fp,"rb").read(), content_type=ct)
        return await r.fulfill(status=404, body="")
    return await r.abort()
async def newpage(ctx, errs, name):
    p=await ctx.new_page()
    p.on("pageerror", lambda e: errs.append(f"{name} pageerror: {e}"))
    p.on("console", lambda m: errs.append(f"{name} {m.type}: {m.text}") if m.type in ("error","warning") else None)
    return p
