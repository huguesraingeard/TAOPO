/* Location pins, Google Maps links and assigned-driver logistics. */
const DRIVER_BASE='The Peninsula Manila, corner of Ayala and Makati Avenues, 1226 Makati City, Metro Manila, Philippines';
const validPin=p=>!!p&&typeof p.lat==='number'&&typeof p.lng==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const copyPin=p=>validPin(p)?{lat:+p.lat.toFixed(6),lng:+p.lng.toFixed(6)}:null;
const pinText=p=>`${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
const destOf=b=>validPin(b.location)?`${b.location.lat},${b.location.lng}`:[b.address,b.area,'Philippines'].filter(Boolean).join(', ');
const mapsUrl=(destination,origin='',waypoints=[])=>`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving${origin?`&origin=${encodeURIComponent(origin)}`:''}${waypoints.length?`&waypoints=${encodeURIComponent(waypoints.join('|'))}`:''}`;
const mapsSearch=(location)=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(validPin(location)?`${location.lat},${location.lng}`:location)}`;
const navLink=(b,label='')=>b.address?`<a class="btn sm light navlink" href="${e(mapsUrl(destOf(b)))}" target="_blank" rel="noopener noreferrer">${I('pin')} ${label||t('Google Maps directions','Direksyon sa Google Maps')}${validPin(b.location)?' · '+t('Pin','Pin'):''}</a>`:'';
const addressDetailFields=b=>`<div class="row2">${field(t('Floor (if applicable)','Palapag (kung mayroon)'),'floor',b.floor||'','text','maxlength="40" autocomplete="off"')}${field(t('Unit number (if applicable)','Unit number (kung mayroon)'),'unitNumber',b.unitNumber||'','text','maxlength="40" autocomplete="off"')}</div>`;
const addressDetails=b=>[b.floor?t('Floor','Palapag')+' '+b.floor:'',b.unitNumber?t('Unit','Unit')+' '+b.unitNumber:''].filter(Boolean).join(' · ');
const fullAddress=b=>[b.address,addressDetails(b),b.area].filter(Boolean).join(', ');
const addressParts=d=>({floor:String(d.floor||'').trim(),unitNumber:String(d.unitNumber||'').trim()});
const confirmedPin=d=>d.pinConfirmed==='yes'&&!!pinFormData(d);
const reviewPinStatus=p=>p?t('Saved booking pin · ','Naka-save na pin · ')+pinText(p):t('No exact pin has been saved for this booking. Confirm the location with the customer before assigning.','Walang eksaktong pin sa booking. Kumpirmahin muna ang lokasyon sa customer.');
function pinPicker(pin,{review=false,requireApproval=false,profile=false}={}){const p=copyPin(pin);return`<fieldset class="pin-picker" data-pin-picker ${review?'data-pin-review':''} ${profile?'data-pin-profile':''}><legend>${review?t('Customer location · exact map pin','Lokasyon ng customer · eksaktong pin'):t('Exact location (required)','Eksaktong lokasyon (kailangan)')}</legend><p class="${review?'pin-review-status':'hint'}" data-pin-status>${e(review?reviewPinStatus(p):p?(profile?t('Selected pin · ','Napiling pin · '):'')+pinText(p):t('No map pin saved yet.','Wala pang naka-save na pin.'))}</p><input type="hidden" name="pinLat" value="${p?p.lat:''}"><input type="hidden" name="pinLng" value="${p?p.lng:''}"><div class="btnrow tight"><button type="button" class="btn sm light" data-pin-action="open">${I('pin')} ${review?t('Set or adjust pin','Itakda o ayusin ang pin'):t('Choose on map','Pumili sa mapa')}</button>${review?'':`<button type="button" class="btn sm light" data-pin-action="locate">${t('Use my location','Gamitin ang lokasyon ko')}</button><button type="button" class="btn sm light" data-pin-action="clear">${t('Remove pin','Alisin ang pin')}</button>`}</div><div class="pin-map" data-pin-map hidden role="region" aria-label="${review?t('Booking location map','Mapa ng booking'):t('Choose location on map','Pumili ng lokasyon sa mapa')}"></div><p class="hint" data-pin-lookup aria-live="polite"></p><p class="hint" data-pin-help hidden>${review?t('Red marker = the location saved for this booking. Pan or zoom to inspect. Use Set or adjust pin only if the customer confirms a correction.','Pulang marker = lokasyon ng booking. I-zoom para suriin. Ayusin lamang ang pin kung kinumpirma ng customer.'):profile?t('Tap the exact entrance to select your pin. The nearest mapped street will fill the address below automatically; edit the address, floor or unit if needed.','I-tap ang eksaktong pasukan. Awtomatikong ilalagay ang pinakamalapit na kalye; i-edit ang address, palapag o unit kung kailangan.'):t('Tap the map to place your pin. Zoom in for the entrance; we’ll suggest the nearest street when available.','I-tap ang mapa para maglagay ng pin. Mag-zoom sa pasukan; magmumungkahi kami ng kalapit na kalye kung mayroon.')}</p>${review?'':`<p class="hint">${t('Your exact pin is saved with the address and only shared with Tao Po staff and the helpers or driver assigned to the booking. Map selection uses OpenStreetMap; navigation opens Google Maps.','Ang eksaktong pin ay ise-save sa address at ibabahagi lang sa Tao Po at sa nakatalagang helper o driver. OpenStreetMap ang pagpili; Google Maps ang direksyon.')}</p>`}<a data-pin-preview ${p?`href="${e(mapsSearch(p))}"`:'hidden'} target="_blank" rel="noopener noreferrer">${t('Check pin in Google Maps','Tingnan ang pin sa Google Maps')}</a>${profile?'':`<label class="check"><input type="checkbox" name="pinConfirmed" value="yes" ${p&&!requireApproval?'checked':''} ${review&&!p?'disabled':''}><span>${t('I confirm the pin matches the service address.','Kinukumpirma ko na tugma ang pin sa address.')}</span></label>`}</fieldset>`}

function pinFormData(d){if(d.pinLat==null||d.pinLng==null||d.pinLat===''||d.pinLng==='')return null;return copyPin({lat:Number(d.pinLat),lng:Number(d.pinLng)})}
const pinWidgets=new WeakMap();
let activePinMap=null;
function closePinMap(){if(activePinMap){activePinMap.map.remove();activePinMap=null}}
function writePickerPin(box,p){const pin=copyPin(p);box.querySelector('[name=pinLat]').value=pin?pin.lat:'';box.querySelector('[name=pinLng]').value=pin?pin.lng:'';const status=box.querySelector('[data-pin-status]'),review=box.hasAttribute?.('data-pin-review'),profile=box.hasAttribute?.('data-pin-profile');status.textContent=review?(pin&&box.dataset.pinEditing==='yes'?t('Selected replacement pin · ','Napiling bagong pin · ')+pinText(pin):reviewPinStatus(pin)):(pin?(profile?t('Selected pin · ','Napiling pin · '):'')+pinText(pin):t('No map pin saved yet.','Wala pang naka-save na pin.'));if(review)box.querySelector('[name=pinConfirmed]').disabled=!pin;const link=box.querySelector('[data-pin-preview]');link.hidden=!pin;if(pin)link.href=mapsSearch(pin);else link.removeAttribute('href');const info=pinWidgets.get(box);if(info){if(info.marker){info.map.removeLayer(info.marker);info.marker=null}if(pin){info.marker=L.circleMarker([pin.lat,pin.lng],{radius:review||profile?13:10,color:'#fff',weight:3,fillColor:review||profile?'#c62828':'#146c55',fillOpacity:1,interactive:!review}).addTo(info.map);if(review||profile)info.marker.bindTooltip(profile?t('Selected location','Napiling lokasyon'):t('Service location','Lokasyon ng serbisyo'),{permanent:true,direction:'top',offset:[0,-14],className:'booking-pin-label'}).openTooltip()}}}
function showPinMap(box){const canvas=box.querySelector('[data-pin-map]');if(!window.L){pinMessage(box,box.hasAttribute('data-pin-review')?t('Map could not load. Open the saved pin in Google Maps below.','Hindi na-load ang mapa. Buksan ang naka-save na pin sa Google Maps.'):t('Map could not load. You may still use your device location.','Hindi na-load ang mapa. Maaari pa ring gamitin ang lokasyon mo.'));return null}if(pinWidgets.has(box)){const old=pinWidgets.get(box);if(activePinMap===old)return old;pinWidgets.delete(box)}closePinMap();canvas.hidden=false;box.querySelector('[data-pin-help]').hidden=false;const p=pinFormData(Object.fromEntries(new FormData(box.closest('form'))));const map=L.map(canvas,{scrollWheelZoom:false}).setView(p?[p.lat,p.lng]:[14.5547,121.0244],p?17:12);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);const info={box,map,marker:null};pinWidgets.set(box,info);activePinMap=info;writePickerPin(box,p);map.on('click',ev=>{if(!box.hasAttribute('data-pin-review')||box.dataset.pinEditing==='yes')choosePickerPin(box,ev.latlng)});if(box.hasAttribute('data-pin-profile'))addressDataset();setTimeout(()=>map.invalidateSize(),80);return info}
// Location is deliberately never persisted in the browser's shared ui.contact cache.
// Keep the pin when written directions are corrected, but require explicit
// confirmation of the association before saving. Area changes need a new pin.
const pinRequests=new WeakMap(),profilePinLookups=new WeakMap();
function pinEdited(box){const check=box.querySelector('[name=pinConfirmed]');if(check)check.checked=false;pinRequests.set(box,{});profilePinLookups.delete(box);}
function pinMessage(box,msg){box.querySelector('[data-pin-lookup]').textContent=msg}
let localAddresses;
async function loadStreetDataset(){
  const read=async file=>{const r=await fetch('assets/'+file,{credentials:'same-origin'});if(!r.ok)throw Error('lookup');return r.json()};
  const data=await read('location-addresses.json');
  if(Array.isArray(data.points))return data; // simple indexes and fixtures
  if(!Array.isArray(data.parts)||data.parts.length>20||!Array.isArray(data.names)||data.coordinateScale!==100000||data.parts.some(p=>!/^location-addresses-\d+\.json$/.test(p)))throw Error('invalid street index');
  const chunks=await Promise.all(data.parts.map(read));
  const points=chunks.flatMap(chunk=>chunk.map(([lat,lng,n])=>[lat/data.coordinateScale,lng/data.coordinateScale,data.names[n]]));
  return {...data,points};
}
function addressDataset(){if(!localAddresses)localAddresses=loadStreetDataset().catch(()=>{localAddresses=null;return null});return localAddresses}
function nearestStreet(pin,dataset,maxMeters=145){let best=null,dist=(maxMeters/111000)**2;for(const row of dataset?.points||[]){const [lat,lng,address]=row;if(typeof address!=='string'||!address.trim())continue;const d=(lat-pin.lat)**2+((lng-pin.lng)*Math.cos(pin.lat*Math.PI/180))**2;if(d<dist){best=address;dist=d}}return best?{address:best.slice(0,250),meters:Math.round(Math.sqrt(dist)*111000)}:null}
function nearbyAddress(pin,dataset){return nearestStreet(pin,dataset)?.address||''}
async function choosePickerPin(box,p){const pin=copyPin(p);if(!pin)return;const form=box.closest('form'),a=form.querySelector('[name=address]'),profile=box.hasAttribute?.('data-pin-profile');const old=pinFormData(Object.fromEntries(new FormData(form))),changed=JSON.stringify(old)!==JSON.stringify(pin);writePickerPin(box,pin);pinEdited(box);
 if(profile&&!changed&&a?.value.trim()){pinMessage(box,t('Pin selected. You can edit the address below.','Napili ang pin. Puwedeng i-edit ang address.'));return}
 if(old&&changed){for(const n of ['address','floor','unitNumber','landmark']){const field=form.querySelector('[name='+n+']');if(field)field.value=''} }
 const token={};pinRequests.set(box,token);const previous=a?.value;
 pinMessage(box,t('Looking for nearby address…','Hinahanap ang malapit na address…'));const lookup=addressDataset();if(profile)profilePinLookups.set(box,{token,promise:lookup});const data=await lookup;if(profile&&profilePinLookups.get(box)?.token===token)profilePinLookups.delete(box);if(!box.isConnected||pinRequests.get(box)!==token||a?.value!==previous)return;
 const found=nearestStreet(pin,data,profile?500:145),source=data?.source||'OpenStreetMap contributors';
 if(found&&a){a.value=found.address;pinMessage(box,profile?(found.meters>145?t('Nearest mapped street (~','Pinakamalapit na kalye (~')+found.meters+t(' m away). Edit the address for the exact entrance.',' m ang layo). I-edit ang address para sa eksaktong pasukan.'):t('Address filled automatically from the nearest mapped street. Edit it if needed.','Awtomatikong napunan ang address mula sa kalapit na kalye. I-edit kung kailangan.'))+' · '+source:t('Approximate nearby street/address from ','Mungkahing kalapit na kalye/address mula sa ')+source+'. '+t('Check and edit it, then confirm the pin.','Suriin at i-edit, saka kumpirmahin ang pin.'))}
 else pinMessage(box,profile?t('No nearby mapped street was found. Your exact pin is selected; enter the written address manually.','Walang kalapit na kalye sa mapa. Napili ang eksaktong pin; ilagay ang address.'):t('No nearby address could be found. Enter or verify the written address manually, then confirm the pin.','Walang nahanap na malapit na address. Ilagay o suriin ang address, saka kumpirmahin ang pin.'));
}
const confirmChangedAddress=ev=>{const f=ev.target.closest?.('form');if(!f||!['address','area','pinConfirmed'].includes(ev.target.name))return;const box=f.querySelector('[data-pin-picker]');if(!box)return;if(ev.target.name==='pinConfirmed'){pinRequests.set(box,{});pinMessage(box,'');return}pinEdited(box);if(ev.target.name==='area'){writePickerPin(box,null);for(const n of ['address','floor','unitNumber','landmark']){const field=f.querySelector('[name='+n+']');if(field)field.value=''}pinMessage(box,t('Area changed. Choose a new map pin.','Nabago ang lugar. Pumili muli ng pin.'))}else pinMessage(box,box.hasAttribute?.('data-pin-profile')?t('Address edited. Your selected map pin is unchanged.','Na-edit ang address. Hindi nagbago ang napiling pin.'):t('Address edited. Check that the map pin still matches before confirming.','Na-edit ang address. Suriin ang pin bago kumpirmahin.'))};
document.addEventListener('input',confirmChangedAddress);document.addEventListener('change',confirmChangedAddress);
document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-pin-action]');if(!b)return;const box=b.closest('[data-pin-picker]'),act=b.dataset.pinAction;if(act==='open'){const info=showPinMap(box);if(info&&box.hasAttribute('data-pin-review')){box.dataset.pinEditing='yes';pinMessage(box,t('Choose the exact entrance on the map, then review the written address and confirm the pin.','Piliin ang eksaktong pasukan, suriin ang address at kumpirmahin ang pin.'));box.querySelector('[data-pin-map]').classList.add('pin-editing')}return}if(act==='clear'){pinEdited(box);writePickerPin(box,null);pinMessage(box,'');return}if(act==='locate'){const status=box.querySelector('[data-pin-status]');if(!navigator.geolocation){status.textContent=t('Device location unavailable. Choose on the map.','Hindi available ang lokasyon. Pumili sa mapa.');return}status.textContent=t('Locating…','Hinahanap ang lokasyon…');const request={};pinRequests.set(box,request);navigator.geolocation.getCurrentPosition(pos=>{if(!box.isConnected||pinRequests.get(box)!==request)return;const p={lat:pos.coords.latitude,lng:pos.coords.longitude},info=showPinMap(box);choosePickerPin(box,p);if(info)info.map.setView([p.lat,p.lng],17);status.textContent=pinText(copyPin(p))+' · '+t('Verify the entrance on the map.','Suriin ang pasukan sa mapa.')},()=>{if(box.isConnected&&pinRequests.get(box)===request)status.textContent=t('Location unavailable or not permitted. Choose on the map.','Hindi available o hindi pinayagan ang lokasyon. Pumili sa mapa.')},{enableHighAccuracy:true,timeout:12000,maximumAge:0})}});

// A profile address update affects only visits at the previous saved address.
const locationSnapshot=b=>({address:b.address||'',area:b.area||'',landmark:b.landmark||'',floor:b.floor||'',unitNumber:b.unitNumber||'',location:validPin(b.location)?{lat:b.location.lat,lng:b.location.lng}:null});
const sameLocation=(a,b)=>JSON.stringify(locationSnapshot(a||{}))===JSON.stringify(locationSnapshot(b||{}));
// Older bookings often lack the pin, floor or unit that was later added to the profile.
const sameSavedAddress=(b,p)=>b.address===p.address&&b.area===p.area
  && ['landmark','floor','unitNumber'].every(k=>!b[k]||b[k]===(p[k]||''))
  && (!validPin(b.location)||validPin(p.location)&&b.location.lat===p.location.lat&&b.location.lng===p.location.lng);
const futureOwnVisit=(b,uid,now=Date.now())=>b.uid===uid&&!b.forMember&&!b.rush&&b.time!=='rush'&&['requested','confirmed'].includes(b.status)&&bookingStart(b)>now;
const linkedToSavedAddress=b=>b.addressSource==='profile'||(!b.addressSource&&(b.history||[]).some(h=>h.reason==='location_changed'));
const bookingAddressSource=(b,p)=>b.forMember?'alternate':(!p||sameLocation(b,p)||!validPin(p.location)&&sameSavedAddress(p,b)?'profile':'alternate');
const relocationEligible=(b,prior,uid,now=Date.now())=>futureOwnVisit(b,uid,now)&&b.addressSource!=='alternate'&&(linkedToSavedAddress(b)||!!prior&&(sameLocation(b,prior)||sameSavedAddress(b,prior)));
const profileBookingNeedsSync=(b,p)=>!!p&&validPin(p.location)&&!!p.address&&relocationEligible(b,p.previousAddress||p,p.uid)&&!sameLocation(b,p);
const canUseSavedAddress=(b,p=data.profiles[0])=>!!p&&p.uid===user?.uid&&validPin(p.location)&&!!p.address&&futureOwnVisit(b,p.uid)&&!sameLocation(b,p);
async function useSavedAddress(id){
 const b=data.bookings.find(x=>x.id===id),p=data.profiles[0];
 if(!b||!canUseSavedAddress(b,p)||busy)return;
 if(!confirm(t('Move this booking to your current saved address? It will return to review and your helper and driver may change. Your payment is unchanged.','Ilipat ang booking sa kasalukuyang address? Susuriin muli ito at maaaring magbago ang helper at driver. Hindi magbabago ang bayad.')))return;
 busy=true;
 try{
  if(!LIVE)await put('bookings',relocatedBooking(b,p));
  else await db.runTransaction(async tx=>{
   const ref=coll('bookings').doc(id),pr=coll('profiles').doc(p.uid),sr=coll('driverStops').doc(id);
   const [bs,ps,ss]=await Promise.all([tx.get(ref),tx.get(pr),tx.get(sr)]);
   if(!bs.exists||!ps.exists||!sameLocation(ps.data(),p)||!canUseSavedAddress(bs.data(),ps.data()))throw Error('Concurrent update');
   if(ss.exists)tx.delete(sr);tx.set(ref,relocatedBooking(bs.data(),ps.data()));
  });
  toast(t('Address updated · booking returned to review','Na-update ang address · sinusuri muli ang booking'));render();
 }catch(err){toast(safeError(err))}finally{busy=false}
}
const locationReview=b=>b.status==='requested'&&b.history?.at(-1)?.reason==='location_changed';
function relocatedBooking(b,profile,now=Date.now()){
 const updatedAt=Math.max(now,b.updatedAt+1);
 return {...b,...locationSnapshot(profile),addressSource:'profile',status:'requested',providerId:'',providerUid:'',providerName:'',helperResp:'',helperNote:'',updatedAt,history:[...b.history,{status:'requested',at:updatedAt,reason:'location_changed'}]};
}
// The previous snapshot is retained until all matching visits have been moved.
// Every booking/driver-stop change is an atomic transaction; partial network
// failures leave a retryable marker without changing payment or private fares.
const matchingProfileState=(p,expected)=>sameLocation(p,expected)&&!!p.previousAddress===!!expected.previousAddress&&(!p.previousAddress||sameLocation(p.previousAddress,expected.previousAddress));
async function finishProfileRelocation(profile){
 if(!validPin(profile.location)||!profile.address)return 0;
 const account=profile.uid,ref=coll('profiles').doc(account);
 const rows=await coll('bookings').where('uid','==',account).get({source:'server'});
 let count=0;
 for(const snap of rows.docs){
  if(!profileBookingNeedsSync(snap.data(),profile))continue;
  const changed=await db.runTransaction(async tx=>{
   const [ps,bs]=await Promise.all([tx.get(ref),tx.get(snap.ref)]);
   if(!ps.exists||!matchingProfileState(ps.data(),profile))throw new Error('Concurrent update');
   if(!bs.exists||!profileBookingNeedsSync(bs.data(),ps.data()))return false;
   const sr=coll('driverStops').doc(snap.id),ss=await tx.get(sr);
   if(ss.exists)tx.delete(sr);
   tx.set(snap.ref,relocatedBooking(bs.data(),ps.data()));return true;
  });
  if(changed)count++;
 }
 if(profile.previousAddress)await db.runTransaction(async tx=>{
  const ps=await tx.get(ref);if(!ps.exists||!matchingProfileState(ps.data(),profile))throw new Error('Concurrent update');
  const {previousAddress,...rest}=ps.data();tx.set(ref,{...rest,updatedAt:Math.max(Date.now(),rest.updatedAt+1)});
 });
 return count;
}
// Repair linked legacy visits after login even when an older client already cleared
// its previous-address marker. Never move explicit alternate/family/past visits.
let profileSyncRunning=false,profileSyncKey='';
function maybeSyncProfileBookings(){
 if(!LIVE||!user||busy||profileSyncRunning||!loaded.profiles||!loaded.bookings)return;
 const p=data.profiles.find(x=>x.uid===user.uid);
 if(!p||!validPin(p.location)||!p.address)return;
 const pending=data.bookings.filter(b=>profileBookingNeedsSync(b,p));
 if(!p.previousAddress&&!pending.length)return;
 const key=[p.uid,p.updatedAt,...pending.map(b=>b.id+':'+b.updatedAt).sort()].join('|');
 if(key===profileSyncKey)return;profileSyncKey=key;profileSyncRunning=true;
 finishProfileRelocation(p).then(n=>{if(n&&user?.uid===p.uid)toast(t('Saved address synced to '+n+' booking(s).','Na-update ang address sa '+n+' booking.'))}).catch(()=>{}).finally(()=>{profileSyncRunning=false});
}
async function saveProfileAndRelocate(next){
 if(!LIVE){const old=data.profiles[0];let count=0;const target={...next,...(old&&!sameLocation(old,next)?{previousAddress:old}:{})};for(const b of data.bookings.filter(b=>profileBookingNeedsSync(b,target))){await put('bookings',relocatedBooking(b,next));count++}await put('profiles',next);return count}
 const ref=coll('profiles').doc(next.uid);
 const existing=await ref.get({source:'server'});
 let count=0;
 if(existing.exists&&existing.data().previousAddress)count+=await finishProfileRelocation(existing.data());
 const saved=await db.runTransaction(async tx=>{
  const ps=await tx.get(ref),old=ps.exists?ps.data():null;
  if(old?.previousAddress)throw new Error('Concurrent update');
  const previousAddress=old&&!sameLocation(old,next)?locationSnapshot(old):null;
  const val={...next,updatedAt:Math.max(Date.now(),(old?.updatedAt||0)+1),...(previousAddress?{previousAddress}:{})};
  tx.set(ref,val);return val;
 });
 count+=await finishProfileRelocation(saved);
 return count;
}
// Checkout can establish the first saved address but an alternate booking
// location must never silently replace the customer's profile.
async function seedBookingProfile(b){
 const initial={id:b.uid,uid:b.uid,name:b.name,phone:b.phone,...locationSnapshot(b),updatedAt:Date.now()};
 if(!LIVE){if(!data.profiles[0])await put('profiles',initial);return}
 const ref=coll('profiles').doc(b.uid);await db.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists)tx.set(ref,initial)});
}

// Driver records carry only route-specific booking details. No payment, phone,
// contact name, gate codes, notes or customer profile is copied to driverStops.
const isDriver=p=>!!p&&p.kind==='backoffice'&&p.role==='driver';
// Virtual test dispatch identity: no employee/provider document, public listing or payroll.
const ADMIN_TEST_DRIVER_ID='ADMIN1-DRIVER';
const canAssignAdminTestDriver=b=>adminTestOwner()&&b?.uid===user.uid;
const adminTestDriver=b=>canAssignAdminTestDriver(b)?{id:ADMIN_TEST_DRIVER_ID,uid:user.uid,name:'ADMIN1 · Test driver'}:null;
const transportDriverById=(id,b)=>id===ADMIN_TEST_DRIVER_ID?adminTestDriver(b):data.providers.find(p=>p.id===id);
const driverNameFor=(id,b)=>transportDriverById(id,b)?.name||t('Assigned driver','Nakatalagang driver');
const driverEligible=p=>isDriver(p)&&p.id!==ADMIN_TEST_DRIVER_ID&&p.active&&p.verified&&!p.blocked&&!p.removed&&!!p.uid;
const driverViewAllowed=p=>driverEligible(p)||(adminTestOwner()&&isTestProvider(p));
const routeEligible=b=>!!b.providerId&&!!b.providerName&&b.helperResp!=='declined'&&['requested','confirmed','in_progress'].includes(b.status);
const routeSnapshotEligible=b=>routeEligible(b)||!!b.providerId&&!!b.providerName&&b.status==='completed';
const stopSchedule=b=>b.schedule||{serviceId:b.serviceId||'',qty:b.qty||0,unit:b.unit||'',checkInAt:b.checkInAt||0,checkOutAt:b.checkOutAt||0};
const routeFields=b=>({date:b.date,time:b.time,serviceName:b.serviceName,helperName:b.providerName,address:b.address,...addressParts(b),area:b.area,location:validPin(b.location)?{lat:b.location.lat,lng:b.location.lng}:null,status:b.status,schedule:stopSchedule(b)});
function makeDriverStop(b,p,old){const changed=!old||old.driverId!==p.id||['date','time','address','floor','unitNumber','area','helperName'].some(k=>routeFields(b)[k]!==routeFields({...old,providerName:old.helperName})[k])||JSON.stringify(copyPin(b.location))!==JSON.stringify(copyPin(old.location));return{id:b.id,driverId:p.id,driverUid:p.uid,...routeFields(b),done:changed?false:!!old.done,doneAt:changed?0:old.doneAt||0,pickedUpAt:changed?0:old.pickedUpAt||0}}
function routeChanged(old,v){return old.helperResp!==v.helperResp||old.providerId!==v.providerId||JSON.stringify(routeFields(old))!==JSON.stringify(routeFields(v))}
// Keep assigned route snapshots current transactionally when bookings change.
async function syncDriverStopTx(tx,old,v){if(!routeChanged(old,v))return;const r=coll('driverStops').doc(old.id),s=await tx.get(r);if(!s.exists)return;const stop=s.data();if(!routeSnapshotEligible(v)){tx.delete(r);return}tx.set(r,makeDriverStop(v,{id:stop.driverId,uid:stop.driverUid},stop))}
const stopMin=s=>s.time==='rush'?0:Number(s.time?.slice(0,2)||0)*60+Number(s.time?.slice(3,5)||0);
const planMinute=(m)=>String(Math.max(0,Math.floor(m/60))).padStart(2,'0')+':'+String(Math.max(0,m%60)).padStart(2,'0');
const planningHint=s=>s.time==='rush'?t('Depart as soon as dispatch confirms pickup.','Umalis agad kapag nakumpirma ang sundo.'):t('Plan pickup / departure by','Planong sundo / alis bago')+' '+planMinute(stopMin(s)-45)+' · '+t('Aim to arrive by','Dumating bago')+' '+planMinute(stopMin(s)-10)+' ('+t('planning estimate, not live traffic','tantya lang, hindi live traffic')+')';
const orderedStops=(list,date)=>list.filter(x=>x.date===date).sort((a,b)=>stopMin(a)-stopMin(b)||String(a.id).localeCompare(String(b.id)));
function routeLinks(stops){const pending=stops.filter(s=>!s.done&&['confirmed','in_progress'].includes(s.status)),links=[];let origin=DRIVER_BASE;for(let i=0;i<pending.length;i+=4){const chunk=pending.slice(i,i+4),destination=destOf(chunk.at(-1));links.push({url:mapsUrl(destination,origin,chunk.slice(0,-1).map(destOf)),from:i+1,to:i+chunk.length});origin=destination}return links}
const routeDate=()=>filt.routeDate||manila().date;
function routeDayControls(list=[]){const date=routeDate(),dayIndex=D.days.indexOf(dowOf(date)),start=addDays(date,-Math.max(0,dayIndex)),days=Array.from({length:7},(_,i)=>addDays(start,i));return`<div class="route-day"><button type="button" class="btn sm light" data-route-nav="-1" aria-label="${t('Previous day','Nakaraang araw')}">‹</button><label>${t('Route date · Manila','Petsa ng ruta · Manila')}<input data-route-date type="date" value="${e(date)}" aria-label="${t('Route date','Petsa ng ruta')}"></label><button type="button" class="btn sm light" data-route-nav="1" aria-label="${t('Next day','Susunod na araw')}">›</button><button type="button" class="btn sm light" data-route-nav="0">${t('Today','Ngayon')}</button></div><div class="route-week"><button type="button" class="btn sm light" data-route-nav="-7" aria-label="${t('Previous week','Nakaraang linggo')}">«</button><div class="days scroll">${days.map(d=>`<button type="button" class="day ${d===date?'on':''}" data-route-select="${e(d)}"><small>${e(dowOf(d))}</small><b>${+d.slice(8)}</b><small>${list.filter(x=>x.date===d).length} ${t('jobs','trabaho')}</small></button>`).join('')}</div><button type="button" class="btn sm light" data-route-nav="7" aria-label="${t('Next week','Susunod na linggo')}">»</button></div>`}
// A stop is a real assigned booking. Each itinerary contains two transport legs:
 // bring the helper from base, then collect the helper and return to base.
const minutesOnRouteDate=(ms,date)=>Number.isFinite(ms)&&ms>0?Math.max(0,Math.floor((ms-Date.parse(date+'T00:00:00+08:00'))/60000)):null;
function pickupPlan(s){
 const sch=s.schedule||stopSchedule(s),actual=sch.checkOutAt||0;
 if(actual)return{minute:minutesOnRouteDate(actual,s.date),actual:true};
 const service=sch.serviceId?svc(sch.serviceId):null,duration=sch.qty>0?(sch.unit==='hour'?sch.qty*60:service?.mins?service.mins*sch.qty:0):0;
 if(!duration||s.time==='rush'&&!sch.checkInAt)return{minute:null,actual:false};
 let start=stopMin(s);if(sch.checkInAt)start=minutesOnRouteDate(sch.checkInAt,s.date)??start;
 return{minute:start+duration,actual:false}
}
const itineraryTime=m=>m==null?t('Time to confirm','Oras na kukumpirmahin'):(m>=1440?t('Next day','Susunod na araw')+' ':'')+planMinute(m%1440);
function itineraryLegs(stops){return stops.flatMap(s=>{
 const pickup=pickupPlan(s);
 return[{stop:s,kind:'out',minute:s.time==='rush'?0:Math.max(0,stopMin(s)-45),done:!!s.done},{stop:s,kind:'back',minute:pickup.minute,actual:pickup.actual,done:!!s.pickedUpAt}]
 }).sort((a,b)=>(a.minute??Infinity)-(b.minute??Infinity)||Number(a.kind==='back')-Number(b.kind==='back'))}
function driverOwnStops(p){
 if(adminTestOwner()&&(p.driverPreview||isTestProvider(p)))return data.driverStops.filter(s=>s.driverId===ADMIN_TEST_DRIVER_ID&&s.driverUid===user?.uid&&data.bookings.some(b=>b.id===s.id&&b.uid===user?.uid&&routeSnapshotEligible(b))).map(s=>{const b=data.bookings.find(b=>b.id===s.id);return{...s,...routeFields(b)}});
 return data.driverStops.filter(s=>s.driverUid===user?.uid&&s.driverId===p.id)
}
function driverLegCard(leg,i,legs,test){
 const s=leg.stop,out=leg.kind==='out',confirmed=s.status!=='requested',pickupReady=s.status==='completed',address=fullAddress(s),origin=out?DRIVER_BASE:destOf(s),destination=out?destOf(s):DRIVER_BASE;
 const prior=legs.slice(0,i).reverse().find(x=>!x.done&&x.minute!=null);
 const tight=!leg.done&&leg.minute!=null&&prior&&leg.minute-prior.minute<45&&prior.stop.id!==s.id;
 return `<li class="panel route-stop ${leg.done?'done':''}"><div class="route-index">${i+1}</div><div><b>${out?t('Bring helper','Ihatid ang helper'):t('Collect helper & return to base','Sunduin ang helper at bumalik sa base')} · ${e(out&&s.time==='rush'?t('Rush · ASAP','Rush · agad'):itineraryTime(leg.minute))}</b><p>${e(s.helperName)} · ${e(s.serviceName)}</p><p>${e(address)}${validPin(s.location)?' · '+t('Exact pin','Eksaktong pin'):''}</p><p class="hint">${out?e(planningHint(s)):leg.actual?t('Helper checkout recorded; coordinate collection now.','Naitala ang checkout; ayusin ang sundo ngayon.'):leg.minute==null?t('Service finish unknown; confirm pickup time with dispatch.','Hindi tiyak ang pagtatapos; kumpirmahin ang oras ng sundo.'):t('Estimated service finish; confirm before return pickup.','Tantiyang pagtatapos; kumpirmahin bago sunduin.')}</p>${!confirmed?`<p class="note warn">${t('Tentative – wait for booking confirmation','Tentative – hintayin ang kumpirmasyon')}</p>`:!out&&!pickupReady?`<p class="hint">${t('Await helper checkout before marking collected.','Hintayin ang checkout bago markahang nasundo.')}</p>`:''}${tight?`<p class="note warn">${t('Under 45 minutes between transport tasks. Check traffic and coordinate with dispatch.','Wala pang 45 minuto sa pagitan. Suriin ang traffic at dispatch.')}</p>`:''}<div class="btnrow tight"><a class="btn sm light" href="${e(mapsUrl(destination,origin))}" target="_blank" rel="noopener noreferrer">${out?t('Map: base → job','Mapa: base → trabaho'):t('Map: job → base','Mapa: trabaho → base')}</a>${navLink(s,t('Navigate to job','Pumunta sa trabaho'))}</div>${leg.done?`<p class="note ok">${out?t('Dropped off','Naihatid'):t('Collected','Nasundo')}</p>`:''}${!test&&out&&['confirmed','in_progress'].includes(s.status)?`<button class="btn sm ${s.done?'light':'go'}" data-driver-done="${e(s.id)}" data-value="${s.done?'0':'1'}">${s.done?t('Undo delivered','I-undo'):t('Mark dropped off','Markahang naihatid')}</button>`:''}${!test&&!out&&pickupReady?`<button class="btn sm ${s.pickedUpAt?'light':'go'}" data-driver-pickup="${e(s.id)}" data-value="${s.pickedUpAt?'0':'1'}">${s.pickedUpAt?t('Undo collected','I-undo'):t('Mark collected','Markahang nasundo')}</button>`:''}</div></li>`
}
// Inline overview uses only the assigned booking pins; dashed connectors are
// reference lines, never claimed to be live road directions.
function driverRouteOverview(stops){
 const exact=stops.map((s,i)=>validPin(s.location)?{lat:s.location.lat,lng:s.location.lng,number:i+1}:null).filter(Boolean);
 if(!stops.length)return '';
 if(!exact.length)return `<p class="note warn">${t('No exact pins on the assigned bookings. Ask dispatch to update their locations.','Walang eksaktong pin sa mga booking. Ipa-update ang lokasyon sa dispatch.')}</p>`;
 return `<section class="panel route-map-card"><h3>${t('Assigned stops map','Mapa ng mga nakatalagang stop')}</h3><p class="hint">${t('Office and real booking pins. Dashed lines are location references; use the Google Maps directions for each drop-off and collection.','Opisina at aktwal na mga pin. Reference lamang ang dashed line; gamitin ang Google Maps para sa eksaktong ruta.')}</p><div class="driver-route-map" data-driver-route-map data-pins="${e(JSON.stringify(exact))}" role="region" aria-label="${t('Assigned driver stop locations','Mga lokasyon ng driver')}"></div>${exact.length<stops.length?`<p class="hint">${stops.length-exact.length} ${t('stop(s) have no exact pin; verify before departure.','stop na walang pin; suriin bago umalis.')}</p>`:''}</section>`
}
let driverRouteMaps=[];
function closeDriverRouteMaps(){for(const m of driverRouteMaps)m.remove();driverRouteMaps=[]}
function drawDriverRouteMaps(){
 for(const el of document.querySelectorAll?.('[data-driver-route-map]')||[]){
  if(!window.L){el.textContent=t('Map unavailable. Use the route links below.','Hindi available ang mapa. Gamitin ang route links.');continue}
  let pins;try{pins=JSON.parse(el.dataset.pins)}catch{continue}
  const base=[TRANSPORT_BASE_PIN.lat,TRANSPORT_BASE_PIN.lng],map=L.map(el,{scrollWheelZoom:false});
  driverRouteMaps.push(map);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
  L.circleMarker(base,{radius:9,color:'#fff',weight:3,fillColor:'#3158bc',fillOpacity:1}).bindTooltip(t('Office base','Base ng opisina'),{permanent:true,direction:'top'}).addTo(map);
  const groups=new Map();for(const p of pins){if(!validPin(p))continue;const key=p.lat+','+p.lng;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
  for(const group of groups.values()){const pos=[group[0].lat,group[0].lng];L.polyline([base,pos],{color:'#788fbd',weight:2,dashArray:'5 6',opacity:.6,interactive:false}).addTo(map);L.circleMarker(pos,{radius:11,color:'#fff',weight:3,fillColor:'#b42328',fillOpacity:1}).bindTooltip(t('Booking','Booking')+' '+group.map(p=>p.number).join(', '),{permanent:true,direction:'top',offset:[0,-10]}).addTo(map)}
  const bounds=L.latLngBounds([base,...pins.filter(validPin).map(p=>[p.lat,p.lng])]);map.fitBounds(bounds,{padding:[28,28],maxZoom:16});setTimeout(()=>{if(driverRouteMaps.includes(map))map.invalidateSize()},80)
 }
}
function driverItinerary(p){
 if(!driverViewAllowed(p))return empty(t('Driver itinerary unavailable','Walang itinerary'),t('This route view is for an active linked driver.','Para lang ito sa aktibong driver.'));
 const test=adminTestOwner()&&(p.driverPreview||isTestProvider(p)),raw=driverOwnStops(p),L=orderedStops(raw,routeDate()),legs=itineraryLegs(L);
 return `<section class="route-panel"><h2>${t('Driver itinerary','Itinerary ng driver')}</h2>${test?`<div class="note ok">${t('ADMIN1 preview – only real bookings manually allocated to your test driver. Read-only; no sample stops.','ADMIN1 preview – tunay na booking lang na mano-manong itinalaga. Read-only; walang halimbawa.')}</div>`:''}${routeDayControls(raw)}<div class="panel route-base"><b>${t('Start / reference home base','Simula / reference base')}</b><p>${e(DRIVER_BASE)}</p><a href="${e(mapsSearch(DRIVER_BASE))}" target="_blank" rel="noopener noreferrer">${t('Open base in Google Maps','Buksan ang base sa Google Maps')}</a></div>${driverRouteOverview(L)}<div class="stats"><div class="stat"><small>${t('Assigned jobs','Mga trabaho')}</small><b>${L.length}</b></div><div class="stat"><small>${t('Dropped off','Naihatid')}</small><b>${L.filter(x=>x.done).length}</b></div><div class="stat"><small>${t('Collected','Nasundo')}</small><b>${L.filter(x=>x.pickedUpAt).length}</b></div></div><p class="hint">${t('Chronological transport schedule, not live traffic or optimized routing. Service finish is estimated from base service duration and quantity (add-ons may take longer); actual checkout replaces the estimate. Check live journey times in Google Maps and confirm pickup with dispatch.','Iskedyul ayon sa oras, hindi live traffic o optimized route. Tantya ang pagtatapos ng serbisyo; papalitan ng aktwal na checkout. Tingnan ang Google Maps at kumpirmahin ang sundo.')}</p>${(!loaded.driverStops||test&&!loaded.bookings)?`<p class="hint">${t('Loading assigned stops…','Naglo-load ng mga stop…')}</p>`:legs.length?`<ol class="route-list">${legs.map((leg,i)=>driverLegCard(leg,i,legs,test)).join('')}</ol>`:empty(t('No stops scheduled','Walang naka-iskedyul na stop'),test?t('Manually allocate your own booking to ADMIN1 · Test driver in the console.','Italaga ang sarili mong booking sa ADMIN1 · Test driver sa console.'):t('Dispatch will assign stops here.','Dito itatalaga ang mga stop.'))}</section>`
}
function staleDriverStops(){return (data.driverStops||[]).filter(s=>{const b=data.bookings.find(x=>x.id===s.id);return !b||!routeSnapshotEligible(b)||JSON.stringify(routeFields(b))!==JSON.stringify(routeFields({...s,providerName:s.helperName}))})}
function driversAdmin(){const date=routeDate(),drivers=data.providers.filter(driverEligible),displayDrivers=adminTestOwner()?[...drivers,adminTestDriver({uid:user.uid})]:drivers,stops=data.driverStops||[],stale=loaded.bookings&&loaded.driverStops?staleDriverStops():[],jobs=data.bookings.filter(b=>b.date===date&&routeEligible(b)).sort((a,b)=>stopMin(a)-stopMin(b));return`<section class="route-panel"><h2>${t('Driver routes','Mga ruta ng driver')}</h2>${routeDayControls(data.bookings.filter(routeEligible))}<div class="btnrow tight"><button class="btn sm go" data-act="newdriver">${t('Add Driver','Magdagdag ng Driver')}</button><button class="btn sm light" data-route-sync>${t('Refresh assignments','I-refresh ang assignment')}</button></div>${stale.length?`<div class="note err">${stale.length} ${t('assignments need refresh. Review before dispatching the route.','assignment ang kailangang i-refresh. Suriin bago i-dispatch.')}</div>`:''}<p class="hint">${t('Add a Driver in Helpers → Backoffice, assign a linked login, verify and activate it. Then dispatch each scheduled job to a driver below. Only assigned stops are shared.','Magdagdag ng Driver sa Helpers → Backoffice, i-link ang login, i-verify at i-activate. Itatalaga ang mga trabaho dito.')}</p><div class="panel"><b>${t('Home base','Base')}: ${e(DRIVER_BASE)}</b><p class="hint">${drivers.length} ${t('linked active drivers','aktibong driver')}</p></div>${jobs.map(b=>{const old=stops.find(x=>x.id===b.id);return`<div class="panel formgrid"><b>${b.time==='rush'?t('Rush','Rush'):e(timeLabel(b.time))} · ${e(b.serviceName)}</b><small>${e(b.providerName)} · ${e(fullAddress(b))}</small>${navLink(b)}<p class="hint">${transportPlan(b.id)&&!planTripMatch(transportPlan(b.id),b)?t('Transport changed – review allocation','Nagbago ang transport – suriin'):transportPlan(b.id)?.mode==='grab'?t('Company-funded Grab','Grab na sagot ng kumpanya'):old?(driverNameFor(old.driverId,b)):t('Transport needs allocation','Kailangang magtalaga ng transport')}</p><button class="btn sm" data-act="open" data-id="${e(b.id)}">${t('Open booking & allocate transport','Buksan ang booking at magtalaga ng transport')}</button>${old?`<p class="hint">${old.done?t('Dropped off','Naihatid'):old.status==='requested'?t('Tentative','Tentative'):t('Dispatched','Natalaga')}</p>`:''}</div>`}).join('')||empty(t('No dispatchable bookings','Walang booking na ma-dispatch'),t('Confirm and assign helpers to jobs before dispatch.','Kumpirmahin at italaga muna ang helper.'))}${displayDrivers.map(p=>{const L=orderedStops(stops.filter(s=>s.driverId===p.id&&(p.id!==ADMIN_TEST_DRIVER_ID||s.driverUid===user?.uid)),date);return L.length?`<div class="panel"><b>${e(p.name)} · ${L.length} ${t('stops','stop')}</b><p>${L.map(s=>`${e(s.time)} ${e(s.helperName)}`).join(' → ')}</p>${routeLinks(L).map((x,i)=>`<a class="btn sm light" href="${e(x.url)}" target="_blank" rel="noopener noreferrer">${t('Google Maps drop-off route','Ruta ng hatid sa Google Maps')} ${i+1}</a>`).join('')}</div>`:''}).join('')}</section>`}
async function reconcileDriverStops(){if(!admin||busy||!loaded.bookings||!loaded.driverStops)return toast(t('Wait for the dispatch data to load.','Hintayin ang dispatch data.'));const stale=staleDriverStops();if(!stale.length)return toast(t('Assignments are up to date','Updated ang assignments'));busy=true;try{for(const s of stale){await db.runTransaction(async tx=>{const bRef=coll('bookings').doc(s.id),r=coll('driverStops').doc(s.id),b=await tx.get(bRef),old=await tx.get(r);if(!old.exists)return;if(!b.exists||!routeSnapshotEligible(b.data())){tx.delete(r);return}const a=old.data();tx.set(r,makeDriverStop({...b.data(),id:s.id},{id:a.driverId,uid:a.driverUid},a))})}toast(t('Assignments refreshed','Na-refresh ang assignments'));render()}catch(err){toast(safeError(err))}finally{busy=false}}
async function setDriverDone(id,done){if(adminDriverPreview())return;const p=data.myProv[0],s=data.driverStops.find(x=>x.id===id);if(!driverEligible(p)||!s||s.driverUid!==user?.uid||s.driverId!==p.id||busy)return;busy=true;try{await coll('driverStops').doc(id).update({done,doneAt:done?Date.now():0});toast(done?t('Drop-off marked','Naihatid'):t('Drop-off undone','Na-undo'));render()}catch(err){toast(safeError(err))}finally{busy=false}}
async function setDriverPickup(id,done){if(adminDriverPreview())return;const p=data.myProv[0],s=data.driverStops.find(x=>x.id===id);if(!driverEligible(p)||!s||s.driverUid!==user?.uid||s.driverId!==p.id||s.status!=='completed'||busy)return;busy=true;try{await coll('driverStops').doc(id).update({pickedUpAt:done?Date.now():0});toast(done?t('Collection marked','Nasundo'):t('Collection undone','Na-undo'));render()}catch(err){toast(safeError(err))}finally{busy=false}}
document.addEventListener('change',ev=>{if(ev.target.matches?.('[data-route-date]')&&/^\d{4}-\d{2}-\d{2}$/.test(ev.target.value)){filt.routeDate=ev.target.value;render()}});
document.addEventListener('click',ev=>{const sync=ev.target.closest?.('[data-route-sync]'),nav=ev.target.closest?.('[data-route-nav]'),sel=ev.target.closest?.('[data-route-select]'),done=ev.target.closest?.('[data-driver-done]'),pickup=ev.target.closest?.('[data-driver-pickup]');if(sync){reconcileDriverStops()}else if(sel){filt.routeDate=sel.dataset.routeSelect;render()}else if(nav){filt.routeDate=nav.dataset.routeNav==='0'?manila().date:addDays(routeDate(),+nav.dataset.routeNav);render()}else if(done)setDriverDone(done.dataset.driverDone,done.dataset.value==='1');else if(pickup)setDriverPickup(pickup.dataset.driverPickup,pickup.dataset.value==='1')});


// Company-funded transport. The private plan is never included in customer/helper/driver documents.
const TRANSPORT_BASE_PIN={lat:14.5547,lng:121.0244};
const TRANSPORT_RATE={base:55,km:13,minute:1,roadFactor:1.4,speed:20};
const transportPlan=id=>(data.transportPlans||[]).find(x=>x.id===id);
const transportPin=p=>validPin(p)?{lat:p.lat,lng:p.lng}:null;
function directKm(a,b){if(!validPin(a)||!validPin(b))return null;const rad=x=>x*Math.PI/180,dy=rad(b.lat-a.lat),dx=rad(b.lng-a.lng),z=Math.sin(dy/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dx/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(z)))}
function planningTrip(pin){const km=directKm(TRANSPORT_BASE_PIN,pin);if(km===null)return null;const road=Math.ceil(km*TRANSPORT_RATE.roadFactor*10)/10;return{km:road,minutes:Math.ceil(road/TRANSPORT_RATE.speed*60)}}
const grabLeg=(km,minutes)=>Math.ceil(TRANSPORT_RATE.base+TRANSPORT_RATE.km*km+TRANSPORT_RATE.minute*minutes);
const explicitNumber=v=>v===null||v===undefined||String(v).trim()===''?null:Number(v);
function fareInput(v,max,integer=false){const n=explicitNumber(v);return n===null?null:Number.isFinite(n)&&n>=0&&n<=max&&(!integer||Number.isInteger(n))?n:NaN}
function planTripMatch(p,b){return !!p&&p.providerId===b.providerId&&p.date===b.date&&p.time===b.time&&p.address===b.address&&p.area===b.area&&JSON.stringify(transportPin(p.location))===JSON.stringify(transportPin(b.location))}
function transportFare(p,b){if(!p)return{actual:0,estimate:0};const actual=(p.actualOut||0)+(p.actualBack||0);if(p.mode!=='grab'||!planTripMatch(p,b)||b.status==='cancelled'||b.helperResp==='declined')return{actual,estimate:0};return{actual,estimate:(p.actualOut===null?p.estimateOut||0:0)+(p.actualBack===null?p.estimateBack||0:0)}}
function transportFinance(bookings){return bookings.reduce((a,b)=>{const x=transportFare(transportPlan(b.id),b);return{actual:a.actual+x.actual,estimate:a.estimate+x.estimate}}, {actual:0,estimate:0})}
function driverAvailability(p,b,stops=data.driverStops||[]){
  if(p?.id===ADMIN_TEST_DRIVER_ID)return canAssignAdminTestDriver(b)?'':t('Private test driver only','Pribadong test driver lang');
  if(!driverEligible(p))return t('Inactive or unlinked','Hindi aktibo o naka-link');
  if(!staffPhotoReady(p))return t('Photo review required','Kailangan ang photo review');
  if(!p.days?.includes(dowOf(b.date))||(p.off||[]).includes(b.date))return t('Day off / not working','Day off / walang pasok');
  const rush=b.time==='rush',now=manila(),m=rush?now.hour*60+now.min:stopMin(b),start=rush?m:Math.max(0,m-45);
  if(rush&&!p.rush)return t('Rush unavailable','Hindi available sa rush');
  if(start<p.from*60||m>=p.to*60||['day','hours'].includes(offAt(p,b.date,b.time))||(!rush&&(p.offHrs||[]).some(x=>{if(!x.startsWith(b.date+'|'))return false;const g=hrParse(x);return start<g.b*60&&m>=g.a*60})))return t('Outside shift / pickup buffer','Labas ng shift / pickup buffer');
  if(stops.some(s=>s.id!==b.id&&s.driverId===p.id&&s.date===b.date&&!s.done&&s.status!=='cancelled'&&(rush||s.time==='rush'||Math.abs(stopMin(s)-m)<45)))return t('Overlapping stop / under 45 min','May sabay na stop / kulang sa 45 min');
  if(!rush){const nextPickup=pickupPlan(b).minute;if(nextPickup!=null&&nextPickup+45>p.to*60)return t('Collection may exceed shift / 45-min return buffer','Lalampas ang sundo sa shift / 45-min na balik');const tasks=[m-45,nextPickup].filter(x=>x!=null);if(stops.some(s=>s.id!==b.id&&s.driverId===p.id&&s.date===b.date&&s.status!=='cancelled'&&itineraryLegs([s]).some(l=>!l.done&&l.minute!=null&&tasks.some(x=>Math.abs(x-l.minute)<45))))return t('Overlapping drop-off or collection / under 45 min','May sabay na hatid o sundo / kulang sa 45 min');}
  return '';
}
// A genuinely historical visit may be reconciled without inventing a transport trip.
const historicalTransportDate=(b,now=Date.now())=>/^\d{4}-\d{2}-\d{2}$/.test(b.date||'')&&Number.isFinite(Date.parse(b.date+'T00:00:00+08:00'))&&b.date<manila(new Date(now)).date&&!(b.status==='in_progress'&&Number.isFinite(b.checkInAt)&&now-b.checkInAt<86400000);
function historicalTransportOptional(old,next,series=false,now=Date.now()){
  return !series&&historicalTransportDate(old,now)&&historicalTransportDate(next,now)&&!transportPlan(old.id)&&!(data.driverStops||[]).some(s=>s.id===old.id);
}
function transportPlanForm(b){
  const old=transportPlan(b.id),legacy=(data.driverStops||[]).find(s=>s.id===b.id),currentMode=(planTripMatch(old,b)?old.mode:'')||(legacy?'driver':(b.providerId||historicalTransportOptional(b,b))?'':data.providers.some(p=>!driverAvailability(p,b))?'driver':'grab'),currentDriver=(planTripMatch(old,b)?old.driverId:'')||legacy?.driverId||'';
  const trip=planningTrip(b.location),same=planTripMatch(old,b),vals=same&&old?.mode==='grab'?[old.kmOut,old.minOut,old.kmBack,old.minBack]:[trip?.km,trip?.minutes,trip?.km,trip?.minutes];
  const status=old&&!same?t('Booking details changed. Reconfirm transport and estimate.','Nagbago ang booking. Kumpirmahin muli ang transport at estimate.'):'';
  return `<fieldset data-transport-panel data-booking-id="${e(b.id)}" class="panel"><legend>${t('Company transport','Transport ng kumpanya')}</legend>${status?`<p class="note warn">${e(status)}</p>`:''}
  <label class="field"><span>${t('Transport allocation','Transport allocation')}</span><select name="transportMode"><option value="">${historicalTransportOptional(b,b)?t('Historical booking – no transport required','Nakaraang booking – hindi kailangan ng transport'):b.providerId&&!old&&!legacy?t('Legacy booking – keep existing','Legacy booking – panatilihin') : t('Choose transport','Pumili ng transport')}</option><option value="driver" ${currentMode==='driver'?'selected':''}>${t('Company driver (preferred)','Driver ng kumpanya (una)')}</option><option value="grab" ${currentMode==='grab'?'selected':''}>${t('Grab (company-funded fallback)','Grab (sagot ng kumpanya kung walang driver)')}</option></select></label>
  <label class="field" data-transport-driver ${currentMode==='driver'?'':'hidden'}><span>${t('Driver','Driver')}</span><select name="transportDriver" data-current="${e(currentDriver)}"><option value="">${t('Choose a driver','Pumili ng driver')}</option>${data.providers.filter(driverEligible).map(p=>{const why=driverAvailability(p,b);return`<option value="${e(p.id)}" ${p.id===currentDriver?'selected':''} ${why&&p.id!==currentDriver?'disabled':''}>${e(p.name)} · ${e(why||t('Available','Available'))}</option>`}).join('')}${canAssignAdminTestDriver(b)?`<option value="${ADMIN_TEST_DRIVER_ID}" ${currentDriver===ADMIN_TEST_DRIVER_ID?'selected':''}>ADMIN1 · Test driver (manual only)</option>`:''}${currentDriver&&!(currentDriver===ADMIN_TEST_DRIVER_ID&&canAssignAdminTestDriver(b))&&!data.providers.some(p=>driverEligible(p)&&p.id===currentDriver)?`<option value="${e(currentDriver)}" selected disabled>${t('Assigned driver unavailable','Hindi available ang driver')}</option>`:''}</select></label><p class="hint" data-transport-avail></p>
  <div data-transport-grab ${currentMode==='grab'?'':'hidden'}><b>${t('Economy return-trip planning estimate (PHP)','Tantiyang economy return trip (PHP)')}</b><p class="hint">${e(DRIVER_BASE)} ↔ ${e(b.address)}, ${e(b.area)}. ${t('Use Saver or the cheapest suitable economy car if offered; check capacity/luggage for all helpers. No live quote or ride booking is made here.','Piliin ang Saver o pinakamurang angkop na economy car kung available. Walang live quote o aktwal na ride booking dito.')}</p>
  <div class="btnrow tight"><a class="btn sm light" data-transport-out-map href="${e(mapsUrl(destOf(b),DRIVER_BASE))}" target="_blank" rel="noopener noreferrer">${t('Outbound route','Papunta')}</a><a class="btn sm light" data-transport-return-map href="${e(mapsUrl(DRIVER_BASE,destOf(b)))}" target="_blank" rel="noopener noreferrer">${t('Return route','Pabalik')}</a><a class="btn sm light" href="https://www.grab.com/ph/transport/" target="_blank" rel="noopener noreferrer">${t('Grab / open app manually','Grab / buksan ang app')}</a></div>
  <p class="hint" data-trip-basis>${trip?t('Initial road distance is straight-line ×1.4, travel time at 20 km/h. Edit each leg from Google Maps.','Tantiyang distansya ×1.4 at 20 km/h. I-edit bawat biyahe mula sa Google Maps.'):t('No exact pin: enter both route distances and minutes from Maps, or manual fare quotes.','Walang eksaktong pin: ilagay ang distansya at minuto mula sa Maps, o manual fare quotes.')}</p>
  <div class="row2">${field(t('Outbound km','Papuntang km'),'grabKmOut',vals[0]??'','number','min="0" max="300" step="0.1"')}${field(t('Outbound minutes','Papuntang minuto'),'grabMinOut',vals[1]??'','number','min="0" max="1440" step="1"')}${field(t('Return km','Pabalik na km'),'grabKmBack',vals[2]??'','number','min="0" max="300" step="0.1"')}${field(t('Return minutes','Pabalik na minuto'),'grabMinBack',vals[3]??'','number','min="0" max="1440" step="1"')}</div>
  <div class="row2">${field(t('Manual outbound quote (optional)','Manual papuntang quote'),'grabQuoteOut',same?old?.quoteOut??'':'','number','min="0" max="100000" step="1"')}${field(t('Manual return quote (optional)','Manual pabalik na quote'),'grabQuoteBack',same?old?.quoteBack??'':'','number','min="0" max="100000" step="1"')}</div><p class="hint">${t('Enter the lowest suitable quotes from the Grab app to override the planning estimate, if available.','Ilagay ang pinakamurang angkop na quote mula sa Grab app upang palitan ang tantya.')}</p>
  <p class="hint">${t('Illustrative economy base: ₱55 + ₱13/km + ₱1/min per leg (historical hatchback rate with 2026 base increase). Excludes surge, tolls, pickup and extra fees; actual prices vary.','Tantiyang base: ₱55 + ₱13/km + ₱1/min bawat biyahe. Hindi kasama surge, toll, pickup at ibang fees.')} <a target="_blank" rel="noopener noreferrer" href="https://www.grab.com/ph/blog/grabcar-hatchback/">Grab 2019</a> · <a target="_blank" rel="noopener noreferrer" href="https://pia.gov.ph/news/puv-fares-adjusted-to-shield-drivers-commuters/">PIA 2026</a> · <a target="_blank" rel="noopener noreferrer" href="https://www.grab.com/inside-grab/stories/why-and-how-do-ride-fares-on-grab-change-with-time/">${t('Dynamic pricing','Dynamic pricing')}</a></p>
  </div><div class="row2">${field(t('Actual charged outbound fare','Aktwal na papuntang fare'),'grabActualOut',old?.actualOut??'','number','min="0" max="100000" step="1"')}${field(t('Actual charged return fare','Aktwal na pabalik na fare'),'grabActualBack',old?.actualBack??'','number','min="0" max="100000" step="1"')}</div><p class="hint">${t('Only enter actual charged fares. Blank means not charged; keep incurred charges even if transport is switched or cancelled.','Ilagay lamang ang kumpirmadong Grab fare o aktwal na gastos. Panatilihin ang gastos kahit mapalitan o makansela ang transport.')}</p><div class="note" data-transport-summary></div></fieldset>`;
}
function formBookingForTransport(form){const b=data.bookings.find(x=>x.id===form.dataset.id);if(!b)return null;const f=Object.fromEntries(new FormData(form));const address=(f.address||b.address).trim(),area=f.area||b.area;return {...b,date:f.date||b.date,time:f.time||b.time,address,area,location:address===b.address&&area===b.area?b.location:null,finalAmount:Math.round(Number(f.finalAmount)),providerId:f.providerId||''}}
function readTransportChoice(f,b,old){
  const mode=f.transportMode||'',driverId=mode==='driver'?String(f.transportDriver||''):'';
  if(!mode)return null;
  if(!['driver','grab'].includes(mode))throw new Error('Choose transport.');
  const kmOut=fareInput(f.grabKmOut,300),minOut=fareInput(f.grabMinOut,1440,true),kmBack=fareInput(f.grabKmBack,300),minBack=fareInput(f.grabMinBack,1440,true),actualOut=fareInput(f.grabActualOut,100000,true),actualBack=fareInput(f.grabActualBack,100000,true),quoteOut=fareInput(f.grabQuoteOut,100000,true),quoteBack=fareInput(f.grabQuoteBack,100000,true);
  if([kmOut,minOut,kmBack,minBack,actualOut,actualBack,quoteOut,quoteBack].some(Number.isNaN))throw new Error('Enter valid nonnegative transport distance, minutes and whole-peso fare.');
  const estimateOut=mode==='grab'?(quoteOut??(kmOut!==null&&minOut!==null?grabLeg(kmOut,minOut):null)):null,estimateBack=mode==='grab'?(quoteBack??(kmBack!==null&&minBack!==null?grabLeg(kmBack,minBack):null)):null;
  if(mode==='grab'&&((estimateOut===null&&actualOut===null)||(estimateBack===null&&actualBack===null)))throw new Error('Enter distance and time, or a manual Grab quote, for both directions.');
  if(mode==='driver'&&!driverId)throw new Error('Choose an available driver or Grab.');
  if(driverId===ADMIN_TEST_DRIVER_ID&&!canAssignAdminTestDriver(b))throw new Error('Choose a driver: ADMIN1 is reserved for your own test bookings.');
  return{id:b.id,providerId:b.providerId,date:b.date,time:b.time,address:b.address,area:b.area,location:transportPin(b.location),mode,driverId,kmOut:mode==='grab'?kmOut:null,kmBack:mode==='grab'?kmBack:null,minOut:mode==='grab'?minOut:null,minBack:mode==='grab'?minBack:null,estimateOut,estimateBack,quoteOut:mode==='grab'?quoteOut:null,quoteBack:mode==='grab'?quoteBack:null,actualOut,actualBack,updatedAt:Math.max(Date.now(),(old?.updatedAt||0)+1)};
}
function updateTransportForm(form){
  const panel=form.querySelector?.('[data-transport-panel]');if(!panel)return;const b=formBookingForTransport(form);if(!b)return;
  const f=Object.fromEntries(new FormData(form)),mode=f.transportMode||'',d=panel.querySelector('[data-transport-driver]'),g=panel.querySelector('[data-transport-grab]'),sel=panel.querySelector('[name=transportDriver]');
  d.hidden=mode!=='driver';g.hidden=mode!=='grab';
  const orig=panel.dataset.tripAddress,tripKey=JSON.stringify([b.address,b.area]);if(orig&&orig!==tripKey){for(const n of ['grabKmOut','grabMinOut','grabKmBack','grabMinBack','grabQuoteOut','grabQuoteBack'])panel.querySelector('[name='+n+']').value='';panel.querySelector('[data-trip-basis]').textContent=t('Address changed: use Maps to enter new distances and minutes before saving.','Nagbago ang address. Ilagay muli ang distansya at minuto mula sa Maps.')}panel.dataset.tripAddress=tripKey;
  panel.querySelector('[data-transport-out-map]').href=mapsUrl(destOf(b),DRIVER_BASE);panel.querySelector('[data-transport-return-map]').href=mapsUrl(DRIVER_BASE,destOf(b));
  let count=0;for(const option of sel.options){if(!option.value)continue;const p=transportDriverById(option.value,b),why=driverAvailability(p,b);option.disabled=option.value===ADMIN_TEST_DRIVER_ID?!canAssignAdminTestDriver(b):!!why&&option.value!==sel.dataset.current;option.textContent=option.value===ADMIN_TEST_DRIVER_ID?'ADMIN1 · Test driver (manual only)':(p?.name||option.value)+' · '+(why||t('Available','Available'));if(!why&&option.value!==ADMIN_TEST_DRIVER_ID)count++}
  panel.querySelector('[data-transport-avail]').textContent=count?t(count+' available driver(s) based on shift and 45-min stop spacing. Confirm actual traffic.','Available na driver: '+count):t('No available company driver. Choose Grab if needed.','Walang available na driver. Piliin ang Grab.');
  const latest=Object.fromEntries(new FormData(form));let summary='';
  try{const p=readTransportChoice(latest,b,transportPlan(b.id));if(p){const cost=transportFare(p,{...b,status:'requested'}),share=Math.round((b.finalAmount||0)*settings().cut/100);summary=t('Company share before transport','Parte ng kumpanya bago transport')+' '+money(share)+' · '+t('Actual charged fares','Aktwal / kumpirmadong fare')+' '+money(cost.actual)+' · '+t('Unconfirmed estimate','Tantiyang hindi pa kumpirmado')+' '+money(cost.estimate)+' · '+t('Projected share after transport','Tantiyang net share')+' '+money(share-cost.actual-cost.estimate);if(share-cost.actual-cost.estimate<0)summary+=' · '+t('Warning: loss on this booking','Babala: lugi ang booking')}}catch(err){summary=err.message}
  panel.querySelector('[data-transport-summary]').textContent=summary||(historicalTransportOptional(data.bookings.find(x=>x.id===b.id),b,!!latest.allv)?t('Historical visit: you may save without allocating transport.','Nakaraang bisita: maaaring i-save nang walang transport.'):t('Choose a driver or company-funded Grab. Customer price and helper payout are unchanged.','Piliin ang driver o Grab na sagot ng kumpanya. Hindi magbabago ang presyo o bayad sa helper.'));
}
document.addEventListener('input',ev=>{const f=ev.target.closest?.('form[data-form=assign]');if(f)updateTransportForm(f)});
document.addEventListener('change',ev=>{const f=ev.target.closest?.('form[data-form=assign]');if(f)updateTransportForm(f)});
// Read all transaction documents before writes; reserve even requested assignments (marked tentative).
async function saveBookingTransport(old,v,choice){
  if(choice?.driverId===ADMIN_TEST_DRIVER_ID&&!canAssignAdminTestDriver(v))throw new Error('Choose a driver: ADMIN1 is reserved for your own test bookings.');
  if(!LIVE)return put('bookings',v);
  const plans=coll('transportPlans'),pr=plans.doc(old.id),r=coll('bookings').doc(old.id),sr=coll('driverStops').doc(old.id);
  const saved=await db.runTransaction(async tx=>{
    const bs=await tx.get(r),ps=await tx.get(pr),ss=await tx.get(sr);if(!bs.exists||bs.data().updatedAt!==old.updatedAt)throw new Error('Concurrent update');
    const previous=ps.exists?ps.data():null;
    if(choice&&previous){const cached=transportPlan(old.id);if(!cached||cached.updatedAt!==previous.updatedAt)throw new Error('Concurrent update')}
    let driver=null,sameDriver=false;
    if(choice?.mode==='driver'&&routeSnapshotEligible(v)){
      if(choice.driverId===ADMIN_TEST_DRIVER_ID){driver=adminTestDriver(v);if(!driver)throw new Error('Choose a driver: ADMIN1 is reserved for your own test bookings.')}
      else{const p=await tx.get(coll('providers').doc(choice.driverId));driver=p.exists?{...p.data(),id:p.id}:null;}
      const candidates=(data.driverStops||[]).filter(s=>s.id!==v.id&&s.driverId===choice.driverId&&s.date===v.date);
      const snapshots=await Promise.all(candidates.map(s=>tx.get(coll('driverStops').doc(s.id))));const fresh=snapshots.filter(s=>s.exists).map(s=>({...s.data(),id:s.id}));
      sameDriver=previous?.mode==='driver'&&previous.driverId===choice.driverId&&planTripMatch(previous,v)&&ss.exists;const why=driverAvailability(driver,v,fresh);if(why&&!sameDriver)throw new Error(why);if(sameDriver)driver={id:ss.data().driverId,uid:ss.data().driverUid};
    }
    let plan=previous,stop=ss.exists?ss.data():null;
    if(choice&&routeSnapshotEligible(v)){
      if(sameDriver){const expenseChanged=choice.actualOut!==previous.actualOut||choice.actualBack!==previous.actualBack;if(expenseChanged){plan={...previous,actualOut:choice.actualOut,actualBack:choice.actualBack,updatedAt:choice.updatedAt};tx.set(pr,plan)}}
      else{plan=choice;tx.set(pr,plan)}
      if(choice.mode==='driver'){if(!sameDriver||routeChanged(bs.data(),v)){stop=makeDriverStop(v,driver,stop);tx.set(sr,stop)}}else if(ss.exists){tx.delete(sr);stop=null}
    }
    else if(!routeSnapshotEligible(v)){if(ss.exists){tx.delete(sr);stop=null}}
    else if(ss.exists&&routeChanged(bs.data(),v)){stop=makeDriverStop(v,{id:stop.driverId,uid:stop.driverUid},stop);tx.set(sr,stop)}
    tx.set(r,v);return{plan,stop};
  });
  const i=data.bookings.findIndex(x=>x.id===v.id);if(i>=0)data.bookings[i]=v;
  data.transportPlans=(data.transportPlans||[]).filter(x=>x.id!==v.id).concat(saved.plan?[saved.plan]:[]);
  data.driverStops=(data.driverStops||[]).filter(x=>x.id!==v.id).concat(saved.stop?[saved.stop]:[]);
}
function transportExpenseForm(b){const p=transportPlan(b.id);if(!p)return'';const cost=transportFare(p,b);return`<form class="panel formgrid" data-transport-expense="${e(b.id)}"><b>${t('Company transport expense','Gastos sa transport ng kumpanya')}</b><p class="hint">${e(p.mode==='grab'?'Grab':t('Company driver','Driver ng kumpanya'))} · ${money(cost.actual)} ${t('actual','aktwal')} · ${money(cost.estimate)} ${t('unconfirmed estimate','tantiyang hindi kumpirmado')}</p><div class="row2">${field(t('Actual outbound fare','Aktwal na papuntang fare'),'grabActualOut',p.actualOut??'','number','min="0" max="100000" step="1"')}${field(t('Actual return fare','Aktwal na pabalik na fare'),'grabActualBack',p.actualBack??'','number','min="0" max="100000" step="1"')}</div><button class="btn sm">${t('Record expense','I-record ang gastos')}</button></form>`}
async function recordTransportExpense(form){if(!admin||busy)return;const id=form.dataset.transportExpense,p=transportPlan(id);if(!p)return;const f=Object.fromEntries(new FormData(form)),actualOut=fareInput(f.grabActualOut,100000,true),actualBack=fareInput(f.grabActualBack,100000,true);if([actualOut,actualBack].some(Number.isNaN))return toast(t('Enter whole-peso fares or leave blank.','Ilagay ang buong peso o iwanang blangko.'));busy=true;try{await txUpdate('transportPlans',p,{...p,actualOut,actualBack,updatedAt:Math.max(Date.now(),p.updatedAt+1)});closeD();toast(t('Transport expense recorded','Naitala ang gastos sa transport'));render()}catch(err){toast(safeError(err))}finally{busy=false}}
document.addEventListener('submit',ev=>{const f=ev.target.closest?.('[data-transport-expense]');if(f){ev.preventDefault();recordTransportExpense(f)}});
