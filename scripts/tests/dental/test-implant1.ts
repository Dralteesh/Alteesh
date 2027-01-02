/**
 * دفعة implant1 (البند 7): خط الزرع الزمني (ج1) وسجل الزرعات (ج2).
 * تشغيل: npx --yes tsx scripts/tests/dental/test-implant1.ts
 */
import { readFileSync } from "node:fs";
import { implantRecords, implantStageOf, implantSurgeryDate, implantTimeline, recordLine } from "../../../src/lib/dental/implantRecord";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import type { Appointment } from "../../../src/types";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

let n = 0;
const ap = (o: Partial<Appointment> & { date: string; procedure: string }): Appointment =>
  ({ id: `a${++n}`, patientId: "p1", startTime: "10:00", durationMin: 45, status: "done", createdAt: 0, ...o }) as Appointment;

const surgery = ap({ date: "2026-01-10", procedure: "زرع - جراحة", teeth: ["36"], extra: { implant: { stage: "جراحة", system: "نظام س", size: "4.1×10", lot: "L123" } } });
const auto = ap({ date: "2026-01-17", procedure: "متابعة زرع — أسبوع", status: "scheduled", notes: "[auto:implant:2026-01-10]+7" });

eq("مرحلة من الإعدادات ومن الاسم", [implantStageOf(surgery), implantStageOf(ap({ date: "2026-04-10", procedure: "زرع - طبعة" })), implantStageOf(ap({ date: "2026-04-10", procedure: "حشو" }))], ["جراحة", "طبعة", undefined]);
eq("المتابعة التلقائية لا تُعدّ مرحلة", implantStageOf(auto), undefined);
eq("تاريخ الجراحة من المواعيد ثم من البديل", [implantSurgeryDate([surgery], "p1"), implantSurgeryDate([], "p1", "2025-12-01"), implantSurgeryDate([], "p1")], ["2026-01-10", "2025-12-01", undefined]);
eq("بلا جراحة ← لا خط زمني", implantTimeline([], "p1", "2026-02-01"), undefined);

// خط زمني: بعد الجراحة بشهر
const t1 = implantTimeline([surgery, auto], "p1", "2026-02-10")!;
eq("المراحل الست بالترتيب", t1.steps.map((s) => s.stage), ["جراحة", "كشف اندماج", "طبعة", "تركيب دعامة", "تركيب تاج", "متابعة"]);
eq("كشف الاندماج متوقع بعد 90 يومًا وهو القادم", [t1.steps[1].date, t1.steps[1].state, t1.steps[1].expected], ["2026-04-10", "next", true]);
eq("التواريخ المتوقعة تتسلسل (+7 +14 +14 +30)", t1.steps.slice(2).map((s) => s.date), ["2026-04-17", "2026-05-01", "2026-05-15", "2026-06-14"]);
eq("الالتحام: المتبقي 59 يومًا", t1.waiting, { daysLeft: 59, until: "2026-04-10" });

// مرحلة منتهية ومحجوزة
const exposed = ap({ date: "2026-04-12", procedure: "زرع - كشف اندماج" });
const impBooked = ap({ date: "2026-04-25", procedure: "زرع - طبعة", status: "scheduled" });
const t2 = implantTimeline([surgery, exposed, impBooked], "p1", "2026-04-20")!;
eq("كشف منتهٍ وطبعة محجوزة والدعامة القادمة", t2.steps.slice(1, 4).map((s) => [s.stage, s.state]), [["كشف اندماج", "done"], ["طبعة", "booked"], ["تركيب دعامة", "later"]]);
eq("المتوقع بعد المحجوز يُبنى على تاريخه", t2.steps[3].date, "2026-05-09");
eq("لا انتظار التحام بعد الكشف", t2.waiting, undefined);

// تأخر
const t3 = implantTimeline([surgery], "p1", "2026-05-01")!;
ok("كشف الاندماج متأخر", t3.steps[1].overdue && t3.steps[1].state === "next" && !t3.steps[2].overdue);
ok("الالتحام منتهٍ (متبقٍ ≤ 0)", !!t3.waiting && t3.waiting.daysLeft <= 0);

// مريض آخر وجراحة أحدث
const other = ap({ date: "2026-03-01", procedure: "زرع - جراحة", patientId: "p2" });
const second = ap({ date: "2026-06-01", procedure: "زرع - جراحة", teeth: ["46"], extra: { implant: { stage: "جراحة", system: "نظام ص" } } });
eq("لا يختلط مريضان", implantSurgeryDate([surgery, other], "p1"), "2026-01-10");
const recs = implantRecords([surgery, second, other, exposed], "p1");
eq("سجل الزرعات الأحدث أولًا ولمريض واحد", recs.map((r) => r.date), ["2026-06-01", "2026-01-10"]);
eq("سطر الزرعة", [recordLine(recs[1]), recordLine(recs[0])], ["سن 36 • نظام س • 4.1×10 • Lot L123", "سن 46 • نظام ص"]);
eq("موعد غير منتهٍ لا يدخل السجل", implantRecords([ap({ date: "2026-07-01", procedure: "زرع - جراحة", status: "scheduled" })], "p1"), []);

// تركيب
ok("حقل Lot في النوع والنموذج", /lot\?: string/.test(read("src/types/index.ts")) && /رقم الدفعة Lot/.test(read("src/components/clinic/appt/ApptTypeSettings.tsx")));
ok("اللوحة تعرض الخط الزمني والسجل", /implantTimeline/.test(read("src/components/clinic/patient/PatientTypePanel.tsx")) && /سجل الزرعات/.test(read("src/components/clinic/patient/PatientTypePanel.tsx")));
const g = GUIDE_ITEMS.find((i) => i.id === "implant-timeline");
ok("بند الدليل since=18", !!g && g.since === 18);
ok("ضمن test الشامل", /test-implant1\.ts/.test(read("package.json")));
console.log(fail ? `\n${fail} فحصًا فشل` : "\nنجحت كل الفحوص");
process.exit(fail ? 1 : 0);
