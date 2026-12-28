// FIRESTORE_EMULATOR_HOST must target a local isolated emulator.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,updateDoc,getDoc,deleteDoc,writeBatch}=require('firebase/firestore');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-taopo-relocation',firestore:{rules:fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8')}});
const auth=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true,taopoAdmin:false}).firestore();
const admin=auth('a','hugues.raingeard@gmail.com'),cust=auth('c','c@example.com'),helper=auth('h','h@example.com'),driver=auth('d','d@example.com'),other=auth('other','other@example.com');
const ref=(db,c,id)=>doc(db,'taopo_v3','app',c,id),get=async(db,c,id)=>(await getDoc(ref(db,c,id))).data();
const old={address:'Old home',area:'Makati',landmark:'Lobby',floor:'12',unitNumber:'1203',location:{lat:14.55,lng:121.02}};
const next={address:'New home',area:'Taguig',landmark:'Gate',floor:'4',unitNumber:'401',location:{lat:14.54,lng:121.05}};
const profile={id:'c',uid:'c',name:'Customer',phone:'09123456789',...old,updatedAt:Date.now()};
const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const provider={id:'driver',uid:'d',name:'Driver',kind:'backoffice',role:'driver',active:true,verified:true,photo:'data:image/jpeg;base64,/9j/AAAA',photoReviewed:true};
const booking=(id,extra={})=>{const n=Date.now()-1000;return{id,uid:'c',serviceId:'clean',serviceName:'Clean',cat:'clean',unit:'visit',qty:1,helpers:1,rush:false,sel:[],extra:0,estimate:500,rushFee:0,total:500,date:date(4),time:'10:00',name:'Customer',phone:'09123456789',...old,notes:'Keep this',method:'GCash',payRef:'TESTPAY',payOk:true,status:'confirmed',paymentStatus:'paid',paidAmount:500,providerId:'helper',providerUid:'h',providerName:'Helper',helperResp:'accepted',helperNote:'OK',finalAmount:500,rating:null,review:'',createdAt:n,updatedAt:n,history:[{status:'requested',at:n-2},{status:'confirmed',at:n}],...extra}};
const stop=b=>({id:b.id,driverId:'driver',driverUid:'d',date:b.date,time:b.time,serviceName:b.serviceName,helperName:b.providerName,address:b.address,area:b.area,location:b.location,floor:b.floor,unitNumber:b.unitNumber,status:b.status,done:false,doneAt:0});
const transport=b=>({id:b.id,providerId:b.providerId,date:b.date,time:b.time,address:b.address,area:b.area,location:b.location,mode:'grab',driverId:'',kmOut:5,kmBack:5,minOut:30,minBack:30,estimateOut:150,estimateBack:150,quoteOut:null,quoteBack:null,actualOut:140,actualBack:null,updatedAt:Date.now()});
const move=b=>{const n=Math.max(Date.now(),b.updatedAt+1);return{...b,...next,addressSource:'profile',status:'requested',providerId:'',providerUid:'',providerName:'',helperResp:'',helperNote:'',updatedAt:n,history:[...b.history,{status:'requested',at:n,reason:'location_changed'}]}};
try{
 const entries=[booking('assigned'),booking('requested',{status:'requested',providerId:'',providerUid:'',providerName:'',helperResp:'',helperNote:''}),booking('family',{forMember:'f'}),booking('alternate',{address:'Alternate'}),booking('past',{date:date(-1)}),booking('ongoing',{status:'in_progress'}),booking('rush',{time:'rush',rush:true}),booking('other',{uid:'other'}),booking('cancelled',{status:'cancelled'})];
 await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();for(const b of entries)await setDoc(ref(d,'bookings',b.id),b);await setDoc(ref(d,'providers','driver'),provider);await setDoc(ref(d,'driverStops','assigned'),stop(entries[0]));await setDoc(ref(d,'transportPlans','assigned'),transport(entries[0]))});
 const missing=await assertSucceeds(getDoc(ref(cust,'profiles','c')));assert.equal(missing.exists(),false);
 await assertSucceeds(setDoc(ref(cust,'profiles','c'),profile));
 await assertFails(setDoc(ref(cust,'bookings','assigned'),move(entries[0])));
 await assertFails(setDoc(ref(cust,'profiles','c'),{...profile,...next}));
 await assertFails(setDoc(ref(cust,'profiles','c'),{...profile,...next,previousAddress:{...old,address:'Fake'}}));
 await assertSucceeds(setDoc(ref(cust,'profiles','c'),{...profile,...next,previousAddress:old}));
 await assertFails(setDoc(ref(cust,'profiles','c'),{...profile,...next,address:'Third home',previousAddress:next}));
 await assertFails(getDoc(ref(helper,'profiles','c')));
 await assertFails(setDoc(ref(cust,'bookings','assigned'),move(entries[0]))); // must remove route atomically
 await assertFails(deleteDoc(ref(cust,'driverStops','assigned')));
 for(const id of ['family','past','ongoing','rush','other','cancelled'])await assertFails(setDoc(ref(cust,'bookings',id),move(entries.find(x=>x.id===id))));
 await assertFails(setDoc(ref(other,'bookings','assigned'),move(entries[0])));
 await assertFails(setDoc(ref(helper,'bookings','assigned'),move(entries[0])));
 let batch=writeBatch(cust);batch.set(ref(cust,'bookings','assigned'),{...move(entries[0]),paidAmount:1});batch.delete(ref(cust,'driverStops','assigned'));await assertFails(batch.commit());
 batch=writeBatch(cust);batch.set(ref(cust,'bookings','assigned'),move(entries[0]));batch.delete(ref(cust,'driverStops','assigned'));await assertSucceeds(batch.commit());
 const moved=await get(cust,'bookings','assigned');assert.equal(moved.address,next.address);assert.equal(moved.status,'requested');assert.equal(moved.providerUid,'');assert.equal(moved.paidAmount,500);assert.equal(moved.payOk,true);assert.equal(moved.history.at(-1).reason,'location_changed');assert.equal(moved.addressSource,'profile');
 await assertFails(getDoc(ref(helper,'bookings','assigned')));await assertFails(getDoc(ref(driver,'driverStops','assigned')));
 const expense=await get(admin,'transportPlans','assigned');assert.equal(expense.actualOut,140);await assertFails(getDoc(ref(cust,'transportPlans','assigned')));
 await assertSucceeds(setDoc(ref(cust,'bookings','requested'),move(entries[1])));
 await assertFails(setDoc(ref(cust,'bookings','requested'),move(entries[1]))); // no duplicate relocation
 await assertSucceeds(setDoc(ref(cust,'profiles','c'),{...profile,...next,updatedAt:Date.now()}));
 // A customer's explicit move to their current saved address also works after the previous marker has been cleared.
 await assertSucceeds(setDoc(ref(cust,'bookings','alternate'),move(entries.find(x=>x.id==='alternate'))));
 console.log('PASS: relocation rules, authorized previous address marker, future-only own visit, family/alternate/past/rush exclusion, atomic dispatch release, payment/audit/expense preservation and access revocation');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
