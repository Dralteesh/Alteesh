/** اختبار مولّد البيانات التجريبية: npx --yes tsx scripts/tests/backups/test-demo-data.ts */
import { inspectBackupText } from "../../../src/lib/backups/backupFormat";
import { makeDemoBackup } from "../../demo-data";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const a = JSON.stringify(makeDemoBackup(600, 1));
const b = JSON.stringify(makeDemoBackup(600, 1));
ok("حتمي: نفس البذرة نفس الملف", a === b);
ok("بذرة أخرى تعطي ملفًا مختلفًا", a !== JSON.stringify(makeDemoBackup(600, 2)));

const r = inspectBackupText(a);
ok("الملف صالح وسليم (بلا تالف ولا يتيم)", r.ok && r.dropped.length === 0 && r.orphans.length === 0);
ok("تقرير التجربة: سليمة تمامًا", r.ok && r.clean);
const n = (label: string) => (r.ok ? (r.counts.find((c) => c.label === label)?.n ?? 0) : 0);
ok("600 مريض", n("مرضى") === 600);
ok("مواعيد 1200–4800", n("مواعيد عيادة") >= 1200 && n("مواعيد عيادة") <= 4800);
ok("جلسات ودفعات موجودة", n("جلسات") > 600 && n("دفعات") > 600);

const bk = JSON.parse(a);
const ids = new Set<string>();
let dup = 0;
for (const k of ["patients", "appointments", "sessions", "payments", "plans", "prescriptions", "expenses"]) for (const x of bk.data.clinic[k]) (ids.has(x.id) ? dup++ : ids.add(x.id));
ok("المعرّفات فريدة", dup === 0);
ok("الإعدادات فارغة (لا تغيّر إعدادات الهاتف)", Object.keys(bk.data.settings).length === 0);
const st = new Set(["scheduled", "done", "no_show", "cancelled", "postponed"]);
ok("حالات المواعيد صحيحة", bk.data.clinic.appointments.every((x: { status: string }) => st.has(x.status)));

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات البيانات التجريبية نجحت");
