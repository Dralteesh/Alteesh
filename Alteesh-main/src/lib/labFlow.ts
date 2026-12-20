// حالات طلب المخبر (التيجان): انطباع ← عند المخبر ← وصل ← تجربة ← رُكّب.
// القيم القديمة (sent/received/fitted) صالحة كما هي؛ impression وtrial جديدتان اختياريتان ولا يُرحَّل شيء.
import type { LabOrder, LabStatus } from "@/types/extras";

/** ترتيب المراحل */
export const LAB_FLOW: LabStatus[] = ["impression", "sent", "received", "trial", "fitted"];

export const LAB_STATUS_LABEL: Record<LabStatus, string> = {
  impression: "انطباع (لم يُرسل)",
  sent: "عند المخبر",
  received: "وصل من المخبر",
  trial: "تجربة عند المريض",
  fitted: "رُكّب للمريض",
};

/** تسمية قصيرة لأزرار الخطوات في ملف المريض */
export const LAB_STEP_SHORT: Record<LabStatus, string> = {
  impression: "انطباع",
  sent: "المخبر",
  received: "وصل",
  trial: "تجربة",
  fitted: "رُكّب",
};

/** نص زر «الخطوة التالية» (يصف ما سيحدث عند الضغط) */
export const LAB_NEXT_LABEL: Record<LabStatus, string> = {
  impression: "أُرسل للمخبر",
  sent: "وصل من المخبر",
  received: "بدأت التجربة",
  trial: "رُكّب للمريض",
  fitted: "",
};

/** الحالة التالية، أو null عند الاكتمال. حالة مجهولة (بيانات قديمة/غريبة) ← null */
export function labNext(s: LabStatus): LabStatus | null {
  const i = LAB_FLOW.indexOf(s);
  return i >= 0 && i < LAB_FLOW.length - 1 ? LAB_FLOW[i + 1] : null;
}

/** ترتيب الحالة داخل المسار (للفرز وأشرطة التقدّم)؛ المجهول ← 0 */
export function labStep(s: LabStatus): number {
  return Math.max(0, LAB_FLOW.indexOf(s));
}

/** القطعة عند الطبيب (وصلت ولم تُركَّب بعد): وصل أو تجربة */
export function labHasPiece(s: LabStatus): boolean {
  return s === "received" || s === "trial";
}

/** عند المخبر فعلًا (يُحسب التأخر عليه فقط) */
export function labAtLab(s: LabStatus): boolean {
  return s === "sent";
}

/** طلب لم يكتمل بعد */
export function labIsOpen(s: LabStatus): boolean {
  return s !== "fitted";
}

/** المواد الشائعة للتيجان (اقتراحات سريعة، والنص حر) */
export const LAB_MATERIALS = ["زركون", "بورسلين على معدن", "E-max", "زركون متعدد الطبقات", "أكريل مؤقت", "معدن"];

/** ألوان VITA الكلاسيكية (اقتراحات سريعة، والنص حر) */
export const LAB_SHADES = ["A1", "A2", "A3", "A3.5", "B1", "B2", "C1", "D2", "BL1"];

/** «زركون • لون A2» أو ما توفّر منهما، وإلا نص فارغ */
export function labSpecText(o: Pick<LabOrder, "material" | "shade">): string {
  const parts: string[] = [];
  if (o.material?.trim()) parts.push(o.material.trim());
  if (o.shade?.trim()) parts.push(`لون ${o.shade.trim()}`);
  return parts.join(" • ");
}

/** رسالة جاهزة للمخبر (واتساب): العمل والسن والمادة واللون وموعد التسليم */
export function labOrderMessage(o: LabOrder, ctx: { patient?: string; clinic?: string; late?: boolean }): string {
  const lines: string[] = [];
  lines.push(`السلام عليكم${o.labName ? ` ${o.labName}` : ""}،`);
  lines.push(ctx.late ? "تذكير بعمل لم يصلنا بعد:" : "طلب عمل جديد:");
  lines.push(`• العمل: ${o.work}${o.tooth ? ` (سن ${o.tooth})` : ""}`);
  if (ctx.patient) lines.push(`• المريض: ${ctx.patient}`);
  if (o.material?.trim()) lines.push(`• المادة: ${o.material.trim()}`);
  if (o.shade?.trim()) lines.push(`• اللون: ${o.shade.trim()}`);
  if (o.dueOn) lines.push(`• موعد التسليم: ${o.dueOn}`);
  if (o.notes?.trim()) lines.push(`• ملاحظات: ${o.notes.trim()}`);
  lines.push(ctx.clinic ? `شكرًا — ${ctx.clinic}` : "شكرًا");
  return lines.join("\n");
}

// ---------------------------------------------------------------- كفالة التاج (و5)

/** خيارات الكفالة السريعة بالسنوات */
export const WARRANTY_YEARS = [1, 2, 5, 10];

/** تاريخ بعد n سنة من تاريخ ISO (29 شباط يصير 1 آذار في سنة غير كبيسة) */
export function addYears(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y + n, m - 1, d)).toISOString().slice(0, 10);
}

export type WarrantyInfo = { state: "none" | "active" | "expired"; until?: string; daysLeft?: number };

/** حال الكفالة اليوم: لا كفالة، سارية (مع الأيام المتبقية)، أو منتهية */
export function warrantyInfo(o: Pick<LabOrder, "warrantyUntil">, today: string): WarrantyInfo {
  if (!o.warrantyUntil) return { state: "none" };
  const days = Math.round((new Date(o.warrantyUntil + "T00:00:00Z").getTime() - new Date(today + "T00:00:00Z").getTime()) / 86_400_000);
  return { state: days >= 0 ? "active" : "expired", until: o.warrantyUntil, daysLeft: days };
}

/** نهاية الكفالة لعدد سنوات من تاريخ التركيب */
export function warrantyFrom(fittedOn: string, years: number): string {
  return addYears(fittedOn, years);
}
