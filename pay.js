/* Tao Po | invoices, payslips, payroll and backoffice staff.
   Loaded before app.js. Everything here runs at call time and uses app.js helpers (t, e, money, show, put, data...). */
'use strict';

/* ---------- backoffice staff ---------- */
const BO_ROLES=[['it',['IT','IT']],['hr',['Human Resources','Human Resources']],['admin',['Admin','Admin']],['support',['Support','Support']],['cs',['Customer support','Customer support']],['finance',['Finance and accounting','Finance at accounting']],['ops',['Operations','Operations']],['dispatch',['Dispatch and scheduling','Dispatch at scheduling']],['driver',['Driver · field transport','Driver · transportasyon']],['qa',['Quality and training','Quality at training']],['recruit',['Recruitment','Recruitment']],['marketing',['Marketing','Marketing']],['sales',['Sales and partnerships','Sales at partnerships']],['legal',['Legal and compliance','Legal at compliance']],['other',['Other','Iba pa']]];
const BO_DOCS=[['Government-issued ID','Government ID'],['CV or resume','CV o resume'],['NBI clearance','NBI clearance'],['SSS, PhilHealth, Pag-IBIG and TIN numbers','SSS, PhilHealth, Pag-IBIG at TIN'],['Diploma or certificates','Diploma o certificates']];
const isBO=p=>!!p&&p.kind==='backoffice';
const roleName=k=>{const r=BO_ROLES.find(x=>x[0]===k);return r?t(r[1][0],r[1][1]):t('Role not assigned yet','Wala pang role')};
const roleEn=k=>(BO_ROLES.find(x=>x[0]===k)||[0,['']])[1][0];
const roleOpts=()=>BO_ROLES.map(r=>[r[0],t(r[1][0],r[1][1])]);
function boHome(p){return`<div class="panel bohome"><small>${t('Your role','Ang role mo')}</small><b>${e(roleName(p.role))}</b><p class="hint">${e(p.days.join(', '))} · ${hourLabel(p.from)}–${hourLabel(p.to)}${p.empNo?' · '+t('Employee no.','Employee no.')+' '+e(p.empNo):''}</p>${p.role?'':`<p class="hint">${t('Tao Po will assign your role shortly.','Itatalaga ng Tao Po ang role mo sa lalong madaling panahon.')}</p>`}</div>`}

/* ---------- small helpers ---------- */
const r2=x=>Math.round((Number(x)||0)*100)/100;
const m2=v=>'₱'+(Number(v)||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const maskAcct=s=>s?String(s).replace(/\s/g,'').replace(/.(?=.{4})/g,'•'):'';
const longDate=ms=>new Date(ms).toLocaleDateString('en-PH',{timeZone:TZ,day:'numeric',month:'long',year:'numeric'});
const isoLong=iso=>iso?new Date(iso+'T12:00:00Z').toLocaleDateString('en-PH',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'—';
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
function docBack(){return`<button class="btn sm light" data-act="goback">‹ ${t('Back','Bumalik')}</button>`}
function docMissing(what){return`<div class="wrap page narrow">${docBack()}${empty(what,t('It may still be loading, or it is not shared with this account.','Maaaring naglo-load pa, o hindi ito naka-share sa account na ito.'),'')}</div>`}

/* ---------- Philippine statutory payroll (2026 rates) ----------
   SSS (RA 11199): 15% of the monthly salary credit (MSC ₱5,000–₱35,000), employee 5%, employer 10% + EC ₱10/₱30.
   PhilHealth (RA 11223): 5% of monthly basic salary (floor ₱10,000, ceiling ₱100,000), split equally.
   Pag-IBIG (RA 9679): 2% of up to ₱10,000 each side (employee 1% at ₱1,500 or less).
   Withholding tax: TRAIN monthly table (2023 onwards). Figures are computed month to date, so weekly pay still adds up correctly. */
const PH={
  msc:c=>c<=0?0:Math.min(35000,Math.max(5000,Math.round(c/500)*500)),
  sssEE:c=>c>0?PH.msc(c)*.05:0, sssER:c=>c>0?PH.msc(c)*.10:0, ec:c=>c>0?(PH.msc(c)<15000?10:30):0,
  phic:b=>b>0?Math.min(100000,Math.max(10000,b))*.025:0,
  hdmfEE:b=>b>0?Math.min(b,10000)*(b<=1500?.01:.02):0, hdmfER:b=>b>0?Math.min(b,10000)*.02:0,
  wtax:x=>x<=20833?0:x<=33332?(x-20833)*.15:x<=66666?1875+(x-33333)*.20:x<=166666?8541.80+(x-66667)*.25:x<=666666?33541.80+(x-166667)*.30:183541.80+(x-666667)*.35};
const slipsOf=p=>(data.payslips||[]).filter(x=>x.providerId===p.id);
function calcSlip(p,inp){
  const emp=isEmp(p)?'employee':'freelance',day=ymd(inp.payDate),mo=day.slice(0,7),yr=day.slice(0,4);
  const prev=slipsOf(p),prevM=prev.filter(x=>ymd(x.payDate).slice(0,7)===mo),prevY=prev.filter(x=>ymd(x.payDate).slice(0,4)===yr);
  const sum=(L,f=x=>x.a)=>L.reduce((s,x)=>s+(Number(f(x))||0),0);
  const E=(inp.earnings||[]).filter(x=>x.a>0).map(x=>({...x,a:r2(x.a)}));
  const basic=r2(sum(E.filter(x=>x.basic))),taxable=r2(sum(E.filter(x=>x.tx))),gross=r2(sum(E));
  const ded=[],er=[];
  if(emp==='employee'){
    const mB=sum(prevM,x=>x.basic)+basic,mT=sum(prevM,x=>x.taxable)+taxable;
    const got=(L,k)=>prevM.reduce((s,x)=>s+((x[L]||[]).find(d=>d.k===k)?.a||0),0);
    const due=(k,tot)=>Math.max(0,r2(tot-got('deductions',k))),dueER=(k,tot)=>Math.max(0,r2(tot-got('employer',k)));
    const contrib=PH.sssEE(mT)+PH.phic(mB)+PH.hdmfEE(mB);
    ded.push({k:'sss',l:'SSS',a:due('sss',PH.sssEE(mT))},{k:'phic',l:'PhilHealth',a:due('phic',PH.phic(mB))},{k:'hdmf',l:'Pag-IBIG (HDMF)',a:due('hdmf',PH.hdmfEE(mB))},{k:'wtax',l:t('Withholding tax on compensation','Withholding tax'),a:due('wtax',PH.wtax(Math.max(0,mT-contrib)))});
    er.push({k:'sss',l:'SSS',a:dueER('sss',PH.sssER(mT))},{k:'ec',l:t('SSS Employees’ Compensation (EC)','SSS EC'),a:dueER('ec',PH.ec(mT))},{k:'phic',l:'PhilHealth',a:dueER('phic',PH.phic(mB))},{k:'hdmf',l:'Pag-IBIG (HDMF)',a:dueER('hdmf',PH.hdmfER(mB))});
  }else{const rate=Number(settings().ewt??2);if(rate>0)ded.push({k:'ewt',l:`${t('Expanded withholding tax','Expanded withholding tax')} (${rate}%)`,a:taxable*rate/100})}
  (inp.other||[]).filter(x=>x.a>0).forEach(x=>ded.push({k:'other',l:x.l,a:x.a}));
  // never deduct more than was earned; anything statutory left over is collected next pay day (month-to-date method)
  let room=gross;const D2=[];for(const d of ded){const a=Math.min(r2(d.a),r2(room));if(a>0){D2.push({...d,a:r2(a)});room=r2(room-a)}}
  const totalDed=r2(sum(D2)),net=r2(gross-totalDed),taxK=d=>d.k==='wtax'||d.k==='ewt';
  const ytd={gross:r2(sum(prevY,x=>x.gross)+gross),ded:r2(sum(prevY,x=>x.totalDed)+totalDed),net:r2(sum(prevY,x=>x.net)+net),
    tax:r2(prevY.reduce((s,x)=>s+sum((x.deductions||[]).filter(taxK)),0)+sum(D2.filter(taxK))),basic:r2(sum(prevY,x=>x.basic)+basic)};
  ytd.thirteenth=emp==='employee'?r2(ytd.basic/12):0;
  return{emp,earnings:E,deductions:D2,employer:er.filter(x=>x.a>0).map(x=>({...x,a:r2(x.a)})),basic,taxable,gross,totalDed,net,ytd}}

/* ---------- pay runs (admin) ---------- */
let payCtx=null;
const boFreq=()=>settings().boFreq==='monthly'?'monthly':'semi';
function boPeriod(iso=manila().date){const[y,m,d]=iso.split('-').map(Number),mm=String(m).padStart(2,'0'),L=lastDay(y,m);
  if(boFreq()==='monthly')return{from:`${y}-${mm}-01`,to:`${y}-${mm}-${L}`};
  return d<=15?{from:`${y}-${mm}-01`,to:`${y}-${mm}-15`}:{from:`${y}-${mm}-16`,to:`${y}-${mm}-${L}`}}
const boNextPay=()=>boPeriod().to;
function nextBoPeriod(p){let per=boPeriod();const l=slipsOf(p).concat((data.payslips||[]).filter(x=>x.providerUid&&x.providerUid===p.uid)).sort((a,b)=>b.periodTo.localeCompare(a.periodTo))[0];if(l&&l.periodTo>=per.to)per=boPeriod(addDays(per.to,1));return per}
const boBasic=p=>p.salary?r2(boFreq()==='monthly'?p.salary:p.salary/2):0;
function payFields(p,kind,base){const n=(l,k,v='')=>field(l,k,v,'number','min="0" max="1000000" step="0.01" inputmode="decimal"');
  return`${kind==='sal'?`<div class="row2">${field(t('Period from','Mula'),'from',base.from,'date','required')}${field(t('Period to','Hanggang'),'to',base.to,'date','required')}</div>${n(t('Basic pay for this period (PHP)','Basic pay sa panahong ito (PHP)'),'basic',base.basic||'')}`:''}
  ${isEmp(p)?`<div class="row2">${n(t('Overtime pay','Overtime pay'),'ot')}${n(t('Holiday pay','Holiday pay'),'hol')}</div><div class="row2">${n(t('Night differential','Night differential'),'nd')}${n(t('Allowance (non-taxable)','Allowance (non-taxable)'),'allow')}</div>`:n(t('Adjustment or bonus','Adjustment o bonus'),'adj')}
  <div class="row2">${field(t('Other deduction','Iba pang bawas'),'odl','','text','maxlength="40" placeholder="'+t('e.g. cash advance','hal. cash advance')+'"')}${n(t('Amount','Halaga'),'oda')}</div>
  <p class="hint">${t('Other deductions need the worker’s written consent (Labor Code Art. 113).','Kailangan ng nakasulat na pahintulot ng manggagawa ang iba pang bawas (Labor Code Art. 113).')}</p>
  ${field(t('Note on the payslip (optional)','Note sa payslip (opsyonal)'),'note','','text','maxlength="200"')}`}
function slipInput(f,p,ctx){const v=k=>Math.max(0,r2(+f[k]||0)),E=[];
  if(ctx.kind==='pay'){E.push({k:'share',l:`${t('Service share','Service share')} · ${ctx.E.pend.length} ${t('jobs','trabaho')} (${100-ctx.cut}%)`,a:ctx.E.payShare,tx:true,basic:true});if(ctx.E.payTips)E.push({k:'tips',l:`${t('Customer tips','Tips ng customer')} · ${ctx.E.pendT.length}`,a:ctx.E.payTips,tx:true})}
  else E.push({k:'basic',l:t('Basic pay','Basic pay'),a:v('basic'),tx:true,basic:true});
  if(isEmp(p))E.push({k:'ot',l:t('Overtime pay','Overtime pay'),a:v('ot'),tx:true},{k:'hol',l:t('Holiday pay','Holiday pay'),a:v('hol'),tx:true},{k:'nd',l:t('Night differential','Night differential'),a:v('nd'),tx:true},{k:'allow',l:t('Allowance','Allowance'),a:v('allow'),tx:false});
  else E.push({k:'adj',l:t('Adjustment or bonus','Adjustment o bonus'),a:v('adj'),tx:true});
  return{earnings:E,other:v('oda')>0?[{l:String(f.odl||'').trim().slice(0,40)||t('Other deduction','Iba pang bawas'),a:v('oda')}]:[],from:f.from,to:f.to,note:String(f.note||'').trim().slice(0,200)}}
function slipPreview(c){const row=x=>`<tr><td>${e(x.l)}</td><td class="num">${m2(x.a)}</td></tr>`;
  return`<div class="pprevw"><table><tbody>${c.earnings.map(row).join('')}<tr class="tot"><td>${t('Gross pay','Gross pay')}</td><td class="num">${m2(c.gross)}</td></tr>${c.deductions.map(x=>`<tr class="minus"><td>${e(x.l)}</td><td class="num">−${m2(x.a)}</td></tr>`).join('')}<tr class="net"><td>${t('Net pay to send','Net pay na ipapadala')}</td><td class="num">${m2(c.net)}</td></tr></tbody></table>${c.employer.length?`<p class="hint">${t('Employer share you remit on top','Employer share na ire-remit mo')}: ${c.employer.map(x=>e(x.l)+' '+m2(x.a)).join(' · ')}</p>`:''}</div>`}
function payDialog(pid){const p=data.providers.find(x=>x.id===pid);if(!p)return;const cut=settings().cut,E=earn(data.bookings.filter(b=>b.providerId===pid),data.tips.filter(x=>x.providerId===pid),data.payouts.filter(x=>x.providerId===pid),cut);
  payCtx={kind:'pay',pid,E,cut};const c=calcSlip(p,{...slipInput({},p,payCtx),payDate:Date.now()});
  show(t('Pay','Magbayad')+' · '+p.name,`<form class="formgrid" data-form="pay" data-id="${e(pid)}"><div class="bhead"><div><b>${e(p.name)}</b><small>${empLbl(p)} · ${t('send to','ipadala sa')} ${e(p.payout||'—')} <b>${e(p.payoutAcct||t('no account yet','wala pang account'))}</b></small></div></div>
  ${E.payable>0?`${payFields(p,'pay',{})}<h3 class="gh">${t('Payslip preview','Preview ng payslip')}</h3><div id="payPrev">${slipPreview(c)}</div><p class="hint">${t('Send the net pay first, then confirm. A payslip goes to the helper’s profile right away. This cannot be undone.','Ipadala muna ang net pay, saka kumpirmahin. Mapupunta agad ang payslip sa profile ng helper. Hindi na ito mababawi.')}</p><div id="ferr" class="note err" hidden></div><button class="btn block">${t('Confirm payment and issue payslip','Kumpirmahin ang bayad at mag-issue ng payslip')}</button>`:`<p class="hint">${t('Nothing is due for this helper.','Walang bayarin para sa helper na ito.')}</p>`}</form>`,true)}
function salDialog(pid){const p=data.providers.find(x=>x.id===pid);if(!p)return;const per=nextBoPeriod(p),base={...per,basic:boBasic(p)};
  payCtx={kind:'sal',pid};const c=calcSlip(p,{...slipInput({basic:base.basic},p,payCtx),payDate:Date.now()});
  show(t('Run payroll','Mag-payroll')+' · '+p.name,`<form class="formgrid" data-form="pay" data-id="${e(pid)}"><div class="bhead"><div><b>${e(p.name)}</b><small>${e(roleName(p.role))} · ${empLbl(p)} · ${t('send to','ipadala sa')} ${e(p.payout||'—')} <b>${e(p.payoutAcct||t('no account yet','wala pang account'))}</b></small></div></div>${p.salary?'':`<p class="note err">${t('No monthly salary is set for this person. Add it in Edit helper, or type the basic pay below.','Walang monthly salary. Idagdag sa Edit helper, o i-type ang basic pay sa ibaba.')}</p>`}
  ${payFields(p,'sal',base)}<h3 class="gh">${t('Payslip preview','Preview ng payslip')}</h3><div id="payPrev">${slipPreview(c)}</div><p class="hint">${t('Send the net pay first, then confirm. The payslip goes to their profile right away.','Ipadala muna ang net pay, saka kumpirmahin. Mapupunta agad ang payslip sa profile nila.')}</p><div id="ferr" class="note err" hidden></div><button class="btn block">${t('Confirm payment and issue payslip','Kumpirmahin ang bayad at mag-issue ng payslip')}</button></form>`,true)}
function payPreview(form){const p=data.providers.find(x=>x.id===form.dataset.id),box=$('#payPrev');if(!p||!payCtx||!box)return;box.innerHTML=slipPreview(calcSlip(p,{...slipInput(Object.fromEntries(new FormData(form)),p,payCtx),payDate:Date.now()}))}
function slipDoc(p,c,m){const id=m.id,co=settings().co||{};
  return{id,no:'PS-'+ymd(m.payDate).replace(/-/g,'')+'-'+id.replace(/[^a-z0-9]/gi,'').slice(0,5).toUpperCase(),providerId:p.id,providerUid:p.uid||'',name:p.name,kind:p.kind||'',emp:c.emp,
    role:isBO(p)?roleEn(p.role)||'Backoffice staff':'Home service helper',empNo:p.empNo||'',tin:p.tin||'',sss:p.sss||'',phic:p.phic||'',hdmf:p.hdmf||'',addr:p.addr||'',hired:p.hired||'',
    periodFrom:m.from,periodTo:m.to,payDate:m.payDate,earnings:c.earnings.map(({k,l,a,tx})=>({k,l,a,tx:!!tx})),deductions:c.deductions.map(({k,l,a})=>({k,l,a})),employer:c.employer.map(({k,l,a})=>({k,l,a})),
    basic:c.basic,taxable:c.taxable,gross:c.gross,totalDed:c.totalDed,net:c.net,ytd:c.ytd,payoutId:m.payoutId||'',jobs:m.jobs||0,method:p.payout||'',acct:maskAcct(p.payoutAcct),
    co:{name:co.name||'Tao Po',trade:co.trade||'Tao Po',tin:co.tin||'',addr:co.addr||''},er:{sss:settings().er?.sss||'',phic:settings().er?.phic||'',hdmf:settings().er?.hdmf||''},note:m.note||'',createdAt:m.payDate}}
async function savePay(form){if(busy)return;const p=data.providers.find(x=>x.id===form.dataset.id);if(!p||!payCtx)return;
  const inp=slipInput(Object.fromEntries(new FormData(form)),p,payCtx),now=Date.now();
  if(payCtx.kind==='sal'){if(!(inp.earnings[0].a>0))return ferr(t('Enter the basic pay for this period.','Ilagay ang basic pay sa panahong ito.'));if(!inp.from||!inp.to||inp.to<inp.from)return ferr(t('Check the pay period dates.','Suriin ang petsa ng pay period.'))}
  const c=calcSlip(p,{...inp,payDate:now});if(!(c.net>0))return ferr(t('Net pay must be more than zero.','Dapat higit sa zero ang net pay.'));
  let po=null,from=inp.from,to=inp.to;
  if(payCtx.kind==='pay'){const E=payCtx.E;if(!(E.payable>0))return;const ds=[...E.pend.map(b=>b.date),...E.pendT.map(x=>ymd(x.createdAt))].sort();from=ds[0]||manila().date;to=manila().date;
    po={id:uid(),providerId:p.id,providerUid:p.uid||'',providerName:p.name,bookingIds:E.pend.map(b=>b.id).slice(0,200),tipIds:E.pendT.map(x=>x.id).slice(0,200),jobs:E.pend.length,amount:E.payable,tips:E.payTips,cut:payCtx.cut,paidAt:now,note:''}}
  const ps=slipDoc(p,c,{id:uid(),from,to,payDate:now,payoutId:po?.id||'',jobs:po?.jobs||0,note:inp.note});
  busy=true;try{if(LIVE){const bt=db.batch();if(po)bt.set(coll('payouts').doc(po.id),po);bt.set(coll('payslips').doc(ps.id),ps);await bt.commit()}else{if(po)await put('payouts',po);await put('payslips',ps)}
    closeD();toast(t('Paid. Payslip sent to','Bayad na. Naipadala ang payslip kay')+' '+p.name);render()}catch(err){ferr(safeError(err))}finally{busy=false}}

/* ---------- payslips (helpers and backoffice staff) ---------- */
function slipRow(s){return`<a class="arow" href="#payslip/${e(s.id)}"><div><b>${isoLong(s.periodFrom)} – ${isoLong(s.periodTo)}</b><small>${e(s.no)} · ${t('paid','binayaran')} ${prettyDate(ymd(s.payDate))}${admin&&route[0]==='admin'?' · '+e(s.name):''}</small></div><div class="rt"><b>${m2(s.net)}</b><small>${s.emp==='employee'?t('payslip','payslip'):t('statement','statement')}</small></div></a>`}
function mySlips(p){if(p.driverPreview)return[];return(data.payslips||[]).filter(x=>x.providerId===p.id||x.providerUid===user?.uid).sort((a,b)=>b.payDate-a.payDate)}
function paySection(p,E){
  const L=mySlips(p),yr=manila().date.slice(0,4),Y=L.filter(x=>ymd(x.payDate).startsWith(yr)),emp=isEmp(p);
  let upDate,est=null;
  if(isBO(p)){upDate=nextBoPeriod(p).to;if(p.salary)est=calcSlip(p,{earnings:[{k:'basic',a:boBasic(p),tx:true,basic:true}],payDate:Date.parse(upDate+'T12:00:00+08:00')})}
  else{upDate=nextPayDay();if(E&&E.payable>0)est=calcSlip(p,{earnings:[{k:'share',a:E.payShare,tx:true,basic:true},{k:'tips',a:E.payTips,tx:true}],payDate:Date.parse(upDate+'T12:00:00+08:00')})}
  const sum=f=>r2(Y.reduce((s,x)=>s+f(x),0)),taxY=sum(x=>(x.deductions||[]).filter(d=>d.k==='wtax'||d.k==='ewt').reduce((a,d)=>a+d.a,0));
  const st=(l,v,s='')=>`<div class="stat"><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
  return`<h3 class="gh" id="payslips">${t('Payslips','Payslips')}</h3>
  <div class="panel slipup"><div><small>${t('Next pay day','Susunod na sweldo')}</small><b>${prettyDate(upDate)}</b></div><div><small>${t('Estimated net','Tantiyang net')}</small><b>${est?m2(est.net):'—'}</b></div><p class="hint">${est?t('Estimate only. The final figures are on your payslip once Tao Po confirms the payment.','Tantiya lang. Nasa payslip ang final na halaga kapag kinumpirma ng Tao Po ang bayad.'):t('Nothing is due yet.','Wala pang bayarin.')}</p></div>
  <div class="stats">${st(t('Gross this year','Gross ngayong taon'),m2(sum(x=>x.gross)),`${Y.length} ${t('payslips','payslips')}`)}${st(t('Deductions','Mga bawas'),m2(sum(x=>x.totalDed)),emp?t('SSS, PhilHealth, Pag-IBIG, tax','SSS, PhilHealth, Pag-IBIG, tax'):'EWT')}${st(t('Net received','Natanggap na net'),m2(sum(x=>x.net)),'')}${emp?st(t('13th month accrued','Naipong 13th month'),m2(sum(x=>x.basic||0)/12),t('paid by 24 Dec','bayad bago Dec 24')):st(t('Tax withheld','Tax na na-withhold'),m2(taxY),t('BIR Form 2307 each quarter','BIR Form 2307 kada quarter'))}</div>
  ${L.length?L.map(slipRow).join(''):`<p class="hint">${t('Your payslips appear here as soon as Tao Po confirms a payment.','Lalabas dito ang payslips mo kapag kinumpirma ng Tao Po ang bayad.')}</p>`}`}
function profileSlips(p){const L=mySlips(p);return`<h3 class="gh">${t('My payslips','Mga payslip ko')}</h3>${L.slice(0,3).map(slipRow).join('')||`<p class="hint">${t('None yet.','Wala pa.')}</p>`}${L.length?`<button class="btn sm light" data-act="htab" data-id="${isBO(p)?'pay':'earn'}" data-v="payslips">${t('All payslips and pay tracking','Lahat ng payslip at tracking')}</button>`:''}`}
function payslipPage(id){const s=(data.payslips||[]).find(x=>x.id===id);if(!s)return docMissing(t('Payslip not found','Hindi nakita ang payslip'));
  const co=s.co||{},emp=s.emp==='employee',yr=ymd(s.payDate).slice(0,4),rows=L=>L.map(x=>`<tr><td>${e(x.l)}${x.tx===false?` <small>${t('non-taxable','non-taxable')}</small>`:''}</td><td class="num">${m2(x.a)}</td></tr>`).join('');
  const ewt=(s.deductions||[]).some(d=>d.k==='ewt'),who=[[t('Name','Pangalan'),s.name],[emp?t('Position','Posisyon'):t('Engagement','Engagement'),emp?s.role:t('Independent contractor','Independent contractor')+' · '+s.role],[emp?t('Employee no.','Employee no.'):t('Payee type','Uri ng payee'),emp?(s.empNo||'—'):t('Individual','Individual')],['TIN',s.tin||'—'],...(emp?[['SSS',s.sss||'—'],['PhilHealth',s.phic||'—'],['Pag-IBIG MID',s.hdmf||'—']]:[]),[t('Pay period','Pay period'),isoLong(s.periodFrom)+' – '+isoLong(s.periodTo)],[t('Pay date','Petsa ng bayad'),longDate(s.payDate)],[t('Paid to','Ipinadala sa'),(s.method||'—')+' '+(s.acct||'')]];
  return`<div class="wrap page docwrap"><div class="doctools noprint">${docBack()}<button class="btn sm" data-act="print">${I('list')} ${t('Save as PDF or print','I-save bilang PDF o i-print')}</button></div>
  <article class="slip doc"><header class="slip-h"><div class="slip-brand"><img src="assets/brand.svg" alt=""><div><b>${e(co.name||'Tao Po')}</b><small>${e(co.addr||'')}${co.tin?' · TIN '+e(co.tin):''}</small>${emp&&(s.er?.sss||s.er?.phic||s.er?.hdmf)?`<small>${s.er.sss?'SSS ER '+e(s.er.sss):''}${s.er.phic?' · PhilHealth '+e(s.er.phic):''}${s.er.hdmf?' · Pag-IBIG '+e(s.er.hdmf):''}</small>`:''}</div></div><div class="slip-t"><span>${emp?t('Payslip','Payslip'):t('Payment statement','Payment statement')}</span><b>${e(s.no)}</b></div></header>
  <dl class="slip-who">${who.map(([k,v])=>`<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>
  <div class="slip-cols"><section><h3>${t('Earnings','Kita')}</h3><table><tbody>${rows(s.earnings)}<tr class="tot"><td>${t('Gross pay','Gross pay')}</td><td class="num">${m2(s.gross)}</td></tr></tbody></table></section>
  <section><h3>${t('Deductions','Mga bawas')}</h3><table><tbody>${rows(s.deductions)||`<tr><td>${t('None','Wala')}</td><td class="num">—</td></tr>`}<tr class="tot"><td>${t('Total deductions','Kabuuang bawas')}</td><td class="num">${m2(s.totalDed)}</td></tr></tbody></table></section></div>
  <div class="slip-net"><div><small>${t('Net pay','Net pay')}</small><b>${m2(s.net)}</b></div><div><small>${t('Sent to','Ipinadala sa')}</small><span>${e(s.method||'—')} ${e(s.acct||'')}</span></div></div>
  ${emp&&s.employer?.length?`<section class="slip-er"><h3>${t('Paid by Tao Po on top of your pay','Binabayaran ng Tao Po bukod sa sweldo mo')}</h3><table><tbody>${rows(s.employer)}<tr class="tot"><td>${t('Employer share','Employer share')}</td><td class="num">${m2(s.employer.reduce((a,x)=>a+x.a,0))}</td></tr></tbody></table></section>`:''}
  <section class="slip-ytd"><h3>${t('Year to date','Year to date')} ${yr}</h3><div>${[[t('Gross','Gross'),s.ytd?.gross],[t('Deductions','Bawas'),s.ytd?.ded],[t('Net','Net'),s.ytd?.net],[emp?t('Tax withheld','Tax withheld'):t('EWT withheld','EWT withheld'),s.ytd?.tax],...(emp?[[t('13th month accrued','13th month accrued'),s.ytd?.thirteenth]]:[])].map(([k,v])=>`<p><small>${e(k)}</small><b>${m2(v)}</b></p>`).join('')}</div></section>
  ${s.note?`<p class="slip-note">${e(s.note)}</p>`:''}
  <footer class="slip-f">${emp?`<p>${t('Deductions are limited to those the law allows (Labor Code Art. 113): SSS (RA 11199), PhilHealth (RA 11223), Pag-IBIG (RA 9679) and withholding tax on compensation (National Internal Revenue Code, as amended by the TRAIN Law). Any other deduction is made only with your written consent.','Limitado sa itinakda ng batas ang mga bawas (Labor Code Art. 113): SSS, PhilHealth, Pag-IBIG at withholding tax. Ang iba pang bawas ay may nakasulat mong pahintulot lamang.')}</p><p>${t('Employer contributions are paid by Tao Po and are not taken from your pay. 13th month pay (PD 851) is one twelfth of the basic pay you earn in the year and is paid on or before 24 December.','Ang employer contributions ay binabayaran ng Tao Po at hindi kinukuha sa sweldo mo. Ang 13th month pay (PD 851) ay 1/12 ng basic pay sa taon at ibinibigay bago o sa Disyembre 24.')}</p>`:`<p>${t('You are engaged as an independent contractor, not an employee of Tao Po. No SSS, PhilHealth or Pag-IBIG is deducted; you remain responsible for your own contributions as a self-employed member.','Ikaw ay independent contractor, hindi empleyado ng Tao Po. Walang SSS, PhilHealth o Pag-IBIG na ibinabawas; ikaw ang bahala sa sarili mong contributions bilang self-employed.')}</p>${ewt?`<p>${t('Expanded withholding tax is withheld on gross payments under RR 2-98 as amended by RR 11-2018 and can be credited against your income tax. Tao Po issues BIR Form 2307 every quarter.','Ang expanded withholding tax ay ibinabawas ayon sa RR 2-98 na inamyendahan ng RR 11-2018 at maaaring i-credit sa income tax mo. Nag-iisyu ang Tao Po ng BIR Form 2307 kada quarter.')}</p>`:''}`}
  <p class="slip-sys">${t('System-generated','System-generated')} ${emp?t('payslip','payslip'):t('payment statement','payment statement')} · ${t('issued','inisyu')} ${longDate(s.createdAt)} · ${t('Keep this for your records.','Itago ito para sa iyong records.')}</p></footer></article></div>`}

/* ---------- invoices ---------- */
const invNo=n=>'INV-'+String(n).padStart(6,'0');
const coOk=()=>{const c=settings().co;return!!(c&&c.name&&c.tin&&c.addr)};
const allInv=()=>{const m=new Map();[...(data.invoices||[]),...(data.invoicesP||[])].forEach(x=>m.set(x.id,x));return[...m.values()]};
const invFor=id=>allInv().find(x=>x.id===id);
const invTried=new Set();let invBusy=false;
function invDue(){if(!user&&LIVE)return[];const L=admin?data.bookings:[...data.bookings.filter(b=>b.uid===user?.uid),...(data.jobs||[])];
  return L.filter(b=>b.status==='completed'&&b.paymentStatus==='paid'&&!invFor(b.id)&&!invTried.has(b.id))}
function invDoc(b,no){return{id:b.id,no,uid:b.uid,puid:b.providerUid||'',bookingId:b.id,issuedAt:Date.now(),co:settings().co,buyer:{name:b.name,addr:b.address+', '+b.area},svc:b.serviceName,qty:b.qty,unit:b.unit,helpers:b.helpers??1,
  details:selLabels(b).join(' · ').slice(0,600),gross:b.estimate+b.rushFee,rush:b.rushFee,discount:b.discount??0,coupon:b.couponCode??'',total:b.paidAmount,method:b.method,payRef:b.payRef??'',date:b.date,helper:b.providerName}}
async function issueInvoice(b){
  if(!LIVE){const n=allInv().reduce((m,x)=>Math.max(m,x.no),0)+1;await put('invoices',invDoc(b,n));return}
  const cref=coll('counters').doc('invoice'),iref=coll('invoices').doc(b.id);
  await db.runTransaction(async tx=>{const is=await tx.get(iref);if(is.exists)return;const cs=await tx.get(cref),n=(cs.exists?cs.data().n:0)+1;tx.set(cref,{n,last:b.id});tx.set(iref,invDoc(b,n))})}
async function autoInvoice(force){if(invBusy||!coOk())return;if(LIVE&&(!loaded.settings||!loaded.invoices||(!admin&&!loaded.invoicesP)))return;
  if(force)invTried.clear();const due=invDue();if(!due.length)return;invBusy=true;let n=0;
  try{for(const b of due.slice(0,20)){invTried.add(b.id);try{await issueInvoice(b);n++}catch(err){console.warn('invoice',b.id,err)}}}finally{invBusy=false}
  if(n&&force)toast(`${n} ${t('invoices issued','invoice ang na-issue')}`)}
function invoicePage(id){const v=invFor(id);if(!v)return docMissing(t('Invoice not found','Hindi nakita ang invoice'));
  const co=v.co||{},b=data.bookings.find(x=>x.id===id)||(data.jobs||[]).find(x=>x.id===id),refunded=b?.paymentStatus==='refunded';
  const base=v.gross-v.rush,units=(v.qty||1)*(v.helpers||1),adj=r2(v.total-(v.gross-v.discount)),vat=!!co.vat,vatable=r2(v.total/1.12);
  const unitTxt=`${v.qty} ${v.unit}${v.qty>1?'s':''}${v.helpers>1?` × ${v.helpers} ${t('helpers','helpers')}`:''}`;
  const rows=[[`<b>${e(v.svc)}</b>${v.details?`<small>${e(v.details)}</small>`:''}<small>${t('Service date','Petsa ng serbisyo')} ${isoLong(v.date)}${v.helper?' · '+t('by','ni')+' '+e(v.helper):''}</small>`,e(unitTxt),m2(base/units),m2(base)],...(v.rush?[[t('Rush fee (arrival within 2 hours)','Rush fee'),'1',m2(v.rush),m2(v.rush)]]:[])];
  return`<div class="wrap page docwrap"><div class="doctools noprint">${docBack()}<button class="btn sm" data-act="print">${I('list')} ${t('Save as PDF or print','I-save bilang PDF o i-print')}</button></div>
  <article class="inv doc"><header class="inv-lh"><div class="inv-brand"><img src="assets/brand.svg" alt=""><div><b>${e(co.trade||'Tao Po')}</b><small>${t('Home services, Metro Manila','Home services, Metro Manila')}</small></div></div>
  <div class="inv-co"><b>${e(co.name||'')}</b><span>${e(co.addr||'')}</span><span>${vat?'VAT Reg. TIN':'Non-VAT Reg. TIN'} ${e(co.tin||'')}</span>${co.phone||co.email?`<span>${e([co.phone,co.email].filter(Boolean).join(' · '))}</span>`:''}</div></header>
  <div class="inv-title"><h2>${t('Invoice','Invoice')}</h2><div><span>${t('No.','Blg.')}</span><b>${invNo(v.no)}</b></div><div><span>${t('Date','Petsa')}</span><b>${longDate(v.issuedAt)}</b></div><i class="stamp ${refunded?'ref':''}">${refunded?t('Refunded','Refunded'):t('Paid','Bayad')}</i></div>
  <div class="inv-parties"><div><small>${t('Billed to','Para kay')}</small><b>${e(v.buyer?.name||'')}</b><span>${e(v.buyer?.addr||'')}</span><span>TIN: —</span></div><div><small>${t('Payment','Bayad')}</small><b>${t('Paid in full','Buong bayad')}</b><span>${e(v.method||'')}${v.payRef&&v.payRef!=='COUPON'?' · Ref '+e(v.payRef):''}</span><span>${t('Booking ref','Booking ref')} ${e(v.bookingId.slice(0,8).toUpperCase())}</span></div></div>
  <table class="inv-items"><thead><tr><th>${t('Description','Paglalarawan')}</th><th>${t('Qty','Dami')}</th><th class="num">${t('Unit cost','Unit cost')}</th><th class="num">${t('Amount','Halaga')}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td class="num">${r[2]}</td><td class="num">${r[3]}</td></tr>`).join('')}</tbody></table>
  <div class="inv-tot"><table><tbody><tr><td>${t('Subtotal','Subtotal')}</td><td class="num">${m2(v.gross)}</td></tr>${v.discount?`<tr><td>${t('Less discount','Bawas na discount')}${v.coupon?' ('+e(v.coupon)+')':''}</td><td class="num">−${m2(v.discount)}</td></tr>`:''}${adj?`<tr><td>${t('Price adjustment','Price adjustment')}</td><td class="num">${adj>0?'':'−'}${m2(Math.abs(adj))}</td></tr>`:''}
  ${vat?`<tr class="vat"><td>${t('VATable sales','VATable sales')}</td><td class="num">${m2(vatable)}</td></tr><tr class="vat"><td>VAT (12%)</td><td class="num">${m2(v.total-vatable)}</td></tr><tr class="vat"><td>${t('VAT-exempt sales','VAT-exempt sales')}</td><td class="num">${m2(0)}</td></tr><tr class="vat"><td>${t('Zero-rated sales','Zero-rated sales')}</td><td class="num">${m2(0)}</td></tr>`:''}
  <tr class="grand"><td>${t('Total amount','Kabuuan')}</td><td class="num">${m2(v.total)}</td></tr></tbody></table></div>
  <footer class="inv-f">${vat?'':`<p class="nvat">${t('THIS DOCUMENT IS NOT VALID FOR CLAIM OF INPUT TAX.','THIS DOCUMENT IS NOT VALID FOR CLAIM OF INPUT TAX.')}</p>`}${co.ptu?`<p>${e(co.ptu)}</p>`:''}<p>${t('Thank you for booking with Tao Po.','Salamat sa pag-book sa Tao Po.')}</p></footer></article></div>`}
function invoiceList(L){return L.slice().sort((a,b)=>b.no-a.no).map(v=>`<a class="arow" href="#invoice/${e(v.id)}"><div><b>${invNo(v.no)} · ${e(v.svc)}</b><small>${longDate(v.issuedAt)}${admin&&route[0]==='admin'?' · '+e(v.buyer?.name||''):''}</small></div><div class="rt"><b>${m2(v.total)}</b></div></a>`).join('')}
function acctInvoices(){const L=allInv().filter(x=>x.uid===user?.uid);return L.length?`<p class="hint">${t('An invoice is issued automatically when a job is paid and completed.','Awtomatikong ini-issue ang invoice kapag bayad at tapos na ang trabaho.')}</p>${invoiceList(L)}`:empty(t('No invoices yet','Wala pang invoice'),t('An invoice appears here automatically once a job is paid and completed.','Lalabas dito ang invoice kapag bayad at tapos na ang trabaho.'),'')}

/* ---------- admin: billing + payroll tabs ---------- */
function billingTab(){const co=settings().co||{},L=allInv(),wait=data.bookings.filter(b=>b.status==='completed'&&b.paymentStatus==='paid'&&!invFor(b.id));
  return`${coOk()?'':`<div class="note err">${t('Add your company details below. Invoices start once they are saved.','Ilagay ang company details sa ibaba. Magsisimula ang invoices kapag na-save.')}</div>`}
  <div class="stats"><div class="stat"><small>${t('Invoices issued','Na-issue na invoice')}</small><b>${L.length}</b><span>${L.length?invNo(Math.max(...L.map(x=>x.no))):''}</span></div><div class="stat"><small>${t('Invoiced value','Halaga ng invoice')}</small><b>${money(L.reduce((s,x)=>s+x.total,0))}</b><span></span></div><div class="stat"><small>${t('Waiting for invoice','Naghihintay ng invoice')}</small><b>${wait.length}</b><span>${t('paid and completed','bayad at tapos')}</span></div></div>
  ${wait.length&&coOk()?`<button class="btn sm" data-act="issueinv">${t('Issue missing invoices now','I-issue ngayon ang kulang na invoice')}</button>`:''}
  <details class="panel" ${coOk()?'':'open'}><summary><b>${t('Company details on invoices and payslips','Company details sa invoice at payslip')}</b></summary><form class="formgrid" data-form="co">
  ${field(t('Registered name (as on BIR certificate)','Registered name (ayon sa BIR)'),'name',co.name||'','text','required maxlength="120"')}${field(t('Trade name','Trade name'),'trade',co.trade||'Tao Po','text','maxlength="60"')}
  <div class="row2">${field(t('TIN with branch code','TIN at branch code'),'tin',co.tin||'','text','required maxlength="20" placeholder="000-000-000-00000"')}${sel(t('VAT status','VAT status'),'vat',[['nonvat',t('Non-VAT registered','Non-VAT registered')],['vat',t('VAT registered (12%)','VAT registered (12%)')]],co.vat?'vat':'nonvat')}</div>
  ${field(t('Registered business address','Registered business address'),'addr',co.addr||'','text','required maxlength="200"')}<div class="row2">${field(t('Phone','Phone'),'phone',co.phone||'','tel','maxlength="30"')}${field(t('Email','Email'),'email',co.email||'','email','maxlength="80"')}</div>
  ${field(t('BIR permit line printed on invoices (e.g. PTU or Acknowledgement Certificate no., series range)','BIR permit line sa invoice'),'ptu',co.ptu||'','text','maxlength="200"')}
  <p class="hint">${t('Invoices are numbered in sequence and cannot be edited after they are issued. Changes here apply to new invoices only.','Sunod-sunod ang numero ng invoice at hindi na mae-edit pagkatapos ma-issue. Ang pagbabago dito ay para sa bagong invoice lamang.')}</p><div id="ferr" class="note err" hidden></div><button class="btn block">${t('Save company details','I-save ang company details')}</button></form></details>
  <h3 class="gh">${t('Invoices','Invoices')}</h3>${invoiceList(L)||`<p class="hint">${t('No invoices yet.','Wala pang invoice.')}</p>`}`}
async function saveCo(form){const f=Object.fromEntries(new FormData(form)),s=k=>String(f[k]||'').trim();
  if(!s('name')||!s('tin')||!s('addr'))return ferr(t('Registered name, TIN and address are required.','Kailangan ang registered name, TIN at address.'));
  await saveSettings({co:{name:s('name').slice(0,120),trade:s('trade').slice(0,60)||'Tao Po',tin:s('tin').slice(0,20),vat:f.vat==='vat',addr:s('addr').slice(0,200),phone:s('phone').slice(0,30),email:s('email').slice(0,80),ptu:s('ptu').slice(0,200)}})}
async function savePrs(form){const f=Object.fromEntries(new FormData(form)),s=k=>String(f[k]||'').trim().slice(0,30);
  await saveSettings({er:{sss:s('sss'),phic:s('phic'),hdmf:s('hdmf')},ewt:[0,1,2,5,10].includes(+f.ewt)?+f.ewt:2,boFreq:f.boFreq==='monthly'?'monthly':'semi'})}
function payrollTab(){const st=settings(),er=st.er||{},cut=st.cut,mo=manila().date.slice(0,7),S=(data.payslips||[]).slice().sort((a,b)=>b.payDate-a.payDate),M=S.filter(x=>ymd(x.payDate).startsWith(mo));
  const k=(L,key,arr='deductions')=>r2(L.reduce((s,x)=>s+(x[arr]||[]).filter(d=>d.k===key).reduce((a,d)=>a+d.a,0),0));
  const field_=data.providers.filter(p=>!isBO(p)&&!p.removed).map(p=>({p,E:earn(data.bookings.filter(b=>b.providerId===p.id),data.tips.filter(x=>x.providerId===p.id),data.payouts.filter(x=>x.providerId===p.id),cut)})).filter(r=>r.E.payable>0);
  const bo=data.providers.filter(p=>isBO(p)&&!p.removed),last=p=>slipsOf(p).sort((a,b)=>b.payDate-a.payDate)[0];
  const rem=[['SSS',k(M,'sss')+k(M,'sss','employer')+k(M,'ec','employer')],['PhilHealth',k(M,'phic')+k(M,'phic','employer')],['Pag-IBIG',k(M,'hdmf')+k(M,'hdmf','employer')],[t('Withholding tax (1601-C)','Withholding tax (1601-C)'),k(M,'wtax')],[t('EWT (0619-E / 1601-EQ)','EWT (0619-E / 1601-EQ)'),k(M,'ewt')]];
  return`<div class="stats"><div class="stat"><small>${t('Paid out this month','Nabayaran ngayong buwan')}</small><b>${m2(M.reduce((s,x)=>s+x.net,0))}</b><span>${M.length} ${t('payslips','payslips')}</span></div><div class="stat"><small>${t('Gross this month','Gross ngayong buwan')}</small><b>${m2(M.reduce((s,x)=>s+x.gross,0))}</b><span></span></div><div class="stat"><small>${t('To remit this month','Ire-remit ngayong buwan')}</small><b>${m2(rem.reduce((s,x)=>s+x[1],0))}</b><span>${t('employee + employer share','employee + employer share')}</span></div></div>
  <div class="panel"><b>${t('Remittances for','Remittance para sa')} ${e(new Date(mo+'-15T12:00:00Z').toLocaleDateString('en-PH',{month:'long',year:'numeric',timeZone:'UTC'}))}</b>${rem.map(([l,v])=>`<div class="kv"><span>${e(l)}</span><b>${m2(v)}</b></div>`).join('')}<p class="hint">${t('Totals from payslips issued this month, for filing with SSS, PhilHealth, Pag-IBIG and BIR.','Kabuuan mula sa payslips ngayong buwan, para sa SSS, PhilHealth, Pag-IBIG at BIR.')}</p></div>
  <h3 class="gh">${t('Due now · field helpers','Bayarin · field helpers')}</h3>${field_.map(r=>`<button class="arow" data-act="payout" data-id="${e(r.p.id)}"><div><b>${e(r.p.name)}</b><small>${empLbl(r.p)} · ${r.E.pend.length} ${t('jobs','trabaho')}${r.E.pendT.length?` · ${r.E.pendT.length} tips`:''}</small></div><div class="rt"><b>${money(r.E.payable)}</b><small>${t('gross','gross')}</small></div></button>`).join('')||`<p class="hint">${t('No helper payouts due.','Walang bayarin sa helpers.')}</p>`}
  <h3 class="gh">${t('Backoffice payroll','Backoffice payroll')} · ${boFreq()==='monthly'?t('monthly','buwanan'):t('15th and end of month','ika-15 at katapusan')}</h3>${bo.map(p=>{const l=last(p),per=nextBoPeriod(p),done=false;return`<button class="arow" data-act="salary" data-id="${e(p.id)}"><div><b>${e(p.name)}</b><small>${e(roleName(p.role))} · ${empLbl(p)} · ${p.salary?money(p.salary)+'/'+t('month','buwan'):t('no salary set','walang salary')}${l?' · '+t('last paid','huling bayad')+' '+prettyDate(ymd(l.payDate)):''}</small></div><div class="rt">${done?`<span class="okc">✓ ${t('paid','bayad')}</span>`:`<b>${t('Run','Run')}</b><small>${t('due','due')} ${prettyDate(per.to)}</small>`}</div></button>`}).join('')||`<p class="hint">${t('No backoffice staff yet. Approve a Backoffice application or add one in Helpers.','Wala pang backoffice staff.')}</p>`}
  <h3 class="gh">${t('Payslip history','Kasaysayan ng payslip')}</h3>${S.slice(0,40).map(slipRow).join('')||`<p class="hint">${t('No payslips yet.','Wala pang payslip.')}</p>`}
  <details class="panel"><summary><b>${t('Payroll settings','Payroll settings')}</b></summary><form class="formgrid" data-form="prs"><div class="row2">${field(t('Employer SSS no.','Employer SSS no.'),'sss',er.sss||'','text','maxlength="30"')}${field(t('Employer PhilHealth no.','Employer PhilHealth no.'),'phic',er.phic||'','text','maxlength="30"')}</div>${field(t('Employer Pag-IBIG no.','Employer Pag-IBIG no.'),'hdmf',er.hdmf||'','text','maxlength="30"')}
  ${sel(t('EWT on freelancer payments','EWT sa bayad sa freelancer'),'ewt',[['0','0% · '+t('not withheld','walang withholding')],['1','1%'],['2','2% · '+t('contractors (RR 11-2018)','contractors (RR 11-2018)')],['5','5% · '+t('professionals up to ₱3M','professionals hanggang ₱3M')],['10','10%']],String(st.ewt??2))}
  ${sel(t('Backoffice pay schedule','Backoffice pay schedule'),'boFreq',[['semi',t('Twice a month (15th and end of month)','Dalawang beses kada buwan')],['monthly',t('Monthly','Buwanan')]],boFreq())}
  <p class="hint">${t('Employee figures use the 2026 SSS, PhilHealth and Pag-IBIG rates and the BIR monthly withholding table, computed month to date. Confirm the EWT rate with your accountant.','Gamit ang 2026 SSS, PhilHealth, Pag-IBIG rates at BIR monthly table. Kumpirmahin ang EWT rate sa accountant mo.')}</p><button class="btn block">${t('Save payroll settings','I-save ang payroll settings')}</button></form></details>`}

/* ---------- record a payment by hand (admin) ---------- */
function recPayDialog(id){const b=data.bookings.find(x=>x.id===id);if(!b)return;const amt=b.finalAmount??b.total;
  show(t('Record payment','I-record ang bayad'),`<form class="formgrid" data-form="recpay" data-id="${e(id)}"><p class="hint">${t('For a booking paid outside the app. The payment is marked as checked, so the booking can be confirmed.','Para sa booking na binayaran sa labas ng app. Mamarkahang nasuri ang bayad para makumpirma ang booking.')}</p><dl class="rev"><dt>${t('Booking','Booking')}</dt><dd>${e(b.serviceName)} · ${e(b.name)}</dd><dt>${t('Amount','Halaga')}</dt><dd><b>${money(amt)}</b></dd></dl>
  ${sel(t('Paid by','Binayaran sa'),'method',[['GCash','GCash'],['Maya','Maya'],['Bank transfer','Bank transfer'],['Cash','Cash']],['GCash','Maya','Bank transfer','Cash'].includes(b.method)?b.method:'GCash')}${field(t('Reference number (for cash, write a receipt no. such as CASH-001)','Reference number'),'ref',b.payRef||'','text','required minlength="4" maxlength="40" autocapitalize="characters"')}
  <div id="ferr" class="note err" hidden></div><button class="btn block">${t('Record payment','I-record ang bayad')} (${money(amt)})</button></form>`)}
async function saveRecPay(form){const b=data.bookings.find(x=>x.id===form.dataset.id);if(!b||busy)return;const f=Object.fromEntries(new FormData(form)),ref=String(f.ref||'').trim().toUpperCase(),amt=Math.round(Number(b.finalAmount??b.total));
  if(!/^[A-Z0-9][A-Z0-9 -]{3,39}$/.test(ref))return ferr(t('Enter a reference of at least 4 letters or numbers (spaces and dashes are fine).','Maglagay ng reference na kahit 4 na letra o numero.'));
  if(!(amt>0))return ferr(t('This booking has no price. Set the final price first.','Walang presyo ang booking. Itakda muna ang final price.'));
  if(b.paymentStatus!=='unpaid')return ferr(t('This booking is already marked as paid.','Bayad na ang booking na ito.'));
  const pv=b.providerId?data.providers.find(p=>p.id===b.providerId):null;
  if(b.providerId&&!pv)return ferr(t('The helper on this booking no longer exists. Reassign a helper first, then record the payment.','Wala na ang helper sa booking na ito. Mag-assign muna ng helper, saka i-record ang bayad.'));
  const patch={paymentStatus:'paid',paidAmount:amt,finalAmount:amt,payOk:true,payRef:ref,method:f.method};
  if(pv&&(pv.uid||'')!==(b.providerUid||''))patch.providerUid=pv.uid||'';
  busy=true;try{await txUpdate('bookings',b,advance(b,patch));closeD();toast(t('Payment recorded','Naitala ang bayad'));render()}
  catch(err){ferr(/Concurrent/.test(String(err?.message))?t('This booking just changed. Close and reopen it, then try again.','Nagbago ang booking. Isara at buksan ulit, saka subukan.'):safeError(err)+' ('+String(err?.code||err?.message||'').slice(0,60)+')')}finally{busy=false}}

/* live payslip preview while the admin types */
document.addEventListener('input',ev=>{const f=ev.target.closest?.('form[data-form="pay"]');if(f)payPreview(f)});
