/**
 * اختبارات التعارضات والتواريخ (دوال نقية): npx --yes tsx scripts/tests/schedule/test-conflicts.ts
 * تغطي: conflicts (findClashes / eventClashes / eventDates / doubleBookings / itemInterval) وحالات حدّية:
 * منتصف الليل، المناوبات الأطول من 24 ساعة، تغيير التوقيت الصيفي، المواعيد الملغاة وعدم الحضور.
 * أي فشل يوقف البناء.
 */
import { doubleBookings, eventClashes, eventDates, findClashes, itemInterval, summarizeClashes } from "../../../src/lib/schedule/conflicts";
import { addDays, minutesToTime, toMinutes, weekdayOf } from "../../../src/lib/common/dates";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const patient = (id: string) => ({ id, name: `م${id}`, status: "active" }) as any;
const appt = (id: string, patientId: string, date: string, startTime: string, durationMin = 30, extra: Record<string, unknown> = {}) =>
  ({ id, patientId, date, startTime, durationMin, procedure: "x", status: "scheduled", createdAt: 1, ...extra }) as any;
const ev = (id: string, date: string, startTime: string, endTime: string, extra: Record<string, unknown> = {}) =>
  ({ id, type: "hospital", title: id, date, startTime, endTime, endsNextDay: false, repeat: "none", reminderMinutes: null, alarmMinutes: null, createdAt: 1, ...extra }) as any;
const input = (events: any[] = [], appointments: any[] = []) => ({ events, appointments, patients: [patient("p1"), patient("p2")] });
const keys = (list: { item: { key: string } }[]) => list.map((c) => c.item.key);

// ── dates ──
eq("addDays: عبور الشهر", addDays("2026-01-31", 1), "2026-02-01");
eq("addDays: عبور السنة", addDays("2026-12-31", 1), "2027-01-01");
eq("addDays: سالب", addDays("2026-03-01", -1), "2026-02-28");
eq("addDays: سنة كبيسة", addDays("2028-02-28", 1), "2028-02-29");
// تواريخ تغيير التوقيت الصيفي (أمريكا 8 آذار، أوروبا 29 آذار 2026، وخريفًا): يومٌ واحد دائمًا
for (const d of ["2026-03-07", "2026-03-28", "2026-10-24", "2026-11-01"]) {
  eq(`addDays: يوم واحد حول ${d}`, [addDays(d, 1) > d, addDays(addDays(d, 1), -1)], [true, d]);
}
eq("addDays: 30 يومًا ثم عودة", addDays(addDays("2026-03-01", 30), -30), "2026-03-01");
eq("weekdayOf: 2026-12-09 أربعاء", weekdayOf("2026-12-09"), 3);
eq("toMinutes", toMinutes("23:59"), 1439);
eq("minutesToTime: منتصف الليل", minutesToTime(1440), "00:00");
eq("minutesToTime: سالب", minutesToTime(-30), "23:30");

// ── itemInterval ──
const it = (startTime: string, endTime: string, endsNextDay = false) => ({ startTime, endTime, endsNextDay }) as any;
eq("itemInterval: عادي", itemInterval(it("10:00", "10:30")), [600, 630]);
eq("itemInterval: ينتهي غدًا", itemInterval(it("20:00", "08:00", true)), [1200, 1440]);
eq("itemInterval: نهاية قبل البداية بلا endsNextDay", itemInterval(it("10:00", "09:00")), [600, 601]);
eq("itemInterval: نهاية = بداية", itemInterval(it("10:00", "10:00")), [600, 601]);

// ── findClashes: المواعيد ──
{
  const inp = input([], [appt("a1", "p1", "2026-12-10", "10:00", 30)]);
  eq("تقاطع جزئي", keys(findClashes("2026-12-10", "10:15", 30, inp)), ["a:a1"]);
  eq("تلاصق (ينتهي حين يبدأ الآخر) ليس تعارضًا", findClashes("2026-12-10", "10:30", 30, inp).length, 0);
  eq("تلاصق من الجهة الأخرى", findClashes("2026-12-10", "09:30", 30, inp).length, 0);
  eq("يوم آخر لا تعارض", findClashes("2026-12-11", "10:00", 30, inp).length, 0);
  eq("تجاهل الموعد نفسه عند التعديل", findClashes("2026-12-10", "10:00", 30, inp, { appointmentId: "a1" }).length, 0);
  eq("مدة صفر تُعامَل دقيقة", keys(findClashes("2026-12-10", "10:10", 0, inp)), ["a:a1"]);
}
{
  const inp = input([], [
    appt("c", "p1", "2026-12-10", "10:00", 30, { status: "cancelled" }),
    appt("pp", "p1", "2026-12-10", "10:00", 30, { status: "postponed" }),
    appt("ns", "p1", "2026-12-10", "10:00", 30, { status: "no_show" }),
  ]);
  eq("الملغى والمؤجل ولم يحضر لا تعارض", findClashes("2026-12-10", "10:00", 30, inp).length, 0);
}

// ── findClashes: منتصف الليل ──
{
  const inp = input([ev("e1", "2026-12-11", "00:00", "00:30")], []);
  eq("موعد يعبر منتصف الليل يصطدم بحدث الغد", keys(findClashes("2026-12-10", "23:30", 60, inp)), ["e:e1:2026-12-11"]);
  eq("موعد ينتهي عند منتصف الليل تمامًا لا يصطدم", findClashes("2026-12-10", "23:00", 60, inp).length, 0);
  eq("التعارض يحمل تاريخ يومه", findClashes("2026-12-10", "23:30", 60, inp).map((c) => c.date), ["2026-12-11"]);
}

// ── المناوبات الممتدة ──
{
  const night = ev("n", "2026-12-10", "20:00", "08:00", { endsNextDay: true });
  const inp = input([night], []);
  eq("مناوبة ليلية: نفس المساء", keys(findClashes("2026-12-10", "21:00", 30, inp)), ["e:n:2026-12-10"]);
  eq("مناوبة ليلية: صباح الغد (تكملة)", keys(findClashes("2026-12-11", "07:00", 30, inp)), ["e:n:2026-12-11:c"]);
  eq("مناوبة ليلية: بعد انتهائها", findClashes("2026-12-11", "08:00", 30, inp).length, 0);
  eq("مناوبة ليلية: قبل بدئها", findClashes("2026-12-10", "19:30", 30, inp).length, 0);

  const long = ev("L", "2026-12-10", "08:00", "08:00", { endsNextDay: true, extraDays: 2 }); // 48 ساعة
  const inp2 = input([long], []);
  eq("48 ساعة: اليوم الأوسط كله مشغول", keys(findClashes("2026-12-11", "15:00", 30, inp2)), ["e:L:2026-12-11:c"]);
  eq("48 ساعة: اليوم الأخير حتى النهاية", keys(findClashes("2026-12-12", "07:30", 30, inp2)), ["e:L:2026-12-12:c2"]);
  eq("48 ساعة: بعد النهاية", findClashes("2026-12-12", "08:00", 30, inp2).length, 0);
}

// ── eventDates ──
eq("eventDates: غير متكرر", eventDates(ev("x", "2026-12-10", "08:00", "09:00")), ["2026-12-10"]);
{
  // 2026-12-10 خميس (4)؛ أحد (0) وخميس (4)
  const w = ev("w", "2026-12-10", "08:00", "09:00", { repeat: "weekly", weekdays: [0, 4] });
  eq("eventDates: أسبوعي أفق 14", eventDates(w, 14), ["2026-12-10", "2026-12-13", "2026-12-17", "2026-12-20", "2026-12-24"]);
  eq("eventDates: حتى تاريخ", eventDates({ ...w, repeatUntil: "2026-12-17" }, 60), ["2026-12-10", "2026-12-13", "2026-12-17"]);
  eq("eventDates: بلا أيام", eventDates({ ...w, weekdays: [] }, 14), []);
}

// ── eventClashes ──
{
  const inp = input([], [appt("a1", "p1", "2026-12-17", "08:15", 30), appt("a2", "p1", "2026-12-18", "08:15", 30)]);
  const w = ev("w", "2026-12-10", "08:00", "09:00", { repeat: "weekly", weekdays: [4] });
  eq("حدث أسبوعي يصطدم بموعد في تكراره الثاني فقط", keys(eventClashes(w, inp)), ["a:a1"]);
  eq("تجاهل الحدث نفسه", eventClashes(w, input([w], []), "w").length, 0);
  eq("حدث آخر يصطدم", keys(eventClashes(ev("n", "2026-12-10", "08:30", "09:30"), input([w], []))), ["e:w:2026-12-10"]);
}
{
  const inp = input([], [appt("a1", "p1", "2026-12-12", "05:00", 30), appt("a2", "p1", "2026-12-12", "09:00", 30), appt("a3", "p1", "2026-12-11", "12:00", 30)]);
  const long = ev("L", "2026-12-10", "08:00", "08:00", { endsNextDay: true, extraDays: 2 });
  eq("حدث 48 ساعة: اليوم الأوسط والأخير فقط حتى النهاية", keys(eventClashes(long, inp)).sort(), ["a:a1", "a:a3"]);
}
{
  // نفس العنصر لا يتكرر في النتيجة حين يظهر من يومين
  const other = ev("o", "2026-12-10", "20:00", "08:00", { endsNextDay: true });
  const night = ev("n", "2026-12-10", "22:00", "06:00", { endsNextDay: true });
  const keysOut = keys(eventClashes(night, input([other], [])));
  eq("إزالة التكرار", keysOut.length, new Set(keysOut).size);
  eq("يشمل التكملة", keysOut.includes("e:o:2026-12-11:c"), true);
}

// ── summarizeClashes ──
{
  const inp = input([], [1, 2, 3, 4, 5].map((n) => appt(`a${n}`, "p1", "2026-12-10", "10:00", 30)));
  const list = findClashes("2026-12-10", "10:00", 30, inp);
  const s = summarizeClashes(list, 3).split("\n");
  eq("summarize: ثلاثة أسطر وتذييل", [s.length, s[3]], [4, "• و2 أخرى"]);
  eq("summarize: بلا تذييل إن كفى الحد", summarizeClashes(list, 5).split("\n").length, 5);
}

// ── doubleBookings ──
{
  const list = [
    appt("a", "p1", "2026-12-10", "10:00", 60),
    appt("b", "p2", "2026-12-10", "10:30", 30),
    appt("c", "p1", "2026-12-10", "10:15", 15), // نفس المريض: ليس حجزًا مزدوجًا
    appt("d", "p2", "2026-12-10", "11:00", 30), // يلتصق بنهاية a ولا يتقاطع
    appt("e", "p2", "2026-12-10", "10:00", 60, { status: "cancelled" }),
    appt("f", "p2", "2026-12-10", "10:00", 60, { status: "no_show" }),
    appt("g", "p2", "2026-12-30", "10:00", 60), // خارج النافذة
  ];
  const r = doubleBookings(list, "2026-12-10", 14);
  eq("حجز مزدوج: a/b فقط (c لنفس مريض a، و c يلتصق بـ b)", r.map((x) => `${x.a.id}${x.b.id}`), ["ab"]);
  eq("الأفق يستثني ما بعده", doubleBookings(list, "2026-12-10", 30).some((x) => x.date === "2026-12-30"), false);
  eq("نافذة تبدأ بعد الموعد", doubleBookings(list, "2026-12-11", 14), []);
}

if (failed) {
  console.error(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات التعارضات نجحت");
