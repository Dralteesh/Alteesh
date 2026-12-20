/**
 * أماكني ومسارات GPS في النسخة الاحتياطية + نسخ قديمة مجمّدة (B5/B8): npx --yes tsx scripts/test-backup-places.ts
 */
import { backupCounts, inspectBackupText, makeBackup, parseBackup } from "../src/lib/backupFormat";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const place = { id: "pl1", name: "عيادتي", lat: 33.5, lng: 36.3, cat: "clinic", createdAt: 1 };
const track = { id: "tr1", name: "جولة", pts: [{ lat: 1, lng: 2 }, { lat: 1.1, lng: 2.1 }], distance: 15, ascent: 2, durationSec: 60, createdAt: 2 };

// ── ذهاب وإياب بلا فقد
{
  const b = makeBackup({}, {}, [], {}, {}, new Date(0), undefined, { places: [place], tracks: [track] });
  eq("النسخة الجديدة تحمل الأماكن والمسارات", [b.data.places?.places.length, b.data.places?.tracks.length], [1, 1]);
  const r = parseBackup(JSON.stringify(b));
  eq("ذهاب وإياب: الأماكن والمسارات كما هي (حتى نقاط المسار)", r.ok && r.backup.data.places, { places: [place], tracks: [track] });
  eq("العدّادات تذكر الأماكن والمسارات", backupCounts(b).filter((c) => c.label === "أماكن" || c.label === "مسارات GPS").map((c) => c.n), [1, 1]);
  eq("تجربة النسخة لا تعدّها «ناقصة»", (inspectBackupText(JSON.stringify(b)) as any).missing.includes("أماكن"), false);
}
// ── عناصر فاسدة تُسقَط
{
  const b = makeBackup({}, {}, [], {}, {}, new Date(0), undefined, { places: [place, { name: "بلا id" }, null], tracks: [track, 5] });
  eq("الفاسد من الأماكن والمسارات يُحذف", [b.data.places?.places.length, b.data.places?.tracks.length], [1, 1]);
}
// ── مصفوفة فارغة تبقى فارغة (استعادة تفرّغها عمدًا)، وغياب الوسيط = غياب الحقل
eq("أماكن فارغة تبقى فارغة", makeBackup({}, {}, [], {}, {}, new Date(0), undefined, { places: [], tracks: [] }).data.places, { places: [], tracks: [] });
eq("بلا وسيط أماكن: لا حقل", "places" in makeBackup({}, {}, [], {}, {}, new Date(0)).data, false);
eq("وسيط بحقول غائبة لا يكسر", makeBackup({}, {}, [], {}, {}, new Date(0), undefined, {}).data.places, { places: [], tracks: [] });

// ── نسخ قديمة مجمّدة تُفتح بلا فقد (الإصدار 1 قبل الأماكن)
const v1Old = {
  app: "dentist-planner",
  version: 1,
  exportedAt: "2026-06-01T10:00:00.000Z",
  data: {
    planner: { events: [{ id: "e1", title: "ح" }], tasks: [], notes: [] },
    clinic: { patients: [{ id: "p1", name: "سارة" }], appointments: [], sessions: [{ id: "s1", patientId: "p1", date: "2026-05-01", cost: 100 }], payments: [{ id: "y1", patientId: "p1", date: "2026-05-02", amount: 60 }], drugs: [], prescriptions: [], inventory: [], stockMoves: [], plans: [], expenses: [] },
    alarms: [{ id: "a1" }],
    settings: { currency: "SYP" },
  },
};
{
  const r = parseBackup(JSON.stringify(v1Old));
  eq("نسخة قديمة جدًا (بلا extras ولا sleep ولا places) تُفتح", r.ok, true);
  if (r.ok) {
    eq("لا يُخترع حقل أماكن (فلا تُمسح أماكن الهاتف)", r.backup.data.places, undefined);
    eq("بياناتها كلها محفوظة: مريض وجلسة ودفعة وحدث ومنبّه", [r.backup.data.clinic.patients.length, r.backup.data.clinic.sessions.length, r.backup.data.clinic.payments.length, r.backup.data.planner.events.length, r.backup.data.alarms.length], [1, 1, 1, 1, 1]);
    eq("إعداداتها محفوظة", r.backup.data.settings, { currency: "SYP" });
    eq("extras تُملأ فارغة بدل الانهيار", r.backup.data.extras.invoices, []);
  }
}
// نسخة أحدث من التطبيق تُرفض برسالة، ولا تُفتح خطأً
eq("نسخة بإصدار أحدث تُرفض", parseBackup(JSON.stringify({ ...v1Old, version: 999 })).ok, false);
eq("ملف تالف يُرفض", parseBackup("{ليس json").ok, false);
eq("ملف من تطبيق آخر يُرفض", parseBackup(JSON.stringify({ ...v1Old, app: "other" })).ok, false);

console.log(failed ? `\n${failed} فحص فشل` : "\nكل فحوص أماكني والنسخ القديمة نجحت");
if (failed) process.exit(1);
