/** D6/D7: زيارة زرع وزيارة عصب حتى السجل. npx --yes tsx scripts/tests/visit/test-d6d7-flow.ts */
import { planVisit } from "../../../src/lib/visit/visitPlan";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const run = (procedure: string, extra: any) =>
  planVisit({ appointments: [{ id: "a1", patientId: "p1", date: "2026-12-21", startTime: "10:00", durationMin: 30, procedure, status: "arrived", createdAt: 1, extra } as any], plans: [], orthoCases: [], priceList: [], usdRate: 15000 }, "a1", { itemIds: [] })!;

const surgery = run("زرعة", { implant: { stage: "جراحة", system: "X", lot: "L1", torque: "35 Ncm" } }).session;
ok("زرع: المرحلة والعزم والـLot في السجل، بلا مبلغ", !!surgery?.notes.includes("Lot: L1") && surgery.notes.includes("35 Ncm") && surgery.cost === 0);
ok("زرع: العزم بلا اختيار مرحلة لا يغيب عن السجل", !!run("زرعة", { implant: { torque: "35 Ncm" } }).session?.notes.includes("35 Ncm"));
ok("عصب: القنوات والمادة بلا اختيار مرحلة لا تغيب عن السجل", !!run("سحب عصب", { endo: { canals: "MB 20", material: "MTA" } }).session?.notes.includes("MTA"));
ok("زيارة بلا أي تفاصيل لا تنشئ جلسة", !run("سحب عصب", undefined).session);
if (failed) process.exit(1);
