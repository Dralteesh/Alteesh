/** «بدأ العلاج» ومؤقت الجلسة: npx --yes tsx scripts/tests/schedule/test-chair-time.ts */
import { chairMinutes, fmtChair, isInChair, overrunMin, startPatch, withChairStamp } from "../../../src/lib/schedule/chairTime";
import type { Appointment } from "../../../src/types";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const MIN = 60_000;
const T0 = 1_800_000_000_000;
const ap = (extra: Partial<Appointment> = {}): Appointment =>
  ({ id: "a", patientId: "p", date: "2026-12-12", startTime: "10:00", durationMin: 30, procedure: "حشوة", status: "arrived", createdAt: 1, ...extra }) as Appointment;

// ── على الكرسي
eq("وصل ولم يبدأ ← ليس على الكرسي", isInChair(ap()), false);
eq("وصل وبدأ ← على الكرسي", isInChair(ap({ startedAt: T0 })), true);
eq("بدأ لكن الزيارة أُنجزت ← لا", isInChair(ap({ startedAt: T0, visitDone: true })), false);
eq("مجدول بـ startedAt شاذ ← لا", isInChair(ap({ status: "scheduled", startedAt: T0 })), false);
eq("منتهٍ ← لا", isInChair(ap({ status: "done", startedAt: T0, endedAt: T0 + MIN })), false);

// ── المدة
eq("جارية: 12 دقيقة", chairMinutes(ap({ startedAt: T0 }), T0 + 12 * MIN + 59_000), 12);
eq("لم تبدأ ← null", chairMinutes(ap(), T0), null);
eq("منتهية: من البدء للإنهاء لا للآن", chairMinutes(ap({ status: "done", startedAt: T0, endedAt: T0 + 42 * MIN }), T0 + 999 * MIN), 42);
eq("منتهية بلا endedAt (أُنهيت من جهاز قديم) ← null", chairMinutes(ap({ status: "done", startedAt: T0 }), T0 + 10 * MIN), null);
eq("ساعة الجهاز رجعت للخلف ← 0 لا سالب", chairMinutes(ap({ startedAt: T0 }), T0 - 5 * MIN), 0);

// ── التجاوز
eq("ضمن المدة ← 0", overrunMin(ap({ startedAt: T0 }), T0 + 20 * MIN), 0);
eq("تجاوز 5 دقائق", overrunMin(ap({ startedAt: T0 }), T0 + 35 * MIN), 5);
eq("مدة محجوزة 0 ← لا تجاوز", overrunMin(ap({ startedAt: T0, durationMin: 0 }), T0 + 35 * MIN), 0);

// ── التنسيق
eq("42 د", fmtChair(42), "42 د");
eq("0 د", fmtChair(0), "0 د");
eq("59 د", fmtChair(59), "59 د");
eq("1س 05د", fmtChair(65), "1س 05د");
eq("2س 00د", fmtChair(120), "2س 00د");

// ── بدء الجلسة
eq("مجدول ← وصل + بدء", startPatch(ap({ status: "scheduled" }), T0), { status: "arrived", startedAt: T0, endedAt: undefined });
eq("وصل ← بدء", startPatch(ap(), T0), { status: "arrived", startedAt: T0, endedAt: undefined });
eq("بدأ سابقًا ← يحتفظ بالبدء الأول (لا يصفّر المؤقت)", startPatch(ap({ startedAt: T0 }), T0 + 9 * MIN)?.startedAt, T0);
eq("منتهٍ ← لا يبدأ", startPatch(ap({ status: "done" }), T0), null);
eq("لم يحضر ← لا يبدأ", startPatch(ap({ status: "no_show" }), T0), null);
eq("زيارته أُنجزت ← لا يبدأ", startPatch(ap({ visitDone: true }), T0), null);

// ── ختم الوقت عند تغيّر الحالة
eq("إنهاء موعد بدأ ← يُختم endedAt", withChairStamp(ap({ startedAt: T0 }), { status: "done" }, T0 + 40 * MIN), { status: "done", endedAt: T0 + 40 * MIN });
eq("completeVisit (status+visitDone) يُختم أيضًا", withChairStamp(ap({ startedAt: T0 }), { status: "done", visitDone: true }, T0 + 40 * MIN), { status: "done", visitDone: true, endedAt: T0 + 40 * MIN });
eq("إنهاء موعد لم يبدأ ← لا ختم", withChairStamp(ap(), { status: "done" }, T0), { status: "done" });
eq("مُختوم سابقًا ← لا يُعاد ختمه", withChairStamp(ap({ status: "done", startedAt: T0, endedAt: T0 + MIN }), { status: "done" }, T0 + 99 * MIN), { status: "done" });
eq("رجوع إلى مجدول ← يمسح الوقتين", withChairStamp(ap({ startedAt: T0 }), { status: "scheduled" }, T0), { status: "scheduled", startedAt: undefined, endedAt: undefined });
eq("لم يحضر ← يمسح الوقتين", withChairStamp(ap({ startedAt: T0 }), { status: "no_show" }, T0), { status: "no_show", startedAt: undefined, endedAt: undefined });
eq("إعادة فتح منتهٍ إلى وصل ← يمسح endedAt فقط", withChairStamp(ap({ status: "done", startedAt: T0, endedAt: T0 + MIN }), { status: "arrived" }, T0), { status: "arrived", endedAt: undefined });
eq("تعديل بلا حالة (ملاحظة) ← لا شيء", withChairStamp(ap({ startedAt: T0 }), { notes: "x" }, T0), { notes: "x" });
eq("المُستدعي حدّد startedAt ← يُحترم", withChairStamp(ap({ startedAt: T0 }), { startedAt: undefined }, T0), { startedAt: undefined });
eq("حفظ نموذج الموعد بنفس حالة «وصل» ← لا يمسح البدء", withChairStamp(ap({ startedAt: T0 }), { status: "arrived", notes: "n" }, T0), { status: "arrived", notes: "n" });

const prev = ap({ startedAt: T0 });
const before = JSON.stringify(prev);
withChairStamp(prev, { status: "done" }, T0 + MIN);
startPatch(prev, T0);
eq("لا تعدّل المدخلات", JSON.stringify(prev), before);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات مؤقت الجلسة نجحت");
