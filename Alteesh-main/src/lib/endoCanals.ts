/** قياسات أقنية العصب لكل سن (هـ2): دوال نقية (بلا React ولا مخازن) قابلة للاختبار */
import type { EndoCanal, EndoCanalRec } from "@/types";

/** أسماء الأقنية الشائعة كأزرار سريعة (مقرّبة، مقرّبة ثانية، ملتصقة...) والطبيب يكتب غيرها بحرية */
export const CANAL_NAMES = ["MB", "MB2", "DB", "ML", "D", "P", "B", "L", "M"];

const ARABIC_DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "،": ".", ",": "." };

/** الطول بالمليمتر: أرقام لاتينية ونقطة عشرية واحدة فقط (يقبل الأرقام العربية). فارغ ← undefined */
export function cleanLen(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const t = s
    .replace(/[٠-٩٫،,]/g, (c) => ARABIC_DIGITS[c] ?? c)
    .replace(/[^0-9.]/g, "");
  const [a, ...rest] = t.split(".");
  const v = rest.length ? `${a}.${rest.join("")}` : a;
  return v && /\d/.test(v) ? v.replace(/^0+(?=\d)/, "") : undefined;
}

/** تنظيف قائمة الأقنية: تقليم الأسماء، توحيد الطول، حذف الصفوف الفارغة كليًا */
export function normalizeCanals(list: EndoCanal[]): EndoCanal[] {
  const out: EndoCanal[] = [];
  for (const c of list) {
    const name = (c.name ?? "").trim();
    const wl = cleanLen(c.wl);
    const file = (c.file ?? "").trim() || undefined;
    if (!name && !wl && !file) continue;
    out.push({ name: name || "قناة", ...(wl ? { wl } : null), ...(file ? { file } : null) });
  }
  return out;
}

/** حفظ قياسات سنّ: يرجع خريطة جديدة (لا يعدّل الأصل). قائمة فارغة تحذف السنّ، وخريطة فارغة ترجع undefined */
export function setToothCanals(map: Record<string, EndoCanalRec> | undefined, tooth: string, canals: EndoCanal[], on: string): Record<string, EndoCanalRec> | undefined {
  const next = { ...(map ?? {}) };
  const clean = normalizeCanals(canals);
  if (clean.length) next[tooth] = { canals: clean, on };
  else delete next[tooth];
  return Object.keys(next).length ? next : undefined;
}

/** «MB 20.5 مم (K25)، DB 19 مم» */
export function canalsText(canals: EndoCanal[]): string {
  return canals.map((c) => `${c.name}${c.wl ? ` ${c.wl} مم` : ""}${c.file ? ` (${c.file})` : ""}`).join("، ");
}

/** السنّ مع قياساته: «36: MB 20.5 مم، DB 19 مم» */
export function toothCanalsLine(tooth: string, rec: EndoCanalRec): string {
  return `${tooth}: ${canalsText(rec.canals)}`;
}

/** اقتراح الزيارة التالية: قياسات الأسنان المختارة في الموعد إن وُجدت؛ نص جاهز لحقل «القنوات / الطول العامل» أو null */
export function suggestCanalsText(map: Record<string, EndoCanalRec> | undefined, teeth: string[]): string | null {
  if (!map) return null;
  const lines = teeth.filter((t) => map[t]?.canals.length).map((t) => toothCanalsLine(t, map[t]));
  return lines.length ? lines.join(" • ") : null;
}

/** أسنان لها قياسات، مرتّبة بالرقم */
export function measuredTeeth(map: Record<string, EndoCanalRec> | undefined): string[] {
  return Object.keys(map ?? {}).filter((t) => map![t].canals.length).sort((a, b) => Number(a) - Number(b));
}
