// كشف أقسام المريض تلقائيًا من إجراءاته: كلمات موسّعة + كتالوج الإجراءات + سنّ «عصب» + جلسات منتهية
import assert from "node:assert/strict";
import { activeTypes, detectTypes, procedureTypes, setTypeKeywords, type DetectInput } from "../../../src/lib/patients/patientType";
import { DEFAULT_PROCEDURES } from "../../../src/constants/clinic";

const base = (over: Partial<DetectInput> = {}, patient: Record<string, unknown> = {}): DetectInput => ({
  patient: { id: "p1", name: "س", phone: "", teeth: {}, ...patient } as never,
  plans: [], sessions: [], appointments: [], labOrders: [], orthoCases: [], nowYear: 2026, ...over,
});
const appt = (procedure: string, status = "done") => ({ id: "a" + procedure, patientId: "p1", procedure, status, date: "2026-12-01", startTime: "10:00" }) as never;
const sess = (procedure: string) => ({ id: "s" + procedure, patientId: "p1", procedure, date: "2026-12-01" }) as never;
const plan = (procedure: string, done: boolean) => ({ id: "pl", patientId: "p1", items: [{ procedure, done }] }) as never;

setTypeKeywords(undefined);
// كلمات موسّعة
assert.deepEqual(procedureTypes("علاج جذور"), ["endo"]);
assert.deepEqual(procedureTypes("معالجة جذرية"), ["endo"]);
assert.deepEqual(procedureTypes("سحب العصب"), ["endo"]);
assert.deepEqual(procedureTypes("تنظيف جذور"), []); // تسليخ جذور (لثة) ليس عصبًا
assert.deepEqual(procedureTypes("تركيب سلك تقويم"), ["ortho"]);
assert.deepEqual(procedureTypes("زيركون"), ["crowns"]);
assert.deepEqual(procedureTypes("تلبيس بورسلان"), ["crowns"]);
assert.deepEqual(procedureTypes("زرعات"), ["implant"]);
assert.deepEqual(procedureTypes("طلب"), []);
assert.deepEqual(procedureTypes("حشوة"), []);
// عصب من موعد منجَز (كان يُهمَل) وبعد اكتمال الخطة (كان يُخفي القسم)
assert.deepEqual(detectTypes(base({ appointments: [appt("معالجة لبية")] })), ["endo"]);
assert.deepEqual(detectTypes(base({ plans: [plan("علاج عصب", true)] })), ["endo"]);
assert.deepEqual(detectTypes(base({ sessions: [sess("حشو نهائي عصب")], plans: [plan("علاج عصب", true)] })), ["endo"]);
assert.deepEqual(detectTypes(base({ appointments: [appt("معالجة لبية", "cancelled")] })), []);
// سنّ معلَّم عصب (rct)
assert.deepEqual(detectTypes(base({}, { teeth: { "36": "rct" } })), ["endo"]);
assert.deepEqual(detectTypes(base({}, { teeth: { "36": "filling" } })), []);
// كتالوج الإجراءات: إجراء مخصّص أيقونته rct
setTypeKeywords([...DEFAULT_PROCEDURES, { id: "x", name: "تنضير قنوي", minutes: 30, icon: { kind: "asset", key: "rct" }, keywords: ["تنضير"] } as never]);
assert.deepEqual(procedureTypes("جلسة تنضير"), ["endo"]);
assert.deepEqual(procedureTypes("طقم متحرك"), []);
assert.deepEqual(procedureTypes("تركيب"), []);
setTypeKeywords(undefined);
assert.deepEqual(procedureTypes("جلسة تنضير"), []);
// الإضافة/الإزالة اليدوية ما زالت تعمل
assert.deepEqual(activeTypes(base({ appointments: [appt("عصب")] }, { typeRemove: ["endo"] })), []);
assert.deepEqual(activeTypes(base({}, { typeAdd: ["implant"] })), ["implant"]);
// أطفال بالعمر
assert.deepEqual(detectTypes(base({}, { birthYear: 2020 })), ["pedo"]);
console.log("test-type-detect: OK");
