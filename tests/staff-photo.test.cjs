const assert=require('node:assert/strict');
require('../staff-photo.js');
const {validateFile,assessFaces,quality,validPhoto}=global.TPStaffPhoto;
const face={score:.92,box:{x:60,y:70,width:200,height:200}};
(async()=>{
  const jpg=new Blob([Uint8Array.of(255,216,255,224,0,0,0,0,0,0,0,0)],{type:'image/jpeg'});
  await validateFile(jpg);
  await assert.rejects(validateFile(new Blob(['a PDF'],{type:'image/jpeg'})),{code:'type'});
  await assert.rejects(validateFile(new Blob(['a doc'],{type:'application/pdf'})),{code:'type'});
  assert.equal(assessFaces([face],512,512),face.box);
  assert.throws(()=>assessFaces([],512,512),{code:'face'});
  assert.throws(()=>assessFaces([face,face],512,512),{code:'many'});
  assert.throws(()=>assessFaces([{...face,score:.5}],512,512),{code:'face'});
  assert.throws(()=>assessFaces([{...face,box:{width:60,height:80}}],512,512),{code:'distant'});
  assert.throws(()=>quality(new Uint8ClampedArray(160*160*4).fill(128),160,160),{code:'quality'});
  const data=new Uint8ClampedArray(160*160*4);for(let i=0;i<160*160;i++){for(let j=0;j<3;j++)data[4*i+j]=(i%2)?110:160;data[4*i+3]=255}
  quality(data,160,160);
  assert.equal(validPhoto('data:image/jpeg;base64,/9j/AAAA'),true);
  assert.equal(validPhoto('data:image/png;base64,/9j/AAAA'),false);
  assert.equal(validPhoto('data:image/jpeg;base64,garbage'),false);
  console.log('PASS: actual image signature/type, confidence, multiple faces, too distant, blurred image, JPEG shape');
})().catch(e=>{console.error(e);process.exitCode=1});
