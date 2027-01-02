/**
 * اختبارات منطق الربط في العيادة (clinicLink / workflows / needs): npx --yes tsx scripts/tests/treatment/test-clinic.ts
 * تُشغَّل في GitHub Actions قبل البناء. أي فشل يوقف البناء.
 * ملاحظة: completeVisit نفسها تقرأ المخازن (zustand + SecureStore) فلا تعمل خارج التطبيق؛ نختبر هنا الدوال النقية التي تعتمد عليها.
 */
import { findOpenFor, isPlanProcedure, itemTeeth, itemsForTeeth, openItems, scheduledItemIds, splitTeeth } from "../../../src/lib/treatment/clinicLink";
import { computeNeeds } from "../../../src/lib/patients/needs";
import { flowPosOf, nextStepAfter } from "../../../src/lib/treatment/workflows";
import { canAccess } from "../../../src/lib/account/permissions";
import { confirmMessage } from "../../../src/lib/schedule/waitlist";
import { dayBoard, moneyBoard } from "../../../src/lib/schedule/clinicBoard";
import { doubleBookings } from "../../../src/lib/schedule/conflicts";
import { CLINIC_SETTING_KEYS, isClinicSettingKey, omitClinic, pickClinic } from "../../../src/lib/account/clinicSettings";
import { followUpsAfterVisit } from "../../../src/lib/patients/periodic";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const TODAY = "2026-12-01";
const patient = (id: string, status = "active") => ({ id, name: `م${id}`, status }) as any;
const item = (id: string, procedure: string, extra: Record<string, unknown> = {}) => ({ id, procedure, cost: 100, done: false, ...extra }) as any;
const plan = (id: string, patientId: string, items: any[]) => ({ id, patientId, title: id, items, createdAt: 1 }) as any;
const appt = (id: string, patientId: string, date: string, extra: Record<string, unknown> = {}) =>
  ({ id, patientId, date, startTime: "10:00", durationMin: 30, procedure: "x", status: "scheduled", createdAt: 1, ...extra }) as any;
const base = { patients: [patient("p1")], plans: [] as any[], appointments: [] as any[], sessions: [] as any[], labOrders: [] as any[], orthoCases: [] as any[], waitlist: [] as any[], today: TODAY };

// ── clinicLink ──
eq("الكشف لا يُنشئ بند خطة", isPlanProcedure("كشف"), false);
eq("المراجعة لا تُنشئ بند خطة", isPlanProcedure("مراجعة تقويم"), false);
eq("الحشو بند خطة", isPlanProcedure("حشو ضوئي"), true);
eq("إجراء فارغ ليس بند خطة", isPlanProcedure("  "), false);
eq("أسنان من tooth قديم", itemTeeth({ tooth: "16، 17-18" } as any), ["16", "17", "18"]);
eq("teeth تغلب tooth", itemTeeth({ teeth: ["26"], tooth: "16" } as any), ["26"]);
eq("splitTeeth يتجاهل غير الأرقام", splitTeeth("علوي 16 / x"), ["16"]);
eq("بند لكل سنّ", itemsForTeeth("حشو", ["16", "17"], [], 1).map((x) => x.teeth), [["16"], ["17"]]);
eq("بلا أسنان = بند واحد بلا سنّ", itemsForTeeth("حشو", [], [], 1).length, 1);

// منع تكرار البند المفتوح لنفس (الإجراء، السنّ)
{
  const opens = openItems([plan("A", "p1", [item("i1", "حشو", { teeth: ["16"] }), item("i2", "حشو", { teeth: ["17"], done: true }), item("i3", "قلع")])], "p1");
  eq("المنجز لا يظهر مفتوحًا", opens.map((o) => o.item.id), ["i1", "i3"]);
  eq("نفس الإجراء والسنّ = موجود", findOpenFor(opens, "حشو", "16")?.item.id, "i1");
  eq("سنّ مختلف = غير موجود", findOpenFor(opens, "حشو", "17"), undefined);
  eq("إجراء مختلف = غير موجود", findOpenFor(opens, "تلبيس", "16"), undefined);
  eq("بلا سنّ يطابق بندًا بلا أسنان", findOpenFor(opens, "قلع", undefined)?.item.id, "i3");
  eq("بلا سنّ لا يطابق بندًا بأسنان", findOpenFor(opens, "حشو", undefined), undefined);
  eq("بنود مريض آخر لا تظهر", openItems([plan("B", "p2", [item("z", "حشو")])], "p1"), []);
}

// البند المجدول
{
  const s = scheduledItemIds(
    [
      appt("a1", "p1", "2026-12-05", { planItemIds: ["i1"] }),
      appt("a2", "p1", "2026-11-20", { planItemIds: ["i2"] }), // ماضٍ
      appt("a3", "p1", "2026-12-06", { planItemIds: ["i3"], status: "cancelled" }),
      appt("a4", "p1", TODAY, { planItemIds: ["i4"], status: "arrived" }),
    ],
    TODAY,
  );
  eq("المجدول القادم والواصل فقط", [...s].sort(), ["i1", "i4"]);
}

// ── workflows: المرحلة التالية ──
eq("زرع - جراحة ← اندماج بعد 90 يومًا", nextStepAfter(item("x", "زرع - جراحة"), "2026-12-01")?.dueOn, "2027-03-01");
eq("اسم المرحلة التالية", nextStepAfter(item("x", "زرع - جراحة"), "2026-12-01")?.label, "زرع - كشف اندماج وطبعة");
eq("عصب - فتح ← حشو قنوات بعد 7", nextStepAfter(item("x", "عصب - فتح وتنظيف"), "2026-12-01")?.dueOn, "2026-12-08");
eq("آخر مرحلة ← لا تالية", nextStepAfter(item("x", "زرع - تركيب تاج"), "2026-12-01"), null);
eq("إجراء بلا مسار ← لا تالية", nextStepAfter(item("x", "حشو ضوئي"), "2026-12-01"), null);
eq("flow الصريح يغلب الاسم", nextStepAfter(item("x", "أي اسم", { flow: { id: "crown", step: 0 } }), "2026-12-01")?.label, "تاج - تجربة");
eq("المرحلة المتقدمة تغلب العامة", flowPosOf(item("x", "تركيب تاج زرع"))?.step, 2);
eq("نهاية الشهر تُحسب صحيحًا", nextStepAfter(item("x", "عصب - فتح وتنظيف"), "2026-12-28")?.dueOn, "2027-01-04");

// ── اقتراح متابعة بعد الزيارة ──
{
  const patientWithRules = {
    ...patient("p1"),
    followUps: [
      { id: "f1", label: "مراجعة تقويم", everyDays: 35, matchSource: "تقويم|ortho", anchor: TODAY, active: true },
      { id: "f2", label: "فحص دوري", everyDays: 180, anchor: TODAY, active: true },
      { id: "f3", label: "متابعة زرع", everyDays: 90, matchSource: "زرع", anchor: TODAY, active: true },
      { id: "f4", label: "متوقفة", everyDays: 7, anchor: TODAY, active: false },
    ],
  } as any;
  const suggestions = followUpsAfterVisit(patientWithRules, "مراجعة تقويم", "2026-12-01", TODAY);
  eq("يعرض القواعد النشطة المطابقة والعامة فقط", suggestions.map((x) => x.rule.id), ["f1", "f2"]);
  eq("موعد المتابعة يبدأ من تاريخ الزيارة", suggestions.map((x) => x.due), ["2027-01-05", "2027-05-30"]);
  eq("التاريخ المقترح المتأخر يُرفع إلى اليوم", followUpsAfterVisit(patientWithRules, "فحص", "2025-01-01", TODAY)[0]?.due, TODAY);
  eq("مريض غير نشط لا يُقترح له حجز", followUpsAfterVisit({ ...patientWithRules, status: "archived" }, "مراجعة تقويم", TODAY, TODAY), []);
}

// ── needs: «يحتاجون موعدًا» ──
{
  const plans = [plan("A", "p1", [item("i1", "حشو", { teeth: ["16"] }), item("i2", "حشو", { teeth: ["17"] })])];
  const r = computeNeeds({ ...base, plans });
  eq("بنود بلا موعد تُجمَّع في صف واحد", r.length, 1);
  eq("الصف يضم البندين وأسنانهما", [r[0].planItemIds, r[0].teeth], [["i1", "i2"], ["16", "17"]]);

  const booked = computeNeeds({ ...base, plans, appointments: [appt("a1", "p1", "2026-12-03", { planItemIds: ["i1"] })] });
  eq("البند المجدول يختفي ويبقى الآخر", booked[0].planItemIds, ["i2"]);

  const allBooked = computeNeeds({ ...base, plans, appointments: [appt("a1", "p1", "2026-12-03", { planItemIds: ["i1", "i2"] })] });
  eq("كل البنود مجدولة ← لا صفوف", allBooked.length, 0);

  const afterCancel = computeNeeds({ ...base, plans, appointments: [appt("a1", "p1", "2026-12-03", { planItemIds: ["i1", "i2"], status: "cancelled" })] });
  eq("إلغاء الموعد يعيد البنود", afterCancel[0].planItemIds, ["i1", "i2"]);

  const done = computeNeeds({ ...base, plans: [plan("A", "p1", [item("i1", "حشو", { done: true })])] });
  eq("المنجز لا يظهر", done.length, 0);
}
{
  const mk = (dueOn?: string) => [plan("A", "p1", [item("i1", "عصب - حشو قنوات", { dueOn })])];
  eq("بند بتاريخ بعد النافذة لا يظهر", computeNeeds({ ...base, plans: mk("2026-12-20") }).length, 0);
  eq("النافذة 30 يومًا تُظهره", computeNeeds({ ...base, plans: mk("2026-12-20"), windowDays: 30 }).length, 1);
  const late = computeNeeds({ ...base, plans: mk("2026-11-28") })[0];
  eq("متأخر", [late.overdue, late.reason], [true, "متأخر 3 يومًا"]);
  eq("اليوم", computeNeeds({ ...base, plans: mk(TODAY) })[0].reason, "اليوم");
  eq("بند بلا تاريخ يظهر", computeNeeds({ ...base, plans: mk(undefined) })[0].reason, "بند خطة بلا موعد");
  eq("مريض غير نشط لا يظهر", computeNeeds({ ...base, patients: [patient("p1", "archived")], plans: mk(TODAY) }).length, 0);
}
{
  const plans = [
    plan("A", "p1", [item("a", "حشو", { dueOn: "2026-12-05" })]),
    plan("B", "p1", [item("b", "قلع", { dueOn: "2026-11-25" })]),
    plan("C", "p1", [item("c", "تبييض")]),
  ];
  eq("الأعجل أولًا (المتأخر ثم القريب ثم بلا تاريخ)", computeNeeds({ ...base, plans }).map((r) => r.planItemIds[0]), ["b", "a", "c"]);
}
{
  const w = { id: "w1", patientId: "p1", procedure: "تبييض", status: "waiting", createdAt: 1 } as any;
  eq("قائمة الانتظار اليدوية", computeNeeds({ ...base, waitlist: [w] }).map((r) => r.kind), ["manual"]);
  eq("المنتهية لا تظهر", computeNeeds({ ...base, waitlist: [{ ...w, status: "done" }] }).length, 0);
}

// ── حجز مزدوج (بعد مزامنة موظفين) ──
{
  const A = [
    appt("a", "p1", "2026-12-05", { startTime: "10:00", durationMin: 30 }),
    appt("b", "p2", "2026-12-05", { startTime: "10:15", durationMin: 30 }),
    appt("c", "p3", "2026-12-05", { startTime: "10:30", durationMin: 30 }), // يبدأ حين ينتهي a: لا تعارض مع a
    appt("d", "p4", "2026-12-06", { startTime: "09:00", durationMin: 60 }),
    appt("e", "p5", "2026-12-06", { startTime: "09:30", durationMin: 30, status: "cancelled" }),
    appt("f", "p1", "2026-12-07", { startTime: "09:00", durationMin: 60 }),
    appt("g", "p1", "2026-12-07", { startTime: "09:30", durationMin: 30 }), // نفس المريض: لا يُعدّ
  ];
  const r = doubleBookings(A, "2026-12-01", 14);
  eq("تعارض a/b و b/c فقط", r.map((x) => `${x.a.id}${x.b.id}`), ["ab", "bc"]);
  eq("الملغى لا يُحسب", r.some((x) => x.a.id === "e" || x.b.id === "e"), false);
  eq("خارج النافذة لا يظهر", doubleBookings(A, "2026-12-06", 1).length, 0);
}

// ── صلاحيات الأدوار (تطابق private.clinic_can في 0014) ──
eq("بلا دور = بلا قيود (وضع محلي)", canAccess(null, "clinic_perio_charts", true), true);
eq("الطبيب يكتب الطبي", canAccess("doctor", "clinic_perio_charts", true), true);
eq("المالك يرى التحليلات", canAccess("owner", "@analytics"), true);
eq("السكرتارية تكتب المواعيد", canAccess("secretary", "clinic_appointments", true), true);
eq("السكرتارية تكتب الدفعات", canAccess("secretary", "clinic_payments", true), true);
eq("السكرتارية تقرأ الأسعار", canAccess("secretary", "clinic_price_list", false), true);
eq("السكرتارية لا تكتب الأسعار", canAccess("secretary", "clinic_price_list", true), false);
eq("السكرتارية لا ترى اللثة", canAccess("secretary", "clinic_perio_charts"), false);
eq("السكرتارية لا ترى الوصفات", canAccess("secretary", "clinic_prescriptions"), false);
eq("السكرتارية لا ترى الموافقات", canAccess("secretary", "clinic_consents"), false);
eq("السكرتارية لا ترى التحليلات", canAccess("secretary", "@analytics"), false);
eq("المساعد يقرأ المرضى", canAccess("assistant", "clinic_patients"), true);
eq("المساعد لا يكتب المرضى", canAccess("assistant", "clinic_patients", true), false);
eq("المساعد لا يرى الدفعات", canAccess("assistant", "clinic_payments"), false);
eq("المساعد يقرأ التعقيم", canAccess("assistant", "clinic_sterilization"), true);

// ── إعدادات العيادة المشتركة (clinic_settings، 0017) ──
eq("المالك يكتب إعدادات العيادة", canAccess("owner", "clinic_settings", true), true);
eq("الطبيب يكتب إعدادات العيادة", canAccess("doctor", "clinic_settings", true), true);
eq("السكرتارية تقرأ إعدادات العيادة", canAccess("secretary", "clinic_settings", false), true);
eq("السكرتارية لا تكتب إعدادات العيادة", canAccess("secretary", "clinic_settings", true), false);
eq("المساعد يقرأ إعدادات العيادة", canAccess("assistant", "clinic_settings", false), true);
eq("المساعد لا يكتب إعدادات العيادة", canAccess("assistant", "clinic_settings", true), false);
eq("الوضع المحلي بلا قيود على إعدادات العيادة", canAccess(null, "clinic_settings", true), true);
{
  const all = { clinicName: "ع", clinicLogo: "data:x", currency: "$", usdRate: 1, workDays: [1], workFrom: "09:00", workTo: "17:00", closedThrough: "2026-12-01", collectionGoal: 5000, incomeSplit: { doctorPct: 40, materialsPct: 10 }, doctorName: "د", prayerMethod: "mwl", docSeq: { "RX-2026": 3 }, onboarded: true };
  eq("pickClinic يأخذ حقول العيادة فقط", Object.keys(pickClinic(all)).sort(), ["clinicLogo", "clinicName", "closedThrough", "collectionGoal", "currency", "incomeSplit", "usdRate", "workDays", "workFrom", "workTo"]);
  eq("omitClinic يُبقي الشخصي فقط", Object.keys(omitClinic(all)).sort(), ["docSeq", "doctorName", "onboarded", "prayerMethod"]);
  eq("pickClinic لا يحمل undefined", "clinicPhone" in pickClinic(all), false);
  eq("pick + omit = الكل بلا تداخل", Object.keys(pickClinic(all)).length + Object.keys(omitClinic(all)).length, Object.keys(all).length);
}
eq("قفل اليوم والهدف ونسب الدخل للعيادة (0018)", ["closedThrough", "collectionGoal", "incomeSplit"].every(isClinicSettingKey), true);
eq("docSeq شخصي (لا يُرفع لإعدادات العيادة)", isClinicSettingKey("docSeq"), false);
eq("doctorName شخصي", isClinicSettingKey("doctorName"), false);
eq("القائمة بلا تكرار", new Set(CLINIC_SETTING_KEYS).size, CLINIC_SETTING_KEYS.length);

// ── المساعد قراءة فقط: الجداول التي أُخفيت أزرار كتابتها في الواجهة ──
for (const t of ["clinic_patients", "clinic_appointments", "clinic_waitlist", "clinic_lab_orders", "clinic_inventory", "clinic_drugs", "clinic_price_list", "clinic_sterilization"]) {
  eq(`المساعد يقرأ ${t}`, canAccess("assistant", t, false), true);
  eq(`المساعد لا يكتب ${t}`, canAccess("assistant", t, true), false);
}
for (const t of ["clinic_payments", "clinic_sessions", "clinic_packages", "clinic_treatment_plans"]) {
  eq(`المساعد لا يقرأ ${t} (يُخفى قسمها)`, canAccess("assistant", t, false), false);
}
eq("السكرتارية تكتب المواعيد والمرضى", canAccess("secretary", "clinic_appointments", true) && canAccess("secretary", "clinic_patients", true), true);

const cm = confirmMessage("أحمد", "2026-12-05", "10:30", "عيادة النور");
eq("رسالة التأكيد تحوي الاسم والعيادة والطلب", [cm.includes("أحمد"), cm.includes("عيادة النور"), cm.includes("تأكيد")], [true, true, true]);
eq("السكرتارية لا ترى الصافي", canAccess("secretary", "@analytics"), false);
eq("الطبيب يرى الصافي", canAccess("doctor", "@analytics"), true);

// ── لوحات الودجت ──
const pts = [patient("p1"), patient("p2")];
const aps = [
  appt("a1", "p1", "2026-12-05", { startTime: "11:00", status: "done" }),
  appt("a2", "p2", "2026-12-05", { startTime: "09:30" }),
  appt("a3", "p1", "2026-12-05", { startTime: "10:00", status: "cancelled" }),
  appt("a4", "p1", "2026-12-06", { startTime: "08:00" }),
];
const b = dayBoard(aps, pts, "2026-12-05");
eq("لوحة اليوم: مرتبة وتستثني الملغى", b.rows.map((r) => r.time), ["09:30", "11:00"]);
eq("لوحة اليوم: العدّ", [b.total, b.done], [2, 1]);
eq("لوحة اليوم: إخفاء الأسماء عند القفل", dayBoard(aps, pts, "2026-12-05", { hideNames: true }).rows.map((r) => r.patient), ["موعد عيادة", "موعد عيادة"]);
eq("لوحة الغد: غير المؤكد فقط", dayBoard(aps, pts, "2026-12-05", { onlyScheduled: true }).rows.map((r) => r.time), ["09:30"]);
eq("لوحة اليوم: حدّ العرض", dayBoard(aps, pts, "2026-12-05", { max: 1 }).rows.length, 1);
const mb = moneyBoard(
  [{ patientId: "p1", cost: 300 }, { patientId: "p2", cost: 100 }] as any,
  [{ patientId: "p1", date: "2026-12-05", amount: 100 }, { patientId: "p2", date: "2026-12-05", amount: 150 }, { patientId: "p2", date: "2026-12-05", amount: -20 }] as any,
  "2026-12-05",
);
eq("المقبوض اليوم مع الاسترداد", mb.collectedToday, 230);
eq("الذمم: الرصيد الموجب فقط", [mb.debtTotal, mb.debtors], [200, 1]);

if (failed) throw new Error(`${failed} اختبار فشل`);
console.log("\nكل الاختبارات نجحت");
