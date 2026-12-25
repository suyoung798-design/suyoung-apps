const a=document.querySelector('#save'),b=document.querySelector('#share');
a.addEventListener('click',()=>document.querySelector('details').open=true);
if(navigator.canShare&&navigator.share)fetch(a.href).then(r=>r.blob()).then(async blob=>{
 if(await blob.slice(0,5).text()!=='%PDF-')return;
 const file=new File([blob],a.download,{type:'application/pdf'});
 if(!navigator.canShare({files:[file]}))return;
 b.hidden=false;b.onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')document.querySelector('details').open=true}};
}).catch(()=>{});