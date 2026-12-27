/* Local face screening. It does not verify identity or authenticate a photo. */
(function(root){
  'use strict';
  const MAX_BYTES=15*1024*1024, MIN_DIM=320;
  const messages={
    type:'Choose a JPG, PNG or WebP photo (not a document, screenshot or animated image).',
    size:'Choose a photo smaller than 15 MB.',
    decode:'This image cannot be opened. Try another JPG, PNG or WebP photo.',
    small:'Choose a sharper photo at least 320 × 320 pixels.',
    face:'No clear face found. Take a front-facing portrait in good light, without sunglasses.',
    many:'More than one face found. Choose a photo of only yourself.',
    distant:'Move closer to the camera so your face fills more of the image.',
    quality:'The face is too dark, washed out or blurred. Retake the photo in good light.',
    unavailable:'Photo screening is temporarily unavailable. Please reconnect and try again.',
    encoding:'Could not prepare this photo. Please try another.'
  };
  function fail(code){const error=new Error(messages[code]);error.code=code;throw error}
  function validPhoto(value){return typeof value==='string'&&value.length<=60000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)}
  async function validateFile(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))fail('type');
    if(!file.size||file.size>MAX_BYTES)fail('size');
    const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const jpeg=head[0]===255&&head[1]===216&&head[2]===255,png=head[0]===137&&head[1]===80&&head[2]===78&&head[3]===71,webp=String.fromCharCode(...head.slice(0,4))==='RIFF'&&String.fromCharCode(...head.slice(8,12))==='WEBP';
    if(!(jpeg&&file.type==='image/jpeg'||png&&file.type==='image/png'||webp&&file.type==='image/webp'))fail('type');
  }
  function assessFaces(faces,width,height){
    if(faces.length>1)fail('many');
    if(faces.length!==1||faces[0].score<0.65)fail('face');
    const b=faces[0].box;
    if(b.width<100||b.height<100||Math.min(b.width,b.height)<0.22*Math.min(width,height))fail('distant');
    return b;
  }
  function quality(pixels,w,h){
    const lum=new Float32Array(w*h);let total=0;
    for(let i=0;i<lum.length;i++){const q=i*4;lum[i]=0.299*pixels[q]+0.587*pixels[q+1]+0.114*pixels[q+2];total+=lum[i]}
    let sum=0,sq=0,n=0;
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,d=4*lum[i]-lum[i-1]-lum[i+1]-lum[i-w]-lum[i+w];sum+=d;sq+=d*d;n++}
    const mean=total/lum.length,variance=sq/n-(sum/n)**2;
    if(mean<35||mean>235||variance<35)fail('quality');
  }
  let model;
  function localDetector(){
    if(!model)model=(async()=>{
      try{
        if(!root.faceapi){
          await new Promise((ok,no)=>{const s=document.createElement('script');s.src='assets/vendor/face-api/face-api.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
        }
        await root.faceapi.nets.tinyFaceDetector.loadFromUri('assets/vendor/face-api');
        return root.faceapi;
      }catch(error){model=null;fail('unavailable')}
    })();
    return model;
  }
  function decode(file){return new Promise((resolve,reject)=>{
    const u=URL.createObjectURL(file),im=new Image();
    im.onload=()=>{URL.revokeObjectURL(u);resolve(im)};im.onerror=()=>{URL.revokeObjectURL(u);reject(new Error(messages.decode))};im.src=u;
  })}
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
  async function validate(file){
    await validateFile(file);
    const im=await decode(file);
    const w=im.naturalWidth,h=im.naturalHeight;
    if(Math.min(w,h)<MIN_DIM)fail('small');
    // Bound detector work independent of phone camera resolution.
    const scale=Math.min(1,900/Math.max(w,h)),c=canvas(Math.round(w*scale),Math.round(h*scale));
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);
    const api=await localDetector();let faces;
    try{faces=await api.detectAllFaces(c,new api.TinyFaceDetectorOptions({inputSize:512,scoreThreshold:0.45}))}catch(error){fail('unavailable')}
    const b=assessFaces(faces,c.width,c.height);
    const q=canvas(160,160),qctx=q.getContext('2d',{willReadFrequently:true});qctx.drawImage(c,Math.max(0,b.x),Math.max(0,b.y),Math.min(b.width,c.width-Math.max(0,b.x)),Math.min(b.height,c.height-Math.max(0,b.y)),0,0,160,160);quality(qctx.getImageData(0,0,160,160).data,160,160);
    // Face-centred crop, preserving margins and avoiding stretched portraits.
    const side=Math.min(c.width,c.height,Math.max(b.width,b.height)*1.9);
    const x=Math.max(0,Math.min(c.width-side,b.x+b.width/2-side/2)),y=Math.max(0,Math.min(c.height-side,b.y+b.height/2-side*0.43));
    const out=canvas(320,320);out.getContext('2d').drawImage(c,x,y,side,side,0,0,320,320);
    for(const compression of [.85,.75,.65,.55,.45,.35]){const result=out.toDataURL('image/jpeg',compression);if(validPhoto(result))return result}
    fail('encoding');
  }
  root.TPStaffPhoto={validate,validateFile,assessFaces,quality,validPhoto};
})(typeof window!=='undefined'?window:globalThis);
