/**
 * حاسبة جرعة الأطفال بالوزن (د6): دوال نقية بلا React ولا مخازن.
 * لا تحمل أي جرعة دوائية: كل الأرقام (ملغ/كغ، الحدود، التركيز) يدخلها الطبيب أو تأتي من `pedoDoseData.ts`.
 * الحاسبة تحسب وتحذّر فقط؛ القرار للطبيب.
 */
export type DoseBasis = "dose" | "day";

export type DoseInput = {
  weightKg: number;
  mgPerKg: number;
  basis: DoseBasis;
  dosesPerDay: number;
  maxSingleMg?: number;
  maxDailyMg?: number;
  mgPer5ml?: number;
  /** عمر الطفل بالأشهر (للتحقق من أصغر عمر) */
  ageMonths?: number;
  minAgeMonths?: number;
};

export type DoseResult = {
  ok: boolean;
  /** الجرعة الواحدة بعد تطبيق الحد الأعلى للجرعة */
  singleMg: number;
  /** الجرعة الواحدة قبل الحد الأعلى */
  rawSingleMg: number;
  capped: boolean;
  dailyMg: number;
  ml?: number;
  everyHours: number;
  warnings: string[];
};

/** يقبل الأرقام العربية والفاصلة العربية/العشرية؛ يرجع undefined لغير الصالح */
export function parseNum(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const w = s
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[،٫,]/g, ".")
    .replace(/[^\d.]/g, "");
  if (!w || w === ".") return undefined;
  const n = Number(w);
  return Number.isFinite(n) ? n : undefined;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** عمر تقريبي بالأشهر: من سنة الميلاد فقط يُفترض منتصف السنة (±6 أشهر)، ويُفضَّل إدخال العمر الفعلي */
export function estimateAgeMonths(birthYear: number | undefined, now = new Date()): number | undefined {
  if (!birthYear || birthYear < 1900) return undefined;
  const m = (now.getFullYear() - birthYear) * 12 + (now.getMonth() + 1 - 7);
  return m >= 0 && m < 1440 ? m : m < 0 && m > -7 ? 0 : undefined;
}

/** عمر الطفل نصًّا: «3 سنوات و4 أشهر»، «8 أشهر»، «سنتان» */
export function ageText(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const ys = y === 0 ? "" : y === 1 ? "سنة" : y === 2 ? "سنتان" : y <= 10 ? `${y} سنوات` : `${y} سنة`;
  const ms = m === 0 ? "" : m === 1 ? "شهر" : m === 2 ? "شهران" : m <= 10 ? `${m} أشهر` : `${m} شهرًا`;
  return ys && ms ? `${ys} و${ms}` : ys || ms || "أقل من شهر";
}

/** العمر بالأشهر من سنوات وأشهر مُدخلة يدويًا */
export const monthsFrom = (years: number | undefined, months: number | undefined): number | undefined =>
  years === undefined && months === undefined ? undefined : Math.round((years ?? 0) * 12 + (months ?? 0));

/** تنبيه إن بدا الوزن بعيدًا عن المتوقع للعمر (تقدير تقريبي للأعمار 1–12 سنة، للتنبيه فقط) */
export function weightSanity(weightKg: number, ageMonths: number | undefined): string | null {
  if (ageMonths === undefined || ageMonths < 12 || ageMonths > 144) return null;
  const expected = (ageMonths / 12) * 2 + 8;
  if (weightKg < expected * 0.5) return `الوزن ${weightKg} كغ أقل بكثير من المتوقع لهذا العمر، تأكد من الوزن.`;
  if (weightKg > expected * 2) return `الوزن ${weightKg} كغ أعلى بكثير من المتوقع لهذا العمر، تأكد من الوزن.`;
  return null;
}

export function calcDose(i: DoseInput): DoseResult {
  const warnings: string[] = [];
  const bad = (msg: string): DoseResult => ({ ok: false, singleMg: 0, rawSingleMg: 0, capped: false, dailyMg: 0, everyHours: 0, warnings: [msg] });
  if (!(i.weightKg > 0) || i.weightKg > 150) return bad("اكتب الوزن بالكيلوغرام (بين 0 و150).");
  if (!(i.mgPerKg > 0)) return bad("اكتب الجرعة بالملغ لكل كغ.");
  if (!Number.isInteger(i.dosesPerDay) || i.dosesPerDay < 1 || i.dosesPerDay > 6) return bad("عدد الجرعات في اليوم من 1 إلى 6.");

  const raw = i.basis === "day" ? (i.weightKg * i.mgPerKg) / i.dosesPerDay : i.weightKg * i.mgPerKg;
  let single = raw;
  let capped = false;
  if (i.maxSingleMg && i.maxSingleMg > 0 && single > i.maxSingleMg) {
    single = i.maxSingleMg;
    capped = true;
    warnings.push(`الجرعة بالوزن (${r1(raw)} ملغ) تجاوزت الحد الأعلى للجرعة، فخُفّضت إلى ${r1(single)} ملغ.`);
  }
  let daily = single * i.dosesPerDay;
  if (i.maxDailyMg && i.maxDailyMg > 0 && daily > i.maxDailyMg) {
    warnings.push(`المجموع اليومي ${r1(daily)} ملغ يتجاوز الحد الأعلى اليومي (${r1(i.maxDailyMg)} ملغ). خفّض عدد الجرعات أو الجرعة.`);
  }
  if (i.minAgeMonths !== undefined && i.ageMonths !== undefined && i.ageMonths < i.minAgeMonths) {
    warnings.push(`عمر الطفل أقل من الحد الأدنى المسجّل لهذا الدواء (${ageText(i.minAgeMonths)}).`);
  }
  const w = weightSanity(i.weightKg, i.ageMonths);
  if (w) warnings.push(w);

  const ml = i.mgPer5ml && i.mgPer5ml > 0 ? r1((single / i.mgPer5ml) * 5) : undefined;
  return { ok: true, singleMg: r1(single), rawSingleMg: r1(raw), capped, dailyMg: r1(daily), ml, everyHours: r2(24 / i.dosesPerDay), warnings };
}

/** نص سطر الوصفة: «250 ملغ (5 مل) كل 8 ساعات» */
export function doseLine(r: DoseResult): string {
  const hrs = Number.isInteger(r.everyHours) ? `${r.everyHours}` : `${r1(r.everyHours)}`;
  return `${r.singleMg} ملغ${r.ml !== undefined ? ` (${r.ml} مل)` : ""} كل ${hrs} ساعات`;
}
