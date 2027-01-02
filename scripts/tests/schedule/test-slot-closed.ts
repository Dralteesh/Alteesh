/**
 * أقرب وقت فارغ وقفل الأيام: npx --yes tsx scripts/tests/schedule/test-slot-closed.ts
 * `autoSlot` و`closedDays` يقرآن `useSettings` و`Alert`؛ نستبدلهما هنا بمحاكاة (لا تغيير في الكود المختبَر).
 */
import Module from "module";

const settings: Record<string, any> = { workFrom: "09:00", workTo: "20:00", workDays: [0, 1, 2, 3, 4, 5, 6], closedThrough: "" };
let lastAlert: { title: string; msg: string; buttons: any[] } | null = null;
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (req === "react-native") return { Alert: { alert: (title: string, msg: string, buttons: any[]) => void (lastAlert = { title, msg, buttons }) } };
  if (req === "@/store/settings/useSettings" || /store[\\/]settings[\\/]useSettings$/.test(req)) return { useSettings: { getState: () => settings } };
  return origLoad.call(this, req, ...rest);
};
const { findFreeSlot } = require("../../../src/lib/schedule/autoSlot");
const { isClosedDay, confirmIfClosed } = require("../../../src/lib/money/closedDays");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const reset = () => Object.assign(settings, { workFrom: "09:00", workTo: "20:00", workDays: [0, 1, 2, 3, 4, 5, 6], closedThrough: "" });
const ap = (id: string, date: string, startTime: string, durationMin: number, status = "scheduled") =>
  ({ id, patientId: "p", date, startTime, durationMin, status, procedure: "كشف" }) as any;
const input = (appointments: any[] = [], events: any[] = []) => ({ events, appointments, patients: [{ id: "p", name: "مريض" }] as any });
// 2026-12-10 = الخميس (4)، 2026-12-11 = الجمعة (5)، 2026-12-12 = السبت (6)
const D = "2026-12-10";

// ───────── findFreeSlot ─────────
reset();
eq("يوم فارغ: أقرب شيء إلى الوقت المرغوب (10:00)", findFreeSlot(D, 30, input()), { date: D, startTime: "10:00" });
eq("الوقت المرغوب 14:10 ← أقرب خطوة 15 د (14:15)", findFreeSlot(D, 30, input(), [], 14 * 60 + 10), { date: D, startTime: "14:15" });
eq("موعد يشغل 10:00–10:30 ← يتجنبه (09:30 أو 10:30: الأقرب أولًا)", findFreeSlot(D, 30, input([ap("a", D, "10:00", 30)])), { date: D, startTime: "09:30" });
eq("المواعيد الإضافية `extra` تُحتسب", findFreeSlot(D, 30, input(), [ap("x", D, "10:00", 30)]), { date: D, startTime: "09:30" });
eq("موعد ملغى/لم يحضر لا يحجز", findFreeSlot(D, 30, input([ap("a", D, "10:00", 30, "no_show")])), { date: D, startTime: "10:00" });
eq("موعد يلامس الحدّ (ينتهي 10:00) لا يتعارض", findFreeSlot(D, 30, input([ap("a", D, "09:30", 30)])), { date: D, startTime: "10:00" });
{
  // اليوم ممتلئ بالكامل ← ينتقل لليوم التالي
  const full = [ap("f", D, "09:00", 11 * 60)];
  eq("اليوم ممتلئ ← اليوم التالي", findFreeSlot(D, 30, input(full)), { date: "2026-12-11", startTime: "10:00" });
}
{
  const full = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ap(`f${i}`, `2026-12-${String(10 + i).padStart(2, "0")}`, "09:00", 11 * 60));
  eq("كل الأيام ضمن spanDays ممتلئة ← null", findFreeSlot(D, 30, input(full)), null);
}
eq("المدة أطول من الدوام ← null", findFreeSlot(D, 12 * 60, input()), null);
eq("المدة تساوي الدوام كله ← 09:00", findFreeSlot(D, 11 * 60, input()), { date: D, startTime: "09:00" });

// ساعات الدوام وأيامه من الإعدادات
settings.workFrom = "13:00"; settings.workTo = "15:00";
eq("دوام 13–15: الأقرب إلى 10:00 هو 13:00", findFreeSlot(D, 30, input()), { date: D, startTime: "13:00" });
settings.workFrom = "bad"; settings.workTo = "";
eq("إعدادات دوام فاسدة ← الافتراضي 09–20", findFreeSlot(D, 30, input()), { date: D, startTime: "10:00" });
reset();
settings.workDays = [0, 1, 2, 3, 4]; // الجمعة والسبت عطلة
eq("يوم العطلة (الجمعة) يُتخطى ← الأحد", findFreeSlot("2026-12-11", 30, input()), { date: "2026-12-13", startTime: "10:00" });
settings.workDays = [];
eq("workDays فارغة ← كل الأيام", findFreeSlot("2026-12-11", 30, input()), { date: "2026-12-11", startTime: "10:00" });
reset();
{
  const ev = { id: "e", title: "مناوبة", date: D, startTime: "08:00", endTime: "20:00", repeat: "none", type: "shift" } as any;
  const r = findFreeSlot(D, 30, input([], [ev]));
  eq("حدث/مناوبة طوال الدوام يمنع اليوم", r && r.date !== D, true);
}
eq("spanDays=0: اليوم الممتلئ فقط ← null", findFreeSlot(D, 30, input([ap("f", D, "09:00", 11 * 60)]), [], 600, 0), null);

// ───────── closedDays ─────────
reset();
eq("بلا إغلاق: لا يوم مغلق", isClosedDay("2000-01-01"), false);
settings.closedThrough = "2026-11-30";
eq("اليوم نفسه آخر يوم مغلق ← مغلق", isClosedDay("2026-11-30"), true);
eq("قبله ← مغلق", isClosedDay("2026-01-01"), true);
eq("بعده ← مفتوح", isClosedDay("2026-12-01"), false);

let ran = 0;
lastAlert = null;
confirmIfClosed("2026-12-05", "إضافة دفعة", () => ran++);
eq("يوم مفتوح: ينفّذ فورًا بلا تنبيه", [ran, lastAlert], [1, null]);

confirmIfClosed("2026-11-20", "إضافة دفعة", () => ran++);
{
  const a = lastAlert as any;
  eq("يوم مغلق: لا ينفّذ قبل التأكيد", ran, 1);
  eq("يوم مغلق: التنبيه يذكر العملية والتاريخ", [a?.title, a?.msg.includes("إضافة دفعة"), a?.msg.includes("2026-11-20")], ["يوم مغلق ماليًا", true, true]);
  eq("يوم مغلق: خيار إلغاء ومتابعة", a?.buttons.map((b: any) => [b.text, b.style]), [["إلغاء", "cancel"], ["متابعة", "destructive"]]);
  a.buttons[0].onPress?.();
  eq("الإلغاء لا ينفّذ", ran, 1);
  a.buttons[1].onPress();
  eq("«متابعة» تنفّذ", ran, 2);
}
lastAlert = null; ran = 0;
confirmIfClosed(["2026-12-05", "2026-11-01", "2026-10-01"], "تعديل", () => ran++);
eq("عدة تواريخ: أول تاريخ مغلق هو المذكور", [ran, (lastAlert as any)?.msg.includes("2026-11-01")], [0, true]);
lastAlert = null; ran = 0;
confirmIfClosed(["", "2026-12-05"] as any, "حذف", () => ran++);
eq("تاريخ فارغ يُتجاهل ← ينفّذ", [ran, lastAlert], [1, null]);

console.log(failed ? `\n${failed} فشل` : "\nكل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
