// Reads a previous note and sorts what it says. No page access, so the tests can load it alone. Nothing here is stored or sent.
// readNote(text) gives:
//   set   answers that seldom change, to carry over: [{ns, k, v}]
//   ref   findings that must be checked again today, as the words of the old note: {'base.pain': ['Pain 6/10 to R knee']}
//   todo  sentences the last nurse left for later
//   skip  sentences that were understood but give nothing to carry over
//   keep  the nurse's own sentences that no question covers, filed under a system: [{h, t, kind, from}]
//         kind 'bg' background that can be kept with a tap, 'now' how the patient was that day (never offered to keep),
//         risk: true for self-harm, limits, allergies and the like. from: the answers already carried out of the same sentence.
// Rule of thumb: when in doubt a sentence goes to `keep` as it was written, never silently away.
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

// Nurses shorten and mistype in many ways. tidy() turns one line into the usual words before the rules read it.
// The page still shows the nurse's own sentence when something was not understood.
const SWAP=[
 [/\b(l|r|lt|rt|left|right)\)/gi,'$1'],
 [/(?<=\d ?(?:cm|mm))(?=x ?\d)/gi,' '],
 [/\bw\/(?:o|out)\b/gi,'without'],[/\bw\/(?=\s)|\bw(?= [a-z]{3})/gi,'with'],[/\bc(?= (?:assist|supervision|aid))/g,'with'],[/(?<=[a-z]) ?& ?(?=[a-z]{3})/gi,' and '],
 [/\b(?:w\/ ?chair|wchair|w\/c)\b/gi,'wheelchair'],[/\b(?:s\/ ?stick|single stick|w\/ ?stick)\b/gi,'walking stick'],[/\bs\/v\b|\bstand ?by assist(?:ance)?\b|\bsupv\b/gi,'supervision'],
 [/\b(?:4|four)[ -]?(?:ww|wf|wwf|wheel(?:ed|ie|er|y)? ?(?:walker|frame|walking frame|walkers)|wheeler)\b|\b(?:rollator|seat walker)\b/gi,'4WF'],[/\b(?:2|two)[ -]?(?:ww|wf|wwf|wheel(?:ed|ie|er|y)? ?(?:walker|frame|walking frame))\b/gi,'2WF'],
 [/\b(?:dtr|dghtr|dau|d'ter)(?='?s?\b)/gi,'daughter'],[/\b(?:hubby|h\/band|husb)\b/gi,'husband'],[/\bspouse\b/gi,'partner'],[/\bdefacto\b/gi,'partner'],[/\bson[ -]in[ -]law\b/gi,'son'],[/\bdaughter[ -]in[ -]law\b|\bdil\b/gi,'daughter'],[/\bsil\b/gi,'son'],
 [/\bin ?situ\b/gi,'in situ'],[/\bwkly\b|\bonce a week\b/gi,'weekly'],[/\b(?:f\/?nightly)\b/gi,'fortnightly'],[/\byest\b/gi,'yesterday'],[/\btmrw?\b|\btmw\b/gi,'tomorrow'],[/\bn\/v\b/gi,'next visit'],[/\br\/v\b|\brv\b/gi,'review'],
 [/\b(?:o2 ?sats?|sp ?[o0]2|sa ?[o0]2|oxygen sat(?:uration)?s?|oxygen levels?|sats)\b/gi,'SpO2'],[/\bo2(?=:? ?\d{2,3} ?%)/gi,'SpO2'],[/\bblood pressure\b|\bb\/p\b/gi,'BP'],[/\b(\d{2,3}) (?:over|on) (\d{2,3})\b/gi,'$1/$2'],[/(^|[,.;] *|\d ?)p:? ?(?=\d{2,3}\b)/gi,'$1HR '],[/\b(?:heart rate|pulse(?: rate)?)\b/gi,'HR'],[/\bresps?(?=:? ?\d)/gi,'RR'],[/\b(?:blood (?:sugar|glucose)(?: levels?)?|bsls?|bgs?)\b/gi,'BGL'],[/\btemperature\b/gi,'temp'],
 [/\bn ?(?:\+|&|and) ?v\b/gi,'nausea or vomiting'],[/\be ?(?:\+|&|and) ?d\b/gi,'eating and drinking'],[/\b(?:pu ?'?ing|pu'd|pu(?= (?:well|normally|without))|hpu|urinating|voiding)\b/gi,'passing urine'],[/\b(?:hnpu)\b/gi,'not passed urine'],
 [/\ba ?\/ ?o\b|\ba and o\b/gi,'A+O'],[/\bax ?(?=[12]\b)/gi,'assist x'],[/\b(?:tpp|t\/p\/p)\b/gi,'time, place and person'],[/\bcp\b/gi,'chest pain'],[/\bsobar\b/gi,'SOB at rest'],[/\bo?edema\b/gi,'oedema'],[/\bc\/o\b|\bcomplain(?:s|ed|ing)? of\b/gi,'reports'],[/\bo\/night\b/gi,'overnight'],
 [/\b(?:incont|incontinence)(?= of\b|\b x ?2|,|$)/gi,'incontinent'],[/\bdoubly continent\b/gi,'Conx 2'],[/\bcont(?= (?:with|to|current|visits?|daily|dressings?|same))/gi,'continue'],
 [/\bmeds?\b|\bmedicines?\b|\bmedications?\b|\btablets\b/gi,'med'],[/\bwebster(?:[ -]?pa(?:c?k|cks?|ks?)s?)?\b|\bblister ?packs?\b/gi,'Webster-pak'],[/\bdoset(?:te|t)?(?: box)?\b/gi,'dosette box'],[/\bendo(?= ?\d)/gi,'Endone'],
 [/\bambulat(?:es|ing|e|ed)\b|\bmobs\b|\bmob(?= (?:with|indep))|\bwalk(?:s|ing)\b(?! (?:stick|frame|aid))|(?<!\b(?:when|on|while|with|whilst) )\bmobili[sz](?:e|es|ed|ing)\b/gi,'mobilises'],[/\btx?fers?\b|\btransfer(?:s|ring|red)?\b/gi,'transfers'],[/\bindep(?:end[ae]nt)?(?:ly)?\b(?! of)/gi,'indep'],[/\bself[- ]?car(?:es|ing)\b/gi,'indep with ADLs'],
 [/\bpersonal care\b|\bhygiene(?: cares?)?\b/gi,'hygiene'],[/\bshowers? (?:self|herself|himself|themselves|own)\b|\bshowering self\b|\bself[- ]showers?\b/gi,'shower indep'],[/\bn\/ ?saline\b|\bnormal saline\b|\bnacl\b/gi,'normal saline'],
 [/\bresides?\b|\blive(?= (?:with|alone))|\bliving(?= (?:with|alone))/gi,'lives'],[/\bappts\b|\bapt\b/gi,'appt'],[/\b(?:didn't|did nt|didnt)\b/gi,'did not'],[/\b(?:doesn't|doesnt|does not)\b/gi,'not'],[/\b(?:isn't|isnt|wasn't|wasnt)\b/gi,'not'],[/\bnill\b|\bø\b/gi,'nil'],
 [/\bhad (?:a )?shower\b/gi,'showered'],[/ {2,}/g,' ']];
// Spelling: a word that is nearly one of these, and not a word we know, is read as that word.
const KNOWN=new Set(`alert orientated oriented confused confusion drowsy settled anxious agitated disorientated appetite nausea vomiting constipation constipated diarrhoea bowels opened regular regularly continent continence incontinent incontinence urinary dysuria nocturia frequency catheter suprapubic indwelling draining drained insertion
 independent independently dependent supervision supervised assistance assisted assist assists mobilises mobilising mobility transfers crutches wheelchair walking ambulating showers shower showering sponge hygiene lives living alone husband daughter partner family neighbour
 medication medications medicine manages managed managing administers administered administer webster pharmacy chemist packaging adequate supply
 wound wounds dressing dressings dressed redressed exudate granulating granulation slough sloughy necrotic macerated erythema infection infected surrounding pressure injury injuries abrasion venous arterial diabetic surgical incision healing improving deteriorating intact fragile bruising secondary primary secured covered cleaned cleansed
 oedema shortness breath breathing cough productive swelling dizziness dizzy chest regular irregular temperature afebrile sleeping sleeps sleep overnight comfortable pain paining services service weekly weight appointment referral discharge monitor review interpreter speaking communicates present presents previous previously visit without within problems problem`.split(/\s+/)),LIST=[...KNOWN].filter(w=>w.length>=6);
const gap=(a,b,max)=>{if(Math.abs(a.length-b.length)>max)return 9;let p2=null,p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])c[j]=Math.min(c[j],p2[j-2]+1)}p2=p;p=c}return p[b.length]};
// Words that look like a listed word but mean something else
const APART=new Set(('dependant sleepy wounded presence dressers pharmacist families servicing reviewed monitored monitors incontinently chested regularity infections orientation alerted visits family\'s improve improved covers secure heading leading coughs walker servants '
 // Generated: every English word that the spelling rule would otherwise change ("injection" must not become "infection").
 +'abrasions acroterial adequately adequative admonisher admonishers adulating agitate agitatedly agitates ambulation ambulations amputating angulating anointment anxiously appetible appetise appetised appetiser appetises appetites appetitive appetize appetized appetizer appetizes appointments arterially arterials arteriole assistances assistant assistants assister assistors beathing bleaching botels bowers bowets braising breach breaching breadth breasting breathe breathier breathily breathings breaths breathy breeching broaching bromising bruisings bruiting cathected catheters chekist chemise chemism chemistry chemists chymist cleaner cleanse cleanser cleansers cleanses cleared cleated cleaved clovered clutches cohered collusion comfortably communicants communicate communicated communicatee communicatees communicator communicators compostable concision conclusion concussed concussion condiment confessed confession confidence confident conformable confuse confusedly confuses confusing confusional confusions confuted connivence connivent consortable conspiration constatation constated constipate constipates constipating constipations constituted constitution constuprated constupration containment contendent conticent continences continencies continency continental continently continents contingence contingences contingency contingent contingents continuance continuant contused contusion contusions converged conversed converted convulsed convulsion copered coverer coversed coveted cowered cratches craunches crotches crotchets crunchers crunches crunchies crutched cutches dained daining darrained darraining daughterly daughters defendant dependants dependence dependency dependently dependents depending depressed depressing deraigned deraigning derailing descendent despondent detaining deterioration deteriorations deteriorative detrained detraining diabetical diabetics diaeretic dialectic diametric dianoetic diapyetic diarrhea diarrheal diarrheas diarrhoeal diarrhoeas diarrhoeic diathetic digressed digressing dinginess dippiness dirtiness discharged dischargee dischargees discharger dischargers discharges disorientate disorientates disoriented ditsiness ditziness dizzinesses doughtier drailed drailing drainer draughted draughter draughters draughtier draunting dreamings drearings dredgings dresser dresses dressiness dropsy drossy drowse dysurias dysuric erythemal erythemas erythemic erythremia excaudate exudates exudative foamily fragilely fragiler fragilest frangible frequence frequences frequently frequents graduating graduation granulations granulator gratulating gratulation gratulations haling healding healingly healings heaping hearing heartling heating heaving heeling heiling heling helling heralding herling husbanded husbander husbandly husbandry husbands hygienes imploding imploring importing improvingly improvise improvising incisions inclusion incontinences incontinencies incontinency incretion incursion indecision independence independents indiction induction indwellings infarcted infarction infecter infecters infecting infectious infective infefted infested inflation inflected inflection inflections inflicted infliction infracted infraction injected injection injections injure injures injurious inquiries inserting insertional insertions inshelling inspected intercrater interpret interpreted interpreters interpretess interprets intortion inunction invected inversion inwalling irregularly irregulars laving liking liming lining liting livings loving macerate macerater maceraters macerates macerator maculated manacling managers mandating maneged maneges maneging manged manges manging maraging maragings massaging maturated mediation mediations medicative medicide medicides medicinal medicined mediciner mediciners medicines meditation meditations menaged menages menaging metrication metrications mobilised mobiliser mobilisers mobilities mobilized mobilizer mobilizers mobilizing moderated moniliases monitory montaging moralises moralising morbidity motility movability nauseas necrotise necrotize neighbor neighbors neighboured neighbourly neighbours nephrotic neurotic neurotics nocturias nocturnal oedemas omened opener opined orientate orientates orientator orienteer orienter orienters ovened overbright overdight overflight overlight overlights overmighty overnighted overnighter overnights oversight oversights overtight overweight packagings packeting paiking painting paintings pairing paning panning pardner parecious parter partier partnered partners partyer passaging patining pawning peining periblems pervious perviously pickaxing pining plaining plainings preassure preassured preassures precent precents precious preciously predictive prescient prescious presences presentees presenters presentism presentist preset presets president presidents pressured pressures pressurise pressurize prevent prevents previsors primacy primarily proactive problemist productile production productively projective protective readdressed recrossed redigressed rednesses redreamed redressal redresser redressers redresses redressor referrable referrals refreshed regressed regresses regula regulable regulae regulars regulator repressed represser represses restressed revied revies reviews scowdering screaking secondarily seconders securer secures seeping selling semicured servicers servile serviles settle settler settles shadowers sharpness shelling shellings shewer shewers shirtiness shirtless shivering shlepping shoalness shoder shoders shoers shoreless shorer shorers shorteners shortnesses shough shoveling shover shovers showed showerers showerier showerings showier showiness showring showrings skellying skewering sleeking sleekings sleeks sleepings sleeting sleets sleeving sleevings slouch slouchy slower smartness smelling smellings sneaking snelling sowers speakingly speakings speaning spearing specking speckling spelling spellings sponged sponger sponges spongy sportiness sportless spreading spreazing spunge squeaking steeping steepling steeps stelling stoutness stower stowers streaking suberised superfused superfusion superposed supersized supervened supervisal supervise supervisee supervisees supervises supervising supervisions supple surficial surgically surmounting surroundings suttled swartness swealing swealings sweeling sweeping sweepings sweeps swellingly swellings swelting swilling swillings swivelling temperate temperative temperatures transfard transfect transfects transfer transferal transferals transferase transferee transferees transferor transferors transform transforms transfusers transires transmews transverse veinous venoms vinous vomitings wabster waking waling walkings walling warking wauking waulking weakly webcaster webmaster websters weighs weights weighty welking wester wheelchairs withing withins withouten withouts woulds woundy wright').split(' '));
const spell=w=>{const l=w.toLowerCase();if(l.length<6||KNOWN.has(l)||APART.has(l)||SMALL.has(l))return w;const max=l.length>=9?2:1;let best=null,d=max+1,tie=false;for(const k of LIST){if(k[0]!==l[0])continue;const g=gap(l,k,max);if(g<d){best=k;d=g;tie=false}else if(g===d&&g<=max)tie=true}return best&&!tie?best:w};
const tidy=s=>{s=s.replace(/[A-Za-z]{6,}/g,spell);for(const[a,b]of SWAP)s=s.replace(a,b);return s.trim()};

// Rules, tried in order. What a rule matches is taken out of the sentence, so a later rule cannot read it again.
// c carry over, r check again today, n a normal finding, s understood but not needed, t leave for the to-do list (whole sentence).
// v: the answer, a function of the match that returns [key, value] pairs (c) or the key (r).
const R=[];const add=(mode,ns,key,re,v,o={})=>R.push({mode,ns,key,re:typeof re==='string'?rx(re):re,v,...o});
const NEG='(?:nil|no|denie[sd]|denying|without|not?)';

// Courtesies and routine phrases: understood, nothing to carry
add('s','base','visit',/\b(?:(?:hv|visit|rn visit|home visit)? ?(?:attended|completed|conducted) as (?:planned|scheduled|per care plan)|(?:pt |patient )?(?:greeted|welcomed) (?:rn|nurse|me)(?: at (?:the )?(?:front )?door)?|(?:pt |patient )?(?:was |is )?(?:sitting|resting|seated|lying|sat)(?: up| out)?(?: of bed)? (?:in|on) (?:the |a |his |her )?(?:lounge ?)?(?:chair|recliner|couch|bed|lounge|sofa)(?: on arrival)?|(?:pt |patient )?(?:tolerated|coped)(?: with)?(?: the)?(?: procedure| dressing(?: change)?| cares?| same)*(?: well| ok)?|(?:seen|visited)(?: by (?:rn|nurse))? at home|s\/b (?:rn|nurse)(?: at home)?|(?:pt |patient )?aware (?:to|how to) (?:call|contact|ring)[^.;]*|(?:nil|no)(?: other| new| further| current)* (?:concerns?|issues|complaints)(?: (?:voiced|raised|noted|reported|at present|today))*|(?:pt |patient )?(?:appears?|appeared|looks?|looked|feels?|feeling|is|remains?) (?:well|bright|comfortable|much better|better)(?: in (?:self|herself|himself))?|^(?:pt |patient )?well\b|consent (?:given|obtained)|hand hygiene(?: performed)?)(?![\w])/i);
// Visit
add('s','base','visit',/\b(?:rn )?(?:hv|home visit|telehealth)(?: completed| attended| conducted)?(?: (?:at|with) (?:pt|patient)(?:['’]s)?(?: home)?)?(?: and family)?\b/i);
add('s','base','visit',/\bini(?:tial)?(?: nursing)? (?:ax|assessment)(?: completed| attended)?(?: at (?:pt['’]?s )?home)?/i);
add('s','base','fam',rx(`\\b(?:family name ?_* ?|(?:pt['’]s )?(?:${KIN}))(?: and (?:${KIN}))? (?:was |were |is )?(?:also )?(?:present|in attendance|at home|home)(?: (?:during|for)(?: the)? (?:visit|ax|assessment|hv)| throughout| on arrival)?(?![\\w ]* (?:with|alone))`));

// Medicines
add('c','base','who',/\bmeds? (?:given|administered) (?:as per|per) mar(?: from lockbox)?/i,()=>[['who','Hospital nurse']]);
const VIA=[[/webster/i,'Webster-pak'],[/dosette/i,'dosette box'],[/original/i,'original packaging']],VIAS='(?:webster(?:[ -]?pa(?:c?k|cks?))?|dosette(?: box)?|original (?:packaging|boxes|packs?))';
const PACK=`(?:,? (?:which is )?(?:packed|filled) by (?:the |local )?(pt|patient|self|family|wife|husband|daughter|son|community nurse|nurse|pharmacy|chemist))?`;
const packer=s=>/^(pt|patient|self)$/i.test(s)?'pt':/nurse/i.test(s)?'community nurse':/pharm|chem/i.test(s)?'pharmacy':'family';
const med=(who,via,pack)=>[['who',who],...(via?[['via',first(VIA,via)]]:[]),...(pack&&/dosette/i.test(via||'')?[['pack',packer(pack)]]:[])];
add('c','base','who',`\\b(?:pt |patient )?(?:is )?(?:indep|able to|self[ -]?manag(?:es|ing|ed)|(?:self[ -]?)?(?:manages|managing|takes?|taking|administers?) (?:own|his|her|their)|self[ -]?administers?|self[ -]?administering)(?: in| with| managing| manages| manage)*(?: own| all| oral| his| her| their)* med\\b(?: management)?(?: indep)?(?: (?:via|from|using|with|out of) (?:a |the )?(${VIAS})${PACK})?`,m=>med('Pt',m[1],m[2]));
add('c','base','who',`\\b(?:pt |patient )?(?:self[ -]?manag(?:es|ing|ed)|self[ -]?administer(?:s|ing|ed)?)(?: with prompting)?(?: (?:via|from|using|with|out of) (?:a |the )?(${VIAS})${PACK})?(?= *(?:$|[,.;\\0]))`,m=>med('Pt',m[1],m[2]),{not:/insulin|clexane|injection|novomix|lantus|dialysis/i});
add('c','base','who',`\\bmed (?:are |is |all )*(?:managed|administered|given|supervised|organi[sz]ed|looked after) by (?:the |pt['’]s )?(pt|patient|self|family|wife|husband|daughter|son|partner|community nurse)(?: (?:via|from|using|with|out of) (?:a |the )?(${VIAS})${PACK})?`,m=>med(/^(pt|patient|self)$/i.test(m[1])?'Pt':/nurse/i.test(m[1])?'Community nurse':'Family',m[2],m[3]));
add('c','base','who',`\\b(family|wife|husband|daughter|son|partner|carer|community nurse) (?:manages?|managing|does|sorts|assists? with|helps? with|administers?|administering|organi[sz]es|supervises|looks? after|gives?)(?: all| pt['’]s| the| his| her| their| oral)* med\\b(?: management)?(?: (?:via|from|using|with) (?:a )?(${VIAS})${PACK})?`,m=>/^carer$/i.test(m[1])?[]:med(/nurse/i.test(m[1])?'Community nurse':'Family',m[2],m[3]));
add('c','base','who',`^ *(indep|self)(?: with| managing)?(?: (?:from|via|using|with|out of) (?:a |the |own )?(${VIAS})${PACK})?(?= *(?:$|[,.;\\0]| as per| per))`,m=>med('Pt',m[2],m[3]),{sec:'MED'});
add('c','base','pack',/\b(family|wife|husband|daughter|son|partner|pharmacy|community nurse) (?:packs?|fills?|packing|filling|does)(?: the| pt['’]s)? dosette box(?: weekly| fortnightly)?/i,m=>[['via','dosette box'],['pack',packer(m[1])]]);
add('c','base','who',`\\b(family|wife|husband|daughter|son|partner) (?:administers|gives|manages)(?: all)?(?: med)? (?:from|via|using|out of) (?:a |the )?(${VIAS})`,m=>med('Family',m[2]));
add('c','base','via',`\\bmed (?:are |is |taken )*(?:via|from|in|packed in|out of) (?:a |the )?(${VIAS})${PACK}`,m=>med('',m[1],m[2]).filter(x=>x[1]));
add('n','base','sup',/\b(?:has )?(?:adequate|sufficient|enough|good) (?:med )?supply(?: of med)?(?: at home)?|\b(?:med )?supply (?:is )?(?:adequate|sufficient|ok)|\bmed (?:taken|up to date)(?: as (?:prescribed|charted|per \w+))?(?: this (?:am|pm|morning))?|\b(?:nil|no) missed (?:doses|med)|\bcompliant with med\b|\bmed compliant\b/i);
add('r','base','sup',/\b(?:med )?supply(?: at home)? (?:is )?(?:running )?low\b|\brunning (?:low|out)(?: of| on)? [^.;]*|\bneeds? (?:new |more )?(?:scripts?|webster-pak)\b[^.;]*|\blow (?:med(?:ication)? )?supply|\brequested for [^.;]* supply/i);
add('r','base','took',/\b(?:pt |patient )?(?:did not take|has not taken|refused|missed)(?: (?:his|her|their|the|all|morning|evening))* (?:med(?:ication|s)*|tablets|dose)\b(?:[^.;]*?\breason: [^.;]*)?|^reason: [^.;]*/i);
add('r','med','opi',/\b(?:endone|oxynorm|oxycontin|oxycodone|targin|palexia|tapentadol|ms contin|ordine|morphine|norspan|durogesic|fentanyl|tramadol|buprenorphine|hydromorphone|jurnista|panadeine forte)\b[^.;]*?\b(?:\d+ (?:tabs?|caps?|patch\w*|ml)|(?:count|balance|left|remaining|stock):? ?\d*)\b[^.;]*/i,0,{not:/\d ?= ?\d/i});
add('r','med','opi',/\b\d+ (?:tabs?|caps?|patch(?:es)?) (?:left|remaining|remain|in (?:box|packet))\b/i);
add('r','dm','ins',/\b(?:[a-z]+ )?\d+ ?(?:units?|iu)\b[^.;]*|\binsulin\b[^.;]*/i,0,{not:/monitor/i});
add('r','med','opi',/\b(?:opioid count:? *)?[A-Z][a-z]+(?: [A-Z]{2}| Contin| patch)? ?\d+(?:\.\d+)? ?(?:mg|mcg|microg)? ?= ?\d+(?: ?(?:tabs?|caps?|patch(?:es)?|ml))?(?: left| remaining)?\b|\b(?:endone|oxynorm|oxycontin|targin|palexia(?: (?:ir|sr))?|ms contin|ordine|norspan|durogesic|tramadol)(?: \d+ ?(?:mg|mcg))? ?[=x:] ?\d+(?: ?(?:tabs?|caps?|ml|patch(?:es)?))?(?: left| remaining)?\b(?!\.?\d| ?mg)|\bopioid count (?:matches record|discrepancy)/i);
add('s','med','act',/\b(?:prompted|self-administered, observed|no adverse reaction observed|no issues identified)\b(?! coloxyl| movicol)/i);

// Falls come before mobility, so "unwitnessed fall with 4WF" is not read as a walking aid
add('n','base','fall',/\b(?:nil|no|denie[sd]|denies any)(?: recent| new| further| any)* falls?(?: (?:since|in|over|for) (?:the )?(?:last|past|previous) (?:\d+ )?(?:visit|hv|months?|weeks?|days?|year)| reported| recently| to report)*/i);
add('r','base','fall',/\b(?:\d+|two|three|several|multiple|frequent|recurrent|few) falls?\b[^.;]*|\b(?:recent |witnessed |unwitnessed |had (?:(?:a|an|1|one|another) )?(?:witnessed |unwitnessed |recent )?|sustained (?:a )?|reports? (?:a )?(?:recent )?)falls?\b[^.;]*|\bfalls? reported\b[^.;]*|\bfell\b(?! asleep)[^.;]*|\b(?:near miss|slipped|tripped)\b[^.;]*|\bdid not hit (?:his |her |their )?head\b|\b(?:nil )?head strike\b|\bvhims\b[^.;]*|\b(?:pt )?(?:un)?able to get up\b[^.;]*/i);

// Mobility
const AID=[[/sara ?st(?:e|ea)dy/i,'with Sara Stedy'],[/hoist/i,'with hoist'],[/wheel ?chair|\bw\/c\b/i,'with wheelchair'],[/4 ?ww?f|4 ?ww\b|four wheel|rollator/i,'with 4WF'],[/2 ?ww?f|2 ?ww\b|two wheel/i,'with 2WF'],[/crutch/i,'with crutches'],[/\bsps\b|single point/i,'with SPS'],[/walking stick|\bcane\b/i,'with walking stick']];
const AIDS='(?:sara ?st(?:e|ea)dy|(?:full |standing )?hoist|wheel ?chair|w\\/c|4 ?ww?f|4 ?ww|2 ?ww?f|2 ?ww|four wheel(?:ed)? (?:walker|frame)|two wheel(?:ed)? (?:walker|frame)|rollator|(?:elbow |forearm |axilla )?crutches|sps|single point stick|walking stick|cane)';
add('r','base','aid',/\b(?:fasf|puf|pick[ -]?up frame|forearm (?:support )?frame|gutter frame|(?:wheel(?:ed|ie)? )?walker|zimmer(?: frame)?|quad stick|furniture (?:walks?|mobilises|surfing)|scooter|stand(?:ing)?[ -]?aid|sit to stand machine|slide ?(?:sheet|board))\b/i);
add('r','base','aid',`\\b${AIDS}\\b[^.;]{0,24}\\b(?:indoors?|inside|short distances?)\\b[^.;]*\\b${AIDS}\\b[^.;]*`);
add('c','base','aid',`\\b(?:with |using |uses? |via )?(?:a |the |his |her |their )?(${AIDS})\\b(?: transfers?)?`,m=>[['aid',first(AID,m[1])]]);
add('c','base','aid',/\b(?:without|nil|no)(?: any| use of)?(?: walking| gait| mobility)? aids?\b|\bunaided\b/i,()=>[['aid','without aid']],{neg:1});
const LEVEL=[[/bed ?bound/i,'Bed bound'],[/(?:x ?2|two|2)/i,'Assist x 2'],[/(?:x ?1|one|1)/i,'Assist x 1'],[/superv|s\/b/i,'Supervision'],[/indep/i,'Indep']];
add('c','base','mob',/\bbed ?bound\b/i,()=>[['mob','Bed bound']]);
add('c','base','mob',/\b(?:mobilis(?:es|ing) |transfers? )?(?:with )?(?:min(?:imal)? |mod(?:erate)? )?assist(?:ance)?(?: of)? ?(?:x ?)?([12]|one|two)(?: persons?)?\b(?! ?(?:cm|mm|\/))/i,m=>[['mob',first(LEVEL,m[1])]],{not:/shower|dress|hygiene/i});
add('c','base','mob',/\b(?:mobilis(?:es|ing)|mobility|transfers?|walks|ambulat(?:es|ing))(?: is)?:? (?:with |under )?(indep\w*|supervision|standby supervision)\b/i,m=>[['mob',first(LEVEL,m[1])]]);
add('c','base','mob',/\b(?:(?:x ?)?([12]) ?x? ?(?:persons? )?assist|assist(?:ance)? x ?([12])|x ?([12]) assist)\b/i,m=>[['mob','Assist x '+(m[1]||m[2]||m[3])]],{not:/shower|dress|hygiene/i});
add('c','base','mob',/\bmobilises\b[^,.;]{0,40}?\b(indep|supervision)\b(?: x ?1)?/i,m=>[['mob',first(LEVEL,m[1])]]);
add('c','base','mob',/\b(indep)(?= (?:with|using) (?:a |the )?(?:4WF|2WF|sps|walking|crutches|elbow|wheel|\0))/i,()=>[['mob','Indep']]);
add('c','base','mob',/\b(supervision)(?: x ?1)?(?= *(?:$|[,.;\0]))/i,()=>[['mob','Supervision']],{when:/mobilis|transfer|\bmob\b|4WF|2WF|walk/i});
add('c','base','mob',/^ *(indep(?:endent(?:ly)?)?|supervision)\b(?! with (?:meal|shower|adl|med))/i,m=>[['mob',first(LEVEL,m[1])]],{sec:'MOB'});
add('c','base','mob',/\b(indep(?:endent(?:ly)?)?|supervision) (?:with )?(?:mobility|mobilising|transfers?|ambulation)\b/i,m=>[['mob',first(LEVEL,m[1])]]);

// Shower. Who helps is written the same way by the app.
const HELP=[[/hcp/i,'HCP PCA'],[/s@h/i,'S@H PCA'],[/agency/i,'Agency PCA'],[/family|wife|husband|daughter|son|partner/i,'Family'],[/nil|no one|nobody/i,'Nil assistance']];
const often=s=>/x ?2|twice/i.test(s||'')?[['shd','x2/7']]:/x ?3|three/i.test(s||'')?[['shd','x3/7']]:[];
add('c','base','sh',/\bshower(?:ing|s|ed)?(?: is)?:? (?:indep\w*|self)\b|\bindep\w* (?:with|in)(?: all| own)? (?:showers?|showering|hygiene|(?:p)?adl'?s?)\b(?: and \w+ing)?/i,()=>[['sh','Shower indep']]);
add('c','base','sh',rx(`\\b(shower(?:ing|s)?|sponge bath|hygiene)(?: is)?,? (?:with |by )?(?:assistance (?:of |from |by )?|(?:is )?assisted by |attended by |assist (?:of |by |from )?|by |done by |help from )(?:the )?((?:hcp|s@h|agency) pca|family|wife|husband|daughter|son|partner)((?: ?x ?[23](?:\\/7|\\/week| per week| a week| weekly)?| twice (?:a )?week(?:ly)?)?)(?: until (\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?))?`),m=>[['sh',/sponge/i.test(m[1])?'Sponge bath':'Shower with assistance'],['shby',first(HELP,m[2])],...(/family|wife|husb|daugh|son|partner/i.test(m[2])?[]:often(m[3])),...(/agency/i.test(m[2])&&iso(m[4])?[['omu',iso(m[4])]]:[])]);
add('c','base','sh',/\b(?:shower(?:ing|s|ed)?|hygiene)\b[^.;]*?\b(hcp|s@h|agency)(?: pca| carers?)?\b(?:,? (?:x ?)?([23]) ?(?:\/7|x? ?(?:\/|per |a )? ?(?:week|wk)(?:ly)?))?/i,m=>[['sh','Shower with assistance'],['shby',first(HELP,m[1])],...(m[2]?[['shd','x'+m[2]+'/7']]:[])],{also:1});
add('c','base','sh',/\b(hcp|s@h|agency) (?:pca|carers?)\b[^.;]*\b(?:shower\w*|hygiene)\b/i,m=>[['sh','Shower with assistance'],['shby',first(HELP,m[1])]],{also:1});
add('c','base','sh',/\b(family|wife|husband|daughter|son|partner) (?:assists?|helps?)(?: pt| him| her| them)?(?: with| in) (?:shower(?:ing|s)?|hygiene|adl'?s?)\b/i,()=>[['sh','Shower with assistance'],['shby','Family']]);
add('c','base','sh',/\brequires? (?:min(?:imal)? |mod(?:erate)? |some )?(?:assist|assistance|help) (?:with|for|in) (?:shower\w*|hygiene)(?: and \w+ing)? (?:from|by) (?:the )?(family|wife|husband|daughter|son|partner)\b/i,()=>[['sh','Shower with assistance'],['shby','Family']]);
add('c','base','sh',/\b(?:shower(?:ing|s|ed)?|hygiene)(?: and \w+ing)?,? (?:with |is )?(?:assisted |attended |assist |assistance |help |done )?(?:by |from |with )?(?:the )?(?:pca|carers?)\b[^.;]*|\b(?:pca|carers?)\b[^.;]*?\b(?:for|assists? with|helps? with|attends?|attending)(?: pt)? (?:shower\w*|hygiene|adl'?s?)\b[^.;]*/i,()=>[['sh','Shower with assistance']],{also:1});
add('s','base','sh',/\bwith (?:a )?shower (?:chair|stool)\b/i);
add('r','base','sh',/\brequires? assistance (?:with|for|in) shower\w*[^.;]*|\bpca\b[^.;]*\bshower\w*[^.;]*/i);

// Home and services
add('c','base','home',/\b(?:lives? |home |resides )(?:at home )?alone\b(?! with)|\blives (?:by (?:him|her|them)sel(?:f|ves)|indep)\b(?: in (?:a |own )?(?:\w+ )?(?:house|unit|home|flat|apartment|retirement village))?/i,()=>[['home','Home alone']]);
add('c','base','home',/\b(?:lives?|home|resides?)(?: at home| alone)? with (?:his |her |their |the |x ?\d |\d |two |three )?(wife|husband|partner|family|sons?|daughters?|parents?|mother|father|sister|brother)\b((?:(?:,| and| &) (?:his |her |their )?(?:\w+ )?(?:sons?|daughters?|children|kids|family|grandchildren|wife|husband|partner)\b)*)(?: in (?:a |own |their )?(?:\w+ ){0,2}(?:house|unit|home|flat|apartment|retirement village))?/i,m=>[['home','Home with '+(!m[2]&&/^(wife|husband|partner)$/i.test(m[1])?m[1].toLowerCase():'family')]]);
add('c','base','serv',/\b(?:no|nil)(?: official| formal| current| other)? services?(?: (?:in place|required|needed|at present))*\b/i,()=>[['serv','No official services']],{neg:1});
add('c','base','serv',/\b(?:official |formal )?services in place\b|\b(?:(?:hacc|chsp|council|cleaning|home help|hcp|s@h|support at home)(?: \w+)? services?|meals on wheels|mow|(?:level|lvl) ?[1-8] ?(?:hcp|s@h|home care package|support at home)|(?:hcp|s@h) (?:level|lvl) ?[1-8]|home care package|cleaner (?:\w+ ?){0,3}|(?:has|with|gets|receives) (?:hcp|s@h|chsp|hacc)|(?:l|level |lvl )[1-8] (?:hcp|s@h) (?:with|in))\b[^.;,]*/i,()=>[['serv','Services in place']],{also:1});
add('c','base','sw',/\b(?:sw|social work(?:er)?) (?:is )?already involved\b/i,()=>[['sw','SW already involved']]);
add('t','base','sw',/\b(?:sw|social work(?:er)?)\b[^.;]*\b(?:to be|referral|for ax|ax for)\b/i);
add('c','base','meal',/\bindep\w*(?: with| in)?(?: own)? (?:(?:meal|food) prep\w*|meals|cooking)\b|\b(?:prepares|cooks|makes|preparing) (?:own|his own|her own|their own) (?:meals|food)\b|\bcooks for (?:self|herself|himself)\b/i,()=>[['meal','Indep with meal prep']]);
add('c','base','meal',/\b(?:family|wife|husband|daughter|son|partner) (?:assists? (?:in|with)|helps? with|prepares?|preparing|cooks?|does|provides|makes)(?: all| the| pt['’]s| most)* (?:meal prep\w*|meals|cooking|food)\b(?: and (?:shopping|cleaning|housework))?|\bmeals (?:prepared|cooked|provided|made) by (?:family|wife|husband|daughter|son|partner)\b/i,()=>[['meal','Family assists in meal prep']]);

// Language
add('c','base','ncom',/\b(?:requires?|needs?|uses?) (?:an? )?interpreter\b/i,()=>[['ncom',['Requires interpreter']]]);
add('c','base','ncom',/\b(?:family|wife|husband|daughter|son|partner|sister|brother) (?:assists? (?:in|with) |helps? (?:with|to) )?(?:interpretation|interpreting|interprets|translat\w+)(?: for (?:pt|patient))?\b|\binterpreting for (?:pt|patient)\b/i,()=>[['ncom',['Family assists in interpretation']]]);
add('c','base','ncom',/\b(?:pt )?(?:can |able to )?communicates? in simple english\b/i,()=>[['ncom',['Pt can communicate in simple English']]]);
add('c','base','nlang',/\b(?:nesb|NESB)\b[ :(-]*([A-Z][a-z]+)?(?: speaking)?\)?/,m=>m[1]?[['nlang',m[1]]]:[]);
add('c','base','nlang',/(?<!NESB[ :(-]*)\b(?!English|Non|Not)([A-Z][a-z]+)[ -]speaking\b(?: only| background)?/,m=>[['nlang',m[1]]]);

// Catheter. "IDC" alone is not enough to say that there is one today.
const IDC='(?:idc|indwelling (?:urethral )?catheter|urinary catheter)',SPC='(?:spc|suprapubic catheter)';
add('c','idc','ct',`\\b(${IDC}|${SPC})\\b(?: remains| is)? (?:in situ|insitu|patent|draining(?: well| freely)?)(?:(?: and|,) (?:patent|draining(?: well| freely)?))*`,m=>[['ct',/^s/i.test(m[1])?'Suprapubic':'Indwelling urethral']]);
add('c','idc','insd',`\\b(${IDC}|${SPC}|catheter)\\b (?:was )?(?:last )?(?:inserted|changed|replaced|reinserted)(?: on)? ${DATE}(?: by (community nurse|hospital|gp))?`,m=>[...(/^s/i.test(m[1])?[['ct','Suprapubic']]:/^i/i.test(m[1])?[['ct','Indwelling urethral']]:[]),['insd',iso(m[2])],...(m[3]?[['insby','by '+(/gp/i.test(m[3])?'GP':m[3].toLowerCase())]]:[])]);
add('c','idc','nxtc',`\\b(?:next )?(?:${IDC}|${SPC}|catheter) change (?:is )?due(?: on)? ${DATE}`,m=>[['nxtc',iso(m[1])]],{plan:1});
add('c','idc','bagn',`\\b(?:next )?(?:drainage |leg |night )?bag change (?:is )?due(?: on)? ${DATE}`,m=>[['bagn',iso(m[1])]],{plan:1});
add('c','idc','bagd',`\\b(?:drainage |leg |night )?bag (?:was )?(?:last )?changed(?: on)? ${DATE}`,m=>[['bagd',iso(m[1])]]);
add('r','picc','site',/\b(?:insertion )?site\b[^.;]*/i,0,{when:/\bpicc|midline|central line|\bport\b/i});
add('r','idc','sk',/\binsertion site\b[^.;]*/i);
add('r','idc','ur',/\burine ?(?:-|:|is|output|draining|clear|cloudy)[^.;]*|\bdrained ?\d+ ?ml\b/i,0,{when:/\b(?:idc|spc|catheter)\b/i,neg:1});
add('r','idc','bal',/\bballoon \d+ ?ml\b/i);

const TUBE=/\b(?:idc|spc|catheter)\b/i;
add('c','idc','ct',`\\b(${SPC})\\b(?= (?:size|changed|site|care|\\d{2} ?fr))`,()=>[['ct','Suprapubic']]);
add('c','idc','insd',`\\b(?:last )?changed(?: on)? ${DATE}`,m=>[['insd',iso(m[1])]],{when:TUBE,not:/bag|dressing|picc/i});
add('c','idc','nxtc',`\\b(?:${IDC}|${SPC}|catheter) due(?: for| to be)?(?: changed?)?(?: on)? ${DATE}`,m=>[['nxtc',iso(m[1])]],{plan:1});
add('r','idc','bagd',/\b(?:drainage |leg |night |catheter )*bag (?:changed|emptied)\b[^.;,]*/i,0,{when:TUBE});
add('r','idc','sk',/\bsite (?:is )?(?:clean|dry|red|ooz|intact)[^.;]*/i,0,{when:TUBE,not:/picc|wound/i});
add('r','idc','ur',/\b(?:draining|drained)\b[^.;]*|\b\d+ ?mls? (?:in bag|drained)[^.;]*|\bhaematuria\b[^.;]*|\b(?:nil|no) (?:leak\w*|bypass\w*|sediment|blockage)[^.;]*|\b(?:bypassing|leaking|blocked)\b[^.;]*/i,0,{when:TUBE,neg:1});
add('r','idc','new',/\b(?:size )?\d{2} ?fr(?:ench|g)?\b/i,0,{when:TUBE});
// Wound. Kind and place are carried over, how it looks is not.
const KIND=[[/skin tear/i,'Skin tear'],[/abrasion|graze/i,'Abrasion'],[/pressure (?:injury|ulcer|area wound)|\bpi\b/i,'Pressure injury'],[/venous|\bvlu\b/i,'Venous leg ulcer'],[/arterial/i,'Arterial ulcer'],[/diabetic foot|\bdfu\b/i,'Diabetic foot ulcer'],[/surgical|incision|suture line/i,'Surgical wound'],[/burn|scald/i,'Burn'],[/malignant|fungating/i,'Malignant wound']];
const KINDS='(?:skin tear|abrasion|graze|(?:stage \\d |st\\d )?(?:pressure (?:injury|ulcer)|pi)|venous (?:leg )?ulcer|vlu|arterial ulcer|diabetic foot ulcer|dfu|surgical (?:wound|incision)|burn|scald|malignant wound|fungating wound|other wound)';
add('n','wound','inf',/\b(?:no|nil|without)(?: obvious| clinical| visible)* (?:signs?|s\/s|s&s|s and s|evidence|symptoms)(?: (?:or|and) symptoms)?(?: of)? infections?\b(?: noted| observed)?/i);
add('c','wound','loc',`\\b(?<!(?:venous|arterial|diabetic) )(?:foot|leg|toe|heel|ankle) ulcer,? (?:(?:to|on|at) )?(?:the )?${PLACE}`,m=>[['loc',place(m[1])]]);
add('c','wound','type',`\\b${PLACE.replace('(?:legs?','(?:sacral|ischial|hip|legs?')} (${KINDS})\\b(?:,? (?:stage|st|grade) ?\\d)?`,m=>[['type',first(KIND,m[2])||'Other wound'],['loc',place(m[1]).replace(/^sacral$/i,'sacrum')]],{stage:1,key2:1});
add('c','wound','type',`\\b(${KINDS})\\b(?:,?(?: (?:to|on|at|of|over))?(?: the| pt['’]s)? ${PLACE})?`,m=>[['type',first(KIND,m[1])||'Other wound'],...(m[2]?[['loc',place(m[2])]]:[])],{stage:1});
add('c','wound','loc',`\\b(?:wounds?|ulcers?)\\b,?:?(?: (?:to|on|at|of|over))?(?: the| pt['’]s)? ${PLACE}`,m=>[['loc',place(m[1])]]);
add('c','wound','loc',`\\b${PLACE} (?:wound|ulcer)\\b`,m=>[['loc',place(m[1])]]);
add('r','wound','size',/\b(?:size |measur(?:es|ing) |approx\.? )*(?:l ?)?\d+(?:\.\d+)? ?(?:cm|mm)? ?(?:\(?[lwd]\)? ?)?(?:x|×) ?(?:w ?)?\d+(?:\.\d+)? ?(?:cm|mm)?(?: ?(?:x|×) ?(?:d ?)?\d+(?:\.\d+)? ?(?:cm|mm)?)?(?: ?(?:cm|mm))?/i,0,{when:/\d ?(?:cm|mm)\b/i});
add('r','wound','tissue',/\bwound (?:bed|base)\b[^.,;]*|\b(?:bed|base):? (?:is )?(?:\d+ ?%|clean|pink|red|slough\w*|granulat\w*|necrotic)[^.,;]*|\b\d+ ?% (?:slough|granulat\w+|necro\w+|epithelial\w+)[^.,;]*|\b(?:granulating|sloughy|necrotic|epithelialising)\b[^.,;]*/i);
add('r','wound','exudate',/\b(?:nil|no|min(?:imal)?|low|scant|small|mod(?:erate)?|high|heavy|large)(?: amounts?(?: of)?)?(?: (?:haemo)?serous| haemoserous| sanguineous| purulent)? (?:exudate|ooze|oozing|discharge|strike ?-?through)\b(?: ?\([^)]*\))?|\bexudate:? [^.,;]*/i,0,{neg:1});
add('r','wound','odour',/\b(?:nil|no|mild|strong|offensive) (?:malodour|odour)\b/i,0,{neg:1,not:/urine/i});
add('r','wound','edge',/\b(?:wound )?edges? [^.;]*/i);
add('r','wound','peri',/\b(?:peri-?wound|surrounding skin|skin surrounding)\b[^.;]*|\bmacerat\w+\b[^.,;]*/i);
add('r','wound','inf',/\bsigns? of infection\b[^.;]*|\bspreading erythema\b[^.;]*/i,0,{not:/monitor|educat|re:? signs/i});
add('r','wound','prog',/\b(?:wound (?:is |looks |appears )?)(?:improving|improved|smaller|larger|clean|healing(?: well)?|static|deteriorating|unchanged)\b|\bfirst wound assessment\b/i);
add('r','wound','pain',/\bpain \d{1,2} ?\/ ?10 (?:at|during|on) (?:dressing|dx) change\b/i);
add('r','wound','cl',/\b(?:cleansed?|cleaned|irrigated|soaked)(?: with| using)? [^.;]*/i);
add('r','wound','tissue',/\b(?:pink|red|yellow|black|dry|moist|clean|healthy)(?:,? (?:and )?(?:pink|red|yellow|black|dry|moist|clean|healthy))* (?:wound )?(?:base|bed)\b|\b\d+ ?% ?(?:gran|sl|nec|epi|pink|red|yellow|black)[^.,;]*|\b(?:nil|no|some|minimal) slough\b|\bscab(?:bed)?\b[^.,;]*|\b(?:eschar|slough)\b[^.,;]*|\b(?:steri ?-?strips?|staples|sutures|clips)\b[^.,;]*/i,0,{neg:1,not:/remove|r\/o|review/i});
add('r','wound','prim',/\b(?:aquacel|mepilex|mepitel|allevyn|comfeel|duoderm|opsite|tegaderm|betadine|jelonet|bactigras|melolin|kaltostat|iodosorb|inadine|flaminal|primapore|cutiplast|zetuvit|biatain|intrasite|solosite|silvercel|acticoat|adaptic|atrauman|urgo\w*|kerlix|hydrogel|alginate|hydrocolloid|(?:silicone )?foam)\b[^.;]*/i,0,{not:/picc|allerg/i});
add('r','wound','secm',/\b(?:tubigrip|hypafix|fixomull|crepe|combine|tubifast|tubular bandage)\b[^.;]*/i);
add('r','wound','comp',/\b(?:teds?|compression) ?(?:stockings?|bandag\w+)?\b[^.;]*/i,0,{neg:1});
add('r','wound','prim',/\bprimary(?: dressing| dx)?:? [^.;]*|\b(?:re-?)?dressed(?: with| using)? [^.;]*|\bcovered with [^.;]*|\bappl(?:y|ied) [^.;]*/i,0,{not:/barrier|moisturis|sorbolene|cream/i});
add('r','wound','secm',/\bsecondary(?: dressing| dx)?:? [^.;]*|\bsecured(?: ?\/ ?covered)? with [^.;]*|\bcovered with [^.;]*|\bnil secondary dressing required\b/i);
add('r','wound','comp',/\bcompression [^.;]*/i);
add('s','wound','tech',/\b(?:hand hygiene performed|aseptic non-touch technique|antt|old dressing removed intact|barrier film to surrounding skin|wound photo taken(?: with consent)?|tolerated well|wound present|(?:old )?dressings?(?: and bungs?)? (?:removed|taken down|(?:remains? )?intact|c\/d\/i|attended|renewed)(?: on arrival| to wound)?|(?:dressing|dx) (?:changed|attended)(?: using antt)?)\b/i);

// Pain: always asked again. The place is shown with the old score.
add('n','base','pain',/\b(?:denie[sd]|nil|no|without)(?: any| current| other)?(?: reports| complaints? of)? (?:pain or discomfort|pain)|\bpain ?[-:]? ?(?:free\b|nil\b|0 ?\/ ?10)|\b(?:denie[sd]|nil|no)(?: any)?(?: c\/o| complaints? of)? pain\b(?! (?:relief|med|at rest|at night|at \d|on|when|in |killer))(?: at present| currently| today| at (?:this )?time(?: of visit)?)*/i,0,{not:/chest/i});
add('r','base','cp',/\bchest pain\b[^.;]*/i,0,{neg:0});
add('r','base','pain',`\\b(?:reports?|c\\/o|ongoing|increased|some|mild|moderate|severe|chronic|sharp|dull|neuropathic)?(?: (?:ongoing|increased|some|mild|moderate|severe|chronic|sharp|dull|nerve|neuropathic|a|little))* ?(?:${PLACE} )?\\b(?:pain|ache|aching|sore(?:ness)?|discomfort)\\b(?! relief)[^.;]*`,0,{not:/monitor/i});
add('r','base','pain',/\b\d{1,2} ?\/ ?10\b(?: (?:at rest|when mobilising|on movement))?/i);

// Readings
const NUM='(\\d+(?:\\.\\d+)?)';
add('r','base','pbl',/\b(?:pbp|postural bp|(?:lying|standing) bp)\b[^.;]*|\bstanding \d{2,3}\/\d{2,3}[^.;]*|\b(?:nil dizziness|dizzy) on standing\b/i);
add('r','base','bp',/\bbp:? ?\d{2,3} ?\/ ?\d{2,3}(?: ?mmhg)?/i);
add('r','base','bp',/\b(?:obs|vitals?)\b[^a-z]*\d{2,3}\/\d{2,3}\b[^.;]*(?:\.\d[^.;]*)*/i);
add('r','base','bgl',/\b(?:BGL|hba1c)\b[^;]*\d[^;]*|\b(?:nil|no|had) hypos?\b[^.;]*/i,0,{neg:1,not:/chart|monitor/i});
add('r','base','hr',/\b(?:hr|pulse|heart rate):? ?\d{2,3}(?: ?bpm)?(?:,? reg(?:ular)?| ,?irr(?:eg(?:ular)?)?)?\b|\bhr (?:irr\w*|reg\w*)\b/i);
add('r','base','rr',/\b(?:rr|resp(?:iratory)? rate):? ?\d{1,2}(?: ?\/ ?min)?/i);
add('r','base','spo2',/\b(?:spo2|sats?|o2 sats?|sao2):? ?\d{2,3} ?%?(?:(?: on)? (?:ra|room air|o2|\d(?:\.\d)? ?l(?:\/min)?(?: ?o2)?(?: via np)?))?/i);
add('r','base','temp',/(?:\bt(?:emp(?:erature)?)?:? ?|\bafebrile,? ?)3\d(?:\.\d)? ?(?:°? ?c)?\b|\bafebrile\b|\bfebrile\b|\bfevers?\b[^.;]*/i);
add('r','base','bgl',/\b(?:repeat )?(?:bgls?|bsl):? ?\d+(?:\.\d+)?(?: ?mmol\/l)?(?: ?\((?:fasting|before meal|after meal|random)\)| (?:fasting|pre[ -]?(?:meal|breakfast|lunch|dinner)|post[ -]?(?:meal|breakfast)|before (?:meal|breakfast|lunch|dinner)|after \w+|random))?/i);
add('r','base','wt',/\b(?:wt|weigh(?:t|s|ed)):? ?\d+(?:\.\d+)? ?kgs?\b(?: ?\([^)]*\))?|\b\d{2,3}(?:\.\d+)? ?kgs?\b(?:,? (?:stable|up|down|unchanged|loss|gain)\b[^.;]*)?/i);
add('s','base','temp',/\b(?:obs|vital signs|vitals)(?: (?:stable|wnl|within normal limits|taken|attended|btf|between the flags))*\b(?! to be)/i);

// Heart and breathing
add('n','base','temp',/\b(?:nil|no|denie[sd])(?: any| recent)? (?:fevers?|temps?|rigors?|chills)(?:(?: or| and|,|\/)+ ?(?:fevers?|rigors?|chills))*\b/i);
add('n','base','sob',/\b(?:nil|no) increased (?:wob|work of breathing)\b|\bchest (?:is )?clear\b|\bbreathing (?:is )?(?:normal\w*|well|comfortably|ok)\b|\b(?:nil|no) (?:dizziness|lightheadedness|palpitations|resp(?:iratory)? (?:issues|distress))(?: on standing)?\b|\beupnoeic\b|\bspeaking in full sentences\b/i);
add('n','base','cvn',/\bnil issues(?: noted| reported)?\b/i);
add('n','base','sob',/\b(?:nil|no|denie[sd]|denies any)(?: c\/o)? (?:sob(?:oe)?|shortness of breath|dyspnoea|chest pain|oedema|cough)(?:(?:,| or| and| &|\/)+ ?(?:nil )?(?:sob(?:oe)?|chest pain|cp|oedema|cough|dizziness|palpitations))*\b(?: at rest)?(?! on)/i);
add('r','base','sob',/\b(?:mild |moderate |severe )?(?:sob(?:oe)?|short(?:ness)? of breath|dyspnoea)\b[^.;]*/i,0,{not:/monitor/i});
add('r','base','oed',/\b(?:mild |moderate |severe |slight |pitting |peripheral |bilateral |ankle |leg |pedal |lower limb |both )*(?:oedema|oedematous|swelling|swollen)\b[^.;]*/i,0,{not:/monitor/i});
add('r','base','cough',/\b(?:dry |productive |ongoing )*cough\b[^.;]*/i);

// Bowels, bladder, intake
add('c','base','con',/\bconx ?2\b|\bcontinen(?:t|ce)(?: ?x ?2| of urine and faeces| of bladder and bowels?)?\b(?! (?:issues|aids?|pads?|products?))/i,()=>[['con','Conx 2']]);
add('c','base','con',/\b(?:doubly incontinent|incont(?:inent)?(?: ?x ?2| of (?:urine and faeces|bladder and bowels?)))\b/i,()=>[['con','Incontinent x 2']]);
add('c','base','con',/\b(?:incont(?:inent)? of urine|urinary incontinence|urine incontinence)\b/i,()=>[['con','Incontinent of urine']]);
add('c','base','con',/\b(?:incont(?:inent)? of (?:faeces|bowels?)|faecal incontinence)\b/i,()=>[['con','Incontinent of faeces']]);
add('c','base','con',/\b(?:doubly )?incontinent\b(?! of)/i,()=>[],{});
add('c','base','padby',/\b(?:pads? )?changed by (family|wife|husband|daughter|son|pca)\b/i,m=>[['padby',/pca/i.test(m[1])?'PCA assists in pad change':'Family assists in pad change']],{when:/\bpads?\b/i});
const PADS=[[/pull/i,'Pull up pads'],[/insert/i,'Insert pads'],[/wrap/i,'Wrap around pads']];
add('c','base','pads',/\b(?:uses? |wears? )?(pull[ -]?ups?|insert|wrap[ -]?around)(?: pads?)?\b(?: (?:and|,) (?:pull[ -]?ups?|insert|wrap[ -]?around)(?: pads?)?)*/i,m=>[['pads',PADS.filter(([r])=>r.test(m[0])).map(x=>x[1])]],{when:/pad|pull[ -]?up/i});
add('r','base','pads',/\b(?:wears?|uses?|using|wearing|in) (?:continence |incontinence )?pads?\b(?: (?:at night|overnight|day and night))?/i);
add('c','base','padby',/\bchanges pads indep\w*\b/i,()=>[['padby','Changes pads indep']]);
add('c','base','padby',/\b(family|wife|husband|daughter|son|pca) (?:assists? (?:in|with)|does) pad changes?\b/i,m=>[['padby',/pca/i.test(m[1])?'PCA assists in pad change':'Family assists in pad change']]);
add('n','base','nv',/\b(?:nil|no|denie[sd])(?: any)? (?:n\/?v|n&v|nausea|vomiting)(?:(?: or| and|\/|,)+ ?(?:nausea|vomiting))*\b/i);
add('r','base','nv',/\b(?:nausea|nauseous|vomit(?:ing|ed))\b[^.;]*/i,0,{not:/monitor|reason/i});
add('n','base','bow',/\b(?:bowels?|bo)(?: (?:are|is|open(?:ed|ing)?))*(?: (?:regular(?:ly)?|daily|normal(?:ly)?|well|today|yesterday))+\b|\bbnad?\b|\bregular bowels?\b|\b(?:bowels?|bo|last (?:bo|bm|bowel motion))(?: (?:are|is|last|open(?:ed|ing)?|motion|x ?\d|on))*:? (?:regular(?:ly)?|daily|normal(?:ly)?|well|(?:last )?today|this (?:am|morning)|yesterday|last night)(?: with aperients)?(?:,? type [34])?\b|\babdo(?:men)? (?:is )?soft(?:(?:,| and)? ?(?:and )?non[ -]?(?:tender|distended))*/i);
add('r','base','bow',/\bbno\b[^.;]*|\bbowels?(?: have| has)? not (?:been )?open\w*[^.;]*|\bhas not opened bowels[^.;]*|\b(?:movicol|coloxyl|lactulose|senna|aperients?|enema|microlax|dulcolax)\b[^.;]*|\babdo\w*\b[^.;]*distended[^.;]*|\b(?:constipat\w+|diarrhoea|loose stools?|type [1-7]\b)[^.;]*|\bprompted (?:coloxyl|movicol)[^.;]*|\bbowels?\b[^.;]*/i,0,{not:/monitor/i,neg:0});
add('n','base','app',/\bgood appetite\b|\bappetite (?:is )?(?:good|normal)\b|\b(?:eating|eats)(?: and drink(?:ing|s))? (?:well|normally|ok|as usual)\b|\b(?:good|adequate|normal) (?:oral |fluid |diet and fluid |dietary )*intake\b|\btolerating (?:diet|food)(?: and fluids?)?\b|\bappetite (?:improving|ok|fine|back to normal)\b|\be\+d well\b/i);
add('r','base','app',/\b(?:poor|fair|reduced|low|decreased) (?:appetite|oral intake)\b[^.;]*|\bappetite (?:is )?(?:poor|fair|reduced|low)\b[^.;]*|\b(?:taking|nil) oral nutrition supplements\b[^.;]*|\b(?:sustagen|fortisip|ensure|resource|supplement drinks?)\b[^.;]*|\b(?:eating|drinking) (?:poorly|less|little|small amounts?)\b[^.;]*|\bnot eating\b[^.;]*|\bloss of appetite\b[^.;]*/i,0,{neg:1});
add('n','base','uri',/\b(?:nil|no|denie[sd])(?: any)? (?:urinary (?:symptoms|issues|concerns)|dysuria)\b|\bpassing urine(?: (?:well|normally|freely|regularly|without (?:issues?|difficulty|concerns?|problems?)|with (?:nil|no) \w+))+|\b(?:nil|no) (?:issues?|problems?|difficulty|concerns?) (?:with )?passing urine\b/i);
add('r','base','uri',/\b(?:dysuria|frequen(?:t urination|cy)|burning (?:sensation )?on urination|offensive urine odour|visible blood in urine|haematuria|nocturia)\b[^.;]*|\bfwt\b[^.;]*|\burine mcs\b[^.;]*/i,0,{not:/monitor/i});

// State of mind, sleep, skin
add('n','base','cns',/\b(?:pt |patient )?(?:is )?(?:a ?[+&] ?o ?(?:x ?)?[34]?|alert(?: and| &|,)? ?(?:orient(?:at)?ed)?(?: x ?[34]| to (?:time|place|person)[^.;]*)?|gcs 15|engage[ds](?: well)?(?: in conversation| in ax| with rn)?|settled|bright|in good spirits|orient(?:at)?ed(?: x ?[34]| to time, place(?:,| and) person)?|(?:pleasant|calm|cooperative|chatty|cheerful|happy|well presented)(?:(?:,| and)+ ?(?:pleasant|calm|cooperative|chatty|cheerful|happy|engaging))*|(?:good|stable|euthymic) mood|mood (?:is |appears )?(?:good|stable|ok|bright|euthymic|fine)|cognition intact|(?:nil|no) confusion)(?!\w)/i);
add('r','base','cns',/\b(?:(?:mildly |more |increasingly |intermittently |at times )?confus(?:ed|ion)|(?:known )?dementia|alzheimer\w*|cognitive(?:ly)? (?:impair\w*|decline)|delirium|drows[yi]\w*|low(?: in)? mood|anxi(?:ous|ety)|agitated|disorientat\w+|forgetful|teary)\b[^.;]*/i,0,{not:/monitor/i});
add('n','base','sleep',/\b(?:sleeps?|sleeping|slept)(?: is| was)? (?:well|ok(?:ay)?|good|fine|soundly|through)(?: (?:overnight|at night|last night|the night))*\b/i);
add('r','base','sleep',/\bpoor sleep\b[^.;]*|\b(?:broken|disturbed|interrupted) sleep\b[^.;]*|\b(?:difficulty|trouble) sleeping\b[^.;]*|\binsomnia\b[^.;]*|\b(?:not sleeping|sle(?:eps?|eping|pt) (?:poorly|badly))\b[^.;]*/i,0,{neg:1});
add('n','base','skin',/\bd\+i\b|\bskin (?:is )?(?:intact|dry and intact|d&i)\b|\bpressure areas? intact\b|\bpac? intact\b|\b(?:nil|no) (?:new )?(?:pressure (?:areas?|injur(?:y|ies))|skin (?:issues|concerns|breakdown))(?: noted)?\b|\bskin (?:condition )?(?:good|warm and dry|in good condition)\b/i);
add('r','base','skin',/\b(?:dry|fragile|itchy|red|broken) skin\b[^.;]*|\bbruis(?:ing|e[ds]?)\b[^.;]*/i);

// Kidney, line, stoma: only what names them for certain
add('c','renal','acc',/\b(av fistula|avf|av graft|avg)\b(?:,? (?:to |in )?(?:the )?(l|r|left|right) (?:upper |lower |fore)?arm)?/i,m=>[['acc',/f/i.test(m[1].replace(/av/i,''))?'AV fistula':'AV graft'],...(m[2]?[['side','to '+(/^l/i.test(m[2])?'L':'R')+' arm']]:[])]);
add('c','renal','type',/\b(haemodialysis|peritoneal dialysis|hd(?= (?:mon|tue|wed|x|\d)))\b(?: ((?:mon|tues?|wed|thur?s?|fri|sat|sun)[a-z]*(?:[/, ]+(?:mon|tues?|wed|thur?s?|fri|sat|sun)[a-z]*)*))?/i,m=>[['type',/perit/i.test(m[1])?'Peritoneal dialysis':'Haemodialysis'],...(m[2]?[['days',m[2].trim()]]:[])]);
add('c','renal','dry',`\\b(?:dry|target) weight:? ?${NUM} ?kg`,m=>[['dry',m[1]]],{early:1});
add('c','renal','fluid',/\bfluid restriction:? (?:of )?(\d+(?:\.\d+)? ?(?:ml|l)(?: ?\/ ?(?:day|24h(?:rs?)?))?)/i,m=>[['fluid',m[1]]],{when:/dialysis|haemodialysis|\bhd\b/i});
add('r','renal','thr',/\b(?:thrill|bruit)\b[^.;]*/i);
add('c','picc','type',/\b(picc(?: line)?|midline)\b(?:,? (?:in situ )?(?:to |in )?(?:the )?(l|r|left|right) (?:upper )?arm| in situ)/i,m=>[['type',/mid/i.test(m[1])?'Midline':'PICC line'],...(m[2]?[['side','to '+(/^l/i.test(m[2])?'L':'R')+' arm']]:[])]);
add('r','picc','ext',/\bexternal length\b[^.;]*/i);
add('r','picc','fl',/\bflushed\b[^.;]*|\b(?:nil )?blood return\b[^.;]*/i);
add('c','stoma','type',/\b(ileostomy|colostomy|urostomy)\b/i,m=>[['type',m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()]]);
add('r','stoma','col',/\bstoma (?:is )?(?:pink|red|pale|dusky|black|healthy)[^.;]*/i);
add('r','stoma','outp',/\boutput (?:is )?(?:formed|soft|loose|watery)[^.;]*/i);

// Plan
const DAY=[[/^mon/i,'Mon'],[/^tue/i,'Tue'],[/^wed/i,'Wed'],[/^thu/i,'Thu'],[/^fri/i,'Fri'],[/^sat/i,'Sat'],[/^sun/i,'Sun']];
add('r','base','wk',/\b(?:weekly )?weigh(?:t|s|ing)?\b[^.;]*\b(?:unable|cannot|can't|not able|declin\w+|refus\w+|ceased|not required)\b[^.;]*|\b(?:unable|cannot|not able|declin\w+) (?:to )?(?:be )?(?:weigh|weekly weigh)\w*[^.;]*/i,0,{plan:1,neg:1});
add('c','base','wk',/\bweekly weigh(?:t|s|ing)?(?: on)?(?: (mon|tue|wed|thu|fri|sat|sun)[a-z]*)?(?: on (?:the )?(service|own|pt['’]s) scales?)?/i,m=>[['wk',/own|pt/i.test(m[2]||'')?'own scale':'Service scale'],...(m[1]?[['wday',first(DAY,m[1])]]:[])],{plan:1,also:1});
const MONS=[['all obs',/\ball obs\b/],['PBP',/\bpbp\b|\bpostural bp\b/],['BP',/\bbp\b/],['HR',/\bhr\b/],['RR',/\brr\b/],['SpO2',/\bspo2\b|\bsats\b/],['temp',/\btemp(?:erature)?\b/],['BGL',/\bbgls?\b|\bbsl\b/],['weight',/\bweight\b|\bwt\b/],['resp symptoms',/\bresp(?:iratory)? symptoms\b/],['SOBOE',/\bsoboe\b/],['oedema',/\boedema\b/],['appetite',/\bappetite\b/],['nausea',/\bnausea\b/],['vomiting',/\bvomiting\b/],['fluid intake',/\bfluid intake\b/],['bowels',/\bbowels?\b/],['incontinence',/\bincontinence\b/],['urine output',/\burine output\b/],['urinary symptoms',/\burinary symptoms\b/],['pain',/\bpain\b/],['cog',/\bcog(?:nition)?\b/],['mood',/\bmood\b/],['sleep',/\bsleep\b/],['sedation',/\bsedation\b/],['signs of infection',/\b(?:signs? of|s\/s of)? ?infection\b/],['wound',/\bwounds?\b/],['skin integrity',/\bskin integrity\b/],['mobility',/\bmobility\b/],['falls',/\bfalls?\b/],['med compliance',/\bmed(?:ication)? compliance\b/],['side effects',/\bside effects\b/],['carer stress',/\bcarer stress\b/]];
// The whole line is read at once; words that are not on the list stay behind and are shown as not understood.
const monitor=s=>{const m=/\b(?:continue to )?monitor(?:ing)?(?: for)?:? (.+)$/i.exec(s);if(!m)return null;let rest=m[1].toLowerCase();const v=[];for(const[n,r]of MONS)if(r.test(rest)){v.push(n);rest=rest.replace(r,' ')}return{v,rest:s.slice(0,m.index)+' '+rest}};

// Sentences that leave something for a later visit
const LATER=/\bnext visit\b|\btomorrow\b|\bto be (?:taken|collected|done|provided|sent|completed|changed|reviewed|confirmed|attended|referred|arranged|ax|assessed|removed|followed)\b|\b(?:dx|dressing)(?: change)?(?: is)? due\b|\bdue\b|\bnext (?:dressing|dx|change|hv|wound)\b|\bref(?:erred|erral)? (?:to|sent|made)\b|\bto (?:review|call|contact|chase|attend|follow|check|organi[sz]e|arrange|book|discuss|bring|order|collect|provide|see|come)\b|\bneeds? to\b|\bremind(?:er)?\b|\br\/o\b|\bstaples? out\b|\bcontinue (?:with |to |current |same |daily |visits?)|\bfollow[ -]?up\b|\bf\/u\b|\bplease\b|\bfor (?:review|r\/w)\b|\b(?:requires?|needs?) (?:pac )?referral\b|\bappt\b|\bappointment\b|\brequest visit\b|\bdischarge (?:today|on|planned)\b|\bif\b|\bplan(?:ned)? (?:to|for)\b|\bawait(?:ing)?\b/i;
const TAUGHT=/\beducation given\b|\beducated\b|\bverbalised understanding\b/i;
const DONE=/\bdiscussed with\b|\bblood taken\b|\bunable to obtain blood\b|\b(?:urine|stool) sample collected\b|\becg attended\b|\bhandover (?:to|given)\b|\bcontacted\b|\bnotified\b|\binformed\b|\b(?:tl|cc|gp|cnc) aware\b|\b(?:spoke|liaised) (?:to|with)\b|\bbloods? (?:taken|collected|attended)\b|\bdelivered to pathology\b|\bbladder scan\b|\bpost-void\b/i;
// Words that make a fact doubtful: no longer true, not yet true, or about someone else
const DOUBT=/\b(?:removed|ceased|stopped|discontinued|previous(?:ly)?|prior|used to|was using|history|hx|(?<!years? |yrs? )old|former|unless|if|may|might|consider(?:ing)?|trial(?:ling)?|awaiting|planned|not?|nil|never|without|denie[sd]|declin\w+|refus\w+|healed|resolved|instead of|until last|no longer|unable|\?)(?![\w/])/i;
const OTHER=rx('\\b(?:wife|husband|son|daughter|partner|mother|father|carer|family)\\b(?:[’\']s)? (?:is |also |who |has |uses? |with |mobilis|walks?|requires?|had )');

const KINW=/\b(?:wife|husband|son|daughter|partner|mother|father|carer|family|neighbour)\b(?! (?:reports?|states?))/i;
const HEADS=[[/^(?:cns|neuro(?:logical)?|cognition|mental state|pain|sleep|mood|psych)$/,'CNS'],[/^(?:cvs ?\/ ?resp|resp ?\/ ?cvs|cvs|resp|cardio|cvs\/respiratory|respiratory|cardiovascular|cv|obs|observations|vitals?|vital signs)$/,'CVS'],[/^(?:git ?\/ ?renal|git|renal|gu|git ?\/ ?gu|nutrition|bowels?|elimination|continence|gi|diet|urinary|bladder|git and renal|food and fluids?)$/,'GIT'],[/^(?:med|meds|medications?)$/,'MED'],[/^(?:mob|mobility|falls)$/,'MOB'],[/^(?:skin|skin integrity|wound care|hygiene|adls?|integ|integument|integumentary|pressure care|personal care|wounds?)$/,'SKIN'],[/^(?:catheter|idc|spc)$/,'CATHETER'],[/^(?:diabetes|stoma|dialysis|line|tests|d\/c handover)$/,'X'],[/^(?:social|home|psychosocial|services|social situation|supports?)$/,'SOCIAL'],[/^(?:path|pathology)$/,'PATH'],[/^(?:plan|p|plan of care|actions?|follow up|handover|next visit)$/,'PLAN']];
const headOf=s=>first(HEADS.map(([r,h])=>[r,h]),s.trim().toLowerCase());
// Where a sentence belongs when its line has no heading. First match wins.
const TOPIC=[['PLAN',/^(?:plan|monitor)\b/i],['SKIN',/\b(?:wound|ulcer|dressing|dressed|vac|canister|foam|podiatry|skin|shower\w*|hygiene|pressure|tear|stap?les?|sutures?|bruis\w*|rash|moisturis\w*|cream|mattress|toenails?)\b/i],['GIT/RENAL',/\b(?:bowels?|urin\w*|idc|spc|catheter|appetite|eat\w*|diet\w*|meals?|drink\w*|fluids?|weight|kgs?|nausea|vomit\w*|abdo\w*|stoma|pads?|continen\w*|incontinen\w*|bgl|diabet\w*|hypos?|hba1c|insulin|uti|dialysis|swallow\w*|thicken\w*|aperients?)\b/i],['CVS/RESP',/\b(?:bp|sbp|hr|af|heart|cardiac|chest|resp\w*|breath\w*|sob\w*|copd|asthma|oxygen|spo2|ventolin|puffer|inhaler|cough|oedema|legs? swell\w*|smok\w*|cigarettes?|vap\w*|pacemaker|dvt|teds?|apixaban|warfarin|rivaroxaban|aspirin|anticoagul\w*|dizz\w*|fever\w*|calves)\b/i],['MED',/\b(?:med|dose|doses|scripts?|webster-pak|mar|chart|pharmacy|antibiotics?|allerg\w*|mg|tabs?|clexane|endone|targin|prn)\b/i],['CNS',/\b(?:pain|sleep\w*|mood|anxi\w*|depress\w*|confus\w*|dementia|memory|cognit\w*|alert|orient\w*|psych\w*|hallucinat\w*|suicid\w*|self-? ?harm|stroke|cva|seizures?|parkinson\w*|tired|hearing|vision|speech|bipolar|interpreter|affect|schizo\w*|alcohol)\b/i],['MOB',/\b(?:mobilis\w*|mobility|transfers?|falls?|physio\w*|gait|balance|4WF|2WF|walk\w*|stairs|steps|chair|exercises?|tkr|thr)\b/i],['PATH',/\b(?:bloods?|pathology|swab|specimen|inr|fbe|uec)\b/i],['SOCIAL',/\b(?:lives?|home|wife|husband|son|daughter|partner|family|carer|services?|hcp|s@h|chsp|hacc|ndis|mac|respite|clean\w*|shopping|neighbours?|friends?|dog|cat|bills?|pension|grandchildren)\b/i]];
const SECH={CNS:'CNS',CVS:'CVS/RESP',GIT:'GIT/RENAL',CATHETER:'GIT/RENAL',MED:'MED',MOB:'MOB',SKIN:'SKIN',SOCIAL:'SOCIAL',PATH:'PATH',PLAN:'PLAN'};
// Shown at the top whatever else the page makes of the sentence.
const RISK=/\bself-? ?harm\w*|\bsuicid\w*|\boverdose\w*|\baggress\w*|\bviolen\w*|\babus\w*|\bneglect\b|\bhallucinat\w*|\bpsychotic\b|\bparanoi\w*|\bdelusion\w*|\babscond\w*|\bwandering\b|\ballerg\w*|\banaphyla\w*|\b(?:nfr|dnr|acd|not for (?:resus\w*|cpr|transfer|hospital\w*))\b|\bgoals? of care\b|\bs?bp ?(?:<|>|less|below|under|above|over|greater)|(?:<|>) ?\d|\bescalat\w*|\bcall 000\b|\bif (?:pt |patient )?[^.;]*\b(?:symptomatic|unwell|worse\w*|febrile|deteriorat\w*|block\w*|bleed\w*|chest pain|sob)|\d ?l(?:itres?)? ?(?:\/ ?(?:day|24h\w*) )?(?:fr|fluid restrict\w*)\b|\bfluid restrict\w*|\bchok\w*|\baspirat\w*|\bthicken\w*|\b(?:pr )?bleed\w*|\bhaemorrhag\w*|\b(?:mrsa|esbl|vre|cpe|c\.? ?diff)\b|\bnil by mouth\b|\bsafety (?:risk|concern)\w*|\bnot to (?:visit|enter)\b/i;
const NORISK=/\b(?:nil|no) (?:known )?(?:drug )?allerg\w*|\bnkda\b/i;
// How the patient was at that visit. Such a sentence is shown but is not offered to keep.
const THATDAY=/\b(?:denie[sd]|denying|reports?|reported|stat(?:es|ed)|today|now|at present|this (?:am|morning|pm|afternoon)|overnight|last night|yesterday|appear(?:s|ed)|look(?:s|ed)|feel(?:s|ing)?|felt|observed|noted|asymptomatic|well controlled|appetite|sob\w*|pain\w*|slept|sleep\w*|nil|no (?:signs?|new|evidence|obvious|issues?|concerns?|symptoms?|increased|change)|tolerat\w+|attended|applied|checked|changed|removed|given|commenced|encouraged|advised|educated|discussed|completed|performed|assessed|repositioned|left open)\b|\d{2,3}\/\d{2,3}|\d ?%|\b\d\d\.\d\b/i;
// A sentence no rule could read may still speak against a usual answer ("2 falls last month"). It is put beside that question, and the usual answer goes.
const AGAINST=[['fall',/\bfalls?\b|\bfell\b|\bfallen\b/i],['pain',/\bpain\w*|\bache\w*|\bsore\b|\bcramps?\b|\bheadaches?\b/i],['sleep',/\bsleep\w*|\binsomnia\b|\bbad night\b|\bawake\b/i],['app',/\bappetite\b|\beating\b|\b(?:oral|diet\w*) intake\b|\bmeals? a day\b|\bweight loss\b/i],['bow',/\bbowels?\b|\bbo\b|\bstools?\b|\blaxatives?\b/i],['uri',/\buti\b|\burin(?:e|ary)\b(?! incont)|\bvoid\w*/i],['cns',/\bconfus\w*|\bdementia\b|\bforget\w*|\bmemory\b|\bhallucinat\w*|\bcognit\w*|\bflat affect\b|\b(?:dys|a)phasia\b|\bdrows\w*|\bteary\b|\banxi\w*|\bdepress\w*|\bsuicid\w*|\bself-? ?harm\w*/i],['skin',/\brash\b|\bskin tear\b|\bbroken skin\b|\bexcoriat\w*|\bbruis\w*/i],['sob',/\bcopd\b|\bsob\w*|\bbreathless\w*|\bhome oxygen\b|\bo2 (?:at|via|con)/i],['oed',/\boedema\b|\bswollen\b|\bcellulitis\b/i],['nv',/\bnause\w*|\bvomit\w*/i],['cough',/\bcough\w*/i]];
const FINDING=/^(?:base\.(?!wk|aid|sh|serv|pads|who|home)|wound\d?\.(?!type)|idc\.(?!bagd|new)|med\.|dm\.|picc\.|stoma\.|renal\.)/;
// Words with no finding of their own. Anything else left in a sentence is reported. "nil", "no" and "not" are deliberately missing.
const SMALL=new Set("a an the and or with to of for on in at is are was were has have had his her hers him she he they their them it its this that be been as by from via pt pt's pts patient patient's client also still well now currently remains remain remained continues continue noted reported reports report states stated observed appears during today visit home since last usual usually overall same as per stable rn hv usage uses using use used mobilises mobilising mobilise mobilizes mobile walks walking ambulating mobility transfers wound wounds dx dressing dressings skin pad pads change changes changed cm mm kg assessed ax review reviewed r/w done attended completed site area areas good daily able ok fine nicely arrival approx approximately about around very bit own self all any some over after before this morning am pm last night yesterday day days times time full short long distances distance outdoors indoors outside inside house main then so too just both each every prn taken taking given due reviewed having had gets get does do did up down out into but since per via x x1 x2 regularly usually sometimes occasionally currently care cares rn's nurse nurses nursing visited planned scheduled".split(' '));
const words=s=>s.split(/\0/).flatMap(p=>{const keep=(p.match(/[\w@%+&'’/.-]+/g)||[]).map(w=>w.replace(/^[.'’/-]+|[.'’/-]+$/g,'')).filter(w=>w&&/[a-z0-9]/i.test(w)&&!SMALL.has(w.toLowerCase()));return keep.length?[p.replace(/^[\s,.:()/-]+|[\s,.:()/-]+$/g,'').trim()]:[]}).filter(Boolean);

function readNote(text){
 const out={set:[],ref:{},todo:[],skip:[],keep:[],wounds:1,normal:{}},got=new Map();let sec='',wn=0;
 const putRef=(id,t)=>{const a=out.ref[id]??=[];t=t.replace(/\0/g,'').replace(/\s+/g,' ').replace(/^[\s,:-]+|[\s,:-]+$/g,'');if(t&&!a.includes(t))a.push(t)};
 const W=()=>wn?'wound'+(wn+1):'wound',where=ns=>ns==='wound'?W():ns;
 const carry=(ns,k,v,src)=>{if(!v||!v.length)return;const id=ns+'.'+k,was=got.get(id);if(!was)got.set(id,{ns,k,v,src,clash:false});else if(Array.isArray(v))was.v=[...new Set([...was.v,...v])];else if(String(was.v).toLowerCase()!==String(v).toLowerCase()){was.clash=true;if(!was.src.includes(src))was.src+=' / '+src}};
 for(let line of text.replace(/\r/g,'').replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,'-').replace(/\u00a0/g,' ')
   // Line breaks are often lost in copying, so a heading in the middle of a line starts a new one.
   .replace(/(?<=\S)[ \t]+(?=(?:CNS|CVS(?:\/RESP)?|RESP|GIT(?:\/RENAL)?|RENAL|MEDS?|MOB|SKIN|SOCIAL|PATH|PLAN|CATHETER|Wound(?: \d)?) ?:|PLAN\b(?! ?:))/g,'\n').split('\n')){
  line=line.replace(/^[\s•*·>-]+/,'').trim();if(!line)continue;
  let own=false;const h=/^([A-Za-z/ ]{1,22}?)(?: ?:| ?$| -(?= ))\s*/.exec(line)||/^(PLAN|plan|Plan)[ -]+/.exec(line),hd=h&&headOf(h[1]);if(hd){sec=hd;own=true;wn=0;line=line.slice(h[0].length)}
  const w=/^wound ?(?:#|no\.? ?)?([1-8])? ?[:-] */i.exec(line)||/^wound ?#?([1-8])\b */i.exec(line);if(w){if(w[1]){wn=+w[1]-1;out.wounds=Math.max(out.wounds,+w[1])}line=line.slice(w[0].length);if(sec==='PLAN'||!sec)sec='SKIN';own=true}
  // "nil sob.nil cp" has no space after the full stop
  line=line.replace(/(?<=[a-z]{2}|\d)\.(?=[a-z]{2})/gi,'. ');const flat=tidy(line);
  for(let s of line.split(/(?<!\b(?:approx|e\.?g|i\.?e|dr|mr|mrs|ms|no))\.(?=\s|$)|;/i)){
   const whole=s.trim();if(!/[a-z0-9]/i.test(whole))continue;s=tidy(whole);
   const risk=RISK.test(s.replace(NORISK,'')),h=sec==='PLAN'?'PLAN':own&&SECH[sec]||first(TOPIC.map(([a,b])=>[b,a]),s)||SECH[sec]||'',seen=new Set(),refs=[];
   const mine=(kind,t=whole)=>out.keep.push({h,t,kind,risk,from:[...seen]});
   const apply=(r)=>{for(let guard=0;guard<4;guard++){const m=r.re.exec(work);if(!m||!m[0].trim())return;
     if(r.sec&&r.sec!==sec)return;if(r.when&&!(r.when.test(flat)||sec==='CATHETER'&&r.ns==='idc'))return;if(r.not&&r.not.test(s))return;
     const from=Math.max(work.lastIndexOf(',',m.index-1),work.lastIndexOf('\0',m.index-1))+1,to=work.slice(m.index+m[0].length).search(/[,\0]/),clause=work.slice(from,to<0?undefined:m.index+m[0].length+to),before=work.slice(from,m.index);
     if(r.mode==='c'&&!r.neg&&(DOUBT.test(clause.replace(/^.*?\b(?:not|nil|no) (?:issues|concerns)\b/i,''))||r.ns!=='base'&&/\bremoved\b/i.test(s)||/^(?:aid|mob|con|ct|type|loc)$/.test(r.key)&&OTHER.test(clause)))return;
     // "Partner anxious about leakage" is about the partner
     if(r.mode!=='c'&&/^(?:cns|pain|sleep|app|sob|fall)$/.test(r.key)&&KINW.test(before))return;
     if(r.mode==='r'&&r.neg!==1&&/\b(?:nil|no|not|denie[sd]|without)\b[^,]*$/i.test(before))return;
     const t=m[0];if(r.mode==='c'){const pairs=r.v(m).filter(p=>p[1]&&p[1].length);if(!pairs.length)return;for(const[k,v]of pairs){carry(where(r.ns),k,v,t.trim());seen.add(where(r.ns)+'.'+k)}if(r.stage&&/\b(?:stage|st|grade) ?\d/i.test(t))putRef(where(r.ns)+'.type',t);if(r.also)putRef(where(r.ns)+'.'+r.key,t)}
     else if(r.mode==='r'){const id=where(r.ns)+'.'+r.key;putRef(id,t);refs.push(id)}else if(r.mode==='n')out.normal[r.ns+'.'+r.key]=1;
     hit++;work=work.slice(0,m.index)+'\0'+work.slice(m.index+t.length)}};
   let hit=0,work=s;const isPlan=sec==='PLAN',mon=!/^if\b/i.test(s)&&monitor(s);
   if(mon){const left=words(mon.rest.replace(/\band\b|[,/&]/g,' '));if(mon.v.length&&!left.length){carry('base','mon',mon.v,s);if(risk)mine('bg')}
    else{carry('base','mon',mon.v,s);if(mon.v.length)seen.add('base.mon');mine('bg')}continue}
   // A limit such as "call if SBP < 90" is a standing instruction, not a job for the next visit.
   const later=LATER.test(s);
   if(isPlan||later&&!risk){for(const r of R)if(r.plan)apply(r);if(hit&&!words(work).length){if(refs.length)mine('bg');continue}
     // A finding inside such a sentence must still be asked again today.
     if(!isPlan)for(const r of R)if(r.mode==='r')apply(r);
     if(risk)mine('bg');else out.todo.push(whole);continue}
   if(TAUGHT.test(s)&&!risk){out.skip.push(whole);continue}
   for(const r of R)if(r.early)apply(r);for(const r of R)apply(r);
   const left=DONE.test(s)?[]:words(work),day=refs.some(x=>FINDING.test(x))||THATDAY.test(s);
   if(left.length||risk){const gone=work.replace(/\0/g,' ');let beside=0;for(const[k,x]of AGAINST)if(x.test(gone)&&!KINW.test(gone.slice(0,gone.search(x)))&&!/\b(?:nil|no|denie[sd]|without)\b/i.test(gone.slice(0,gone.search(x)))){putRef('base.'+k,whole);beside++}
     // A finding of that day that already stands beside its question is not listed twice.
     if(!(day&&beside&&!risk))mine(day?'now':'bg')}else if(!seen.size&&!refs.length)out.skip.push(whole)}}
 // Two different answers to one question: show both, carry neither.
 for(const g of got.values())if(g.clash){putRef(g.ns+'.'+g.k,g.src)}else out.set.push({ns:g.ns,k:g.k,v:g.v});
 // A medicine box without a person is only a hint.
 out.set=out.set.filter(x=>{if(x.ns!=='base'||!/^(?:via|pack)$/.test(x.k)||out.set.some(y=>y.ns==='base'&&y.k==='who'))return true;if(x.k==='via')putRef('base.who',got.get('base.via').src);return false});
 return out}
return{readNote,findPII,dropPII,tidy}})();
