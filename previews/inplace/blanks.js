// Turns a pasted previous note into one page in the owner's own order, with a blank wherever today's answer may differ.
// Preview only, not part of the public site. Needs PASTE (public/paste.js). No page access.
// BLANKS.build(text, today) -> {sections:[{h, lines:[[seg]]}], own, blanks}
//   seg {t}                text that stays as written. u:true when no rule knows it, so the page underlines it
//   seg {k, old, same, lab, t:''}  a blank. old: last time's words, shown faintly. same: what one tap writes ('' when it must be typed)
//   seg {..., usual:true}  the old note had nothing under this heading. old is the owner's usual sentence, not a finding
const BLANKS=(()=>{
const T=s=>PASTE.tidy(s.replace(/\b(nil|no|denie[sd]|any) n\/v\b/gi,'$1 nausea or vomiting').replace(/\bn\/v(?=,? ?(?:e ?[+&] ?d|nil))/gi,'nausea or vomiting').replace(/\bafeb\b/gi,'afebrile').replace(/\bvss\b/gi,'vitals stable').replace(/\bnfs?\b/gi,'nil falls').replace(/\bl\/w\b/gi,'lives with').replace(/\bcp\b/gi,'chest pain').replace(/ @ ?(?=home)/gi,' at ').replace(/\batt\b/gi,'attended').replace(/\bwp\b/g,'webster'));
const ORDER=['','CNS','CVS/RESP','GIT/RENAL','MED','MOB','SKIN','SOCIAL','PATH','OTHER','PLAN'];
const USUAL={'':"RN HV completed at pt's home.",CNS:'Engaged well in conversation. Sleeps well. Denied pain.','CVS/RESP':'Nil issues noted.','GIT/RENAL':'Conx 2. Good appetite.',MED:'Indep with med. Has adequate med supply at home.',MOB:'Indep without aid.',SKIN:'D+I. Shower indep.',SOCIAL:'Home with family. No official services.',PLAN:'Weekly weight on Thu on Service scale'};
// Headings other nurses use. 1: the word also says what the line is about, so it stays in the text.
const HEAD=[
 [/^(?:cns|neuro(?:logical|logy)?|cognition|cognitive|mental (?:state|health)|psych|neuro ?\/ ?cog)$/,'CNS'],[/^(?:pain|sleep|mood|comms?|communication|language)$/,'CNS',1],
 [/^(?:cvs|resp|cardio|cv|respiratory|cardiovascular|cvs ?\/ ?resp(?:iratory)?|resp ?\/ ?cvs|cardiac|cardioresp|cardiorespiratory|a ?\/ ?b ?\/ ?c|airway|breathing|circulation)$/,'CVS/RESP'],[/^(?:obs|observations|vitals?|vital signs|vs)$/,'CVS/RESP',1],
 [/^(?:git|renal|gu|gi|git ?\/ ?renal|git ?\/ ?gu|gi ?\/ ?gu|elimination|renal ?\/ ?git|git and renal|abdo(?:men)?)$/,'GIT/RENAL'],[/^(?:bowels?|diet|nutrition|urinary|urine|bladder|continence|idc|spc|catheter|stoma|weight|wt|bgls?|diabetes|endocrine|fluids?|food and fluids?|intake|oral intake)$/,'GIT/RENAL',1],
 [/^(?:med|meds|medications?|medication management|pharm)$/,'MED'],[/^(?:mob|mobility|function|functional|musculoskeletal|msk)$/,'MOB'],[/^(?:falls?|transfers?|equipment)$/,'MOB',1],
 [/^(?:skin|skin integrity|integ|integument|integumentary)$/,'SKIN'],[/^(?:wounds?(?: ?#?\d)?|wound care|dressings?|dx|adls?|hygiene|personal care|showers?|showering|pressure (?:care|areas?|injury)|wound (?:bed|assessment|review)|exudate|peri-?wound|size)$/,'SKIN',1],
 [/^(?:social|psychosocial|home|social situation|home situation)$/,'SOCIAL'],[/^(?:services|supports?|family|carers?|nok)$/,'SOCIAL',1],
 [/^(?:path|pathology)$/,'PATH'],[/^(?:bloods?|tests?|investigations)$/,'PATH',1],
 [/^(?:plan|p|plan of care|actions?|follow[ -]?up|f\/u|handover|next visit|to ?do|plan for next visit)$/,'PLAN'],
 [/^(?:visit|situation|s|reason for visit|background|b|o|a|assessment|general|hx|pmhx|history)$/,null,1]];
const TOPIC=[
 ['SKIN',/\b(?:wounds?|ulcers?|dress\w*|redress\w*|undress\w*|dx|skin|shower\w*|hygiene|tear|staples?|clips?|sutures?|bruis\w*|rash|moisturis\w*|sorbolene|mattress|heels?|sacrum|sacral|slough\w*|granulat\w*|exudate|ooz\w*|peri-?wound|macerat\w*|odour|infection|foam|aquacel|mepilex|allevyn|prontosan|tubigrip|vac|npwt|canister|cellulitis|d\+i|adl'?s?|podiatry|pressure (?:areas?|injur\w+|care|relie\w+)|sponge[ds]?|cavilon|picc|midline|scab\w*)\b/i],
 ['GIT/RENAL',/\b(?:bowels?|bo|bno|bm|urin\w*|idc|spc|catheter|appetite|eat\w*|diet\w*|meals?|drink\w*|fluids?|weight|wt|weigh\w*|kgs?|nausea|vomit\w*|abdo\w*|stoma|ileostomy|colostomy|pads?|conx?|continen\w*|incontinen\w*|bgls?|diabet\w*|hypos?|dysuria|nocturia|void\w*|passing urine|stools?|constipat\w*|diarrhoea|supplements?|sustagen|ensure|swallow\w*|leg bag|night bag|coloxyl|movicol)\b/i],
 ['CVS/RESP',/\b(?:bp|hr|af|heart|cardiac|chest|resps?|respirat\w*|breath\w*|sob\w*|copd|asthma|oxygen|spo2|rr|cough\w*|oedema|swell\w*|swollen|smok\w*|pacemaker|dvt|teds?|dizz\w*|lighthead\w*|febrile|afebrile|temp\w*|obs|observations|vitals|ra|wob|wheez\w*|palpitations)\b/i],
 ['MED',/\b(?:med|dose[sd]?|scripts?|webster-pak|dosette|mar|chart|pharmacy|antibiotics?|allerg\w*|nkda|mg|mcg|tabs?|clexane|endone|targin|palexia|norspan|oxycodone|prn|insulin|lockbox|panadol|morphine|syringe driver|eliquis|warfarin|metformin|patch|eye ?drops|puffer)\b/i],
 ['MOB',/\b(?:mobilis\w*|mobility|transfers?|falls?|fell|tripped|slipped|4wf|2wf|sps|frame|walk\w*|stick|crutches|wheelchair|hoist|physio\w*|gait|stairs|bed ?bound|assist x)\b/i],
 ['CNS',/\b(?:alert|orientat\w*|a\+o|gcs|pain\w*|ach\w*|sore|headaches?|sleep\w*|slept|mood|engag\w*|confus\w*|dementia|memory|forget\w*|anxi\w*|depress\w*|teary|suicid\w*|self-? ?harm|settled|pleasant|cooperative|interpret\w*|nesb|speak\w*|parkinson\w*|cva|stroke|drows\w*|tired|flat|hearing|vision|cramps?|speech|tearful|wak(?:es|ing)|mmse|moca|drowsy|rousable|comfortable|cooperative|schizo\w*)\b/i],
 ['SOCIAL',/\b(?:lives?|home (?:with|alone)|services?|hcp|s@h|chsp|hacc|council|cleaner|cleaning|ndis|my aged care|social work\w*|sw|family|wife|husband|son|daughter|partner|neighbours?|carer|pca|meals on wheels|respite|dog|cat|key ?safe|smokes outside|retired|work(?:s|ing))\b/i],
 ['PATH',/\b(?:bloods?|pathology|swab\w*|mcs|fbe|u&e|inr|specimen)\b/i]];
const LATER=/\b(?:next (?:visit|hv|dx|dressing|wound|review|weight|bag|catheter|idc|blood)|n\/v|due(?! to (?!be\b))|(?:gp|cnc|nurse|rn|ot|physio) to |to review|r\/o|to be (?:taken|done|reviewed|followed|provided|checked|sent|collected|ordered)|please|pls|refer(?:ral)? (?:to|for)|refer|chase|follow[ -]?up|monitor|weekly weight|appt|appointment|tomorrow|will (?:review|contact|call|visit|attend|need)|continue (?:visits?|with|dressing|dx|current|bd|daily)|for (?:review|removal|discharge)|^plan)\b/i;
const KIN="wife|husband|son|daughter|partner|mother|father|sister|brother|carer|niece|nephew|friend|neighbour|family|interpreter|granddaughter|grandson|mum|dad|nok";

// What kind of thing a phrase says. STRONG wins over STABLE, STABLE over FINDING.
const STRONG=[
 ['who',new RegExp(`\\b(?:${KIN})\\b.*\\b(?:let (?:rn|me|nurse) in|visiting|answered)\\b`,'i')],
 ['resp',/\b(?:sob\w*|breathless|short of breath|chest pain|cough\w*|febrile|afebrile)\b/i],
 ['wound',/\b(?:healed|closed|smaller|larger|bigger|unchanged|scab\w*|site (?:is |looks? )?(?:clean|dry|red\w*|intact|ooz\w*)|(?:insertion )?site -)/i],
 ['done',/\b(?:bloods?|specimen|urine|swab)\b.*\b(?:sent|taken|collected|dropped|delivered)\b|\bflush\w*|\binterpreter\b.*\b(?:used|called|booked|arranged)\b|\bused\b.*\binterpreter\b/i],
 ['safe',/\bsuicid\w*|\bself-? ?harm\w*|\bharm(?:ing)? (?:self|herself|himself)|\bwhat's the point|\blife not worth/i],
 ['fall',/\bfalls?\b(?! (?:alarm|risk|pendant))|\bfell\b(?! asleep)|\btripped\b|\bslipped\b|\bnear miss/i],
 ['who',new RegExp(`\\b(?:${KIN})\\b.*\\b(?:present|in attendance|at home during|at visit)|\\b(?:present|accompanied) (?:with|by)\\b|\\b(?:${KIN})\\b(?: and (?:${KIN}))? (?:was |were )?(?:here|(?:at )?home|there|greeted)\\b(?! with)|^(?:pt |patient )?(?:was )?(?:alone|home alone|at home alone|with (?:${KIN}))(?: (?:at|during|on) .*)?$|\\binterpreter (?:on|via|by) (?:phone|telephone|video)`,'i')],
 ['now',/\b(?:today|yesterday|this (?:am|pm|morning|afternoon|week|visit)|overnight|last (?:night|visit|week)|since (?:last|yesterday|mon|tue|wed|thu|fri|sat|sun)|at present|currently|now|recent(?:ly)?|(?:feels?|feeling|felt)|denie[sd]|denying|reports?|reported|stat(?:es|ed)|complains?|appear(?:s|ed)|look(?:s|ed|ing)(?! after)|noted|observed|on arrival|during (?:visit|dressing|dx)|a bit|yest|unsteady|exhausted|requested|requesting|agreed|consented|skipp(?:ed|ing)|untidy|unkempt|ran out|(?:run|running) out|not (?:taken|eating|sleeping|coping)|worse\w*|better|improv\w*|deteriorat\w*|increas\w*|decreas\w*|reduc\w*|resolv\w*|\d+ ?(?:days?|weeks?|hrs?|hours?|\/7|\/52) ago)\b/i]];
const STABLE=[/^(?:continue (?:to )?)?monitor\b/i,/\b(?:no|nil|without)\b[^,]*\b(?:services?|aids?)\b|\bunaided\b/i,/\b(?:lives?|home|resides?) (?:\w+ ){0,3}(?:with|alone|in)\b/i,/\ballerg\w*|\bnkda\b/i,/\b(?:call|notify|inform|escalate|report|ring|contact)\b.*(?:\bif\b|[<>])|\bif\b.*\b(?:call|notify|contact|escalate)\b/i,
 /\b(?:hx|history|known|pmhx|diagnosed|dx with|background|post|since (?:19|20)\d\d|in (?:19|20)\d\d)\b/i,/\bweekly weight\b|\bweigh(?:ed|t)? weekly\b/i,/\b(?:indep|supervision|assist x|assist(?:ance|ed|s)?|supervised)\b/i,/\b(?:with |using |uses? |via |w )?(?:4WF|2WF|sps|wheelchair|walking stick|quad stick|crutches|hoist|sara ?ste\w*|frame|walker)\b/i,/\b(?:mobilises|transfers|bed ?bound)\b/i,/\bhome (?:oxygen|o2)\b/i,/\bat all times\b/i,
 /\b(?:manages?|administers?|packs?|packed|takes? own|self[- ]manag\w+|in charge of)\b.*\b(?:med|webster-pak|dosette|insulin|all)\b|\bmed\b.*\b(?:managed|administered|from|via|by|with)\b|\b(?:webster-pak|dosette box|original packaging)\b/i,/\b(?:hcp|s@h|chsp|hacc|ndis|council|cleaner|pca|meals on wheels|mow|services?|respite|carers?)\b/i,/\bnesb\b|\bspeak\w*|\binterpret\w*|\bcommunicates?\b/i,/\bsmok\w*|\bvap(?:es|ing)\b/i,
 /\bfluid restrict\w*|\bFR\b/,/\b(?:conx? ?(?:x ?)?2|continent|incontinen\w*|(?<!superabsorbent |absorbent |combine |gauze |foam )pads?|pull[- ]?ups?)\b/i,/\b(?:idc|spc|picc|stoma|pacemaker|home oxygen)\b(?! (?:site|change|bag|drain))/i,/\bon (?:\w+ )?(?:apixaban|warfarin|aspirin|insulin|oxygen|cpap|thickened)\b/i,/\bcpap\b/i,
 new RegExp('\\b(?:venous|arterial|diabetic|leg|foot|pressure|surgical|skin|chronic|stage \\d)\\b[^,]*\\b(?:ulcer|tear|injury|wound|pi|abrasion|burn|incision)\\b','i'),/\b(?:hearing aids?|glasses|hoh|hard of hearing|dentures|key ?safe|pendant|dog|ramp|rails?|shower (?:chair|stool))\b/i,/\b(?:meal prep|shopping|cooks?|cooking)\b/i,/\b(?:hv|home visit|visit|ini nursing|assessment)\b.*\b(?:completed|attended|conducted|at pt|planned|scheduled)\b|\b(?:completed|attended|conducted)\b.*\b(?:hv|visit|telehealth)\b|^(?:rn )?(?:hv|home visit|visit|telehealth|telehealth completed)(?: attended| completed)?$/i,/\b(?:retired|widow\w*|married|children|lives)\b/i,/^(?:pt |patient )?(?:is )?(?:aware|knows) (?:to|how)\b/i,/\bto toes? to knee\b/i,/\d+ ?y(?:ears?|rs?)?[ .\/]*o(?:ld)?\b/i];
const FINDING=[
 ['resp',/\bchest pain\b/i],
 ['dress',/\b(?:cleans\w*|cleaned|washed|irrigated|dressed|re-?dress\w*|(?:primary|secondary|outer|new) (?:dressing|dx|layer)|dressing (?:attended|changed|removed|applied|done|renewed)|dx (?:attended|changed|removed|applied|done)|secured|covered|applied|packed|aquacel|mepilex|allevyn|flaminal|prontosan|normal saline|tubigrip|tubular|bandag\w*|foam|film|hydrocolloid|alginate|iodosorb|inadine|jelonet|hypafix|superabsorbent|cavilon|zetuvit|melolin|biatain|opsite|steri-?strips?|used)\b/i],
 ['wound',/\b(?:exudate|ooz\w*|slough\w*|granulat\w*|gran|necro\w*|eschar|macerat\w*|peri-?wound|surrounding|odour|odou?rless|malodo\w*|infect\w*|erythema|wound bed|bed|base|edges?|margins?|healing|healed|epithelial\w*|epi|strike ?through|strikethrough|dressing (?:intact|dry|clean)|dx (?:intact|dry)|inflam\w*|serous|haemoserous|purulent|undermining|tunnel\w*|depth|clips intact|sutures intact|staples|wound (?:is |looks? )?(?:clean|dry|smaller|larger|unchanged|stable|closed))\b/i],
 ['pain',/\bpain\w*|\bach(?:e|es|y|ing)\b|\bsore\w*|\bcramp\w*|\bdiscomfort|\bheadache\w*|\/10\b|\btender\w*|\bstiff\w*/i],
 ['gut',/\b(?:bowels?|bo|bno|bm|bms|appetite|eating|drinking|eats?|drinks?|nausea|nauseous|vomit\w*|abdo\w*|constipat\w*|diarrh\w*|stools?|(?:oral|diet\w*|fluid) intake|intake|hydrat\w*|reflux|(?:lost|gained)|(?:weight|wt) (?:up|down|stable|loss|gain)|flatus|bloat\w*|tolerating|supplements?|urin\w*|passing|dysuria|nocturia|frequency|urgency|void\w*|draining|patent|insertion site|drained|emptied|bypass\w*|sediment|cloudy|coloxyl|movicol|aperients?|stoma (?:pink|red|moist)|output|peristomal|hypos?)\b/i],
 ['resp',/\b(?:sob\w*|breathless\w*|short of breath|chest (?:pain|clear)|cough\w*|oedema\w*|swell\w*|swollen|puffy|dizz\w*|light-?head\w*|wob|afebrile|febrile|fevers?|palpitation\w*|wheez\w*|sputum|phlegm|asymptomatic|obs\b.*\b(?:stable|normal|taken|attended|wnl|btf)|(?:stable|normal|wnl|btf)|vitals?|regular|irregular|calves|calf|cyanos\w*|clammy|nil issues)\b/i],
 ['mind',/\b(?:alert|orientat\w*|a\+o|gcs|engag\w*|settled|mood|pleasant|cooperative|chatt\w*|anxi\w*|teary|tearful|flat|confus\w*|drows\w*|slept|sleep\w*|tired|fatigue\w*|letharg\w*|bright|affect|happy|comfortable|unwell|well|forget\w*|vague|agitat\w*|restless|upset|frustrated|worried|low|dreams?|rested|awake|conversation|coping|behavio\w*|hallucinat\w*|confabulat\w*|insight|memory|gcs|wak(?:es|ing|eful)|mmse|moca|good|rousable|struggl\w*|lonely|stress\w*)\b/i],
 ['skin',/\b(?:d ?(?:\+|&|and) ?i|skin|dry|intact|rash\w*|bruis\w*|pressure areas?|red|redness|reddened|fragile|itch\w*|blanch\w*|flaky|excoriat\w*|heels?|moisturis\w*|sorbolene|cream|broken|blister\w*|warm)\b/i],
 ['done',/\b(?:bloods?|taken|took|taking|missed|given|gave|supply|supplies|compliant|compliance|up to date|educat\w*|advis\w*|encourag\w*|prompted|remind\w*|discuss\w*|contacted|called|phoned|rang|liais\w*|notified|informed|emailed|provided|review(?:ed)?|commenced|started|ceased|stopped|connected|disconnected|finish\w*|completed?|attended|showered|sponged|declin\w*|refus\w*|sent|collected|dropped|ordered|vhims|changed|replaced|removed|inserted|checked|counted|assessed|performed|measured|photo\w*|repositioned|verbalised|consent\w*|agree\w*|swab\w*|pending|results?|left|remaining|running low|low|running|relief|effective|effect|ongoing|plans?|aims?|needs?|wants?|wishes|unable|did not|not|nil|no|awaiting|waiting)\b/i]];
// What is on record about the past, and standing limits, must never turn into a gap
const PAST=/\b(?:had (?:\w+ )?episodes?|previous\w*|past|hx|history|attempt(?:s|ed)?|longstanding|recurrent|chronic|in (?:19|20)\d\d|known)\b/i,DAYOF=/\b(?:denie[sd]|now|today|currently|overnight|this (?:am|morning|week)|reports?|since last)\b/i;
const LIMIT=/\d ?l(?:itres?)?,? ?(?:\/ ?(?:day|24h\w*) )?(?:fr\b|fluid restrict\w*)|\bfluid restrict\w*|\b(?:s?bp|hr|bgls?|spo2|temp)\b ?(?:is )?(?:[<>]|below|under|above|over|less)|\bnot for (?:resus|cpr)|\bnfr\b|\bsmokes\b/i;
const kindOf=s=>{const t=T(s);if(LIMIT.test(t)||PAST.test(t)&&!DAYOF.test(t)&&!/\bprevious (?:dressing|dx|one|visit)|\bpast (?:few|week|month|\d)/i.test(t))return'';for(const[k,r]of STRONG)if(r.test(t)||r.test(s)){if(k!=='now')return k;for(const[j,q]of FINDING)if(j!=='done'&&q.test(t))return j;return'now'}
 if(STABLE.some(r=>r.test(t)))return'';for(const[k,r]of FINDING)if(r.test(t)||r.test(s))return k;
 const n=PASTE.readNote(s);if(Object.keys(n.ref).length||Object.keys(n.normal).length)return'now';return n.set.length&&!n.keep.length?'':null};

// Numbers that are read or counted at each visit. The blank covers the number, its label stays.
const NUM='\\d+(?:\\.\\d+)?',DAY='(?:mon|tues?|wed(?:nes)?|thu(?:r|rs)?|fri|sat(?:ur)?|sun)(?:day)?';
const LAB='(?:\\bb\\/?p|\\bblood pressure|\\bsbp|\\bhr|\\bpulse|\\bpr?(?=[ :-]*\\d{2,3}\\b)|\\bheart rate|\\brr|\\bresps?|\\bresp(?:iratory)? rate|\\bsp ?[o0]2|\\bsa ?[o0]2|\\bo2(?: sats?)?|\\bsats?|\\btemp(?:erature)?|\\bt(?=[ :-]*3\\d)|\\bbgls?|\\bbsls?|\\bbms?|\\bwt|\\bweight|\\bweighs|\\bgcs|\\binr|\\bketones|\\bcount|\\bbalance|\\boutput|\\bcanister|\\bdrained|\\bsize|\\bmeasur(?:es|ing|ed))';
const INLINE=[
 ['date',new RegExp(`\\b\\d{1,2}[/.-]\\d{1,2}[/.-](?:20)?\\d{2}\\b(?: (?:at |@ ?)?\\d{1,2}(?:[:.]\\d{2})? ?(?:am|pm)?\\b)?`,'gi')],
 ['date',new RegExp(`(?<=\\b(?:on|due|appt|date|until|by|next|changed|inserted|visit|hv|taken|for|${DAY}) )\\d{1,2}\\/(?:0?[1-9]|1[0-2])\\b(?!\\/)(?<!\\/(?:7|12))(?: (?:at |@ ?)?\\d{1,2}(?:[:.]\\d{2})? ?(?:am|pm)\\b)?`,'gi')],
 ['date',/(?<![\d\/x]|x )\b(?:(?:0?[1-9]|[12]\d|3[01])\/0?(?:[1-6]|8|9|11)|(?:1[3-9]|2\d|3[01])\/(?:0?7|10|12))\b(?![\/.]\d| ?(?:mg|mcg|\d|%))(?: (?:at |@ ?)?\d{1,2}(?:[:.]\d{2})? ?(?:am|pm)\b)?/gi],
 ['date',/\b\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\b(?: (?:20)?\d{2}\b)?/gi],
 ['date',new RegExp(`(?<=\\b(?:due|next|appt|until|by|visit|hv|dressing|dx|removal|review)\\b[^.;]{0,24}?)\\b${DAY}\\b`,'gi')],
 ['size',new RegExp(`(?:\\b[lwd]:? ?)?${NUM} ?(?:cm|mm)?(?: ?\\(?[lwd]\\)?)? ?[x×*] ?(?:[lwd]:? ?)?${NUM}(?: ?(?:cm|mm))?(?: ?\\(?[lwd]\\)?)?(?: ?[x×*] ?(?:[lwd]:? ?)?${NUM}(?: ?(?:cm|mm))?)?`,'gi')],
 ['size',new RegExp(`\\b${NUM} ?(?:cm|mm)\\b`,'gi')],
 ['read',new RegExp(`(?<=${LAB}[ :=-]*(?:is |was |of |at |now )?)(?:${NUM})(?:(?:\\/| over )\\d+)?(?: ?(?:%|kgs?|mls?|mmol(?:\\/l)?|bpm|°c?|mmhg))?`,'gi')],
 ['count',/(?<=\b[a-z]{4,}(?: [a-z]{2})?(?: patch)?(?: ?\d+(?:\.\d+)? ?(?:mg|mcg|microg))? ?[=:-] ?)\d+(?: ?(?:tabs?|tablets|caps?|patch(?:es)?|amps?))?(?= ?(?:left|remaining|in |tabs?|,|$|\.))/gi],
 ['count',/\b\d+ ?(?:tabs?|tablets|caps?|capsules|patch(?:es)?|amps?)\b(?= (?:left|remaining|remain|in))/gi],
 ['read',/(?<![<>] ?)\b\d{2,3}\/\d{2,3}\b/g],['read',/(?<![<>] ?)\b\d{2,3}(?:\.\d)? ?(?:%|kgs?\b|mmol\b)/gi],['read',/\b(?:3[4-9]|4[01])\.\d\b/g],['read',/\b\d{1,3}(?:\.\d+)? ?kgs?\b/gi],['read',/\b\d{2,4} ?mls?\b(?!\/)/gi]];
// A number that none of the above explains is still a number from last time, unless it is one of these.
const KEEP=/^(?:\d+ ?[fm]\b|\d+\/24\b|\d+ ?mins? (?:away|drive)|x ?\d+|\d+ ?x\b|\d+ ?(?:mg|mcg|microg|g|units?|iu)\b|\d\/(?:7|52|12)\b|\d ?(?:wf|ww)|\d+ ?(?:yo|y\/o|yr|year|years|y\.o)|(?:19|20)\d\d\b|\d+ ?(?:fr|hrs?|hourly|wheel\w*|persons?|steps?|stairs|storey|bedroom|kids|children|sons?|daughters?|cats?|dogs?)\b)/i,KEPT=/(?:\bx ?|\bl(?:evel|vl)? ?|\bstage ?|\btype ?|\bgrade ?|\bassist ?|\bwound ?#?|[<>=] ?|\bunder |\babove |\bbelow |\bover |\bless than |\bconx? ?|\bhba1c ?|\bt|\bst ?|\bs)$/i;
const LABEL=new RegExp(`(?:${LAB}|\\b[tp])[ :=-]*(?:is |was |of |at |now )?$`,'i');
function inline(s){const out=[],free=(a,b)=>!out.some(h=>a<h.b&&b>h.a);
 for(const[k,r]of INLINE)for(const m of s.matchAll(r)){const a=m.index,b=a+m[0].trimEnd().length;if(b<=a||!free(a,b)||/[<>] ?$|(?:below|under|above|over|less than|than) $/i.test(s.slice(0,a)))continue;
  if(k==='read'&&/^\d{1,2}\/\d{1,2}$/.test(m[0])&&+m[0].split('/')[0]<40)continue;if(k==='date'&&/weekly weight on $|every $|weekly(?: on)? $/i.test(s.slice(0,a)))continue;
  const l=LABEL.exec(s.slice(0,a));out.push({a,b,k,la:l?l.index:a})}
 for(const m of s.matchAll(/\d+(?:[.\/-]\d+)*/g)){const a=m.index,b=a+m[0].length;if(!free(a,b)||KEEP.test(s.slice(a))||KEPT.test(s.slice(0,a))||/[a-z]$/i.test(s.slice(0,a))||/^ ?l(?:itres?)?\b[^.]*\b(?:fr|restrict\w*)\b|^(?:-\d+)? ?l ?fr\b|^(?:-\d+)?(?: cig\w*| smokes)? (?:daily|a day|per day)\b/i.test(s.slice(b))||/^ ?(?:mg|mcg|units?|g)\b/i.test(s.slice(b)))continue;out.push({a,b,k:'num',la:a})}
 return out.sort((x,y)=>x.a-y.a)}

// Parts of a sentence: after a comma, a dash, or a joining word that starts a new finding.
const PART=/[,;]\s*| [-–—] |\s(?=(?:and|but|with|w\/?) (?:nil|no|denie[sd]|reports?|feels?|appears?|some|mild|mod\w*|slight|new|good|poor|fair|low|high|scant|minimal)\b)|\s(?=(?:denie[sd]|reports|c\/o|nil)\b)|(?<=\b[a-z]{2,}) ?\+ ?(?=[a-z]{3,})|\/(?=nil\b)/gi;
const parts=s=>{const cut=[];let at=0,m;PART.lastIndex=0;while(m=PART.exec(s)){if(!m[0].length){PART.lastIndex++;continue}if(m.index>at&&!/\d$/.test(s.slice(0,m.index))|| /^[,;]/.test(m[0])&&!/^\d/.test(s.slice(PART.lastIndex))||m.index>at&&/^[,;]/.test(m[0]))cut.push([at,m.index]),at=PART.lastIndex}cut.push([at,s.length]);return cut.filter(([a,b])=>/[a-z0-9]/i.test(s.slice(a,b)))};
const past=(d,today)=>{const m=/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/.exec(d);if(!m)return true;const y=m[3]?+(m[3].length===2?'20'+m[3]:m[3]):today.getFullYear()+(+m[2]<today.getMonth()-4?1:0);return new Date(y,+m[2]-1,+m[1])<=today};
// One tap may repeat words, never a measurement: those become __ to fill in.
function template(s,today,next){let out='',at=0;for(const h of inline(s)){let v='__';if(h.k==='date'&&!/^[a-z]/i.test(s.slice(h.a,h.b))&&!next&&!(/\b(?:due|next|appt|until)\b/i.test(s)&&past(s.slice(h.a,h.b),today)))v=s.slice(h.a,h.b);else{const u=/ ?(?:%|kgs?|mls?|mmol(?:\/l)?|cm|mm)$|\/10$/i.exec(s.slice(h.a,h.b));if(u)v+=u[0]}out+=s.slice(at,h.a)+v;at=h.b}return(out+s.slice(at)).replace(/\b(?:\d+(?:-\d+)?)(?=\/10)/g,'__').replace(/(?<=\b(?:BNO|day|type) ?(?:day )?)\d+/gi,'__')}

// One sentence -> segments
function mark(s,h,today,lab){
 const labelled=!!lab;if(/^ini\b.*\b(?:ax|assessment)\b/i.test(s)&&!h)return[{k:'done',old:s,same:USUAL[''].slice(0,-1)}];const segs=[],nums=inline(s),spans=[],plan=h==='PLAN';
 if(plan){const standing=STABLE.slice(0,1).concat(STABLE[4],STABLE[6]).some(r=>r.test(T(s)))||/^(?:continue|cont)\b/i.test(s)&&!nums.length;
  if(!standing&&!(nums.length===1&&nums[0].k==='date'&&/\b(?:due|next (?:visit|hv|dx|dressing|wound)|until)\b/i.test(s)&&!/appt|refer|please/i.test(s)))return[{k:'plan',old:s,same:template(s,today)}];
  if(!/^(?:continue (?:to )?)?monitor/i.test(s))for(const n of nums)spans.push({...n})}
 else{let last=null,was=false;for(const[a,b]of parts(s)){const t=s.slice(a,b),inn=nums.filter(n=>n.a>=a&&n.b<=b);let rest=t;for(const n of[...inn].reverse())rest=rest.slice(0,n.la-a)+' '+rest.slice(n.b-a);
   const bare=!/[a-z]{2,}/i.test(rest.replace(/\b(?:on|at|ra|room air|l|r|by|approx|reg|regular|cm|mm|x|deep|long|wide|lying|standing|sitting|the|and|attended|obs|observations|vitals|vital signs|stable|today|this|visit|last|kg|tabs?|left|remaining)\b/gi,''));
   let k=was&&!DAYOF.test(t)&&!inn.length?'':inn.length&&bare&&!/\/10\b/.test(t)?'':kindOf(t);if(inn.length&&bare&&/\b(?:obs|vitals)?.*\bstable\b/i.test(rest))k='resp';
   if(/\/10\b/.test(t)||/\d$/.test(s.slice(0,a).trim())===false&&false)k='pain';
   if(k===null&&last)k=last;if(k===null&&labelled&&!segs.length&&a===parts(s)[0][0]&&/^(?:pain|sleep|mood|bowels?|diet|nutrition|urin|intake|oral|weight|wt|falls?|obs|exudate|peri|wound bed|idc|stoma|fluid|general)/i.test(lab))k='now';
   if(k)spans.push({a,b,k,w:1});else{if(k===null&&inn.some(n=>n.k!=='date')){spans.push({a,b,k:'now',w:1});last='now';continue}for(const n of inn)spans.push({...n});if(k===null)spans.push({a,b,k:null})}
   // "IDC in situ, urine clear": what follows a known part is judged on its own
   last=k&&k!=='who'?k:null;was=k===''&&PAST.test(t)&&!DAYOF.test(t)}}
 let at=0;for(const x of spans.filter(x=>x.k!==null)){if(x.a<at)continue;const put=(a,b)=>{if(b>a)segs.push({t:s.slice(a,b),u:spans.some(y=>y.k===null&&y.a<b&&y.b>a)||undefined})};
  put(at,x.w?x.a:Math.max(at,x.la));const old=s.slice(x.a,x.b);segs.push(x.w?{k:x.k,old,same:template(old,today)}:{k:x.k,old,same:x.k==='date'&&!/\bnext\b/i.test(s)&&!(/\bdue|appt|until/i.test(s)&&past(old,today))&&/\d/.test(old)?old:'',lab:s.slice(Math.max(at,x.la),x.a),n:1});at=x.b}
 if(at<s.length)segs.push({t:s.slice(at),u:spans.some(y=>y.k===null&&y.b>at)||undefined});
 return segs}

const canon=s=>{const k=s.trim().toLowerCase().replace(/\s+/g,' ');for(const[r,h,l]of HEAD)if(r.test(k))return{h,l:!!l};return null};
const topic=s=>{const t=T(s);let best=null,at=1e9;for(const[h,r]of TOPIC){const i=t.search(r);if(i>=0&&i<at){at=i;best=h}}return best};
function build(text,today=new Date()){
 const sec=Object.fromEntries(ORDER.map(h=>[h,[]]));let cur='',strict=false,seen=false,firstLine=true,own=0;
 const add=(h,sents,fresh)=>{const L=sec[h];if(!sents.length)return;if(fresh||!L.length)L.push([]);L[L.length-1].push(...sents)};
 text=text.replace(/\r/g,'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\u00a0/g,' ')
  .replace(/(?<=\S)[ \t]+(?=(?:CNS|CVS(?: ?\/ ?RESP)?|RESP|GIT(?: ?\/ ?RENAL)?|GIT|RENAL|MEDS?|MOB|SKIN|SOCIAL|PATH|PLAN|Wound(?: \d)?) ?:|PLAN\b(?! ?[:a-z]))/g,'\n');
 for(let line of text.split('\n')){line=line.replace(/^[\s•*·>]+|^\s*-+\s*|^\s*\d+[.)]\s+/,'').trim();if(!line)continue;
  let lab='',h=null,got=false;const m=/^([A-Za-z&/# \d]{1,24}?)(?: ?:| - |$)\s*/.exec(line)||/^(PLAN|CNS|CVS\/RESP|GIT\/RENAL|MED|MOB|SKIN|SOCIAL|PATH)[ -]+/.exec(line),c=m&&canon(m[1].replace(/&/g,'and'));
  if(c){got=true;if(c.h===null){cur='';strict=false;line=line.slice(m[0].length);got=false}else{cur=c.h;if(ORDER.includes(m[1].trim()))own++;strict=m[0].length===line.length;if(c.l&&!strict)lab=m[0];line=line.slice(m[0].length);if(strict&&c.l)lab=''}seen=seen||got;if(!line)continue}
  line=line.replace(/(?<=[a-z]{2}|\d)\.(?=[a-z])/gi,'. ');
  const sents=[];{const r=/(?<!\b(?:approx|e\.?g|i\.?e|dr|mr|mrs|ms|no|b\.i|y))\.(?=\s|$)\s*/gi;let a=0,q;while(q=r.exec(line)){sents.push([line.slice(a,q.index),q[0].trim()]);a=r.lastIndex}if(a<line.length)sents.push([line.slice(a),''])}
  let here=null,fresh=true;for(const[i,[t,dot]]of sents.entries()){if(!/[a-z0-9]/i.test(t))continue;let to;
   if(got||cur==='PLAN'||strict)to=cur;
   else{const o=kindOf(t)==='who'||firstLine&&i<3&&/^(?:rn|hv|ini\b|home visit|visit|attended|arrived|atsp|telehealth|pt (?:seen|visited|greeted|sitting))/i.test(t)||new RegExp(`^(?:pt'?s? )?(?:${KIN})\\b[^,]*\\bpresent\\b`,'i').test(T(t));
    to=o?'':LATER.test(T(t))&&!/\bmed (?:due|given)|until\b/i.test(t)?'PLAN':topic(t)??here??(firstLine&&!seen?'':cur&&seen?cur:'OTHER')}
   const keep=got||strict||to==='PLAN'||to==='OTHER'||/^wound ?#?\d?\b ?:/i.test((i?'':lab)+t);
   add(to,[{s:(i?'':lab)+t,lab:i?0:lab.length,dot}],to!==here&&keep&&(got||strict?i===0&&(lab.length>0&&/^wound/i.test(lab)||!got||to==='PLAN'):true));here=to;fresh=false}
  firstLine=false}
 const sections=[];let n=0;
 for(const h of ORDER){const L=sec[h];if(!L.length){if(USUAL[h]!==undefined){sections.push({h,lines:[[{k:'usual',old:USUAL[h].replace(/\.$/,''),same:USUAL[h].replace(/\.$/,''),usual:true},{t:h==='PLAN'?'':'.'}]]});n++}continue}
  const lines=L.map(l=>{const o=[];l.forEach((x,i)=>{const pre=x.s.slice(0,x.lab),seg=mark(x.s.slice(x.lab),h,today,pre);if(pre)o.push({t:pre});
    o.push(...seg);const dot=x.dot||(i<l.length-1?'.':'');if(dot||i<l.length-1)o.push({t:dot+(i<l.length-1?' ':''),p:1})});
   // Neighbours about the same thing become one blank, four parts at most
   for(let i=0;i<o.length-2;i++){const a=o[i],b=o[i+1],c=o[i+2];if(a.k&&!a.n&&!a.usual&&c.k===a.k&&!c.n&&a.k!=='plan'&&a.k!=='safe'&&!b.k&&/^[\s.,;+/–—-]*(?:and |but )?$/.test(b.t)&&(a.c||1)+(c.c||1)<=4){a.old+=b.t+c.old;a.same+=b.t+c.same;a.c=(a.c||1)+(c.c||1);o.splice(i+1,2);i--}}
   return o});
  for(const l of lines)for(const x of l)if(x.k)n++;
  sections.push({h,lines})}
 return{sections,own:own>=5,blanks:n}}
return{build,ORDER,mark}})();
if(typeof module!=='undefined')module.exports=BLANKS;
