import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/sts.html", "utf8");
assert.match(html, /<html lang="en" dir="ltr">/, "STS intake must be English and left-to-right.");
for (const id of ["procedure","urgency","age","sex","height","weight","diabetes","renal","lung","vascular","heartfailure","ef","mi","shock","start","stop","speak","review"]) {
  assert.ok(html.includes('id="'+id+'"'), "Missing STS intake control: "+id);
}
assert.match(html, /recognition\.lang="en-US"/, "Speech recognition must use English (US).");
assert.match(html, /u\.lang="en-US"/, "Speech output must use English (US).");
assert.match(html, /No risk percentage is generated here/, "The prototype must not imply a calculated STS risk.");
assert.match(html, /No STS risk estimate has been calculated/, "Review must clearly state that no STS estimate was calculated.");
const script = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
assert.ok(script, "STS page must include its voice and review script.");
new Function(script[1]);
console.log("English STS intake structure and inline JavaScript are valid.");
