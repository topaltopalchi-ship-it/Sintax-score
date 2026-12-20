/**
 * Cardio Voice — SYNTAX Score I calculation core.
 * Method: published SYNTAX Score I segment weights and lesion modifiers.
 * This is a research prototype, not a clinically validated medical device.
 */

const MAX_LESIONS = 12;
const SEGMENT_WEIGHTS = Object.freeze({
  right: Object.freeze({
    "1":1,"2":1,"3":1,"4":1,"5":5,"6":3.5,"7":2.5,"8":1,
    "9":1,"9a":1,"10":0.5,"10a":0.5,"11":1.5,"12":1,"12a":1,
    "12b":1,"13":0.5,"14":0.5,"14a":0.5,"14b":0.5,
    "16":0.5,"16a":0.5,"16b":0.5,"16c":0.5
  }),
  left: Object.freeze({
    "1":0,"2":0,"3":0,"5":6,"6":3.5,"7":2.5,"8":1,"9":1,"9a":1,"10":0.5,"10a":0.5,
    "11":2.5,"12":1,"12a":1,"12b":1,"13":1.5,"14":1,"14a":1,
    "14b":1,"15":1
  })
});

const BIFURCATION_JUNCTIONS = Object.freeze([
  ["5","6","11"],["6","7","9"],["7","8","10"],
  ["11","13","12a"],["13","14","14a"],["3","4","16"],["13","14","15"]
]);
const TRIFURCATION_JUNCTIONS = Object.freeze([
  ["3","4","16","16a"],["5","6","11","12"],
  ["11","12a","12b","13"],["6","7","9","9a"],["7","8","10","10a"]
]);
const VALID_MEDINA = Object.freeze({
  "100":1,"010":1,"110":1,"111":2,"001":2,"101":2,"011":2
});

function isBool(v) { return typeof v === "boolean"; }
function isAllowedJunction(value, junctions) {
  const key = String(value || "").split(/[\/,\s]+/).filter(Boolean).join("/");
  return junctions.some(j => j.join("/") === key);
}
function junctionIntersectsSegments(value, segments, junctions) {
  const key = String(value || "").split(/[\/,\s]+/).filter(Boolean).join("/");
  const junction = junctions.find(j => j.join("/") === key);
  return !!junction && junction.some(segment => (segments || []).includes(segment));
}

function junctionAllowedForDominance(value, junctions, dominance) {
  const key = String(value || "").split(/[\\/,\\s]+/).filter(Boolean).join("/");
  const junction = junctions.find(j => j.join("/") === key);
  const weights = SEGMENT_WEIGHTS[dominance] || {};
  return !!junction && junction.every(segment => Object.prototype.hasOwnProperty.call(weights, segment));
}

function validateCase(data) {
  const errors = [];
  if (!data || !["right","left"].includes(data.dominance)) {
    errors.push("غلبه عروق باید راست یا چپ مشخص شود.");
  }
  if (!Array.isArray(data?.lesions) || data.lesions.length < 1) {
    errors.push("حداقل یک ضایعه باید ثبت شود.");
    return errors;
  }
  if (data.lesions.length > MAX_LESIONS) errors.push("حداکثر ۱۲ ضایعه مجاز است.");

  data.lesions.forEach((l, i) => {
    const n = i + 1;
    if (!Number.isFinite(l.stenosisPercent) || l.stenosisPercent < 0 || l.stenosisPercent > 100)
      errors.push("ضایعه " + n + ": درصد تنگی باید بین صفر تا ۱۰۰ باشد.");
    if (l.stenosisPercent < 50) return;
    if (!isBool(l.vesselDiameterAtLeast15)) errors.push("ضایعه " + n + ": مشخص کنید قطر مرجع رگ حداقل ۱٫۵ میلی‌متر است یا نه.");
    if (l.vesselDiameterAtLeast15 === false) return;
    if (!Array.isArray(l.segments) || !l.segments.length)
      errors.push("ضایعه " + n + ": سگمنت درگیر مشخص نشده است.");
    else {
      if (new Set(l.segments).size !== l.segments.length) errors.push("ضایعه " + n + ": سگمنت تکراری دارد.");
      for (const s of l.segments) {
        if (!Object.prototype.hasOwnProperty.call(SEGMENT_WEIGHTS[data.dominance] || {}, s)) errors.push("ضایعه " + n + ": سگمنت " + s + " با غلبه انتخاب‌شده سازگار نیست.");
      }
    }
    if (l.isTotalOcclusion !== (l.stenosisPercent === 100))
      errors.push("ضایعه " + n + ": وضعیت انسداد کامل با درصد تنگی ۱۰۰٪ باید هماهنگ باشد.");
    if (l.isTotalOcclusion) {
      if (l.segments?.length !== 1) errors.push("ضایعه " + n + ": برای انسداد کامل فقط سگمنت شروع انسداد ثبت می‌شود.");
      if (!["over3months","unknown","under3months"].includes(l.occlusionAge)) errors.push("ضایعه " + n + ": سن انسداد کامل مشخص نیست.");
      if (!isBool(l.bluntStump) || !isBool(l.bridgingCollaterals)) errors.push("ضایعه " + n + ": مشخصات کنده و کولترال انسداد کامل ناقص است.");
      if (!["none","small","both","large"].includes(l.sideBranchAtOcclusion)) errors.push("ضایعه " + n + ": اندازه شاخه جانبی در محل انسداد مشخص نیست.");
      if (!Number.isInteger(l.nonVisibleSegments) || l.nonVisibleSegments < 0) errors.push("ضایعه " + n + ": تعداد سگمنت‌های نامشهود بعد از انسداد نامعتبر است.");
    }
    const f = l.features || {};
    for (const key of ["aortoOstial","severeTortuosity","lesionLengthOver20mm","heavyCalcification","thrombus","bifurcation","trifurcation"]) {
      if (!isBool(f[key])) errors.push("ضایعه " + n + ": وضعیت ویژگی " + key + " مشخص نشده است.");
    }
    if (f.aortoOstial) {
      const hasOriginSegment = (l.segments || []).some(s => ["1","5"].includes(s));
      const hasDoubleOstiumSegment = (l.segments || []).some(s => ["6","11"].includes(s));
      if (!hasOriginSegment && !(hasDoubleOstiumSegment && f.aortoOstialDoubleOstium === true))
        errors.push("ضایعه " + n + ": آئورتواوستیال فقط برای سگمنت‌های ۱ و ۵، یا ۶ و ۱۱ با دهانه دوگانه معتبر است.");
    }
    if (f.bifurcation) {
      const medina = String(f.medina || "").replace(/[^01]/g, "");
      if (!VALID_MEDINA[medina]) errors.push("ضایعه " + n + ": طبقه‌بندی مدینا معتبر نیست.");
      if (!isBool(f.bifurcationAngleLess70)) errors.push("ضایعه " + n + ": زاویه دوشاخه مشخص نشده است.");
      if (!isAllowedJunction(f.bifurcationJunction, BIFURCATION_JUNCTIONS) || !junctionAllowedForDominance(f.bifurcationJunction, BIFURCATION_JUNCTIONS, data.dominance) || !junctionIntersectsSegments(f.bifurcationJunction, l.segments, BIFURCATION_JUNCTIONS)) errors.push("ضایعه " + n + ": محل دوشاخه با سگمنت درگیر تطبیق ندارد.");
    }
    if (f.trifurcation) {
      if (!Number.isInteger(f.trifurcationDiseasedSegments) || f.trifurcationDiseasedSegments < 1 || f.trifurcationDiseasedSegments > 4)
        errors.push("ضایعه " + n + ": تعداد سگمنت‌های درگیر سه‌شاخه باید ۱ تا ۴ باشد.");
      if (!isAllowedJunction(f.trifurcationJunction, TRIFURCATION_JUNCTIONS) || !junctionAllowedForDominance(f.trifurcationJunction, TRIFURCATION_JUNCTIONS, data.dominance) || !junctionIntersectsSegments(f.trifurcationJunction, l.segments, TRIFURCATION_JUNCTIONS)) {
        errors.push("ضایعه " + n + ": محل سه‌شاخه با سگمنت درگیر تطبیق ندارد.");
      } else {
        const junctionKey = String(f.trifurcationJunction || "").split(/[\/,\s]+/).filter(Boolean).join("/");
        const junction = TRIFURCATION_JUNCTIONS.find(j => j.join("/") === junctionKey);
        const involved = junction.filter(segment => (l.segments || []).includes(segment)).length;
        if (involved !== f.trifurcationDiseasedSegments) errors.push("ضایعه " + n + ": تعداد سگمنت‌های سه‌شاخه با سگمنت‌های ثبت‌شده در محل اتصال برابر نیست.");
      }
    }
  });

  if (!Array.isArray(data.diffuseDiseaseSegments)) errors.push("سگمنت‌های بیماری منتشر باید مشخص شوند؛ در صورت نبود، آرایه خالی ارسال شود.");
  else {
    if (new Set(data.diffuseDiseaseSegments).size !== data.diffuseDiseaseSegments.length) errors.push("سگمنت بیماری منتشر تکراری است.");
    const vesselOf = segment => {
      if (["1","2","3","4"].includes(segment)) return "RCA";
      if (segment === "5") return "LM";
      if (["6","7","8","9","9a","10","10a"].includes(segment)) return "LAD";
      if (["11","12","12a","12b","13","14","14a","14b","15"].includes(segment)) return "LCX";
      if (["16","16a","16b","16c"].includes(segment)) return "RCA";
      return null;
    };
    const ctoVessels = new Set(data.lesions.filter(l => l.isTotalOcclusion === true && l.segments?.length).map(l => vesselOf(l.segments[0])).filter(Boolean));
    for (const s of data.diffuseDiseaseSegments) {
      if (!Object.prototype.hasOwnProperty.call(SEGMENT_WEIGHTS[data.dominance] || {}, s)) errors.push("سگمنت منتشر " + s + " با غلبه انتخاب‌شده سازگار نیست.");
      if (ctoVessels.has(vesselOf(s))) errors.push("سگمنت منتشر " + s + " در رگی ثبت شده که انسداد کامل دارد؛ امتیاز بیماری منتشر در همان رگ قابل ثبت نیست.");
    }
  }
  return [...new Set(errors)];
}

function calculateSyntaxScoreI(data) {
  const errors = validateCase(data);
  if (errors.length) return { status:"incomplete", score:null, errors };
  let total = 0;
  const breakdown = [];

  data.lesions.forEach((l, i) => {
    if (l.stenosisPercent < 50 || l.vesselDiameterAtLeast15 === false) return;
    const multiplier = l.isTotalOcclusion ? 5 : 2;
    let score = l.segments.reduce((sum, segment) => sum + SEGMENT_WEIGHTS[data.dominance][segment] * multiplier, 0);
    const f = l.features;
    const points = {};
    const add = (name, value) => { if (value) { score += value; points[name] = value; } };

    if (l.isTotalOcclusion) {
      add("انسداد مزمن یا با زمان نامشخص", ["over3months","unknown"].includes(l.occlusionAge) ? 1 : 0);
      add("کنده صاف", l.bluntStump ? 1 : 0);
      add("کولترال بریجینگ", l.bridgingCollaterals ? 1 : 0);
      add("شاخه جانبی کوچک در محل انسداد", ["small","both"].includes(l.sideBranchAtOcclusion) ? 1 : 0);
      add("سگمنت‌های نامشهود پس از انسداد", l.nonVisibleSegments);
    }
    if (f.trifurcation) add("سه‌شاخه", ({1:3,2:4,3:5,4:6})[f.trifurcationDiseasedSegments]);
    if (f.bifurcation) {
      const medina = String(f.medina).replace(/[^01]/g, "");
      add("دوشاخه مدینا", VALID_MEDINA[medina]);
      add("زاویه دوشاخه کمتر از ۷۰ درجه", f.bifurcationAngleLess70 ? 1 : 0);
    }
    add("آئورتواوستیال", f.aortoOstial ? 1 : 0);
    add("پیچ‌خوردگی شدید", f.severeTortuosity ? 2 : 0);
    add("طول ضایعه بیش از ۲۰ میلی‌متر", f.lesionLengthOver20mm ? 1 : 0);
    add("کلسیفیکاسیون شدید", f.heavyCalcification ? 2 : 0);
    add("ترومبوز", f.thrombus ? 1 : 0);
    total += score;
    breakdown.push({
      lesion:i+1,
      base:score - Object.values(points).reduce((a,b)=>a+b,0),
      additional:points,
      total:score
    });
  });

  const diffusePoints = data.diffuseDiseaseSegments.length;
  total += diffusePoints;
  return {
    status:"prototype_calculation",
    score:Math.round(total*100)/100,
    breakdown,
    excludedLesions:data.lesions.filter(l => l.vesselDiameterAtLeast15 === false || l.stenosisPercent < 50).length,
    diffuseDisease:{segments:[...data.diffuseDiseaseSegments],points:diffusePoints},
    disclaimer:"محاسبه آزمایشی است؛ تا زمان آزمون تطبیقی با محاسبه‌گر رسمی و پرونده‌های مرجع، برای تصمیم بالینی استفاده نشود."
  };
}

export { SEGMENT_WEIGHTS, BIFURCATION_JUNCTIONS, TRIFURCATION_JUNCTIONS, validateCase, calculateSyntaxScoreI };
