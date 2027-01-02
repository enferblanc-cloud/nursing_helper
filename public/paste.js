// Reads a previous note and sorts what it says. No page access, so the tests can load it alone. Nothing here is stored or sent.
// readNote(text) gives:
//   set   answers that seldom change, to carry over: [{ns, k, v}]
//   ref   findings that must be checked again today, as the words of the old note: {'base.pain': ['Pain 6/10 to R knee']}
//   todo  sentences the last nurse left for later
//   skip  sentences that were understood but give nothing to carry over
//   un    sentences that were not fully understood: [{t: sentence, left: [the parts nobody read]}]
// Rule of thumb: when in doubt a sentence goes to `un`, never silently away.
const PASTE=(()=>{
const SIDE="(?:(?:left|right|l|r|lt|rt|both|bilateral|lower|upper|lateral|medial|inner|outer|anterior|posterior|dorsal|plantar|distal|proximal|mid|big|great|2nd|3rd|4th|5th|second|third|fourth|fifth)\\.? +)*";
const PART="(?:legs?|shins?|calf|calves|ankles?|heels?|foot|feet|toes?|knees?|thighs?|hips?|buttocks?|sacrum|sacral area|coccyx|natal cleft|groin|abdomen|abdo|stomach|forearms?|arms?|elbows?|hands?|wrists?|fingers?|shoulders?|lower back|upper back|back|chest|breast|neck|head|scalp|face|malleolus)";
const PLACE=`((?:${SIDE})${PART})\\b`;
const DATE='(\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4})\\b';
const rx=(s,f='i')=>new RegExp(s,f);
// "05/01/2027" -> "2027-01-05", or nothing if that is not a day
const iso=s=>{const m=/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s||'');if(!m)return'';const[d,mo,y]=[+m[1],+m[2],m[3].length===2?2000+ +m[3]:+m[3]],t=new Date(Date.UTC(y,mo-1,d));return t.getUTCDate()===d&&t.getUTCMonth()===mo-1?t.toISOString().slice(0,10):''};
const place=s=>s.trim().replace(/\s+/g,' ').replace(/\bleft\b|\blt\b/gi,'L').replace(/\bright\b|\brt\b/gi,'R').replace(/\bl\b/g,'L').replace(/\br\b/g,'R');
const first=(pairs,s)=>(pairs.find(([r])=>r.test(s))||[])[1];

// Personal details. The page asks for these to be taken out before it reads anything. It cannot find them all.
const KIN='wife|husband|son|daughter|partner|mother|father|sister|brother|carer|niece|nephew|friend|neighbour|granddaughter|grandson|patient|client|pt';
const NOTNAME='(?!Present|And|Assists?|Is|Was|Has|Will|With|At|In|On|To|Home|Lives|Reports?|States?|Able|Unable|Indep|Supervis|Manages?|Helps?|Denie[sd]|Engaged|Not|Nil|No|Requires?|Declined|Aware|Verbalised|Did|Can|Uses|Mobilis|Educated|Seen|Visited|Alert|Remains|Happy|The|For|Of|Contacted|Called|PCA|GP|RN|INI|IDC|SPC|DVT|CNS|CVS|MED|MOB|SKIN|BP|HR)';
const Kin=KIN.split('|').map(w=>`[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`).join('|');
const PII=[
 ['name',rx("\\b(?:Mrs?|Ms|Miss|Mx|Dr|Prof)\\.? +[A-Z][\\w'’-]+(?: +[A-Z][a-z'’-]+)?",'g')],
 ['name',rx(`\\b(?:${Kin})(?:['’]s name)?(?: is|:| -|,)? +\\(?${NOTNAME}[A-Z][a-z'’-]{2,}(?: +${NOTNAME}[A-Z][a-z'’-]{2,})?`,'g')],
 ['name',/\b(?:(?:pt|patient|client|full|first|last|family)\s+name|name|surname|nok)\s*[:=-]\s*(?!_)[^\n,;]{2,40}/gi],
 ['dob',/\b(?:d\.?o\.?b\.?|date of birth|born(?: on)?)\s*[:=-]?\s*[\d/.\-]{4,10}/gi],
 ['phone',/(?<![\d/])(?:(?:ph|phone|mob|tel|m)[:. ]+)?(?:\+?61[ -]?|0)[2-478](?:[ -]?\d){8}(?!\d)/g],
 ['phone',/(?<![\d/])\d{4}[ -]\d{4}(?![\d/])/g],
 ['email',/[\w.+-]+@[\w-]+\.[\w.]+/g],
 ['id',/\b(?:ur|urn|mrn|ihi|medicare|dva|ndis|hospital)\s*(?:no\.?|number|#)?\s*[:#=-]?\s*\d[\d ]{4,}/gi],
 ['address',/\b(?:unit +\d+\w?,? +)?\d+[a-z]?(?:\/\d+[a-z]?)? +(?:[A-Z][\w'’-]+ +){1,3}(?:St|Street|Rd|Road|Ave|Avenue|Dr|Drive|Ct|Court|Cres|Crescent|Pl|Place|Way|Lane|Ln|Pde|Parade|Hwy|Highway|Tce|Terrace|Blvd|Boulevard|Gr|Grove|Cl|Close)\b(?:,? +[A-Z][a-z]+)*(?:,? +(?:VIC|NSW|QLD|SA|WA|TAS|ACT|NT))?(?:,? +\d{4})?/g]];
function findPII(text){const hit=[];for(const[kind,r]of PII)for(const m of text.matchAll(r)){const a=m.index,b=a+m[0].trimEnd().length;if(!hit.some(h=>a<h.b&&b>h.a))hit.push({kind,a,b,t:text.slice(a,b)})}return hit.sort((x,y)=>x.a-y.a)}
// Take them out. The word for the relative stays, because "wife was present" is useful without the name.
function dropPII(text){for(const h of findPII(text).reverse()){const k=rx(`^(?:${KIN})\\b`).exec(h.t);text=text.slice(0,h.a)+(k&&h.kind==='name'&&!/name\s*[:=-]/i.test(h.t)?k[0]:'')+text.slice(h.b)}return text.replace(/[ \t]{2,}/g,' ').replace(/ +([,.;])/g,'$1').replace(/,(?:\s*,)+/g,',').replace(/^[ ,.;]+/gm,'')}

// Rules, tried in order. What a rule matches is taken out of the sentence, so a later rule cannot read it again.
// c carry over, r check again today, n a normal finding, s understood but not needed, t leave for the to-do list (whole sentence).
// v: the answer, a function of the match that returns [key, value] pairs (c) or the key (r).
const R=[];const add=(mode,ns,key,re,v,o={})=>R.push({mode,ns,key,re:typeof re==='string'?rx(re):re,v,...o});
const NEG='(?:nil|no|denie[sd]|denying|without|not?)';

// Visit
add('s','base','visit',/\b(?:rn )?(?:hv|home visit|telehealth)(?: completed| attended| conducted)?(?: (?:at|with) (?:pt|patient)(?:['’]s)?(?: home)?)?(?: and family)?\b/i);
add('s','base','visit',/\bini nursing ax(?: completed)?(?: at pt['’]s home)?/i);
add('s','base','fam',rx(`\\b(?:family name ?_* ?|${KIN})(?: and (?:${KIN}))? (?:was |were |is )?(?:also )?present(?: during(?: the)? visit)?`));

// Medicines
add('c','base','who',/\bmeds? (?:given|administered) (?:as per|per) mar(?: from lockbox)?/i,()=>[['who','Hospital nurse']]);
const VIA=[[/webster/i,'Webster-pak'],[/dosette/i,'dosette box'],[/original/i,'original packaging']],VIAS='(?:webster(?:[ -]?pa(?:c?k|cks?))?|dosette(?: box)?|original (?:packaging|boxes|packs?))';
const PACK=`(?:,? (?:which is )?(?:packed|filled) by (?:the |local )?(pt|patient|self|family|wife|husband|daughter|son|community nurse|nurse|pharmacy|chemist))?`;
const packer=s=>/^(pt|patient|self)$/i.test(s)?'pt':/nurse/i.test(s)?'community nurse':/pharm|chem/i.test(s)?'pharmacy':'family';
const med=(who,via,pack)=>[['who',who],...(via?[['via',first(VIA,via)]]:[]),...(pack&&/dosette/i.test(via||'')?[['pack',packer(pack)]]:[])];
add('c','base','who',`\\b(?:pt |patient )?(?:is )?(?:indep(?:endent(?:ly)?)?|self[ -]?manag(?:es|ing)|manages own|self[ -]?administers?)(?: in| with| managing)?(?: own| all)? med(?:ication|icine|s)*(?: management)?(?: (?:via|from|using|with) (?:a )?(${VIAS})${PACK})?`,m=>med('Pt',m[1],m[2]));
add('c','base','who',`\\b(family|wife|husband|daughter|son|partner|carer|community nurse) (?:manages?|assists? with|administers?|looks? after|gives?)(?: all| pt['’]s| the)? med(?:ication|icine|s)*(?: (?:via|from|using|with) (?:a )?(${VIAS})${PACK})?`,m=>/^carer$/i.test(m[1])?[]:med(/nurse/i.test(m[1])?'Community nurse':'Family',m[2],m[3]));
add('c','base','via',`\\bmed(?:ication|icine|s)* (?:via|from|in|packed in) (?:a )?(${VIAS})${PACK}`,m=>med('',m[1],m[2]).filter(x=>x[1]));
add('n','base','sup',/\b(?:has )?adequate (?:med(?:ication|s)? )?supply(?: at home)?/i);
add('r','base','sup',/\b(?:med(?:ication|s)? )?supply(?: at home)? (?:is )?(?:running )?low|\blow (?:med(?:ication)? )?supply|\brequested for [^.;]* supply/i);
add('r','base','took',/\b(?:pt |patient )?(?:did not take|has not taken|refused|missed)(?: (?:his|her|their|the|all|morning|evening))* (?:med(?:ication|s)*|tablets|dose)\b(?:[^.;]*?\breason: [^.;]*)?|^reason: [^.;]*/i);
add('r','med','opi',/\b(?:opioid count:? *)?[A-Z][a-z]+(?: [A-Z]{2}| Contin| patch)? ?\d+(?:\.\d+)? ?(?:mg|mcg|microg)? ?= ?\d+ ?(?:tabs?|caps?|patch(?:es)?|ml)(?: left| remaining)?|\bopioid count (?:matches record|discrepancy)/i);
add('s','med','act',/\b(?:prompted|self-administered, observed|no adverse reaction observed|no issues identified)\b(?! coloxyl| movicol)/i);

// Falls come before mobility, so "unwitnessed fall with 4WF" is not read as a walking aid
add('n','base','fall',/\b(?:nil|no|denie[sd]|denies any)(?: recent| new| further| any)* falls?(?: since last visit| reported| recently)?/i);
add('r','base','fall',/\b(?:recent |witnessed |unwitnessed |had (?:a|an) (?:witnessed |unwitnessed )?|reports? (?:a )?(?:recent )?)falls?\b[^.;]*|\bfalls? reported\b[^.;]*|\bfell\b[^.;]*|\b(?:nil )?head strike\b|\bvhims\b[^.;]*|\b(?:pt )?(?:un)?able to get up\b[^.;]*/i);

// Mobility
const AID=[[/sara ?st(?:e|ea)dy/i,'with Sara Stedy'],[/hoist/i,'with hoist'],[/wheel ?chair|\bw\/c\b/i,'with wheelchair'],[/4 ?ww?f|4 ?ww\b|four wheel|rollator/i,'with 4WF'],[/2 ?ww?f|2 ?ww\b|two wheel/i,'with 2WF'],[/crutch/i,'with crutches'],[/\bsps\b|single point/i,'with SPS'],[/walking stick|\bcane\b/i,'with walking stick']];
const AIDS='(?:sara ?st(?:e|ea)dy|(?:full |standing )?hoist|wheel ?chair|w\\/c|4 ?ww?f|4 ?ww|2 ?ww?f|2 ?ww|four wheel(?:ed)? (?:walker|frame)|two wheel(?:ed)? (?:walker|frame)|rollator|crutches|sps|single point stick|walking stick|cane)';
add('r','base','aid',`\\b${AIDS}\\b[^.;]{0,24}\\b(?:indoors?|inside|short distances?)\\b[^.;]*\\b${AIDS}\\b[^.;]*`);
add('c','base','aid',`\\b(?:with |using |uses? |via )?(?:a |the )?(${AIDS})\\b`,m=>[['aid',first(AID,m[1])]]);
add('c','base','aid',/\b(?:without|nil|no)(?: walking| gait| mobility)? aids?\b/i,()=>[['aid','without aid']],{neg:1});
const LEVEL=[[/bed ?bound/i,'Bed bound'],[/(?:x ?2|two|2)/i,'Assist x 2'],[/(?:x ?1|one|1)/i,'Assist x 1'],[/superv|s\/b/i,'Supervision'],[/indep/i,'Indep']];
add('c','base','mob',/\bbed ?bound\b/i,()=>[['mob','Bed bound']]);
add('c','base','mob',/\b(?:mobilis(?:es|ing) |transfers? )?(?:with )?(?:min(?:imal)? |mod(?:erate)? )?assist(?:ance)?(?: of)? ?(?:x ?)?([12]|one|two)(?: persons?)?\b/i,m=>[['mob',first(LEVEL,m[1])]]);
add('c','base','mob',/\b(?:mobilis(?:es|ing)|mobility|transfers?|walks|ambulat(?:es|ing))(?: is)?:? (?:with |under )?(indep\w*|supervision|standby supervision)\b/i,m=>[['mob',first(LEVEL,m[1])]]);
add('c','base','mob',/^ *(indep(?:endent(?:ly)?)?|supervision)\b(?! with (?:meal|shower|adl|med))/i,m=>[['mob',first(LEVEL,m[1])]],{sec:'MOB'});
add('c','base','mob',/\b(indep(?:endent(?:ly)?)?|supervision) (?:with )?(?:mobility|mobilising|transfers?|ambulation)\b/i,m=>[['mob',first(LEVEL,m[1])]]);

// Shower. Who helps is written the same way by the app.
const HELP=[[/hcp/i,'HCP PCA'],[/s@h/i,'S@H PCA'],[/agency/i,'Agency PCA'],[/family|wife|husband|daughter|son|partner/i,'Family'],[/nil|no one|nobody/i,'Nil assistance']];
const often=s=>/x ?2|twice/i.test(s||'')?[['shd','x2/7']]:/x ?3|three/i.test(s||'')?[['shd','x3/7']]:[];
add('c','base','sh',/\bshower(?:ing|s)?(?: is)? (?:indep\w*|self)\b|\bindep\w* (?:with|in) (?:showers?|showering|hygiene|adls?)\b/i,()=>[['sh','Shower indep']]);
add('c','base','sh',rx(`\\b(shower(?:ing|s)?|sponge bath)(?: is)?,? (?:with |by )?(?:assistance (?:of |from |by )?|assisted by |assist (?:of |by )?|by )(?:the )?((?:hcp|s@h|agency) pca|family|wife|husband|daughter|son|partner)((?: ?x ?[23](?:\\/7|\\/week| per week| a week| weekly)?| twice (?:a )?week(?:ly)?)?)(?: until (\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?))?`),m=>[['sh',/sponge/i.test(m[1])?'Sponge bath':'Shower with assistance'],['shby',first(HELP,m[2])],...(/family|wife|husb|daugh|son|partner/i.test(m[2])?[]:often(m[3])),...(/agency/i.test(m[2])&&iso(m[4])?[['omu',iso(m[4])]]:[])]);
add('r','base','sh',/\brequires? assistance (?:with|for|in) shower\w*[^.;]*|\bpca\b[^.;]*\bshower\w*[^.;]*/i);

// Home and services
add('c','base','home',/\b(?:lives? |home )alone\b/i,()=>[['home','Home alone']]);
add('c','base','home',/\b(?:lives?|home|resides?)(?: at home)? with (?:his |her |their |the )?(wife|husband|partner|family|son|daughter|parents?|mother|father)\b/i,m=>[['home','Home with '+(/^(wife|husband|partner)$/i.test(m[1])?m[1].toLowerCase():'family')]]);
add('c','base','serv',/\b(?:no|nil)(?: official| formal)? services(?: in place)?\b/i,()=>[['serv','No official services']],{neg:1});
add('c','base','serv',/\b(?:official |formal )?services in place\b/i,()=>[['serv','Services in place']]);
add('c','base','sw',/\b(?:sw|social work(?:er)?) (?:is )?already involved\b/i,()=>[['sw','SW already involved']]);
add('t','base','sw',/\b(?:sw|social work(?:er)?)\b[^.;]*\b(?:to be|referral|for ax|ax for)\b/i);
add('c','base','meal',/\bindep\w*(?: with| in)?(?: own)? (?:meal prep\w*|meals|cooking)\b|\b(?:prepares|cooks) own meals\b/i,()=>[['meal','Indep with meal prep']]);
add('c','base','meal',/\b(?:family|wife|husband|daughter|son|partner) (?:assists? (?:in|with)|prepares?|cooks?|does)(?: all| the)? (?:meal prep\w*|meals|cooking)\b/i,()=>[['meal','Family assists in meal prep']]);

// Language
add('c','base','ncom',/\b(?:requires?|needs?|uses?) (?:an? )?interpreter\b/i,()=>[['ncom',['Requires interpreter']]]);
add('c','base','ncom',/\b(?:family|wife|husband|daughter|son) (?:assists? (?:in|with) )?(?:interpretation|interpreting|interprets|translat\w+)\b/i,()=>[['ncom',['Family assists in interpretation']]]);
add('c','base','ncom',/\b(?:pt )?(?:can |able to )?communicates? in simple english\b/i,()=>[['ncom',['Pt can communicate in simple English']]]);
add('c','base','nlang',/\b(?:nesb|NESB)\b[ :(-]*([A-Z][a-z]+)?(?: speaking)?\)?/,m=>m[1]?[['nlang',m[1]]]:[]);
add('c','base','nlang',/\b([A-Z][a-z]+)[ -]speaking\b/,m=>[['nlang',m[1]]]);

// Catheter. "IDC" alone is not enough to say that there is one today.
const IDC='(?:idc|indwelling (?:urethral )?catheter|urinary catheter)',SPC='(?:spc|suprapubic catheter)';
add('c','idc','ct',`\\b(${IDC}|${SPC})\\b(?: remains| is)? (?:in situ|insitu|patent|draining(?: well| freely)?)(?:(?: and|,) (?:patent|draining(?: well| freely)?))*`,m=>[['ct',/^s/i.test(m[1])?'Suprapubic':'Indwelling urethral']]);
add('c','idc','insd',`\\b(${IDC}|${SPC}|catheter)\\b (?:was )?(?:last )?(?:inserted|changed|replaced|reinserted)(?: on)? ${DATE}(?: by (community nurse|hospital|gp))?`,m=>[...(/^s/i.test(m[1])?[['ct','Suprapubic']]:/^i/i.test(m[1])?[['ct','Indwelling urethral']]:[]),['insd',iso(m[2])],...(m[3]?[['insby','by '+(/gp/i.test(m[3])?'GP':m[3].toLowerCase())]]:[])]);
add('c','idc','nxtc',`\\b(?:next )?(?:${IDC}|${SPC}|catheter) change (?:is )?due(?: on)? ${DATE}`,m=>[['nxtc',iso(m[1])]],{plan:1});
add('c','idc','bagn',`\\b(?:next )?(?:drainage |leg |night )?bag change (?:is )?due(?: on)? ${DATE}`,m=>[['bagn',iso(m[1])]],{plan:1});
add('c','idc','bagd',`\\b(?:drainage |leg |night )?bag (?:was )?(?:last )?changed(?: on)? ${DATE}`,m=>[['bagd',iso(m[1])]]);
add('r','idc','sk',/\binsertion site\b[^.;]*/i);
add('r','idc','ur',/\burine ?(?:-|:|is|output|draining|clear|cloudy)[^.;]*|\bdrained ?\d+ ?ml\b/i,0,{when:/\b(?:idc|spc|catheter)\b/i});
add('r','idc','bal',/\bballoon \d+ ?ml\b/i);

// Wound. Kind and place are carried over, how it looks is not.
const KIND=[[/skin tear/i,'Skin tear'],[/abrasion|graze/i,'Abrasion'],[/pressure (?:injury|ulcer|area wound)|\bpi\b/i,'Pressure injury'],[/venous|\bvlu\b/i,'Venous leg ulcer'],[/arterial/i,'Arterial ulcer'],[/diabetic foot|\bdfu\b/i,'Diabetic foot ulcer'],[/surgical|incision|suture line/i,'Surgical wound'],[/burn|scald/i,'Burn'],[/malignant|fungating/i,'Malignant wound']];
const KINDS='(?:skin tear|abrasion|graze|(?:stage \\d |st\\d )?(?:pressure (?:injury|ulcer)|pi)|venous (?:leg )?ulcer|vlu|arterial ulcer|diabetic foot ulcer|dfu|surgical (?:wound|incision)|burn|scald|malignant wound|fungating wound|other wound)';
add('n','wound','inf',/\b(?:no|nil) (?:clinical )?(?:signs?|s\/s|evidence)(?: (?:or|and) symptoms)? of infection\b(?: noted| observed)?/i);
add('c','wound','type',`\\b(${KINDS})\\b(?:,?(?: (?:to|on|at|of|over))?(?: the| pt['’]s)? ${PLACE})?`,m=>[['type',first(KIND,m[1])||'Other wound'],...(m[2]?[['loc',place(m[2])]]:[])],{stage:1});
add('c','wound','loc',`\\b(?:wounds?|ulcers?)\\b,? (?:to|on|at|of|over)(?: the| pt['’]s)? ${PLACE}`,m=>[['loc',place(m[1])]]);
add('c','wound','loc',`\\b${PLACE} (?:wound|ulcer)\\b`,m=>[['loc',place(m[1])]]);
add('r','wound','size',/\b(?:size |measur(?:es|ing) |approx\.? )*(?:l ?)?\d+(?:\.\d+)? ?(?:cm|mm)? ?(?:\(?[lwd]\)? ?)?(?:x|×) ?(?:w ?)?\d+(?:\.\d+)? ?(?:cm|mm)?(?: ?(?:x|×) ?(?:d ?)?\d+(?:\.\d+)? ?(?:cm|mm)?)?(?: ?(?:cm|mm))?/i,0,{when:/\d ?(?:cm|mm)\b/i});
add('r','wound','tissue',/\b(?:wound )?(?:bed|base) [^.,;]*|\b\d+ ?% (?:slough|granulat\w+|necro\w+|epithelial\w+)[^.,;]*|\b(?:granulating|sloughy|necrotic|epithelialising)\b[^.,;]*/i);
add('r','wound','exudate',/\b(?:nil|no|min(?:imal)?|low|scant|small|mod(?:erate)?|high|heavy|large)(?: amounts?(?: of)?)?(?: (?:haemo)?serous| haemoserous| sanguineous| purulent)? (?:exudate|ooze|discharge|strikethrough)\b(?: ?\([^)]*\))?|\bexudate:? [^.,;]*/i,0,{neg:1});
add('r','wound','odour',/\b(?:nil|no|mild|strong|offensive) (?:malodour|odour)\b/i,0,{neg:1,not:/urine/i});
add('r','wound','edge',/\b(?:wound )?edges? [^.;]*/i);
add('r','wound','peri',/\b(?:peri-?wound|surrounding skin)\b[^.;]*/i);
add('r','wound','inf',/\bsigns? of infection\b[^.;]*|\bspreading erythema\b[^.;]*/i,0,{not:/monitor|educat|re:? signs/i});
add('r','wound','prog',/\bwound (?:is )?(?:improving|healing(?: well)?|static|deteriorating|unchanged)\b|\bfirst wound assessment\b/i);
add('r','wound','pain',/\bpain \d{1,2} ?\/ ?10 (?:at|during|on) (?:dressing|dx) change\b/i);
add('r','wound','cl',/\b(?:cleansed?|cleaned|irrigated|soaked)(?: with| using)? [^.;]*/i);
add('r','wound','prim',/\bprimary(?: dressing| dx)?:? [^.;]*|\bdressed with [^.;]*|\bappl(?:y|ied) [^.;]*/i,0,{not:/barrier|moisturis|sorbolene/i});
add('r','wound','secm',/\bsecondary(?: dressing| dx)?:? [^.;]*|\bsecured(?: ?\/ ?covered)? with [^.;]*|\bcovered with [^.;]*|\bnil secondary dressing required\b/i);
add('r','wound','comp',/\bcompression [^.;]*/i);
add('s','wound','tech',/\b(?:hand hygiene performed|aseptic non-touch technique|antt|old dressing removed intact|barrier film to surrounding skin|wound photo taken(?: with consent)?|tolerated well|wound present|(?:dressing|dx) (?:changed|attended)(?: using antt)?)\b/i);

// Pain: always asked again. The place is shown with the old score.
add('n','base','pain',/\b(?:denie[sd]|nil|no)(?: any)?(?: c\/o| complaints? of)? pain\b(?! (?:relief|med|at|on|when|in|killer))/i,0,{not:/chest/i});
add('r','base','cp',/\bchest pain\b[^.;]*/i,0,{neg:0});
add('r','base','pain',/\b(?:reports?|c\/o|complain(?:s|ing) of|ongoing|increased|some)?(?: ongoing| increased| some)* ?\b(?:pain|discomfort)\b(?! relief)[^.;]*/i,0,{not:/monitor/i});
add('r','base','pain',/\b\d{1,2} ?\/ ?10\b(?: (?:at rest|when mobilising|on movement))?/i);

// Readings
const NUM='(\\d+(?:\\.\\d+)?)';
add('r','base','pbl',/\b(?:pbp|postural bp|(?:lying|standing) bp)\b[^.;]*|\bstanding \d{2,3}\/\d{2,3}[^.;]*|\b(?:nil dizziness|dizzy) on standing\b/i);
add('r','base','bp',/\bbp:? ?\d{2,3} ?\/ ?\d{2,3}(?: ?mmhg)?/i);
add('r','base','hr',/\b(?:hr|pulse|heart rate):? ?\d{2,3}(?: ?bpm)?(?: reg(?:ular)?| irreg(?:ular)?)?/i);
add('r','base','rr',/\b(?:rr|resp(?:iratory)? rate):? ?\d{1,2}(?: ?\/ ?min)?/i);
add('r','base','spo2',/\b(?:spo2|sats?|o2 sats?|sao2):? ?\d{2,3} ?%?(?:(?: on)? (?:ra|room air|o2|\d(?:\.\d)? ?l(?:\/min)?(?: ?o2)?(?: via np)?))?/i);
add('r','base','temp',/(?:\bt(?:emp(?:erature)?)?:? ?|\bafebrile,? ?)\d{2}(?:\.\d)? ?(?:°? ?c)?\b|\bafebrile\b/i);
add('r','base','bgl',/\b(?:repeat )?(?:bgls?|bsl):? ?\d+(?:\.\d+)?(?: ?mmol\/l)?(?: ?\((?:fasting|before meal|after meal|random)\)| (?:fasting|pre meal|post meal|random))?/i);
add('r','base','wt',/\b(?:wt|weigh(?:t|s|ed)):? ?\d+(?:\.\d+)? ?kg?\b(?: ?\([^)]*\))?/i);
add('s','base','temp',/\b(?:obs|vital signs|vitals)(?: (?:stable|wnl|within normal limits|taken|attended|btf|between the flags))*\b(?! to be)/i);

// Heart and breathing
add('n','base','cvn',/\bnil issues(?: noted| reported)?\b/i);
add('n','base','sob',/\b(?:nil|no|denie[sd]|denies any)(?: c\/o)? (?:sob(?:oe)?|shortness of breath|dyspnoea|chest pain|oedema|cough)(?:(?:,| or| and| &|\/)+ ?(?:nil )?(?:sob(?:oe)?|chest pain|cp|oedema|cough|dizziness))*\b/i);
add('r','base','sob',/\b(?:mild |moderate |severe )?(?:sob(?:oe)?|short(?:ness)? of breath|dyspnoea)\b[^.;]*/i,0,{not:/monitor/i});
add('r','base','oed',/\b(?:mild |moderate |severe |pitting |peripheral |bilateral )*(?:oedema|swelling)\b[^.;]*/i,0,{not:/monitor/i});
add('r','base','cough',/\b(?:dry |productive |ongoing )*cough\b[^.;]*/i);

// Bowels, bladder, intake
add('c','base','con',/\bconx ?2\b|\bcontinen(?:t|ce)(?: ?x ?2| of urine and faeces| of bladder and bowels?)?\b(?! (?:issues|aids?|pads))/i,()=>[['con','Conx 2']]);
add('c','base','con',/\b(?:doubly incontinent|incont(?:inent)?(?: ?x ?2| of (?:urine and faeces|bladder and bowels?)))\b/i,()=>[['con','Incontinent x 2']]);
add('c','base','con',/\b(?:incont(?:inent)? of urine|urinary incontinence|urine incontinence)\b/i,()=>[['con','Incontinent of urine']]);
add('c','base','con',/\b(?:incont(?:inent)? of (?:faeces|bowels?)|faecal incontinence)\b/i,()=>[['con','Incontinent of faeces']]);
const PADS=[[/pull/i,'Pull up pads'],[/insert/i,'Insert pads'],[/wrap/i,'Wrap around pads']];
add('c','base','pads',/\b(?:uses? |wears? )?(pull[ -]?ups?|insert|wrap[ -]?around)(?: pads?)?\b(?: (?:and|,) (?:pull[ -]?ups?|insert|wrap[ -]?around)(?: pads?)?)*/i,m=>[['pads',PADS.filter(([r])=>r.test(m[0])).map(x=>x[1])]],{when:/pad|pull[ -]?up/i});
add('c','base','padby',/\bchanges pads indep\w*\b/i,()=>[['padby','Changes pads indep']]);
add('c','base','padby',/\b(family|wife|husband|daughter|son|pca) (?:assists? (?:in|with)|does) pad changes?\b/i,m=>[['padby',/pca/i.test(m[1])?'PCA assists in pad change':'Family assists in pad change']]);
add('n','base','nv',/\b(?:nil|no|denie[sd])(?: any)? (?:n\/?v|n&v|nausea|vomiting)(?:(?: or| and|\/|,)+ ?(?:nausea|vomiting))*\b/i);
add('r','base','nv',/\b(?:nausea|nauseous|vomit(?:ing|ed))\b[^.;]*/i,0,{not:/monitor|reason/i});
add('n','base','bow',/\b(?:bowels?|bo)(?: (?:are|is|open(?:ed|ing)?))*(?: (?:regular(?:ly)?|daily|normal(?:ly)?|well|today|yesterday))+\b|\bbnad?\b|\bregular bowels?\b/i);
add('r','base','bow',/\bbno\b[^.;]*|\bbowels? not open\w*[^.;]*|\b(?:constipat\w+|diarrhoea|loose stools?|type [1-7]\b)[^.;]*|\bprompted (?:coloxyl|movicol)[^.;]*|\bbowels?\b[^.;]*/i,0,{not:/monitor/i,neg:0});
add('n','base','app',/\bgood appetite\b|\bappetite (?:is )?(?:good|normal)\b|\beating and drinking (?:well|normally)\b|\be\+d well\b/i);
add('r','base','app',/\b(?:poor|fair|reduced|low|decreased) (?:appetite|oral intake)\b[^.;]*|\bappetite (?:is )?(?:poor|fair|reduced|low)\b[^.;]*|\b(?:taking|nil) oral nutrition supplements\b[^.;]*/i,0,{neg:1});
add('n','base','uri',/\b(?:nil|no|denie[sd])(?: any)? (?:urinary (?:symptoms|issues|concerns)|dysuria)\b|\bpu(?:'?ing)? well\b|\bvoiding well\b/i);
add('r','base','uri',/\b(?:dysuria|frequen(?:t urination|cy)|burning (?:sensation )?on urination|offensive urine odour|visible blood in urine|haematuria|nocturia)\b[^.;]*|\bfwt\b[^.;]*|\burine mcs\b[^.;]*/i,0,{not:/monitor/i});

// State of mind, sleep, skin
add('n','base','cns',/\b(?:pt |patient )?(?:is )?(?:a ?[+&] ?o ?(?:x ?)?[34]?|alert(?: and| &|,)? ?(?:orient(?:at)?ed)?(?: x ?[34]| to (?:time|place|person)[^.;]*)?|gcs 15|engage[ds] well(?: in conversation)?|settled|bright|in good spirits)(?!\w)/i);
add('r','base','cns',/\b(?:confus(?:ed|ion)|drows[yi]\w*|low(?: in)? mood|anxi(?:ous|ety)|agitated|disorientat\w+|forgetful|teary)\b[^.;]*/i,0,{not:/monitor/i});
add('n','base','sleep',/\b(?:sleeps?|sleeping|slept) well\b/i);
add('r','base','sleep',/\bpoor sleep\b[^.;]*|\b(?:not sleeping|sle(?:eps?|eping|pt) (?:poorly|badly))\b[^.;]*/i,0,{neg:1});
add('n','base','skin',/\bd\+i\b|\bskin (?:is )?(?:intact|dry and intact|d&i)\b|\bpressure areas? intact\b|\bpac? intact\b/i);
add('r','base','skin',/\b(?:dry|fragile|itchy|red|broken) skin\b[^.;]*|\bbruis(?:ing|e[ds]?)\b[^.;]*/i);

// Kidney, line, stoma: only what names them for certain
add('c','renal','acc',/\b(av fistula|avf|av graft|avg)\b(?:,? (?:to |in )?(?:the )?(l|r|left|right) (?:upper |lower |fore)?arm)?/i,m=>[['acc',/f/i.test(m[1].replace(/av/i,''))?'AV fistula':'AV graft'],...(m[2]?[['side','to '+(/^l/i.test(m[2])?'L':'R')+' arm']]:[])]);
add('c','renal','type',/\b(haemodialysis|peritoneal dialysis|hd(?= (?:mon|tue|wed|x|\d)))\b(?: ((?:mon|tues?|wed|thur?s?|fri|sat|sun)[a-z]*(?:[/, ]+(?:mon|tues?|wed|thur?s?|fri|sat|sun)[a-z]*)*))?/i,m=>[['type',/perit/i.test(m[1])?'Peritoneal dialysis':'Haemodialysis'],...(m[2]?[['days',m[2].trim()]]:[])]);
add('c','renal','dry',`\\b(?:dry|target) weight:? ?${NUM} ?kg`,m=>[['dry',m[1]]],{early:1});
add('c','renal','fluid',/\bfluid restriction:? (?:of )?(\d+(?:\.\d+)? ?(?:ml|l)(?: ?\/ ?(?:day|24h(?:rs?)?))?)/i,m=>[['fluid',m[1]]]);
add('r','renal','thr',/\b(?:thrill|bruit)\b[^.;]*/i);
add('c','picc','type',/\b(picc(?: line)?|midline)\b(?:,? (?:in situ )?(?:to |in )?(?:the )?(l|r|left|right) (?:upper )?arm| in situ)/i,m=>[['type',/mid/i.test(m[1])?'Midline':'PICC line'],...(m[2]?[['side','to '+(/^l/i.test(m[2])?'L':'R')+' arm']]:[])]);
add('r','picc','ext',/\bexternal length\b[^.;]*/i);
add('r','picc','fl',/\bflushed\b[^.;]*|\b(?:nil )?blood return\b[^.;]*/i);
add('c','stoma','type',/\b(ileostomy|colostomy|urostomy)\b/i,m=>[['type',m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()]]);
add('r','stoma','col',/\bstoma (?:is )?(?:pink|red|pale|dusky|black|healthy)[^.;]*/i);
add('r','stoma','outp',/\boutput (?:is )?(?:formed|soft|loose|watery)[^.;]*/i);

// Plan
const DAY=[[/^mon/i,'Mon'],[/^tue/i,'Tue'],[/^wed/i,'Wed'],[/^thu/i,'Thu'],[/^fri/i,'Fri'],[/^sat/i,'Sat'],[/^sun/i,'Sun']];
add('c','base','wk',/\bweekly weigh(?:t|s|ing)?(?: on)?(?: (mon|tue|wed|thu|fri|sat|sun)[a-z]*)?(?: on (?:the )?(service|own|pt['’]s) scales?)?/i,m=>[['wk',/own|pt/i.test(m[2]||'')?'own scale':'Service scale'],...(m[1]?[['wday',first(DAY,m[1])]]:[])],{plan:1});
const MONS=[['all obs',/\ball obs\b/],['PBP',/\bpbp\b/],['BP',/\bbp\b/],['HR',/\bhr\b/],['RR',/\brr\b/],['SpO2',/\bspo2\b|\bsats\b/],['temp',/\btemp(?:erature)?\b/],['BGL',/\bbgls?\b|\bbsl\b/],['weight',/\bweight\b|\bwt\b/],['resp symptoms',/\bresp(?:iratory)? symptoms\b/],['SOBOE',/\bsoboe\b/],['oedema',/\boedema\b/],['appetite',/\bappetite\b/],['nausea',/\bnausea\b/],['vomiting',/\bvomiting\b/],['fluid intake',/\bfluid intake\b/],['bowels',/\bbowels?\b/],['incontinence',/\bincontinence\b/],['urine output',/\burine output\b/],['urinary symptoms',/\burinary symptoms\b/],['pain',/\bpain\b/],['cog',/\bcog(?:nition)?\b/],['mood',/\bmood\b/],['sleep',/\bsleep\b/],['sedation',/\bsedation\b/],['signs of infection',/\b(?:signs? of|s\/s of)? ?infection\b/],['wound',/\bwounds?\b/],['skin integrity',/\bskin integrity\b/],['mobility',/\bmobility\b/],['falls',/\bfalls?\b/],['med compliance',/\bmed(?:ication)? compliance\b/],['side effects',/\bside effects\b/],['carer stress',/\bcarer stress\b/]];
// The whole line is read at once; words that are not on the list stay behind and are shown as not understood.
const monitor=s=>{const m=/\b(?:continue to )?monitor(?:ing)?(?: for)?:? (.+)$/i.exec(s);if(!m)return null;let rest=m[1].toLowerCase();const v=[];for(const[n,r]of MONS)if(r.test(rest)){v.push(n);rest=rest.replace(r,' ')}return{v,rest:s.slice(0,m.index)+' '+rest}};

// Sentences that leave something for a later visit
const LATER=/\bnext visit\b|\btomorrow\b|\bto be (?:taken|collected|done|provided|sent|completed|changed|reviewed|confirmed|attended|referred|arranged|ax|assessed|removed|followed)\b|\b(?:dx|dressing)(?: change)?(?: is)? due\b|\bdue (?:on|for)\b|\bfollow[ -]?up\b|\bf\/u\b|\bplease\b|\bfor (?:review|r\/w)\b|\b(?:requires?|needs?) (?:pac )?referral\b|\bappt\b|\bappointment\b|\brequest visit\b|\bdischarge (?:today|on|planned)\b|\bif\b|\bplan(?:ned)? (?:to|for)\b|\bawait(?:ing)?\b/i;
const TAUGHT=/\beducation given\b|\beducated\b|\bverbalised understanding\b/i;
const DONE=/\bdiscussed with\b|\bblood taken\b|\bunable to obtain blood\b|\b(?:urine|stool) sample collected\b|\becg attended\b|\bhandover (?:to|given)\b|\bcontacted\b|\bbladder scan\b|\bpost-void\b/i;
// Words that make a fact doubtful: no longer true, not yet true, or about someone else
const DOUBT=/\b(?:removed|ceased|stopped|discontinued|previous(?:ly)?|prior|used to|was using|history|hx|old|former|unless|if|may|might|consider(?:ing)?|trial(?:ling)?|awaiting|planned|not?|nil|never|without|denie[sd]|declin\w+|refus\w+|healed|resolved|instead of|until last|no longer|unable|\?)(?![\w/])/i;
const OTHER=rx('\\b(?:wife|husband|son|daughter|partner|mother|father|carer|family)\\b(?:[’\']s)? (?:is |also |who |has |uses? |with |mobilis|walks?|requires?|had )');

const HEADS=[[/^(?:cns|neuro)$/,'CNS'],[/^(?:cvs ?\/ ?resp|cvs|resp|cardio|cvs\/respiratory|respiratory)$/,'CVS'],[/^(?:git ?\/ ?renal|git|renal|gu|git ?\/ ?gu|nutrition|bowels?|elimination)$/,'GIT'],[/^(?:med|meds|medications?)$/,'MED'],[/^(?:mob|mobility|falls)$/,'MOB'],[/^(?:skin|skin integrity|wound care|hygiene|adls?)$/,'SKIN'],[/^(?:catheter|idc|spc)$/,'CATHETER'],[/^(?:diabetes|stoma|dialysis|line|tests|d\/c handover)$/,'X'],[/^(?:social|home)$/,'SOCIAL'],[/^(?:path|pathology)$/,'PATH'],[/^(?:plan|p)$/,'PLAN']];
const headOf=s=>first(HEADS.map(([r,h])=>[r,h]),s.trim().toLowerCase());
// Words with no finding of their own. Anything else left in a sentence is reported. "nil", "no" and "not" are deliberately missing.
const SMALL=new Set("a an the and or with to of for on in at is are was were has have had his her hers him she he they their them it its this that be been as by from via pt pt's pts patient patient's client also still well now currently remains remain remained continues continue noted reported reports report states stated observed appears during today visit home since last usual usually overall same as per stable rn hv usage uses using use used mobilises mobilising mobilise mobilizes mobile walks walking ambulating mobility transfers wound wounds dx dressing dressings skin pad pads change changes changed cm mm kg assessed ax review reviewed r/w done attended completed site area areas good daily".split(' '));
const words=s=>s.split(/\0/).flatMap(p=>{const keep=(p.match(/[\w@%+&'’/.-]+/g)||[]).map(w=>w.replace(/^[.'’/-]+|[.'’/-]+$/g,'')).filter(w=>w&&/[a-z0-9]/i.test(w)&&!SMALL.has(w.toLowerCase()));return keep.length?[p.replace(/^[\s,.:()/-]+|[\s,.:()/-]+$/g,'').trim()]:[]}).filter(Boolean);

function readNote(text){
 const out={set:[],ref:{},todo:[],skip:[],un:[],wounds:1,normal:{}},got=new Map();let sec='',wn=0;const ids=new Set();
 const putRef=(id,t)=>{const a=out.ref[id]??=[];t=t.replace(/\s+/g,' ').replace(/^[\s,:-]+|[\s,:-]+$/g,'');if(t&&!a.includes(t))a.push(t)};
 const W=()=>wn?'wound'+(wn+1):'wound',where=ns=>ns==='wound'?W():ns;
 const carry=(ns,k,v,src)=>{if(!v||!v.length)return;const id=ns+'.'+k,was=got.get(id);if(!was)got.set(id,{ns,k,v,src,clash:false});else if(Array.isArray(v))was.v=[...new Set([...was.v,...v])];else if(String(was.v).toLowerCase()!==String(v).toLowerCase()){was.clash=true;if(!was.src.includes(src))was.src+=' / '+src}};
 for(let line of text.replace(/\r/g,'').replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,'-').replace(/\u00a0/g,' ')
   // Line breaks are often lost in copying, so a heading in the middle of a line starts a new one.
   .replace(/(?<=\S)[ \t]+(?=(?:CNS|CVS(?:\/RESP)?|RESP|GIT(?:\/RENAL)?|RENAL|MEDS?|MOB|SKIN|SOCIAL|PATH|PLAN|CATHETER|Wound(?: \d)?) ?:|PLAN\b(?! ?:))/g,'\n').split('\n')){
  line=line.replace(/^[\s•*·>-]+/,'').trim();if(!line)continue;
  const h=(/^([A-Za-z/ ]{1,18})(?::|$| -(?= ))\s*/.exec(line)||/^(PLAN) +/.exec(line)),hd=h&&headOf(h[1]);if(hd){sec=hd;wn=0;line=line.slice(h[0].length)}
  const w=/^wound ?(?:#|no\.? ?)?([1-8])? ?[:-] */i.exec(line);if(w){if(w[1]){wn=+w[1]-1;out.wounds=Math.max(out.wounds,+w[1])}line=line.slice(w[0].length);if(sec==='PLAN')sec='SKIN'}
  for(let s of line.split(/(?<!\b(?:approx|e\.g|i\.e|dr|mr|mrs|ms|no))\.(?=\s|$)|;/i)){
   s=s.trim();if(!/[a-z0-9]/i.test(s))continue;const whole=s;
   const mon=monitor(s);if(mon&&!/\bif\b/i.test(s)){carry('base','mon',mon.v,s);const left=words(mon.rest.replace(/\band\b|[,/&]/g,' '));if(left.length)out.un.push({t:whole,left});continue}
   const isPlan=sec==='PLAN',later=LATER.test(s);
   let hit=0,work=s;
   const apply=(r)=>{for(let guard=0;guard<4;guard++){const m=r.re.exec(work);if(!m||!m[0].trim())return;
     if(r.sec&&r.sec!==sec)return;if(r.when&&!(r.when.test(s)||sec==='CATHETER'&&r.ns==='idc'))return;if(r.not&&r.not.test(s))return;
     const from=Math.max(work.lastIndexOf(',',m.index-1),work.lastIndexOf('\0',m.index-1))+1,to=work.slice(m.index+m[0].length).search(/[,\0]/),clause=work.slice(from,to<0?undefined:m.index+m[0].length+to),before=work.slice(from,m.index);
     if(r.mode==='c'&&!r.neg&&(DOUBT.test(clause.replace(/^.*?\b(?:not|nil|no) (?:issues|concerns)\b/i,''))||r.ns!=='base'&&/\bremoved\b/i.test(s)||/^(?:aid|mob|con|ct|type|loc)$/.test(r.key)&&OTHER.test(clause)))return;
     if(r.mode==='r'&&r.neg!==1&&/\b(?:nil|no|not|denie[sd]|without)\b[^,]*$/i.test(before))return;
     const t=m[0];if(r.mode==='c'){const pairs=r.v(m).filter(p=>p[1]&&p[1].length);if(!pairs.length)return;for(const[k,v]of pairs)carry(where(r.ns),k,v,t.trim());if(r.stage&&/\b(?:stage|st) ?\d/i.test(t))putRef(where(r.ns)+'.type',t.trim())}
     else if(r.mode==='r')putRef(where(r.ns)+'.'+r.key,t);else if(r.mode==='n')out.normal[r.ns+'.'+r.key]=1;
     hit++;work=work.slice(0,m.index)+'\0'+work.slice(m.index+t.length)}};
   if(isPlan||later){for(const r of R)if(r.plan)apply(r);if(!hit||words(work).length){if(/^(?:sw|social)/i.test(s)&&/already involved/i.test(s)){for(const r of R)apply(r);continue}out.todo.push(whole);
     // A finding inside such a sentence must still be asked again today.
     if(!isPlan)for(const r of R)if(r.mode==='r')apply(r)}continue}
   if(TAUGHT.test(s)){out.skip.push(whole);continue}
   // A dry weight must be read before the general weight rule
   for(const r of R)if(r.early)apply(r);for(const r of R)apply(r);
   const left=DONE.test(s)?[]:words(work);if(left.length)out.un.push({t:whole,left});else if(!hit||!Object.values(out.ref).flat().some(t=>whole.includes(t))&&![...got.values()].some(g=>g.src.split(' / ').some(t=>whole.includes(t))))out.skip.push(whole)}}
 // Two different answers to one question: show both, carry neither.
 for(const g of got.values())if(g.clash){putRef(g.ns+'.'+g.k,g.src)}else out.set.push({ns:g.ns,k:g.k,v:g.v});
 // A location without a kind is still a wound; a medicine box without a person is only a hint.
 out.set=out.set.filter(x=>{if(x.ns!=='base'||!/^(?:via|pack)$/.test(x.k)||out.set.some(y=>y.ns==='base'&&y.k==='who'))return true;if(x.k==='via')putRef('base.who',got.get('base.via').src);return false});
 return out}
return{readNote,findPII,dropPII}})();
