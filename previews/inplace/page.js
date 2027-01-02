// The page around blanks.js. Nothing is stored and nothing leaves the browser.
const $=i=>document.getElementById(i),note=$('note'),EDIT=(()=>{const d=document.createElement('div');try{d.contentEditable='plaintext-only';return'plaintext-only'}catch{return'true'}})();
// Written in place of an empty answer, so the gap says what is missing
const NAME={safe:'Thoughts of self-harm',pain:'Pain',who:'Present',fall:'Falls',gut:'Appetite / bowels / urine',resp:'CVS/RESP',mind:'Mental state',skin:'Skin',wound:'Wound',dress:'Dressing',date:'',read:'',num:'',count:'',size:'Size',done:'',now:'',plan:''};
const PICK=[['Appetite',/appetite|eat|meal|intake|diet/i],['Nausea / vomiting',/nause|vomit|n\/v/i],['Bowels',/bowel|\bb?n?o\b|bno|stool|constip|diarr/i],['Urine',/urin|\bpu|dysuria|drain|patent|void/i]];
const name=x=>{if(x.usual||x.n&&x.k!=='size')return'';const n=x.k==='gut'?PICK.filter(([,r])=>r.test(x.old)).map(p=>p[0]).join(' / ')||NAME.gut:/suppl/i.test(x.old)&&!NAME[x.k]?'Med supply':NAME[x.k];return n?n+': ':''};
const MORE={pain:['Denied pain'],gut:['BO today','BNO day __'],fall:['Nil recent falls'],wound:['No clinical signs of infection']};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const all=()=>[...note.querySelectorAll('.b')],val=b=>b.textContent.replace(/[\u200b\n]/g,''),open=b=>!b.classList.contains('gone')&&(!val(b).trim()||val(b).includes('__'));
let cur=null,pop=null;
function show(text){const r=BLANKS.build(text);note.replaceChildren();
 for(const s of r.sections){const d=el('div','sec'+(s.h==='PLAN'?' plan':''));
  if(s.h==='PLAN'){const p=el('p');p.append(el('b','', 'PLAN'));d.append(p)}
  s.lines.forEach((l,i)=>{const p=el('p');if(!i&&s.h&&s.h!=='PLAN')p.append(el('b','',s.h+': '));
   for(const x of l){if(!x.k){const t=el('span','x'+(x.u?' u':''),x.t);t.contentEditable=EDIT;t.tabIndex=-1;t.spellcheck=false;p.append(t);continue}
    if(x.lab)p.append(el('span','lab',x.lab));const b=el('span','b e'+(x.usual?' usual':''));b.contentEditable=EDIT;b.tabIndex=0;b.spellcheck=false;b.dataset.old=x.old;b.x=x;b.setAttribute('role','textbox');b.setAttribute('aria-label',(x.usual?'平常寫法：':'上次：')+x.old);
    if(!x.n&&matchMedia('(pointer:coarse)').matches)b.inputMode='none';p.append(b)}
   d.append(p)});note.append(d)}
 $('in').hidden=true;$('out').hidden=false;$('bar').hidden=false;$('t').value='';count();scrollTo(0,0)}
function count(){const n=all().filter(open).length;$('left').textContent=n?`還有 ${n} 格`:'都填好了';for(const b of all()){b.classList.toggle('e',!b.textContent.replace(/\n/g,''));b.classList.toggle('ok',!open(b))}}
function put(b,t){b.textContent=t;count();gap(b)||next(b)}
// Put the cursor on the next __ inside the blank
function gap(b){const n=b.firstChild,i=n?n.data.indexOf('__'):-1;if(i<0)return false;b.inputMode='';b.focus();const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+2);const s=getSelection();s.removeAllRanges();s.addRange(r);place(b);return true}
function next(b){const a=all(),i=a.indexOf(b),n=[...a.slice(i+1),...a.slice(0,i+1)].find(open);if(n&&n!==b){n.focus();n.scrollIntoView({block:'nearest'})}else{b?.blur();shut()}}
const shut=()=>{pop?.remove();pop=null;cur=null};
function place(b){cur=b;pop?.remove();pop=el('div');pop.id='pop';const x=b.x,btn=(t,f,c)=>{const e=el('button',c,t);e.type='button';e.onpointerdown=v=>v.preventDefault();e.onclick=f;pop.append(e);return e};
 if(b.classList.contains('gone'))btn('放回來',()=>{kill(b,false);b.focus();place(b)});
 else{if(!val(b)&&x.same)btn((x.usual?'照寫：':'跟上次一樣：')+x.same,()=>put(b,x.same),'go');
  if(!x.n&&!x.usual)for(const t of MORE[x.k]||[])if(t!==x.same&&t!==val(b))btn(t,()=>put(b,t));
  if(b.inputMode==='none')btn('打字',()=>{b.inputMode='';b.blur();b.focus()});
  btn('不寫這項',()=>{kill(b,true);count();next(b)})}
 note.append(pop);const n=note.getBoundingClientRect(),rs=b.getClientRects(),r=rs[rs.length-1]||b.getBoundingClientRect();pop.style.top=r.bottom-n.top+8+'px';pop.style.left=Math.max(8,Math.min(r.left-n.left,n.width-pop.offsetWidth-8))+'px'}
function kill(b,on){b.classList.toggle('gone',on);const l=b.previousElementSibling;if(l?.classList.contains('lab'))l.classList.toggle('gone',on);count()}
note.addEventListener('focusin',e=>{const b=e.target.closest('.b');b?place(b):e.target.closest('#pop')||shut()});
note.addEventListener('input',e=>{const b=e.target.closest('.b');if(b){if(/^\n$/.test(b.textContent))b.textContent='';count();if(pop&&val(b).length===1)place(b)}});
// Pasted text comes in as plain words
note.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g,' '))});
note.addEventListener('keydown',e=>{const b=e.target.closest('.b');if(e.key==='Escape')return shut();if(!b||e.isComposing)return;
 if(e.key==='Enter'){e.preventDefault();if(b.classList.contains('gone'))return next(b);if(!val(b)&&b.x.same)return put(b,b.x.same);gap(b)||next(b)}
 else if(e.key==='Tab'&&!e.shiftKey){const s=getSelection();if(val(b).includes('__')&&!s.toString().includes('__')&&gap(b)){e.preventDefault();return}const a=all(),n=a[a.indexOf(b)+1];if(n){e.preventDefault();n.focus()}}
 else if(e.key==='Tab'){const a=all(),n=a[a.indexOf(b)-1];if(n){e.preventDefault();n.focus()}}});
document.addEventListener('pointerdown',e=>{if(pop&&!e.target.closest('.b,#pop'))shut()});
addEventListener('resize',()=>cur&&place(cur));
function result(){const out=[];for(const d of note.querySelectorAll('.sec')){const ls=[];for(const p of d.querySelectorAll('p')){let t='';for(const c of p.children){if(c.classList.contains('gone'))continue;
    if(c.classList.contains('b')){const v=val(c).trim();t+=v||(c.x.k==='skin'&&/^SKIN: $/.test(t)?'':name(c.x))+'____'}else t+=c.textContent}
   t=t.replace(/\u00a0/g,' ').replace(/\s+([.,;])/g,'$1').replace(/([.,;])(?:\s*[.,;])+/g,'$1').replace(/(:)\s*[.,;]+/g,'$1').replace(/^[\s.,;]+/,'').replace(/ {2,}/g,' ').trim();if(t&&!/^[A-Z/]+:$/.test(t))ls.push(t)}
  if(ls.length&&!(ls.length===1&&ls[0]==='PLAN'))out.push(ls)}return out}
async function copy(){const r=result(),text=r.map(l=>l.join('\n')).join('\n\n'),esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const html=r.map(l=>'<p>'+l.map(x=>x==='PLAN'?'<b><u>PLAN</u></b>':esc(x).replace(/^([A-Z/]{3,}):/,'<b>$1:</b>')).join('<br>')+'</p>').join('');
 const n=all().filter(open).length,ok=()=>{$('left').textContent=n?`已複製，還有 ${n} 格空白`:'已複製，請核對';setTimeout(count,3500)};
 try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);return ok()}catch{}
 const h=e=>{e.preventDefault();e.stopImmediatePropagation();e.clipboardData.setData('text/plain',text);e.clipboardData.setData('text/html',html)};document.addEventListener('copy',h,true);const d=document.execCommand('copy');document.removeEventListener('copy',h,true);d?ok():$('left').textContent='複製失敗'}
function start(){const t=$('t').value;if(!t.trim())return $('t').focus();const h=PASTE.findPII(t),box=$('pii');if(!h.length){box.hidden=true;return show(t)}
 box.replaceChildren(el('b','','好像有個人資料：'),document.createTextNode([...new Set(h.map(x=>x.t))].join('、')+' '));const b=el('button','','拿掉並繼續');b.onclick=()=>{$('t').value=PASTE.dropPII($('t').value);start()};const r=el('div','row');r.append(b);box.append(r);box.hidden=false}
$('go').onclick=start;$('copy').onclick=copy;$('next').onclick=()=>{const a=all();next(cur||a[a.length-1])};$('next').onpointerdown=e=>e.preventDefault();
$('again').onclick=()=>{shut();note.replaceChildren();$('in').hidden=false;$('out').hidden=true;$('bar').hidden=true;$('t').focus()};
