const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({window:{TAOPO_CONFIG:{live:true,admins:[]},addEventListener(){}},document:{addEventListener(){},documentElement:{},querySelector(){return {innerHTML:'',classList:{add(){},remove(){}}}}},localStorage:{getItem(){return null},setItem(){}},location:{hash:'#account'},console,setTimeout(){},clearTimeout(){},setInterval(){}});
for(const f of ['data.js','pay.js','rec.js','logistics.js','app.js']){
 let code=fs.readFileSync(path.join(root,f),'utf8');
 if(f==='app.js')code=code.replace('readRoute();boot();if(!LIVE)render();','readRoute();').replace("if('serviceWorker' in navigator&&location.protocol==='https:')","if(false)");
 vm.runInContext(code,ctx,{filename:f});
}
const run=code=>vm.runInContext(code,ctx);
run(`
Date.now=()=>Date.parse('2026-12-28T10:00:00+08:00');
user={uid:'customer',email:'sample@example.com',emailVerified:true};
const base={uid:'customer',serviceId:'blowdry',serviceName:'Hair wash & blow-dry',date:'2026-12-20',time:'11:00',status:'confirmed',area:'Makati',createdAt:1000,providerName:'Helper',providerUid:'helper',method:'GCash',total:500,paidAmount:500,paymentStatus:'paid',payOk:true,rush:false,history:[],sel:[],notes:'',rating:null};
data.bookings=[
 {...base,id:'past-hair',serviceName:'Past hair appointment'},
 {...base,id:'future-late',serviceName:'Later job',date:'2026-12-30',time:'10:00',createdAt:500},
 {...base,id:'future-early',serviceName:'Next job',date:'2026-12-28',time:'11:00',createdAt:2000},
 {...base,id:'elapsed-same-day',date:'2026-12-28',time:'09:00'},
 {...base,id:'complete',date:'2026-12-30',status:'completed'},
 {...base,id:'cancelled',date:'2026-12-30',status:'cancelled'},
 {...base,id:'stale-progress',status:'in_progress'},
 {...base,id:'live',date:'2026-12-28',time:'09:00',status:'in_progress',checkInAt:Date.now()-3600000},
 {...base,id:'other',uid:'other',date:'2026-12-28',time:'10:30'}
];
`);
assert.equal(run('nextBooking().id'),'future-early');
assert.equal(run('customerBookings(data.bookings).up.map(b=>b.id).join(",")'),'future-early,future-late');
assert.equal(run('customerBookings(data.bookings).current[0].id'),'live');
assert.equal(run('customerBookings(data.bookings).past.some(b=>b.id==="past-hair")'),true);
assert.equal(run('customerBookings(data.bookings).past.some(b=>b.id==="elapsed-same-day")'),true);
assert.equal(run('customerBookings(data.bookings).past.some(b=>b.id==="stale-progress")'),true);
assert.equal(run('isUpcomingBooking({...base,time:"rush",createdAt:Date.now()-60*60000})'),true);
assert.equal(run('isUpcomingBooking({...base,time:"rush",createdAt:Date.now()-121*60000})'),false);
assert.equal(run('bookingStart({...base,date:"2026-12-28",time:"10:00"})'),Date.parse('2026-12-28T02:00:00Z'));
assert.equal(run('isUpcomingBooking({...base,date:"2026-12-28",time:"10:00"})'),true);
assert.equal(run('isPastUnresolved(data.bookings[0])'),true);
assert.equal(run('data.bookings[0].status'),'confirmed','The app must not invent status changes.');
assert.match(run('bookingCard(data.bookings[0])'),/status has not been finalised/);
assert.doesNotMatch(run('acctBookingList("up")'),/Past hair appointment/);
assert.match(run('acctBookingList("past")'),/Past hair appointment/);
assert.match(run('acctBookingList("up")'),/In progress now/);
assert.doesNotMatch(run('bookings()'),/Past hair appointment/);
run('filt.bt="past"');
assert.match(run('bookings()'),/Past hair appointment/);
console.log('PASS: Manila time, old confirmed jobs, same-day expired slots, rush windows, current work, nearest-first sorting, customer isolation, home/account/bookings consistency and unchanged stored status');
