export function patchPhoneHTML(input,state,thumbs,music,isIOS){
 let html=input;
 function swap(a,b){if(html.split(a).length!==2)throw Error('手机补丁匹配失败：'+a.slice(0,65));html=html.replace(a,()=>b);}
 html=html.replace(/(<script id="embeddedState" type="application\/json">)[^<]*(<\/script>)/,(_,a,b)=>a+JSON.stringify(state)+b);
 html=html.replace(/(<script id="embeddedMusic" type="application\/json">)[^<]*(<\/script>)/,(_,a,b)=>a+JSON.stringify(music)+b);
 // The deployed artifact already contains TFJS. A 3s network probe can falsely
 // mark it absent on cellular connections and needlessly start the larger WASM engine.
 html=html.replace(/function probeTfjsAssets\(\)\{[\s\S]*?\n\}\nfunction loadScriptSeq/,"function probeTfjsAssets(){ return Promise.resolve(true); }\nfunction loadScriptSeq");
 const bootstrap='var PHONE_IOS='+Boolean(isIOS)+'; window.__privatePhoneMetrics={renders:0,inferences:0,ios:PHONE_IOS,quality:"full"}; var PRIVATE_THUMBS='+JSON.stringify(thumbs)+';\n';
 swap('var photoInput = document.getElementById(\'photoInput\');',bootstrap+"var photoInput = document.getElementById('photoInput');");
 swap('  img.src = src;\n  ring.appendChild(img);','  img.src = PRIVATE_THUMBS[src] || src;\n  ring.appendChild(img);');
 swap("    img.src = rec.src; img.alt = '';","    img.src = PRIVATE_THUMBS[rec.src] || rec.src; img.alt = '';");
 swap("function renderPhotoList(){","var privateListPending=false;\nfunction renderPhotoList(){\n if(privateListPending)return;privateListPending=true;\n requestAnimationFrame(function(){privateListPending=false;renderPrivatePhotoList();});\n}\nfunction renderPrivatePhotoList(){");
 // Blob URLs are session resources; never persist them as broken future image references.
 swap('function idbGetState(){','function idbGetState(){ return Promise.resolve(null); }\nfunction unusedPrivateIdbGetState(){');
 swap('function idbPutState(record){','function idbPutState(record){ return Promise.resolve(); }\nfunction unusedPrivateIdbPutState(record){');
 swap("  pvEl.classList.remove('open');","  pvEl.classList.remove('open');\n  pvImg.removeAttribute('src');");
 swap('antialias:true, alpha:false','antialias:!PHONE_IOS, alpha:false');
 swap('COARSE ? 1.5 : 2','PHONE_IOS ? 1.25 : (COARSE ? 1.5 : 2)');
 // Throttle model submissions, not rendering or palm trajectory timestamps.
 const frameMarker='var handFrames = createHandFramePolicy(gestureVideo, requestAnimationFrame, cancelAnimationFrame);';
 swap(frameMarker,frameMarker+`\nvar privateNextInfer=0;\nfunction takePrivateHandFrame(){\n var now=performance.now();\n if(PHONE_IOS && now<privateNextInfer)return false;\n if(!handFrames.take())return false;\n privateNextInfer=now+(PHONE_IOS?66:0);window.__privatePhoneMetrics.inferences++;return true;\n}\nfunction pausePrivateOnHide(){if(document.hidden && camRunning)stopCamera();}\ndocument.addEventListener('visibilitychange',pausePrivateOnHide);`);
 html=html.replaceAll('&& handFrames.take())','&& takePrivateHandFrame())');
 swap('function streak(g){\n  if (g === streakG) streakN++; else { streakG = g; streakN = 1; }\n  return streakN >= 2;\n}',`var streakStartedAt=0,privateStreakAt=0;\nfunction streak(g){\n var time=Date.now();\n if(g===streakG && time-privateStreakAt<=220)streakN++;\n else{streakG=g;streakN=1;streakStartedAt=time;}\n privateStreakAt=time;\n return streakN>=2 && time - streakStartedAt >= 60;\n}`);
 const stage='  var lm = list[0];';
 swap(stage,`  if(list.length > 1)list=collapseViewerDuplicates(list);\n  if (list.length > 1){\n    streakG=null;streakN=0;photoPoseCandidate=null;resetHandRotation();handRotY=null;\n    setHandStatus('请只保留一只手入镜' + engineTag(),'✋');\n    return;\n  }\n${stage}`);
 swap('function animate(){\n  requestAnimationFrame(animate);',`var privateRenderAt=0,privateSlowSum=0,privateSlowFrames=0,privateLastRender=0,privateQuality=0,privateStableFrames=0;\nfunction applyPrivateQuality(level){\n if(!PHONE_IOS||level===privateQuality)return; privateQuality=level;\n window.__privatePhoneMetrics.quality=["full","half-bloom","no-bloom","30fps"][level];\n if(level>=1&&bloomPass){BLOOM_SCALE=level===1?0.25:0.25;sizeComposer(window.innerWidth,window.innerHeight);}\n if(level>=2&&composer){composer=null;}\n if(level>=3){renderer.setPixelRatio(1);resize();}\n}\nfunction animate(){\n  requestAnimationFrame(animate);\n  var frameNow=performance.now();\n  if(document.hidden){clock.getDelta();privateRenderAt=0;privateLastRender=0;return;}\n  if(PHONE_IOS){\n    if(privateLastRender&&frameNow-privateLastRender<(privateQuality>=3?33:15))return;\n    if(privateRenderAt){privateSlowSum+=frameNow-privateRenderAt;privateSlowFrames++;privateStableFrames++;}\n    if(privateSlowFrames>=45){\n      var avg=privateSlowSum/privateSlowFrames;\n      if(avg>42&&privateQuality<3)applyPrivateQuality(privateQuality+1);\n      else if(avg>32&&privateQuality<2)applyPrivateQuality(privateQuality+1);\n      else if(avg<23&&privateStableFrames>=240&&privateQuality>0){applyPrivateQuality(privateQuality-1);privateStableFrames=0;}\n      privateSlowSum=0;privateSlowFrames=0;\n    }\n  }\n  privateRenderAt=frameNow;privateLastRender=frameNow;window.__privatePhoneMetrics.renders++;`);
 swap("window.addEventListener('pointerup', function(){ dragging=false; });","window.addEventListener('pointerup', function(){ dragging=false; });\nwindow.addEventListener('pointercancel', function(){ dragging=false; });\nwindow.addEventListener('blur', function(){ dragging=false; });");
 return html;
}
function fromDataURL(source){
 const comma=source.indexOf(',');const binary=atob(source.slice(comma+1));const out=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
 const type=source.slice(5,source.indexOf(';'));
 return new Blob([out],{type});
}
async function thumbnail(blob){
 let bitmap;
 try{bitmap=await createImageBitmap(blob,{resizeWidth:256,resizeQuality:'high'});}catch{bitmap=await createImageBitmap(blob);}
 try{
  const scale=Math.min(1,256/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));canvas.width=canvas.height=1;
  if(!result)throw Error('缩略图生成失败');return result;
 }finally{bitmap.close();}
}
export async function preparePhoneDocument(decoded,onProgress=()=>{},isIOS=false){
 const urls=[];const release=()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls.length=0;};
 try{
  let html=await decoded.text();
  const state=JSON.parse(html.match(/<script id="embeddedState" type="application\/json">([^<]*)<\/script>/)[1]);
  let music=JSON.parse(html.match(/<script id="embeddedMusic" type="application\/json">([^<]*)<\/script>/)[1]);
  const thumbs={},photos=[];
  for(let i=0;i<state.photos.length;i++){
   onProgress(i+1,state.photos.length);
   const blob=fromDataURL(state.photos[i]);
   const full=URL.createObjectURL(blob);urls.push(full);
   const preview=URL.createObjectURL(await thumbnail(blob));urls.push(preview);thumbs[full]=preview;photos.push(full);
   // Each bitmap is closed before preparing the next photo.
  }
  const audio=URL.createObjectURL(fromDataURL(music));urls.push(audio);
  const result=patchPhoneHTML(html,{...state,photos},thumbs,audio,isIOS);html=null;state.photos.length=0;music=null;
  return {blob:new Blob([result],{type:'text/html'}),release,stats:{photos:photos.length,thumbnailEdge:256,isIOS,htmlBytes:new Blob([result]).size}};
 }catch(error){release();throw error;}
}

