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
assert.match(main, /کرونر راست ـ راست‌غالب/, "The map includes a right-dominant RCA diagram.");
assert.match(main, /کرونر راست ـ چپ‌غالب/, "The map includes a left-dominant RCA diagram.");
assert.match(main, /سیستم کرونری چپ ـ راست‌غالب/, "The map includes a right-dominant left coronary diagram.");
assert.match(main, /سیستم کرونری چپ ـ چپ‌غالب/, "The map includes a left-dominant left coronary diagram.");
assert.match(main, /segment-diagram-grid/, "The four diagrams are arranged in a responsive grid.");
assert.match(main, /markers\.map\(\(\[seg,x,y\]\)/, "Each of the four SVG diagrams renders its own selectable segment markers.");
assert.match(main, /\["15",183,205\]/, "The left-dominant left coronary diagram includes PDA segment 15.");

const rcaLeftStart = main.indexOf('const rcaLeft=diagram');
const leftRightStart = main.indexOf('const leftRight=diagram');
const leftLeftStart = main.indexOf('const leftLeft=diagram');
const diagramRenderStart = main.indexOf('map.innerHTML', leftLeftStart);
assert.ok(rcaLeftStart >= 0 && leftRightStart > rcaLeftStart && leftLeftStart > leftRightStart && diagramRenderStart > leftLeftStart,
  "All four dominance-specific coronary diagrams are present in order.");
const rcaLeftSource = main.slice(rcaLeftStart, leftRightStart);
const leftRightSource = main.slice(leftRightStart, leftLeftStart);
const leftLeftSource = main.slice(leftLeftStart, diagramRenderStart);

for (const [segment, origin] of [["12a","M52 76"],["12b","M47 95"],["14","M48 145"],["14a","M62 178"],["14b","M81 201"]]) {
  assert.match(leftLeftSource, new RegExp('data-segment="' + segment + '"[^>]+d="' + origin.replace(/ /g, " ") ),
    "Left-dominant diagram uses the corrected LCX branch origin for segment " + segment + ".");
}
assert.doesNotMatch(rcaLeftSource, /data-segment="(?:4|16|16a|16b|16c)"/,
  "Left-dominant RCA diagram does not display right-dominant PDA or posterolateral segments.");
assert.doesNotMatch(leftRightSource, /data-segment="15"/,
  "Right-dominant left coronary diagram does not display left-dominant PDA segment 15.");
assert.match(leftLeftSource, /data-segment="15"/,
  "Left-dominant left coronary diagram displays PDA segment 15.");
assert.match(main, /\["4",166,199\]/, "The right-dominant RCA diagram includes PDA segment 4.");
assert.match(main, /\["16",186,129\]/, "The right-dominant RCA diagram includes posterolateral segment 16.");
assert.match(main, /\["16a",200,156\]/, "The right-dominant RCA diagram includes segment 16a.");
assert.match(main, /\["16b",216,139\]/, "The right-dominant RCA diagram includes segment 16b.");
assert.match(main, /\["16c",219,94\]/, "The right-dominant RCA diagram includes segment 16c.");
assert.match(main, /\["1",75,29\]/, "RCA segment 1 marker is placed on its proximal vessel path.");
assert.match(main, /\["16",186,129\]/, "RCA segment 16 marker is placed on its posterolateral path.");
assert.match(main, /\["16b",216,139\]/, "RCA segment 16b marker is placed on its branch path.");
assert.match(main, /\["5",31,21\]/, "Left main segment 5 marker is placed on its vessel path.");
assert.match(main, /\["6",105,60\]/, "LAD segment 6 marker is placed on its vessel path.");
assert.match(main, /\["12b",82,119\]/, "OM segment 12b marker is placed on its vessel path.");
assert.match(main, /\["13",57,155\]/, "LCX segment 13 marker is placed on its vessel path.");
assert.match(main, /className="syntax-segment-map"/, "The picker includes a coronary segment map.");
assert.match(main, /شمارهٔ سگمنت‌ها را با صدا اعلام کنید/, "The segment question explicitly offers voice selection.");
assert.match(main, /activeSegmentPicker = \{q, selected, sync\}/, "Voice and touch selections share the same active segment set.");
assert.match(main, /picker\.selected\.add\(x\)/, "Spoken segment answers are merged into the visible selection.");
assert.match(main, /if \(\/\^lesion\\d\+_segments\$\/\.test\(q\.key\s*\|\|\s*""\)\)/, "Spoken lesion segment parsing applies the selected dominance.");
assert.match(main, /const notApplicable = dominance === "چپ غالب"/, "Spoken segment choices exclude left-inapplicable right PDA/PL branches.");
assert.match(main, /dominance === "راست غالب" \? new Set\(\["15"\]\)/, "Spoken segment choices exclude left PDA in right dominance.");
assert.match(main, /ثبت سگمنت‌ها/, "The doctor can confirm combined voice and touch segment selections by voice.");

assert.match(main, /یا روی نشانگرها لمس کنید/, "The four coronary diagrams explicitly offer touch selection.");
assert.match(main, /replace\(\/\(\?:نه\|نُه\)\\s\*\(\?:آ\|اِی\|ای\)\/g, "9a"\)/, "Speech input recognizes the spoken 9a segment.");








function diagramSegments(name) {
  const match = main.match(new RegExp(`const ${name}=diagram\\([\\s\\S]*?,\\s*(\\[\\[.*?\\]\\])\\);`));
  assert.ok(match, `The ${name} diagram defines a segment marker list.`);
  return [...match[1].matchAll(/\["([^"]+)",\d+,\d+\]/g)].map(item => item[1]);
}
assert.deepEqual(diagramSegments("rcaRight"), ["1","2","3","4","16","16a","16b","16c"],
  "Right-dominant RCA diagram contains only its expected SYNTAX segments.");
assert.deepEqual(diagramSegments("rcaLeft"), ["1","2","3"],
  "Left-dominant RCA diagram contains only its expected SYNTAX segments.");
assert.deepEqual(diagramSegments("leftRight"), ["5","6","7","8","9","9a","10","10a","11","12","12a","12b","13","14","14a","14b"],
  "Right-dominant left coronary diagram contains its expected segments and excludes left PDA.");
assert.deepEqual(diagramSegments("leftLeft"), ["5","6","7","8","9","9a","10","10a","11","12","12a","12b","13","14","14a","14b","15"],
  "Left-dominant left coronary diagram includes left PDA segment 15.");

function diagramPathTopology(name) {
  const start = main.indexOf(`const ${name}=diagram(`);
  assert.ok(start >= 0, `The ${name} diagram exists.`);
  const end = main.indexOf("\n      const ", start + 1);
  const source = main.slice(start, end < 0 ? undefined : end);
  return [...source.matchAll(/<path data-segment="([^"]+)" data-from="([^"]+)" data-to="([^"]+)"/g)]
    .map(match => [match[1], match[2], match[3]]);
}

function assertDiagramGeometryConnected(name) {
  const start = main.indexOf(`const ${name}=diagram(`);
  const end = main.indexOf("\n      const ", start + 1);
  const source = main.slice(start, end < 0 ? undefined : end);
  const paths = [...source.matchAll(/<path data-segment="([^"]+)" data-from="([^"]+)" data-to="([^"]+)" d="([^"]+)"/g)];
  const nodes = new Map();
  for (const path of paths) {
    const [, segment, from, to, d] = path;
    const coordinates = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const startPoint = coordinates.slice(0, 2).join(",");
    const endPoint = coordinates.slice(-2).join(",");
    for (const [node, point] of [[from, startPoint], [to, endPoint]]) {
      if (nodes.has(node)) assert.equal(point, nodes.get(node),
        `${name}: segment ${segment} must connect exactly at shared node ${node}.`);
      else nodes.set(node, point);
    }
  }
  assert.ok(paths.length > 0, `${name} has segment paths with explicit endpoints.`);
}
assertDiagramGeometryConnected("rcaRight");
assertDiagramGeometryConnected("rcaLeft");
assertDiagramGeometryConnected("leftRight");
assertDiagramGeometryConnected("leftLeft");

function sampleSvgPath(d) {
  const tokens = d.match(/[MC]|-?\d+(?:\.\d+)?/g) || [];
  const points = [];
  let i = 0, current = [0, 0];
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === "M") {
      current = [Number(tokens[i++]), Number(tokens[i++])];
      points.push(current);
    } else if (command === "C") {
      const p0 = current;
      const p1 = [Number(tokens[i++]), Number(tokens[i++])];
      const p2 = [Number(tokens[i++]), Number(tokens[i++])];
      const p3 = [Number(tokens[i++]), Number(tokens[i++])];
      for (let step = 1; step <= 200; step++) {
        const t = step / 200, u = 1 - t;
        points.push([
          u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0],
          u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]
        ]);
      }
      current = p3;
    } else {
      throw new Error("Unsupported SVG path command: " + command);
    }
  }
  return points;
}
function assertBranchesStartOnParent(name, parentSegment, branchSegments) {
  const start = main.indexOf(`const ${name}=diagram(`);
  const end = main.indexOf("\n      const ", start + 1);
  const source = main.slice(start, end < 0 ? undefined : end);
  const parent = source.match(new RegExp(`data-segment="${parentSegment}"[^>]+d="([^"]+)"`));
  assert.ok(parent, `${name}: parent segment ${parentSegment} exists.`);
  const parentPoints = sampleSvgPath(parent[1]);
  for (const segment of branchSegments) {
    const branch = source.match(new RegExp(`data-segment="${segment}"[^>]+d="M(-?\\d+(?:\\.\\d+)?) (-?\\d+(?:\\.\\d+)?)`));
    assert.ok(branch, `${name}: branch segment ${segment} exists.`);
    const point = [Number(branch[1]), Number(branch[2])];
    const distance = Math.min(...parentPoints.map(p => Math.hypot(p[0]-point[0], p[1]-point[1])));
    assert.ok(distance <= 1.5, `${name}: branch ${segment} must originate on parent ${parentSegment}; nearest distance was ${distance.toFixed(2)} SVG units.`);
  }
}
for (const name of ["leftRight","leftLeft"]) {
  assertBranchesStartOnParent(name, "11", ["12a","12b"]);
  assertBranchesStartOnParent(name, "13", ["14","14a","14b"]);
}


assert.deepEqual(diagramPathTopology("rcaRight"), [
  ["1","ostium","rca-mid-1"],["2","rca-mid-1","rca-mid-2"],["3","rca-mid-2","crux"],
  ["4","crux","right-pda"],["16","crux","right-pl"],["16a","right-pl-a-origin","right-pl-a"],
  ["16b","right-pl-b-origin","right-pl-b"],["16c","right-pl-c-origin","right-pl-c"]
], "Right-dominant RCA paths preserve the official PDA and posterolateral branch topology.");

assert.match(main, /data-segment="16a" data-from="right-pl-a-origin"[^>]+d="M154 158/,
  "RCA segment 16a starts on the segment 16 trunk.");
assert.match(main, /data-segment="16b" data-from="right-pl-b-origin"[^>]+d="M169 145/,
  "RCA segment 16b starts on the segment 16 trunk.");
assert.match(main, /data-segment="16c" data-from="right-pl-c-origin"[^>]+d="M183 131/,
  "RCA segment 16c starts on the segment 16 trunk.");
assert.deepEqual(diagramPathTopology("rcaLeft"), [
  ["1","ostium","rca-mid-1"],["2","rca-mid-1","rca-mid-2"],["3","rca-mid-2","crux"]
], "Left-dominant RCA does not draw right PDA or posterolateral branches.");
const expectedLeftTopology = [
  ["5","left-ostium","lm-junction"],["6","lm-junction","lad-mid"],["7","lad-mid","lad-distal"],
  ["8","lad-distal","apex"],["9","lad-mid","diag-1"],["9a","lad-mid","diag-1a"],
  ["10","lad-distal","diag-2"],["10a","lad-distal","diag-2a"],["11","lm-junction","cx-junction"],
  ["12","lm-junction","ramus"],["12a","cx-mid-1","om-1"],["12b","cx-mid-2","om-2"],
  ["13","cx-junction","cx-crux"],["14","cx-pl-1","left-pl"],["14a","cx-pl-2","left-pl-a"],
  ["14b","cx-pl-3","left-pl-b"]
];
assert.deepEqual(diagramPathTopology("leftRight"), expectedLeftTopology,
  "Right-dominant left coronary paths preserve LM, LAD, diagonal, circumflex and obtuse-marginal branches.");
assert.deepEqual(diagramPathTopology("leftLeft"), [...expectedLeftTopology,["15","cx-crux","left-pda"]],
  "Left dominance adds PDA segment 15 from the distal circumflex crux.");

assert.match(main, /data-segment="12a" data-from="cx-mid-1"/,
  "Obtuse marginal segment 12a branches from the proximal circumflex course.");
assert.match(main, /data-segment="12b" data-from="cx-mid-2"/,
  "Obtuse marginal segment 12b branches farther along the circumflex course.");
assert.match(main, /data-segment="14" data-from="cx-pl-1"/,
  "Posterolateral segment 14 branches from the distal circumflex trunk.");
assert.match(main, /data-segment="14a" data-from="cx-pl-2"/,
  "Posterolateral segment 14a is a separate side branch, not a continuation of 14.");
assert.match(main, /data-segment="14b" data-from="cx-pl-3"/,
  "Posterolateral segment 14b is a separate side branch, not a continuation of 14a.");

assert.match(main, /data-segment="12a"[^>]+d="M52 76/,
  "OM1 originates on the proximal LCX parent course.");
assert.match(main, /data-segment="12b"[^>]+d="M47 95/,
  "OM2 originates farther down the LCX parent course.");
assert.match(main, /data-segment="14"[^>]+d="M48 145/,
  "Left posterolateral segment 14 originates on distal LCX.");
assert.match(main, /data-segment="14a"[^>]+d="M62 178/,
  "Left posterolateral segment 14a originates on distal LCX.");
assert.match(main, /data-segment="14b"[^>]+d="M81 201/,
  "Left posterolateral segment 14b originates on distal LCX.");



assert.match(main, /\["RCA","Posterior descending \(PDA\)","4"\]/, "The table includes right PDA segment 4.");
assert.match(main, /\["RCA","Posterolateral from RCA","16"\]/, "The table includes right PL segment 16.");
assert.match(main, /\["RCA","Posterolateral branch 1","16a"\]/, "The table includes segment 16a.");
assert.match(main, /\["RCA","Posterolateral branch 2","16b"\]/, "The table includes segment 16b.");
assert.match(main, /\["RCA","Posterolateral branch 3","16c"\]/, "The table includes segment 16c.");
assert.match(main, /segment-table-row/, "A numbered segment table is rendered alongside the map.");
assert.match(main, /const isLesionSegmentQuestion\s*=\s*\/\^lesion\\d\+_segments\$\//, "Dominance-specific filtering is limited to lesion segment questions.");
assert.match(main, /if\(dominance==="چپ غالب"\)return !\["4","16","16a","16b","16c"\]\.includes\(seg\)/, "Left dominance excludes right PDA and right posterolateral segments.");
assert.match(main, /if\(dominance==="راست غالب"\)return seg!=="15"/, "Right dominance excludes the left PDA segment.");
assert.match(main, /map\.querySelectorAll\("\[data-segment\]"\)/, "The coronary map hides segments not applicable to the selected dominance.");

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
assert.match(main, /if\(\/\^lesion\\d\+_segments\$\/\.test\(q\.key\)\)\{\s*const prefix=q\.key\.replace\("_segments",""\);\s*const chosen=String\(answer\)\.split\(","\)/, "A CTO may only select its starting segment.");

const totalOcclusion = main.indexOf('questions.push({ key: k + "totalOcclusion"');
const stenosis = main.indexOf('questions.push({ key: k + "stenosisPercent"');
const segments = main.indexOf('questions.push({ key: k + "segments"');
assert.ok(totalOcclusion >= 0 && totalOcclusion < stenosis && stenosis < segments,
  "Each lesion asks total occlusion, then stenosis, then involved segments.");

assert.match(main, /سِگْمِنْتْ/);
assert.match(main, /replace\(\/\\s\+\/g, " "\)/, "Persian prompt whitespace normalization uses a real whitespace regex.");
assert.doesNotMatch(main, /تایم‌آی‌اِم‌آی صِفْر/);
console.log("Adaptive vessel-first voice dialogue checks passed.");

assert.doesNotMatch(html, /۲\. ثبت ضایعه عروق کرونر|name="lesionSegment"|id="addLesion"/, "The separate manual lesion-entry form is removed.");

assert.match(html, /\.segment-diagram-grid\{grid-template-columns:1fr\}/,
  "The four coronary diagrams use a readable single-column layout on mobile.");
assert.match(html, /@media\(max-width:760px\)\{\.segment-diagram-grid\{grid-template-columns:1fr\}/,
  "Coronary diagrams stack at the 709-pixel phone screenshot viewport as well.");
assert.match(html, /<svg viewBox="0 0 250 230" role="img"/,
  "The SVG viewport leaves room for distal PDA and apical vessel endings without clipping.");
assert.match(html, /dominance-diagram-groups/, "The four maps are organized into dominance groups.");
assert.match(html, /غلبهٔ راست/, "The right-dominance group has an explicit heading.");
assert.match(html, /غلبهٔ چپ/, "The left-dominance group has an explicit heading.");
assert.match(html, /rcaRight\+leftRight/, "Right-dominance RCA and left-system diagrams are grouped together.");
assert.match(html, /rcaLeft\+leftLeft/, "Left-dominance RCA and left-system diagrams are grouped together.");
assert.match(html, /\.dominance-diagram-groups\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, "Dominance groups use two columns on wide screens.");
assert.match(html, /\.segment-diagram-grid\{display:grid;grid-template-columns:1fr;gap:8px\}/, "Each dominance group stacks its two maps vertically.");

assert.match(html, /۲\. نتایج محاسبه و جمع‌بندی/,
  "Section two is presented as calculation results, not a questionnaire.");
assert.match(html, /پزشک هیچ فرم یا متن دستی در این قسمت پُر نمی‌کند/,
  "Section two explicitly states that no manual text entry is required.");
const resultsStart = html.indexOf('۲. نتایج محاسبه و جمع‌بندی');
const resultsEnd = html.indexOf('<footer', resultsStart);
const resultsSection = html.slice(resultsStart, resultsEnd);
assert.doesNotMatch(resultsSection, /<(?:input|textarea|select)\b/,
  "The results section contains no physician text-entry controls.");
