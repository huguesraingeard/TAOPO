"""Customer profile editor to upcoming booking, using only synthetic local mock records."""
import asyncio, datetime, json, time
from harness3 import *
URL='http://localhost:8766/'
async def main():
    now=int(time.time()*1000); date=(datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))+datetime.timedelta(days=4)).date().isoformat()
    old={'address':'Old home','area':'Makati','landmark':'Lobby','floor':'12','unitNumber':'1203','location':{'lat':14.55,'lng':121.02}}
    booking={'id':'b1','uid':'cust','serviceId':'clean','serviceName':'Test cleaning','cat':'clean','qty':1,'helpers':1,'rush':False,'date':date,'time':'10:00','name':'Test Customer','phone':'09123456789','method':'GCash','status':'confirmed','paymentStatus':'paid','paidAmount':500,'payOk':True,'total':500,'finalAmount':500,'providerId':'p1','providerName':'Test Helper','providerUid':'help','helperResp':'accepted','helperNote':'OK','rating':None,'history':[{'status':'requested','at':now-2},{'status':'confirmed','at':now-1}],'createdAt':now,'updatedAt':now,**old}
    alt={**booking,'id':'b2','address':'Alternate destination'}
    profile={'id':'cust','uid':'cust','name':'Test Customer','phone':'09123456789','updatedAt':now,**old}
    old_stop={'id':'b1','driverId':'driver','driverUid':'driver','date':date,'time':'10:00','status':'confirmed','done':False,**old}
    data={'taopo_v3/app/profiles':{'cust':profile},'taopo_v3/app/bookings':{'b1':booking,'b2':alt},'taopo_v3/app/driverStops':{'b1':old_stop}}
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
        ctx=await browser.new_context(viewport={'width':820,'height':1180},service_workers='block')
        await ctx.route('**/*',route)
        await ctx.add_init_script("if(location.origin==='http://localhost:8766'){sessionStorage.setItem('mock.me',JSON.stringify({uid:'cust',email:'customer@example.com'}));localStorage.setItem('mock.verified.customer@example.com','1');localStorage.setItem('mock.db',"+json.dumps(json.dumps(data))+")}")
        errs=[];p=await newpage(ctx,errs,'CUSTOMER')
        await p.goto(URL+'#account');await p.locator('[data-act=at][data-id=profile]').click()
        f=p.locator('form[data-form=profile]')
        await f.locator('[name=address]').wait_for()
        assert await p.locator('#bottom a[href="#helper"]').count()==0
        assert await p.locator('#header a[href="#helper"]').count()==0
        assert await p.locator('footer a[href="#helper"]').count()==0
        assert await p.get_by_role('link',name='Earn with Tao Po').count()==0
        assert await f.locator('[name=address]').input_value()=='Old home'
        await f.locator('[name=area]').select_option('Taguig')
        assert await f.locator('[name=pinConfirmed]').count()==0
        await f.locator('[data-pin-action=open]').click()
        await f.locator('[data-pin-map]').wait_for()
        await p.evaluate("()=>activePinMap.map.fire('click',{latlng:{lat:14.54,lng:121.05}})")
        await p.wait_for_function("document.querySelector('form[data-form=profile] [name=address]').value==='Lawton Avenue'")
        assert await f.locator('.booking-pin-label').is_visible()
        assert await f.locator('[name=pinLat]').input_value()=='14.54'
        assert 'Nearest mapped street' in await f.locator('[data-pin-lookup]').inner_text()
        await f.locator('[name=address]').fill('New home')
        await f.locator('[name=landmark]').fill('Gate')
        await f.locator('[name=floor]').fill('4')
        await f.locator('[name=unitNumber]').fill('401')
        assert await f.locator('[name=pinLat]').input_value()=='14.54'
        assert await f.locator('[name=pinLng]').input_value()=='121.05'
        await f.get_by_role('button',name='Save details').click()
        await p.get_by_text('Details saved · 1 booking(s) returned to review').wait_for()
        await p.locator('[data-act=at][data-id=up]').click()
        assert await p.get_by_text('Address updated · under review').is_visible()
        assert await p.get_by_text('New home, Floor 4 · Unit 401, Taguig',exact=False).is_visible()
        saved=json.loads(await p.evaluate("localStorage.getItem('mock.db')"))
        b=saved['taopo_v3/app/bookings']['b1']
        assert b['addressSource']=='profile' and b['status']=='requested' and b['providerUid']=='' and b['location']=={'lat':14.54,'lng':121.05}
        assert b['paymentStatus']=='paid' and b['paidAmount']==500 and b['payOk']
        assert saved['taopo_v3/app/bookings']['b2']==alt
        assert 'b1' not in saved['taopo_v3/app/driverStops']
        assert 'previousAddress' not in saved['taopo_v3/app/profiles']['cust']
        assert not [x for x in errs if 'pageerror' in x],errs
        await browser.close()
        print('PASS: actual map selection automatically fills address, permits manual corrections without confirmation, updates pin, address, floor and unit on future booking, reopens review, preserves paid payment, excludes alternate, clears assigned route')
if __name__=='__main__':asyncio.run(main())
