import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const script = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
assert.ok(script, "The main inline application script must exist.");

const source = script[1];
const normalizeStart = source.indexOf("function normalizeSpeech");
const canonicalStart = source.indexOf("function canonicalizeClinicalSpeech");
const canonicalEnd = source.indexOf("\n  function extractNarrativeLesionCount", canonicalStart);
const parserStart = source.indexOf("function parseNarrativeLesions");
const parserEnd = source.indexOf("\n  function applyNarrativeExtraction", parserStart);

assert.ok(normalizeStart >= 0 && canonicalStart > normalizeStart && canonicalEnd > canonicalStart,
  "Speech normalization and canonicalization functions must exist.");
assert.ok(parserStart >= 0 && parserEnd > parserStart, "Narrative parser function must be present.");

const normalizeSource = source.slice(normalizeStart, canonicalStart);
const canonicalSource = source.slice(canonicalStart, canonicalEnd);
const normalizeSpeech = new Function(normalizeSource + "\nreturn normalizeSpeech;")();
const canonicalizeClinicalSpeech = new Function(
  "normalizeSpeech",
  canonicalSource + "\nreturn canonicalizeClinicalSpeech;"
)(normalizeSpeech);

const parserSource = source.slice(parserStart, parserEnd);
const parseNarrativeLesions = new Function(
  "canonicalizeClinicalSpeech",
  "extractNarrativeLesionCount",
  parserSource + "\nreturn parseNarrativeLesions;"
)(canonicalizeClinicalSpeech, () => null);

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

const persianPronunciation = parseNarrativeLesions(
  "ال ای دی بخش ۶ تنگی ۸۰ درصد، آر سی ای بخش ۳ انسداد کامل"
);
assert.equal(persianPronunciation.lesions.length, 2);
assert.equal(persianPronunciation.lesions[0].vessel, "LAD");
assert.equal(persianPronunciation.lesions[0].segment, "6");
assert.equal(persianPronunciation.lesions[0].stenosisPercent, 80);
assert.equal(persianPronunciation.lesions[1].vessel, "RCA");
assert.equal(persianPronunciation.lesions[1].segment, "3");
assert.equal(persianPronunciation.lesions[1].totalOcclusion, "بله");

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

console.log("Narrative parser isolation, canonicalization, and ambiguity tests passed.");
