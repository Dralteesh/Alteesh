/**
 * جدول أدوية الأطفال للحاسبة (د6): الجرعة بالملغ/كغ حسب الوزن.
 * الأدوية هي نفسها أدوية الكتالوج المقترح في مساعد الوصفة (`rxCatalog.ts`، الحقل `id` يطابق معرّف الكتالوج)،
 * وأرقام ملغ/كغ متسقة مع نصوص الكتالوج لعمر أقل من 12 سنة حيث وُجدت.
 * الحدود القصوى للجرعة الواحدة تمنع تجاوز جرعة البالغ. كل شيء قابل للتعديل في الحاسبة قبل الإضافة للوصفة.
 * عند تغيير رقم هنا غيّره في الكتالوج أيضًا (يفحصه test-pedo-dose).
 */
export type PedoDrug = {
  id: string;
  name: string;
  /** ملغ لكل كغ؛ للجرعة الواحدة (basis=dose) أو لكامل اليوم (basis=day) */
  mgPerKg: number;
  basis: "dose" | "day";
  dosesPerDay: number;
  maxSingleMg?: number;
  maxDailyMg?: number;
  /** تركيز الشراب بالملغ لكل 5 مل */
  mgPer5ml?: number;
  /** أصغر عمر مسموح بالأشهر */
  minAgeMonths?: number;
  /** المدى المرجعي النصي لتذكير الطبيب */
  range?: string;
  note?: string;
};

export const PEDO_DRUGS: PedoDrug[] = [
  { id: "amoxicillin", name: "أموكسيسيلين 250 ملغ/5 مل", mgPerKg: 40, basis: "day", dosesPerDay: 3, maxSingleMg: 500, maxDailyMg: 1500, mgPer5ml: 250, range: "25–50 ملغ/كغ/يوم", note: "5 أيام" },
  { id: "augmentin", name: "أوغمنتين 457 ملغ/5 مل (حسب الأموكسيسيلين 400/57)", mgPerKg: 45, basis: "day", dosesPerDay: 2, maxSingleMg: 875, maxDailyMg: 1750, mgPer5ml: 400, range: "25–45 ملغ/كغ/يوم", note: "5 أيام" },
  { id: "clindamycin", name: "كليندامايسين معلّق 75 ملغ/5 مل", mgPerKg: 5, basis: "dose", dosesPerDay: 4, maxSingleMg: 300, maxDailyMg: 1200, mgPer5ml: 75, range: "3–6 ملغ/كغ كل 6 ساعات", note: "5 أيام" },
  { id: "azithromycin", name: "أزيثروميسين 200 ملغ/5 مل", mgPerKg: 10, basis: "dose", dosesPerDay: 1, maxSingleMg: 500, maxDailyMg: 500, mgPer5ml: 200, minAgeMonths: 6, range: "10 ملغ/كغ مرة يوميًا", note: "3 أيام" },
  { id: "metronidazole", name: "ميترونيدازول 200 ملغ/5 مل", mgPerKg: 25, basis: "day", dosesPerDay: 3, maxSingleMg: 500, maxDailyMg: 1500, mgPer5ml: 200, minAgeMonths: 12, range: "20–30 ملغ/كغ/يوم", note: "3–5 أيام" },
  { id: "ibuprofen", name: "إيبوبروفين 100 ملغ/5 مل", mgPerKg: 10, basis: "dose", dosesPerDay: 3, maxSingleMg: 400, maxDailyMg: 1200, mgPer5ml: 100, minAgeMonths: 12, range: "5–10 ملغ/كغ/جرعة", note: "بعد الطعام وعند اللزوم" },
  { id: "paracetamol", name: "باراسيتامول 120 ملغ/5 مل", mgPerKg: 15, basis: "dose", dosesPerDay: 4, maxSingleMg: 1000, maxDailyMg: 4000, mgPer5ml: 120, minAgeMonths: 3, range: "10–15 ملغ/كغ/جرعة، لا تتجاوز 75 ملغ/كغ/يوم", note: "عند اللزوم" },
  { id: "fluconazole", name: "فلوكونازول معلّق", mgPerKg: 3, basis: "dose", dosesPerDay: 1, maxSingleMg: 100, maxDailyMg: 100, range: "3 ملغ/كغ مرة يوميًا", note: "7 أيام" },
];

/** اعتمدها المالك (الطبيب) بتاريخ 2026-12-21. إن غيّرتَ أي رقم في الجدول أعلاه فأعدها false حتى يراجعه المالك من جديد (شارة «لم يُراجَع طبيًا»). */
export const PEDO_DOSE_REVIEWED = true;
