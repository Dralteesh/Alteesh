/**
 * دفعة endo2 (هـ2 وهـ3 وهـ4): قياسات الأقنية لكل سن، تنبيه عصب لم يكتمل، اقتراح التاج بعد الحشو النهائي.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-endo2.ts
 */
import { readFileSync } from "node:fs";
import { CANAL_NAMES, canalsText, cleanLen, measuredTeeth, normalizeCanals, setToothCanals, suggestCanalsText, toothCanalsLine } from "../../../src/lib/dental/endoCanals";
import { CROWN_PREP_PROCEDURE, ENDO_STALL_DAYS, crownSuggestion, endoStalled } from "../../../src/lib/patients/patientType";
import { nextStep } from "../../../src/lib/patients/nextStep";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");
const T = "2026-12-19";
const ses = (procedure: string, date: string, o: Record<string, unknown> = {}) => ({ id: procedure + date, patientId: "p", date, procedure, cost: 0, ...o }) as any;
const appt = (o: Record<string, unknown> = {}) => ({ id: "a", patientId: "p", date: "2026-12-25", startTime: "10:00", durationMin: 30, procedure: "x", status: "scheduled", createdAt: 1, ...o }) as any;
const lab = (o: Record<string, unknown> = {}) => ({ id: "l", patientId: "p", work: "تاج", sentOn: "2026-12-10", status: "sent", paid: false, createdAt: 1, ...o }) as any;

// ───── هـ2: قياسات الأقنية
eq("طول بنقطة", cleanLen("20.5"), "20.5");
eq("طول بأرقام عربية", cleanLen("٢٠٫٥"), "20.5");
eq("حروف ومسافات تُحذف (مم)", cleanLen(" 19 مم"), "19");
eq("نقطتان: تُدمج الثانية", cleanLen("1.2.3"), "1.23");
eq("فارغ أو بلا رقم", [cleanLen(""), cleanLen("abc"), cleanLen(undefined)], [undefined, undefined, undefined]);
eq("فاصلة عشرية لاتينية", cleanLen("20,5"), "20.5");
eq("أصفار بادئة", cleanLen("007"), "7");
eq("تنظيف القنوات: حذف الفارغ وتقليم الاسم", normalizeCanals([{ name: " MB ", wl: "20,5" }, { name: "" }, { name: "", wl: "18" }]), [{ name: "MB", wl: "20.5" }, { name: "قناة", wl: "18" }]);
const canals = [{ name: "MB", wl: "20.5", file: "K25" }, { name: "DB", wl: "19" }];
const m1 = setToothCanals(undefined, "36", canals, T);
eq("حفظ سنّ جديد", m1, { "36": { canals, on: T } });
const m2 = setToothCanals(m1, "46", [{ name: "P", wl: "21" }], "2026-12-20");
eq("إضافة سنّ ثانٍ دون المساس بالأول", [Object.keys(m2!).sort(), m2!["36"].canals.length], [["36", "46"], 2]);
eq("الأصل لا يتغيّر (نقاء)", Object.keys(m1!), ["36"]);
eq("قائمة فارغة تحذف السنّ فقط", Object.keys(setToothCanals(m2, "36", [], T)!), ["46"]);
eq("حذف آخر سنّ يرجع undefined", setToothCanals(m1, "36", [], T), undefined);
eq("نص القنوات", canalsText(canals), "MB 20.5 مم (K25)، DB 19 مم");
eq("سطر السنّ", toothCanalsLine("36", m1!["36"]), "36: MB 20.5 مم (K25)، DB 19 مم");
eq("اقتراح للسن المختار", suggestCanalsText(m2, ["36"]), "36: MB 20.5 مم (K25)، DB 19 مم");
eq("اقتراح لسنّين", suggestCanalsText(m2, ["46", "36"]), "46: P 21 مم • 36: MB 20.5 مم (K25)، DB 19 مم");
eq("لا اقتراح لسنّ بلا قياس أو بلا خريطة", [suggestCanalsText(m2, ["11"]), suggestCanalsText(undefined, ["36"])], [null, null]);
eq("الأسنان المقيسة مرتّبة رقميًا", measuredTeeth({ "46": m2!["46"], "36": m2!["36"], "8": { canals: [], on: T } }), ["36", "46"]);
ok("أزرار الأسماء غير مكررة", new Set(CANAL_NAMES).size === CANAL_NAMES.length);

// ───── هـ3: عصب لم يكتمل
eq("المدة الافتراضية أسبوعان", ENDO_STALL_DAYS, 14);
const temp = [ses("فتح وتحضير (عصب)", "2026-12-01"), ses("حشو مؤقت (عصب)", "2026-12-05")];
eq("14 يومًا بالضبط: متوقف", endoStalled([ses("حشو مؤقت (عصب)", "2026-12-05")], [], "p", "2026-12-19"), { days: 14, last: "2026-12-05", step: "حشو مؤقت" });
eq("13 يومًا: لا", endoStalled([ses("حشو مؤقت (عصب)", "2026-12-06")], [], "p", T), null);
eq("آخر خطوة تُؤخذ من الأعلى منجزًا", endoStalled(temp, [], "p", T)?.step, "حشو مؤقت");
eq("جلسة عصب عامة بلا خطوة: step null", endoStalled([ses("معالجة لبية", "2026-11-01")], [], "p", T), { days: 48, last: "2026-11-01", step: null });
eq("بعد الحشو النهائي: لا", endoStalled([...temp, ses("حشو نهائي (عصب)", "2026-12-06")], [], "p", T), null);
eq("بلا جلسات عصب: لا", endoStalled([ses("تنظيف أسنان", "2026-10-01")], [], "p", T), null);
eq("موعد عصب قادم: لا", endoStalled(temp, [appt({ procedure: "معالجة لبية" })], "p", T), null);
eq("موعد عصب بإعدادات النمط فقط: لا", endoStalled(temp, [appt({ extra: { endo: { stage: "متابعة" } } })], "p", T), null);
eq("موعد قادم لغير العصب: لا يمنع", endoStalled(temp, [appt({ procedure: "تنظيف" })], "p", T)?.days, 14);
eq("موعد ملغى لا يمنع", endoStalled(temp, [appt({ procedure: "عصب", status: "cancelled" })], "p", T)?.days, 14);
eq("مريض آخر لا يُحتسب", endoStalled(temp.map((x) => ({ ...x, patientId: "q" })), [], "p", T), null);
const ns = (o: Record<string, unknown> = {}) => nextStep({ patientId: "p", types: ["endo"], sessions: temp, appointments: [], labOrders: [], openPlanItems: 0, today: T, ...o } as any);
eq("الخطوة التالية تذكر التوقف", ns()?.hint, "مضى 14 يومًا على آخر جلسة عصب");
eq("الخطوة التالية: عصب حديث بلا توقف (التلميح القديم)", ns({ sessions: [ses("حشو مؤقت (عصب)", "2026-12-15")] })?.hint, "1 جلسة، الحشو النهائي لم يُسجَّل");

// ───── هـ4: اقتراح التاج
const fin = (o: Record<string, unknown> = {}) => ses("حشو نهائي (عصب)", "2026-12-10", { tooth: "36", ...o });
const cs = (o: Record<string, unknown> = {}) => crownSuggestion({ sessions: [fin()], appointments: [], labOrders: [], patientId: "p", today: T, ...o } as any);
eq("حشو نهائي بلا تاج: يُقترح مع السنّ", cs(), { date: "2026-12-10", tooth: "36" });
eq("بلا سنّ في الجلسة: بلا tooth", cs({ sessions: [fin({ tooth: undefined })] }), { date: "2026-12-10" });
eq("طلب مخبر للسن بعده: لا", cs({ labOrders: [lab({ tooth: "36" })] }), null);
eq("طلب مخبر لسنّ آخر: يبقى الاقتراح", cs({ labOrders: [lab({ tooth: "11" })] })?.tooth, "36");
eq("طلب مخبر قبل الحشو: لا يمنع", cs({ labOrders: [lab({ sentOn: "2026-11-01" })] })?.tooth, "36");
eq("موعد تاج قادم: لا", cs({ appointments: [appt({ procedure: "تاج - تحضير وطبعة" })] }), null);
eq("موعد بإعدادات تيجان: لا", cs({ appointments: [appt({ extra: { crowns: { stage: "تجربة" } } })] }), null);
eq("موعد تاج لسنّ آخر: يبقى", cs({ appointments: [appt({ procedure: "تاج", teeth: ["11"] })] })?.tooth, "36");
eq("موعد تاج ملغى: يبقى", cs({ appointments: [appt({ procedure: "تاج", status: "cancelled" })] })?.tooth, "36");
eq("جلسة تاج بعد الحشو: لا", cs({ sessions: [fin(), ses("تاج - تحضير وطبعة", "2026-12-15", { tooth: "36" })] }), null);
eq("بعد 90 يومًا: لا", cs({ sessions: [fin({ date: "2026-09-01" })] }), null);
eq("90 يومًا بالضبط: يبقى", cs({ sessions: [fin({ date: "2026-09-20" })] })?.tooth, "36");
eq("حشو نهائي ليس عصبًا: لا", cs({ sessions: [ses("حشو نهائي", "2026-12-10")] }), null);
eq("بلا حشو نهائي: لا", cs({ sessions: [ses("حشو مؤقت (عصب)", "2026-12-10")] }), null);
eq("جلسة تاريخها بعد اليوم: لا", cs({ sessions: [fin({ date: "2026-12-25" })] }), null);
eq("اسم موعد التحضير يوافق مرحلة التاج", CROWN_PREP_PROCEDURE, "تاج - تحضير وطبعة");

// ───── حرّاس التركيب
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("اللوحة: تنبيه التوقف والاقتراح والقياسات", panel.includes("endoStalled(sessions, appointments, patientId, today)") && panel.includes("crownSuggestion(") && panel.includes("<EndoCanalsSheet") && panel.includes("احجز تحضير التاج"));
ok("اللوحة: الحجز يمرّر السنّ ومرحلة التاج", panel.includes("bookCrownPrep") && panel.includes('stage: "تحضير وطبعة"') && panel.includes("teeth: tooth"));
ok("اللوحة: الحشو النهائي يسأل عن التاج", panel.includes('nx.key === "final"') && panel.includes("هل يحتاج السنّ تاجًا؟"));
ok("الجلسة المسجّلة تحمل السنّ", panel.includes("...(lastTooth ? { tooth: lastTooth } : {})"));
ok("نموذج الموعد: اقتراح القياسات المحفوظة", read("src/components/clinic/appt/ApptTypeSettings.tsx").includes("suggestCanalsText(patient.endoCanals, teeth)"));
ok("النوع: endoCanals اختياري على المريض", /endoCanals\?: Record<string, EndoCanalRec>/.test(read("src/types/index.ts")));
ok("نافذة القياسات تحفظ عبر setToothCanals", read("src/components/clinic/teeth/EndoCanalsSheet.tsx").includes("setToothCanals(patient.endoCanals"));
ok("سجل التعارضات يعرف اسم الحقل", read("src/lib/sync/syncConflictLog.ts").includes("endoCanals"));
ok("دليل الميزات: البندان", GUIDE_ITEMS.some((i) => i.id === "endo-canals" && i.since === 15) && GUIDE_ITEMS.some((i) => i.id === "endo-followup" && i.since === 15));

console.log(fail ? `\n✗ ${fail} فشل` : "\n✓ كل الفحوص نجحت");
process.exit(fail ? 1 : 0);
