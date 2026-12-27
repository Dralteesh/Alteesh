/**
 * «الجلسة الجارية» — الدفعة 7: ما كُتب في بطاقات الجلسة (العصب/التعويضات/الزرع) كسطر واحد يُلحق بملاحظة الجلسة المنجزة عند الإنهاء.
 * ملف مستقل بلا اعتماديات (تستعمله `visitPlan` فلا دوران مع `liveFinish`).
 */
import type { Appointment } from "@/types";

/** أطول سطر «من الجلسة» (حرفًا) */
export const LIVE_DETAIL_MAX = 240;

/**
 * سطر واحد بما كُتب في البطاقات ولا يُحفظ في سجل الجلسة أصلًا: القنوات والمادة (عصب)، مادة التاج ولونه، العزم والـLot (زرع).
 * المرحلة والنظام والقياس تذكرها جلسة النمط نفسها فلا تتكرر هنا. لا بطاقة مكتوبة ← نص فارغ.
 */
export function liveDetail(appt: Pick<Appointment, "extra">): string {
  const e = appt.extra;
  const parts = [
    e?.endo?.canals && `قنوات: ${e.endo.canals}`,
    e?.endo?.material && `مادة الحشو: ${e.endo.material}`,
    e?.crowns?.material && `مادة التاج: ${e.crowns.material}`,
    e?.crowns?.shade && `اللون: ${e.crowns.shade}`,
    e?.implant?.torque && `العزم: ${e.implant.torque}`,
    e?.implant?.lot && `Lot: ${e.implant.lot}`,
  ].filter((x): x is string => !!x);
  return parts.join(" • ").slice(0, LIVE_DETAIL_MAX);
}

/** سطر «من الجلسة: ...» لإلحاقه بملاحظة، أو undefined */
export const liveDetailLine = (appt: Pick<Appointment, "extra">): string | undefined => {
  const d = liveDetail(appt);
  return d ? `من الجلسة: ${d}` : undefined;
};

