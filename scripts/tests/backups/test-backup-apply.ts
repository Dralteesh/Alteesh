/**
 * استعادة النسخة (B5/B4 منطقيًا): npx --yes tsx scripts/tests/backups/test-backup-apply.ts
 * يختبر applyBackupWith: نسخة الأمان قبل الاستبدال، فشلها لا يمنع الاستعادة،
 * نسخ قديمة فيها نوم/أماكن/منبّهات/ملاحظات (أقسام حُذفت) تُقرأ دون خطأ، والأرصدة تعود كما كانت بعد ذهاب وإياب.
 */
import { applyBackupWith, type ApplyIO } from "../../../src/lib/backups/backupApply";
import { makeBackup, parseBackup } from "../../../src/lib/backups/backupFormat";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

type Phone = { planner: any; clinic: any; extras: any; settings: any; log: string[]; safety: string | null };
const emptyPhone = (): Phone => ({ planner: {}, clinic: {}, extras: {}, settings: { currency: "ل.س", keepMe: 1 }, log: [], safety: null });
const SETTING_KEYS = ["currency", "usdRate", "clinicName"];
const io = (ph: Phone, opts: { safetyThrows?: boolean } = {}): ApplyIO => ({
  saveSafety: () => {
    ph.log.push("safety");
    if (opts.safetyThrows) throw new Error("disk full");
    ph.safety = JSON.stringify({ clinic: ph.clinic, extras: ph.extras });
  },
  setPlanner: (p) => { ph.log.push("planner"); ph.planner = p; },
  setClinic: (p) => { ph.log.push("clinic"); ph.clinic = p; },
  setExtras: (p) => { ph.log.push("extras"); ph.extras = p; },
  setSettings: (p) => { ph.log.push("settings"); ph.settings = { ...ph.settings, ...p }; },
  settingKeys: SETTING_KEYS,
});

// مريض نموذجي بكل الأنواع
const clinic = {
  patients: [{ id: "p1", name: "سامر" }, { id: "p2", name: "ليلى" }],
  appointments: [{ id: "a1", patientId: "p1" }],
  sessions: [{ id: "s1", patientId: "p1", amount: 500 }, { id: "s2", patientId: "p2", amount: 300 }],
  payments: [{ id: "y1", patientId: "p1", amount: 200 }, { id: "y2", patientId: "p1", amount: 100 }, { id: "y3", patientId: "p2", amount: 300 }],
  plans: [{ id: "pl1", patientId: "p1" }],
  expenses: [{ id: "e1", amount: 50 }],
  inventory: [{ id: "i1" }],
};
const extras = { installPlans: [{ id: "ip1", patientId: "p1" }], labOrders: [{ id: "l1", patientId: "p1" }], invoices: [{ id: "v1", patientId: "p2" }] };
const balance = (c: any, pid: string) => c.sessions.filter((s: any) => s.patientId === pid).reduce((n: number, s: any) => n + s.amount, 0) - c.payments.filter((p: any) => p.patientId === pid).reduce((n: number, p: any) => n + p.amount, 0);

const full = makeBackup({ events: [{ id: "ev1" }] }, clinic, { currency: "$", usdRate: 15000, notKnown: 9 }, extras, new Date(0));

// ── ذهاب وإياب: الأرصدة قبل/بعد متطابقة
{
  const parsed = parseBackup(JSON.stringify(full));
  const ph = emptyPhone();
  if (parsed.ok) applyBackupWith(parsed.backup, io(ph));
  eq("النسخة صالحة", parsed.ok, true);
  eq("رصيد سامر قبل/بعد (500 − 300 = 200)", [balance(clinic, "p1"), balance(ph.clinic, "p1")], [200, 200]);
  eq("رصيد ليلى قبل/بعد (صفر)", [balance(clinic, "p2"), balance(ph.clinic, "p2")], [0, 0]);
  eq("الدفعات والجلسات والخطط والمصاريف كاملة", [ph.clinic.payments.length, ph.clinic.sessions.length, ph.clinic.plans.length, ph.clinic.expenses.length], [3, 2, 1, 1]);
  eq("الأقساط والمخبر والفواتير كاملة", [ph.extras.installPlans.length, ph.extras.labOrders.length, ph.extras.invoices.length], [1, 1, 1]);
  eq("الأحداث", ph.planner.events.length, 1);
}
// ── الترتيب: نسخة الأمان أولًا ثم الاستبدال
{
  const ph = emptyPhone();
  ph.clinic = { patients: [{ id: "old" }] };
  applyBackupWith(full, io(ph));
  eq("نسخة الأمان هي أول خطوة", ph.log[0], "safety");
  eq("نسخة الأمان التقطت الحالة القديمة قبل الاستبدال", JSON.parse(ph.safety!).clinic, { patients: [{ id: "old" }] });
  eq("بعدها الاستبدال بالترتيب", ph.log, ["safety", "planner", "clinic", "extras", "settings"]);
}
// ── فشل نسخة الأمان لا يمنع الاستعادة
{
  const ph = emptyPhone();
  let threw = false;
  try { applyBackupWith(full, io(ph, { safetyThrows: true })); } catch { threw = true; }
  eq("فشل نسخة الأمان لا يرمي", threw, false);
  eq("والاستعادة تتم رغم ذلك", ph.clinic.payments.length, 3);
}
// ── نسخة قديمة فيها أقسام حُذفت (نوم/أماكن/منبّهات/ملاحظات): تُقرأ ويُتجاهل ما لا نعرفه
{
  const legacy = JSON.stringify({ app: "dentist-planner", version: 1, exportedAt: new Date(0).toISOString(), data: { planner: { events: [{ id: "ev1" }], tasks: [], notes: [{ id: "n1", text: "x" }] }, clinic, extras, alarms: [{ id: "al1" }], sleep: [{ id: "sl1" }], places: { places: [{ id: "pl9" }], tracks: [] }, settings: {} } });
  const parsed = parseBackup(legacy);
  eq("نسخة قديمة بأقسام محذوفة تُقرأ", parsed.ok, true);
  if (parsed.ok) {
    const keys = Object.keys(parsed.backup.data).sort();
    eq("المفاتيح المحذوفة لا تدخل النسخة المنظّفة", keys, ["clinic", "extras", "planner", "settings"]);
    eq("ولا مفتاح ملاحظات في المخطِّط", Object.keys(parsed.backup.data.planner).sort(), ["events", "tasks"]);
    const ph = emptyPhone();
    applyBackupWith(parsed.backup, io(ph));
    eq("وتُستعاد بياناتها الباقية", [ph.planner.events.length, ph.clinic.patients.length], [1, 2]);
  }
}
// ── الإعدادات: المعروف فقط، وغير المذكور في النسخة لا يُمسح
{
  const ph = emptyPhone();
  applyBackupWith(full, io(ph));
  eq("إعداد معروف يُطبَّق", [ph.settings.currency, ph.settings.usdRate], ["$", 15000]);
  eq("إعداد غير معروف في النسخة لا يدخل", "notKnown" in ph.settings, false);
  eq("إعداد الهاتف غير المذكور يبقى", ph.settings.keepMe, 1);
}
if (failed) process.exit(1);
console.log("\nكل فحوص استعادة النسخة نجحت");
