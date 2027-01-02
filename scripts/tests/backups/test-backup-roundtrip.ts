// دورة كاملة: تصدير ← مسح ← استعادة ← الأرقام المالية نفسها (B05)
import { makeBackup, parseBackup, restorePatches } from "../../../src/lib/backups/backupFormat";
import { patientBalance } from "../../../src/lib/money/balances";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import { installList, installSums, buildItems } from "../../../src/lib/money/installments";
import { dayClose } from "../../../src/lib/money/dayClose";

let n = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  n++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error("✗", name); }
};

const D = "2027-01-05";
const patients = Array.from({ length: 50 }, (_, i) => ({ id: `p${i}`, name: `م ${i}`, createdAt: i }));
const sessions = patients.flatMap((p, i) => [{ id: `s${i}`, patientId: p.id, cost: 1000 + i * 7.5, date: D, procedure: "x", createdAt: i }]);
const payments = patients.flatMap((p, i) => [
  { id: `a${i}`, patientId: p.id, amount: 1200 + i, date: D, planId: `pl${i}`, createdAt: i },
  { id: `r${i}`, patientId: p.id, amount: -50.25, refund: true, date: D, createdAt: i, foreign: { currency: "USD", amount: -1, rate: 50.25 } },
]);
const clinic = {
  patients, sessions, payments, appointments: [{ id: "ap", patientId: "p1", date: D, status: "done" }],
  plans: patients.map((p, i) => ({ id: `pl${i}`, patientId: p.id, title: "خطة", createdAt: i, items: [{ id: `it${i}`, procedure: "x", cost: 1000, discount: i, done: true }] })),
  inventory: [{ id: "inv", name: "قفازات", quantity: 7.5, createdAt: 1 }],
  stockMoves: [{ id: "mv", itemId: "inv", delta: -2.5, after: 7.5, createdAt: 1 }],
  expenses: [{ id: "ex", date: D, amount: 333, category: "lab", planId: "pl1", createdAt: 1 }],
  drugs: [], prescriptions: [],
};
const paidItems = buildItems(1000, 3, "2027-01-01").map((x, k) => (k === 0 ? { ...x, paidOn: D, paymentId: "a1" } : x));
const extras = {
  installPlans: [{ id: "ip", patientId: "p1", title: "تقسيط", items: paidItems, createdAt: 1 }],
  invoices: [{ id: "inv1", patientId: "p1", total: 500 }], priceList: [{ id: "pr", name: "x", price: 10 }],
};
const settings = { currency: "ل.س", usdRate: 12500, closedThrough: "2027-01-04" };

const money = (c: typeof clinic, x: typeof extras) => ({
  balances: c.patients.map((p) => patientBalance(p.id, c.sessions as never, c.payments as never)),
  plans: c.patients.map((p) => {
    const f = patientPlanFinance(c.plans as never, c.payments as never, c.expenses as never, p.id);
    return [f.credit, f.plans.map((q) => [q.net, q.paid, q.remaining, q.profit])];
  }),
  inst: installSums(installList(x.installPlans as never, D), D),
  close: (({ collected, charged, owing }) => ({ collected, charged, owing }))(dayClose(D, c.payments as never, c.sessions as never, c.appointments as never)),
});

const file = JSON.stringify(makeBackup({}, clinic, settings, extras));
const parsed = parseBackup(file);
if (!parsed.ok) throw new Error(parsed.error);
const r = restorePatches(parsed.backup, Object.keys(settings));
const c = r.clinic as unknown as typeof clinic;
const x = r.extras as unknown as typeof extras;

eq("الأرصدة والخطط والأقساط والإغلاق", money(c, x), money(clinic, extras));
for (const k of Object.keys(clinic) as (keyof typeof clinic)[]) eq(`العيادة: ${k}`, c[k], clinic[k]);
for (const k of Object.keys(extras) as (keyof typeof extras)[]) eq(`الإضافية: ${k}`, x[k], extras[k]);
eq("العملة وسعر الصرف والإقفال", r.settings, settings);
const again = parseBackup(JSON.stringify(makeBackup({}, c, r.settings, x, new Date(parsed.backup.exportedAt))));
eq("دورة ثانية مطابقة", again.ok && again.backup.data, parsed.backup.data);

if (bad) { console.error(`${bad} من ${n} فشلت`); process.exit(1); }
console.log(`✓ دورة النسخ والاستعادة: ${n} فحصًا`);
