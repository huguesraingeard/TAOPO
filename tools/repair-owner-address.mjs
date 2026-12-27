// One-time repair of the account owner's reported confirmed booking.
// The repository and logs are public: never print customer records, IDs or errors.
import admin from 'firebase-admin';
const ownerEmail='hugues.raingeard@gmail.com';
const pin=p=>p&&typeof p.lat==='number'&&typeof p.lng==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const loc=b=>({address:b.address||'',area:b.area||'',landmark:b.landmark||'',floor:b.floor||'',unitNumber:b.unitNumber||'',location:pin(b.location)?{lat:b.location.lat,lng:b.location.lng}:null});
const differs=(a,b)=>JSON.stringify(loc(a))!==JSON.stringify(loc(b));
const future=b=>!b.forMember&&!b.rush&&!b.checkInAt&&b.status==='confirmed'&&/^\d{4}-\d{2}-\d{2}$/.test(b.date||'')&&/^\d{2}:\d{2}$/.test(b.time||'')&&Date.parse(b.date+'T'+b.time+':00+08:00')>Date.now();
try{
 admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA)),projectId:'tao-po-6dcd8'});
 const owner=await admin.auth().getUserByEmail(ownerEmail);
 if(!owner.emailVerified)throw Error('owner not verified');
 const db=admin.firestore(),base=db.doc('taopo_v3/app'),pr=base.collection('profiles').doc(owner.uid),bookings=base.collection('bookings');
 const result=await db.runTransaction(async tx=>{
  const [ps,rows]=await Promise.all([tx.get(pr),tx.get(bookings.where('uid','==',owner.uid))]);
  if(!ps.exists||ps.data().uid!==owner.uid)return 'SKIPPED: no saved account profile';
  if(!ps.data().address||!ps.data().area)return 'SKIPPED: no saved written address';
  const p=ps.data(),eligible=rows.docs.filter(s=>{const b=s.data();return b.uid===owner.uid&&future(b)&&differs(b,p)&&Array.isArray(b.history)&&b.createdAt<=p.updatedAt;});
  if(eligible.length!==1)return eligible.length===0?'SKIPPED: no uniquely eligible future confirmed booking':'SKIPPED: multiple possible bookings require owner selection';
  const s=eligible[0],b=s.data(),sr=base.collection('driverStops').doc(s.id),stop=await tx.get(sr);
  const n=Math.max(Date.now(),b.updatedAt+1);
  tx.update(s.ref,{...loc(p),status:'requested',providerId:'',providerUid:'',providerName:'',helperResp:'',helperNote:'',updatedAt:n,history:[...b.history,{status:'requested',at:n,reason:'location_changed'}]});
  if(stop.exists)tx.delete(sr);
  return pin(p.location)?'REPAIRED: one owner booking returned to review; payment unchanged':'REPAIRED: booking returned to review; exact map pin still required';
 });
 console.log(result);
}catch{console.error('Repair could not be completed; no private data logged.');process.exitCode=1;}
