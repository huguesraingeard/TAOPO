/* Tao Po | recurring visits, preferred helper, moving one visit.
   Loaded before app.js; uses its helpers at call time. */
'use strict';
const REC_CATS=['clean','garden','baby','elder'];
const canRepeat=s=>!!s&&REC_CATS.includes(s.cat);
const freqLbl=f=>f==='weekly'?t('Every week','Linggo-linggo'):f==='biweekly'?t('Every 2 weeks','Kada 2 linggo'):t('One-off','Isang beses');
const visitsN=()=>draft&&!draft.rush&&canRepeat(svc(draft.sid))&&['weekly','biweekly'].includes(draft.freq)?(draft.visits||4):1;
const seriesDates=(d0,freq,n)=>Array.from({length:n},(_,i)=>isoAdd(d0,i*(freq==='biweekly'?14:7)));
const wkRange=d=>{const m=mondayOf(d);return{wk:m,wkEnd:isoAdd(m,6)}};
const visitTotal=s=>est(s,draft)+(draft.rush?RUSH_FEE:0);
const drTotal=s=>Math.max(0,visitTotal(s)*visitsN()-draftOff());
const seriesOf=b=>b.seriesId?data.bookings.filter(x=>x.seriesId===b.seriesId).sort((a,c)=>a.seriesIdx-c.seriesIdx):[b];
const upcomingIn=b=>seriesOf(b).filter(x=>['requested','confirmed'].includes(x.status)&&x.date>=manila().date);
const seriesTag=b=>b.seriesId?`<span class="rtag">🔁 ${freqLbl(b.freq)} · ${t('visit','visit')} ${b.seriesIdx}/${b.seriesN}</span>`:'';
const prefTag=b=>b.prefHelper?`<span class="ptag">⭐ ${t('Wants','Gusto si')} ${e(b.prefHelperName||'')}</span>`:'';

/* helpers this customer has had before, newest first */
function myHelpers(){const m=new Map();const test=myTestProvider();if(test&&test.active&&test.verified&&!test.blocked)m.set(test.id,{id:test.id,name:test.name});data.bookings.filter(b=>b.uid===user?.uid&&b.providerId&&b.providerName&&['completed','in_progress','confirmed'].includes(b.status)).sort((a,c)=>c.updatedAt-a.updatedAt).forEach(b=>{if(!m.has(b.providerId)&&(b.providerId!==ADMIN_TEST_ID||adminTestOwner()))m.set(b.providerId,{id:b.providerId,name:b.providerName})});return[...m.values()].slice(0,8)}

function repeatBox(s){if(!canRepeat(s)||draft.rush)return'';const f=draft.freq||'once',n=draft.visits||4;
  const dates=draft.date&&f!=='once'?seriesDates(draft.date,f,n):[];
  return`<h3 class="gh">${t('How often?','Gaano kadalas?')}</h3><div class="chips">${['once','weekly','biweekly'].map(v=>`<button type="button" class="chip ${f===v?'on':''}" data-act="freq" data-v="${v}"><span>${freqLbl(v)}</span></button>`).join('')}</div>
  ${f==='once'?'':`<h3 class="gh">${t('Book ahead','I-book nang maaga')}</h3><div class="chips">${[4,8,12].map(v=>`<button type="button" class="chip ${n===v?'on':''}" data-act="visits" data-v="${v}"><span>${v} ${t('visits','bisita')}</span></button>`).join('')}</div>
  ${dates.length?`<p class="hint recdates">${dates.map(d=>prettyDate(d)).join(' · ')}${draft.time?' · '+timeLabel(draft.time):''}</p>`:`<p class="hint">${t('Pick the first day below.','Piliin ang unang araw sa ibaba.')}</p>`}
  <div class="note">${t('You pay for all visits when you book. Later you can move a visit within its week, or cancel one visit or all of them from your bookings. Cancelled visits are refunded.','Babayaran ang lahat ng bisita sa pag-book. Puwede mong ilipat ang isang bisita sa loob ng linggo nito, o kanselahin ang isa o lahat mula sa bookings mo. Ire-refund ang nakanselang bisita.')}</div>`}`}
function helperBox(){const L=myHelpers();if(!L.length)return'';const cur=draft.prefHelper||'';
  return`<h3 class="gh">${t('Your helper','Ang helper mo')}</h3><div class="chips">${[['',t('Any available helper','Kahit sinong available')],...L.map(h=>[h.id,h.name])].map(([v,l])=>`<button type="button" class="chip ${cur===v?'on':''}" data-act="prefh" data-id="${e(v)}" data-v="${e(l)}"><span>${v?'⭐ ':''}${e(l)}</span></button>`).join('')}</div>${cur?`<p class="hint">${t('We assign','Itatalaga namin si')} ${e(draft.prefHelperName)} ${t('whenever they are free. If not, we offer you another helper first.','kapag libre siya. Kung hindi, mag-aalok muna kami ng ibang helper.')}</p>`:''}`}

/* ---------- create the bookings (one, or a series) ---------- */
function seriesExtra(b,s){const N=visitsN(),f=N>1?draft.freq:'once',sid=N>1?uid():'';
  Object.assign(b,{freq:f,seriesId:sid,seriesIdx:1,seriesN:N,prefHelper:draft.prefHelper||'',prefHelperName:draft.prefHelper?(draft.prefHelperName||''):'',...wkRange(b.date)});
  if(N<2)return[];const vt=b.estimate+b.rushFee;
  return seriesDates(b.date,f,N).slice(1).map((d,i)=>{const{couponCode,couponUse,discount,...x}=b;return{...x,id:uid(),date:d,...wkRange(d),seriesIdx:i+2,total:vt,paidAmount:vt,finalAmount:vt,method:draft.method,payRef:draft.payRef,payOk:false}})}
async function writeRest(rest){if(!rest.length)return;if(LIVE){for(let i=0;i<rest.length;i+=400){const bt=db.batch();rest.slice(i,i+400).forEach(x=>bt.set(coll('bookings').doc(x.id),x));await bt.commit()}}else for(const x of rest)await put('bookings',x)}

/* ---------- customer: move one visit, cancel the rest ---------- */
function canMove(b){return b.uid===user?.uid&&['requested','confirmed'].includes(b.status)&&b.time!=='rush'&&!!b.wk}
function moveDialog(id){const b=data.bookings.find(x=>x.id===id);if(!b||!canMove(b))return;const n=manila(),days=Array.from({length:7},(_,i)=>isoAdd(b.wk,i)).filter(d=>d>=n.date);
  const hours=[];for(let h=OPEN;h<=LAST;h++)hours.push(String(h).padStart(2,'0')+':00');
  show(t('Change date or time','Palitan ang petsa o oras'),`<form class="formgrid" data-form="move" data-id="${e(id)}"><p class="hint">${t('Move this visit to another day or time in the same week','Ilipat ang bisitang ito sa ibang araw o oras sa parehong linggo')} (${prettyDate(b.wk)} – ${prettyDate(b.wkEnd)}).${b.providerName?' '+e(b.providerName)+' '+t('will be asked to confirm the new time.','ay hihilingang kumpirmahin ang bagong oras.'):''}</p>
  ${sel(t('Day','Araw'),'date',days.map(d=>[d,prettyDate(d)]),days.includes(b.date)?b.date:days[0])}${sel(t('Start time','Oras ng simula'),'time',hours.map(h=>[h,timeLabel(h)]),b.time)}
  <div id="ferr" class="note err" hidden></div><button class="btn block">${t('Save new time','I-save ang bagong oras')}</button></form>`)}
async function saveMove(form){const b=data.bookings.find(x=>x.id===form.dataset.id);if(!b||busy||!canMove(b))return;const f=Object.fromEntries(new FormData(form)),n=manila();
  if(!f.date||f.date<b.wk||f.date>b.wkEnd)return ferr(t('Pick a day in the same week.','Pumili ng araw sa parehong linggo.'));
  if(f.date<n.date||(f.date===n.date&&+f.time.slice(0,2)<=n.hour+1))return ferr(t('Pick a time at least 2 hours from now.','Pumili ng oras na kahit 2 oras mula ngayon.'));
  if(f.date===b.date&&f.time===b.time)return closeD();
  const patch={date:f.date,time:f.time,movedFrom:`${b.date} ${b.time}`};if(b.providerId){patch.helperResp='pending';if(b.status==='confirmed')patch.status='requested'}
  busy=true;try{await txUpdate('bookings',b,advance(b,patch));closeD();toast(t('Visit moved','Nailipat ang bisita'));render()}catch(err){ferr(safeError(err))}finally{busy=false}}
async function cancelRest(id){const b=data.bookings.find(x=>x.id===id);if(!b||busy)return;const L=upcomingIn(b).filter(x=>x.uid===user?.uid);if(!L.length)return;
  const refund=L.reduce((s,x)=>s+(x.paymentStatus==='paid'?x.paidAmount:0),0);
  if(!confirm(`${t('Cancel all','Kanselahin ang lahat ng')} ${L.length} ${t('remaining visits?','natitirang bisita?')}${refund?' '+t('We refund','Ibabalik namin ang')+' '+money(refund)+'.':''}`))return;
  busy=true;let n=0;try{for(const x of L){await txUpdate('bookings',x,advance(x,{status:'cancelled'}));n++}toast(`${n} ${t('visits cancelled','bisita ang nakansela')}`)}catch(err){toast(safeError(err))}finally{busy=false;render()}}
function recActions(b){if(b.uid!==user?.uid)return'';const out=[];if(canMove(b))out.push(`<button class="btn sm light" data-act="move" data-id="${e(b.id)}">${I('cal')} ${t('Change date or time','Palitan ang petsa o oras')}</button>`);
  if(b.seriesId&&['requested','confirmed'].includes(b.status)&&upcomingIn(b).length>1)out.push(`<button class="btn sm light" data-act="cancelrest" data-id="${e(b.id)}">${t('Cancel all remaining','Kanselahin ang lahat ng natitira')}</button>`);
  if(b.status==='completed'&&b.providerId&&b.providerName)out.push(`<button class="btn sm light" data-act="againwith" data-id="${e(b.id)}">⭐ ${t('Book','I-book si')} ${e(b.providerName.split(' ')[0])} ${t('again','ulit')}</button>`);
  return out.join('')}

/* ---------- admin: one helper for the whole series, payment for the whole series ---------- */
function seriesAdmin(b){if(!b.seriesId&&!b.prefHelper)return'';const up=upcomingIn(b),pv=b.prefHelper?data.providers.find(p=>p.id===b.prefHelper):null,unassigned=up.filter(x=>x.providerId!==b.prefHelper).length;
  return`<div class="panel recpanel">${b.seriesId?`<b>🔁 ${freqLbl(b.freq)} · ${t('visit','visit')} ${b.seriesIdx} ${t('of','sa')} ${b.seriesN}</b><p class="hint">${seriesOf(b).map(x=>`<span class="${x.id===b.id?'on':''} ${x.status==='cancelled'?'x':''}">${prettyDate(x.date)}${x.providerName?' · '+e(x.providerName.split(' ')[0]):''}</span>`).join(' ')}</p>`:''}
  ${b.prefHelper?`<p>⭐ ${t('Customer wants','Gusto ng customer si')} <b>${e(b.prefHelperName)}</b>${pv?'':` · <span class="red">${t('no longer active','hindi na aktibo')}</span>`}</p>`:''}
  ${pv&&b.seriesId&&unassigned?`<button class="btn sm" data-act="assignall" data-id="${e(b.id)}" data-v="${e(pv.id)}">${t('Assign','Italaga si')} ${e(pv.name.split(' ')[0])} ${t('to all','sa lahat ng')} ${up.length} ${t('upcoming visits','paparating na bisita')}</button>`:''}</div>`}
async function assignSeries(id,pid,quiet,choice){const b=data.bookings.find(x=>x.id===id),pv=data.providers.find(p=>p.id===pid);if(!b||!pv||busy||!choice)return 0;if(!staffPhotoReady(pv)){toast(t('A reviewed helper photo is required','Kailangan ang reviewed na larawan'));return 0}
  const L=upcomingIn(b).filter(x=>x.providerId!==pid&&canAssignProvider(pv,x));let n=0,skip=0;busy=true;
  try{for(const x of L){if(['day','hours'].includes(offAt(pv,x.date,x.time))||pv.blocked||pv.removed){skip++;continue}
      const next=advance(x,{providerId:pv.id,providerUid:pv.uid||'',providerName:pv.name,helperResp:'pending',helperNote:''});
      if(choice.mode==='grab'&&(choice.address!==x.address||choice.area!==x.area||JSON.stringify(copyPin(choice.location))!==JSON.stringify(copyPin(x.location))||choice.kmOut===null||choice.minOut===null||choice.kmBack===null||choice.minBack===null)){skip++;continue}
      const oldPlan=transportPlan(x.id),plan={...choice,id:x.id,providerId:pv.id,date:x.date,time:x.time,address:x.address,area:x.area,location:transportPin(x.location),quoteOut:null,quoteBack:null,estimateOut:choice.mode==='grab'&&choice.kmOut!==null&&choice.minOut!==null?grabLeg(choice.kmOut,choice.minOut):null,estimateBack:choice.mode==='grab'&&choice.kmBack!==null&&choice.minBack!==null?grabLeg(choice.kmBack,choice.minBack):null,actualOut:oldPlan?.actualOut??null,actualBack:oldPlan?.actualBack??null,updatedAt:Math.max(Date.now(),(oldPlan?.updatedAt||0)+1)};
      try{await saveBookingTransport(x,next,plan);n++}catch(err){console.warn('Series transport skipped',err);skip++}}
    if(!quiet)toast(`${pv.name}: ${n} ${t('visits assigned','bisita ang naitalaga')}${skip?` · ${skip} ${t('skipped (availability / transport)','nilaktawan (availability / transport)')}`:''}`)}catch(err){toast(safeError(err))}finally{busy=false;if(!quiet){closeD();render()}}return n}
async function payOkSeries(b){const L=seriesOf(b).filter(x=>x.id!==b.id&&x.paymentStatus==='paid'&&!x.payOk&&x.payRef===b.payRef&&x.status!=='cancelled');let n=0;
  for(const x of L){try{await txUpdate('bookings',x,advance(x,{payOk:true,...(x.status==='requested'&&x.providerId&&x.helperResp==='accepted'?{status:'confirmed'}:{})}));n++}catch(err){console.warn(err)}}return n}
/* helper: accept every pending visit of a series in one tap */
async function acceptSeries(id){const b=(data.jobs||[]).find(x=>x.id===id);if(!b)return;const L=(data.jobs||[]).filter(x=>x.seriesId===b.seriesId&&x.helperResp!=='accepted'&&['requested','confirmed'].includes(x.status));
  for(const x of L)await respondJob(x.id,'accepted','');}

/* publish catalogue additions (new services) automatically when the admin opens the console */
let pubOnce=false;async function autoPublish(){if(pubOnce||!LIVE||!admin||!loaded.services)return;const todo=syncTodo();if(!todo.length)return;pubOnce=true;
  try{for(let i=0;i<todo.length;i+=200){const bt=db.batch();todo.slice(i,i+200).forEach(x=>{const o=data.services.find(y=>y.id===x.id);bt.set(coll('services').doc(x.id),{...x,active:o?o.active:true})});await bt.commit()}toast(`${todo.length} ${t('services published to the live catalogue','serbisyo ang na-publish')}`)}catch(err){console.warn('publish',err)}}
