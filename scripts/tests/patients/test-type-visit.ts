/** npx --yes tsx scripts/tests/patients/test-type-visit.ts */
import { VISIT_NOTE_HINT, parseExtraParam, remembered, typeFollowUps, typeTemplate, visitNoteHint, visitTypes } from "../../../src/lib/patients/typeVisit";
import { buildTypeSummary, isTypeProcedure } from "../../../src/lib/patients/typeSummary";
import { typeSummaryHtml } from "../../../src/lib/documents/pdfHtml";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import type { Appointment, ApptExtra } from "../../../src/types";

let failed = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}`);
  if (!ok) console.log("  وجدنا:", JSON.stringify(a), "توقّعنا:", JSON.stringify(b));
};

let n = 0;
const ap = (patientId: string, date: string, procedure: string, extra?: ApptExtra, status = "done"): Appointment =>
  ({ id: `a${++n}`, patientId, date, startTime: "10:00", durationMin: 30, procedure, status, extra, createdAt: n }) as unknown as Appointment;

const TODAY = "2026-12-19";

// ───── أ3: التذكّر
const A = [
  ap("p1", "2026-10-01", "تقويم - تفعيل", { ortho: { work: "تفعيل", wire: ".014 NiTi", elastics: "II يمين" } }),
  ap("p1", "2026-11-01", "تقويم - تبديل سلك", { ortho: { work: "تبديل سلك", wire: ".016 NiTi" } }),
  ap("p2", "2026-11-10", "تقويم - تفعيل", { ortho: { work: "تفعيل", wire: ".018 SS", elastics: "III" } }),
  ap("p3", "2026-11-15", "زرع - جراحة", { implant: { stage: "جراحة", system: "Straumann", size: "4.1×10" } }),
  ap("p1", "2026-12-25", "تقويم - تفعيل", { ortho: { wire: ".020 SS" } }, "scheduled"),
];
eq("السلك: آخر موعد منجز للمريض (والمجدول لا يُحسب)", remembered(A, "ortho", "p1").wire, ".016 NiTi");
eq("المطاطات خاصة بالمريض: آخر موعد له لا يحمل مطاطات فلا شيء", remembered(A, "ortho", "p1").elastics, undefined);
eq("مريض جديد: السلك من آخر موعد للطبيب", remembered(A, "ortho", "p9").wire, ".018 SS");
eq("مريض جديد: المطاطات لا تُنقل من مريض آخر", remembered(A, "ortho", "p9").elastics, undefined);
eq("نظام الزرعة من آخر زرع للطبيب", remembered(A, "implant", "p9").system, "Straumann");
eq("لا ذاكرة بلا مواعيد", remembered([], "ortho", "p1"), {});

// ───── أ2: القالب
eq("تقويم لمريض بلا سجل: تركيب جهاز", typeTemplate("ortho", [], "p9").procedure, "تقويم - تركيب جهاز");
const tp = typeTemplate("ortho", A, "p1");
eq("تقويم بعد زيارة: تفعيل بالسلك السابق", [tp.procedure, tp.extra.ortho?.wire, tp.durationMin], ["تقويم - تفعيل", ".016 NiTi", 20]);
eq("زرع بلا سجل: جراحة 90 دقيقة", [typeTemplate("implant", [], "p9").procedure, typeTemplate("implant", [], "p9").durationMin], ["زرع - جراحة", 90]);
const ti = typeTemplate("implant", A, "p3");
eq("زرع بعد الجراحة: كشف اندماج بلا قياس", [ti.procedure, ti.extra.implant?.system, ti.extra.implant?.size], ["زرع - كشف اندماج", "Straumann", undefined]);
eq("لا مفاتيح undefined في الإعدادات", Object.keys(ti.extra.implant ?? {}).sort(), ["stage", "system"]);
eq("عصب بلا سجل", typeTemplate("endo", [], "p1").procedure, "عصب - فتح وتنظيف");
eq("تيجان بعد التركيب النهائي تبدأ من جديد", typeTemplate("crowns", [ap("p1", "2026-11-01", "تاج - تركيب نهائي", { crowns: { stage: "تركيب نهائي" } })], "p1").procedure, "تاج - تحضير وطبعة");
eq("عصب بعد «متابعة» يبقى متابعة", typeTemplate("endo", [ap("p1", "2026-11-01", "عصب - متابعة", { endo: { stage: "متابعة" } })], "p1").procedure, "عصب - متابعة");
eq("أطفال", typeTemplate("pedo", [], "p1").procedure, "فلورايد وسدّ وقائي");
eq("مريض ملغى/غائب لا يؤثر", typeTemplate("ortho", [ap("p5", "2026-11-01", "تقويم - تفعيل", { ortho: { work: "تفعيل" } }, "cancelled")], "p5").procedure, "تقويم - تركيب جهاز");

// ───── أ4: المتابعة
const fu = (a: Appointment, appts: Appointment[] = [], birthYear?: number) => typeFollowUps({ appt: a, appts, today: TODAY, birthYear, nowYear: 2026 });
const o = ap("p1", "2026-12-19", "تقويم - تفعيل", { ortho: { work: "تفعيل", nextWeeks: 4 } }, "arrived");
eq("تقويم: بعد 4 أسابيع", fu(o).map((x) => [x.procedure, x.due]), [["تقويم - مراجعة", "2027-01-16"]]);
eq("تقويم: افتراضي 5 أسابيع", fu(ap("p1", "2026-12-19", "تقويم - ربط", { ortho: { work: "ربط" } }, "arrived"))[0].due, "2027-01-23");
eq("إزالة البراكيت: لا متابعة تقويم", fu(ap("p1", "2026-12-19", "تقويم - إزالة براكيت", { ortho: { work: "إزالة براكيت" } }, "arrived")), []);
eq("موعد تقويم قادم يلغي الاقتراح", fu(o, [ap("p1", "2027-01-10", "تقويم - مراجعة", undefined, "scheduled")]), []);
eq("موعد قادم لمريض آخر لا يلغيه", fu(o, [ap("p2", "2027-01-10", "تقويم - مراجعة", undefined, "scheduled")]).length, 1);
eq("زرع: بعد الطبعة تركيب دعامة بعد 14 يومًا", fu(ap("p1", "2026-12-19", "زرع - طبعة", { implant: { stage: "طبعة" } }, "arrived")).map((x) => [x.procedure, x.due, x.extra]), [["زرع - تركيب دعامة", "2027-01-02", { implant: { stage: "تركيب دعامة" } }]]);
eq("زرع: المرحلة من اسم الإجراء إن غابت الإعدادات", fu(ap("p1", "2026-12-19", "زرع - كشف اندماج", undefined, "arrived"))[0]?.procedure, "زرع - طبعة");
eq("جراحة الزرع: لا اقتراح (المتابعات تلقائية)", fu(ap("p1", "2026-12-19", "زرع - جراحة", { implant: { stage: "جراحة" } }, "arrived")), []);
eq("عصب: حشو القنوات بعد أسبوع", fu(ap("p1", "2026-12-19", "عصب - فتح وتنظيف", { endo: { stage: "فتح وتنظيف" } }, "arrived"))[0].procedure, "عصب - حشو قنوات");
eq("تيجان: تجربة بعد 14 يومًا", fu(ap("p1", "2026-12-19", "تاج - تحضير وطبعة", { crowns: { stage: "تحضير وطبعة" } }, "arrived")).map((x) => [x.procedure, x.due]), [["تاج - تجربة", "2027-01-02"]]);
eq("تيجان: بعد التركيب النهائي لا شيء", fu(ap("p1", "2026-12-19", "تاج - تركيب نهائي", { crowns: { stage: "تركيب نهائي" } }, "arrived")), []);
eq("أطفال: فلورايد بعد 6 أشهر لمن عمره < 13", fu(ap("p1", "2026-12-19", "فلورايد وسدّ وقائي", undefined, "arrived"), [], 2018).map((x) => [x.type, x.due]), [["pedo", "2027-06-17"]]);
eq("بالغ: فلورايد لا يعدّ نمط أطفال", fu(ap("p1", "2026-12-19", "فلورايد", undefined, "arrived"), [], 1990), []);
eq("تاريخ ماضٍ يُرفع إلى اليوم", fu(ap("p1", "2026-10-01", "تقويم - ربط", { ortho: { work: "ربط" } }, "arrived"))[0].due, TODAY);
eq("زيارة بلا نمط: لا اقتراح", fu(ap("p1", "2026-12-19", "حشوة", undefined, "arrived")), []);
eq("أنواع الزيارة من الإعدادات والاسم", visitTypes(ap("p1", "2026-12-19", "زرع - تركيب تاج", { crowns: { stage: "تجربة" } }), undefined), ["crowns", "implant"]);

// ───── أ14: ملخص المريض
const pt: any = { id: "p1", name: "مريض <b>س</b>", birthYear: 2018, status: "active", teeth: {}, createdAt: 0 };
const plans: any[] = [
  { id: "pl1", patientId: "p1", title: "خطة", createdAt: 0, items: [
    { id: "i1", procedure: "تقويم - تركيب جهاز", cost: 1000, done: true },
    { id: "i2", procedure: "حشوة", tooth: "16", teeth: ["16"], cost: 100, done: false },
    { id: "i3", procedure: "زرع", tooth: "46", teeth: ["46"], cost: 500, done: false },
  ] },
];
const pays: any[] = [{ id: "m1", patientId: "p1", date: "2026-11-01", amount: 300 }];
const fin = patientPlanFinance(plans, pays, [], "p1").plans;
const sess: any[] = [{ id: "s1", patientId: "p1", date: "2026-10-01", procedure: "تقويم - تركيب جهاز", cost: 1000 }, { id: "s2", patientId: "p1", date: "2026-10-02", procedure: "حشوة", cost: 100 }];
const SA = [
  ap("p1", "2026-11-05", "تقويم - تفعيل", { ortho: { work: "تفعيل", wire: ".016 NiTi" } }),
  ap("p1", "2026-12-30", "تقويم - مراجعة", undefined, "scheduled"),
  ap("p2", "2026-12-28", "تقويم - مراجعة", undefined, "scheduled"),
];
const base = { patient: pt, appointments: SA, sessions: sess, plans: fin, labOrders: [], today: TODAY, nowYear: 2026 };
const so = buildTypeSummary({ ...base, type: "ortho" });
eq("ملخص التقويم: بنود النمط فقط", so.items.map((x) => x.procedure), ["تقويم - تركيب جهاز"]);
eq("ملخص التقويم: التقدّم", so.progress, { done: 1, total: 1 });
eq("ملخص التقويم: القادمة لهذا المريض فقط", so.upcoming, [{ date: "2026-12-30", procedure: "تقويم - مراجعة" }]);
eq("ملخص التقويم: الزيارات الأحدث أولًا", so.visits.map((v) => v.date), ["2026-11-05", "2026-10-01"]);
eq("ملخص التقويم: السلك من آخر زيارة", so.facts.find(([k]) => k === "السلك الحالي")?.[1], ".016 NiTi");
eq("ملخص التقويم: المالية للخطة", so.money && [so.money.paid, so.money.remaining > 0], [300, true]);
eq("نمط بلا بنود: لا مالية ولا تقدّم", [buildTypeSummary({ ...base, type: "crowns" }).money, buildTypeSummary({ ...base, type: "crowns" }).progress.total], [null, 0]);
eq("زرع: بند الخطة فقط", buildTypeSummary({ ...base, type: "implant" }).items.map((x) => [x.procedure, x.teeth]), [["زرع", ["46"]]]);
eq("أطفال: العمر والموعد الوقائي", buildTypeSummary({ ...base, type: "pedo" }).facts.map(([k]) => k), ["العمر", "الموعد الوقائي القادم"]);
eq("تعرّف على إجراء الأطفال", [isTypeProcedure("pedo", "فلورايد"), isTypeProcedure("pedo", "تقويم"), isTypeProcedure("ortho", "تقويم - ربط")], [true, false, true]);
const html = typeSummaryHtml({ clinicName: "ع", doctorName: "د", currency: "ل.س", dateISO: TODAY }, pt, so, { money: true });
eq("PDF: يهرّب اسم المريض", [html.includes("<b>س</b>"), html.includes("&lt;b&gt;س&lt;/b&gt;")], [false, true]);
eq("PDF: فيه العنوان والمتبقي", [html.includes("ملخص تقويم"), html.includes("المتبقي")], [true, true]);
eq("PDF بلا صلاحية المالية: لا متبقي", typeSummaryHtml({ clinicName: "ع", doctorName: "د", currency: "ل.س", dateISO: TODAY }, pt, so, { money: false }).includes("المتبقي"), false);
const empty = typeSummaryHtml({ clinicName: "ع", doctorName: "د", currency: "ل.س", dateISO: TODAY }, pt, buildTypeSummary({ ...base, appointments: [], sessions: [], plans: [], type: "endo" }));
eq("PDF: نمط بلا بيانات يعرض ملاحظة", empty.includes("لا بيانات مسجّلة"), true);

// ───── معامل المسار
eq("JSON صالح", parseExtraParam('{"ortho":{"work":"تفعيل"}}'), { ortho: { work: "تفعيل" } });
eq("JSON تالف", parseExtraParam("{x"), {});
eq("قيمة غير كائن", parseExtraParam("[1]"), {});
eq("غائب", parseExtraParam(undefined), {});

// ───── أ12: مثال حقل ملاحظة الزيارة حسب النمط
eq("مثال الملاحظة: لكل نمط نص مختلف وغير فارغ", new Set(Object.values(VISIT_NOTE_HINT)).size, 6);
eq("مثال الملاحظة: أول نمط ينطبق", [visitNoteHint(["implant", "crowns"]), visitNoteHint(["ortho"])], [VISIT_NOTE_HINT.implant, VISIT_NOTE_HINT.ortho]);
eq("مثال الملاحظة: بلا نمط ← الافتراضي", visitNoteHint([]), VISIT_NOTE_HINT.default);

if (failed) {
  console.log(`\n${failed} فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
