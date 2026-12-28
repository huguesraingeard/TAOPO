"""Private manual driver allocation through the same Console used on iPad."""
import asyncio, datetime, json, os, time
from harness3 import *
URL='http://localhost:8766/'
OWNER='hugues.raingeard@gmail.com'

async def main():
    now=int(time.time()*1000);date=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date().isoformat()
    booking={'id':'own-test','uid':'owner','serviceId':'massage','serviceName':'Test massage','cat':'beauty','qty':1,'helpers':1,'rush':False,'date':date,'time':'10:00','name':'Test Customer','phone':'09123456789','address':'Test destination','area':'Makati','landmark':'Lobby','floor':'4','unitNumber':'401','location':{'lat':14.55,'lng':121.02},'notes':'','method':'GCash','status':'requested','paymentStatus':'paid','paidAmount':500,'payOk':True,'estimate':500,'total':500,'finalAmount':500,'providerId':'','providerName':'','providerUid':'','helperResp':'','helperNote':'','rating':None,'history':[{'status':'requested','at':now-2}],'createdAt':now-2,'updatedAt':now-1}
    alt={**booking,'id':'other-test','uid':'different-customer','name':'Other customer','serviceName':'Other booking','address':'Private other destination','history':[{'status':'requested','at':now-2,'reason':'location_changed'}]}
    helper={'id':'ADMIN1','uid':'owner','name':'ADMIN1','phone':'0000000','skills':['beauty','clean'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':19,'active':True,'verified':True,'kind':'individual','emp':'freelance','rush':True}
    missing={**booking,'id':'missing-pin','name':'Missing pin customer','serviceName':'Missing pin booking','location':None,'history':[{'status':'requested','at':now-2,'reason':'location_changed'}]}
    data={'taopo_v3/app/providers':{'ADMIN1':helper},'taopo_v3/app/bookings':{'own-test':booking,'other-test':alt,'missing-pin':missing}}
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
        ctx=await browser.new_context(viewport={'width':820,'height':1180},service_workers='block')
        await ctx.route('**/*',route)
        await ctx.add_init_script("if(location.origin==='http://localhost:8766'){sessionStorage.setItem('mock.me',JSON.stringify({uid:'owner',email:'hugues.raingeard@gmail.com'}));localStorage.setItem('mock.verified.hugues.raingeard@gmail.com','1');localStorage.setItem('mock.db',"+json.dumps(json.dumps(data))+")}")
        errs=[];p=await newpage(ctx,errs,'OWNER')
        await p.goto(URL+'#admin')
        await p.get_by_role('button',name='Driver view · ADMIN1').wait_for()
        await p.locator('[data-act=tab][data-id=requests]').click()
        await p.locator('[data-act=open][data-id=missing-pin]').click()
        missing_map=p.locator('form[data-form=assign] [data-pin-review]')
        assert await missing_map.locator('[data-pin-map]').is_visible()
        assert 'No exact pin has been saved' in await missing_map.locator('[data-pin-status]').inner_text()
        assert await missing_map.locator('[name=pinConfirmed]').is_disabled()
        assert await missing_map.locator('.leaflet-tooltip').count()==0
        assert await missing_map.locator('[data-pin-preview]').is_hidden()
        await p.locator('dialog [data-act=close]').click()
        await p.locator('[data-act=open][data-id=other-test]').click()
        form=p.locator('form[data-form=assign]')
        assert await form.locator('option[value=ADMIN1-DRIVER]').count()==0
        assert not await form.locator('[name=pinConfirmed]').is_checked()
        assert await form.locator('.booking-pin-label').is_visible()
        await form.locator('[data-pin-action=open]').click()
        assert await form.locator('[data-pin-map]').evaluate("(el)=>el.classList.contains('pin-editing')")
        await p.evaluate("()=>activePinMap.map.fire('click',{latlng:{lat:14.56,lng:121.03}})")
        assert await form.locator('[name=pinLat]').input_value()=='14.56'
        assert not await form.locator('[name=pinConfirmed]').is_checked()
        await p.locator('dialog [data-act=close]').click()
        await p.locator('[data-act=open][data-id=own-test]').click()
        # Saved booking pin is visibly centred, labelled and not accidentally editable.
        picker=form.locator('[data-pin-review]')
        assert await picker.locator('[data-pin-map]').is_visible()
        assert await picker.locator('.booking-pin-label').is_visible()
        assert '14.550000, 121.020000' in await picker.locator('[data-pin-status]').inner_text()
        assert '14.55%2C121.02' in await picker.locator('[data-pin-preview]').get_attribute('href')
        assert await picker.locator('[data-pin-action=locate]').count()==0
        coords=await p.evaluate("()=>{const p=activePinMap.marker.getLatLng();return [p.lat,p.lng]}")
        assert coords==[14.55,121.02]
        center=await p.evaluate("()=>{const p=activePinMap.map.getCenter();return [p.lat,p.lng]}")
        assert all(abs(x-y)<0.0002 for x,y in zip(center,coords)), (center,coords)
        await p.evaluate("()=>activePinMap.map.fire('click',{latlng:{lat:14.56,lng:121.03}})")
        assert await picker.locator('[name=pinLat]').input_value()=='14.55'
        assert not await picker.locator('[data-pin-map]').evaluate("(el)=>el.classList.contains('pin-editing')")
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
        assert await p.locator('[data-driver-route-map]').is_visible()
        assert await p.get_by_text('Test massage',exact=False).first.is_visible()
        assert await p.get_by_text('Test destination',exact=False).first.is_visible()
        assert await p.get_by_text('Example stops are shown today',exact=False).count()==0
        assert await p.get_by_text('Other booking',exact=False).count()==0
        assert await p.locator('.route-stop').count()==2
        assert await p.get_by_text('Bring helper',exact=False).is_visible()
        assert await p.get_by_text('Collect helper & return to base',exact=False).is_visible()
        assert await p.get_by_role('link',name='Map: base → job').is_visible()
        assert await p.get_by_role('link',name='Map: job → base').is_visible()
        await p.locator('[data-route-nav="1"]').click()
        assert await p.get_by_text('No stops scheduled').is_visible()
        await p.locator('[data-route-nav="0"]').click()
        assert await p.locator('.route-stop').count()==2
        assert not [x for x in errs if 'pageerror' in x],errs
        await browser.close()
        print('PASS: private ADMIN1 manual assignment in real Console, no default selection or provider record, actual route in driver preview, unrelated booking excluded')
if __name__=='__main__':asyncio.run(main())
