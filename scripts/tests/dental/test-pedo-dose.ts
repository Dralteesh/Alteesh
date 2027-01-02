/**
 * دفعة pedo-dose (د6): حاسبة الجرعة بالملغ/كغ مع العمر. الأرقام هنا أرقام اختبار حسابية لا جرعات دوائية.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-pedo-dose.ts
 */
import { readFileSync } from "node:fs";
import { ageText, calcDose, doseLine, estimateAgeMonths, monthsFrom, parseNum, weightSanity } from "../../../src/lib/dental/pedoDose";
import { PEDO_DOSE_REVIEWED, PEDO_DRUGS } from "../../../src/lib/dental/pedoDoseData";
import { byId } from "../../../src/lib/rx/rxCatalog";
import { GUIDE_ITEMS, GUIDE_VERSION } from "../../../src/lib/guide/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");
const base = { weightKg: 20, mgPerKg: 10, basis: "dose" as const, dosesPerDay: 3 };

eq("أرقام عربية وفاصلة", [parseNum("٢٠٫٥"), parseNum("12,5"), parseNum("abc"), parseNum(""), parseNum(undefined), parseNum(".")], [20.5, 12.5, undefined, undefined, undefined, undefined]);
eq("جرعة بالوزن للجرعة", [calcDose(base).singleMg, calcDose(base).dailyMg, calcDose(base).everyHours], [200, 600, 8]);
eq("جرعة يومية مقسومة", [calcDose({ ...base, basis: "day", mgPerKg: 30 }).singleMg, calcDose({ ...base, basis: "day", mgPerKg: 30 }).dailyMg], [200, 600]);
const cap = calcDose({ ...base, maxSingleMg: 150 });
ok("الحد الأعلى للجرعة يخفّض وينبّه", cap.singleMg === 150 && cap.capped && cap.rawSingleMg === 200 && cap.warnings.length === 1);
const dly = calcDose({ ...base, maxDailyMg: 500 });
ok("يتجاوز الحد اليومي ← تحذير ولا يغيّر الجرعة", dly.singleMg === 200 && dly.warnings.some((w) => /الحد الأعلى اليومي/.test(w)));
eq("الحجم بالمل من التركيز", calcDose({ ...base, mgPer5ml: 250 }).ml, 4);
eq("بلا تركيز ← لا حجم", calcDose(base).ml, undefined);
eq("نص السطر", doseLine(calcDose({ ...base, mgPer5ml: 250 })), "200 ملغ (4 مل) كل 8 ساعات");
eq("نص السطر بلا شراب وجرعتان", doseLine(calcDose({ ...base, dosesPerDay: 2 })), "200 ملغ كل 12 ساعات");
eq("ثلاث جرعات كل 8، أربع كل 6", [calcDose({ ...base, dosesPerDay: 4 }).everyHours, calcDose({ ...base, dosesPerDay: 3 }).everyHours], [6, 8]);
for (const [n, i] of [["وزن صفر", { ...base, weightKg: 0 }], ["وزن كبير جدًا", { ...base, weightKg: 400 }], ["بلا جرعة", { ...base, mgPerKg: 0 }], ["جرعات كسرية", { ...base, dosesPerDay: 2.5 }], ["صفر جرعات", { ...base, dosesPerDay: 0 }]] as const)
  ok(`مدخل غير صالح: ${n}`, !calcDose(i).ok && calcDose(i).warnings.length === 1);
ok("أقل من أصغر عمر", calcDose({ ...base, ageMonths: 6, minAgeMonths: 12 }).warnings.some((w) => /الحد الأدنى/.test(w)));
ok("بلا تحذير عمر إن كان مناسبًا", calcDose({ ...base, ageMonths: 36, minAgeMonths: 12 }).warnings.length === 0);

// العمر
const d = (y: number, m: number) => new Date(y, m - 1, 15);
eq("عمر من سنة الميلاد (منتصف السنة)", [estimateAgeMonths(2020, d(2026, 7)), estimateAgeMonths(2020, d(2026, 12)), estimateAgeMonths(undefined), estimateAgeMonths(1800)], [72, 77, undefined, undefined]);
eq("نص العمر", [ageText(0), ageText(8), ageText(12), ageText(24), ageText(40), ageText(77), ageText(132)], ["أقل من شهر", "8 أشهر", "سنة", "سنتان", "3 سنوات و4 أشهر", "6 سنوات و5 أشهر", "11 سنة"]);
eq("عمر يدوي", [monthsFrom(3, 4), monthsFrom(undefined, 8), monthsFrom(undefined, undefined)], [40, 8, undefined]);
ok("وزن لا يتناسب مع العمر ينبّه", !!weightSanity(60, 36) && !!weightSanity(3, 72) && weightSanity(14, 36) === null && weightSanity(5, 6) === null);

// الجدول مربوط بكتالوج الوصفات
ok("كل دواء في الجدول موجود في الكتالوج", PEDO_DRUGS.length > 0 && PEDO_DRUGS.every((x) => !!byId(x.id)));
ok("معرّفات الجدول فريدة والأرقام صالحة", new Set(PEDO_DRUGS.map((x) => x.id)).size === PEDO_DRUGS.length && PEDO_DRUGS.every((x) => x.mgPerKg > 0 && x.dosesPerDay >= 1 && (x.maxSingleMg ?? 1) > 0));
ok("الجدول معتمد من المالك (2026-12-21)", PEDO_DOSE_REVIEWED === true);
const dr = (id: string) => PEDO_DRUGS.find((x) => x.id === id)!;
const calcOf = (id: string, kg: number) => { const x = dr(id); return calcDose({ weightKg: kg, mgPerKg: x.mgPerKg, basis: x.basis, dosesPerDay: x.dosesPerDay, maxSingleMg: x.maxSingleMg, maxDailyMg: x.maxDailyMg, mgPer5ml: x.mgPer5ml }); };
eq("باراسيتامول 20 كغ = 300 ملغ (12.5 مل) كل 6", [calcOf("paracetamol", 20).singleMg, calcOf("paracetamol", 20).ml, calcOf("paracetamol", 20).everyHours], [300, 12.5, 6]);
eq("أموكسيسيلين 15 كغ = 200 ملغ (4 مل) كل 8", [calcOf("amoxicillin", 15).singleMg, calcOf("amoxicillin", 15).ml], [200, 4]);
ok("وزن كبير يُخفَّض للحد الأعلى للجرعة", calcOf("amoxicillin", 60).singleMg === 500 && calcOf("amoxicillin", 60).capped);
ok("إيبوبروفين 50 كغ لا يتجاوز 400", calcOf("ibuprofen", 50).singleMg === 400);

// دليل الميزات والتركيب
const g = GUIDE_ITEMS.find((i) => i.id === "pedo-dose-calc");
ok("بند الدليل since=17 وGUIDE_VERSION ≥ 17", !!g && g.since === 17 && GUIDE_VERSION >= 17);
ok("RxAssist يفتح الحاسبة للأطفال فقط", /PedoDoseCalc/.test(read("src/components/clinic/tools/RxAssist.tsx")) && /age < 13/.test(read("src/components/clinic/tools/RxAssist.tsx")));
ok("الحاسبة ضمن test الشامل", /test-pedo-dose\.ts/.test(read("package.json")));
console.log(fail ? `\n${fail} فحصًا فشل` : "\nنجحت كل الفحوص");
process.exit(fail ? 1 : 0);
