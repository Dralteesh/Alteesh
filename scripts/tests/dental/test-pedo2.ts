/**
 * دفعة pedo2 (د3 ود4 ود5): سجل تعاون الطفل، اقتراح الفلورايد عند إنهاء أي زيارة لطفل، مكافأة الطفل.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-pedo2.ts
 */
import { readFileSync } from "node:fs";
import { COOP_LEVELS, STICKERS, childVisitNumber, coopHint, coopHistory, fluorideSuggestion, isChild, lastCoop, rewardFor, setCoop } from "../../../src/lib/dental/pedoCare";
import { dayPrep } from "../../../src/lib/schedule/dayPrep";
import { typeFollowUps } from "../../../src/lib/patients/typeVisit";
import { GUIDE_ITEMS, GUIDE_VERSION } from "../../../src/lib/guide/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");
const T = "2026-12-19";
const ap = (id: string, date: string, o: Record<string, unknown> = {}) =>
  ({ id, patientId: "p", date, startTime: "10:00", durationMin: 20, procedure: "حشوة", status: "done", createdAt: 1, ...o }) as any;
const ses = (procedure: string, date: string, patientId = "p") => ({ id: procedure + date, patientId, date, procedure, cost: 0 }) as any;

// ───── د3: سجل التعاون
eq("مقياس التعاون 1–4", COOP_LEVELS.map((c) => c.v), [1, 2, 3, 4]);
const hist = [
  ap("a1", "2026-10-01", { extra: { pedo: { coop: 2 } } }),
  ap("a2", "2026-11-01", { extra: { pedo: { coop: 3 } } }),
  ap("a3", "2026-12-01", { extra: { pedo: { coop: 4 } } }),
  ap("a4", "2026-12-10", { extra: { pedo: { coop: 1 } }, status: "scheduled" }), // موعد قادم/غير منتهٍ لا يُعدّ
  ap("a5", "2026-12-05", { extra: { pedo: { coop: 9 } } }), // قيمة غير صالحة
  ap("b1", "2026-12-02", { patientId: "other", extra: { pedo: { coop: 1 } } }),
];
eq("الأحدث أولًا ويتجاهل غير المنتهي وغير الصالح وغيره من المرضى", coopHistory(hist, "p", 3), [
  { date: "2026-12-01", coop: 4 },
  { date: "2026-11-01", coop: 3 },
  { date: "2026-10-01", coop: 2 },
]);
eq("آخر تعاون", lastCoop(hist, "p"), 4);
eq("تلميح عادي", coopHint(hist, "p"), "آخر تعاون 4/4 (قبول تام)");
eq("تلميح تعاون ضعيف يضيف تهيئة", coopHint([ap("x", "2026-12-01", { extra: { pedo: { coop: 2 } } })], "p"), "آخر تعاون 2/4 (رفض) • هيّئ الجلسة بشرح بسيط وإجراء قصير");
eq("بلا سجل ← null", coopHint([ap("x", "2026-12-01")], "p"), null);
eq("حدّ السجل", coopHistory(hist, "p", 1).length, 1);

eq("setCoop يضيف دون المساس بالعمل", setCoop({ pedo: { work: "فلورايد" }, ortho: { wire: "016" } }, 3), { pedo: { work: "فلورايد", coop: 3 }, ortho: { wire: "016" } });
eq("setCoop من لا شيء", setCoop(undefined, 2), { pedo: { coop: 2 } });
eq("setCoop بقيمة غير صالحة يزيل التعاون", setCoop({ pedo: { work: "فلورايد", coop: 3 } }, undefined), { pedo: { work: "فلورايد" } });
eq("setCoop يزيل pedo إن فرغ", setCoop({ pedo: { coop: 3 } }, undefined), {});
const orig = { pedo: { work: "فلورايد" } } as any;
setCoop(orig, 4);
eq("setCoop لا يعدّل الأصل", orig, { pedo: { work: "فلورايد" } });

// ───── د4: اقتراح الفلورايد
const born = (age: number) => 2026 - age;
eq("isChild", [isChild(born(5), 2026), isChild(born(13), 2026), isChild(undefined, 2026)], [true, false, false]);
const fu = (a: any, sessions: any[], birthYear: number | undefined) => typeFollowUps({ appt: a, birthYear, appts: [a], today: T, nowYear: 2026, sessions });
eq("زيارة فلورايد: 180 يومًا من الزيارة (السلوك السابق)", fu(ap("v", T, { procedure: "فلورايد وسدّ وقائي", status: "arrived" }), [], born(8)).map((x) => [x.type, x.due]), [["pedo", "2027-06-17"]]);
const filling = fu(ap("v", T, { procedure: "حشوة لبنية", status: "arrived" }), [], born(8));
eq("زيارة حشوة لطفل تقترح الفلورايد أيضًا", filling.map((x) => [x.type, x.procedure, x.due]), [["pedo", "فلورايد وسدّ وقائي", "2027-06-17"]]);
eq("بالغ: حشوة بلا اقتراح أطفال", fu(ap("v", T, { procedure: "حشوة", status: "arrived" }), [], 1990), []);
eq("من آخر فلورايد مسجّل لا من الزيارة", fu(ap("v", T, { procedure: "حشوة", status: "arrived" }), [ses("فلورايد", "2026-10-01")], born(8)).map((x) => [x.due, x.hint]), [["2027-03-30", "بعد 6 أشهر من آخر فلورايد/سدّ"]]);
eq("متأخر ← اليوم", fu(ap("v", T, { procedure: "حشوة", status: "arrived" }), [ses("سدّ وقائي", "2026-01-01")], born(8)).map((x) => [x.due, x.hint]), [[T, "تأخّر الفلورايد/السدّ (كل 6 أشهر)"]]);
eq("جلسة فلورايد لمريض آخر لا تُحسب", fluorideSuggestion({ appt: ap("v", T, { procedure: "حشوة" }), sessions: [ses("فلورايد", "2026-10-01", "other")], today: T }), { due: "2027-06-17", hint: "بعد 6 أشهر" });
eq("لا اقتراح إن وُجد موعد فلورايد قادم", typeFollowUps({ appt: ap("v", T, { procedure: "حشوة", status: "arrived" }), birthYear: born(8), nowYear: 2026, today: T, sessions: [], appts: [ap("v", T, { procedure: "حشوة" }), ap("n", "2027-02-01", { procedure: "فلورايد", status: "scheduled" })] }), []);
eq("بلا sessions يعمل (توافق)", typeFollowUps({ appt: ap("v", T, { procedure: "فلورايد", status: "arrived" }), birthYear: born(8), nowYear: 2026, today: T, appts: [] }).length, 1);

// ───── د3: السطر قبل الموعد
const prep = (coop: number | undefined, birthYear = born(8)) =>
  dayPrep({ appt: ap("n", T, { status: "scheduled", procedure: "حشوة" }), patient: { birthYear }, labOrders: [], consents: [], hasXray: false, photosInUse: false, consentsInUse: false, today: T, nowYear: 2026, coop });
ok("سطر الاستعداد يذكر التعاون لطفل", /تعاون الطفل آخر مرة: 2\/4 \(رفض\)/.test(prep(2).line ?? ""));
ok("بلا تعاون ← لا ذكر له في السطر", !/تعاون/.test(prep(undefined).line ?? ""));
ok("بالغ لا يظهر عنده التعاون", !/تعاون/.test(prep(2, 1990).line ?? ""));

// ───── د5: المكافأة
eq("رقم الزيارة: السابقة المنتهية + هذه", childVisitNumber([ap("a", "2026-11-01"), ap("b", "2026-12-01"), ap("c", T, { status: "scheduled" }), ap("d", "2026-12-02", { patientId: "other" })], "p", "cur"), 3);
eq("الزيارة نفسها لا تُعدّ مرتين", childVisitNumber([ap("cur", T, { status: "arrived" })], "p", "cur"), 1);
eq("الملصق يدور", [1, 2, STICKERS.length, STICKERS.length + 1].map((n) => rewardFor({ name: "سارة", visitNo: n }).sticker), [STICKERS[0], STICKERS[1], STICKERS[STICKERS.length - 1], STICKERS[0]]);
const r1 = rewardFor({ name: "  سارة أحمد ", visitNo: 3, coop: 4 });
ok("الرسالة بالاسم الأول ورقم الملصق", r1.title === "أحسنت يا سارة!" && /رقم 3/.test(r1.text));
const r2 = rewardFor({ name: "سارة", visitNo: 2, coop: 1 });
ok("تعاون ضعيف ← رسالة تشجيع خاصة", r2.title === "بطل يا سارة!" && /أسهل/.test(r2.text));
eq("رقم غير صالح لا ينهار", rewardFor({ name: "س", visitNo: 0 }).sticker, STICKERS[0]);

// ───── دليل الميزات
const g = GUIDE_ITEMS.filter((i) => i.since === 16);
eq("ثلاثة بنود since=16", g.map((i) => i.id), ["pedo-coop", "pedo-fluoride-visit", "pedo-reward"]);
ok("GUIDE_VERSION ≥ 16", GUIDE_VERSION >= 16);
ok("البنود الجديدة بلا أسماء ملفات", g.every((i) => !/\.(ts|tsx)\b|src\//.test(JSON.stringify(i))));

// ───── التركيب
const visit = read("src/components/clinic/visit/VisitSheet.tsx");
ok("VisitSheet: اختيار التعاون وحفظه والمكافأة", /COOP_LEVELS/.test(visit) && /setCoop\(/.test(visit) && /<PedoReward/.test(visit) && /rewardFor\(/.test(visit) && /childVisitNumber\(/.test(visit));
ok("VisitSheet: المكافأة تُعرض في حالتي الورقة المخفية والظاهرة", (visit.match(/<PedoReward/g) ?? []).length === 2);
ok("لوحة النمط والنموذج وصفحة اليوم تقرأ سجل التعاون", /coopHistory/.test(read("src/components/clinic/patient/PatientTypePanel.tsx")) && /coopHint/.test(read("src/components/clinic/appt/ApptTypeSettings.tsx")) && /lastCoop/.test(read("src/components/clinic/today/TodayFlow.tsx")));
ok("نوع ApptExtra.pedo فيه coop", /coop\?: 1 \| 2 \| 3 \| 4/.test(read("src/types/index.ts")));
ok("المكافأة ضمن test الشامل", /test-pedo2\.ts/.test(read("package.json")));

console.log(fail ? `\n${fail} فحصًا فشل` : "\nنجحت كل الفحوص");
process.exit(fail ? 1 : 0);
