import test from "node:test";
import assert from "node:assert/strict";
import { calculateSyntaxScoreI, SEGMENT_WEIGHTS } from "../src/syntax-engine.js";

const noFeatures = () => ({
  aortoOstial:false,
  severeTortuosity:false,
  lesionLengthOver20mm:false,
  heavyCalcification:false,
  thrombus:false,
  bifurcation:false,
  trifurcation:false
});

test("three separate 70 percent proximal RCA LAD and LCX lesions calculate to 12 in right dominance", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[
      {stenosisPercent:70,vesselDiameterAtLeast15:true,segments:["1"],isTotalOcclusion:false,features:noFeatures()},
      {stenosisPercent:70,vesselDiameterAtLeast15:true,segments:["6"],isTotalOcclusion:false,features:noFeatures()},
      {stenosisPercent:70,vesselDiameterAtLeast15:true,segments:["11"],isTotalOcclusion:false,features:noFeatures()}
    ],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"prototype_calculation");
  assert.equal(result.score,12);
  assert.deepEqual(result.breakdown.map(x=>x.total),[2,7,3]);
  assert.equal(result.diffuseDisease.points,0);
});

test("right-dominant left-main lesion uses weight 5 × 2", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"prototype_calculation");
  assert.equal(result.score,10);
});

test("left-dominant left-main lesion uses weight 6 × 2", () => {
  const result = calculateSyntaxScoreI({
    dominance:"left",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.score,12);
  assert.equal(SEGMENT_WEIGHTS.left["5"],6);
});

test("left-dominant RCA segments 1–3 are valid zero-weight segments", () => {
  const result = calculateSyntaxScoreI({
    dominance:"left",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["1"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:["2","3"]
  });
  assert.equal(result.status,"prototype_calculation");
  assert.equal(result.score,2);
  assert.deepEqual(["1","2","3"].map(s => SEGMENT_WEIGHTS.left[s]),[0,0,0]);
  assert.equal(result.diffuseDisease.points,2);
});

test("dominance-specific PDA and posterolateral segments are accepted only in the matching pattern", () => {
  const makeCase = (dominance, segments) => calculateSyntaxScoreI({
    dominance,
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments,
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });

  assert.equal(makeCase("right",["4","16","16a","16b","16c"]).status,"prototype_calculation");
  assert.equal(makeCase("left",["15"]).status,"prototype_calculation");
  assert.equal(makeCase("left",["4"]).status,"incomplete");
  assert.equal(makeCase("left",["16"]).status,"incomplete");
  assert.equal(makeCase("right",["15"]).status,"incomplete");
});

test("total occlusion applies ×5 and documented CTO modifiers", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:100, vesselDiameterAtLeast15:true, segments:["1"],
      isTotalOcclusion:true, occlusionAge:"unknown", bluntStump:true,
      bridgingCollaterals:false, sideBranchAtOcclusion:"small", nonVisibleSegments:2,
      features:noFeatures()
    }],
    diffuseDiseaseSegments:["13"]
  });
  assert.equal(result.score,11);
});

test("bifurcation uses Medina class and angle modifier", () => {
  const features = noFeatures();
  Object.assign(features,{
    bifurcation:true,
    medina:"0,1,0",
    bifurcationAngleLess70:true,
    bifurcationJunction:"6/7/9"
  });
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:70, vesselDiameterAtLeast15:true, segments:["7"],
      isTotalOcclusion:false, features
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.score,7);
});

test("trifurcation adds points based on diseased segment count", () => {
  const features = noFeatures();
  Object.assign(features,{
    trifurcation:true,
    trifurcationDiseasedSegments:1,
    trifurcationJunction:"5, 6, 11, 12"
  });
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.score,13);
});

test("left-dominant PDA bifurcation junction 13/14/15 is rejected in right dominance", () => {
  const makeCase = dominance => {
    const features = noFeatures();
    Object.assign(features, {
      bifurcation:true,
      medina:"0,1,0",
      bifurcationAngleLess70:false,
      bifurcationJunction:"13/14/15"
    });
    return calculateSyntaxScoreI({
      dominance,
      lesions:[{
        stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["13"],
        isTotalOcclusion:false, features
      }],
      diffuseDiseaseSegments:[]
    });
  };

  assert.equal(makeCase("left").status,"prototype_calculation");
  assert.equal(makeCase("right").status,"incomplete");
  assert.match(makeCase("right").errors.join(" "),/محل دوشاخه با سگمنت درگیر تطبیق ندارد/);
});

test("missing vessel diameter blocks score instead of assuming eligibility", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/قطر مرجع رگ/);
});


test("vessels below 1.5 mm are excluded from the score", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:false, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"prototype_calculation");
  assert.equal(result.score,0);
  assert.equal(result.excludedLesions,1);
});

test("stenosis below 50 percent is excluded without requiring vessel diameter", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:40, segments:["5"], isTotalOcclusion:false,
      features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"prototype_calculation");
  assert.equal(result.score,0);
  assert.equal(result.excludedLesions,1);
});

test("aorto-ostial segment 6 requires double coronary ostium", () => {
  const features = noFeatures();
  Object.assign(features,{aortoOstial:true,aortoOstialDoubleOstium:false});
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["6"],
      isTotalOcclusion:false, features
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.match(result.errors.join(" "),/دهانه دوگانه/);
});

test("aorto-ostial segment 6 scores when double ostium is confirmed", () => {
  const features = noFeatures();
  Object.assign(features,{aortoOstial:true,aortoOstialDoubleOstium:true});
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["6"],
      isTotalOcclusion:false, features
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.score,8);
});

test("stenosis percentage outside 0–100 is rejected", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:120, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/درصد تنگی باید بین صفر تا ۱۰۰/);
});

test("duplicate segments within one lesion are rejected", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["6","6"],
      isTotalOcclusion:false, features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/سگمنت تکراری/);
});

test("total occlusion cannot include distal unseen segments as lesion segments", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:100, vesselDiameterAtLeast15:true, segments:["1","2"],
      isTotalOcclusion:true, occlusionAge:"unknown", bluntStump:true,
      bridgingCollaterals:false, sideBranchAtOcclusion:"none", nonVisibleSegments:1,
      features:noFeatures()
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/فقط سگمنت شروع انسداد/);
});

test("missing diffuse-disease input is rejected rather than assumed empty", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features:noFeatures()
    }]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/بیماری منتشر باید مشخص شوند/);
});


test("trifurcation diseased-segment count must match segments at the selected junction", () => {
  const features = noFeatures();
  Object.assign(features,{
    trifurcation:true,
    trifurcationDiseasedSegments:2,
    trifurcationJunction:"5/6/11/12"
  });
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:80, vesselDiameterAtLeast15:true, segments:["5"],
      isTotalOcclusion:false, features
    }],
    diffuseDiseaseSegments:[]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/تعداد سگمنت‌های سه‌شاخه/);
});

test("diffuse disease is rejected in the same vessel as a total occlusion", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:100, vesselDiameterAtLeast15:true, segments:["1"],
      isTotalOcclusion:true, occlusionAge:"unknown", bluntStump:false,
      bridgingCollaterals:false, sideBranchAtOcclusion:"none", nonVisibleSegments:0,
      features:noFeatures()
    }],
    diffuseDiseaseSegments:["3"]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/در رگی ثبت شده که انسداد کامل دارد/);
});


test("CTO in an RCA posterolateral segment excludes diffuse disease in the RCA territory", () => {
  const result = calculateSyntaxScoreI({
    dominance:"right",
    lesions:[{
      stenosisPercent:100, vesselDiameterAtLeast15:true, segments:["16"],
      isTotalOcclusion:true, occlusionAge:"unknown", bluntStump:false,
      bridgingCollaterals:false, sideBranchAtOcclusion:"none", nonVisibleSegments:0,
      features:noFeatures()
    }],
    diffuseDiseaseSegments:["1"]
  });
  assert.equal(result.status,"incomplete");
  assert.equal(result.score,null);
  assert.match(result.errors.join(" "),/در رگی ثبت شده که انسداد کامل دارد/);
});

test("all segment weights match the published SYNTAX Score I dominance tables", () => {
  assert.deepEqual(SEGMENT_WEIGHTS.right, {
    "1":1,"2":1,"3":1,"4":1,"5":5,"6":3.5,"7":2.5,"8":1,
    "9":1,"9a":1,"10":0.5,"10a":0.5,"11":1.5,"12":1,"12a":1,
    "12b":1,"13":0.5,"14":0.5,"14a":0.5,"14b":0.5,
    "16":0.5,"16a":0.5,"16b":0.5,"16c":0.5
  });
  assert.deepEqual(SEGMENT_WEIGHTS.left, {
    "1":0,"2":0,"3":0,"5":6,"6":3.5,"7":2.5,"8":1,
    "9":1,"9a":1,"10":0.5,"10a":0.5,"11":2.5,"12":1,
    "12a":1,"12b":1,"13":1.5,"14":1,"14a":1,"14b":1,"15":1
  });
});

