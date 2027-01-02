/**
 * `completeVisit` على المتاجر الحقيقية (zustand) بتخزين في الذاكرة: npx --yes tsx scripts/tests/visit/test-visit-stores.ts
 * يثبت أن تنفيذ خطة `planVisit` على `useClinic`/`useExtras` يعطي الرصيد والجلسات والدفعات الصحيحة.
 * التخزين المشفّر (SecureStore/SQLite) يُستبدل بذاكرة؛ لا تغيير في الكود المختبَر.
 */
import Module from "module";

const mem = new Map<string, string>();
const memStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (req === "@/lib/data/storage" || /lib[\\/]data[\\/]storage$/.test(req)) {
    const { createJSONStorage } = origLoad.call(this, "zustand/middleware", ...rest.slice(0));
    const st = createJSONStorage(() => memStorage);
    return { storage: st, secureStorage: st, STORAGE_KEYS: { planner: "p", clinic: "c", settings: "s", alarms: "a", countdowns: "cd" } };
  }
  return origLoad.call(this, req, ...rest);
};
const { completeVisit, proposalsFor } = require("../../../src/lib/visit/visitFlow");
const { useClinic, patientBalance } = require("../../../src/store/clinic/useClinic");
const { useExtras } = require("../../../src/store/clinic/useExtras");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const C = () => useClinic.getState();
const patientId = "p1";
useClinic.setState({
  patients: [{ id: patientId, name: "مريض" }],
  appointments: [{ id: "a1", patientId, date: "2026-12-01", startTime: "10:00", durationMin: 30, procedure: "حشوة", status: "scheduled", createdAt: 1 }],
  plans: [{ id: "pl1", patientId, title: "خطة", createdAt: 1, items: [
    { id: "i1", procedure: "حشوة", teeth: ["16"], cost: 100, done: false },
    { id: "i2", procedure: "تنظيف", cost: 50, discount: 10, done: false },
  ] }],
  sessions: [],
  payments: [],
});

const r = completeVisit("a1", { itemIds: ["i1", "i2"], payment: { amount: 80 }, paymentPlanId: "pl1" });
eq("النتيجة: بندان ودفعة 80", [r.completed, r.payment], [2, 80]);
eq("البنود أُنجزت", C().plans[0].items.map((i: any) => i.done), [true, true]);
eq("جلستان بالصافي (الخصم محتسب)", C().sessions.map((s: any) => s.cost).sort((a: number, b: number) => a - b), [40, 100]);
eq("الجلسات مربوطة بالبنود وبتاريخ الموعد", C().sessions.every((s: any) => s.patientId === patientId && s.date === "2026-12-01"), true);
eq("دفعة واحدة مربوطة بالموعد والخطة", C().payments.map((p: any) => [p.amount, p.apptId, p.planId, p.patientId]), [[80, "a1", "pl1", patientId]]);
eq("الرصيد = جلسات − دفعات = 140 − 80", patientBalance(patientId, C().sessions, C().payments).balance, 60);
eq("الموعد أُغلق", [C().appointments[0].status, C().appointments[0].visitDone], ["done", true]);

// إعادة الإنهاء لا تُنجز ولا تحاسب مرتين
const again = completeVisit("a1", { itemIds: ["i1", "i2"] });
eq("إنهاء ثانٍ: لا إنجاز جديد", again.completed, 0);
eq("إنهاء ثانٍ: لا جلسات إضافية", C().sessions.length, 2);
eq("موعد مجهول: نتيجة صفرية بلا أثر", [completeVisit("zz", { itemIds: ["i1"] }), C().sessions.length], [{ completed: 0, payment: 0, nextAdded: 0 }, 2]);

// مراحل تالية: زرع ← بند المرحلة التالية يُضاف بتاريخ مستهدف
useClinic.setState({
  appointments: [{ id: "a2", patientId, date: "2026-12-01", startTime: "10:00", durationMin: 30, procedure: "زراعة", status: "scheduled", createdAt: 1 }],
  plans: [{ id: "pl2", patientId, title: "زرع", createdAt: 2, items: [{ id: "z1", procedure: "زراعة", teeth: ["36"], cost: 500, done: false, flow: { id: "implant", step: 0 } }] }],
  sessions: [], payments: [],
});
const props = proposalsFor(["z1"], "2026-12-01");
eq("اقتراح المرحلة التالية موجود", props.length >= 1, true);
const before = C().plans.flatMap((p: any) => p.items).length;
const r2 = completeVisit("a2", { itemIds: ["z1"], accept: props });
const after = C().plans.flatMap((p: any) => p.items);
eq("البند الأصلي أُنجز", after.find((i: any) => i.id === "z1").done, true);
eq("أُضيفت مراحل تالية بعددها المُبلَّغ", [r2.nextAdded > 0, r2.nextAdded === after.length - before], [true, true]);
eq("البند المضاف مفتوح وله dueOn وسنّ المريض نفسه", after.filter((i: any) => i.id !== "z1").every((i: any) => !i.done && !!i.dueOn && (i.teeth ?? []).join() === "36"), true);
const total1 = C().plans.flatMap((p: any) => p.items).length;
const sess1 = C().sessions.length;
const none = completeVisit("a2", { itemIds: ["z1"], accept: props, payment: { amount: 5 } });
eq("ضغطة مزدوجة على «تأكيد»: لا مراحل ولا جلسات ولا دفعات مكرّرة", [none, C().plans.flatMap((p: any) => p.items).length, C().sessions.length, C().payments.length], [{ completed: 0, payment: 0, nextAdded: 0 }, total1, sess1, 0]);
void useExtras;

console.log(failed ? `\n${failed} فشل` : "\nكل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
