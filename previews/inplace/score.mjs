// node previews/inplace/score.mjs [set]: how much of what may change did the page blank?
import {readFileSync} from 'node:fs';
const u=p=>readFileSync(new URL(p,import.meta.url),'utf8');
export const BL=new Function(u('../../public/paste.js')+u('blanks.js')+';return BLANKS')();
const sets=await import('./notes.mjs');const words=s=>s.toLowerCase().match(/[a-z0-9%]+/g)||[];
export function score(name,raw){
 const want=[...raw.matchAll(/\{\{(.*?)\}\}/gs)].map(m=>m[1]),text=raw.replace(/\{\{|\}\}/g,''),r=BL.build(text,new Date(2027,0,2));
 const segs=r.sections.flatMap(s=>s.lines.flat()),b=segs.filter(x=>x.k&&!x.usual),un=segs.filter(x=>!x.k&&x.u),blank=b.map(x=>x.old).join(' | ');
 // An item is caught only if everything said in it, labels aside, is inside a blank
 const SKIP=/^(?:bp|hr|p|t|temp|wt|weight|obs|sats|spo2|pain|bowels|diet|bgl|rn|and|is|was|her|she|blood|pressure|pulse|the|a|of|at|on|in|ra|with|to|for|r|l|external|length|cm|kg|up|appt|next|due|inr|visit|gp|gcs|carer|dehisced|area)$/;
 const pool=words(blank),missed=[];for(const w of want){const t=words(w).filter(x=>!SKIP.test(x)),gone=t.filter(x=>!pool.includes(x));if(gone.length)missed.push({w,gone,seen:gone.every(x=>words(un.map(y=>y.t).join(' ')).includes(x)),part:gone.length<t.length})}
 const marked=words(want.join(' ')),extra=b.filter(x=>!words(x.old).some(w=>marked.includes(w))).map(x=>x.old);
 const all=words(segs.map(x=>x.k&&!x.usual?(x.lab||'')+x.old:x.k?'':x.t).join(' ')),lost=words(text).filter(w=>!all.includes(w));
 return{name,items:want.length,missed,extra,lost,blanks:b.length,usual:segs.filter(x=>x.usual).length,under:un.length,r}}
if(process.argv[1]===new URL(import.meta.url).pathname)for(const[n,t]of sets[process.argv[2]||'B']){const q=score(n,t);console.log(`${n}: ${q.items} items, missed ${q.missed.length}, blanks ${q.blanks}+${q.usual} usual, underlined ${q.under}, extra ${JSON.stringify(q.extra)}, words gone ${q.lost}`);for(const m of q.missed)console.log('   ',m.seen?'underlined':'SILENT',m.part?'part':'whole','|',m.w,'|',m.gone.join(' '))}
