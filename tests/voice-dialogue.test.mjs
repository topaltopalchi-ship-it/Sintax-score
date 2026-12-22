// Six-digit code capture regression coverage.
import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const publicHtml = fs.readFileSync("public/index.html", "utf8");
assert.match(html, /<style>[\s\S]*?<\/style>\s*<\/head>\s*<body>/, "The stylesheet must close before the body so the browser renders the app markup.");
assert.match(publicHtml, /id="reportDictation" type="hidden"/, "Cloudflare serves the compact single-line report answer field.");
assert.match(publicHtml, /let reportPatientStepIndex=0, reportPatientAwaitingConfirmation=false/, "Cloudflare serves the physician-confirmation patient dialogue state.");
assert.match(publicHtml, /reportQueuePatientField\(heard\);return;/, "Cloudflare routes each spoken patient answer directly to its field.");
assert.doesNotMatch(publicHtml, /<textarea id="reportDictation"/, "Cloudflare does not serve the removed multiline dictation box.");
assert.match(html, /\.report-dialogue,\.report-actions,\.report-ptca,footer(?:,[.#\w-]+)*\{display:none!important\}/, "Diagnostic print CSS hides the dialogue and paused PCI controls, as well as non-print UI.");
assert.doesNotMatch(publicHtml, /ثبت ضایعه عروق کرونر|name="lesionSegment"|id="addLesion"/, "Cloudflare must not retain the legacy manual lesion-entry form.");
const main = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/)?.[1];
assert.ok(main, "Main app script exists.");
new Function(main);
assert.match(main, /function reportCommitLivePreview\(\)/, "Final recognition preserves live text already visible in the patient field.");
assert.match(main, /reportCommitLivePreview\(\)/, "Patient final results release the preview without restoring the previous field value.");

assert.match(main, /key:"affectedVessels"[\s\S]*?type:"vessels"/);
assert.match(main, /ذخیره کن\|ذخیره\|سیو کن\|save\|save segments\|confirm segments/, "The segment picker accepts a spoken save command in Persian and English.");
assert.match(main, /say “Save” or “Save segments” to confirm/, "The English segment picker explains the spoken save command.");
assert.match(main, /بگویید «ذخیره کن» تا ثبت شوند/, "The Persian segment picker explains the spoken save command.");

const interpretStart = main.indexOf("function interpretAnswer");
const interpretEnd = main.indexOf("\n  function ", interpretStart + 10);
assert.ok(interpretStart >= 0 && interpretEnd > interpretStart, "The answer interpreter is available for focused regression tests.");
const interpretAnswerEnglish = new Function("currentLanguage", "normalizeSpeech", "answers", main.slice(interpretStart, interpretEnd) + "; return interpretAnswer;")(
  "en", value => String(value).normalize("NFKC"), {}
);
assert.equal(interpretAnswerEnglish({type:"dominance"}, "راست غالب"), "راست غالب",
  "The English Right dominant button's canonical value is accepted and advances the SYNTAX dialogue.");
assert.equal(interpretAnswerEnglish({type:"dominance"}, "چپ غالب"), "چپ غالب",
  "The English Left dominant button's canonical value is accepted and advances the SYNTAX dialogue.");
assert.equal(interpretAnswerEnglish({type:"dominance"}, "right dominant"), "راست غالب",
  "Spoken English right dominance remains accepted.");
assert.equal(interpretAnswerEnglish({type:"dominance"}, "left dominant"), "چپ غالب",
  "Spoken English left dominance remains accepted.");

assert.match(main, /compact\.includes\("rca"\)[\s\S]*?compact\.includes\("lad"\)[\s\S]*?compact\.includes\("lcx"\)/, "Speech parser recognizes English abbreviations for multiple vessels.");

const vesselParser = new Function("currentLanguage", "normalizeSpeech", "answers", main.slice(interpretStart, interpretEnd) + "; return interpretAnswer;")(
  "en", value => String(value).normalize("NFKC"), {}
);
assert.equal(vesselParser({type:"vessels"}, "RCA, LAD, LCX"), "RCA, LAD, LCX",
  "The exact values submitted by the English multi-select controls are accepted.");
assert.equal(vesselParser({type:"vessels"}, "R C A and L A D"), "RCA, LAD",
  "Letter-spaced English abbreviations are accepted from mobile speech recognition.");
assert.equal(vesselParser({type:"vessels"}, "right coronary artery and left anterior descending artery"), "RCA, LAD",
  "Full English coronary artery names are accepted.");
assert.equal(vesselParser({type:"vessels"}, "left circumflex and left main"), "LCX, Left Main",
  "English circumflex and left-main names are accepted.");
const segmentParser = vesselParser;
assert.equal(segmentParser({type:"segments",key:"lesion1_segments"}, "1.2.6"), "1, 2, 6",
  "Dotted numeric segment sequences are parsed as separate segment numbers.");
assert.equal(segmentParser({type:"segments",key:"lesion1_segments"}, "one point two point six"), "1, 2, 6",
  "English spoken number words separated by point are parsed.");
assert.match(main, /numbersAndSave[\s\S]*?pendingAnswerText\.replace[\s\S]*?submitAnswer\(q,\[\.\.\.picker\.selected\]/,
  "A spoken sequence followed by save is parsed, added to the selection, and submitted immediately.");


const vesselsStart = main.indexOf('    if (q.type === "vessels") {', interpretStart);
const vesselsEnd = main.indexOf('\n    if (q.type === "text" && q.key.endsWith("_sideBranch"))', vesselsStart);
assert.ok(vesselsStart >= 0 && vesselsEnd > vesselsStart, "The affected-vessel parser is isolated for regression tests.");
const interpretVesselsEnglish = new Function("currentLanguage", "normalizeSpeech", "answers", main.slice(interpretStart, interpretEnd) + "; return interpretAnswer;")(
  "en", value => String(value).normalize("NFKC"), {}
);
const vesselQuestion = {type:"vessels"};
assert.equal(interpretVesselsEnglish(vesselQuestion, "RCA, LAD"), "RCA, LAD",
  "The exact canonical values submitted by the English vessel-selection buttons are accepted.");
assert.equal(interpretVesselsEnglish(vesselQuestion, "Right coronary artery and left anterior descending artery"), "RCA, LAD",
  "Full English coronary artery names are accepted together.");
assert.equal(interpretVesselsEnglish(vesselQuestion, "LCX and left main"), "LCX, Left Main",
  "English LCX and left-main names are accepted together.");
assert.equal(interpretVesselsEnglish(vesselQuestion, "R C A, L A D"), "RCA, LAD",
  "Letter-by-letter spoken coronary abbreviations are accepted.");
assert.equal(interpretVesselsEnglish(vesselQuestion, "I am not sure"), null,
  "Unrecognized speech does not silently select a vessel.");
assert.match(main, /آر\\s\*سی\\s\*ای[\s\S]*?نزولی\\s\*قدامی[\s\S]*?سیرکومفلکس/, "Speech parser accepts common Persian vessel names with flexible spacing.");
assert.match(main, /if\(q\.type==="vessels"\)\{[\s\S]*?pendingAnswerTimer=window\.setTimeout\([\s\S]*?submitAnswer\(target,text\)[\s\S]*?\},8000\);\s*return;/, "Spoken vessel selection auto-submits after eight seconds of silence.");
assert.ok(main.includes(String.raw`const command=normalizeSpeech(part).toLowerCase().replace(/[\u200c\u200fـ]/g," ").replace(/\s+/g," ").trim();`), "Spoken segment finish commands normalize real whitespace and Persian joiners.");
assert.match(main, /ثبت رگ ها\|ثبت رگها\|تمام\|تموم\|پایان\|ادامه/, "Voice selection advances only after an explicit spoken confirmation.");
assert.match(main, /پس از مکث کوتاه، خودکار ثبت می‌شود/, "The app tells the doctor vessel names are automatically submitted after a short pause.");
assert.match(main, /ثبت رگ ها\|ثبت رگها\|تمام\|تموم\|پایان\|ادامه/, "The app accepts a spoken finish command for multi-vessel selection.");
assert.match(main, /\["کرونر راست","RCA"\][\s\S]*?\["نزولی قدامی چپ","LAD"\][\s\S]*?\["سیرکومفلکس","LCX"\][\s\S]*?\["تنهٔ اصلی چپ","Left Main"\]/,
  "All four major coronary arteries remain selectable regardless of dominance.");
assert.doesNotMatch(main, /\["راموس","شاخه اینترمدیت"\]/, "Ramus is represented as SYNTAX segment 12, not as a fifth major vessel option.");
assert.match(main, /\["LCX","Intermediate \/ anterolateral","12"\]/, "Intermediate/anterolateral artery remains available as segment 12.");

assert.match(main, /key:"vesselCount_"\+first/, "Only the first vessel count is initially queued.");
assert.match(main, /کامِلاً قَطْعْ شُدِه اَست/, "Total occlusion prompt marks final ayn with sukun to prevent an added vowel.");
assert.match(main, /className="syntax-segment-picker"/, "Voice segment questions render an integrated segment picker.");
assert.match(main, /syntax-segment-map|syntaxscore\.org\/images\/lefth\.png|syntaxscore\.org\/images\/righth\.png/, "The SYNTAX segment question displays the official dominance-specific coronary diagrams.");
assert.match(html, /syntax-segment-map-frame|segment-map-hotspot/, "The published page contains the interactive coronary diagram layer.");
assert.match(main, /className="syntax-segment-table"/, "The segment picker retains the selectable segment list.");
assert.match(main, /class="segment-checkbox"/, "The selectable segment list displays visible checkboxes.");
assert.match(main, /mapImage\.src=dominance==="چپ غالب"\?"https:\/\/syntaxscore\.org\/images\/lefth\.png":"https:\/\/syntaxscore\.org\/images\/righth\.png"/, "The image follows the selected left/right dominance.");
assert.match(main, /mapImage\.loading="eager"/, "The active segment diagram loads immediately instead of waiting for lazy loading.");
assert.match(main, /segment-map-image-fallback/, "If the official diagram cannot load, the app explains that voice and list selection remain available.");
assert.match(main, /setAttribute\("class","segment-map-hotspot"\)/, "Every applicable diagram segment has a touch hotspot.");
assert.match(main, /"13":\[211,118\].*"14":\[237,132\].*"15":\[291,192\]/, "Left coronary diagram hotspots align with official segment marker positions.");
assert.match(main, /"16c":\[166,116\]/, "Right-dominance RCA branch hotspot aligns with the official diagram.");
assert.match(main, /panel\.querySelectorAll\("\[data-segment\]"\)/, "A shared selection sync updates both map hotspots and list rows.");
assert.match(main, /heading\.textContent=currentLanguage==="en"\?"Identify affected segments[\s\S]*?بگویید «ذخیره کن» تا ثبت شوند/, "The segment picker explains voice, diagram touch, and checkbox selection.");

assert.match(main, /className="syntax-segment-map"/, "The picker includes the coronary segment map.");
assert.match(main, /Identify affected segments by speaking the numbers[\s\S]*?ذخیره کن/, "The segment question explicitly offers voice, diagram touch, and checkbox-list selection in both languages.");
assert.match(main, /activeSegmentPicker = \{q, selected, sync\}/, "Voice, diagram and list selections share the same active segment set.");
assert.match(main, /picker\.selected\.add\(x\)/, "Spoken segment answers are merged into the visible selection.");
assert.match(main, /if \(\/\^lesion\\d\+_segments\$\/\.test\(q\.key\s*\|\|\s*""\)\)/, "Spoken lesion segment parsing applies the selected dominance.");
assert.match(main, /const notApplicable = dominance === "چپ غالب"/, "Spoken segment choices exclude left-inapplicable right PDA/PL branches.");
assert.match(main, /dominance === "راست غالب" \? new Set\(\["15"\]\)/, "Spoken segment choices exclude left PDA in right dominance.");
assert.match(main, /ثبت سگمنت‌ها/, "The doctor can confirm combined voice and touch segment selections by voice.");

assert.match(main, /replace\(\/\(\?:نه\|نُه\)\\s\*\(\?:آ\|اِی\|ای\)\/g, "9a"\)/, "Speech input recognizes the spoken 9a segment.");








assert.doesNotMatch(main, /answers\.dominance==="چپ غالب"\) \["4","16"/, "Dominance does not hide unrelated segment choices.");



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
assert.match(main, /const reportSections=/, "The five-part angiography report dialogue is available.");
assert.match(main, /function reportGetFullTranscript\(\)[\s\S]*?reportSections\.map\(section=>[\s\S]*?join\("\\n"\)/, "The report review combines every saved section with the current dictation.");
assert.doesNotMatch(html, /id="reportGeneralReview"/, "The global all-fields report review box is removed from the dialogue.");
assert.match(main, /const ambiguousKeys=Object\.keys\(counts\)\.filter\(key=>counts\[key\]>1\)/, "Repeated values for one destination are flagged for clinician review rather than silently chosen.");

assert.match(main, /reportTranscripts\[section.key\]=text/, "Each section preserves the physician original dictation.");
assert.match(main, /هیچ درصد تنگی یا مشخصه ضایعه‌ای به‌صورت خودکار حدس زده نشد/, "Uncertain lesion details are never guessed into structured fields.");
assert.match(main, /explicitAllNormal&&!exclusion&&!lesionMention/, "All-vessels-normal is applied only to an explicit unqualified normal statement.");
assert.match(main, /reportStart\(\);status\("گزارش آنژیوگرافی فعال شد/, "The report mode launches the five-section report workflow.");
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
assert.match(main, /if\(\/\^lesion\\d\+_segments\$\/\.test\(q\.key\)\)\{\s*const prefix=q\.key\.replace\("_segments",""\);\s*const chosen=String\(answer\)\.split\(","\)/, "A CTO may only select its starting segment.");

const totalOcclusion = main.indexOf('questions.push({ key: k + "totalOcclusion"');
const stenosis = main.indexOf('questions.push({ key: k + "stenosisPercent"');
const segments = main.indexOf('questions.push({ key: k + "segments"');
assert.ok(totalOcclusion >= 0 && totalOcclusion < stenosis && stenosis < segments,
  "Each lesion asks total occlusion, then stenosis, then involved segments.");

assert.match(main, /سِگْمِنْتْ/);
assert.match(main, /replace\(\/\\s\+\/g, " "\)/, "Persian prompt whitespace normalization uses a real whitespace regex.");
assert.doesNotMatch(main, /تایم‌آی‌اِم‌آی صِفْر/);

assert.match(main, /const review=\$\("reportFindingsReview"\),raw=reportGetFullTranscript\(\)/, "Findings review analyzes the complete report including unsaved current dictation.");
assert.match(html, /id="reportAnalyzeFindings"/, "The angiography findings review action is available.");
assert.match(main, /function reportFindStenosisCandidates/, "Finding extraction uses a dedicated conservative parser.");
assert.match(main, /آیا پزشک تأیید می‌کند/, "No stenosis suggestion is written without explicit physician confirmation.");
assert.match(main, /if\(input\.value\.trim\(\)&&!confirm/, "Existing stenosis values require replacement confirmation.");

const parserStart = main.indexOf("const reportVesselAliases=");
const parserHelpersEnd = main.indexOf("const reportSectionFieldSpecs", parserStart);
const stenosisParserStart = main.indexOf("function reportFindStenosisCandidates", parserHelpersEnd);
const stenosisParserEnd = main.indexOf("function reportRenderFindingsReview", stenosisParserStart);
assert.ok(parserStart >= 0 && parserHelpersEnd > parserStart && stenosisParserStart > parserHelpersEnd && stenosisParserEnd > stenosisParserStart, "The review parser and its isolated helpers are present.");
const stenosisParserSource = main.slice(parserStart, parserHelpersEnd) + main.slice(stenosisParserStart, stenosisParserEnd);
const { reportFindStenosisCandidates } = new Function("const $=()=>({addEventListener(){}});\n" + stenosisParserSource + "; return { reportFindStenosisCandidates };")();
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70% stenosis").map(x => [x.name, x.percent]), [["Proximal LAD", 70]]);
assert.deepEqual(reportFindStenosisCandidates("Mid RCA 80 percent stenosis").map(x => [x.name, x.percent]), [["Mid RCA", 80]]);
assert.deepEqual(reportFindStenosisCandidates("Proximal LCX ۷۵ درصد").map(x => [x.name, x.percent]), [["Proximal LCX", 75]]);
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70% and Mid RCA 80%").map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Mid RCA", 80]], "Explicitly paired vessel names and percentages can be reviewed as separate candidates.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70%, Mid RCA 80%").map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Mid RCA", 80]], "Comma-separated English multi-vessel findings are paired in order.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70%، Mid RCA 80%").map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Mid RCA", 80]], "Persian comma punctuation does not hide an explicit percentage.");
assert.deepEqual(reportFindStenosisCandidates("قسمت ابتدایی رگ نزولی قدامی چپ ۷۰ درصد و قسمت میانی RCA ۸۰ درصد").map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Mid RCA", 80]], "Persian vessel wording with explicit percentages maps each lesion separately.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70%, Mid RCA normal").map(x => [x.name, x.percent]), [["Proximal LAD", 70]], "An explicitly normal second vessel does not suppress a separate stenotic vessel.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70% and Mid RCA"), [], "A vessel without its own percentage makes the multi-vessel statement ambiguous.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70% and Mid RCA 80% and Distal LCX 60%").map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Mid RCA", 80], ["Distal LCX", 60]], "Three explicit lesion pairs are supported.");
const repeatedSameSegment = reportFindStenosisCandidates("Proximal LAD 70%, Proximal LAD 80%");
assert.deepEqual(repeatedSameSegment.map(x => [x.name, x.percent]), [["Proximal LAD", 70], ["Proximal LAD", 80]], "Repeated same-segment lesions remain separate candidates instead of being discarded.");
assert.ok(repeatedSameSegment.every(x => x.sourceText && x.sourceText.includes("Proximal LAD")), "Each repeated lesion retains its own source transcript excerpt.");
assert.match(main, /ضایعه مستقل احتمالی/);
assert.match(main, /فهرست ضایعات مستقل تأییدشده/);
assert.match(main, /این مورد وارد محاسبه امتیاز SYNTAX نمی‌شود/);
assert.match(main, /reportMultiLesionRecords\.push/);
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 120%"), [], "Out-of-range percentages are rejected.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD 70% except"), [], "Exception wording suppresses suggestions.");
assert.deepEqual(reportFindStenosisCandidates("LAD lesion without a stated percentage"), [], "Missing percentages are never inferred.");


assert.deepEqual(reportFindStenosisCandidates("قسمت ابتدایی رگ نزولی قدامی چپ ۷۰ درصد تنگی دارد").map(x => [x.name, x.percent]), [["Proximal LAD", 70]], "Persian proximal LAD wording maps to its matching form row.");
assert.deepEqual(reportFindStenosisCandidates("قسمت میانی رگ نزولی قدامی چپ ۶۰ درصد").map(x => [x.name, x.percent]), [["Mid LAD", 60]], "Persian mid LAD wording maps to its matching form row.");
assert.deepEqual(reportFindStenosisCandidates("قسمت انتهایی RCA ۸۰ درصد").map(x => [x.name, x.percent]), [["Distal RCA", 80]], "Persian/English mixed distal RCA wording is recognized.");
assert.deepEqual(reportFindStenosisCandidates("ابتدای شریان سیرکومفلکس چپ ۷۵ درصد").map(x => [x.name, x.percent]), [["Proximal LCX", 75]], "Persian circumflex wording maps conservatively.");
assert.deepEqual(reportFindStenosisCandidates("رگ نزولی قدامی چپ ۷۰ درصد"), [], "A vessel without a specified segment is not assigned to proximal, mid, or distal.");
assert.deepEqual(reportFindStenosisCandidates("Proximal LAD normal 70%"), [], "Normal/stenosis contradictions are not proposed.");


assert.match(main, /if\(reportDetailPending\)\{\$\("reportSectionStatus"\)\.textContent=/, "A second lesion cannot overwrite an active follow-up session before the first lesion details are completed.");
assert.match(main, /const detailFields=\[/, "After a stenosis is confirmed, the app checks the related lesion-detail fields.");
assert.match(main, /function reportAskNextDetail\(/, "Missing vessel details are asked one field at a time.");
assert.match(main, /function reportCommitDetail\(/, "A separate handler parses and commits each follow-up answer.");
assert.match(main, /if\(reportDetailPending\)\{/, "Follow-up speech is intercepted before general report dictation.");
assert.match(main, /reportDetailPending\.fields\.shift\(\);reportAskNextDetail\(\)/, "Each lesion detail answer is saved and the next question is asked automatically.");
assert.match(html, /id="reportSubmitDetail"/, "The physician can submit a typed follow-up answer.");
assert.match(main, /reportAskNextDetail\(\);/, "The workflow advances to the next missing detail after confirmation.");

assert.match(main, /candidate\.index\+field\.suffix/, "Missing detail checks are scoped to the confirmed vessel row.");
assert.match(main, /const field=reportDetailPending\.fields\[0\]/, "The follow-up asks only the next missing field.");
assert.match(main, /value\.includes\("نامشخص"\)/, "The physician can explicitly mark an unknown detail instead of guessing.");

assert.match(html, /id="reportPciRows"/, "PCI details have a dedicated per-intervention table.");
assert.match(html, /id="reportAddPciRow"/, "The physician can add a separate row for each PCI intervention.");
assert.match(main, /function reportAddPciRow\(/, "PCI intervention rows are created through a dedicated row builder.");
assert.match(main, /const fields=\["vessel","balloonDiameter","balloonLength","balloonPressure","inflations","stentDiameter","stentLength","stentPressure","postDilation","otherDevices","outcome"\]/, "Each PCI row contains vessel, balloon, stent, pressure, inflation, post-dilation, device and outcome fields.");
assert.doesNotMatch(main.slice(main.indexOf("const reportSections="), main.indexOf("function reportSpeakPrompt")), /key:"pci"/, "The diagnostic angiography voice dialogue excludes the paused PCI section.");
assert.match(html, /هر ردیف مربوط به یک مداخله روی یک رگ\/ضایعه است/, "The form explains that each PCI row is linked to its vessel/lesion.");
assert.match(html, /هر وسیله را در نوبت جداگانه دیکته کنید و نام همان رگ را تکرار کنید/, "The form explains how to dictate multiple PCI devices as separate rows without merging ambiguous sizes.");
assert.match(main, /const prompt=step\?[\s\S]*?section\.enPrompt\|\|section\.prompt/, "Patient steps use their own prompt while other report sections retain localized prompts.");
assert.match(main, /reportPciRows"\)\.innerHTML="";reportAddPciRow\(\)/, "Clearing the report resets PCI rows to one blank intervention row.");

assert.match(main, /enTitle:"Patient information"/, "The angiography report dialogue provides an English section title.");
assert.match(main, /enPrompt:"Give the items in order, without saying any labels, pausing briefly between items: first the full patient name; second age as a number; third file number; fourth patient code; fifth cardiologist name only; sixth resident name only\./, "Patient information uses the six-step unlabeled English intake prompt.");
assert.match(main, /const prompt=step\?step\.prompt:\(section\.enPrompt\|\|section\.prompt\)/, "Report dialogue retains section-specific prompts without speaking them.");
assert.match(main, /if\(reportModeSelected\) reportSpeakPrompt\(\)/, "Changing language refreshes the active report prompt and spoken language.");
assert.match(main, /Angiography report voice and text dialogue/, "Report dialogue heading has an English translation.");
assert.match(main, /Add intervention row/, "PCI row action has an English translation.");
assert.match(main, /Each row represents one intervention on one vessel\/lesion/, "PCI instructions are translated into English.");

assert.match(main, /function reportInferNarrativeFields\(sectionKey,raw\)/, "Free-form physician dictation has a dedicated narrative extraction layer.");
assert.doesNotMatch(html, /id="reportAnalyzeSection"/, "The bulk full-report analysis button is removed.");
const narrativeStart=main.indexOf("function reportInferNarrativeFields");
const narrativeEnd=main.indexOf("\n  function reportParseSectionFields",narrativeStart);
assert.ok(narrativeStart>=0&&narrativeEnd>narrativeStart,"Narrative extraction helper is isolated for regression tests.");
const narrativeSource=main.slice(narrativeStart,narrativeEnd);
const reportSectionFieldSpecs={
  patient:[{key:"age",label:"Age"}],
  history:[{key:"ef",label:"EF"},{key:"sys",label:"Systolic"},{key:"dias",label:"Diastolic"},{key:"lvSize",label:"LV size"}],
  equipment:[{key:"approach",label:"Approach"},{key:"jl",label:"JL"},{key:"jr",label:"JR"},{key:"contrast",label:"Contrast"}]
};
const inferNarrative=new Function("reportNormalizeDigits","reportSectionFieldSpecs",narrativeSource+";return reportInferNarrativeFields;")(
  value=>String(value).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)),
  reportSectionFieldSpecs
);
assert.deepEqual(inferNarrative("patient","بیمار ۶۷ ساله است").map(x=>[x.key,x.value]),[["age","67"]]);
assert.deepEqual(inferNarrative("history","EF حدود ۴۵ درصد، فشار سیستولیک ۱۲۰ و فشار دیاستولیک ۸۰ است").map(x=>[x.key,x.value]),[["ef","45"],["sys","120"],["dias","80"]]);
assert.deepEqual(inferNarrative("history","اندازه بطن چپ طبیعی است").map(x=>[x.key,x.value]),[["lvSize","طبیعی"]]);
assert.deepEqual(inferNarrative("equipment","آنژیو از راه رادیال انجام شد؛ JL 4 و JR 3 استفاده شد و ماده حاجب ۸۰ میلی‌لیتر بود").map(x=>[x.key,x.value]),[["approach","رادیال"],["jl","4"],["jr","3"],["contrast","80"]]);

console.log("Adaptive vessel-first voice dialogue checks passed.");

assert.doesNotMatch(html, /۲\. ثبت ضایعه عروق کرونر|name="lesionSegment"|id="addLesion"/, "The separate manual lesion-entry form is removed.");

assert.doesNotMatch(html, /۲\. ثبت ضایعه عروق کرونر|۲\. نتایج محاسبه و جمع‌بندی|name="lesionSegment"|id="addLesion"|id="syntaxScoreValue"|id="syntaxScoreDetails"/, "The separate second dashboard section and manual lesion-entry form are removed.");
assert.match(html, /id="answerInput"/, "The physician can type an answer in the active question.");
assert.match(html, /id="submitAnswer"/, "The physician can submit a typed answer.");
assert.match(main, /entry\.hidden=false/, "Free-text question types expose the answer input.");
assert.match(main, /recognition\.lang\s*=\s*currentLanguage\s*===\s*"en"\s*\?\s*"en-US"\s*:\s*"fa-IR"/, "Speech recognition follows the selected language and retains Persian fa-IR support.");
assert.ok(main.includes("async function finishScoring()") && main.includes("status(message"), "The score summary is delivered in the main interview status, not a second dashboard card.");

// PCI speech parser: exercise the actual parser independently of the browser UI.
const pciAliasesStart = main.indexOf("const reportVesselAliases=");
const pciAliasesEnd = main.indexOf("const reportSectionFieldSpecs", pciAliasesStart);
const pciParserStart = main.indexOf("function reportParsePciUtterance");
const pciParserEnd = main.indexOf("function reportRenderPciReview", pciParserStart);
assert.ok(pciAliasesStart >= 0 && pciAliasesEnd > pciAliasesStart, "PCI parser vessel aliases and normalization helpers exist.");
assert.ok(pciParserStart >= 0 && pciParserEnd > pciParserStart, "PCI speech parser exists.");
const pciParserSource = main.slice(pciAliasesStart, pciAliasesEnd) + main.slice(pciParserStart, pciParserEnd);
const reportParsePciUtterance = new Function("const $=()=>({addEventListener(){}});\n" + pciParserSource + "; return reportParsePciUtterance;")();
const pciVesselOptionsStart = main.indexOf("const pciVesselOptions=");
const pciVesselOptionsEnd = main.indexOf(";", pciVesselOptionsStart);
assert.ok(pciVesselOptionsStart >= 0 && pciVesselOptionsEnd > pciVesselOptionsStart, "PCI vessel dropdown options exist.");
const pciVesselOptions = new Function(main.slice(pciVesselOptionsStart, pciVesselOptionsEnd) + "; return pciVesselOptions;")();
const pciAliases = new Function(main.slice(pciAliasesStart, pciAliasesEnd) + "; return reportVesselAliases;")();
assert.deepEqual(pciVesselOptions, pciAliases.map(item => item.name), "Every parsed PCI vessel name exactly matches a selectable dropdown option.");

const pciStepStart = main.indexOf("function reportParsePciStepValue");
const pciStepEnd = main.indexOf("function reportCommitPciStep", pciStepStart);
assert.ok(pciStepStart >= 0 && pciStepEnd > pciStepStart, "PCI step answers use a dedicated value parser.");
const pciStepParser = new Function("reportVesselAliases", "reportNormalizeDigits", "reportEscapeRegExp",
  main.slice(pciStepStart, pciStepEnd) + "; return reportParsePciStepValue;")(
    pciAliases,
    value => String(value).replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)).replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)),
    value => String(value).split("").map(ch => "\\^$.*+?()[]{}|".includes(ch) ? "\\" + ch : ch).join("")
  );
assert.deepEqual(pciStepParser("Proximal LAD", {type:"vessel",required:true}), {ok:true,value:"Proximal LAD"},
  "A single exact vessel alias maps to its dedicated dropdown option.");
assert.equal(pciStepParser("Proximal LAD and Mid RCA", {type:"vessel",required:true}).ok, false,
  "Multiple vessels are rejected during stepwise PCI entry.");
assert.deepEqual(pciStepParser("۳", {type:"number"}), {ok:true,value:"3"},
  "Persian numerals are normalized for numeric PCI fields.");
assert.equal(pciStepParser("۰", {type:"number"}).ok, false,
  "Zero is rejected for positive PCI measurements.");
assert.equal(pciStepParser("۲٫۵", {type:"integer"}).ok, false,
  "Fractional values are rejected for inflation counts.");
assert.deepEqual(pciStepParser("رد کن", {type:"number"}), {ok:true,value:"",skipped:true},
  "Optional PCI fields can be explicitly skipped without inventing a value.");
assert.equal(pciStepParser("رد کن", {type:"vessel",required:true}).ok, false,
  "The required PCI vessel cannot be skipped.");
const parsedPersianPci = reportParsePciUtterance("Proximal LAD بالن ۳ در ۱۵ میلی‌متر، فشار بالن ۱۲ اتمسفر، تعداد بادکردن ۲، استنت ۳ در ۱۸، فشار استنت ۱۴");
assert.equal(parsedPersianPci.ok, true, "A clearly labeled Persian PCI dictation is accepted.");
assert.deepEqual(parsedPersianPci.values, {
  vessel: "Proximal LAD", balloonDiameter: "3", balloonLength: "15",
  stentDiameter: "3", stentLength: "18", balloonPressure: "12",
  stentPressure: "14", inflations: "2"
}, "Persian digits and labeled PCI dimensions, pressures and inflation count are extracted.");
assert.deepEqual(reportParsePciUtterance("Proximal LAD balloon 3 x 15 and stent 3 x 18").values, {
  vessel: "Proximal LAD", balloonDiameter: "3", balloonLength: "15",
  stentDiameter: "3", stentLength: "18"
}, "Clearly labeled English balloon and stent dimensions are extracted.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 3 x 15, Mid RCA stent 3 x 18").ok, false,
  "PCI dictation mentioning multiple vessels is rejected as ambiguous.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2 x 15 and balloon 2.5 x 12").ok, false,
  "Multiple balloon sizes in one utterance are rejected instead of silently choosing one.");
assert.equal(reportParsePciUtterance("Proximal LAD without any device measurements").ok, false,
  "A vessel name without a labeled PCI measurement is not accepted.");

const parsedFullPci = reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; stent 3 x 18; پس اتساع: انجام شد؛ ابزارهای دیگر: IVUS؛ نتیجه نهایی: TIMI 3 و بدون عارضه");
assert.equal(parsedFullPci.ok, true, "A clearly labeled PCI utterance with post-dilation, additional devices and outcome is accepted.");
assert.equal(parsedFullPci.values.postDilation, "انجام شد", "Post-dilation details are extracted into the PCI preview.");
assert.equal(parsedFullPci.values.otherDevices, "IVUS", "Additional devices are extracted into the PCI preview.");
assert.equal(parsedFullPci.values.outcome, "TIMI 3 و بدون عارضه", "Final result and complications are extracted into the PCI preview.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; پس اتساع: انجام شد؛ پس اتساع: انجام نشد").ok, false,
  "Repeated conflicting post-dilation notes are rejected as ambiguous.");

assert.equal(reportParsePciUtterance("Proximal LAD balloon 0 x 15").ok, false,
  "A zero balloon diameter is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 0").ok, false,
  "A zero balloon length is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; فشار بالن ۰").ok, false,
  "A zero balloon inflation pressure is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD stent 0 x 18").ok, false,
  "A zero stent diameter is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; تعداد بادکردن ۰").ok, false,
  "A zero balloon inflation count is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; تعداد بادکردن ۲").ok, true,
  "A positive integer balloon inflation count remains accepted.");

assert.equal(reportParsePciUtterance("Proximal LAD balloon -2 x 15").ok, false,
  "A negative balloon diameter is rejected instead of being parsed as positive.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; فشار بالن -12").ok, false,
  "A negative balloon pressure is rejected.");
assert.equal(reportParsePciUtterance("Proximal LAD balloon 2.5 x 15; تعداد بادکردن -2").ok, false,
  "A negative balloon inflation count is rejected.");


assert.match(main, /reportCommand\.includes\("تحلیل pci"\)/, "The report dialogue accepts a spoken command to analyze PCI dictation.");
assert.match(main, /reportCommand\.includes\("تحلیل نتایج"\)/, "The report dialogue accepts a spoken command to analyze angiographic findings.");
assert.match(main, /reportCommand\.includes\("پرینت کن"\)/, "The report dialogue accepts a spoken print command.");
assert.match(main, /\$\("reportPrint"\)\.click\(\)/, "Spoken printing still uses the existing physician confirmation flow.");

const reportCommandPosition = main.indexOf("const reportCommand=normalizeSpeech(heard).toLowerCase()");
const reportActivePosition = main.indexOf("if(reportActive){const command=reportCommand", reportCommandPosition);
assert.ok(reportCommandPosition >= 0 && reportActivePosition > reportCommandPosition,
  "Report commands are checked before the active-dictation-only branch, so print remains available after dictation ends.");
assert.match(main, /reportActive=true;reportModeSelected=true/,
  "Selecting report mode persists a report-mode flag for post-dictation voice commands.");
assert.match(main, /reportActive=false;reportModeSelected=false/,
  "Clearing the report resets the report-mode flag.");

assert.match(main, /function reportHandleCorrectionSpeech\(heard\)/, "The app recognizes the physician spoken correction command.");
assert.match(main, /reportCommittedFieldHistory=\[\]/, "Committed report fields are kept in a correction history.");
assert.match(main, /reportCorrectionHistoryIndex=Math\.max\(0,reportCorrectionHistoryIndex-1\)/, "Each repeated اصلاح command moves one additional step backward.");
assert.match(main, /reportCorrectionPending=reportCommittedFieldHistory\[reportCorrectionHistoryIndex\]/, "The blue indicator targets the previous committed field selected by correction history.");
assert.match(main, /reportSetVoiceField\(reportCorrectionPending\.input,"ready"\)/, "Correction moves the blue indicator back to the field being corrected.");
assert.match(html, /unicode-bidi:isolate!important;text-align:left!important/, "Numeric fields isolate left-to-right digit order inside the RTL report.");
assert.match(html, /data-report="age" dir="ltr" inputmode="numeric"/, "Age explicitly uses left-to-right numeric entry.");
assert.match(html, /data-report="code" dir="ltr" inputmode="numeric"/, "Patient code explicitly uses left-to-right numeric entry.");

assert.match(main, /command==="اصلاح"/, "The spoken word اصلاح starts correction mode.");
const correctionHandlerStart=main.indexOf("function reportHandleCorrectionSpeech(heard)");
const correctionCommandStart=main.indexOf('if(command==="اصلاح"',correctionHandlerStart);
const correctionPendingStart=main.indexOf("const target=reportCorrectionPending;",correctionCommandStart);
assert.ok(correctionCommandStart>=0&&correctionPendingStart>correctionCommandStart,
  "Every repeated اصلاح command is handled before pending correction speech, so it re-arms the blue field indicator instead of being saved as field content.");
assert.match(main.slice(correctionCommandStart,correctionPendingStart),/reportCorrectionHistoryIndex=Math\.max\(0,reportCorrectionHistoryIndex-1\)/,
  "Each repeated اصلاح moves one position backward through committed-field history.");
assert.match(main, /replace\(\/\[\\s‌ـ،؛.!؟\?\]\/g/, "Correction command strips whitespace and punctuation.");
assert.match(main, /matchAll\(\/\\d\+\/g\)/, "Corrected patient ages are parsed as digits.");
assert.match(main, /if\(nums\.length!==1\)nums=reportSpokenNumberGroups\(value\)/, "Corrected patient ages also accept spoken Persian number words.");
assert.match(main, /reportPatientSteps\[reportPatientStepIndex\]\?\.key===target\.step\.key[\s\S]*?reportPatientStepIndex\+\+/, "Correcting the active patient field resumes at the next patient field.");
assert.match(main, /reportCorrectionPending=reportCommittedFieldHistory\[reportCorrectionHistoryIndex\]\|\|reportLastCommittedField/, "Correction mode targets the selected historical field.");
assert.match(main, /target\.input\.value=parsed\.value/, "A corrected answer replaces the value in the original field.");
assert.match(main, /چراغ آبی به فیلد قبلی برگشت؛ با تکرار «اصلاح» یک مرحله دیگر عقب می‌رود/, "The correction prompt explains that the blue indicator returned to the previous field and repeated correction steps go back further.");
assert.match(main, /kind:"detail",input,suffix:field\.suffix/, "The last lesion-detail field is retained for correction.");
assert.match(main, /kind:"pci",input,step/, "The last PCI field is retained for correction.");
const pciReviewStart = main.indexOf("function reportRenderPciReview");
const pciReviewEnd = main.indexOf('$("reportAnalyzePci").addEventListener', pciReviewStart);
assert.ok(pciReviewStart >= 0 && pciReviewEnd > pciReviewStart,
  "PCI entry is exposed as a dedicated stepwise dialogue.");
const pciReviewSource = main.slice(pciReviewStart, pciReviewEnd);
assert.match(main, /const reportPciSteps=\[/,
  "PCI dialogue defines a fixed sequence of separately asked fields.");
const pciStepsStart = main.indexOf("const reportPciSteps=[");
const pciStepsEnd = main.indexOf("function reportAskPciStep", pciStepsStart);
const pciRowStart = main.indexOf("function reportAddPciRow");
const pciRowEnd = main.indexOf('$("reportAddPciRow").addEventListener', pciRowStart);
assert.ok(pciStepsStart >= 0 && pciStepsEnd > pciStepsStart && pciRowStart >= 0 && pciRowEnd > pciRowStart,
  "PCI step definitions and the row builder are both present.");
const pciStepKeys = [...main.slice(pciStepsStart, pciStepsEnd).matchAll(/key:"([^"]+)"/g)].map(match => match[1]);
const pciRowFieldsMatch = main.slice(pciRowStart, pciRowEnd).match(/const fields=\[([^\]]+)\]/);
assert.ok(pciRowFieldsMatch, "The PCI row builder declares its destination fields.");
const pciRowFieldKeys = [...pciRowFieldsMatch[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(pciStepKeys, pciRowFieldKeys,
  "Every spoken PCI step maps to an existing row field in the same order.");
assert.match(main.slice(pciRowStart, pciRowEnd), /input\.setAttribute\("data-pci",key\)/,
  "Dynamically created PCI inputs expose the data-pci keys used by step commits.");
assert.match(main, /function reportCommitPciStep\(raw\)/,
  "Each PCI answer is committed through a dedicated step handler.");
assert.match(main, /reportPciPending\.index\+\+/,
  "Each PCI answer advances automatically after being saved.");
assert.match(main, /reportAskPciStep\(\);return true;/,
  "The PCI dialogue asks the next question automatically.");
assert.match(pciReviewSource, /ورود مرحله‌ای PCI آغاز شد/,
  "Starting PCI entry explains that answers go into their own row fields.");
assert.match(main, /if\(reportPciPending\)\{reportCommitPciStep\(answer\);return;\}/,
  "The manual response box is connected to the active PCI step.");
assert.match(main, /if\(reportPciPending\)\{\s*const command=normalizeSpeech\(heard\)/,
  "Speech responses are routed to the active PCI step before other report flows.");
assert.match(pciReviewSource, /lastRowIsEmpty[\s\S]*?if\(!lastRowIsEmpty\)reportAddPciRow\(\)/,
  "The stepwise PCI dialogue reuses the initial empty row and only creates a row when the last row contains data.");
assert.match(pciReviewSource, /لغو ورود این ردیف PCI/,
  "The clinician can cancel and remove an unfinished PCI row.");
assert.match(main, /completed\?\.cancelButton\?\.remove\(\)/,
  "The unfinished-row cancel control is removed when all PCI steps are completed.");
assert.match(pciReviewSource, /cancel\.remove\(\)/,
  "The cancel control is removed immediately when the clinician cancels the PCI row.");

const detailParserStart = main.indexOf("function reportParseDetailValue");
const detailParserEnd = main.indexOf("function reportCommitDetail", detailParserStart);
assert.ok(detailParserStart >= 0 && detailParserEnd > detailParserStart,
  "Lesion follow-up answers use a dedicated strict parser.");
const reportParseDetailValue = new Function(main.slice(detailParserStart, detailParserEnd) + "; return reportParseDetailValue;")();
assert.deepEqual(reportParseDetailValue("۱۵ میلی‌متر", "-length"), {ok:true,value:"15 mm"},
  "Persian digits in a single lesion length are normalized to millimeters.");
assert.equal(reportParseDetailValue("۱۵ تا ۲۰ میلی‌متر", "-length").ok, false,
  "A length range is rejected instead of silently taking its first number.");
assert.equal(reportParseDetailValue("۰ میلی‌متر", "-length").ok, false,
  "A zero lesion length is rejected.");
assert.equal(reportParseDetailValue("۲۰۱ میلی‌متر", "-length").ok, false,
  "A lesion length above 200 mm is rejected.");
assert.deepEqual(reportParseDetailValue("TIMI 2", "-timi"), {ok:true,value:"2"},
  "A single valid TIMI grade is accepted.");
assert.equal(reportParseDetailValue("TIMI 2 یا 3", "-timi").ok, false,
  "Multiple possible TIMI grades are rejected as ambiguous.");
assert.equal(reportParseDetailValue("TIMI 4", "-timi").ok, false,
  "TIMI grades outside zero through three are rejected.");
assert.deepEqual(reportParseDetailValue("نامشخص", "-timi"), {ok:true,value:"نامشخص"},
  "The physician can explicitly mark an unknown TIMI grade.");

const sectionNormalizerStart = main.indexOf("function reportNormalizeDigits");
const sectionSpecsStart = main.indexOf("const reportSectionFieldSpecs", sectionNormalizerStart);
const sectionParserEnd = main.indexOf("function reportFindStenosisCandidates", sectionSpecsStart);
assert.ok(sectionNormalizerStart >= 0 && sectionSpecsStart > sectionNormalizerStart && sectionParserEnd > sectionSpecsStart,
  "General report sections have a separate labeled-field parser.");
const sectionParserSource = main.slice(sectionNormalizerStart, sectionParserEnd);
const reportParseSectionFields = new Function("const $=()=>({value:\"\" ,addEventListener(){}}); const reportSections=[{key:\"history\"}]; const reportSectionIndex=0; const reportTranscripts={patient:\"\"};\n" + sectionParserSource + "; return reportParseSectionFields;")();
const parsedPatientFields = reportParseSectionFields("patient", "نام بیمار: علی رضایی، سن: ۶۵ سال، شماره پرونده: ۰۰۴۲، تاریخ: ۱۴۰۴/۰۹/۲۹");
assert.equal(parsedPatientFields.ok, true, "Explicitly labeled patient demographics are parsed.");
assert.deepEqual(parsedPatientFields.fields.map(field => [field.key, field.value]), [
  ["patientName", "علی رضایی"], ["age", "65"], ["fileNumber", "0042"], ["date", "1404/09/29"]
], "Persian patient labels and digits are mapped to the matching form fields while preserving file-number leading zeros.");
const duplicatePatientFields = reportParseSectionFields("patient", "نام بیمار: علی، سن: ۶۵، سن: ۶۶");
assert.equal(duplicatePatientFields.ok, true, "Unambiguous fields remain available when another field is duplicated.");
assert.deepEqual(duplicatePatientFields.ambiguous.map(field=>field.key), ["age"],
  "Conflicting duplicate patient fields are isolated for clinician review, not silently chosen.");
assert.deepEqual(duplicatePatientFields.fields.map(field=>field.key), ["patientName"],
  "Only the ambiguous age is withheld; the valid patient name remains extractable.");
assert.equal(reportParseSectionFields("patient", "نام بیمار: علی، سن: صد و پنجاه").ok, false,
  "Invalid or non-numeric patient age is not transferred.");
const continuousPatientFields = reportParseSectionFields("patient",
  "نام و نام خانوادگی بیمار علی رضایی سنش ۶۵ سال تاریخ انجام ۱۴۰۴/۰۹/۲۹ شماره پرونده بیمار ۰۰۴۲ کد شناسایی بیمار ۵۶۷۸ نام متخصص قلب دکتر احمدی");
assert.equal(continuousPatientFields.ok, true, "Continuous patient dictation without punctuation is parsed.");
assert.deepEqual(continuousPatientFields.fields.map(field => [field.key, field.value]), [
  ["patientName", "علی رضایی"], ["age", "65"], ["date", "1404/09/29"],
  ["fileNumber", "0042"], ["code", "5678"], ["cardiologist", "دکتر احمدی"]
], "Alternative Persian spoken labels split one utterance into the correct patient fields.");
const completePatientFields = reportParseSectionFields("patient",
  "نام و نام خانوادگی بیمار علی رضایی سن ۶۵ سال تاریخ ۱۴۰۴/۰۹/۲۹ شماره پرونده ۰۰۴۲ کد بیمار ۵۶۷۸ نام متخصص قلب احمدی نام رزیدنت کریمی");
assert.equal(completePatientFields.ok, true, "All seven active patient identity fields can be extracted from one uninterrupted utterance.");
assert.deepEqual(completePatientFields.fields.map(field => [field.key, field.value]), [
  ["patientName", "علی رضایی"], ["age", "65"], ["date", "1404/09/29"],
  ["fileNumber", "0042"], ["code", "5678"], ["cardiologist", "احمدی"],
  ["resident", "کریمی"]
], "Patient name, age, date, file number, patient code, cardiologist and resident map to their exact fields; referral physician is not part of the form.");
const noGuessPatientFields = reportParseSectionFields("patient", "اسم بیمار علی رضایی سن ۶۵ سال شماره پرونده ۱۲۳۴ سن ۶۶");
assert.equal(noGuessPatientFields.ok, true, "Valid fields remain extractable when a repeated value is ambiguous.");
assert.deepEqual(noGuessPatientFields.ambiguous.map(field=>field.key), ["age"], "The conflicting age is withheld for clinician review.");
assert.deepEqual(noGuessPatientFields.fields.map(field=>field.key), ["patientName","fileNumber"], "Only the conflicting age is withheld; patient name and file number remain available.");
const mixedDigitsPatientFields = reportParseSectionFields("patient",
  "نام بیمار: سارا محمدی، سن ۴۲ سال، تاریخ ۱۴۰۵/۰۱/۰۲، شماره پرونده ۰۰۸۸");
assert.equal(mixedDigitsPatientFields.ok, true, "Persian digits and punctuation remain supported after continuous-dictation changes.");
assert.deepEqual(mixedDigitsPatientFields.fields.map(field => [field.key, field.value]), [
  ["patientName", "سارا محمدی"], ["age", "42"], ["date", "1405/01/02"], ["fileNumber", "0088"]
]);
const parsedEquipmentFields = reportParseSectionFields("equipment", "مسیر ورود: رادیال، JL: 6F، JR: 6F، ماده حاجب: Omnipaque");
assert.equal(parsedEquipmentFields.ok, true, "Explicitly labeled catheter and contrast details are parsed.");
assert.deepEqual(parsedEquipmentFields.fields.map(field => [field.key, field.value]), [
  ["approach", "رادیال"], ["jl", "6F"], ["jr", "6F"], ["contrast", "Omnipaque"]
], "Equipment details map to their corresponding report form fields.");
const parsedIndicationFields = reportParseSectionFields("equipment", "Indication: STEMI; approach: radial; Angulated");
assert.deepEqual(parsedIndicationFields.checks.map(check => [check.group, check.value]), [
  ["indication", "STEMI"], ["report-check", "angulated"]
], "Spoken main indication and angulated status are previewed as their matching report checkboxes.");
assert.doesNotMatch(main, /if\(check\.group===\"report-check\"\)/,
  "The removed global review no longer bulk-transfers extracted checkboxes.");

const parsedEchoFields = reportParseSectionFields("history", "اندازه بطن چپ در اکو: طبیعی؛ کسر جهشی اکو: ۵۵ درصد؛ فشار سیستولیک: ۱۲۰؛ فشار دیاستولیک: ۸۰");
assert.deepEqual(parsedEchoFields.fields.map(field => [field.key, field.value]), [
  ["lvSize", "طبیعی"], ["ef", "55 درصد"], ["sys", "120"], ["dias", "80"]
], "Persian Echo and hemodynamic labels map to their dedicated form fields without mixing Echo EF with Other Data LVEF.");

const parsedRiskFields = reportParseSectionFields("history", "عوامل خطر: دیابت، فشار خون، بدون مصرف دخانیات");
assert.deepEqual(parsedRiskFields.checks.map(check => check.value), ["DM", "HTN"],
  "Positive diabetes and hypertension are suggested for physician review, while explicitly denied smoking is not checked.");
const parsedNegatedRiskFields = reportParseSectionFields("history", "smoking: no; diabetes: negative; hypertension: absent");
assert.deepEqual(parsedNegatedRiskFields.checks, [],
  "English no/negative/absent answers after a risk-factor label must not be checked as positive.");
const parsedPersianNegatedSmoking = reportParseSectionFields("history", "سیگار نمی‌کشد");
assert.deepEqual(parsedPersianNegatedSmoking.checks, [],
  "A clearly negated Persian smoking statement must not be checked as a positive risk factor.");

assert.deepEqual(reportParseSectionFields("history", "عوامل خطر: بدون دیابت، بدون فشار خون و بدون مصرف دخانیات").checks, [],
  "Explicitly denied risk factors are not suggested as positive checkboxes.");

const parsedRecommendationFields = reportParseSectionFields("recommendation", "نتیجه: CAD دو رگی. توصیه: بررسی برای CABG");
assert.deepEqual(parsedRecommendationFields.fields.map(field => [field.key, field.value]), [
  ["result", "CAD دو رگی"], ["recommendation", "بررسی برای CABG"]
], "Result and physician recommendation are extracted separately without generating a recommendation.");

const parsedOtherData = reportParseSectionFields("findings",
  "Dominancy: right; LVEF: 55%; LV Size: normal; MR Severity: mild; Regional Wall motion abnormality: none; LV (preangio): 120/10; Aorta: normal");
assert.deepEqual(parsedOtherData.fields.map(field => [field.key, field.value]), [
  ["dominancy", "right"], ["lvef", "55%"], ["lvSizeOther", "normal"],
  ["mrSeverity", "mild"], ["rwma", "none"], ["lvPreangio", "120/10"], ["aorta", "normal"]
], "All seven Other Data fields are extracted by explicit labels for physician review.");

const parsedOtherIndication = reportParseSectionFields("equipment", "Other indication: suspected coronary disease");
assert.deepEqual(parsedOtherIndication.fields.map(field => [field.key, field.value]), [
  ["indicationOther", "suspected coronary disease"]
], "The free-text Others field under Main Indication is included in equipment-section follow-up.");

assert.match(main, /findings:\s*\[\s*\{key:"dominancy"/,
  "The findings section has explicit missing-field specifications for Other Data.");
assert.match(main, /reportParseSectionFields\("findings",raw\)/,
  "The findings review parses Other Data separately from stenosis candidates.");
assert.match(main, /آیا مقادیر نمایش‌داده‌شده در بخش Other Data را تأیید می‌کنید\؟/,
  "Other Data values require explicit physician confirmation before transfer.");
assert.match(main, /reportStartMissingSectionFields\("findings"\)/,
  "After confirmation, only still-empty Other Data fields enter the adaptive follow-up queue.");
assert.match(main, /پرسش خانه‌های خالی Other Data/,
  "When no Other Data values are parsed, the physician can explicitly start questions for the remaining empty fields.");
assert.match(main, /if\(!otherData\.ok\|\|!otherData\.fields\.length\)/,
  "The missing-field fallback is available both for an empty parse and an ambiguous parse.");


const missingFollowupStart = main.indexOf("function reportAskNextMissingSectionField");
const missingFollowupEnd = main.indexOf("function reportFindStenosisCandidates", missingFollowupStart);
assert.ok(missingFollowupStart >= 0 && missingFollowupEnd > missingFollowupStart,
  "Adaptive follow-up for empty scalar report fields exists.");
const missingFollowupSource = main.slice(missingFollowupStart, missingFollowupEnd);
assert.match(missingFollowupSource, /reportSectionFieldSpecs\[sectionKey\]\|\|\[\]/,
  "Only explicitly defined scalar fields for the current report section are considered.");
assert.match(missingFollowupSource, /input&&!input\.value\.trim\(\)/,
  "Only fields that are still empty are queued for follow-up.");
assert.match(missingFollowupSource, /reportMissingFieldPending\.fields\.shift\(\)/,
  "Each missing-field answer advances automatically after being saved.");
assert.match(missingFollowupSource, /stored="Unknown"/,
  "The physician can explicitly record an unknown value.");
assert.match(missingFollowupSource, /stored="N\/A"/,
  "The physician can explicitly mark a field as not applicable.");
assert.match(missingFollowupSource, /numbers\[0\]>120/,
  "Patient age follow-up rejects values outside the supported 0–120 range.");
assert.match(missingFollowupSource, /reportMissingFieldPending\.fields\.shift\(\)/,
  "The dialogue advances one missing field at a time and supports skipping a field.");
const submitFollowupStart = main.indexOf("function reportSubmitDetailFromBox");
const submitFollowupEnd = main.indexOf("\n\n  const reportSections", submitFollowupStart);
assert.ok(submitFollowupStart >= 0 && submitFollowupEnd > submitFollowupStart,
  "The follow-up submit handler exists.");
const submitFollowupSource = main.slice(submitFollowupStart, submitFollowupEnd);
assert.match(submitFollowupSource, /if\(reportDetailPending\)\{reportCommitDetail\(answer\);return;\}/, "Typed lesion answers are saved immediately without a confirmation phrase.");
assert.match(submitFollowupSource, /reportCommitDetail\(answer\)/, "Typed lesion answers are routed to the active field.");
assert.match(submitFollowupSource, /if\(reportMissingFieldPending\)\{reportCommitMissingSectionField\(answer\);return;\}/,
  "General missing-field answers retain their dedicated stepwise flow.");
assert.match(submitFollowupSource, /if\(!String\(answer\|\|""\)\.trim\(\)\)/,
  "An empty follow-up box produces a clear instruction instead of silently doing nothing.");
assert.match(submitFollowupSource, /reportSaveSection\(\);/,
  "When no field-specific question is pending, the typed answer is saved into the current section transcript.");
assert.match(submitFollowupSource, /پاسخ تکمیلی ذخیره شد؛ خانه‌های اختصاصی را بازبینی کنید/,
  "The fallback save gives the clinician visible feedback.");
const missingSpeechPosition = main.indexOf("if(reportMissingFieldPending){");
const lesionSpeechPosition = main.indexOf("if(reportDetailPending){", missingSpeechPosition);
assert.ok(missingSpeechPosition >= 0 && lesionSpeechPosition > missingSpeechPosition,
  "Voice answers for general report follow-up are routed before lesion-specific follow-up.");
assert.doesNotMatch(main, /reportAnalyzeSection|reportGeneralReview|reportTranscriptPreview/, "The stepwise dialogue has no global report preview or bulk-review UI references.");


// Angiography all-normal declaration must be explicit and physician-confirmed.
const allNormalStart = main.indexOf("function reportIsExplicitAllNormal");
const allNormalEnd = main.indexOf("function reportSaveSection", allNormalStart);
assert.ok(allNormalStart >= 0 && allNormalEnd > allNormalStart,
  "The all-normal angiography statement has a dedicated conservative detector.");
const reportIsExplicitAllNormal = new Function(
  main.slice(allNormalStart, allNormalEnd) + "; return reportIsExplicitAllNormal;"
)();
assert.equal(reportIsExplicitAllNormal("تمام عروق طبیعی هستند"), true,
  "A clear statement that all coronary vessels are normal is recognized.");
assert.equal(reportIsExplicitAllNormal("همه رگ‌ها کاملاً نرمال هستند"), true,
  "A common Persian all-normal wording is recognized.");
assert.equal(reportIsExplicitAllNormal("همهٔ رگ‌ها کاملاً نرمال هستند"), true,
  "Persian ezafe and vowel marks are normalized before matching.");
assert.equal(reportIsExplicitAllNormal("all coronary arteries are normal"), true,
  "An explicit English all-normal statement is recognized.");
assert.equal(reportIsExplicitAllNormal("تمام عروق طبیعی هستند به جز LAD"), false,
  "An exception to the all-normal statement must not mark all vessels normal.");
assert.equal(reportIsExplicitAllNormal("LAD دارای 70 درصد تنگی است"), false,
  "A stenosis statement must not be mistaken for an all-normal report.");
const repeatedLesionStart = main.indexOf("function reportFindRepeatedVesselMentions");
const repeatedLesionEnd = main.indexOf("function reportRenderFindingsReview", repeatedLesionStart);
assert.ok(repeatedLesionStart >= 0 && repeatedLesionEnd > repeatedLesionStart,
  "Repeated mentions of the same vessel segment have a dedicated detector.");
const repeatedLesionSource = main.slice(repeatedLesionStart, repeatedLesionEnd);
assert.match(repeatedLesionSource, /counts\.set\(hit\.index/,
  "Repeated references are counted per vessel segment without merging them into one lesion.");
assert.match(main, /ضایعات مستقل ثبت یا امتیازدهی نمی‌شوند/,
  "The review warns that repeated same-segment lesions cannot be independently scored in the current single-value form.");
assert.match(main, /const conflicts=stenosisInputs\.filter/,
  "Existing non-empty stenosis values are detected before an all-normal update.");
const allNormalConfirm = main.indexOf("if(confirm(question))", allNormalStart);
const allNormalWrite = main.indexOf('stenosisInputs.forEach(input=>input.value="NL")', allNormalStart);
assert.ok(allNormalConfirm >= 0 && allNormalWrite > allNormalConfirm,
  "No NL values are written unless the physician confirms the all-normal statement.");

assert.match(html, /id="reportFinalReview"/, "The report has a dedicated final review panel.");
assert.match(main, /function reportRenderFinalReview\(\)/, "Final review summarizes report completion and missing fields.");
assert.match(main, /if\(!reportFinalApproved\)[\s\S]*?برای چاپ، ابتدا/, "Printing is blocked until explicit final physician approval.");
assert.match(main, /reportFinalApproved=true/, "Final physician approval is tracked explicitly.");
assert.match(main, /تأیید نهایی قبلی باطل شد/, "Editing the report invalidates prior final approval.");

assert.match(html, /id="reportPrintAppendix"/, "The printable report includes a dedicated dictation appendix.");
assert.match(main, /function reportPreparePrintAppendix\(\)/, "Raw dictation and review summaries are prepared for printing.");
assert.doesNotMatch(main, /reportRenderSectionReview|reportGeneralReview|reportAnalyzeSection/, "Finishing and printing no longer invoke the removed general report review.");
assert.match(main, /addReview\("reportFindingsReview"/, "The print appendix includes angiographic findings review.");
assert.match(main, /addReview\("reportPciReview"/, "The print appendix includes PCI dictation review.");
assert.match(main, /ضایعات مستقل تأییدشده — فقط مستندسازی، بدون امتیاز/, "The printable appendix labels multi-lesion records as non-scored documentation.");
assert.match(html, /\.report-ptca\{display:block!important;visibility:visible!important\}/, "The PCI table remains visible in print output.");
assert.match(html, /@media\(max-width:650px\)\{\.report-fields\{grid-template-columns:minmax\(0,1fr\)\}/, "Mobile report fields use a single readable column.");
assert.match(html, /\.report-checks\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, "Mobile indication and risk checkboxes use a balanced two-column grid.");
assert.match(html, /\.report-field input,\.report-field select\{width:100%;min-width:0;box-sizing:border-box\}/, "Mobile report inputs stay within their field containers.");


assert.doesNotMatch(html, /Referral Physician|referralPhysician|پزشک ارجاع‌دهنده/, "The referral physician field is removed from the report.");
assert.match(main, /Give the items in order, without saying any labels|اول نام و نام خانوادگی بیمار؛ دوم سن فقط به عدد؛ سوم شماره پرونده/, "Patient details are requested in a fixed order without spoken field labels.");
assert.match(main, /const positionalKeys=\["patientName","age","fileNumber","code","cardiologist","resident"\]/, "Unlabeled patient dictation is mapped by position to the intended fields.");
assert.doesNotMatch(main, /referralPhysician/, "The removed referral physician field is not retained in parser mappings.");

assert.match(main, /const patientText=reportSections\[reportSectionIndex\].*reportTranscripts\.patient/, "Positional parsing reads only the patient section transcript.");

assert.match(html, /data-report="fileNumber" dir="ltr" inputmode="numeric"/, "File number input explicitly uses left-to-right numeric entry.");
assert.match(html, /data-report="fileNumber"[^}]*\}/, "File number input is present with explicit direction metadata.");
assert.match(html, /unicode-bidi:isolate!important;text-align:left!important/, "Numeric report fields force left-to-right text from the RTL form.");

assert.match(html, /id="reportCommitPatientStep"/, "The report provides a one-item-at-a-time patient dictation control.");
assert.match(main, /const reportPatientSteps=\[([\s\S]*?)resident[\s\S]*?\]/, "Patient information is collected as ordered individual steps.");
assert.match(main, /input\.value=String\(numbers\[0\]\)|input\.value=value/, "Each patient answer is immediately written into its matching form field.");
assert.match(main, /reportQueuePatientField\(heard\);return;/, "Patient speech is routed directly to the current field.");
assert.match(main, /reportDetailPending=null, reportDetailBuffer="", reportDetailAwaitingConfirmation=false/, "Angiography detail entry tracks its active question.");
assert.match(main, /input\.value=parsed\.value;input\.dispatchEvent\(new Event\("input",\{bubbles:true\}\)\);reportRememberCommittedField\(\{kind:"detail",input,suffix:field\.suffix\}\)/, "Each lesion detail is inserted immediately into its dedicated table cell and added to correction history.");
assert.match(main, /reportDetailPending\.fields\.shift\(\);reportAskNextDetail\(\)/, "Lesion dialogue advances automatically after each saved answer.");
assert.match(main, /if\(reportDetailPending\)\{reportCommitDetail\(heard\);return;\}/, "Spoken lesion answers are committed directly without a confirmation phrase.");
assert.match(main, /reportRememberCommittedField\(\{kind:"detail",input,suffix:field\.suffix\}\)/, "The last lesion detail remains available for voice correction.");
assert.match(main, /قابل اصلاح دستی هستند/, "The clinician is told that each inserted value remains manually editable.");

assert.match(html, /<input id="reportDictation" type="hidden"/, "The large multiline dictation box is replaced with a compact single-line answer field.");
assert.doesNotMatch(html, /<textarea id="reportDictation"/, "The large general report textarea is removed.");
assert.doesNotMatch(html, /reportTranscriptPreview|report-transcript-preview/, "The large general report preview element and styling are removed, not merely hidden.");
assert.match(main, /let reportPatientStepIndex=0, reportPatientAwaitingConfirmation=false/, "Patient intake tracks its current sequential question.");




assert.match(main, /reportPatientStarted=true/, "Patient dictation begins after the software says شروع کنید.");
assert.doesNotMatch(html, /id="reportStart"/, "The separate start button is removed; report mode starts the dialogue automatically.");
assert.doesNotMatch(main, /\$\("reportStart"\)\.addEventListener/, "No removed start-button handler remains.");
assert.match(main, /reportStart\(\);status\("گزارش آنژیوگرافی فعال شد/, "Selecting angiography report automatically starts voice intake.");
assert.match(main, /function reportQueuePatientField\(heard\)/, "All patient fields are captured in sequence without spoken questions.");
assert.match(main, /function reportSetVoiceField\(input,state\)/, "The active voice field has an explicit visual state.");
assert.match(main, /چراغ آبی: اکنون همین فیلد را بگویید؛ با قرمز شدن چراغ، صحبت را متوقف کنید/, "The physician is told when to speak and when to stop.");
assert.match(main, /reportSetVoiceField\(document\.querySelector\('\[data-report="'\+step\.key\+'"\]'\),"ready"\)/, "The current patient field lights blue before speech.");
assert.match(main, /reportSetVoiceField\(document\.querySelector\('\[data-report="'\+step\.key\+'"\]'\),"processing"\)/, "The current field turns red after final speech arrives.");
assert.ok(main.includes("report-voice-ready")&&main.includes("report-voice-processing"), "Ready and processing visual states have distinct colors.");
assert.ok(main.includes('[data-checkgroup="risk"]')&&main.includes('reportSetSectionVoiceState("ready")'), "Risk-factor options receive a blue speak-now indicator during the history section.");
assert.ok(main.includes("reportDetailPending.index+field.suffix")&&main.includes("reportSetVoiceField"), "Angiographic lesion detail fields receive a speak-now indicator.");
assert.match(main, /reportPatientNameBuffer=combined/, "Recognition fragments are combined so first and last name are not split.");
assert.match(main, /reportPatientStepBuffer=combined/, "Recognition fragments are combined for file number, code, and clinician names.");
assert.ok(main.includes('const waitMs=isName?450:(step.key==="code"?(codeComplete?0:450):250);'), "Patient fields use short pauses while the six-digit code retains an adaptive short capture window.");
assert.match(main, /نرم‌افزار هیچ پرسشی مطرح نمی‌کند/, "Patient intake does not speak questions or field prompts.");
assert.doesNotMatch(main.slice(main.indexOf("function reportSpeakPrompt"),main.indexOf("function reportCommitPatientStep")), /speakPrompt\(/, "Patient field progression does not play spoken prompts.");
assert.match(main, /نام و نام خانوادگی اصلاح‌شده ثبت شد/, "The corrected full name replaces the original after re-listening.");
assert.match(main, /reportPatientNameBuffer \|\| reportPatientStepBuffer/, "Recognition restarts gently while patient fields are being collected.");
assert.match(main, /پس از مکث کافی/, "The interface explains that patient fields are committed after a sufficient pause.");
assert.match(main, /reportPatientStepIndex\+\+/, "The patient interview advances automatically after each saved answer.");
assert.match(main, /reportPatientStepBuffer="";if\(reportPatientStepTimer\)clearTimeout/, "The next field starts with a clean capture buffer.");
assert.match(main, /reportRememberCommittedField\(\{kind:"patient",input,step\}\)/, "The most recent patient field is retained for voice correction.");
assert.match(main, /reportHandleCorrectionSpeech\(heard\)/, "The spoken correction command is intercepted before the active question handler.");

assert.match(main, /reportQueuePatientField\(lastHeard\)/, "Recognized patient speech is routed directly from the microphone result into the active field.");

assert.match(main, /function reportCheckSpokenOptions\(raw\)/, "Report checkbox options can be selected by speaking their names.");
assert.match(main, /if\(reportCheckSpokenOptions\(heard\)\)return/, "Recognized checkbox names are handled before free-form report dictation.");

assert.match(main, /input\.checked=true/, "Speaking a recognized checkbox option checks it without toggling an existing selection off.");
assert.match(main, /Positive perfusion scan.*اسکن پرفیوژن مثبت/, "Persian and English indication names are mapped to the same checkbox.");
assert.match(main, /آنژین استیبل.*درد قفسه سینه پایدار/, "Stable angina accepts common Persian phonetic variants.");
assert.match(main, /آنژین آنستابل.*درد قفسه سینه ناپایدار/, "Unstable angina accepts common Persian phonetic variants.");
assert.match(main, /اسکن هسته ای مثبت.*تست پرفیوژن مثبت/, "Positive perfusion scan accepts common spoken variants.");
assert.match(main, /Familial CAD.*سابقه خانوادگی بیماری قلبی/, "Persian family-history terms select the matching risk checkbox.");

assert.match(main, /\{key:"date",prompt:"تاریخ شمسی را به ترتیب روز، ماه، سال/, "Persian date is captured immediately after patient name.");
assert.ok(main.includes('value=String(year)+"/"+String(month).padStart(2,"0")+"/"+String(day).padStart(2,"0")'), "Spoken Persian date is stored as YYYY/MM/DD.");
assert.ok(main.includes('value=groupedDigits.match(/.{1,2}/g).join(" ")'), "File number digits are grouped in pairs with spaces.");
assert.match(main, /codeDigits\.length!==6/, "Patient code must contain exactly six digits.");

assert.match(main, /function reportSpokenNumberGroups\(raw\)/, "Persian number words can be converted into numeric values.");
assert.match(main, /پاسخ قبلی حفظ شد/, "Invalid patient values are retained for correction instead of being silently discarded.");

assert.match(main, /function reportPersianIntegerValue\(raw\)/, "Patient code accepts a six-digit spoken Persian cardinal number.");
assert.match(main, /tokens\.length===6&&tokens\.every\(token=>Object\.prototype\.hasOwnProperty\.call\(digitWords,token\)\)/, "Patient code accepts six individually spoken Persian digit words.");
assert.match(main, /let codeDigits=value\.replace\(\/\\D\/g,""\)/, "Patient code normalization accepts both numeric and spoken forms.");
assert.match(main, /مراحل جلو نمی‌روند تا مقصد درست شود/, "Missing destination fields do not silently advance the patient dialogue.");

assert.match(main, /if\(reportActive&&reportSections\[reportSectionIndex\]\?\.key!==\"patient\"&&reportCheckSpokenOptions\(lastHeard\)\)/,
  "Finalized speech is routed directly to report checkboxes before dialogue guards can swallow it.");
assert.match(main, /const key=input\.getAttribute\(\"data-report-check\"\)\|\|input\.value\|\|\"\"/,
  "Checkboxes with data-report-check use that key rather than the browser default value 'on'.");
assert.match(main, /s t e m i.*اس تی ای ام آی.*استمی/,
  "STEMI supports letter-by-letter and Persian phonetic dictation.");
assert.match(main, /n s t e m i.*ان اس تی ای ام آی/,
  "NSTEMI supports letter-by-letter and Persian phonetic dictation.");
assert.match(main, /ای تی تی مثبت.*تست ورزش مثبت/,
  "Positive ETT supports spoken Persian names.");
assert.match(main, /input\.dispatchEvent\(new Event\(\"input\"/,
  "Checkbox changes emit input and change events for form state synchronization.");
assert.match(main, /گزینه‌های قبلی حفظ شدند/,
  "Selecting a new spoken checkbox preserves previously selected options.");

assert.match(main, /کد دریافت شد: \"\+count\+\" رقم از ۶ رقم؛ میکروفون باز می‌ماند/,
  "Partial code recognition keeps the field open and waits for remaining digits.");
assert.match(main, /else combined=\(previous\+\" \"\+part\)\.trim\(\)/,
  "Code fragments from consecutive recognition results are accumulated.");

assert.match(main, /const waitMs=isName\?450:\(step\.key==="code"\?\(codeComplete\?0:450\):250\)/, "Patient fields use reduced pauses while preserving a short window for split names and incomplete codes.");
assert.match(main, /if\(Number\(parts\[0\]\)>=1300&&Number\(parts\[0\]\)<=1500\)\{\[year,month,day\]=parts\.map\(Number\);\}/, "Dates are accepted in year-month-day order as well as day-month-year order.");
assert.match(main, /تاریخ ناقص است؛ روز، ماه و سال هر سه لازم‌اند/, "A partial date is not committed as a complete date.");
