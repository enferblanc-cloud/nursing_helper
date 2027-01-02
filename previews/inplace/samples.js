// Made-up notes to try the preview with.
{const N=[['太太的格式',`RN HV completed at pt's home. Wife was present.

CNS: Engaged well in conversation. Sleeps well. Reports pain to L lower leg - 3/10 at rest, 6/10 when mobilising.

CVS/RESP: BP 142/78. HR 76. SpO2 96% on RA.

GIT/RENAL: Conx 2. Good appetite. Family assists in meal prep. BNO day 3. Prompted Movicol.

MED: Indep with med via dosette box packed by family. Has adequate med supply at home.

MOB: Indep with 4WF.

SKIN: D+I. Shower with assistance of family.
Wound: Venous leg ulcer to L lower leg. L 4.5 x W 3 x D 0.2 cm. Wound bed slough and granulating. Moderate exudate (serous). No clinical signs of infection. Cleansed with Prontosan. Primary dressing: Flaminal Hydro. Secured with superabsorbent pad and tubular bandage.

SOCIAL: Home with wife. No official services.

PLAN
Monitor pain, bowels and wound.
Weekly weight on Thu on Service scale.
Next wound dx due on 05/01/2027.`],
['寫得很亂',`hv. dtr home. a+o, nil pain, slept ok
bp 126/68 p 74 sats 98 ra t 36.2
bgl 11.2 before lunch
bo today, eating half meals
indep w sps, nil falls
legs swollen ++ both, tubigrip on
lives w dtr, chsp cleaner
gp appt thurs, ring pharmacy re insulin script`],
['整段沒標題',`I visited the patient at home this morning and her husband was present. She was alert and chatting and told me that she slept badly because of her hip. Her blood pressure was 148/84 and pulse 88. She has not opened her bowels for three days and I encouraged her to take Movicol. Her appetite is reduced but she is drinking well. She walks with a four wheel walker with supervision. Her husband manages her medications from a Webster-pak. I changed the dressing on her right shin, which was clean with a small amount of ooze. She lives with her husband and they have council cleaning every fortnight. I will take bloods at the next visit.`],
['別的標題',`GENERAL: Seen in lounge, looks brighter than last week.
COMMS: Mandarin speaking, phone interpreter used.
PAIN: Denies.
CARDIAC: Nil chest pain or palpitations. Mild ankle swelling. On warfarin, INR 2.4 on 29/12.
DIET: Soft diet. Managing three small meals. Wt up 0.6kg.
ELIMINATION: Continent. BO daily.
ADLs: Independent with shower chair.
MEDICATIONS: Daughter fills dosette box. Norspan 5mcg patch changed Monday.
WOUNDS: L) lower leg venous ulcer. Improving, 2.2 x 1.4cm. Compression bandage reapplied.
HOME: Two storey house, lives with daughter and grandchildren.
FOLLOW UP: INR due 5/1. Vascular clinic 12/1 at 2pm.`]];
const e=document.getElementById('ex');e.append('假紀錄：');for(const[n,t]of N){const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>{document.getElementById('t').value=t};e.append(b)}}
