import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/sts.html", "utf8");
assert.match(html, /<html lang="en" dir="ltr">/, "STS intake must be English and left-to-right.");
for (const id of ["procedure","urgency","age","sex","height","weight","diabetes","renal","lung","vascular","heartfailure","ef","mi","shock","start","stop","speak","review","completeAssessment","completionStatus"]) {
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

assert.match(html, /id="startInterview"/, "STS provides a dedicated English voice interview start control.");
assert.match(html, /id="confirmAnswer"/, "Every spoken STS answer can be explicitly confirmed before it enters the form.");
assert.match(html, /id="repeatQuestion"/, "The physician can repeat an STS question by voice or button.");
assert.match(html, /id="skipQuestion"/, "The physician can skip an STS question.");
assert.match(html, /What is the planned cardiac surgery procedure\?/, "The STS interview asks the procedure question aloud in English.");
assert.match(html, /Say confirm to save this answer/, "The STS interview supports spoken confirmation of a recognized answer.");
assert.match(html, /function parse\(q,raw\)/, "The STS interview parses spoken answers into the corresponding form field.");

assert.match(html, /recognition\.lang="en-US"/, "STS voice recognition is configured for English.");
assert.match(html, /speak\(q\[2\],\(\)=>listen\("interview"\)\)/, "The next spoken STS question automatically starts listening after the prompt.");
assert.match(html, /Say confirm to save this answer/, "The physician must confirm a proposed voice answer before it is written to a field.");
assert.match(html, /speak\("I could not confidently identify that answer\. Please repeat\.",\(\)=>listen\("interview"\)\)/, "Unclear STS answers trigger a repeat prompt and resume listening.");
assert.match(html, /No STS risk estimate has been calculated/, "The intake interview does not invent an STS risk percentage.");

assert.match(html, /recognition\.continuous=false/, "STS speech recognition uses a single-answer listening session.");
assert.match(html, /Microphone is active\. Speak your answer now/, "STS visibly confirms when the microphone is actively listening.");
assert.match(html, /Microphone permission is blocked/, "STS explains microphone permission failures.");
assert.match(html, /service-not-allowed/, "STS explains when the browser speech service is unavailable.");
assert.match(html, /coronary artery bypass/, "STS recognizes the full spoken CABG procedure name.");

assert.match(html, /All 14 of 14 intake questions have an entry/, "STS completion action confirms when every intake field has an entry.");
assert.match(html, /Assessment incomplete/, "STS completion action reports missing answers instead of marking an incomplete assessment complete.");
assert.match(html, /validated STS calculator/, "STS completion action must not claim to calculate a risk score without the validated engine.");
assert.match(html, /recognition\.continuous=false/, "STS speech recognition uses a single-answer listening session.");
assert.match(html, /Microphone is active\. Speak your answer now/, "STS visibly confirms when the microphone is actively listening.");
assert.match(html, /Microphone permission is blocked/, "STS explains microphone permission failures.");
assert.match(html, /service-not-allowed/, "STS explains when the browser speech service is unavailable.");
assert.match(html, /coronary artery bypass/, "STS recognizes the full spoken CABG procedure name.");

assert.match(html, /saved automatically\\. Moving to the next question/, "Recognized answers are auto-saved and the next question is asked.");
assert.doesNotMatch(html, /Confirm answer|Say “confirm”/, "No per-answer confirmation prompt remains.");
assert.match(html, /That answer did not match an available option/, "Unmatched speech is not saved.");
