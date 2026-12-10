import {preparePhoneDocument} from './phone-prepare.mjs?v=ios-memory-3';
const status=document.querySelector('#status'),session=document.querySelector('#session');
let active=null,url=null,privatePrepared=null;
function close(){
 if(active){try{active.contentDocument?.querySelectorAll('video,audio').forEach(media=>{media.pause();media.srcObject?.getTracks().forEach(track=>track.stop());});}catch{}active.remove();active=null;}
 if(url){URL.revokeObjectURL(url);url=null;}
 if(privatePrepared){privatePrepared.release();privatePrepared=null;}
 session.hidden=true;document.querySelector('#instructions').hidden=false;
}
document.querySelector('#closeLocal').addEventListener('click',()=>{close();status.textContent='已关闭，摄像头和音乐已停止。重新打开完整专属链接可再次进入。';});
window.addEventListener('pagehide',close);
async function openPrivate(){
 const fragment=new URLSearchParams(location.hash.slice(1));let encoded=fragment.get('k');
 if(!encoded||!/^[-_a-zA-Z0-9]{43}$/.test(encoded))throw Error('请使用收到的完整专属链接打开。');
 if(!crypto.subtle||typeof DecompressionStream==='undefined')throw Error('请使用 iOS 16.4 或更新版本的 Safari 打开。');
 let keyBytes=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));encoded=null;
 const key=await crypto.subtle.importKey('raw',keyBytes,{name:'AES-GCM'},false,['decrypt']);keyBytes.fill(0);keyBytes=null;
 const response=await fetch('private-data/manifest.json');if(!response.ok)throw Error('内容暂时无法加载，请稍后重试。');
 const manifest=await response.json();
 if(manifest.version!==1||manifest.cipher!=='AES-256-GCM'||manifest.compression!=='gzip'||manifest.bytes>30000000)throw Error('内容格式不支持。');
 let cipher=new Uint8Array(manifest.bytes),offset=0;
 for(let i=0;i<manifest.chunks.length;i++){
  const chunk=manifest.chunks[i];if(!/^\d{2}\.bin$/.test(chunk.path))throw Error('内容路径不正确。');
  status.textContent='正在加载 '+(i+1)+' / '+manifest.chunks.length+'…';
  const r=await fetch('private-data/'+chunk.path);if(!r.ok)throw Error('加载中断，请刷新重试。');
  const bytes=new Uint8Array(await r.arrayBuffer());
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(bytes.length!==chunk.bytes||hash!==chunk.sha256)throw Error('内容校验失败，请刷新重试。');
  cipher.set(bytes,offset);offset+=bytes.length;
 }
 if(offset!==manifest.bytes)throw Error('内容不完整。');
 status.textContent='正在本机解密并打开…';
 const iv=Uint8Array.from(atob(manifest.iv),c=>c.charCodeAt(0));
 let packed;
 try{packed=await crypto.subtle.decrypt({name:'AES-GCM',iv,tagLength:128},key,cipher);}catch{throw Error('链接无效或内容已更新，请使用最新的完整专属链接。');}
 cipher=null;
 let decoded=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();packed=null;
 if(decoded.size!==manifest.plainBytes)throw Error('解压校验失败。');
 const privateIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||new URLSearchParams(location.search).get('mobileTest')==='1';
 privatePrepared=await preparePhoneDocument(decoded,(i,n)=>{status.textContent='正在准备照片 '+i+' / '+n+'…';},privateIOS);decoded=null;
 session.dataset.phoneProfile=JSON.stringify(privatePrepared.stats);
 const documentBlob=privatePrepared.blob;
 url=URL.createObjectURL(documentBlob);active=document.createElement('iframe');active.title='我的粉色圣诞树';
 active.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');active.setAttribute('allow','camera; autoplay; fullscreen');active.allowFullscreen=true;
 active.src=url;session.appendChild(active);session.hidden=false;document.querySelector('#instructions').hidden=true;
}
openPrivate().catch(error=>{status.textContent=error.message||'打开失败，请稍后重试。';});

