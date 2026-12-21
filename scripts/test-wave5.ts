// الموجة 5 (E2 E3 E4 E5 E7 E8 G6): ما يمكن إثباته بالكود. التجارب على الأجهزة في docs/DEVICE-RELIABILITY-AR.md
// npx --yes tsx scripts/test-wave5.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eventClashes, findClashes } from "../src/lib/conflicts";
import { agendaFor, occursOn, type AgendaInput } from "../src/lib/agenda";
import { buildSeries, cycleDates, eventHours, listSeries, monthDates, skipExisting, weekdayDates } from "../src/lib/shiftPatterns";
import type { Appointment, PlannerEvent } from "../src/types";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const root = join(__dirname, "..");
const rd = (f: string) => readFileSync(join(root, f), "utf8");

const ev = (o: Partial<PlannerEvent>): PlannerEvent => ({ id: "e", type: "hospital" as never, title: "دوام", date: "2026-12-21", startTime: "08:00", endTime: "14:00", endsNextDay: false, repeat: "none", reminderMinutes: 30, alarmMinutes: null, createdAt: 0, ...o });
const ap = (o: Partial<Appointment>): Appointment => ({ id: "a", patientId: "p", date: "2026-12-21", startTime: "09:00", durationMin: 30, procedure: "حشوة", status: "scheduled" as never, createdAt: 0, ...o });
const input = (events: PlannerEvent[], appointments: Appointment[] = []): AgendaInput => ({ events, appointments, patients: [{ id: "p", name: "سلمى" } as never] });

// ───────── E5: الدوامات ─────────
ok("E5: كل 4 أيام لعدد محدد", cycleDates("2026-12-21", 4, 3).join() === "2026-12-21,2026-12-25,2026-12-29");
ok("E5: المدخلات الشاذة لا تكسر (خطوة 0، عدد سالب، عدد ضخم)", cycleDates("2026-12-21", 0, 2).length === 2 && cycleDates("2026-12-21", 3, -5).length === 0 && cycleDates("2026-12-21", 1, 9999).length === 120);
ok("E5: ديسمبر 31 يومًا وفبراير 2028 كبيسة", monthDates(2026, 11).length === 31 && monthDates(2028, 1).length === 29);
ok("E5: السبت والأحد في أسبوعين = 4 أيام", weekdayDates("2026-12-19", "2026-12-27", [6, 0]).join() === "2026-12-19,2026-12-20,2026-12-26,2026-12-27");
const tpl = { type: "hospital" as never, title: "دوام", startTime: "08:00", endTime: "14:00", endsNextDay: false, reminderMinutes: 30, alarmMinutes: null };
const series = buildSeries(["2026-12-23", "2026-12-21", "2026-12-21"], tpl, "S1", 1000);
ok("E5: السلسلة مرتبة بلا تكرار وبمعرّف مشترك وكل حدث غير متكرر", series.length === 2 && series[0].date === "2026-12-21" && series.every((e) => e.seriesId === "S1" && e.repeat === "none"));
ok("E5: معرّفات الأحداث فريدة", new Set(series.map((e) => e.id)).size === series.length);
const sk = skipExisting(["2026-12-21", "2026-12-22"], series, tpl);
ok("E5: إعادة التوليد لا تكرّر الموجود", sk.skipped.join() === "2026-12-21" && sk.fresh.join() === "2026-12-22");
ok("E5: قائمة السلاسل بعدد وأول وآخر", (() => { const l = listSeries(series); return l.length === 1 && l[0].count === 2 && l[0].first === "2026-12-21" && l[0].last === "2026-12-23"; })());
ok("E5: ساعات دوام 8–14 = 6 ومناوبة ليلية 20–8 = 12 و24 ساعة = 24", eventHours({ startTime: "08:00", endTime: "14:00", endsNextDay: false }) === 6 && eventHours({ startTime: "20:00", endTime: "08:00", endsNextDay: true }) === 12 && eventHours({ startTime: "08:00", endTime: "08:00", endsNextDay: true }) === 24);
ok("E5: مناوبة 48 ساعة (extraDays=2)", eventHours({ startTime: "08:00", endTime: "08:00", endsNextDay: true, extraDays: 2 }) === 48);
// التعارض مع موعد عيادة
const day = input([ev({})], [ap({ startTime: "09:00" })]);
ok("E5: موعد عيادة داخل الدوام = تعارض", findClashes("2026-12-21", "09:00", 30, day, { appointmentId: "a" }).some((c) => c.item.source === "event"));
ok("E5: موعد بعد انتهاء الدوام بلا تعارض", findClashes("2026-12-21", "14:00", 30, input([ev({})])).length === 0);
ok("E5: موعد يلامس بداية الدوام بلا تعارض (نهاية = بداية)", findClashes("2026-12-21", "07:30", 30, input([ev({})])).length === 0);
const night = ev({ id: "n", startTime: "20:00", endTime: "08:00", endsNextDay: true });
ok("E5: موعد 7:00 صباح اليوم التالي يتعارض مع مناوبة ليلية", findClashes("2026-12-22", "07:00", 30, input([night])).length === 1);
ok("E5: دوام متكرر جديد يتعارض مع موعد قائم", eventClashes({ ...ev({ date: "2026-12-14", repeat: "weekly", weekdays: [1] }) }, input([], [ap({ date: "2026-12-21", startTime: "10:00" })])).length === 1);
ok("E5: تعديل الحدث لا يتعارض مع نفسه", eventClashes(ev({ id: "x" }), input([ev({ id: "x" })]), "x").length === 0);
ok("E5: موعد ملغى/لم يحضر لا يسبب تعارضًا", findClashes("2026-12-21", "09:00", 30, input([], [ap({ status: "no_show" as never })])).length === 0);

// ───────── E8: التقويم والمهام ─────────
const wk = ev({ id: "w", date: "2026-12-14", repeat: "weekly", weekdays: [1, 3], repeatUntil: "2026-12-30" });
ok("E8: التكرار الأسبوعي: الاثنين 21 والأربعاء 23 نعم، الثلاثاء 22 لا", occursOn(wk, "2026-12-21") && occursOn(wk, "2026-12-23") && !occursOn(wk, "2026-12-22"));
ok("E8: قبل البداية وبعد repeatUntil لا يظهر", !occursOn(wk, "2026-12-07") && !occursOn(wk, "2027-01-04"));
ok("E8: الجدول يجمع الدوام والموعد مرتبَين بالوقت", (() => { const a = agendaFor("2026-12-21", input([ev({ id: "w2" })], [ap({ startTime: "07:00" })])); return a.length === 2 && a[0].source === "appointment" && a[1].source === "event"; })());
ok("E8: الموعد الملغى والمؤجل لا يظهران", agendaFor("2026-12-21", input([], [ap({ status: "cancelled" as never }), ap({ id: "b", status: "postponed" as never })])).length === 0);
ok("E8: مناوبة 24 ساعة تظهر تكملتها في اليوم التالي", (() => { const a = agendaFor("2026-12-22", input([ev({ id: "m", startTime: "08:00", endTime: "08:00", endsNextDay: true })])); return a.length === 1 && a[0].continuation === true && a[0].startTime === "00:00"; })());
ok("E8: مناوبة 48 ساعة: تكملتان", agendaFor("2026-12-23", input([ev({ id: "m", startTime: "08:00", endTime: "08:00", endsNextDay: true, extraDays: 2 })])).length === 1 && agendaFor("2026-12-22", input([ev({ id: "m", startTime: "08:00", endTime: "08:00", endsNextDay: true, extraDays: 2 })])).length === 1);
ok("E8: اسم المريض المجهول = «مريض»", agendaFor("2026-12-21", { events: [], appointments: [ap({ patientId: "zz" })], patients: [] })[0].title === "مريض");

// ───────── E4: القبلة (adhan والمدينة مستبدلتان لغياب الحزم) ─────────
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require("module");
const origLoad = Module._load;
const KAABA = { lat: 21.4225, lng: 39.8262 };
const greatCircle = (lat: number, lng: number) => {
  const r = Math.PI / 180, dl = (KAABA.lng - lng) * r;
  const y = Math.sin(dl) * Math.cos(KAABA.lat * r);
  const x = Math.cos(lat * r) * Math.sin(KAABA.lat * r) - Math.sin(lat * r) * Math.cos(KAABA.lat * r) * Math.cos(dl);
  return ((Math.atan2(y, x) / r) + 360) % 360;
};
Module._load = function (req: string, ...rest: unknown[]) {
  if (req === "adhan") return { Coordinates: class { constructor(public latitude: number, public longitude: number) {} }, Qibla: (c: { latitude: number; longitude: number }) => greatCircle(c.latitude, c.longitude) };
  if (req === "@/lib/prayer") return { CITY: { lat: 33.5138, lng: 36.2765 } };
  return origLoad.call(this, req, ...rest);
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { angleDiff, qiblaBearing, tiltCompensatedHeading } = require("../src/lib/qibla");
Module._load = origLoad;
const near = (a: number, b: number, t = 0.5) => Math.abs(a - b) <= t;
ok("E4: قبلة دمشق نحو الجنوب الشرقي (150°–165°)", qiblaBearing() > 150 && qiblaBearing() < 165);
ok("E4: قبلة القاهرة ~136° ولندن ~119° (مرجع معروف)", near(qiblaBearing(30.0444, 31.2357), 136.1, 1) && near(qiblaBearing(51.5072, -0.1276), 118.99, 1));
ok("E4: angleDiff أقصر اتجاه (350→10 = +20، 10→350 = −20، 180 = ±180)", near(angleDiff(10, 350), 20, 0.001) && near(angleDiff(350, 10), -20, 0.001) && Math.abs(angleDiff(0, 180)) === 180);
ok("E4: الهاتف أفقي وأعلاه نحو الشمال = 0°", near(tiltCompensatedHeading({ x: 0, y: 30, z: -40 }, { x: 0, y: 0, z: 9.81 })!, 0, 0.01));
ok("E4: الهاتف أفقي وأعلاه نحو الشرق = 90°", near(tiltCompensatedHeading({ x: -30, y: 0, z: -40 }, { x: 0, y: 0, z: 9.81 })!, 90, 0.01));
ok("E4: قراءات غير صالحة = null (تسارع صفر / مغنطيس موازٍ للجاذبية)", tiltCompensatedHeading({ x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 }) === null && tiltCompensatedHeading({ x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 9.81 }) === null);

// ───────── E2/E3: حرّاس الجدولة (التجربة الفعلية على الجهاز) ─────────
const sync = rd("src/components/AppSync.tsx");
ok("E3: إعادة الجدولة عند عودة التطبيق للواجهة (يغطي تغيير المنطقة الزمنية)", /AppState\.addEventListener\("change", \(s\) => \{\s*if \(s === "active"\) run\(\)/.test(sync));
ok("E3: تعديل موعد/حدث/مهمة/منبّه يعيد الجدولة (تبعيات run)", ["agenda", "tasks", "settings", "alarms"].every((d) => new RegExp(`\\[agenda, tasks, settings, alarms`).test(sync) && sync.includes(d)));
ok("E3: التزامن يُلغي المُدار ثم يجدول (لا تكرار) ويحترم الميزانية", rd("src/lib/notifications/sync.ts").indexOf("cancelManaged(MANAGED_PREFIXES)") < rd("src/lib/notifications/sync.ts").indexOf("scheduleAll(applyBudget"));
ok("E3: لا جدولة بلا إذن", rd("src/lib/notifications/sync.ts").includes("if (!granted) return;"));
const al = rd("src/lib/alarm.ts");
ok("E2: المنبّه يلغي القديم (بادئة dp:) ثم يجدول القادم", al.indexOf("mod.cancelAlarm(a.id)") > 0 && al.indexOf("mod.cancelAlarm(a.id)") < al.indexOf("mod.scheduleAlarm({\n        id: w.id"));
ok("E2: المكتبة توثّق إعادة الجدولة بعد إعادة تشغيل الهاتف", al.includes("بعد إعادة تشغيل الهاتف"));
ok("E2: لا منبّه في الماضي (at <= now يُتجاوز)", (al.match(/at\.getTime\(\) <= now\) continue/g) ?? []).length >= 2);
ok("E2: حارس البطارية موجود ويُحمَّل", rd("src/components/BatteryGuard.tsx").includes("nextAlarmFire") && /BatteryGuard/.test(rd("src/app/_layout.tsx")));

// ───────── E7: الطقس ─────────
const wd = rd("src/components/weather/DetailsPage.tsx");
const routes = [...wd.matchAll(/pathname: "(\/[\w-]+)"|router\.push\("(\/[\w-]+)"\)/g)].map((m) => m[1] ?? m[2]);
ok("E7: صف الاختصارات السفلي غير فارغ ومساراته موجودة", routes.length >= 1 && routes.every((r) => { try { readFileSync(join(root, "src/app", `${r.slice(1)}.tsx`)); return true; } catch { return false; } }));
ok("E7: لا حاوية Glass فارغة في آخر الشاشة", !/<Glass[^>]*>\s*<\/Glass>/.test(wd) && !/<View[^>]*>\s*<\/View>/.test(wd));

// ───────── G6: ويندوز ─────────
const wf = rd(".github/workflows/build-windows.yml");
ok("G6: البناء يصدّر الويب ثم يبني المثبّت ويتحقق من وجوده", wf.includes("expo export --platform web") && wf.includes("npm run dist") && wf.includes("Planner-Setup.exe"));
ok("G6: بناء ويندوز لا يعمل إلا عند تغيّر desktop أو يدويًا (لا يبطئ الأندرويد)", wf.includes("workflow_dispatch") && wf.includes('"desktop/**"'));
ok("G6: دليل التجربة موجود ويذكر Ctrl+K", rd("docs/DEVICE-RELIABILITY-AR.md").includes("Ctrl+K"));
process.exit(failed ? 1 : 0);
