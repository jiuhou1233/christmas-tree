import {createLocalDocument} from './local-opener.mjs';
const input=document.querySelector('#localFile'),open=document.querySelector('#openLocal'),status=document.querySelector('#status'),session=document.querySelector('#session');
let active=null,url=null;
function close(){
 if(active){try{active.contentDocument?.querySelectorAll('video,audio').forEach(media=>{media.pause();media.srcObject?.getTracks().forEach(track=>track.stop());});}catch{} active.remove();active=null;}
 if(url){URL.revokeObjectURL(url);url=null;}
 session.hidden=true;document.querySelector('#instructions').hidden=false;
}
document.querySelector('#closeLocal').addEventListener('click',()=>{close();status.textContent='已关闭，摄像头和音乐已停止。';input.value='';});
window.addEventListener('pagehide',close);
open.addEventListener('click',async()=>{
 const file=input.files?.[0];if(!file){status.textContent='请先选择 Christmas.html。';return;}
 open.disabled=true;input.disabled=true;status.textContent='正在本机校验文件，照片和音乐不会上传…';
 try{
  const documentBlob=await createLocalDocument(file);
  close();url=URL.createObjectURL(documentBlob);
  active=document.createElement('iframe');active.title='我的粉色圣诞树';
  active.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');
  active.setAttribute('allow','camera; autoplay; fullscreen');active.allowFullscreen=true;
  active.src=url;session.appendChild(active);session.hidden=false;document.querySelector('#instructions').hidden=true;
  status.textContent='文件已在本机打开。';
 }catch(error){status.textContent=error.message||'打开失败，请重新选择原始文件。';}
 finally{open.disabled=false;input.disabled=false;}
});

open.disabled=false;
