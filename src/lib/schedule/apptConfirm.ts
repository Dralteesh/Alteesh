/**
 * المرحلة 3 — «مؤكد» للموعد (دوال نقية).
 * ليست حالة جديدة في `AppointmentStatus`: ما يقرأ `scheduled` (يحتاجون موعدًا، التعارضات، الربط...) يبقى كما هو،
 * و«مؤكد» علامة `confirmedAt` تُعرض فوق «مجدول» فقط. ننسخ هنا أسلوب «بدأ العلاج» (lib/schedule/chairTime.ts).
 *  - فتح رسالة واتساب ≠ تأكيد المريض: الأولى تختم `confirmAskedAt` («أُرسل»)، والثانية `confirmedAt` بيد السكرتير حين يردّ المريض.
 *  - تغيير التاريخ أو الوقت يمسح العلامتين (التأكيد كان لموعد آخر).
 */
import { CONFIRMED_META, STATUS_META } from "@/constants/clinic";
import type { Appointment } from "@/types";

type A = Pick<Appointment, "status" | "confirmedAt" | "confirmAskedAt">;

export const isConfirmed = (a: A): boolean => a.status === "scheduled" && !!a.confirmedAt;
/** أُرسل طلب التأكيد ولم يؤكّد المريض بعد */
export const isAsked = (a: A): boolean => a.status === "scheduled" && !!a.confirmAskedAt && !a.confirmedAt;
/** يحتاج متابعة تأكيد: مجدول وغير مؤكد */
export const needsConfirm = (a: A): boolean => a.status === "scheduled" && !a.confirmedAt;

/** وصف العرض: «مؤكد» لمجدول مؤكد، وإلا وصف الحالة العادي */
export const statusMetaOf = (a: A) => (isConfirmed(a) ? CONFIRMED_META : STATUS_META[a.status]);

export const askedPatch = (now: number): Partial<Appointment> => ({ confirmAskedAt: now });
export const confirmPatch = (now: number): Partial<Appointment> => ({ confirmedAt: now, confirmAskedAt: undefined });
export const unconfirmPatch = (): Partial<Appointment> => ({ confirmedAt: undefined, confirmAskedAt: undefined });

/** يُستدعى في المخزن عند التعديل: يمسح التأكيد إن تغيّر التاريخ/الوقت ولم يحدّد المُستدعي الحقلين بنفسه */
export function withConfirmReset(prev: Pick<Appointment, "date" | "startTime" | "confirmedAt" | "confirmAskedAt">, patch: Partial<Appointment>): Partial<Appointment> {
  if ("confirmedAt" in patch || "confirmAskedAt" in patch) return patch;
  if (!prev.confirmedAt && !prev.confirmAskedAt) return patch;
  const moved = (patch.date !== undefined && patch.date !== prev.date) || (patch.startTime !== undefined && patch.startTime !== prev.startTime);
  return moved ? { ...patch, ...unconfirmPatch() } : patch;
}
