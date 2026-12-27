"""Verify the direct admin driver preview through the app on an iPad-size viewport."""
import asyncio, json, os
from harness3 import *
URL = 'http://localhost:8766/'
OWNER = 'hugues.raingeard@gmail.com'

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width':820,'height':1180},service_workers='block')
        await ctx.route('**/*',route)
        await ctx.add_init_script("""if(location.origin==='http://localhost:8766'){
          sessionStorage.setItem('mock.me', JSON.stringify({uid:'owner',email:'hugues.raingeard@gmail.com'}));
          localStorage.setItem('mock.verified.hugues.raingeard@gmail.com','1');
          localStorage.setItem('mock.db',JSON.stringify({}));
        }""")
        errs=[];p=await newpage(ctx,errs,'ADMIN')
        await p.goto(URL+'#admin')
        await p.get_by_role('button',name='Driver view · ADMIN1').wait_for()
        await p.wait_for_timeout(500)
        before=await p.evaluate('JSON.stringify(window.__mockWrites)')
        await p.get_by_role('button',name='Driver view · ADMIN1').click()
        await p.wait_for_url('**/#driver-preview')
        await p.get_by_text('Private driver preview').wait_for()
        assert await p.get_by_text('Driver itinerary',exact=True).is_visible()
        assert await p.locator('.route-stop').count()==2
        assert await p.get_by_text('Example stops are shown today',exact=False).is_visible()
        assert await p.get_by_role('link',name='Open route in Google Maps').is_visible()
        assert await p.locator('[data-driver-done]').first.is_disabled()
        await p.locator('[data-route-nav="1"]').click()
        assert await p.get_by_text('No stops scheduled').is_visible()
        await p.locator('[data-route-nav="0"]').click()
        assert await p.locator('.route-stop').count()==2
        await p.locator('#bottom [data-id="avail"]').click()
        assert await p.get_by_text('Your weekly hours').is_visible()
        assert await p.get_by_role('button',name='Request time off').is_disabled()
        await p.locator('#bottom [data-id="pay"]').click()
        assert await p.get_by_text('Payslips',exact=True).is_visible()
        await p.locator('#bottom [data-id="me"]').click()
        assert await p.get_by_role('button',name='Save profile').is_disabled()
        assert await p.locator('form[data-form=hprofile] input[name=name]').is_disabled()
        assert await p.evaluate('JSON.stringify(window.__mockWrites)')==before
        await p.get_by_role('link',name='Console',exact=True).click()
        await p.get_by_role('button',name='Helper view · ADMIN1').wait_for()
        assert await p.get_by_role('button',name='Driver view · ADMIN1').is_visible()
        assert not [e for e in errs if 'pageerror' in e],errs
        # A separate non-owner context cannot use this route.
        c=await browser.new_context(service_workers='block')
        await c.route('**/*',route)
        await c.add_init_script("""if(location.origin==='http://localhost:8766'){
          sessionStorage.setItem('mock.me', JSON.stringify({uid:'customer',email:'other@example.com'}));
          localStorage.setItem('mock.verified.other@example.com','1');
        }""")
        q=await c.new_page();await q.goto(URL+'#driver-preview')
        await q.get_by_text('The private driver preview is for ADMIN1.').wait_for()
        assert await q.get_by_text('Driver itinerary',exact=True).count()==0
        # Drivers use the same tablet navigation, with no ADMIN1 preview data.
        d=await browser.new_context(viewport={'width':820,'height':1180},service_workers='block')
        await d.route('**/*',route)
        await d.add_init_script('''if(location.origin==='http://localhost:8766'){
          sessionStorage.setItem('mock.me', JSON.stringify({uid:'driver',email:'driver@example.com'}));
          localStorage.setItem('mock.verified.driver@example.com','1');
          localStorage.setItem('mock.db',JSON.stringify({'taopo_v3/app/providers':{D1:{id:'D1',uid:'driver',name:'Mock Driver',kind:'backoffice',role:'driver',emp:'employee',days:['Mon','Tue','Wed','Thu','Fri'],from:8,to:18,skills:[],areas:[],active:true,verified:true}},'taopo_v3/app/driverStops':{}}));
        }''')
        z=await d.new_page();await z.goto(URL+'#helper')
        await z.get_by_text('Driver itinerary',exact=True).wait_for()
        assert await z.locator('#bottom [data-id="avail"]').is_visible()
        assert await z.locator('.route-stop').count()==0
        assert await z.get_by_text('Private driver preview').count()==0
        await z.locator('#bottom [data-id="avail"]').click()
        assert await z.get_by_text('Your weekly hours').is_visible()
        await browser.close()
        print('PASS: direct ADMIN1 driver entry, simulator-only sample stops, route/calendar, real driver tabs, read-only controls, no writes, Console return, non-owner rejection')
if __name__=='__main__': asyncio.run(main())
