import { describeClash, findClashes } from "@/lib/conflicts";
import { useExtras } from "@/store/useExtras";
import { labHasPiece } from "@/lib/labFlow";

export type ApptWarning = { title: string; msg: string; ok: string };

/** تحذيرات قبل التثبيت: تعارض وقت، وتركيب تاج قبل وصول طلب المخبر */
export function apptWarnings(c: ReturnType<typeof findClashes>, proc: string, patientId: string | undefined): ApptWarning[] {
  const out: ApptWarning[] = [];
  if (c.length) out.push({ title: "تعارض في الوقت", msg: c.slice(0, 3).map((x) => `• ${describeClash(x)}`).join("\n"), ok: "حجز رغم التعارض" });
  const fitting = /تركيب/.test(proc) && /تاج|جسر|تلبيس|تيجان/.test(proc);
  if (fitting && patientId) {
    const labs = useExtras.getState().labOrders.filter((l) => l.patientId === patientId && l.status !== "fitted");
    if (!labs.some((l) => labHasPiece(l.status))) {
      out.push({
        title: "المخبر",
        msg: labs.length ? "طلب المخبر لم يصل بعد، ولا يُنصح بحجز التركيب قبل وصوله." : "لا يوجد طلب مخبر لهذا المريض. هل أرسلت العمل للمخبر؟",
        ok: "حجز رغم ذلك",
      });
    }
  }
  return out;
}
