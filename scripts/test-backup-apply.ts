/**
 * استعادة النسخة (B5/B4 منطقيًا): npx --yes tsx scripts/test-backup-apply.ts
 * يختبر applyBackupWith: نسخة الأمان قبل الاستبدال، فشلها لا يمنع الاستعادة،
 * النسخ القديمة لا تمسح النوم والأماكن، والأرصدة تعود كما كانت بعد ذهاب وإياب.
 */
import { applyBackupWith, type ApplyIO } from "../src/lib/backupApply";
import { makeBackup, parseBackup } from "../src/lib/backupFormat";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

type Phone = { planner: any; clinic: any; extras: any; sleep: any; places: any; tracks: any; alarms: any; settings: any; log: string[]; safety: string | null };
const emptyPhone = (): Phone => ({ planner: {}, clinic: {}, extras: {}, sleep: [{ id: "keep-sleep" }], places: [{ id: "keep-place" }], tracks: [{ id: "keep-track" }], alarms: [], settings: { currency: "ل.س", keepMe: 1 }, log: [], safety: null });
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
  setSleep: (l) => { ph.log.push("sleep"); ph.sleep = l; },
  setPlaces: (pl, tr) => { ph.log.push("places"); ph.places = pl; ph.tracks = tr; },
  setAlarms: (a) => { ph.log.push("alarms"); ph.alarms = a; },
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

const full = makeBackup({ events: [{ id: "ev1" }] }, clinic, [{ id: "al1" }], { currency: "$", usdRate: 15000, notKnown: 9 }, extras, new Date(0), [{ id: "sl1" }], { places: [{ id: "pl9", name: "ع" }], tracks: [] });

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
  eq("الأحداث والمنبّهات", [ph.planner.events.length, ph.alarms.length], [1, 1]);
  eq("النوم والأماكن تُستبدل بما في النسخة", [ph.sleep, ph.places.map((p: any) => p.id)], [[{ id: "sl1" }], ["pl9"]]);
}
// ── الترتيب: نسخة الأمان أولًا ثم الاستبدال
{
  const ph = emptyPhone();
  ph.clinic = { patients: [{ id: "old" }] };
  applyBackupWith(full, io(ph));
  eq("نسخة الأمان هي أول خطوة", ph.log[0], "safety");
  eq("نسخة الأمان التقطت الحالة القديمة قبل الاستبدال", JSON.parse(ph.safety!).clinic, { patients: [{ id: "old" }] });
  eq("بعدها الاستبدال بالترتيب", ph.log, ["safety", "planner", "clinic", "extras", "sleep", "places", "alarms", "settings"]);
}
// ── فشل نسخة الأمان لا يمنع الاستعادة
{
  const ph = emptyPhone();
  let threw = false;
  try { applyBackupWith(full, io(ph, { safetyThrows: true })); } catch { threw = true; }
  eq("فشل نسخة الأمان لا يرمي", threw, false);
  eq("والاستعادة تتم رغم ذلك", ph.clinic.payments.length, 3);
}
// ── نسخة قديمة بلا نوم وأماكن: لا تمسح ما في الهاتف
{
  const old = makeBackup({}, clinic, [], {}, {}, new Date(0));
  const ph = emptyPhone();
  applyBackupWith(old, io(ph));
  eq("النوم يبقى", ph.sleep, [{ id: "keep-sleep" }]);
  eq("الأماكن والمسارات تبقى", [ph.places, ph.tracks], [[{ id: "keep-place" }], [{ id: "keep-track" }]]);
  eq("بيانات العيادة تُستبدل", ph.clinic.patients.length, 2);
  eq("لم يُستدعَ setSleep ولا setPlaces", ph.log.includes("sleep") || ph.log.includes("places"), false);
}
// ── الإعدادات: المعروف فقط، وغير المذكور في النسخة لا يُمسح
{
  const ph = emptyPhone();
  applyBackupWith(full, io(ph));
  eq("إعداد معروف يُطبَّق", [ph.settings.currency, ph.settings.usdRate], ["$", 15000]);
  eq("إعداد غير معروف في النسخة لا يدخل", "notKnown" in ph.settings, false);
  eq("إعداد الهاتف غير المذكور يبقى", ph.settings.keepMe, 1);
}
// ── نسخة بقوائم فارغة تفرّغ عمدًا
{
  const empty = makeBackup({}, { patients: [] }, [], {}, {}, new Date(0), [], { places: [], tracks: [] });
  const ph = emptyPhone();
  applyBackupWith(empty, io(ph));
  eq("نسخة فارغة صريحة تفرّغ النوم والأماكن", [ph.sleep, ph.places, ph.tracks], [[], [], []]);
}

if (failed) process.exit(1);
console.log("\nكل فحوص استعادة النسخة نجحت");
