// Run against an isolated Firestore emulator (FIRESTORE_EMULATOR_HOST set).
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,query,where,setDoc,updateDoc,getDoc,getDocs,writeBatch,deleteDoc}=require('firebase/firestore');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-taopo-driver',firestore:{rules:fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8')}});
const auth=(uid,email,staff=false)=>env.authenticatedContext(uid,{email,email_verified:true,taopoAdmin:staff}).firestore();
const admin=auth('a','hugues.raingeard@gmail.com'),cust=auth('customer','customer@example.com'),other=auth('other','other@example.com'),driver=auth('d','driver@example.com'),driver2=auth('d2','driver2@example.com'),helper=auth('h','helper@example.com');
const ref=(db,col,id)=>doc(db,'taopo_v3','app',col,id),col=(db,c)=>collection(db,'taopo_v3','app',c);
const pin={lat:14.55,lng:121.02};
const provider=(id,uid,role='driver',kind='backoffice')=>({id,uid,name:id,phone:'09123456789',skills:[],areas:[],days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],from:8,to:19,rush:false,kind,role,emp:'employee',active:true,verified:true});
const service={id:'clean-test',name:'Test Clean',tl:'Test',cat:'clean',grp:'std',price:500,mins:60,unit:'visit',scope:'Test',mode:'service',active:true,opts:[],maxExtra:0,cv:1};
const profile={id:'customer',uid:'customer',name:'customer',phone:'09123456789',address:'Test address',landmark:'',area:'Makati',updatedAt:Date.now(),location:pin};
const booking=(id,customer,location=pin)=>{const n=Date.now();return{id,uid:customer,serviceId:'clean-test',serviceName:'Test Clean',cat:'clean',unit:'visit',qty:1,helpers:1,rush:false,sel:[],extra:0,estimate:500,rushFee:0,total:500,area:'Makati',date:'2026-12-29',time:'10:00',name:'Test',phone:'09123456789',address:'Test address',landmark:'',notes:'',location,method:'GCash',payRef:'TEST1',payOk:false,status:'requested',paymentStatus:'paid',paidAmount:500,providerId:'',providerUid:'',providerName:'',finalAmount:500,rating:null,review:'',createdAt:n,updatedAt:n,history:[{status:'requested',at:n}]}};
const confirmed=(b)=>({...b,status:'confirmed',payOk:true,providerId:'helper1',providerUid:'h',providerName:'Helper1',helperResp:'accepted',helperNote:'',history:[...b.history,{status:'confirmed',at:b.updatedAt}]});
const stop=(b,pId='driver1',dId='d')=>({id:b.id,driverId:pId,driverUid:dId,date:b.date,time:b.time,serviceName:b.serviceName,helperName:b.providerName,address:b.address,area:b.area,location:b.location??null,status:b.status,done:false,doneAt:0});
const ownQ=(db,pId,uid)=>query(col(db,'driverStops'),where('driverId','==',pId),where('driverUid','==',uid));
try{
 await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();await setDoc(ref(d,'services','clean-test'),service);await setDoc(ref(d,'providers','helper1'),provider('helper1','h','','individual'))});
 await assertSucceeds(setDoc(ref(admin,'providers','driver1'),provider('driver1','d')));
 await assertSucceeds(setDoc(ref(admin,'providers','driver2'),provider('driver2','d2')));
 await assertFails(setDoc(ref(other,'providers','fake-driver'),provider('fake-driver','other')));
 await assertSucceeds(setDoc(ref(cust,'profiles','customer'),profile));
 await assertFails(getDoc(ref(driver,'profiles','customer')));
 await assertFails(updateDoc(ref(cust,'profiles','customer'),{location:{lat:91,lng:121}}));
 await assertSucceeds(updateDoc(ref(cust,'profiles','customer'),{location:null}));
 await assertSucceeds(updateDoc(ref(cust,'profiles','customer'),{location:pin}));
 await assertSucceeds(setDoc(ref(cust,'bookings','new'),booking('new','customer')));
 await assertFails(setDoc(ref(cust,'bookings','badpin'),booking('badpin','customer',{lat:14,lng:181})));
 const legacy=booking('legacy','customer');delete legacy.location;await assertSucceeds(setDoc(ref(cust,'bookings','legacy'),legacy));
 for(const [id,uid] of [['one','customer'],['two','other']])await env.withSecurityRulesDisabled(async c=>setDoc(ref(c.firestore(),'bookings',id),confirmed(booking(id,uid))));
 const one=confirmed(booking('one','customer')),two=confirmed(booking('two','other'));
 const d1=stop(one),d2=stop(two,'driver2','d2');
 await assertFails(setDoc(ref(admin,'driverStops','new'),stop(confirmed(booking('new','customer')))));
 await assertFails(setDoc(ref(other,'driverStops','one'),d1));
 await assertFails(setDoc(ref(admin,'driverStops','one'),{...d1,phone:'PRIVATE'}));
 await assertFails(setDoc(ref(admin,'driverStops','one'),{...d1,address:'incorrect'}));
 await assertFails(setDoc(ref(admin,'driverStops','one'),{...d1,driverUid:'other'}));
 await assertSucceeds(setDoc(ref(admin,'driverStops','one'),d1));
 await assertSucceeds(setDoc(ref(admin,'driverStops','two'),d2));
 await assertSucceeds(getDoc(ref(driver,'driverStops','one')));
 await assertFails(getDoc(ref(driver,'driverStops','two')));
 await assertFails(getDoc(ref(driver,'bookings','one')));
 await assertFails(getDocs(col(driver,'bookings')));
 await assertFails(getDocs(col(driver,'driverStops')));
 const dList=await assertSucceeds(getDocs(ownQ(driver,'driver1','d')));if(dList.size!==1)throw new Error('driver must only see own assigned stop');
 await assertFails(getDocs(ownQ(driver,'driver2','d2')));
 await assertSucceeds(getDocs(ownQ(driver2,'driver2','d2')));
 await assertSucceeds(updateDoc(ref(driver,'driverStops','one'),{done:true,doneAt:Date.now()}));
 await assertFails(updateDoc(ref(driver,'driverStops','one'),{address:'bad'}));
 await assertFails(updateDoc(ref(driver,'driverStops','one'),{driverUid:'other'}));
 await assertFails(updateDoc(ref(driver,'driverStops','two'),{done:true,doneAt:Date.now()}));
 await assertFails(updateDoc(ref(cust,'driverStops','one'),{driverId:'driver2',driverUid:'d2'}));
 await assertFails(updateDoc(ref(cust,'driverStops','one'),{done:false,doneAt:0}));
 // Admin move with unchanged booking status refreshes its route in the same batch.
 const oldTwo=(await getDoc(ref(admin,'bookings','two'))).data(),movedAt=Math.max(Date.now(),oldTwo.updatedAt+1);
 const moveBatch=writeBatch(admin);moveBatch.update(ref(admin,'bookings','two'),{date:'2026-12-30',time:'14:00',updatedAt:movedAt});
 moveBatch.update(ref(admin,'driverStops','two'),{date:'2026-12-30',time:'14:00'});await assertSucceeds(moveBatch.commit());
 // Assigned helper can mirror check-in status, without gaining assignment privileges.
 const moved=(await getDoc(ref(helper,'bookings','two'))).data(),checkAt=Math.max(Date.now(),moved.updatedAt+1);
 const checkBatch=writeBatch(helper);checkBatch.update(ref(helper,'bookings','two'),{status:'in_progress',updatedAt:checkAt,checkInAt:checkAt,history:[...moved.history,{status:'in_progress',at:checkAt}]});checkBatch.update(ref(helper,'driverStops','two'),{status:'in_progress'});await assertSucceeds(checkBatch.commit());
 // Booking owner can read their own stop for transactional mirror, not someone else's.
 await assertSucceeds(getDoc(ref(cust,'driverStops','one')));
 await assertFails(getDoc(ref(cust,'driverStops','two')));
 const bk=(await getDoc(ref(cust,'bookings','one'))).data(),n=Math.max(Date.now(),bk.updatedAt+1);
 const patch={status:'cancelled',updatedAt:n,history:[...bk.history,{status:'cancelled',at:n}]};
 const batch=writeBatch(cust);batch.update(ref(cust,'bookings','one'),patch);batch.delete(ref(cust,'driverStops','one'));await assertSucceeds(batch.commit());
 await assertFails(getDoc(ref(driver,'driverStops','one')));
 await assertSucceeds(updateDoc(ref(admin,'providers','driver2'),{blocked:true}));
 await assertFails(getDoc(ref(driver2,'driverStops','two')));
 await assertFails(getDocs(ownQ(driver2,'driver2','d2')));
 await assertFails(updateDoc(ref(driver2,'driverStops','two'),{done:true,doneAt:Date.now()}));
 console.log('PASS: Firestore profile pins, legacy booking compatibility, admin-only Driver role, exact minimized route snapshots, assigned-only query, driver status updates, cancelled stop sync and revoked driver access');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
