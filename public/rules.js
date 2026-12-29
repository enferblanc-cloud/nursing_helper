/*RULES*/
// Dressing data and selection rules. bad(id, w) returns a reason when a dressing should not be used for wound w.
const D={
dry:{n:'Dry protective dressing',z:'乾式保護敷料',ex:'Low-adherent pad, gauze (dry)',use:'乾燥穩定的焦痂，灌流未確認或不足時保持乾燥',no:'潮濕或有感染的組織，需先轉介',wear:'每次訪視檢查是否仍然乾燥、穩固'},
film:{n:'Semi-permeable film',z:'透明薄膜',ex:'Tegaderm, OpSite Flexigrid, Hydrofilm',use:'表淺、幾乎沒有滲液的傷口；固定其他敷料',no:'脆弱皮膚、中到大量滲液、感染',wear:'約 1–4 天',self:1},
lowadh:{n:'Low-adherent pad',z:'低沾黏吸收墊',ex:'Melolin, Primapore, Mepore, OpSite Post-Op',use:'乾到少量滲液、縫合傷口、剛癒合的傷口',no:'中到大量滲液，乾掉後可能沾黏',wear:'約 1–4 天',self:1},
silcontact:{n:'Silicone contact layer',z:'矽膠接觸層',ex:'Mepitel, Mepitel One, Silflex, Adaptic Touch',use:'皮膚撕裂傷、脆弱皮膚、換藥會痛的傷口',no:'矽膠過敏',wear:'接觸層可留置，外層滲濕就換；天數依產品說明'},
silfoam:{n:'Silicone foam',z:'矽膠泡棉',ex:'Mepilex Border, Allevyn Gentle Border, Biatain Silicone',use:'少到中量滲液、皮膚撕裂傷、壓力性損傷',no:'乾燥傷口、矽膠過敏',wear:'最長約 7 天，滲液接近邊緣就換',self:1},
foam:{n:'Foam (non-silicone)',z:'泡棉',ex:'Allevyn, Biatain, Lyofoam, Tegaderm Foam',use:'少到大量滲液、肉芽或上皮生長中的傷口',no:'乾燥傷口；有黏邊的不要用在脆弱皮膚',wear:'最長約 7 天，滲液接近邊緣就換',self:1},
hydrocolloid:{n:'Hydrocolloid',z:'親水性膠體敷料',ex:'DuoDERM, Comfeel Plus, Replicare',use:'少量滲液的淺層傷口、自溶性清創',no:'感染、脆弱皮膚、皮膚撕裂傷、缺血或糖尿病足',wear:'約 3–5 天，滲漏就提早換',self:1},
hydrogel:{n:'Hydrogel',z:'水凝膠',ex:'IntraSite Gel, Solosite, Purilon',use:'乾燥、壞死或腐肉傷口，補充水分並幫助自溶性清創',no:'對成分過敏、大量滲液、灌流未確認的乾焦痂；開口窄的深傷口要小心',wear:'壞死或腐肉傷口最少每 3 天換一次，其他依滲液和產品說明'},
alginate:{n:'Calcium alginate',z:'藻酸鹽敷料',ex:'Kaltostat, Algisite M, Melgisorb, Urgosorb',use:'中到大量滲液、少量滲血、看得到底部的腔洞',no:'乾燥或少量滲液、乾焦痂、大量出血',wear:'滲液多時每天換，減少後約 2–4 天；沖淨殘留纖維'},
fibre:{n:'Gelling fibre',z:'親水性纖維',ex:'Aquacel Extra, Durafiber, Exufiber',use:'中到大量滲液、腐肉、腔洞',no:'乾燥傷口、乾焦痂',wear:'吸飽或滲漏就換，最長天數依產品說明'},
super:{n:'Superabsorbent pad',z:'超吸收墊',ex:'Zetuvit Plus, Vliwasorb, Mextra',use:'中到大量滲液，常作外層',no:'乾燥或少量滲液；吸收墊不可剪開',wear:'吸飽或滲漏就換',self:1},
cadex:{n:'Iodosorb',z:'卡地姆碘 cadexomer iodine',ex:'Iodosorb 軟膏、粉劑，Iodoflex',use:'有滲液，而且有感染徵象或腐肉的傷口。滲液多時選粉劑',no:'碘過敏、甲狀腺或腎臟疾病、服用 lithium、懷孕、哺乳、兒童、皮膚撕裂傷、乾的壞死組織；不要和含汞消毒劑或 taurolidine 一起用',wear:'至少 3 mm 厚。棕色變黃或灰就換，通常每 2–3 天。單次最多 50 g、每週最多 150 g、療程最長 3 個月',anti:1},
inadine:{n:'Inadine',z:'優碘網紗 povidone-iodine',ex:'Inadine',use:'淺、乾到少量滲液，而且有感染徵象的傷口，例如小燒燙傷、擦傷',no:'碘過敏、任何甲狀腺疾病、嚴重腎臟疾病、懷孕、哺乳、放射性碘使用前後、Duhring 皰疹樣皮膚炎、皮膚撕裂傷。深的潰瘍、燒燙傷、大範圍傷口和 6 個月以下嬰兒要有醫師監督。膿或腐肉多時效果較差',wear:'周圍皮膚擦乾，只放一層，外面要蓋敷料。變白就換，剛開始、感染嚴重或滲液多時一天最多換 2 次。撕除時從對角輕輕拉開。超過 1 週要有醫師監督。NHS 資料建議一次最多 4 片',anti:1},
silver:{n:'Silver dressing',z:'含銀敷料',ex:'Aquacel Ag, Mepilex Ag, Biatain Ag, Acticoat',use:'有感染徵象且有滲液的傷口',no:'銀過敏、乾燥傷口、沒有感染的健康肉芽。Acticoat 用水沾濕，不要用生理食鹽水或油性藥膏，做 MRI 時不可使用',wear:'依產品說明；使用 2 週後重新評估',anti:1},
flhydro:{n:'Flaminal Hydro',z:'酵素藻膠，滲液較少時用',ex:'Flaminal Hydro',use:'少到中量滲液；腐肉、腔洞或有感染徵象的傷口。不確定用哪一種時先用 Hydro',no:'對任何成分過敏、眼睛和眼皮；感染傷口要有醫師監督才用',wear:'塗 4–5 mm 厚，蓋滿傷口床。凝膠還完整可留 1–4 天，通常 3–4 天換。很快就化成水，改用 Forte'},
flforte:{n:'Flaminal Forte',z:'酵素藻膠，滲液較多時用',ex:'Flaminal Forte',use:'中到大量滲液；腐肉、腔洞或有感染徵象的傷口',no:'對任何成分過敏、眼睛和眼皮、滲液少的傷口；感染傷口要有醫師監督才用',wear:'塗 4–5 mm 厚，蓋滿傷口床。凝膠還完整可留 1–4 天，通常 1–2 天換。傷口床出現乾白碎屑表示太乾，改用 Hydro'},
dacc:{n:'DACC-coated dressing',z:'疏水性抗菌敷料',ex:'Cutimed Sorbact',use:'感染或菌量高的傷口，不含藥性抗菌成分',no:'不要和油性藥膏一起用',wear:'依滲液量和產品說明更換',anti:1},
tulle:{n:'Paraffin gauze',z:'凡士林紗布',ex:'Jelonet',use:'乾淨的淺傷口、小燒燙傷，少到中量滲液',no:'凡士林過敏、乾燥或大量滲液、有深度的傷口；沒有抗菌作用',wear:'只放一層，外面要蓋敷料。通常每天換，乾掉會沾黏'},
zinc:{n:'Zinc paste bandage',z:'鋅糊繃帶',ex:'Viscopaste, Flexidress',use:'小腿靜脈潰瘍周圍的濕疹或皮膚炎，依治療計畫使用',no:'對氧化鋅或成分過敏；動脈灌流不足、糖尿病小血管病變要先評估',wear:'不要拉緊，外面再包固定或加壓繃帶。最長 1 週'},
charcoal:{n:'Charcoal dressing',z:'活性碳敷料',ex:'CarboFlex, Actisorb',use:'異味明顯的傷口，通常作為外層',no:'多數產品不可剪裁',wear:'潮濕後除臭效果會下降，依產品說明更換'}};
// Cleansing solutions. badSol(id, w) works like bad().
const SOL={
saline:{n:'Normal saline',z:'生理食鹽水',use:'乾淨、沒有感染徵象的傷口；其他清洗液不能用時的選擇',how:'沖洗即可，不需要浸潤',no:'沒有抗菌作用，腐肉多或有感染徵象時可能不夠'},
water:{n:'Potable water',z:'可飲用的自來水',use:'在家、感染風險低、不需要無菌操作的淺傷口',how:'先開冷水龍頭流 2–5 分鐘再用',no:'感染風險較高、有深度的傷口，或水質不確定'},
prontosan:{n:'Prontosan',z:'PHMB + betaine',use:'有感染徵象、腐肉、壞死組織或懷疑生物膜',how:'用浸濕的紗布敷至少 15 分鐘，不要稀釋。急性、不嚴重的傷口沖洗即可',no:'PHMB 過敏；軟骨或關節、眼、中耳或內耳、腦脊髓、腹腔。懷孕、哺乳、嬰兒先問醫師。不要和肥皂、藥膏、酵素一起用'},
microdacyn:{n:'Microdacyn',z:'次氯酸 hypochlorous acid',use:'沒有感染徵象，但有腐肉或碎屑的傷口',how:'噴濕，或用浸濕的紗布敷最多 10 分鐘',no:'對 hypochlorous acid 或 sodium hypochlorite 過敏；PSA 指引列為有感染徵象時不用'},
octenilin:{n:'Octenilin',z:'octenidine',use:'有感染徵象、結痂或懷疑生物膜的慢性傷口',how:'沖洗到看起來乾淨，或用浸濕的敷料軟化',no:'成分過敏；軟骨、眼、耳、鼻、膀胱、腹腔。不可加壓注入，腔洞要能讓液體流出'},
iodine:{n:'Povidone-iodine',z:'優碘',use:'有感染徵象，而且治療計畫或醫師指示要用時',how:'短期使用，濃度和時間依治療計畫',no:'碘過敏、甲狀腺或腎臟疾病、服用 lithium、懷孕、哺乳、嬰兒、大面積傷口；不要蓋密閉敷料'}};
const has=(w,f)=>(w.flags||[]).includes(f);
const slough=w=>w.tissue==='Slough'||w.tissue==='Wet necrosis';
const wet=w=>w.exudate==='Moderate'||w.exudate==='High', dryw=w=>w.exudate==='None';
const st=w=>w.type==='Skin tear', eschar=w=>w.tissue==='Dry eschar', inf=w=>w.infection!=='No signs';
const perfOK=w=>w.perfusion==='Confirmed adequate';
const ischaemic=w=>w.type==='Arterial ulcer'||w.perfusion==='Reduced';
const foot=w=>w.type==='Diabetic foot ulcer', hyper=w=>w.tissue==='Hypergranulation';
// Dry stable eschar may be softened only when perfusion is confirmed and it is not infected, ischaemic, a diabetic foot or a heel.
// w.heel is asked only for dry eschar; no answer counts as a heel.
const keepDry=w=>eschar(w)&&(!perfOK(w)||inf(w)||ischaemic(w)||foot(w)||w.heel!=='No');
const fragile=w=>has(w,'Fragile skin')||st(w);
const flam=w=>has(w,'Flaminal allergy')?'對 Flaminal 成分過敏':has(w,'Heavy bleeding')?'大量出血需緊急處理':w.depth==='Base not visible'?'看不到底部，不要填入':'';
function bad(id,w){
 const no={
 film:wet(w)?'滲液太多，會積在膜下':inf(w)?'有感染徵象時不要密閉':fragile(w)?'撕除時可能傷到脆弱皮膚':w.depth!=='Shallow'?'不適合有深度的傷口':w.type==='Diabetic foot ulcer'?'糖尿病足避免密閉':ischaemic(w)?'缺血傷口避免密閉':hyper(w)?'密閉可能讓肉芽更增生':'',
 lowadh:wet(w)?'吸收力不足，乾掉會沾黏':'',
 silcontact:has(w,'Silicone allergy')?'矽膠過敏':'',
 silfoam:has(w,'Silicone allergy')?'矽膠過敏':dryw(w)?'乾燥傷口不需要泡棉':'',
 foam:fragile(w)?'一般黏邊可能傷到脆弱皮膚':dryw(w)?'乾燥傷口不需要泡棉':'',
 hydrocolloid:hyper(w)?'可能讓肉芽更增生':inf(w)?'有感染徵象時不要使用':fragile(w)?'黏性強，可能撕傷皮膚':w.type==='Diabetic foot ulcer'?'糖尿病足避免密閉':ischaemic(w)?'缺血傷口避免密閉':wet(w)?'吸收力不足':w.depth!=='Shallow'?'不適合有深度的傷口':has(w,'Bone / tendon exposed')?'骨頭或肌腱外露':'',
 hydrogel:eschar(w)&&!perfOK(w)?'灌流未確認，不要弄濕乾焦痂':eschar(w)&&inf(w)?'乾焦痂合併感染，先轉介':keepDry(w)?'足跟、動脈性潰瘍或糖尿病足的乾焦痂要保持乾燥':hyper(w)?'可能讓肉芽更增生':wet(w)?'滲液已足夠，會造成浸潤':w.depth==='Base not visible'?'看不到底部，不要填入':'',
 alginate:has(w,'Heavy bleeding')?'大量出血需緊急處理':w.depth==='Base not visible'?'看不到底部，不要填塞':eschar(w)?'不適合乾焦痂':!wet(w)&&!has(w,'Minor bleeding')?'滲液不足，會乾掉沾黏':'',
 fibre:w.depth==='Base not visible'?'看不到底部，不要填塞':eschar(w)?'不適合乾焦痂':!wet(w)?'滲液不足，會乾掉沾黏':'',
 super:!wet(w)?'會把傷口吸得太乾':'',
 cadex:has(w,'Iodine caution')?'有碘的使用禁忌或注意事項':st(w)?'皮膚撕裂傷不建議用碘':dryw(w)?'需要滲液才能作用':w.depth==='Base not visible'?'看不到底部，不要填入':'',
 inadine:has(w,'Iodine caution')?'有碘的使用禁忌或注意事項':st(w)?'皮膚撕裂傷不建議用碘':w.depth!=='Shallow'||has(w,'Bone / tendon exposed')?'只適合淺傷口':wet(w)?'滲液較多，考慮含銀敷料或 Iodosorb':slough(w)?'膿或腐肉多時效果較差':has(w,'Heavy bleeding')?'大量出血需緊急處理':'',
 tulle:inf(w)?'沒有抗菌作用':w.depth!=='Shallow'||has(w,'Bone / tendon exposed')?'不適合有深度的傷口':slough(w)||eschar(w)?'不適合腐肉或壞死組織':dryw(w)?'乾掉會沾黏':w.exudate==='High'?'不會吸收滲液':'',
 zinc:ischaemic(w)?'灌流不足，先評估':'',
 silver:has(w,'Silver allergy')?'銀過敏':dryw(w)?'多數產品需要滲液才能作用':'',
 flhydro:flam(w)||(dryw(w)?'傷口太乾，不在適用範圍':w.exudate==='High'?'滲液太多，改用 Flaminal Forte':''),
 flforte:flam(w)||(!wet(w)?'滲液太少，會乾掉；改用 Flaminal Hydro 或保濕敷料':''),
 };
 if(keepDry(w)&&id!=='dry'&&!no[id])return'乾焦痂先保持乾燥並轉介';
 return no[id]||'';
}
function badSol(id,w){const joint=has(w,'Bone / tendon exposed')?'可能碰到軟骨或關節，先問傷口專科':'',blind=w.depth==='Base not visible'?'看不到底部，液體可能流不出來':'';
 return{water:inf(w)?'有感染徵象，用無菌溶液':w.depth!=='Shallow'||has(w,'Bone / tendon exposed')||w.type==='Diabetic foot ulcer'||ischaemic(w)?'感染風險較高，用無菌溶液':'',
 prontosan:has(w,'PHMB allergy')?'PHMB 過敏':joint||blind,microdacyn:inf(w)?'PSA 指引列為有感染徵象時不用':blind,octenilin:joint||blind||(w.depth==='Cavity'?'腔洞要先確定液體能流出，先問傷口專科':''),
 iodine:has(w,'Iodine caution')?'有碘的使用禁忌或注意事項':st(w)?'皮膚撕裂傷不建議用碘':!inf(w)?'沒有感染徵象，不需要':joint||blind}[id]||''}
// Outer layer for a chosen primary dressing: what covers it (cover) and what holds it (fix). Foam, film and pads reuse the rules above.
const OUT={
none:{n:'No secondary dressing needed',z:'不需要外層',use:'選的敷料本身有黏邊',how:'確認四邊都貼好',no:'沒有黏邊的款式要另外固定'},
...Object.fromEntries(['silfoam','foam','super','lowadh','film','charcoal'].map(k=>[k,{n:D[k].n.replace(' (non-silicone)',''),z:D[k].z,use:{silfoam:'少到中量滲液、脆弱皮膚',foam:'少到大量滲液、皮膚健康',super:'中到大量滲液',lowadh:'乾到少量滲液',film:'幾乎沒有滲液的淺傷口，把水分留住',charcoal:'異味明顯，加在吸收層外面'}[k],how:'例如 '+D[k].ex,no:D[k].no}])),
gauze:{n:'Gauze',z:'紗布',use:'蓋住並保護乾燥傷口',how:'乾的使用，不要弄濕焦痂',no:'不要直接貼在濕的傷口床，乾掉會沾黏；吸收力低'},
tubular:{n:'Tubular bandage',z:'管狀繃帶',use:'手腳，尤其是脆弱皮膚，不必用膠帶',how:'尺寸剛好貼合，不壓迫。只固定敷料時，選沒有加壓的款式',no:'太緊；指頭變色、發麻或疼痛就拿掉。Tubigrip 有加壓作用，動脈灌流沒有評估前不要用'},
crepe:{n:'Crepe bandage',z:'彈性繃帶',use:'手腳，敷料較大或形狀不規則',how:'輕輕包，只用來固定',no:'不要例行使用。動脈灌流不足時不要用，也不能代替加壓治療'},
sheet:{n:'Retention sheet',z:'固定貼布',use:'關節或不平的位置，皮膚健康',how:'例如 Hypafix, Fixomull。撕除前先用油軟化',no:'脆弱皮膚、有感染徵象的傷口、黏膠過敏'},
tape:{n:'Tape',z:'膠帶',use:'軀幹等不能包繃帶的位置，皮膚健康',how:'不要拉緊',no:'脆弱皮膚、皮膚撕裂傷、膠帶過敏'}};
function badOut(k,w,prim){
 const dryEs=keepDry(w);
 if(k==='tape'||k==='sheet')return fragile(w)?'撕除時可能傷到脆弱皮膚':k==='sheet'&&inf(w)?'有感染徵象時不要使用':'';
 if(k==='crepe')return ischaemic(w)?'灌流不足，避免壓迫':'';
 if(k==='gauze'||k==='tubular'||k==='none')return'';
 if(dryEs)return'乾焦痂先保持乾燥';
 if(k==='charcoal')return'';
 // Foam may cover hydrogel (IntraSite leaflet), so the rule against foam on a dry wound does not apply here.
 if(prim==='hydrogel'&&(k==='foam'||k==='silfoam')&&w.exudate==='None')w={...w,exudate:'Low'};
 return bad(k,w)}
function outers(prim,w){
 const ok=a=>a.filter(k=>k!==prim&&!badOut(k,w,prim)),e=w.exudate,fix=ok(['tubular','crepe','sheet','tape']);
 if(prim==='dry')return{cover:['gauze'],fix};
 if(['film','silfoam','hydrocolloid'].includes(prim))return{cover:['none'],fix:fragile(w)?['tubular']:[],self:1};
 if(['foam','super','lowadh'].includes(prim))return{cover:['none'],fix,maybe:1};
 const fl=prim==='flhydro'||prim==='flforte',c=prim==='hydrogel'&&!/eschar|necrosis/.test(w.tissue)?['film','lowadh','silfoam','foam']:prim==='hydrogel'||fl&&e==='Low'?['film','lowadh']:fl&&e==='High'?['super']:e==='High'?['super','foam']:e==='Moderate'?['silfoam','foam','super']:e==='Low'?['lowadh','silfoam','foam']:['lowadh'];
 let cover=ok(c);if(!cover.length)cover=ok(['super','lowadh']);if(has(w,'Malodour')&&prim!=='charcoal')cover.push('charcoal');
 return{cover,fix}}
function recommend(w){
 const stop=[],tips=[],e=w.exudate,fl=e==='High'?'flforte':'flhydro';let c=[];
 const spread=w.infection==='Spreading / systemic';
 if(spread)stop.push('有擴散或全身性感染徵象：今天就聯絡醫師。發燒寒顫、意識改變、呼吸急促或血壓低，請撥 000。敷料只是暫時處置。');
 if(has(w,'Heavy bleeding'))stop.push('大量或止不住的出血：直接加壓並撥 000。');
 if(has(w,'Bone / tendon exposed'))stop.push('骨頭或肌腱外露：盡快轉介，需評估深部感染或骨髓炎。');
 if(w.depth==='Base not visible')stop.push('看不到傷口底部：不要盲目填塞，轉介傷口專科評估。');
 if(eschar(w)&&inf(w))stop.push('乾焦痂合併感染徵象：當天轉介，不要自行清創或軟化。');
 else if(eschar(w)&&!perfOK(w))stop.push('灌流未確認或不足：焦痂保持乾燥，不清創，先轉介血管評估。');
 else if(keepDry(w))stop.push(ischaemic(w)||foot(w)?'缺血肢體或糖尿病足的乾焦痂：保持乾燥，不要軟化或清創，轉介評估。':'足跟的乾焦痂：保持乾燥，不要軟化或清創，足跟懸空減壓。');
 if(eschar(w)&&wet(w))stop.push('焦痂有明顯滲液就不算乾燥穩定，請當天轉介評估。');
 if(ischaemic(w))stop.push('懷疑或已知動脈灌流不足：不要加壓包紮，轉介血管評估。');
 if(w.type==='Diabetic foot ulcer')stop.push('糖尿病足潰瘍：轉介高風險足部門診，檢查脈搏與感覺，並減壓。');
 if(w.type==='Burn')stop.push('深層、感染，或位於手、足、臉、會陰的燒燙傷：轉介燒燙傷專科。');
 if(w.type==='Surgical wound'&&(w.tissue!=='Closed incision'||w.depth!=='Shallow'||wet(w)))stop.push('手術傷口裂開或滲液增加：盡快聯絡手術團隊。深層裂開、看到內臟或大量出血，撥 000。');
 if(w.tissue==='Hypergranulation')tips.push('過度增生的肉芽可能是隱性感染。用不密閉的敷料，處理摩擦和潮濕，持續不退或外觀異常要轉介。');
 if(w.type==='Venous leg ulcer')tips.push('加壓治療是關鍵，但要先測 ABPI。低於 0.9 或高於 1.3 先轉介，不要加壓。敷料更換配合繃帶時間。周圍有濕疹時，可依治療計畫用鋅糊繃帶。');
 if(w.type==='Pressure injury')tips.push('減壓比敷料重要：檢查床墊、坐墊、翻身和足跟懸空。第 3、4 期或無法分期要轉介。',...(eschar(w)?[]:['失禁的病人，臀溝或臀部一片發紅、邊緣不清楚，可能是失禁性皮膚炎，不是壓傷。']));
 if(st(w))tips.push('皮瓣能復位就輕輕復位，不要拉緊。敷料上畫箭頭標示撕除方向和日期，外層用管狀繃帶固定。不要用黏合膠條，也不要直接蓋紗布。2 週沒有進展就轉介。');
 if(w.type==='Malignant wound')tips.push('以控制滲液、異味、出血和疼痛為主，與緩和或腫瘤團隊討論。');
 if(w.depth==='Cavity')tips.push('腔洞輕輕填，不要塞緊。條狀敷料外留至少 2 cm，並記錄放入和取出的數量。');
 if(wet(w))tips.push('傷口周圍用皮膚保護膜，預防浸潤。');
 if(w.infection==='Local signs')tips.push('抗菌敷料先用 2 週再重新評估；沒有改善就轉介。');
 if(has(w,'Painful changes'))tips.push('換藥前先評估止痛，移除時用溫生理食鹽水浸濕。');
 const dryEs=keepDry(w);
 if(dryEs)c=['dry'];
 else if(has(w,'Heavy bleeding'))c=[];
 else if(w.depth==='Base not visible')c=wet(w)?['super']:['lowadh'];
 else if(inf(w))c={None:['inadine','dacc'],Low:['inadine','cadex','silver','flhydro','dacc'],Moderate:['silver','cadex','flhydro','dacc'],High:['silver','cadex','flforte','dacc']}[e];
 else if(eschar(w))c=['hydrogel'];
 else if(w.depth==='Cavity')c=wet(w)?['fibre','alginate',fl]:['hydrogel',fl];
 else if(st(w))c={None:['silcontact'],Low:['silfoam','silcontact'],Moderate:['silfoam','silcontact'],High:['silcontact','fibre']}[e].concat(wet(w)?'fibre':'lowadh');
 else if(w.tissue==='Closed incision')c={None:['lowadh','film','silcontact'],Low:['lowadh','silfoam'],Moderate:['silfoam','foam'],High:['super']}[e];
 else if(w.tissue==='Slough'||w.tissue==='Wet necrosis')c=wet(w)?['fibre',fl,'alginate']:['hydrogel',fl,'hydrocolloid'];
 else c={None:['silcontact','film','hydrocolloid','lowadh'],Low:['silfoam','foam','hydrocolloid','silcontact','tulle','lowadh'],Moderate:['silfoam','foam','fibre'],High:['fibre','alginate','super']}[e];
 if((w.type==='Burn'||w.type==='Abrasion')&&c.length)c=[c[0],'tulle',...c.slice(1)];
 if(has(w,'Minor bleeding')&&!eschar(w))c=['alginate',...c];
 c=[...new Set(c)].filter(i=>!bad(i,w)).slice(0,inf(w)?4:3);
 if(inf(w)&&c.includes(fl))tips.push('Flaminal 用在感染傷口，原廠要求有醫師監督，先跟醫師確認。');
 if(c.includes('cadex')||c.includes('inadine'))tips.push('用含碘敷料前，先問碘過敏、甲狀腺、腎臟、懷孕哺乳、lithium 和放射性碘。有任何一項，先不要用，問醫師。');
 if(c.includes('inadine')&&w.type==='Burn')tips.push('燒燙傷用 Inadine，原廠要求有醫師監督。');
 if(c.includes('inadine')&&w.infection==='Spreading / systemic')tips.push('感染嚴重時，Inadine 可能要搭配全身性抗生素，由醫師決定。');
 const clean=dryEs?['乾焦痂保持乾燥，不要浸泡或沖洗軟化。']:
  [w.depth==='Base not visible'?'看不到底部，不要加壓灌洗，先轉介評估。':'沖洗量約為每公分傷口長度 50–100 mL，力道要能帶走碎屑但不傷組織。','清洗液接近體溫，減少傷口降溫。周圍皮膚輕輕拍乾，不要摩擦傷口床。',
  'Hydrogen peroxide 和 chlorhexidine 可能傷害肉芽組織，不要例行用來沖洗開放傷口。'];
 const none=dryEs||has(w,'Heavy bleeding');
 const sol=none?[]:(inf(w)?['prontosan','octenilin','iodine','saline']:slough(w)?['prontosan','microdacyn','octenilin','saline']:['saline','water']).filter(i=>!badSol(i,w));
 const avoidSol=none?[]:Object.keys(SOL).filter(i=>i!=='iodine'||inf(w)||has(w,'Iodine caution')).map(i=>[i,badSol(i,w)]).filter(x=>x[1]);
 const avoid=Object.keys(D).filter(i=>!D[i].anti||inf(w)||i==='cadex'&&has(w,'Iodine caution')).map(i=>[i,bad(i,w)]).filter(x=>x[1]);
 if(!inf(w))tips.push('沒有感染徵象，不例行使用含銀、碘等抗菌敷料。');
 if(!inf(w)&&!eschar(w)&&w.tissue!=='Closed incision')tips.push('肉芽容易流血、滲液變多或一直不癒合，可能是早期感染，要重新評估。');
 if(inf(w)&&!eschar(w)&&w.depth!=='Base not visible')tips.push('要採傷口檢體時，先用溫的無菌生理食鹽水清洗，再從乾淨的傷口床取樣，避開膿、腐肉和壞死組織。');
 if(!st(w)&&w.type!=='Malignant wound'&&w.tissue!=='Closed incision')tips.push('4 週都沒有縮小，或外觀、位置不尋常：轉介評估，也要排除皮膚癌。');
 return{stop,tips,pick:c.map(i=>({id:i,out:outers(i,w)})),clean,avoid,sol,avoidSol};
}
/*END*/
