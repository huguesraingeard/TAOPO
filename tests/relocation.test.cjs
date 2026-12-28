const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({window:{TAOPO_CONFIG:{live:true,admins:['hugues.raingeard@gmail.com']},addEventListener(){}},document:{addEventListener(){},documentElement:{},querySelector(){return{innerHTML:'',classList:{add(){},remove(){}}}}},localStorage:{getItem(){return null},setItem(){}},location:{hash:'#account'},console,setTimeout(){},clearTimeout(){},setInterval(){}});
for(const f of ['data.js','pay.js','rec.js','logistics.js','app.js']){
 let code=fs.readFileSync(path.join(root,f),'utf8');if(f==='app.js')code=code.replace('readRoute();boot();if(!LIVE)render();','readRoute();').replace("if('serviceWorker' in navigator&&location.protocol==='https:')","if(false)");
 vm.runInContext(code,ctx,{filename:f});
}
const run=code=>vm.runInContext(code,ctx);
const old={address:'Old home',area:'Makati',landmark:'Lobby',floor:'12',unitNumber:'1203',location:{lat:14.55,lng:121.02}};
const next={address:'New home',area:'Taguig',landmark:'Gate',floor:'4',unitNumber:'401',location:{lat:14.54,lng:121.05}};
const profile={id:'c',uid:'c',name:'Customer',phone:'09123456789',...old,updatedAt:Date.now()-1000};
const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const booking=(id,extra={})=>{const n=Date.now()-1000;return{id,uid:'c',serviceId:'clean',serviceName:'Clean',cat:'clean',unit:'visit',date:date(4),time:'10:00',...old,notes:'Keep this',method:'GCash',payRef:'TESTPAY',payOk:true,status:'confirmed',paymentStatus:'paid',paidAmount:500,providerId:'helper',providerUid:'h',providerName:'Helper',helperResp:'accepted',helperNote:'OK',finalAmount:500,rating:null,review:'',createdAt:n,updatedAt:n,history:[{status:'requested',at:n-2},{status:'confirmed',at:n}],...extra}};
const original=[booking('one'),booking('two',{status:'requested'}),booking('family',{forMember:'f'}),booking('alternate',{address:'Other'}),booking('differentpin',{location:{lat:14.51,lng:121.02}}),booking('past',{date:date(-1)}),booking('ongoing',{status:'in_progress'}),booking('rush',{time:'rush'}),booking('other',{uid:'other'}),booking('complete',{status:'completed'})];
const docs=new Map([['profiles/c',profile],...original.map(b=>['bookings/'+b.id,b]),['driverStops/one',{id:'one',driverId:'driver'}],['transportPlans/one',{id:'one',...old,providerId:'helper',date:original[0].date,time:'10:00',mode:'grab',actualOut:140,actualBack:null,estimateOut:150,estimateBack:160}]]);
const clone=v=>JSON.parse(JSON.stringify(v));
const snapshots=key=>({id:key.split('/')[1],ref:ref(key),exists:docs.has(key),data:()=>clone(docs.get(key))});
const ref=key=>({key,get:async()=>snapshots(key)});
const collection=k=>({doc:id=>ref(k+'/'+id),where:(_field,_op,v)=>({get:async()=>({docs:[...docs.keys()].filter(key=>key.startsWith(k+'/')&&docs.get(key).uid===v).map(snapshots)})})});
let fail=true;
const fakeDb={collection:()=>({doc:()=>({collection})}),runTransaction:async callback=>{
 const writes=[];const result=await callback({get:async r=>snapshots(r.key),set:(r,v)=>writes.push([r.key,clone(v)]),delete:r=>writes.push([r.key,null])});
 if(fail&&writes.some(([key])=>key==='bookings/two'))throw new Error('network');
 for(const [key,value] of writes)if(value===null)docs.delete(key);else docs.set(key,value);return result;
}};
ctx.fakeDb=fakeDb;ctx.orig=original;ctx.initial=profile;ctx.target=next;
ctx.FormData=class{constructor(){return Object.entries({...next,name:'Customer',phone:'09123456789',pinLat:String(next.location.lat),pinLng:String(next.location.lng)})}};
run('db=fakeDb;user={uid:"c",email:"c@example.com",emailVerified:true};data.profiles=[initial];data.bookings=orig;ready=true;let notice="";ferr=x=>{notice=x};toast=x=>{notice=x};render=()=>{}');
(async()=>{
 assert.equal(run('relocationEligible(orig[0],initial,"c")'),true);
 assert.equal(run('relocationEligible({...orig[0],location:null,floor:"",unitNumber:"",landmark:""},initial,"c")'),true);
 assert.equal(run('relocationEligible({...orig[0],unitNumber:"999"},initial,"c")'),false);
 assert.equal(run('relocationEligible({...orig[0],address:"stale",addressSource:"profile"},initial,"c")'),true);
 assert.equal(run('relocationEligible({...orig[0],addressSource:"alternate"},initial,"c")'),false);
 assert.equal(run('bookingAddressSource(orig[0],initial)'),"profile");
 assert.equal(run('bookingAddressSource(orig[3],initial)'),"alternate");
 for(const i of [2,3,4,5,6,7,8,9])assert.equal(run('relocationEligible(orig['+i+'],initial,"c")'),false);
 // Exercise the actual profile submit entry point, including a partial outage.
 await run('saveProfile({})');
 assert.equal(docs.get('profiles/c').address,next.address);assert.ok(docs.get('profiles/c').previousAddress);
 assert.equal(docs.get('bookings/one').status,'requested');assert.equal(docs.get('bookings/one').providerUid,'');assert.equal(docs.get('bookings/one').address,next.address);assert.equal(docs.has('driverStops/one'),false);
 assert.equal(docs.get('bookings/two').address,old.address);assert.match(run('notice'),/retry/i);
 fail=false;await run('saveProfile({})');
 assert.equal(docs.get('bookings/two').address,next.address);assert.equal('previousAddress' in docs.get('profiles/c'),false);
 for(const b of original.slice(2))assert.deepEqual(docs.get('bookings/'+b.id),b);
 const moved=docs.get('bookings/one');assert.equal(moved.paidAmount,500);assert.equal(moved.payOk,true);assert.equal(moved.notes,'Keep this');assert.equal(moved.history.at(-1).reason,'location_changed');assert.equal(moved.history.length,3);
 ctx.moved=moved;ctx.plan=docs.get('transportPlans/one');assert.equal(run('transportFare(plan,moved).actual'),140);assert.equal(run('transportFare(plan,moved).estimate'),0);
 assert.match(run('bookingCard(moved)'),/New home/);assert.match(run('bookingCard(moved)'),/under review/);
 // Alternate destination at checkout does not overwrite existing profile.
 ctx.alt=original[3];await run('seedBookingProfile(alt)');assert.equal(docs.get('profiles/c').address,next.address);
 // Older booking already missed by a previous profile save can be explicitly moved.
 ctx.confirm=()=>true;ctx.savedProfile=docs.get('profiles/c');run('data.profiles=[savedProfile]');
 await run('useSavedAddress("alternate")');
 assert.equal(docs.get('bookings/alternate').status,'requested');
 assert.equal(docs.get('bookings/alternate').address,next.address);
 assert.equal(docs.get('bookings/alternate').addressSource,'profile');
 // Recovery with no previous-address marker: earlier version had moved this visit
 // once but skipped a later relocation because its stored text/pin was stale.
 const linked=booking('stale-linked',{address:'Older address',location:null,history:[{status:'requested',at:Date.now()-3000,reason:'location_changed'}]});
 const intentional=booking('intentional',{addressSource:'alternate'});
 docs.set('bookings/stale-linked',linked);docs.set('bookings/intentional',intentional);
 ctx.savedProfile=docs.get('profiles/c');
 assert.equal(await run('finishProfileRelocation(savedProfile)'),1);
 assert.equal(docs.get('bookings/stale-linked').address,next.address);
 assert.deepEqual(docs.get('bookings/stale-linked').location,next.location);
 assert.equal(docs.get('bookings/stale-linked').status,'requested');
 assert.equal(docs.get('bookings/stale-linked').addressSource,'profile');
 assert.deepEqual(docs.get('bookings/intentional'),intentional);
 console.log('PASS: profile form propagation, atomic booking and driver stop, interrupted retry, exclusion rules, payment and history preservation, stale transport costs, alternate checkout');
})().catch(e=>{console.error(e);process.exitCode=1});
