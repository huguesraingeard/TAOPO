// Run only against a dedicated emulator project.
const fs=require('node:fs'),path=require('node:path'),{initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,updateDoc}=require('firebase/firestore');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-taopo-photo',firestore:{rules:fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8')}});
const auth=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true}).firestore();
const admin=auth('owner','hugues.raingeard@gmail.com'),helper=auth('helper','helper@example.com'),cust=auth('customer','customer@example.com');
const ref=(db,col,id)=>doc(db,'taopo_v3','app',col,id);
const photo='data:image/jpeg;base64,/9j/AAAA',photo2='data:image/jpeg;base64,/9j/BBBB';
const provider=(id='p',uid='helper')=>({id,uid,name:id==='ADMIN1'?'ADMIN1':'Helper',phone:'09123456789',skills:['clean'],areas:['Makati'],days:['Mon'],from:8,to:19,rush:false,kind:'individual',active:true,verified:true,photo,photoReviewed:true});
const app={id:'helper',uid:'helper',email:'helper@example.com',kind:'individual',name:'Helper',phone:'09123456789',skills:['clean'],areas:['Makati'],days:['Mon'],from:8,to:19,rush:false,payout:'GCash',role:'',idType:'',exp:'',photo,bizName:'',bizType:'',regNo:'',workers:0,status:'new',reviewNote:'',createdAt:Date.now()};
try{
 await assertFails(setDoc(ref(admin,'providers','p'),{...provider(),photo:''}));
 await assertFails(setDoc(ref(admin,'providers','p'),{...provider(),photoReviewed:false}));
 await assertSucceeds(setDoc(ref(admin,'providers','draft'),{...provider('draft'),photo:'',photoReviewed:false,active:false,verified:false}));
 await assertFails(updateDoc(ref(admin,'providers','draft'),{active:true}));
 await assertSucceeds(setDoc(ref(admin,'providers','p'),provider()));
 await assertFails(updateDoc(ref(helper,'providers','p'),{photo:'',photoReviewed:false}));
 await assertFails(updateDoc(ref(helper,'providers','p'),{photo:photo2,photoReviewed:true}));
 await assertSucceeds(updateDoc(ref(helper,'providers','p'),{photo:photo2,photoReviewed:false}));
 await assertFails(updateDoc(ref(helper,'providers','p'),{photoReviewed:true}));
 await assertSucceeds(updateDoc(ref(admin,'providers','p'),{photoReviewed:true}));
 await assertFails(updateDoc(ref(cust,'providers','p'),{photo:photo2}));
 await assertSucceeds(setDoc(ref(admin,'providers','ADMIN1'),{...provider('ADMIN1','owner'),photo:'',photoReviewed:false}));
 await assertFails(setDoc(ref(helper,'applications','helper'),{...app,photo:''}));
 await assertFails(setDoc(ref(helper,'applications','helper'),{...app,photo:'data:image/jpeg;base64,incorrect'}));
 await assertFails(setDoc(ref(helper,'applications','helper'),{...app,photoReviewed:true}));
 await assertSucceeds(setDoc(ref(helper,'applications','helper'),app));
 await assertFails(updateDoc(ref(admin,'applications','helper'),{status:'approved'}));
 await assertSucceeds(updateDoc(ref(admin,'applications','helper'),{status:'approved',photoReviewed:true}));
 await assertFails(setDoc(ref(helper,'providers','helper'),{...provider('helper'),photo:photo2}));
 await assertSucceeds(setDoc(ref(helper,'providers','helper'),{...provider('helper')}));
 console.log('PASS: mandatory real JPEG envelope, draft only without photo, manual admin review, helper replacement invalidates review and cannot reapprove, owner test exception and approved applicant copy protection');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
