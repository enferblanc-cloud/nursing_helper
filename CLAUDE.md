# 社區護理小幫手 (nursing-helper)

A static web app for community nurses. It does two jobs:

1. Build an English home-visit note by tapping options, then copy it into the clinical record system.
2. Suggest a cleansing solution, a primary dressing and an outer dressing for a wound, and write the picks into the SKIN line of the note.

The interface is Traditional Chinese (Taiwan) with English clinical terms, and can be switched to English. The generated note is English only. Reply to the project owner in Traditional Chinese, Taiwanese tone.

## Commands

- `npm install`: once, after downloading.
- `npm run dev`: local copy at http://localhost:8787, served the way Cloudflare serves it.
- `npm test`: dressing rules over every combination of answers (about 5 million, 20-60 seconds). Run after any change to `public/rules.js`.
- `npm run test:paste`: reading a previous note. Run after any change to `public/paste.js`.
- `npm run test:ui`: browser checks. The first time, run `npx playwright install chromium`. Run after any change to the page, styles, `app.js` or `_headers`.
- `npm run deploy`: rules test, then deploy to Cloudflare. If Cloudflare is connected to the GitHub repository, a push to `main` deploys by itself, so don't also run this.

## Files

- `public/index.html`: page skeleton, warning banner, reference links in the footer.
- `public/rules.js`: dressing data (`D`), solutions (`SOL`), outer layers (`OUT`) and `recommend(w)`. No page access, so the tests can load it alone.
- `public/en.js`: English for the interface (`EN`, `EN_MORE`, patterns in `EN_PAT`), loaded before `app.js`. Not reviewed by a nurse.
- `public/paste.js`: reads a pasted previous note (`PASTE.readNote`, `findPII`, `dropPII`). No page access. Loaded before `app.js`.
- `public/app.js`: form definitions, note text, storage, events. One block, no framework, no build step.
- `public/style.css`, `public/fonts/`: styles and self-hosted fonts (OFL licences are beside them).
- `public/favicon.svg`, `public/apple-touch-icon.png`: the same icon for the browser tab and the phone Home Screen (180 px, square corners because the phone rounds them). Change both together.
- `public/_headers`: security headers and `noindex` for Cloudflare.
- `wrangler.jsonc`: Cloudflare settings. `name` must match the Worker name in the Cloudflare dashboard.

## Rules that must not be broken

- **No patient data.** No fields for names, addresses, record numbers or dates of birth. The note never names the patient. Never put real notes or patient details in code, tests, commits or issues.
- **No workplace names.** The site and repository are public. Use general names for hospitals, services, agencies and drop-off sites, never the real ones.
- **Nothing leaves the browser.** No analytics, no external fonts or scripts, no server. The page also asks the browser not to translate, spell-check online or remember typed text (`translate`, `spellcheck`, `writingsuggestions`, `autocomplete`). The policy in `_headers` blocks all of it (`connect-src 'none'`); keep it that way.
- **This is a test version.** Keep the yellow banner on every tab: not reviewed by a nurse, no patient data. Remove it only when the owner says a nurse has reviewed the dressing advice.
- **Keep `noindex`** in both `_headers` and the page. Don't add a `robots.txt` that blocks crawling, because crawlers must be able to read the `noindex`.
- **Dressing advice needs a source.** Check the manufacturer's instructions or a published guideline before you change `rules.js`, add the link to the page footer, and add a check to `tests/rules.test.mjs`. If no source covers a case, leave the product out of the suggestions.
- Rules must fail safe: dry eschar stays dry unless perfusion is confirmed and it is not infected, not on a heel, not an arterial ulcer and not a diabetic foot (`keepDry`), unseen wound bases are not packed, heavy bleeding shows the 000 warning, infection shows the referral advice. Hypergranulation never gets a film, hydrocolloid or hydrogel. The selector shows nothing until depth, and for dry eschar the heel question, has been answered. Neither has a default.

## Interface decisions

- The page opens in the simple view (`SIMPLE`, `body.simple`): one card for each system with a title and the usual answers already in place as sentences. Tap a sentence to change it; one button marks the card as checked. It should be easy enough for a Year 7 student to learn in an hour.
- The note can be copied at any time in both views, checked or not. The page only says how many cards are unchecked (`S.ok`). Don't block copying again.
- No prompt questions on the cards (such as who was present or how the visit was made), only titles and options. Safety alerts stay.
- Language: 中文 / English buttons in the header, Chinese by default, remembered in `cn-lang`. The note is English either way. Every new Chinese text needs an entry in `en.js`; the tests list the ones that are missing.
- The page title (bookmarks) is `Community Nurse Helper` and the Home Screen name is `Nurse Helper`, in both languages. The Chinese heading stays 社區護理小幫手.
- The left bar uses short English capitals (VISIT, CNS, IDC) in both languages.
- Few words, rounded fonts (Chiron GoRound TC and Nunito), soft corners, and the street picture in the header, on phones too.
- Readings (BP, HR, SpO2, BGL and so on) are never filled in beforehand, and PATH starts empty.
- 打開完整版 opens the full view and the browser remembers it. There all options stay laid out and work with one tap. Don't hide them in expandable rows. `額外項目` (extra sections) is at the very top in both views, closed until it is tapped; its closed line names the added sections. The other exceptions are the rarely used groups that are already dropdowns (Education, Communication, D/C handover).
- The nurse uses it on a phone, so check 340 and 390 px first. Nobody should have to fill the note from top to bottom: the left bar (`#jump`) is always in view, lists every system, and shows the questions of the current one. 找項目 opens the whole list with a search. From 1000 px the whole list stays open.
- Simple enough for a few taps, clean and professional, clear sections and large text. Indigo with apricot. No green.
- Defaults have a dashed frame until the nurse confirms them. `DEF` applies to both views. `DEFS` adds meal prep, medication, aid, falls and living with family in the simple view only, because each card is meant to be checked there. PATH has no defaults, and PLAN has only the weekly weight.
- Buttons are at least 44 px high. Nothing may scroll sideways at 340 px.

## Note format

Order: opening line, CNS, CVS/RESP, GIT/RENAL, MED, MOB, SKIN, SOCIAL, PATH, PLAN. Short sentences with abbreviations. In the copied text the headings are bold and PLAN is bold and underlined; plain text is copied beside it.

Fixed wording and behaviour, set by the project owner. Don't rephrase:

- `Meds given as per MAR from lockbox`; `Has adequate med supply at home`; opioid count `Endone 5mg=5tabs left`.
- `Telehealth completed with patient` / `... with patient and family`.
- `SW to be ax for ...`.
- `BNO day 3`; `Prompted Coloxyl & Senna/Movicol`. Diarrhoea asks for Bristol type 1-7 and times per day.
- Any fall asks for the VHIMS number and what the nurse did.
- Normal findings are left out and only problems are written: SOB, chest pain, oedema, cough, nausea, urinary symptoms, recent falls, orientation, regular bowels, no wound infection. Kept when normal: `Engaged well in conversation`, `Sleeps well`, `Denied pain` (chosen by default), `Conx 2`, `D+I`, appetite, meals, meds, mobility, shower and who the patient lives with.
- CVS/RESP `Nil issues noted` is written when all of it is normal. It replaces the separate answers, and the other way round.
- There is no OBS section. BP, postural BP (PBP), HR, RR, SpO2 and temperature sit in CVS/RESP, and BGL in GIT/RENAL.
- CNS has NESB with a typed language, then `Requires interpreter`, `Family assists in interpretation` or `Pt can communicate in simple English`. Pain goes: reports pain, then one typed place, then two scores, at rest and when mobilising: `Reports pain to R knee - 2/10 at rest, 7/10 when mobilising`. Place and scores show only once pain is reported. The wound location is one typed box.
- IDC and SPC, in this order: `Insertion site - clean and intact.` `Urine - clear and in yellow colour.` `Bag last changed on (date).` Problems use the same form, such as `Urine - cloudy and sediment`.
- Appetite is good, fair or poor. Poor asks about supplements and a dietitian.
- Walking aids include SPS, crutches, 2WF, 4WF, Sara Stedy and hoist. Sara Stedy or hoist clears `Indep` and asks for the level.
- PLAN: `Weekly weight on Thu on Service scale` (written by default, left out on the day of discharge) / `Weekly weight on Tue on own scale`; `Next wound dx due on (date)`. A dressing change is by the nurse unless the patient or family is picked.
- Shower: if nobody helps, refer to a PCA agency, 3 days a week with incontinence and 2 without, `Agency PCA x2/7 until (date)`. On follow-up visits SKIN says only whether it is in place and until when. PLAN never repeats the date.
- On the day of discharge, SOCIAL has `Discharge today. Suggested pt to see GP in one week.` and PLAN has only `Discharge today.`, written automatically. Undoing the discharge brings the plan back.
- Sentences don't start with `Pt`, except where it would be unclear who is meant (`Pt did not take med`, `Pt verbalised understanding`).
- PATH: after `Blood taken`, where it was dropped is a typed box (`Blood taken and dropped at ...`). Left empty, the note says only `Blood taken.` Don't list real sites.
- There is no identity, consent or allergy checklist, no next visit date in PLAN and no 24-hour urine jug. They were removed on request.
- Iodosorb and Inadine are listed by product name. Both are suggested only with infection signs and never with the iodine caution flag or a skin tear. Inadine is only for shallow wounds with no or low exudate, without slough. The contraindications follow the Solventum 2024 leaflet; the limit of 4 dressings is from NHS Grampian, not the leaflet.
- A wound type is listed in `TYPE` (`app.js`) and in `TYPES` (`tests/rules.test.mjs`). Abrasion gets the same dressing order as Burn, without the burns referral.
- Paraffin gauze is suggested only for clean shallow wounds. Zinc paste bandage and combine pad can be recorded but are never suggested.
- Hydrogel follows the product leaflets: allowed on slough with poor perfusion, changed at least every 3 days on necrotic or sloughy wounds. Foam may cover it, but not on necrotic tissue. The dry eschar rule above still applies.
- Crepe bandage is marked as not for routine use. Prontosan soaks for at least 15 minutes, as in its leaflet.
- No Mesalt and no metronidazole gel.
- No medical-grade honey. Flaminal Hydro is for low to moderate exudate and Flaminal Forte for moderate to high. On an infected wound the manufacturer requires medical supervision, so the page says to check with the doctor.

## Previous note (preview, not approved for the public site)

- A pasted note is read by fixed rules, without AI, and replaces the draft (with undo). The pasted text is cleared at once and what was read (`PREV`) stays in memory only, never in storage.
- Carried over, marked 上次 until checked (`S.last`): who manages meds, mobility and aid, shower help, who the patient lives with, services, language, continence, catheter and its dates, wound type and place, monitoring and weekly weight.
- Never carried over, only shown beside the question: pain, readings, how the wound looks, the dressing used, bowels, appetite, mood, skin, falls, opioid counts. The usual answer is taken out when the old note reported a problem.
- Two different answers, or doubt (`DOUBT`: removed, previously, if, no ...), means nothing is carried over. What the rules can't read stays as the nurse's own sentence in the card of its system (`PREV.old`): background gets 保留 / 不要 and goes to that card's Other field, findings of that day only 看過了. It is never dropped silently.
- Self-harm, allergies, fluid and BP limits, bleeding and the like (`RISK`) are always shown at the top as well.
- `tidy()` expands abbreviations and fixes spelling. `APART` holds real words that must not be corrected into another one.
- Names, phone numbers, dates of birth, addresses and record numbers stop the reading until they are removed. The check can't find them all.

## One-page preview (previews/inplace, not served, not approved)

- A second try at the previous note, after the owner found the cards no faster. `blanks.js` sorts the old note under the owner's headings and order, keeps its words, and puts a blank in place of whatever may differ today. No cards, lists or keep buttons.
- An empty blank is copied as `____` with the name of what is missing, never as last time's answer. One tap may repeat words, never a measurement (`__`).
- History, limits, allergies and resuscitation status (`PAST`, `LIMIT`) are never turned into a blank.
- A heading the old note lacks gets the owner's usual sentence (`USUAL`) as an outlined blank that must be confirmed. What no rule knows is underlined with dots.
- `notes.mjs` holds made-up notes with `{{ }}` around what may change; `node previews/inplace/score.mjs B` shows what was missed. `npm run test:paste` covers it. `build.sh <out>` makes the page.

## Checks on the answers

- `CLASH`: choosing Bed bound (or any level except Indep) or Confused takes out confirmed "independent" answers that no longer fit and reopens their card. Choosing the answer again afterwards keeps it.
- `alerts()` warns about readings outside the Between the Flags yellow and red zones (adult). They are general limits, so the text says to compare with the patient's usual readings and care plan.
- `alerts()` also runs `bad()` on dressings recorded by hand, with unknown answers counted as harmless.
- The dressing selector never overwrites a note that was edited by hand.

## How the code works

- A field is `[key, label, kind, options, extras]`. In `extras`, `t` turns the answer into note text, `j` joins it to the previous sentence, `if` decides whether to show it, `pre` lets it be saved in a preset, `ph` is the placeholder.
- A label is English, then Chinese. `cut()` splits it at the first Chinese character, so keep all English text before that.
- A note can hold up to 8 wounds: `S.v.wound`, `S.v.wound2`, ... counted by `S.wn`. `S.dw` is the wound the dressing selector fills in, and `S.dd` keeps the selector answers of the others. Allergy and iodine flags (`PAT`) belong to the patient and follow to every wound. With one wound the note says `Wound:`, with several `Wound 1:`, `Wound 2:`. PLAN has one date line unless the date or the person differs.
- `navMap()` builds the left bar from `secs()`. `NAME` holds short names for it (about 10 letters, to fit a phone); an empty name leaves a question out. `WORDS` adds search words.
- `BASE` is the main form, `MOD` the optional sections, `DD` the dropdown groups.
- Storage: `sessionStorage` `cn-draft` (current note, gone when the tab closes); `localStorage` `cn-presets`, `cn-phrases`, `cn-bag`, `cn-nodef`, `cn-full` (full view chosen), `cn-lang` (language).
- `S.ver` is the version of the saved draft. When you rename or remove an answer or change its shape, raise the version and add a step to the `upgrade` chain so that open drafts still work. Saved presets are cleaned where `P` is loaded.
