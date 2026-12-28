// FIRESTORE_EMULATOR_HOST must target a local isolated emulator.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,updateDoc,getDoc,getDocs,collection,writeBatch,query,where}=require('firebase/firestore');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-taopo-transport',firestore:{rules:fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8')}});
const auth=(uid,email,staff=false)=>env.authenticatedContext(uid,{email,email_verified:true,taopoAdmin:staff}).firestore();
const admin=auth('a','hugues.raingeard@gmail.com'),cust=auth('c','cust@example.com'),helper=auth('h','h@example.com'),driver=auth('d','d@example.com'),other=auth('other','other@example.com');
const ref=(db,c,id)=>doc(db,'taopo_v3','app',c,id),col=(db,c)=>collection(db,'taopo_v3','app',c);
const pin={lat:14.55,lng:121.02};
const provider=(id,uid,role='',kind='individual')=>({id,uid,name:id,phone:'09123456789',skills:[],areas:['Makati'],days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],from:8,to:19,rush:false,kind,role,emp:'employee',active:true,verified:true,photo:'data:image/jpeg;base64,/9j/AAAA',photoReviewed:true});
const booking=(id,p='')=>{const n=Date.now();return{id,uid:'c',serviceId:'clean-test',serviceName:'Test Clean',cat:'clean',unit:'visit',qty:1,helpers:1,rush:false,sel:[],extra:0,estimate:500,rushFee:0,total:500,area:'Makati',date:'2026-12-29',time:'10:00',name:'Test',phone:'09123456789',address:'Test address',landmark:'',notes:'',location:pin,method:'GCash',payRef:'TEST1',payOk:true,status:'requested',paymentStatus:'paid',paidAmount:500,providerId:p,providerUid:p?'h':'',providerName:p?'helper':'',helperResp:p?'pending':'',helperNote:'',finalAmount:500,rating:null,review:'',createdAt:n,updatedAt:n,history:[{status:'requested',at:n}]}};
const assign=b=>({...b,providerId:'helper',providerUid:'h',providerName:'helper',helperResp:'pending',updatedAt:Math.max(Date.now(),b.updatedAt+1)});
const plan=(b,mode='driver')=>({id:b.id,providerId:b.providerId,date:b.date,time:b.time,address:b.address,area:b.area,location:b.location,mode,driverId:mode==='driver'?'driver':'',kmOut:mode==='grab'?5:null,kmBack:mode==='grab'?5:null,minOut:mode==='grab'?30:null,minBack:mode==='grab'?30:null,estimateOut:mode==='grab'?150:null,estimateBack:mode==='grab'?150:null,quoteOut:null,quoteBack:null,actualOut:null,actualBack:null,updatedAt:Date.now()});
const stop=b=>({id:b.id,driverId:'driver',driverUid:'d',date:b.date,time:b.time,serviceName:b.serviceName,helperName:b.providerName,address:b.address,area:b.area,location:b.location,status:b.status,done:false,doneAt:0,schedule:{serviceId:b.serviceId,qty:b.qty,unit:b.unit,checkInAt:b.checkInAt||0,checkOutAt:b.checkOutAt||0},pickedUpAt:0});
const getB=async (db,id)=>(await getDoc(ref(db,'bookings',id))).data();
try{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(ref(db,'providers','helper'),provider('helper','h'));await setDoc(ref(db,'providers','driver'),provider('driver','d','driver','backoffice'));await setDoc(ref(db,'providers','unreviewed-driver'),{...provider('unreviewed-driver','ud','driver','backoffice'),photoReviewed:false});await setDoc(ref(db,'providers','unreviewed-helper'),{...provider('unreviewed-helper','uh'),photoReviewed:false});for(const id of ['driver-job','grab-job','legacy','photo-driver-job','photo-helper-job'])await setDoc(ref(db,'bookings',id),booking(id,id==='legacy'?'helper':''))});
 const pd=assign(await getB(admin,'photo-driver-job'));let blocked=writeBatch(admin);blocked.set(ref(admin,'bookings',pd.id),pd);blocked.set(ref(admin,'transportPlans',pd.id),{...plan(pd),driverId:'unreviewed-driver'});blocked.set(ref(admin,'driverStops',pd.id),{...stop(pd),driverId:'unreviewed-driver',driverUid:'ud'});await assertFails(blocked.commit());
 const ph={...assign(await getB(admin,'photo-helper-job')),providerId:'unreviewed-helper',providerUid:'uh',providerName:'unreviewed-helper'};blocked=writeBatch(admin);blocked.set(ref(admin,'bookings',ph.id),ph);blocked.set(ref(admin,'transportPlans',ph.id),plan(ph,'grab'));await assertFails(blocked.commit());
 // ADMIN1 is a virtual driver, available only to the verified owner for their own booking.
 const staff=auth('staff','staff@example.com',true);
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();for(const id of ['owner-test','other-test','wrong-uid','other-admin','customer-test'])await setDoc(ref(db,'bookings',id),{...booking(id),uid:id==='other-test'||id==='customer-test'?'c':'a'});});
 const testAssign=async(db,id,driverUid='a')=>{const b=assign(await getB(db,id)),batch=writeBatch(db);batch.set(ref(db,'bookings',id),b);batch.set(ref(db,'transportPlans',id),{...plan(b),driverId:'ADMIN1-DRIVER'});batch.set(ref(db,'driverStops',id),{...stop(b),driverId:'ADMIN1-DRIVER',driverUid});return batch.commit()};
 await assertFails(testAssign(admin,'other-test'));
 await assertFails(testAssign(admin,'wrong-uid','d'));
 await assertFails(testAssign(staff,'other-admin'));
 await assertFails(testAssign(cust,'customer-test','c'));
 await assertFails(setDoc(ref(admin,'providers','ADMIN1-DRIVER'),provider('ADMIN1-DRIVER','a','driver','backoffice')));
 await assertSucceeds(testAssign(admin,'owner-test'));
 const testStop=(await getDoc(ref(admin,'driverStops','owner-test'))).data();
 assert.equal(testStop.driverId,'ADMIN1-DRIVER');assert.equal(testStop.driverUid,'a');
 await assertFails(getDoc(ref(driver,'driverStops','owner-test')));
 await assertFails(getDoc(ref(cust,'driverStops','owner-test')));
 await assertFails(getDocs(query(col(driver,'driverStops'),where('driverId','==','ADMIN1-DRIVER'),where('driverUid','==','a'))));
 await assertFails(updateDoc(ref(helper,'driverStops','owner-test'),{driverUid:'h'}));
 // A reopened booking with a legacy written-only address cannot be dispatched until its pin is confirmed.
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),b=booking('needs-pin');await setDoc(ref(db,'bookings',b.id),{...b,location:null,history:[...b.history,{status:'requested',at:b.updatedAt,reason:'location_changed'}]})});
 const noPin=assign(await getB(admin,'needs-pin'));let pinBatch=writeBatch(admin);pinBatch.set(ref(admin,'bookings',noPin.id),noPin);pinBatch.set(ref(admin,'transportPlans',noPin.id),plan(noPin,'grab'));await assertFails(pinBatch.commit());
 const withPin={...noPin,location:pin};pinBatch=writeBatch(admin);pinBatch.set(ref(admin,'bookings',withPin.id),withPin);pinBatch.set(ref(admin,'transportPlans',withPin.id),plan(withPin,'grab'));await assertSucceeds(pinBatch.commit());
 // Past Manila-day booking may be reconciled without a made-up driver/Grab record.
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();for(const id of ['old-reconcile','old-unpaid','old-today','future-disguised','old-recent-checkin']){const b=booking(id);await setDoc(ref(db,'bookings',id),{...b,date:id==='old-today'?today:id==='future-disguised'?'2099-01-01':'2020-01-01',...(id==='old-unpaid'?{paymentStatus:'unpaid',paidAmount:0,payOk:false}:{}),...(id==='old-recent-checkin'?{status:'in_progress',checkInAt:Date.now()}: {})})}});
 const old=assign(await getB(admin,'old-reconcile'));await assertSucceeds(setDoc(ref(admin,'bookings',old.id),old));
 const transition=async(id,status)=>{const b=await getB(admin,id),n=Math.max(Date.now(),b.updatedAt+1);return setDoc(ref(admin,'bookings',id),{...b,status,history:[...b.history,{status,at:n}],updatedAt:n})};
 await assertFails(updateDoc(ref(admin,'bookings',old.id),{date:'2099-01-01',updatedAt:old.updatedAt+10}));
 await assertSucceeds(transition(old.id,'confirmed'));await assertSucceeds(transition(old.id,'in_progress'));await assertSucceeds(transition(old.id,'completed'));
 assert.equal((await getDoc(ref(admin,'transportPlans',old.id))).exists(),false);assert.equal((await getDoc(ref(admin,'driverStops',old.id))).exists(),false);
 await assertFails(setDoc(ref(admin,'bookings','old-today'),assign(await getB(admin,'old-today'))));
 await assertFails(setDoc(ref(admin,'bookings','future-disguised'),{...assign(await getB(admin,'future-disguised')),date:'2020-01-01'}));
 const unpaid=assign(await getB(admin,'old-unpaid'));await assertSucceeds(setDoc(ref(admin,'bookings',unpaid.id),unpaid));await assertFails(transition(unpaid.id,'confirmed'));
 const checked=assign(await getB(admin,'old-recent-checkin'));await assertFails(setDoc(ref(admin,'bookings',checked.id),checked));
 const b=assign(await getB(admin,'driver-job'));
 await assertFails(setDoc(ref(admin,'bookings',b.id),b));
 let batch=writeBatch(admin);batch.set(ref(admin,'bookings',b.id),b);batch.set(ref(admin,'transportPlans',b.id),plan(b));await assertFails(batch.commit());
 batch=writeBatch(admin);batch.set(ref(admin,'bookings',b.id),b);batch.set(ref(admin,'transportPlans',b.id),plan(b));batch.set(ref(admin,'driverStops',b.id),stop(b));await assertSucceeds(batch.commit());
 await assertSucceeds(getDoc(ref(admin,'transportPlans',b.id)));
 for(const db of [cust,helper,driver,other]){await assertFails(getDoc(ref(db,'transportPlans',b.id)));await assertFails(getDocs(col(db,'transportPlans')))}
 await assertSucceeds(getDocs(query(col(driver,'driverStops'),where('driverId','==','driver'),where('driverUid','==','d'))));
 await assertFails(updateDoc(ref(driver,'driverStops',b.id),{done:true,doneAt:Date.now()}));
 assert.equal((await getB(cust,b.id)).finalAmount,500);assert.equal((await getB(helper,b.id)).finalAmount,500);
 assert.equal(Object.hasOwn(await getB(cust,b.id),'estimateOut'),false);
 const g=assign(await getB(admin,'grab-job'));
 batch=writeBatch(admin);batch.set(ref(admin,'bookings',g.id),g);batch.set(ref(admin,'transportPlans',g.id),plan(g,'grab'));await assertSucceeds(batch.commit());
 await assertFails(getDoc(ref(driver,'transportPlans',g.id)));
 await assertFails(updateDoc(ref(driver,'transportPlans',g.id),{actualOut:99}));
 const p=(await getDoc(ref(admin,'transportPlans',g.id))).data();await assertSucceeds(updateDoc(ref(admin,'transportPlans',g.id),{actualOut:140,updatedAt:Math.max(Date.now(),p.updatedAt+1)}));
 const prev=await getB(helper,b.id),n=Math.max(Date.now(),prev.updatedAt+1),confirmed={...prev,status:'confirmed',helperResp:'accepted',updatedAt:n,history:[...prev.history,{status:'confirmed',at:n}]};
 batch=writeBatch(helper);batch.set(ref(helper,'bookings',b.id),confirmed);batch.update(ref(helper,'driverStops',b.id),{status:'confirmed'});await assertSucceeds(batch.commit());
 await assertSucceeds(updateDoc(ref(driver,'driverStops',b.id),{done:true,doneAt:Date.now()}));
 await assertFails(updateDoc(ref(driver,'driverStops',b.id),{pickedUpAt:Date.now()}));
 const m=Math.max(Date.now(),confirmed.updatedAt+1);batch=writeBatch(cust);batch.update(ref(cust,'bookings',b.id),{status:'cancelled',updatedAt:m,history:[...confirmed.history,{status:'cancelled',at:m}]});batch.delete(ref(cust,'driverStops',b.id));await assertSucceeds(batch.commit());
 // Existing legacy allocation without any plan may still be confirmed (same helper).
 const l=await getB(admin,'legacy'),lt=Math.max(Date.now(),l.updatedAt+1);await assertSucceeds(updateDoc(ref(admin,'bookings','legacy'),{status:'confirmed',updatedAt:lt,history:[...l.history,{status:'confirmed',at:lt}]}));
 const completed={...booking('collected','helper'),status:'completed',helperResp:'accepted',checkOutAt:Date.now()};
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(ref(db,'bookings','collected'),completed);await setDoc(ref(db,'driverStops','collected'),stop(completed))});
 await assertFails(updateDoc(ref(other,'driverStops','collected'),{pickedUpAt:Date.now()}));
 await assertFails(updateDoc(ref(helper,'driverStops','collected'),{pickedUpAt:Date.now()}));
 await assertFails(updateDoc(ref(driver,'driverStops','collected'),{pickedUpAt:Date.now(),address:'wrong'}));
 await assertSucceeds(updateDoc(ref(driver,'driverStops','collected'),{pickedUpAt:Date.now()}));
 await assertSucceeds(updateDoc(ref(driver,'driverStops','collected'),{pickedUpAt:0}));
 console.log('PASS: atomic helper/driver/Grab plan, admin-only cost privacy, tentative route restrictions, cancellation and legacy status compatibility');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
