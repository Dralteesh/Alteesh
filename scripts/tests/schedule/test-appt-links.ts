/** اقتراح ربط المواعيد القادمة ببنود الخطة: npx --yes tsx scripts/tests/schedule/test-appt-links.ts */
import { linkableAppt, suggestApptLinks } from "../../../src/lib/schedule/apptLinks";
import type { Appointment, PlanItem, TreatmentPlan } from "../../../src/types";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const TODAY = "2026-12-12";
const it = (id: string, procedure: string, tooth?: string, extra: Partial<PlanItem> = {}): PlanItem =>
  ({ id, procedure, tooth, teeth: tooth ? [tooth] : undefined, cost: 100, done: false, ...extra }) as PlanItem;
const plan = (patientId: string, items: PlanItem[], id = `pl-${patientId}`): TreatmentPlan =>
  ({ id, patientId, title: "خطة", items, createdAt: 1 }) as TreatmentPlan;
const ap = (id: string, patientId: string, procedure: string, extra: Partial<Appointment> = {}): Appointment =>
  ({ id, patientId, date: "2026-12-20", startTime: "10:00", durationMin: 30, procedure, status: "scheduled", createdAt: 1, ...extra }) as Appointment;
const ids = (s: ReturnType<typeof suggestApptLinks>) => s.map((x) => [x.appt.id, x.items.map((i) => i.id), x.confidence]);

// ── أهلية الموعد
eq("مجدول قادم بلا ربط: قابل", linkableAppt(ap("a", "p", "حشوة"), TODAY), true);
eq("موعد ماضٍ: غير قابل", linkableAppt(ap("a", "p", "حشوة", { date: "2026-12-01" }), TODAY), false);
eq("موعد اليوم: قابل", linkableAppt(ap("a", "p", "حشوة", { date: TODAY }), TODAY), true);
eq("منجز: غير قابل", linkableAppt(ap("a", "p", "حشوة", { status: "done" }), TODAY), false);
eq("ملغى: غير قابل", linkableAppt(ap("a", "p", "حشوة", { status: "cancelled" }), TODAY), false);
eq("زيارته أُنجزت: غير قابل", linkableAppt(ap("a", "p", "حشوة", { visitDone: true }), TODAY), false);
eq("له بنود مربوطة: غير قابل", linkableAppt(ap("a", "p", "حشوة", { planItemIds: ["x"] }), TODAY), false);
eq("كشف لا يُنشئ بندًا: غير قابل", linkableAppt(ap("a", "p", "كشف واستشارة"), TODAY), false);

// ── مطابقة بالسن
const P1 = [plan("p1", [it("i16", "حشوة", "16"), it("i26", "حشوة", "26"), it("i36", "قلع", "36")])];
let s = suggestApptLinks([ap("a1", "p1", "حشوة", { teeth: ["26"] })], P1, TODAY);
eq("سن مطابق ← البند الصحيح فقط", ids(s), [["a1", ["i26"], "exact"]]);

s = suggestApptLinks([ap("a1", "p1", "حشوة", { teeth: ["16", "26"] })], P1, TODAY);
eq("سنّان ← بندان", ids(s), [["a1", ["i16", "i26"], "exact"]]);

s = suggestApptLinks([ap("a1", "p1", "حشوة", { teeth: ["16", "46"] })], P1, TODAY);
eq("سن بلا بند مطابق يُذكر ناقصًا", [ids(s), s[0]?.missingTeeth], [[["a1", ["i16"], "exact"]], ["46"]]);

eq("إجراء مختلف ← لا اقتراح", suggestApptLinks([ap("a1", "p1", "قلع", { teeth: ["26"] })], P1, TODAY), []);
eq("سن بلا بند ← لا اقتراح", suggestApptLinks([ap("a1", "p1", "حشوة", { teeth: ["46"] })], P1, TODAY), []);

// ── بلا أسنان: فقط عند بند واحد مطابق
s = suggestApptLinks([ap("a1", "p1", "قلع")], P1, TODAY);
eq("بلا أسنان وبند واحد بنفس الإجراء ← محتمل", ids(s), [["a1", ["i36"], "likely"]]);
eq("بلا أسنان وبندان بنفس الإجراء ← غموض ← لا اقتراح", suggestApptLinks([ap("a1", "p1", "حشوة")], P1, TODAY), []);

// ── لا تعارض ولا تكرار
eq("مريض آخر لا يأخذ بنود غيره", suggestApptLinks([ap("a1", "p2", "حشوة", { teeth: ["26"] })], P1, TODAY), []);
eq("بند مغطّى بموعد قادم لا يُقترح",
  suggestApptLinks([ap("a0", "p1", "حشوة", { planItemIds: ["i26"] }), ap("a1", "p1", "حشوة", { teeth: ["26"] })], P1, TODAY), []);
eq("بند مغطّى بموعد ماضٍ لا يمنع الاقتراح (التغطية للقادم فقط)",
  ids(suggestApptLinks([ap("a0", "p1", "حشوة", { date: "2026-12-01", planItemIds: ["i26"] }), ap("a1", "p1", "حشوة", { teeth: ["26"] })], P1, TODAY)),
  [["a1", ["i26"], "exact"]]);

s = suggestApptLinks([ap("late", "p1", "حشوة", { teeth: ["26"], date: "2026-12-25" }), ap("early", "p1", "حشوة", { teeth: ["26"], date: "2026-12-15" })], P1, TODAY);
eq("موعدان لنفس البند: الأبكر يأخذه فقط", ids(s), [["early", ["i26"], "exact"]]);

eq("بند منجز لا يُقترح", suggestApptLinks([ap("a1", "p1", "حشوة", { teeth: ["16"] })], [plan("p1", [it("i16", "حشوة", "16", { done: true })])], TODAY), []);

// ── سجلات قديمة: tooth نصًا بلا teeth
const legacy = plan("p3", [{ id: "old", procedure: "حشوة", tooth: "16", cost: 50, done: false } as PlanItem]);
eq("بند قديم بـ tooth نصًا يُطابق", ids(suggestApptLinks([ap("a1", "p3", "حشوة", { teeth: ["16"] })], [legacy], TODAY)), [["a1", ["old"], "exact"]]);

// ── لا تعدّل المدخلات
const A = [ap("a1", "p1", "حشوة", { teeth: ["26"] })];
const before = JSON.stringify([A, P1]);
suggestApptLinks(A, P1, TODAY);
eq("لا تعدّل المدخلات", JSON.stringify([A, P1]), before);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات ربط المواعيد نجحت");
