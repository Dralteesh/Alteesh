// آخر إجراء لكل مريض: النسخة الجماعية (lastProcedureMap) تطابق النسخة الفردية (lastProcedure) في كل الحالات
import { lastProcedureMap } from "@/lib/patients/lastProcedure";
import { lastProcedure } from "@/lib/patients/plannerProc";
import type { Appointment, ClinicSession } from "@/types";

let fail = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`${ok ? "✓" : "✗"} ${name}`);
  if (!ok) {
    fail++;
    console.log("  توقّعنا:", JSON.stringify(b), "وجدنا:", JSON.stringify(a));
  }
};

const appt = (patientId: string, date: string, startTime: string, procedure: string, status = "scheduled") =>
  ({ id: `${patientId}${date}${startTime}`, patientId, date, startTime, durationMin: 30, procedure, status }) as unknown as Appointment;
const sess = (patientId: string, date: string, procedure: string) => ({ id: `s${patientId}${date}`, patientId, date, procedure }) as unknown as ClinicSession;

// حالات ثابتة
const A = [appt("p1", "2026-01-05", "10:00", "حشوة"), appt("p1", "2026-02-01", "09:00", "تنظيف"), appt("p2", "2026-03-01", "09:00", "خلع", "cancelled"), appt("p3", "2026-03-01", "09:00", "")];
const S = [sess("p1", "2026-01-20", "عصب"), sess("p2", "2026-01-01", "كشف"), sess("p4", "2026-04-01", "زرع")];
const m = lastProcedureMap(A, S);
eq("آخر موعد أحدث من الجلسة", m.get("p1"), "تنظيف");
eq("الموعد الملغى يُتجاهل فتبقى الجلسة", m.get("p2"), "كشف");
eq("إجراء فارغ يُتجاهل", m.has("p3"), false);
eq("جلسة فقط", m.get("p4"), "زرع");
eq("مريض بلا شيء", m.has("p9"), false);
eq("قوائم فارغة", lastProcedureMap([], []).size, 0);
eq("الجلسة في اليوم نفسه تغلب موعد اليوم (23:59)", lastProcedureMap([appt("q", "2026-05-01", "10:00", "أ")], [sess("q", "2026-05-01", "ب")]).get("q"), "ب");

// عشوائي بذرة ثابتة: تطابق الدالتين لكل مريض
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const procs = ["أ", "ب", "ج", "د", ""];
const sts = ["scheduled", "cancelled", "done"];
const pad = (n: number) => String(n).padStart(2, "0");
const RA: Appointment[] = [];
const RS: ClinicSession[] = [];
for (let i = 0; i < 400; i++) RA.push(appt(`p${Math.floor(rnd() * 30)}`, `2026-${pad(1 + Math.floor(rnd() * 3))}-${pad(1 + Math.floor(rnd() * 5))}`, `${pad(8 + Math.floor(rnd() * 4))}:00`, procs[Math.floor(rnd() * 5)], sts[Math.floor(rnd() * 3)]));
for (let i = 0; i < 200; i++) RS.push(sess(`p${Math.floor(rnd() * 30)}`, `2026-${pad(1 + Math.floor(rnd() * 3))}-${pad(1 + Math.floor(rnd() * 5))}`, procs[Math.floor(rnd() * 5)]));
const rm = lastProcedureMap(RA, RS);
let same = true;
for (let i = 0; i < 30; i++) if (rm.get(`p${i}`) !== lastProcedure(`p${i}`, RA, RS)) same = false;
eq("عشوائي: النسخة الجماعية = الفردية لكل المرضى", same, true);

if (fail) {
  console.log(`\n${fail} فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
