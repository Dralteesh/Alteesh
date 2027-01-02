/** الخطوة التالية في ملف المريض: npx --yes tsx --tsconfig <paths> scripts/tests/patients/test-next-step.ts */
import { nextStep, type NextStepInput } from "../../../src/lib/patients/nextStep";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const T = "2026-12-19";
const appt = (o: any) => ({ id: "a" + Math.random(), patientId: "p", date: "2026-12-25", startTime: "10:00", durationMin: 30, procedure: "كشف", status: "scheduled", createdAt: 0, ...o });
const base: NextStepInput = { patientId: "p", types: [], sessions: [], appointments: [appt({})], labOrders: [], openPlanItems: 0, today: T };
const id = (i: Partial<NextStepInput>) => nextStep({ ...base, ...i } as any)?.id ?? null;

eq("مريض مرتّب (له موعد قادم): لا خطوة", id({}), null);
eq("لا موعد قادم", id({ appointments: [] }), "none");
eq("موعد ماضٍ فقط ← لا موعد قادم", id({ appointments: [appt({ date: "2026-12-01" })] }), "none");
eq("موعد ملغى لا يُحسب", id({ appointments: [appt({ status: "cancelled" })] }), "none");
eq("موعد مريض آخر لا يُحسب", id({ appointments: [appt({ patientId: "q" })] }), "none");

eq("عمل مخبر وصل بلا موعد تركيب", id({ appointments: [], labOrders: [{ id: "l", patientId: "p", work: "تاج", status: "received" } as any] }), "lab-fit");
eq("مخبر متأخر", id({ labOrders: [{ id: "l", patientId: "p", work: "تاج", status: "sent", dueOn: "2026-12-10" } as any] }), "lab-late");
eq("وصل العمل أهم من التأخر", id({ appointments: [], labOrders: [{ id: "1", patientId: "p", work: "أ", status: "received" } as any, { id: "2", patientId: "p", work: "ب", status: "sent", dueOn: "2026-12-01" } as any] }), "lab-fit");
eq("مخبر مريض آخر لا يظهر", id({ labOrders: [{ id: "l", patientId: "q", work: "تاج", status: "sent", dueOn: "2026-12-10" } as any] }), null);

eq("بنود خطة بلا أي موعد قادم", id({ appointments: [], openPlanItems: 2 }), "plan");
eq("بنود خطة لكن عنده موعد قادم", id({ openPlanItems: 2 }), null);

const orthoSess = [{ id: "s", patientId: "p", date: "2026-11-01", procedure: "تقويم - مراجعة", cost: 0 } as any];
const o1 = nextStep({ ...base, types: ["ortho"], sessions: orthoSess } as any);
eq("تقويم: زيارة دورية مستحقة (تأخرت)", [o1?.id, (o1?.action as any)?.date], ["ortho", undefined]);
const o2 = nextStep({ ...base, types: ["ortho"], sessions: [{ ...orthoSess[0], date: "2026-12-10" }] } as any);
eq("تقويم: التاريخ المقترح مستقبلي", [o2?.id, (o2?.action as any)?.date], ["ortho", "2027-01-14"]);
eq("تقويم: له موعد تقويم قادم", id({ types: ["ortho"], sessions: orthoSess, appointments: [appt({ procedure: "تقويم - مراجعة" })] }), null);
eq("تقويم بلا زيارة مسجلة: لا اقتراح", id({ types: ["ortho"] }), null);

const endoS = [{ id: "e", patientId: "p", date: "2026-12-10", procedure: "معالجة لبية", cost: 0 } as any];
eq("عصب غير مكتمل بلا موعد جلسة", id({ types: ["endo"], sessions: endoS }), "endo");
eq("عصب مكتمل", id({ types: ["endo"], sessions: [...endoS, { id: "f", patientId: "p", date: "2026-12-12", procedure: "حشو نهائي (عصب)", cost: 0 } as any] }), null);
eq("عصب غير مكتمل وله موعد عصب", id({ types: ["endo"], sessions: endoS, appointments: [appt({ procedure: "معالجة لبية" })] }), null);
eq("النوع غير فعّال: لا اقتراح عصب", id({ sessions: endoS }), null);

console.log(failed ? `\n${failed} فشل` : "\nكل الفحوص نجحت");
process.exit(failed ? 1 : 0);
