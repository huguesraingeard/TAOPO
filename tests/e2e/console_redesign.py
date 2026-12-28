"""Operations workspace smoke test at desktop, iPad and mobile sizes; synthetic records only."""
import asyncio, datetime, json, os, time
from harness3 import *
URL='http://localhost:8766/'
OWNER='hugues.raingeard@gmail.com'
async def main():
  now=int(time.time()*1000)
  day=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
  date=lambda n:(day+datetime.timedelta(days=n)).isoformat()
  def booking(bid, **kw):
    return dict(id=bid,uid='customer',serviceId='massage',serviceName='Relaxation massage',cat='beauty',qty=1,helpers=1,rush=False,date=date(1),time='10:00',name='Maria Santos',phone='09123456789',address='Sample condominium',area='Makati',landmark='Lobby',floor='12',unitNumber='1201',location={'lat':14.55,'lng':121.02},notes='',method='GCash',status='requested',paymentStatus='paid',paidAmount=500,payOk=True,estimate=500,total=500,finalAmount=500,providerId='',providerName='',providerUid='',helperResp='',helperNote='',rating=None,history=[{'status':'requested','at':now-2}],createdAt=now-2,updatedAt=now-1)|kw
  rows=[booking('missing',location=None,name='Pin Pending'),
    booking('transport',name='Transport Pending',providerId='p1',providerUid='helper',providerName='Ana Cruz',status='confirmed',helperResp='accepted'),
    booking('payment',name='Payment Pending',payOk=False),
    booking('past',name='Past Customer',date=date(-3),status='confirmed',providerId='p1',providerName='Ana Cruz',providerUid='helper'),
    booking('refund',name='Refund Customer',date=date(-1),status='cancelled'),
    booking('today',name='Today Client',date=date(0),time='18:00',status='requested'),
    booking('owner-test',uid='owner',name='Owner Test',history=[{'status':'requested','at':now-2,'reason':'location_changed'}])]
  provider={'id':'p1','uid':'helper','name':'Ana Cruz','phone':'09123456789','skills':['beauty'],'areas':['Makati'],'days':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'from':8,'to':19,'active':True,'verified':True,'kind':'individual','emp':'freelance','rush':True}
  fixtures={'taopo_v3/app/bookings':{b['id']:b for b in rows},'taopo_v3/app/providers':{provider['id']:provider}}
  async with async_playwright() as pw:
    browser=await pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    for width,height in [(1440,1000),(820,1180),(390,844)]:
      ctx=await browser.new_context(viewport={'width':width,'height':height},service_workers='block')
      await ctx.route('**/*',route)
      await ctx.add_init_script("if(location.origin==='http://localhost:8766'){sessionStorage.setItem('mock.me',JSON.stringify({uid:'owner',email:'hugues.raingeard@gmail.com'}));localStorage.setItem('mock.verified.hugues.raingeard@gmail.com','1');localStorage.setItem('mock.db',"+json.dumps(json.dumps(fixtures))+")}")
      errs=[];p=await newpage(ctx,errs,f'CONSOLE {width}')
      await p.goto(URL+'#admin')
      await p.locator('.ops-kpi-grid').wait_for()
      assert await p.locator('.ops-navitem').count()==12
      assert await p.locator('.ops-nav-group:has(.ops-navitem[data-id=drivers]) .ops-nav-label').text_content()=='People & support'
      assert await p.locator('.ops-kpi').count()==8
      assert await p.get_by_role('button',name='Driver view · ADMIN1').is_visible()
      assert await p.get_by_role('button',name='Helper view · ADMIN1').is_visible()
      await p.screenshot(path=f'/tmp/taopo-console-{width}.png',full_page=False)
      await p.locator('.ops-kpi[data-id=pin]').click()
      await p.locator('.ops-request-panel').wait_for()
      assert await p.locator('.ops-booking-row').count()==1
      assert await p.locator('[data-act=open][data-id=missing]').count()==1
      await p.locator('.ops-queuechip[data-id=transport]').click()
      assert await p.locator('.ops-booking-row').count()==1
      assert await p.locator('[data-act=open][data-id=transport]').count()==1
      await p.locator('.ops-queuechip[data-id=refund]').click()
      assert await p.locator('[data-act=open][data-id=refund]').count()==1
      await p.locator('[data-act=ops-reset]').click()
      await p.locator('[data-filter=q]').fill('Owner Test')
      await p.wait_for_function("document.querySelectorAll('.ops-booking-row').length===1")
      await p.locator('[data-act=open][data-id=owner-test]').click()
      assert await p.locator('.ops-form-section').count()==4
      assert await p.locator('.booking-pin-label').is_visible()
      assert not await p.locator('[name=pinConfirmed]').is_checked()
      await p.screenshot(path=f'/tmp/taopo-booking-{width}.png',full_page=False)
      await p.locator('dialog [data-act=close]').click()
      await p.locator('[data-act=ops-reset]').click()
      for section in ['calendar','drivers','helpers','apps','chats','services','coupons','finance','billing','payroll']:
        if width<1050:
          await p.locator('[data-filter=opsTab]').select_option(section)
        else:
          await p.locator(f'.ops-nav [data-id={section}]').click()
        assert await p.locator(f'[data-ops-page={section}]').is_visible(),section
        assert await p.locator(f'.ops-nav [data-id={section}]').get_attribute('aria-current')=='page'
        if section=='helpers':
          await p.locator('[data-filter=staffQ]').fill('Ana')
          await p.wait_for_function("document.querySelectorAll('[data-act=editprov]').length===1")
          await p.locator('[data-filter=staffStatus]').select_option('photo')
          assert await p.locator('[data-act=editprov]').count()==1
        if section=='services':
          await p.locator('[data-filter=svcCat]').select_option('beauty')
          await p.locator('[data-filter=svcQ]').fill('zzzz no match')
          await p.wait_for_function("document.querySelectorAll('[data-act=editsvc]').length===0")
          assert await p.get_by_text('No matching services').is_visible()
        assert await p.evaluate("document.querySelector('.ops-shell').getBoundingClientRect().width<=innerWidth+1"),section
      assert not [e for e in errs if 'pageerror' in e],errs
      await ctx.close()
      print(f'PASS: {width}px responsive dashboard, 12 sections, priority filters, search, grouped booking form and exact pin')
    await browser.close()
if __name__=='__main__':asyncio.run(main())
