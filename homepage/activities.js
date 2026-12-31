(()=>{
const archive=document.getElementById('activity-archive'),host=archive||document.getElementById('press');
if(!host)return;
const filters=['전체','교육 현장','AI 칼럼','대외활동'];
// Additional posts: add {title,date:'YYYY-MM-DD',url,source,category,image,pinned:true} here.
// News articles from the existing press feed may also use data-category, data-image and data-pinned="true".
const posts=[];
const images={'교육 현장':'assets/img/lecture-8.jpg','AI 칼럼':'assets/img/profile_kimsuyoung.jpg','대외활동':'assets/img/profile_kimsuyoung.jpg'};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n};
function collect(doc){
 const entries=[...posts];
 for(const link of doc.querySelectorAll('#press a[data-press],#press a.press-item')){
  const d=link.dataset,title=d.title||link.querySelector('strong')?.textContent||link.textContent;
  const category=d.category||(/위촉|수상|협약|포럼|임명|발대식/.test(title)?'대외활동':/칼럼|기고|오피니언/.test(title)?'AI 칼럼':'교육 현장');
  entries.push({title,category,date:d.date||link.querySelector('time')?.dateTime||'',source:link.querySelector('small')?.firstChild?.textContent.trim()||'AI교육투데이',url:link.getAttribute('href'),image:d.image,pinned:d.pinned==='true'});
 }
 const seen=new Set();
 return entries.filter(x=>{
  if(!x.url||seen.has(x.url)||!/^https?:$/.test(new URL(x.url,location.href).protocol))return false;
  seen.add(x.url);return true
 }).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||b.date.localeCompare(a.date))
}
function card(x){
 const link=el('a','activity-card');link.href=x.url;link.title=x.title;link.target='_blank';link.rel='noopener noreferrer';
 const img=el('img','');img.alt='';img.loading='lazy';img.src=x.image||images[x.category]||images['교육 현장'];
 const copy=el('div','ac-copy');
 copy.append(el('b','ac-tag',(x.pinned?'고정 · ':'')+x.category),el('h3','',x.title),el('small','',[x.source,x.date.replaceAll('-','.')].filter(Boolean).join(' · ')),el('span','ac-read','자세히 보기 ↗'));
 link.append(img,copy);return link;
}
function render(items){
 const grid=el('div','activity-grid');grid.tabIndex=-1;
 if(!archive){
  if(!items.length)return;
  grid.append(...items.slice(0,3).map(card));
  host.querySelector('.activity-source').hidden=true;
  host.querySelector('.activity-source').after(grid);
  return
 }
 const bar=el('div','activity-tabs'),status=el('p','activity-status'),pager=el('nav','activity-tabs activity-pagination');
 status.setAttribute('role','status');pager.setAttribute('aria-label','활동 페이지');
 archive.replaceChildren(bar,status,grid,pager);
 function display(cat,page,move){
  const all=items.filter(x=>cat==='전체'||cat===x.category);
  const count=Math.ceil(all.length/9);
  for(const b of bar.children)b.setAttribute('aria-pressed',String(b.textContent===cat));
  status.textContent=all.length?cat+' · '+all.length+'건':'등록된 '+cat+' 소식이 없습니다.';
  grid.replaceChildren(...all.slice((page-1)*9,page*9).map(card));pager.replaceChildren();
  function add(label,n){
   const b=el('button','',label);b.disabled=n<1||n>count;
   if(n===page&&/^\d+$/.test(label))b.setAttribute('aria-current','page');
   b.onclick=()=>display(cat,n,true);pager.append(b)
  }
  if(count>1){
   add('‹ 이전',page-1);
   let pages=count<=7?Array.from({length:count},(_,i)=>i+1):[...new Set([1,...Array.from({length:5},(_,i)=>page-2+i).filter(n=>n>1&&n<count),count])];
   let prev=0;
   for(const n of pages){
    if(prev&&n-prev>1){const dots=el('span','activity-ellipsis','…');dots.setAttribute('aria-hidden','true');pager.append(dots)}
    add(String(n),n);prev=n;
   }
   add('다음 ›',page+1);
  }
  if(move){grid.focus({preventScroll:true});bar.scrollIntoView({block:'start'})}
 }
 for(const cat of filters){const b=el('button','',cat);b.onclick=()=>display(cat,1,false);bar.append(b)}
 display('전체',1,false)
}
if(archive)fetch('index.html',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.text()}).then(s=>render(collect(new DOMParser().parseFromString(s,'text/html')))).catch(()=>{archive.textContent='목록을 불러오지 못했습니다. 홈에서 다시 확인해 주세요.'});
else render(collect(document));
})();