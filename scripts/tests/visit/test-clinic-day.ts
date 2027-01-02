/**
 * B09: يوم عيادة كامل بستة أنماط. npx --yes tsx scripts/tests/visit/test-clinic-day.ts
 * المتاجر الحقيقية بتخزين فارغ. خصم المواد وطلب المخبر يُستدعيان كما تفعل ورقة الإنهاء (لا تُرسم الورقة نفسها).
 */
import Module from "module";

const none = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (req === "@/lib/data/storage" || /lib[\\/]data[\\/]storage$/.test(req)) return { storage: none, secureStorage: none, STORAGE_KEYS: { planner: "p", clinic: "c", settings: "s", alarms: "a", countdowns: "cd" } };
  return origLoad.call(this, req, ...rest);
};
const { completeVisit, proposalsFor } = require("../../../src/lib/visit/visitFlow");
const { useClinic } = require("../../../src/store/clinic/useClinic");
const { useExtras } = require("../../../src/store/clinic/useExtras");
const { patientBalance } = require("../../../src/lib/money/balances");
const { dayClose } = require("../../../src/lib/money/dayClose");
const { visitSupplies, supplyDeductions } = require("../../../src/lib/treatment/supplies");
const { crownLabDrafts } = require("../../../src/lib/visit/liveFinish");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
};
const C = () => useClinic.getState();
const X = () => useExtras.getState();
const DAY = "2026-12-01";

type Case = { id: string; procedure: string; cost?: number; flow?: string; teeth?: string[]; extra?: object; pay?: number; installment?: boolean; balance: number };
const cases: Case[] = [
  { id: "general", procedure: "حشوة", cost: 100, teeth: ["16"], pay: 100, balance: 0 },
  { id: "ortho", procedure: "تقويم", extra: { ortho: { work: "تفعيل", nextWeeks: 4 } }, installment: true, balance: 400 },
  { id: "implant", procedure: "زراعة", cost: 500, flow: "implant", teeth: ["36"], pay: 200, balance: 300 },
  { id: "endo", procedure: "علاج عصب", cost: 150, flow: "endo", teeth: ["26"], balance: 150 },
  { id: "crown", procedure: "تاج", cost: 250, flow: "crown", teeth: ["46"], extra: { crowns: { stage: "تحضير وطبعة", material: "زركون", shade: "A2" } }, pay: 100, balance: 150 },
  { id: "pedo", procedure: "حشوة لبنية", cost: 40, teeth: ["75"], extra: { pedo: { work: "حشوة" } }, pay: 40, balance: 0 },
];

useClinic.setState({
  patients: cases.map((c) => ({ id: c.id, name: c.id, teeth: {} })),
  appointments: cases.map((c, n) => ({ id: `a-${c.id}`, patientId: c.id, date: DAY, startTime: `${10 + n}:00`, durationMin: 30, procedure: c.procedure, teeth: c.teeth, extra: c.extra, status: "scheduled", createdAt: 1 })),
  plans: cases.filter((c) => c.cost).map((c) => ({ id: `pl-${c.id}`, patientId: c.id, title: c.id, createdAt: 1, items: [{ id: `i-${c.id}`, procedure: c.procedure, teeth: c.teeth, cost: c.cost, done: false, ...(c.flow ? { flow: { id: c.flow, step: 0 } } : {}) }] })),
  // عقد التقويم سُجّل في يوم سابق
  sessions: [{ id: "s0", patientId: "ortho", date: "2026-11-01", procedure: "تقويم", cost: 600, createdAt: 1 }],
  payments: [],
  inventory: [["comp", 10], ["fixture", 1], ["anes", 1]].map(([id, quantity]) => ({ id, name: id, unit: "قطعة", quantity, minQuantity: 0, unitCost: 1, active: true, createdAt: 1 })),
  stockMoves: [],
});
useExtras.setState({
  installPlans: [{ id: "ip", patientId: "ortho", title: "تقويم", createdAt: 1, items: [{ id: "q1", dueOn: DAY, amount: 200 }, { id: "q2", dueOn: "2027-01-01", amount: 200 }] }],
  labOrders: [], orthoCases: [], priceList: [], invoices: [],
});

const proc = (name: string, itemId: string, qty: number) => ({ id: name, name, minutes: 30, keywords: [], supplies: [{ itemId, qty }] });
const catalog = [proc("حشوة", "comp", 1), proc("حشوة لبنية", "comp", 1), proc("زراعة", "fixture", 1), proc("علاج عصب", "anes", 2)];
const shortages: string[] = [];
const next: Record<string, number> = {};

const finish = (c: Case) => {
  const appt = C().appointments.find((a: any) => a.id === `a-${c.id}`);
  const lines = visitSupplies({ procedure: appt.procedure, teethCount: appt.teeth?.length, list: catalog, inventory: C().inventory });
  const itemIds = c.cost ? [`i-${c.id}`] : [];
  const r = completeVisit(appt.id, {
    itemIds,
    payment: c.pay ? { amount: c.pay } : undefined,
    paymentPlanId: c.pay ? `pl-${c.id}` : undefined,
    installment: c.installment ? { planId: "ip", itemId: "q1" } : undefined,
    accept: proposalsFor(itemIds, DAY),
    labs: crownLabDrafts(appt, X().labOrders, C().plans),
  });
  return { r, lines };
};

for (const c of cases) {
  const { r, lines } = finish(c);
  next[c.id] = r.nextAdded;
  for (const l of lines) if (l.short > 0) shortages.push(`${c.id}:${l.short}`);
  for (const d of supplyDeductions(lines)) C().moveStock(d.itemId, "out", d.qty, "زيارة");
}

const totals = () => {
  const d = dayClose(DAY, C().payments, C().sessions, C().appointments);
  return { collected: d.collected, charged: d.charged, owing: d.owingTotal, done: d.counts.done };
};
eq("مجاميع اليوم: المقبوض والمستحق والديون", totals(), { collected: 640, charged: 1040, owing: 1000, done: 6 });
for (const c of cases) eq(`رصيد ${c.id}`, patientBalance(c.id, C().sessions, C().payments).balance, c.balance);
eq("المخزون بعد اليوم", C().inventory.map((i: any) => [i.id, i.quantity]), [["comp", 8], ["fixture", 0], ["anes", 0]]);
eq("النقص يُبلَّغ ولا يصير المخزون سالبًا", shortages, ["endo:1"]);
eq("المخبر: طلب تاج واحد «انطباع»", X().labOrders.map((o: any) => [o.patientId, o.tooth, o.status]), [["crown", "46", "impression"]]);
eq("قسط التقويم: الأول فقط مسدَّد", X().installPlans[0].items.map((i: any) => !!i.paidOn), [true, false]);
eq("ملف التقويم سجّل الزيارة", X().orthoCases[0]?.visits?.length, 1);
eq("المتابعات: مرحلة تالية للزرع والعصب والتاج", [next.implant > 0, next.endo > 0, next.crown > 0], [true, true, true]);
eq("المراحل التالية مفتوحة وبتاريخ لاحق", C().plans.flatMap((p: any) => p.items).filter((i: any) => i.dueOn).every((i: any) => !i.done && i.dueOn > DAY), true);

const snap = () => JSON.stringify([C().sessions.length, C().payments.length, X().labOrders.length, C().plans.flatMap((p: any) => p.items).length, totals()]);
const before = snap();
for (const c of cases) finish(c);
eq("تأكيد ثانٍ لكل الزيارات لا يغيّر شيئًا", snap(), before);

// D3: مريض عام من الحجز إلى الفاتورة
const { invoiceDraft } = require("../../../src/lib/money/invoiceLink");
const pid = C().addPatient({ name: "سلسلة", teeth: {} });
const aid = C().addAppointment({ patientId: pid, date: DAY, startTime: "17:00", durationMin: 30, procedure: "حشوة" });
const planId = C().addPlan(pid, "خطة", []);
const [itemId] = C().addPlanItems(pid, [{ procedure: "حشوة", cost: 80 }], planId);
C().updateAppointment(aid, { planItemIds: [itemId] });
C().setAppointmentStatus(aid, "arrived");
C().updateAppointment(aid, { startedAt: 1, sessionId: "v-chain", liveNote: "تحت التخدير" });
C().addPrescription({ patientId: pid, date: DAY, items: [], sessionId: "v-chain", apptId: aid });
completeVisit(aid, { itemIds: [itemId], payment: { amount: 80 }, paymentPlanId: planId, note: "تحت التخدير" });
const mine = C().sessions.filter((s: any) => s.patientId === pid);
eq("السلسلة: الموعد تم، وجلسة واحدة بمعرّف الزيارة", [C().appointments.find((a: any) => a.id === aid).status, mine.map((s: any) => s.id)], ["done", ["v-chain"]]);
eq("السلسلة: الوصفة والدفعة على الزيارة نفسها", [C().prescriptions[0].sessionId, C().payments.find((p: any) => p.patientId === pid).sessionId], ["v-chain", "v-chain"]);
const draft = invoiceDraft(mine, C().plans);
X().addInvoice({ patientId: pid, date: DAY, lines: draft.lines, sessionIds: mine.map((s: any) => s.id), discount: 0 });
eq("السلسلة: الفاتورة بمبلغ الزيارة والرصيد صفر", [X().invoices[0].lines.map((l: any) => l.price), patientBalance(pid, C().sessions, C().payments).balance], [[80], 0]);

if (failed) process.exit(1);
