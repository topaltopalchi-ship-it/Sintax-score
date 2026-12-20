import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const main = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/)?.[1];
assert.ok(main, "Main app script exists.");
new Function(main);

assert.match(main, /key:"affectedVessels"[\s\S]*?type:"vessels"/);
assert.match(main, /key:"vesselCount_"\+vessel/);
assert.match(main, /answers\[k\+"vessel"\]=group\.vessel/);
assert.match(main, /answers\[lesionPrefix\+"totalOcclusion"\]==="بله"/);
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
