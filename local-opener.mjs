// This module accepts only the already exported, audited self-contained document.
// No file bytes or names are sent to a network service or persisted in storage.
export async function createLocalDocument(file){
  if (!file || file.size !== 57744753) throw new Error('请选择此前导出的 Christmas.html（约 55.1 MiB）。');
  let bytes=await file.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  bytes=null;
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!=='135a607292f2d1c9d5eb083c4322e797bd028cfe2d309ccec86cba59267911ba') throw new Error('文件与此前导出的 Christmas.html 不一致，请重新传输原文件。');
  const prefix=await file.slice(0,8192).text();
  const head=prefix.indexOf('<head>');
  if(head<0) throw new Error('导出的 HTML 缺少 head。');
  const offset=new TextEncoder().encode(prefix.slice(0,head+6)).length;
  const policy="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data: blob:; connect-src blob: data:; worker-src blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  return new Blob([file.slice(0,offset),'\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">\n',file.slice(offset)],{type:'text/html'});
}
