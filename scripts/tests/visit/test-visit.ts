/**
 * اختبارات تخطيط إنهاء الزيارة (planVisit النقية): npx --yes tsx scripts/tests/visit/test-visit.ts
 * completeVisit تنفّذ الخطة على المخازن بنفس الترتيب؛ هنا نختبر القرارات نفسها خارج التطبيق.
 */
import { appendNote, cleanVisitNote, planVisit, VISIT_NOTE_MAX, type VisitState } from "../../../src/lib/visit/visitPlan";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const item = (id: string, procedure: string, extra: Record<string, unknown> = {}) => ({ id, procedure, cost: 100, done: false, ...extra }) as any;
const plan = (id: string, items: any[]) => ({ id, patientId: "p1", title: id, items, createdAt: 1 }) as any;
const appt = (extra: Record<string, unknown> = {}) =>
  ({ id: "a1", patientId: "p1", date: "2026-12-01", startTime: "10:00", durationMin: 30, procedure: "زراعة", status: "scheduled", createdAt: 1, ...extra }) as any;
const state = (over: Partial<VisitState> = {}): VisitState => ({
  appointments: [appt()],
  plans: [plan("pl1", [item("i1", "حشوة", { tooth: "16" }), item("i2", "تنظيف"), item("i3", "قلع", { done: true })])],
  orthoCases: [],
  priceList: [],
  usdRate: 15000,
  ...over,
});
let n = 0;
const gen = () => `id${++n}`;
const run = (st: VisitState, opt: Parameters<typeof planVisit>[2]) => planVisit(st, "a1", opt, gen, () => "2026-12-09");

eq("زيارة منتهية سابقًا (visitDone) → null", planVisit(state({ appointments: [appt({ visitDone: true })] }), "a1", { itemIds: ["i1"], payment: { amount: 5 } }, gen), null);
eq("موعد غير موجود → null", planVisit(state(), "zz", { itemIds: [] }, gen), null);

const p1 = run(state(), { itemIds: ["i1", "i2"] })!;
eq("إنجاز بندين", p1.complete.map((c) => c.itemId), ["i1", "i2"]);
eq("الخطة المرتبطة بالبند", p1.complete[0].planId, "pl1");
eq("عدد المنجز", p1.result.completed, 2);
eq("إغلاق الموعد", p1.apptPatch, { status: "done", visitDone: true });
eq("تاريخ الزيارة من الموعد", p1.date, "2026-12-01");

eq("لا تكرار للبند نفسه", run(state(), { itemIds: ["i1", "i1"] })!.result.completed, 1);
eq("بند منجز سابقًا لا يُحسب", run(state(), { itemIds: ["i3"] })!.complete, []);
eq("بند مجهول يُتجاهل", run(state(), { itemIds: ["nope"] })!.complete, []);
eq("تاريخ مخصّص", run(state(), { itemIds: [], date: "2026-11-30" })!.date, "2026-11-30");
eq("بلا تاريخ موعد → اليوم", planVisit(state({ appointments: [appt({ date: undefined })] }), "a1", { itemIds: [] }, gen, () => "2026-12-09")!.date, "2026-12-09");

// الدفعة
eq("بلا دفعة", run(state(), { itemIds: [] })!.payment, undefined);
eq("دفعة صفر تُهمل", run(state(), { itemIds: [], payment: { amount: 0 } })!.payment, undefined);
const pay = run(state(), { itemIds: [], payment: { amount: 50000 }, paymentPlanId: "pl1" })!;
eq("ملاحظة الدفعة الافتراضية", pay.payment?.note, "دفعة عند الزيارة");
eq("الدفعة تحمل الموعد والخطة", [pay.payment?.apptId, pay.payment?.planId, pay.result.payment], ["a1", "pl1", 50000]);
eq("ملاحظة مخصّصة بعد القص", run(state(), { itemIds: [], payment: { amount: 1 }, paymentNote: "  عربون " })!.payment?.note, "عربون");

// جلسة بلا تكلفة
const withImplant = state({ appointments: [appt({ extra: { implant: { stage: "جراحة", system: "X" } } })] });
const s1 = run(withImplant, { itemIds: [] })!;
eq("جلسة بلا تكلفة عند غياب البنود", [s1.session?.cost, s1.session?.notes], [0, "من الموعد: جراحة • X"]);
eq("لا جلسة إن أُنجز بند", run(withImplant, { itemIds: ["i1"] })!.session, undefined);
eq("لا جلسة بلا إعدادات نوع", run(state(), { itemIds: [] })!.session, undefined);
eq("لا جلسة للكشف", run(state({ appointments: [appt({ procedure: "كشف", extra: { implant: { stage: "ز" } } })] }), { itemIds: [] })!.session, undefined);

// التقويم
const orthoAppt = state({
  appointments: [appt({ procedure: "مراجعة تقويم", extra: { ortho: { work: "تبديل سلك", wire: "014", nextWeeks: 4 } } })],
  orthoCases: [{ patientId: "p1", visits: [{ id: "old", date: "2026-11-01", done: "x" }] } as any],
});
const o = run(orthoAppt, { itemIds: [] })!;
eq("زيارة تقويم تُضاف بعد القديمة", o.ortho?.visits.map((v) => v.id), ["old", o.ortho!.visits[1].id]);
eq("نص الزيارة والموعد القادم", [o.ortho?.visits[1].done, o.ortho?.visits[1].next], ["تبديل سلك • سلك 014", "بعد 4 أسابيع"]);
eq("لا زيارة تقويم بلا work", run(state(), { itemIds: [] })!.ortho, undefined);

// المراحل التالية
const step = (label: string) => ({ label, dueOn: "2026-12-20", flow: { id: "f", step: 2 } }) as any;
const nx = run(state({ priceList: [{ id: "x", name: "تاج", price: 200 } as any] }), {
  itemIds: [],
  accept: [{ fromItemId: "i1", step: step("تاج"), teeth: ["16", "17"] }, { fromItemId: "i2", step: step("مراجعة"), teeth: [] }],
})!;
eq("بند لكل سنّ + بند بلا سنّ", nx.nextItems?.items.map((i) => [i.procedure, i.tooth]), [["تاج", "16"], ["تاج", "17"], ["مراجعة", undefined]]);
eq("عدد المضاف", nx.result.nextAdded, 3);
eq("التاريخ المستهدف والمسار", [nx.nextItems?.items[0].dueOn, nx.nextItems?.items[0].flow], ["2026-12-20", { id: "f", step: 2 }]);
eq("لا مراحل → undefined", run(state(), { itemIds: [], accept: [] })!.nextItems, undefined);

// ───── أ12: ملاحظة الزيارة (إملاء أو كتابة) في كل نمط
eq("تنظيف الملاحظة: فراغ ← undefined", [cleanVisitNote(undefined), cleanVisitNote("   \n "), cleanVisitNote("")], [undefined, undefined, undefined]);
eq("تنظيف الملاحظة: يقصّ الفراغات", cleanVisitNote("  سلك جديد  "), "سلك جديد");
eq("تنظيف الملاحظة: الحد الأقصى للطول", cleanVisitNote("س".repeat(VISIT_NOTE_MAX + 50))?.length, VISIT_NOTE_MAX);
eq("إضافة لنص موجود في سطر جديد", appendNote("قديمة", "جديدة"), "قديمة\nجديدة");
eq("إضافة لنص فارغ", [appendNote(undefined, "جديدة"), appendNote("  ", "جديدة")], ["جديدة", "جديدة"]);

{
  const noNote = run(state({ appointments: [appt({ notes: "موعد قديم" })] }), { itemIds: ["i1"] })!;
  eq("بلا ملاحظة: إغلاق الموعد كما كان تمامًا (لا مفتاح notes)", noNote.apptPatch, { status: "done", visitDone: true });
  eq("ملاحظة فارغة = بلا ملاحظة", run(state(), { itemIds: ["i1"], note: "   " })!.apptPatch, { status: "done", visitDone: true });

  const wn = run(state({ appointments: [appt({ notes: "موعد قديم" })] }), { itemIds: ["i1", "i2"], note: " المريض متعاون " })!;
  eq("الملاحظة تُضاف لملاحظات الموعد دون مسح القديمة", wn.apptPatch, { status: "done", visitDone: true, notes: "موعد قديم\nالمريض متعاون" });
  eq("الملاحظة ترافق أول بند منجز فقط (لا تتكرر)", wn.complete.map((c) => c.note), ["المريض متعاون", undefined]);
  eq("موعد بلا ملاحظات سابقة: الملاحظة وحدها", run(state(), { itemIds: ["i1"], note: "ملاحظة" })!.apptPatch.notes, "ملاحظة");

  // نمط التقويم: تُسجَّل في سجل زيارات الحالة
  const ox = run(state({ appointments: [appt({ extra: { ortho: { work: "تبديل سلك", wire: ".016" } } })] }), { itemIds: [], note: "تفعيل المطاط" })!;
  eq("التقويم: الملاحظة في زيارة الحالة", [ox.ortho?.visits[0].done, ox.ortho?.visits[0].note], ["تبديل سلك • سلك .016", "تفعيل المطاط"]);
  eq("التقويم بلا ملاحظة: لا مفتاح note", "note" in (run(state({ appointments: [appt({ extra: { ortho: { work: "ربط" } } })] }), { itemIds: [] })!.ortho!.visits[0] as object), false);

  // أنماط الزرع/العصب/التيجان/الأطفال: جلسة النمط تحمل الملاحظة
  for (const [k, extra] of [["زرع", { implant: { stage: "جراحة" } }], ["عصب", { endo: { stage: "فتح وتنظيف" } }], ["تاج", { crowns: { stage: "تجربة" } }], ["أطفال", { pedo: { work: "فلورايد" } }]] as const) {
    const r = run(state({ appointments: [appt({ procedure: "حشوة", extra })] }), { itemIds: [], note: `ملاحظة ${k}` })!;
    eq(`${k}: جلسة النمط تحمل الملاحظة وتبقى بلا تكلفة`, [r.session?.notes.endsWith(`\nملاحظة ${k}`), r.session?.cost], [true, 0]);
  }

  // زيارة بلا بنود ولا نمط: الملاحظة محفوظة مع الموعد على الأقل
  eq("زيارة بلا بنود ولا نمط: تُحفظ مع الموعد", run(state({ plans: [] }), { itemIds: [], note: "فحص روتيني" })!.apptPatch.notes, "فحص روتيني");
  eq("ضغطة مزدوجة: لا تتكرر الملاحظة", planVisit(state({ appointments: [appt({ visitDone: true })] }), "a1", { itemIds: [], note: "x" }, gen), null);
}

if (failed) throw new Error(`${failed} اختبار فشل`);
console.log("\nكل الاختبارات نجحت");
