/**
 * Cardio Voice — SYNTAX Score I calculation core (development scaffold).
 *
 * IMPORTANT:
 * This module does NOT ship an official segment-weight table. A numeric score is
 * returned only when a separately verified segmentWeights map is supplied.
 * Do not use this prototype for clinical decisions.
 *
 * Method basis: original SYNTAX Score algorithm and published definitions.
 */

const MAX_LESIONS = 12;
const MIN_STENOSIS = 50;
const MIN_VESSEL_DIAMETER_MM = 1.5;

const ADDITIVE_POINTS = Object.freeze({
  chronicTotalOcclusion: 1,
  bluntStump: 1,
  bridgingCollaterals: 1,
  sideBranchAtOcclusion: 1,
  aortoOstial: 1,
  severeTortuosity: 2,
  lesionLengthOver20mm: 1,
  heavyCalcification: 2,
  thrombus: 1
});

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function validateCase(caseData) {
  const errors = [];
  if (!caseData || !["right", "left"].includes(caseData.dominance)) {
    errors.push("غلبه عروق باید راست یا چپ مشخص شود.");
  }
  if (!Array.isArray(caseData.lesions) || caseData.lesions.length === 0) {
    errors.push("حداقل یک ضایعه باید ثبت شود.");
    return errors;
  }
  if (caseData.lesions.length > MAX_LESIONS) {
    errors.push("نسخه اصلی الگوریتم حداکثر ۱۲ ضایعه را می‌پذیرد.");
  }

  caseData.lesions.forEach((lesion, index) => {
    const n = index + 1;
    if (!finiteNumber(lesion.stenosisPercent) ||
        lesion.stenosisPercent < MIN_STENOSIS ||
        lesion.stenosisPercent > 100) {
      errors.push("ضایعه " + n + ": درصد تنگی باید بین ۵۰ تا ۱۰۰ باشد.");
    }
    if (!finiteNumber(lesion.vesselDiameterMm) ||
        lesion.vesselDiameterMm < MIN_VESSEL_DIAMETER_MM) {
      errors.push("ضایعه " + n + ": قطر رگ باید حداقل ۱٫۵ میلی‌متر و مشخص باشد.");
    }
    if (!Array.isArray(lesion.segments) || lesion.segments.length === 0) {
      errors.push("ضایعه " + n + ": سگمنت(های) درگیر باید مشخص شود.");
    }
    if (lesion.isTotalOcclusion === true) {
      if (!["over3months", "unknown", "under3months"].includes(lesion.occlusionAge)) {
        errors.push("ضایعه " + n + ": سن انسداد کامل باید مشخص شود.");
      }
      if (typeof lesion.bluntStump !== "boolean" ||
          typeof lesion.bridgingCollaterals !== "boolean" ||
          typeof lesion.sideBranchAtOcclusion !== "boolean") {
        errors.push("ضایعه " + n + ": مشخصات انسداد کامل ناقص است.");
      }
    }
  });
  return errors;
}

function calculateSyntaxScoreI(caseData, segmentWeights) {
  const errors = validateCase(caseData);
  if (errors.length) {
    return { status: "incomplete", score: null, errors };
  }

  if (!segmentWeights || typeof segmentWeights !== "object") {
    return {
      status: "not_calculable",
      score: null,
      errors: ["جدول وزن‌دهی سگمنت‌ها هنوز به نسخه تأییدشده و مستند اضافه نشده است."]
    };
  }

  let total = 0;
  const breakdown = [];

  for (const [index, lesion] of caseData.lesions.entries()) {
    const severityMultiplier = lesion.isTotalOcclusion ? 5 : 2;
    let lesionScore = 0;

    for (const segment of lesion.segments) {
      const weight = segmentWeights[caseData.dominance]?.[segment];
      if (!finiteNumber(weight) || weight <= 0) {
        return {
          status: "not_calculable",
          score: null,
          errors: ["وزن معتبر برای سگمنت " + segment + " در گردش " +
            caseData.dominance + " ثبت نشده است."]
        };
      }
      lesionScore += weight * severityMultiplier;
    }

    const features = lesion.features || {};
    const add = (key, enabled) => {
      if (enabled === true) lesionScore += ADDITIVE_POINTS[key];
    };

    if (lesion.isTotalOcclusion) {
      add("chronicTotalOcclusion",
        lesion.occlusionAge === "over3months" || lesion.occlusionAge === "unknown");
      add("bluntStump", lesion.bluntStump);
      add("bridgingCollaterals", lesion.bridgingCollaterals);
      add("sideBranchAtOcclusion", lesion.sideBranchAtOcclusion);
    }

    add("aortoOstial", features.aortoOstial);
    add("severeTortuosity", features.severeTortuosity);
    add("lesionLengthOver20mm",
      finiteNumber(lesion.lengthMm) && lesion.lengthMm > 20);
    add("heavyCalcification", features.heavyCalcification);
    add("thrombus", features.thrombus);

    if (features.diffuseDiseaseSegments !== undefined) {
      if (!Number.isInteger(features.diffuseDiseaseSegments) ||
          features.diffuseDiseaseSegments < 0) {
        return {
          status: "incomplete",
          score: null,
          errors: ["تعداد سگمنت‌های دارای بیماری منتشر نامعتبر است."]
        };
      }
      lesionScore += features.diffuseDiseaseSegments;
    }

    total += lesionScore;
    breakdown.push({ lesion: index + 1, score: lesionScore });
  }

  return {
    status: "prototype_calculation",
    score: Math.round(total * 100) / 100,
    breakdown,
    disclaimer: "خروجی آزمایشی است و پیش از هرگونه استفاده بالینی باید با محاسبه‌گر مرجع و مجموعه موارد مرجع اعتبارسنجی شود."
  };
}

export { validateCase, calculateSyntaxScoreI, ADDITIVE_POINTS };
