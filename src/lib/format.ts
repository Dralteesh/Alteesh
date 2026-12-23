const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";

/** يحوّل الأرقام العربية (٠١٢) إلى لاتينية (012) */
export function toWesternDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)));
}

/**
 * يقرأ مبلغًا من نص حرّ (أرقام عربية أو لاتينية). يعيد 0 إن لم يكن رقمًا.
 * «12,50» و«12٫5» = كسر، و«1.250.000» و«12,500» = آلاف.
 */
export function parseAmount(s: string): number {
  let t = toWesternDigits(s)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٬\s]/g, "")
    .replace(/٫/g, "D")
    .replace(/،/g, ",")
    .replace(/[^\d.,D]/g, "")
    .replace(/^[.,]+(?!\d)|[.,D]+$/g, "");
  if (t.includes("D")) t = t.replace(/[.,]/g, "").replace("D", ".");
  else {
    const seps = t.match(/[.,]/g) ?? [];
    const last = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
    if (last >= 0) {
      const mixed = new Set(seps).size > 1;
      // فاصل واحد متكرر، أو مرة واحدة بعدها ثلاثة أرقام (وقبلها ليس صفرًا) = فاصل آلاف
      const thousands = !mixed && (seps.length > 1 || (t.length - last - 1 === 3 && /[1-9]/.test(t.slice(0, last))));
      t = thousands ? t.replace(/[.,]/g, "") : `${t.slice(0, last).replace(/[.,]/g, "")}.${t.slice(last + 1)}`;
    }
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

/** يُضبط من دور العضو في العيادة: من لا يملك أي صلاحية مالية لا يرى المبالغ */
let moneyHidden = false;
export const setMoneyHidden = (v: boolean) => {
  moneyHidden = v;
};
export const isMoneyHidden = () => moneyHidden;

/** 1250000 -> "1,250,000 ل.س" */
export function fmtMoney(n: number, currency: string): string {
  if (moneyHidden) return "•••";
  const grouped = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${grouped} ${currency}`;
}

/** أول حرف من الاسم (للأفاتار) */
export function initial(name: string): string {
  return name.trim().charAt(0) || "؟";
}
