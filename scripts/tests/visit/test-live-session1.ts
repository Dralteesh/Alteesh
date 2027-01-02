/**
 * «الجلسة الجارية» — الدفعة 1 (الهيكل): npx --yes tsx scripts/tests/visit/test-live-session1.ts
 * منطق نقي (lib/visit/liveSession.ts) + حراس ربط الواجهة (لا مكوّنات تُشغَّل هنا).
 */
import { readFileSync } from "node:fs";
import { LIVE_CARDS, canOpenLive, liveCardsFor, liveItemLabels, liveNoteChanged, liveNoteValue } from "../../../src/lib/visit/liveSession";
import { VISIT_NOTE_MAX } from "../../../src/lib/visit/visitPlan";
import type { Appointment, TreatmentPlan } from "../../../src/types";

let fails = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) console.log("✓", name);
  else {
    console.error("✗", name);
    fails++;
  }
};
const read = (p: string) => readFileSync(p, "utf8");

// ───── الأهلية: على الكرسي فقط
const base = { status: "arrived", startedAt: 1, visitDone: false } as const;
ok("تُفتح لمن على الكرسي (وصل + بدأ)", canOpenLive({ ...base }));
ok("لا تُفتح قبل البدء", !canOpenLive({ status: "arrived", startedAt: undefined, visitDone: false }));
ok("لا تُفتح بعد انتهاء الزيارة", !canOpenLive({ ...base, visitDone: true }));
ok("لا تُفتح لموعد لم يصل", !canOpenLive({ status: "scheduled", startedAt: 1, visitDone: false }));
ok("لا تُفتح بلا موعد", !canOpenLive(undefined));

// ───── الملاحظة
ok("القصّ والتنظيف", liveNoteValue("  حشو مؤقت  ") === "حشو مؤقت");
ok("الفارغ ← undefined", liveNoteValue("   ") === undefined);
ok("حدّ الطول = حدّ ملاحظة الزيارة", (liveNoteValue("ا".repeat(VISIT_NOTE_MAX + 50)) ?? "").length === VISIT_NOTE_MAX);
ok("لا حفظ بلا تغيير (فراغات فقط)", !liveNoteChanged("  نص ", "نص"));
ok("لا حفظ لفارغ مقابل غير محفوظ", !liveNoteChanged("", undefined) && !liveNoteChanged("  ", ""));
ok("تغيير حقيقي ← حفظ", liveNoteChanged("جديد", "قديم") && liveNoteChanged("جديد", undefined));
ok("مسح الملاحظة المحفوظة يُعدّ تغييرًا", liveNoteChanged("", "قديم"));

// ───── البطاقات
const sample = { id: "x", patientId: "a", procedure: "حشو عصب", teeth: ["16"], extra: undefined } as unknown as Appointment;
ok("بطاقة الملاحظات تظهر لكل موعد", liveCardsFor({ appt: sample, canPhotos: false, canStock: false, hasSupplies: false }).some((c) => c.key === "notes"));
ok("مفاتيح البطاقات فريدة", new Set(LIVE_CARDS.map((c) => c.key)).size === LIVE_CARDS.length);

// ───── بنود اليوم
const plans = [
  { id: "p1", patientId: "a", items: [
    { id: "i1", procedure: "حشو", tooth: "16", done: false },
    { id: "i2", procedure: "تنظيف", done: false },
    { id: "i3", procedure: "قلع", done: true },
  ] },
  { id: "p2", patientId: "b", items: [{ id: "i9", procedure: "تاج", done: false }] },
] as unknown as TreatmentPlan[];
const labels = liveItemLabels({ patientId: "a", planItemIds: ["i1", "i2", "i3", "i9"] }, plans);
ok("بنود الموعد المفتوحة فقط وبمريضه فقط", labels.length === 2 && labels.some((l) => l.startsWith("حشو")) && labels.some((l) => l === "تنظيف"));
ok("بلا بنود مرتبطة ← فارغ", liveItemLabels({ patientId: "a", planItemIds: undefined }, plans).length === 0);

// ───── ربط الواجهة
const sheet = read("src/components/clinic/live/LiveSessionSheet.tsx");
const flow = read("src/components/clinic/today/TodayFlow.tsx");
const chair = read("src/components/clinic/today/ChairNow.tsx");
const visit = read("src/components/clinic/visit/VisitSheet.tsx");
const types = read("src/types/index.ts");
ok("الحقل liveNote في نوع الموعد", /liveNote\?: string;/.test(types));
ok("الورقة تحفظ في الموعد بحقل liveNote", /updateAppt\(apptId, \{ liveNote:/.test(sheet));
ok("الورقة تحفظ فورًا عند الإغلاق والإنهاء", /const flush =/.test(sheet) && /flush\(\);\s*onClose\(\)/.test(sheet) && /flush\(\);\s*onFinish/.test(sheet));
ok("الورقة لا تُفتح إلا لمن على الكرسي", /canOpenLive\(appt\)/.test(sheet));
ok("بطاقات الورقة من السجل liveCardsFor", /liveCardsFor\(ctx\)/.test(sheet));
ok("«بدء الزيارة» يفتح الورقة", /if \(live\) setLiveFor\(id\)/.test(flow));
ok("شاشة الموافقات لا تُفتح فوق الورقة (go(false))", /go\(false\);\s*router\.push/.test(flow));
ok("«على الكرسي الآن» فيه زر «الجلسة»", /onSession=\{setLiveFor\}/.test(flow) && /label="الجلسة"/.test(chair));
ok("إنهاء الزيارة من الورقة يغلقها قبل فتح ورقة الإنهاء", /setLiveFor\(null\);[\s\S]{0,160}setTimeout\(\(\) => finish\(id\), 250\)/.test(flow));
ok("ورقة «إنهاء الزيارة» تُملأ من ملاحظة الجلسة", /setNote\(appt\?\.liveNote \?\? ""\)/.test(visit));

if (fails) {
  console.error(`\n${fails} فحصًا فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
