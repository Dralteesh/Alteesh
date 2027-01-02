/**
 * ب4: مريض تقويم غائب أكثر من 8 أسابيع ← «يحتاجون موعدًا» بشارة حمراء. تشغيل: npx --yes tsx scripts/tests/patients/test-needs-absent.ts
 */
import { readFileSync } from "node:fs";
import { ORTHO_ABSENT_DAYS, absentLabel, computeNeeds } from "../../../src/lib/patients/needs";
import { addDays } from "../../../src/lib/common/dates";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const TODAY = "2026-12-19";
const patient = (id: string, status = "active") => ({ id, name: `م${id}`, status }) as any;
const ses = (id: string, pid: string, date: string, procedure = "تقويم - مراجعة") => ({ id, patientId: pid, date, procedure, cost: 0 }) as any;
const appt = (id: string, pid: string, date: string, status = "scheduled") => ({ id, patientId: pid, date, startTime: "10:00", durationMin: 20, procedure: "x", status, createdAt: 1 }) as any;
const base = { patients: [patient("p1")], plans: [] as any[], appointments: [] as any[], sessions: [] as any[], labOrders: [] as any[], orthoCases: [] as any[], waitlist: [] as any[], today: TODAY };
const row = (daysAgo: number, extra: Record<string, unknown> = {}) =>
  computeNeeds({ ...base, sessions: [ses("s1", "p1", addDays(TODAY, -daysAgo))], ...extra }).find((r) => r.kind === "ortho");

eq("الحد 56 يومًا (8 أسابيع)", ORTHO_ABSENT_DAYS, 56);
eq("56 يومًا بالضبط: ليس غائبًا بعد", row(56)?.absentWeeks, undefined);
eq("57 يومًا: غائب 8 أسابيع", row(57)?.absentWeeks, 8);
eq("70 يومًا: غائب 10 أسابيع", row(70)?.absentWeeks, 10);
eq("100 يوم: غائب 14 أسبوعًا", row(100)?.absentWeeks, 14);
eq("الغائب متأخر (أحمر)", row(80)?.overdue, true);
eq("نص السبب للغائب", row(80)?.reason.startsWith("غائب عن التقويم 11 أسبوعًا • آخر زيارة"), true);
eq("غير الغائب يحتفظ بنصه القديم حرفيًا", row(40)?.reason, "زيارة تقويم متأخرة 5 يومًا");
eq("بلا زيارة تقويم أصلًا: لا صف", row(0, { sessions: [ses("s1", "p1", TODAY, "حشو")] }), undefined);
eq("غائب بموعد قادم: لا صف (كما كان)", row(80, { appointments: [appt("a1", "p1", addDays(TODAY, 3))] }), undefined);
eq("موعد قادم ملغى لا يخفيه", row(80, { appointments: [appt("a1", "p1", addDays(TODAY, 3), "cancelled")] })?.absentWeeks, 11);
eq("مريض غير نشط لا يظهر", row(80, { patients: [patient("p1", "archived")] }), undefined);
eq("نص الشارة 8–10", [absentLabel(8), absentLabel(10)], ["غائب 8 أسابيع", "غائب 10 أسابيع"]);
eq("نص الشارة 11 فأكثر", [absentLabel(11), absentLabel(14)], ["غائب 11 أسبوعًا", "غائب 14 أسبوعًا"]);

// الشارة معروضة في الأشكال الثلاثة (كلاسيكي، جدول ويندوز، bento)
const has = (f: string, re: RegExp) => re.test(readFileSync(f, "utf8"));
eq("شارة القائمة الكلاسيكية", has("src/components/clinic/today/NeedsList.tsx", /r\.absentWeeks \? \([\s\S]{0,200}badBg/), true);
eq("شارة جدول ويندوز", has("src/components/clinic/tables/NeedsTable.tsx", /r\.absentWeeks \? \([\s\S]{0,200}badBg/), true);
eq("شارة bento", has("src/components/bento/screens/WaitlistBento.tsx", /r\.absentWeeks \? <BPill label=\{absentLabel\(r\.absentWeeks\)\} tone="bad"/), true);

if (fail) {
  console.log(`\n${fail} فحصًا فشل`);
  process.exit(1);
}
console.log("\n✓ test-needs-absent: كل الفحوص نجحت");
