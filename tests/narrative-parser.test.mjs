import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const script = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
assert.ok(script, "The main inline application script must exist.");

const start = script[1].indexOf("function parseNarrativeLesions");
const end = script[1].indexOf("\n  function applyNarrativeExtraction", start);
assert.ok(start >= 0 && end > start, "Narrative parser function must be present.");

const parserSource = script[1].slice(start, end);
const parseNarrativeLesions = new Function(
  "canonicalizeClinicalSpeech",
  "extractNarrativeLesionCount",
  parserSource + "\nreturn parseNarrativeLesions;"
)(value => value, () => null);

const separated = parseNarrativeLesions(
  "LAD segment 6 stenosis 80%, RCA segment 3 انسداد کامل"
);
assert.equal(separated.lesions.length, 2);
assert.equal(separated.lesions[0].vessel, "LAD");
assert.equal(separated.lesions[0].segment, "6");
assert.equal(separated.lesions[0].stenosisPercent, 80);
assert.equal(separated.lesions[0].totalOcclusion, null);
assert.equal(separated.lesions[1].vessel, "RCA");
assert.equal(separated.lesions[1].segment, "3");
assert.equal(separated.lesions[1].totalOcclusion, "بله");

const reverseOrder = parseNarrativeLesions(
  "segment 6 LAD stenosis 80%"
);
assert.equal(reverseOrder.lesions.length, 1);
assert.equal(reverseOrder.mappingAmbiguous, true,
  "Vessel-after-segment wording must not be silently auto-mapped.");
assert.equal(reverseOrder.lesions[0].vessel, null,
  "A vessel named after the segment must not be backfilled.");
assert.equal(reverseOrder.lesions[0].stenosisPercent, null,
  "A percentage after an ambiguous vessel declaration must not leak backward.");

const sameVessel = parseNarrativeLesions(
  "LAD segment 6 stenosis 80%, segment 7 stenosis 90%"
);
assert.equal(sameVessel.lesions.length, 2);
assert.equal(sameVessel.lesions[0].vessel, "LAD");
assert.equal(sameVessel.lesions[0].stenosisPercent, 80);
assert.equal(sameVessel.lesions[1].vessel, "LAD");
assert.equal(sameVessel.lesions[1].stenosisPercent, 90);

const negatedOcclusion = parseNarrativeLesions(
  "LAD segment 6 انسداد کامل نیست"
);
assert.equal(negatedOcclusion.lesions[0].totalOcclusion, "خیر");

console.log("Narrative parser isolation and ambiguity tests passed.");
