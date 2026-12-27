"""Private manual driver allocation through the same Console used on iPad."""
import asyncio, datetime, json, os, time
from harness3 import *
URL='http://localhost:8766/'
OWNER='hugues.raingeard@gmail.com'

async def main():
    now=int(time.time()*1000);date=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date().isoformat()
    booking={'id':'own-test','uid':'owner','serviceId':'massage','serviceName':'Test massage','cat':'beauty','qty':1,'helpers':1,'rush':False,'date':date,'time':'10:00','name':'Test Customer','phone':'09123456789','address':'Test destination','area':'Makati','landmark':'Lobby','floor':'4','unitNumber':'401','location':{'lat':14.55,'lng':121.02},'notes':'','method':'GCash','status':'requested','paymentStatus':'paid','paidAmount':500,'payOk':True,'estimate':500,'total':500,'finalAmount':500,'providerId':'','providerName':'','providerUid':'','helperResp':'','helperNote':'','rating':None,'history':[{'status':'requested','at':now-2}],'createdAt':now-2,'updatedAt':now-1}
    alt={**booking,'id':'other-test','uid':'different-customer','name':'Other customer','serviceName':'Other booking','address':'Private other destination'}
    helper={'id':'ADMIN1','uid':'owner','name':'ADMIN1','phone':'0000000','skills':['beauty','clean'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':19,'active':True,'verified':True,'kind':'individual','emp':'freelance','rush':True}
    data={'taopo_v3/app/providers':{'ADMIN1':helper},'taopo_v3/app/bookings':{'own-test':booking,'other-test':alt}}
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
        ctx=await browser.new_context(viewport={'width':820,'height':1180},service_workers='block')
        await ctx.route('**/*',route)
        await ctx.add_init_script("if(location.origin==='http://localhost:8766'){sessionStorage.setItem('mock.me',JSON.stringify({uid:'owner',email:'hugues.raingeard@gmail.com'}));localStorage.setItem('mock.verified.hugues.raingeard@gmail.com','1');localStorage.setItem('mock.db',"+json.dumps(json.dumps(data))+")}")
        errs=[];p=await newpage(ctx,errs,'OWNER')
        await p.goto(URL+'#admin')
        await p.get_by_role('button',name='Driver view · ADMIN1').wait_for()
        await p.locator('[data-act=tab][data-id=requests]').click()
        await p.locator('[data-act=open][data-id=other-test]').click()
        form=p.locator('form[data-form=assign]')
        assert await form.locator('option[value=ADMIN1-DRIVER]').count()==0
        await p.locator('dialog [data-act=close]').click()
        await p.locator('[data-act=open][data-id=own-test]').click()
        # In absence of real drivers, Grab remains the default. ADMIN1 is explicitly selected.
        assert await form.locator('[name=transportMode]').input_value()=='grab'
        await form.locator('[name=providerId]').select_option('ADMIN1')
        await form.locator('[name=transportMode]').select_option('driver')
        await form.locator('[name=transportDriver]').select_option('ADMIN1-DRIVER')
        assert 'manual only' in await form.locator('option[value=ADMIN1-DRIVER]').inner_text()
        await form.get_by_role('button',name='Save',exact=True).click()
        await p.wait_for_function("JSON.parse(localStorage.getItem('mock.db'))['taopo_v3/app/driverStops']?.['own-test']?.driverId==='ADMIN1-DRIVER'")
        saved=json.loads(await p.evaluate("localStorage.getItem('mock.db')"))
        assert saved['taopo_v3/app/providers']['ADMIN1']==helper
        assert 'ADMIN1-DRIVER' not in saved['taopo_v3/app/providers']
        assert saved['taopo_v3/app/transportPlans']['own-test']['driverId']=='ADMIN1-DRIVER'
        assert saved['taopo_v3/app/driverStops']['own-test']['driverUid']=='owner'
        assert saved['taopo_v3/app/bookings']['other-test']==alt
        await p.get_by_role('button',name='Driver view · ADMIN1').click()
        await p.get_by_text('Private driver preview').wait_for()
        assert await p.get_by_text('Test massage',exact=False).is_visible()
        assert await p.get_by_text('Test destination',exact=False).is_visible()
        assert await p.get_by_text('Example stops are shown today',exact=False).count()==0
        assert await p.get_by_text('Other booking',exact=False).count()==0
        assert await p.locator('.route-stop').count()==1
        assert not [x for x in errs if 'pageerror' in x],errs
        await browser.close()
        print('PASS: private ADMIN1 manual assignment in real Console, no default selection or provider record, actual route in driver preview, unrelated booking excluded')
if __name__=='__main__':asyncio.run(main())
