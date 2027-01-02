// حذف الحساب (B16 الجزء 2). منطق نقي بلا React ولا شبكة، قابل للاختبار.
// الخادم (0024): المالك ينقل عيادته لطبيب عضو فيها، وإلا تُؤرشف (قراءة فقط) ثم تُحذف بعد المهلة.
import { doctorLabel } from "@/lib/patients/doctors";

/** مهلة التراجع بالأيام (تطابق `purge_at` في 0024) */
export const GRACE_DAYS = 120;

/** الكلمة التي تُكتب في التأكيد الثاني */
export const CONFIRM_WORD = "حذف";

type MemberLike = { uid: string; role: string; name: string; email: string | null };
export type Candidate = { uid: string; name: string };

/** من يصلح وريثًا للعيادة: أطباء العيادة فقط (الخادم يرفض غيرهم)، دون صاحب الطلب */
export function transferCandidates(members: MemberLike[], myUid: string): Candidate[] {
  return members.filter((m) => m.role === "doctor" && m.uid !== myUid).map((m) => ({ uid: m.uid, name: doctorLabel(m) }));
}

/** الأيام المتبقية للحذف النهائي (تُقرَّب للأعلى). null إن كان التاريخ غير صالح */
export function daysLeft(due: string | null | undefined, now: number = Date.now()): number | null {
  if (!due) return null;
  const t = Date.parse(due);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.ceil((t - now) / 86_400_000));
}

/** هل كُتبت كلمة التأكيد؟ تتجاهل المسافات الجانبية */
export function isConfirmWord(text: string): boolean {
  return text.trim() === CONFIRM_WORD;
}

export type ImpactInput = {
  /** دوري في العيادة المعنيّة */
  role: "owner" | "member" | "none";
  clinicName?: string;
  /** اسم الطبيب الذي ستنتقل إليه العيادة (إن اختير) */
  transferName?: string;
  /** عدد العيادات التي أملكها */
  ownedCount?: number;
  /** تغييرات محلية لم تُرفع بعد */
  pending?: number | null;
};

/** سطور «ماذا سيحدث» المعروضة قبل التأكيد */
export function impactLines(i: ImpactInput): string[] {
  const out: string[] = [
    `يُجدول حذف حسابك وبياناتك الشخصية نهائيًا بعد ${GRACE_DAYS} يومًا، ويمكنك التراجع خلالها بتسجيل الدخول.`,
    "تُمسح بيانات هذا الجهاز الآن ويُسجَّل خروجك.",
  ];
  const name = i.clinicName ? `«${i.clinicName}»` : "العيادة";
  if (i.role === "owner") {
    if (i.transferName) {
      out.push(`تنتقل ملكية ${name} إلى ${i.transferName} فورًا، ولا تعود إليك إن تراجعت.`);
      if ((i.ownedCount ?? 1) > 1) out.push("عياداتك الأخرى (إن وُجدت) تُؤرشف: قراءة فقط لأعضائها ثم تُحذف.");
    } else {
      out.push(`تُؤرشف ${name}: تصير قراءة فقط لكل أعضائها، ثم تُحذف مع بياناتها نهائيًا بعد ${GRACE_DAYS} يومًا. التراجع يعيدها.`);
    }
  } else if (i.role === "member") {
    out.push(`تغادر ${name} وتبقى سجلاتك فيها لمالكها.`);
  }
  if (i.pending && i.pending > 0) out.push(`تنبيه: لديك ${i.pending} تغييرًا لم يُرفع بعد وسيضيع. زامن أولًا.`);
  return out;
}
