// Owner-authorized, single booking repair. No private record values are logged.
import admin from 'firebase-admin';
const pin=p=>p&&typeof p.lat==='number'&&typeof p.lng==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const loc=b=>({address:b.address||'',area:b.area||'',landmark:b.landmark||'',floor:b.floor||'',unitNumber:b.unitNumber||'',location:pin(b.location)?{lat:b.location.lat,lng:b.location.lng}:null});
const same=(a,b)=>JSON.stringify(loc(a))===JSON.stringify(loc(b));
const future=b=>!b.forMember&&!b.rush&&!b.checkInAt&&['requested','confirmed'].includes(b.status)&&/^\d{4}-\d{2}-\d{2}$/.test(b.date||'')&&/^\d{2}:\d{2}$/.test(b.time||'')&&Date.parse(b.date+'T'+b.time+':00+08:00')>Date.now();
try{
 const sa=JSON.parse(process.env.SA);if(sa.project_id!=='tao-po-6dcd8')throw Error('Wrong project');
 admin.initializeApp({credential:admin.credential.cert(sa),projectId:'tao-po-6dcd8'});
 const owner=await admin.auth().getUserByEmail('hugues.raingeard@gmail.com');
 if(!owner.emailVerified)throw Error('Unverified owner');
 const db=admin.firestore(),base=db.doc('taopo_v3/app'),pr=base.collection('profiles').doc(owner.uid),bookings=base.collection('bookings');
 const result=await db.runTransaction(async tx=>{
  const [ps,rows]=await Promise.all([tx.get(pr),tx.get(bookings.where('uid','==',owner.uid))]);
  if(!ps.exists||ps.data().uid!==owner.uid)return 'BLOCKED: no account profile saved';
  const p=ps.data();
  if(!p.address||!p.area||!pin(p.location))return 'BLOCKED: saved account profile still has no valid written address and exact map pin';
  const open=rows.docs.filter(s=>s.data().uid===owner.uid&&future(s.data()));
  const stale=open.filter(s=>{const b=s.data();return !same(b,p)&&Array.isArray(b.history)&&b.addressSource!=='alternate';});
  if(!stale.length)return open.length?'VERIFIED: future personal bookings already match the saved pin and address':'SKIPPED: no upcoming personal booking to repair';
  const known=stale.filter(s=>s.data().addressSource==='profile'||s.data().history.some(h=>h.reason==='location_changed'));
  const selected=stale.length===1?stale:known.length===1?known:[];
  if(selected.length!==1)return 'BLOCKED: multiple possible upcoming bookings; owner selection required';
  const s=selected[0],b=s.data(),sr=base.collection('driverStops').doc(s.id),stop=await tx.get(sr),n=Math.max(Date.now(),b.updatedAt+1);
  tx.update(s.ref,{...loc(p),status:'requested',providerId:'',providerUid:'',providerName:'',helperResp:'',helperNote:'',updatedAt:n,history:[...b.history,{status:'requested',at:n,reason:'location_changed'}]});
  if(stop.exists)tx.delete(sr);
  return 'REPAIRED: one requested or confirmed booking now matches saved pin and address; helper and driver allocation cleared; payment preserved';
 });
 console.log(result);
}catch{console.log('BLOCKED: reconciliation could not be completed; no private data logged.');process.exitCode=1;}
