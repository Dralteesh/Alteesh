/** D4/D5: زيارة «عام» وزيارة «تقويم» حتى الدفع. npx --yes tsx scripts/tests/visit/test-d4d5-flow.ts */
import { planVisit, staysOpen, type VisitState } from "../../../src/lib/visit/visitPlan";
import { patientBalance } from "../../../src/lib/money/balances";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const appt = (procedure: string, extra: any = {}) =>
  ({ id: "a1", patientId: "p1", date: "2026-12-21", startTime: "10:00", durationMin: 30, procedure, status: "arrived", createdAt: 1, ...extra }) as any;
const state = (a: any, over: Partial<VisitState> = {}): VisitState => ({ appointments: [a], plans: [], orthoCases: [], priceList: [], usdRate: 15000, ...over });
const run = (s: VisitState, o: Parameters<typeof planVisit>[2]) => planVisit(s, "a1", o, () => "id1")!;

// D4: عام
const plans = [{ id: "pl", patientId: "p1", title: "خطة", createdAt: 1, items: [{ id: "i1", procedure: "حشوة", tooth: "16", cost: 100, done: false }] }] as any;
const g = run(state(appt("حشوة", { planItemIds: ["i1"] }), { plans }), { itemIds: ["i1"], payment: { amount: 100 }, paymentPlanId: "pl" });
ok("عام: البند يُنجَز والدفعة على خطته والموعد يُغلق", g.complete.length === 1 && g.payment?.planId === "pl" && g.apptPatch.status === "done");
ok("عام: الرصيد صفر بعد الدفع", patientBalance("p1", [{ patientId: "p1", cost: 100 } as any], [g.payment as any]).balance === 0);

// D5: تقويم
const full = run(state(appt("تقويم - مراجعة", { extra: { ortho: { work: "تفعيل", wire: ".016 NiTi", nextWeeks: 4 } } })), { itemIds: [] });
ok("تقويم: العمل والسلك والموعد القادم في ملف التقويم", !!full.ortho?.visits[0].done.includes(".016 NiTi") && !!full.ortho?.visits[0].next);
const wire = run(state(appt("تقويم - مراجعة", { extra: { ortho: { wire: ".018 NiTi" } } })), { itemIds: [] });
ok("تقويم: سلك بلا اختيار «العمل» لا يضيع", wire.ortho?.visits[0].done === "سلك .018 NiTi");
const el = run(state(appt("تقويم", { extra: { ortho: { elastics: "صنف II" } } })), { itemIds: [] });
ok("تقويم: مطاطات وحدها تُسجَّل", el.ortho?.visits[0].done === "مطاطات صنف II");
const inst = [{ id: "ip", patientId: "p1", title: "تقويم", items: [{ id: "k1", amount: 50, due: "2026-12-01" }] }] as any;
const paid = run(state(appt("تقويم - مراجعة"), { installPlans: inst }), { itemIds: [], installment: { planId: "ip", itemId: "k1" } });
ok("تقويم: قسط الزيارة يُسجَّل دفعة ويُعلَّم", paid.payment?.amount === 50 && paid.installment?.itemId === "k1");
ok("تقويم: بند العلاج يبقى مفتوحًا، وبقية البنود كما هي", staysOpen("تقويم") && !staysOpen("حشوة"));
if (failed) process.exit(1);
