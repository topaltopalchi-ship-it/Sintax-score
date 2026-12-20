import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const main = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/)?.[1];
assert.ok(main, "Main app script exists.");
new Function(main);

assert.match(main, /key:"affectedVessels"[\s\S]*?type:"vessels"/);
assert.match(main, /compact\.includes\("rca"\)[\s\S]*?compact\.includes\("lad"\)[\s\S]*?compact\.includes\("lcx"\)/, "Speech parser recognizes English abbreviations for multiple vessels.");
assert.match(main, /آر\\s\*سی\\s\*ای[\s\S]*?نزولی\\s\*قدامی[\s\S]*?سیرکومفلکس/, "Speech parser accepts common Persian vessel names with flexible spacing.");
assert.match(main, /if\(q\.type==="vessels"\)\{[\s\S]*?pendingAnswerTimer=window\.setTimeout\([\s\S]*?submitAnswer\(target,text\)[\s\S]*?\},2000\);\s*return;/, "Spoken vessel selection auto-submits after two seconds of silence.");
assert.match(main, /ثبت رگ ها\|ثبت رگها\|تمام\|تموم\|پایان\|ادامه/, "Voice selection advances only after an explicit spoken confirmation.");
assert.match(main, /پس از مکث کوتاه، خودکار ثبت می‌شود/, "The app tells the doctor vessel names are automatically submitted after a short pause.");
assert.match(main, /ثبت رگ ها\|ثبت رگها\|تمام\|تموم\|پایان\|ادامه/, "The app accepts a spoken finish command for multi-vessel selection.");
assert.match(main, /\["کرونر راست","RCA"\][\s\S]*?\["نزولی قدامی چپ","LAD"\][\s\S]*?\["سیرکومفلکس","LCX"\][\s\S]*?\["تنهٔ اصلی چپ","Left Main"\]/,
  "All four major coronary arteries remain selectable regardless of dominance.");
assert.doesNotMatch(main, /\["راموس","شاخه اینترمدیت"\]/, "Ramus is represented as SYNTAX segment 12, not as a fifth major vessel option.");
assert.match(main, /\["LCX","Intermediate \/ anterolateral","12"\]/, "Intermediate/anterolateral artery remains available as segment 12.");

assert.match(main, /key:"vesselCount_"\+first/, "Only the first vessel count is initially queued.");
assert.match(main, /کامِلاً قَطْعْ شُدِه اَست/, "Total occlusion prompt marks final ayn with sukun to prevent an added vowel.");
assert.match(html, /name="lesionSegment" value="16c"/, "The manual lesion editor exposes numbered SYNTAX segments.");
assert.match(html, /value="15"> 15 شاخهٔ PDA چپ‌غالب/, "The left-dominant PDA segment is selectable.");
assert.match(main, /function selectedLesionSegments\(\)/, "A lesion can select multiple segments.");
assert.match(main, /className="syntax-segment-picker"/, "Voice segment questions render an integrated segment picker.");
assert.match(main, /className="syntax-segment-map"/, "The picker includes a coronary segment map.");
assert.match(main, /شمارهٔ سگمنت‌ها را با صدا اعلام کنید/, "The segment question explicitly offers voice selection.");
assert.match(main, /activeSegmentPicker = \{q, selected, sync\}/, "Voice and touch selections share the same active segment set.");
assert.match(main, /picker\.selected\.add\(x\)/, "Spoken segment answers are merged into the visible selection.");
assert.match(main, /Keep every segment selectable regardless of dominance/, "Dominance does not filter selectable segments.");
assert.doesNotMatch(main, /allowed\.delete\("15"\)|allowed\.delete\("16c"\)/, "No coronary segment is removed from the voice choices by dominance.");
assert.match(main, /ثبت سگمنت‌ها/, "The doctor can confirm combined voice and touch segment selections by voice.");

assert.match(main, /یا روی شماره‌ها در جدول و نقشه لمس کنید/, "The segment question explicitly offers touch selection.");
assert.match(main, /replace\(\/\(\?:نه\|نُه\)\\s\*\(\?:آ\|اِی\|ای\)\/g, "9a"\)/, "Speech input recognizes the spoken 9a segment.");

assert.match(main, /data-segment="15"/, "The map includes left-dominant PDA segment 15.");
assert.match(main, /data-segment="4"/, "The map includes right PDA segment 4.");
assert.match(main, /data-segment="16"/, "The map includes right posterolateral segment 16.");
assert.match(main, /data-segment="16a"/, "The map includes right posterolateral branch 16a.");
assert.match(main, /data-segment="16b"/, "The map includes right posterolateral branch 16b.");
assert.match(main, /data-segment="16c"/, "The map includes right posterolateral branch 16c.");
assert.match(main, /aria-label="دو درخت جداگانهٔ کرونر راست و سیستم کرونری چپ"/, "The map is explicitly identified as two separate coronary trees.");
assert.match(main, /<text x="70" y="25">RCA · RIGHT<\/text>/, "The redrawn schematic labels the isolated right coronary tree.");
assert.match(main, /<text x="330" y="25">LEFT CORONARY<\/text>/, "The redrawn schematic labels the separate left coronary tree.");
assert.match(main, /<text x="350" y="345">LAD<\/text>/, "The redrawn schematic labels the LAD branch.");
assert.match(main, /<text x="225" y="95">LCX<\/text>/, "The redrawn schematic labels the LCX branch.");
assert.match(main, /viewBox="0 0 520 360"/, "The coronary diagram uses the revised two-tree layout.");
assert.match(main, /درخت کرونر راست در سمت چپ و درخت سیستم کرونری چپ در سمت راست جدا رسم شده‌اند/, "The map explains that right and left coronary trees are visually separated.");
const mapMarkerIds = [...main.matchAll(/data-segment="([^"]+)"/g)].map(match => match[1]);
assert.equal(mapMarkerIds.length, 25, "The coronary map contains all 25 SYNTAX segment markers.");
assert.equal(new Set(mapMarkerIds).size, 25, "Every SYNTAX map segment marker is unique.");
assert.match(main, /\["RCA","Posterior descending \(PDA\)","4"\]/, "The table includes right PDA segment 4.");
assert.match(main, /\["RCA","Posterolateral from RCA","16"\]/, "The table includes right PL segment 16.");
assert.match(main, /\["RCA","Posterolateral branch 1","16a"\]/, "The table includes segment 16a.");
assert.match(main, /\["RCA","Posterolateral branch 2","16b"\]/, "The table includes segment 16b.");
assert.match(main, /\["RCA","Posterolateral branch 3","16c"\]/, "The table includes segment 16c.");
assert.match(main, /سگمنت‌های ۴ و ۱۶ تا ۱۶c/, "The picker explains dominance-dependent PDA and posterolateral anatomy.");
assert.match(main, /segment-table-row/, "A numbered segment table is rendered alongside the map.");
assert.match(main, /const isLesionSegmentQuestion=\/\^lesion\\\\d\+_segments\$\//, "Dominance-specific filtering is limited to lesion segment questions.");
assert.match(main, /if\(dominance==="چپ غالب"\)return !\["4","16","16a","16b","16c"\]\.includes\(seg\)/, "Left dominance excludes right PDA and right posterolateral segments.");
assert.match(main, /if\(dominance==="راست غالب"\)return seg!=="15"/, "Right dominance excludes the left PDA segment.");
assert.match(main, /map\.querySelectorAll\("\[data-segment\]"\)/, "The coronary map hides segments not applicable to the selected dominance.");

assert.doesNotMatch(main, /answers\.dominance==="چپ غالب"\) \["4","16"/, "Dominance does not hide unrelated segment choices.");

assert.match(main, /item\.segments\.join\("، "\)/, "The lesion summary lists every selected segment.");
assert.match(main, /editingLesionIndex>=0\)\{lesions\[editingLesionIndex\]=item/, "Existing lesions can be edited without duplicating them.");
assert.match(main, /remove\.addEventListener\("click"/, "Each lesion can be deleted independently.");


assert.match(main, /modeSelectionPending=false,?\s*questionIndex|modeSelectionPending/,
  "Wake-word flow tracks the mode selection state.");
assert.match(main, /بفرمایید؛ سینتاکس یا گزارش\\?/,
  "After Cardio wake word, the app asks SYNTAX or report.");
assert.match(main, /choice\.includes\("سینتاکس"\)/,
  "Speech can select the SYNTAX path.");
assert.match(main, /choice\.includes\("گزارش"\)/,
  "Speech can select the report path.");
assert.match(main, /function renderModeChoice\(/,
  "The mode question is also available as on-screen buttons.");
assert.match(main, /مسیر گزارش پزشکی هنوز در این نسخه پیاده‌سازی نشده است/,
  "The unfinished report workflow is disclosed honestly.");
assert.match(main, /const first=selected\[0\]/, "Ask only the first selected vessel count initially.");
assert.match(main, /addLesionQuestions\(\[\{vessel,count\}\],priorCount,isLast\)/,
  "Complete lesions for the current vessel before asking the next vessel.");
assert.match(main, /const next=selected\[currentIndex\+1\]/, "Next vessel is queued after current vessel lesions.");
assert.match(main, /یِک خَمِ نَوَد دَرَجِه یا بیشتَر[\s\S]*?سِ خَم[\s\S]*?چِهِل و پَنج تا نَوَد دَرَجِه/,
  "Tortuosity prompt states the full SYNTAX angle criteria.");
assert.match(main, /\.replace\(\/سَه\/g,"سِ"\)/, "Only the spoken TTS string changes سه to سِ.");
assert.match(main, /answers\[k\+"vessel"\]=group\.vessel/);
assert.match(main, /replace\(\/سِگْمِنْتْ\|سگمنت\/gi, "segment"\)/,
  "Speech normalizes the Persian segment transliteration to English segment.");
assert.match(main, /یک و نیم میلی‌متر یا بیشتر است/,
  "The 1.5 mm spoken prompt uses Persian words, not digits.");

assert.match(main, /ضایِعهٔ " \+ n \+ " دَر " \+ vesselName/,
  "Spoken lesion prompts identify the selected coronary vessel.");
assert.match(main, /قُطرِ " \+ vesselName/,
  "Spoken vessel diameter prompt identifies the selected vessel.");

assert.match(main, /answers\[lesionPrefix\+"totalOcclusion"\]==="بله"/);
assert.match(main, /q\.key\.endsWith\("_stenosisPercent"\) && answers\[lesionPrefix\+"totalOcclusion"\]==="بله"\) continue/, "A total occlusion skips the ordinary stenosis percentage question.");
assert.match(main, /stenosisPercent:answers\[p\+"totalOcclusion"\]==="بله"\?100:/, "A total occlusion is passed to the scoring engine as 100 percent without asking a redundant percentage question.");
assert.match(main, /if\(\/\^lesion\\d\+_segments\$\/\.test\(q\.key\)\)/, "A CTO may only select its starting segment.");

const totalOcclusion = main.indexOf('questions.push({ key: k + "totalOcclusion"');
const stenosis = main.indexOf('questions.push({ key: k + "stenosisPercent"');
const segments = main.indexOf('questions.push({ key: k + "segments"');
assert.ok(totalOcclusion >= 0 && totalOcclusion < stenosis && stenosis < segments,
  "Each lesion asks total occlusion, then stenosis, then involved segments.");

assert.match(main, /سِگْمِنْتْ/);
assert.match(main, /replace\(\/\\s\+\/g, " "\)/, "Persian prompt whitespace normalization uses a real whitespace regex.");
assert.doesNotMatch(main, /تایم‌آی‌اِم‌آی صِفْر/);
console.log("Adaptive vessel-first voice dialogue checks passed.");
