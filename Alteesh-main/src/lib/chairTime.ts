/**
 * «بدأ العلاج»: زمن الجلسة على الكرسي (دوال نقية، بلا React ولا مخازن).
 * لا حالة موعد جديدة: «على الكرسي» = وصل + `startedAt` + لم تُنجَز الزيارة. فتبقى كل الشاشات
 * والأجهزة القديمة ترى الموعد «وصل» ولا يتغير شيء في الإحصاءات و«يحتاجون موعدًا».
 */
import type { Appointment, AppointmentStatus } from "@/types";

type Timed = Pick<Appointment, "status" | "startedAt" | "endedAt" | "visitDone" | "durationMin">;

/** المريض الآن على الكرسي */
export const isInChair = (a: Pick<Appointment, "status" | "startedAt" | "visitDone">): boolean =>
  a.status === "arrived" && !!a.startedAt && !a.visitDone;

/** دقائق الجلسة: الجارية حتى `now`، أو المنتهية بين البدء والإنهاء. null إن لم تُعرف (لم يبدأ، أو أُنهي من جهاز لا يسجّل الوقت) */
export function chairMinutes(a: Timed, now: number): number | null {
  if (!a.startedAt) return null;
  const end = a.endedAt ?? (isInChair(a) ? now : undefined);
  if (end === undefined) return null;
  return Math.max(0, Math.floor((end - a.startedAt) / 60000));
}

/** دقائق التجاوز عن المدة المحجوزة (0 إن لم يتجاوز أو لم تُعرف المدة) */
export function overrunMin(a: Timed, now: number): number {
  const m = chairMinutes(a, now);
  return m === null || !(a.durationMin > 0) ? 0 : Math.max(0, m - a.durationMin);
}

/** 42 ← «42 د»، 65 ← «1س 05د» */
export function fmtChair(min: number): string {
  if (min < 60) return `${min} د`;
  const h = Math.floor(min / 60);
  return `${h}س ${String(min % 60).padStart(2, "0")}د`;
}

const RESET: AppointmentStatus[] = ["scheduled", "no_show", "postponed", "cancelled"];

/**
 * يُضيف إلى تعديل الموعد ختم الوقت المناسب (يُستعمل في المخزن، فتنطبق القاعدة حتى على `completeVisit`):
 *  - الانتقال إلى «منتهٍ» لموعد بدأ ولم يُختم ← `endedAt = now`.
 *  - الرجوع إلى «مجدول/لم يحضر/مؤجّل/ملغى» ← مسح الوقتين (لا جلسة على الكرسي).
 *  - الرجوع من «منتهٍ» إلى «وصل» ← مسح `endedAt` فقط (أُعيد فتحه).
 * لا يغيّر شيئًا إن حدّد المُستدعي الحقلين بنفسه.
 */
export function withChairStamp(prev: Pick<Appointment, "status" | "startedAt" | "endedAt">, patch: Partial<Appointment>, now: number): Partial<Appointment> {
  const st = patch.status;
  if (!st || "startedAt" in patch || "endedAt" in patch) return patch;
  if (st === "done" && prev.startedAt && !prev.endedAt) return { ...patch, endedAt: now };
  if (RESET.includes(st) && (prev.startedAt || prev.endedAt)) return { ...patch, startedAt: undefined, endedAt: undefined };
  if (st === "arrived" && prev.status === "done" && prev.endedAt) return { ...patch, endedAt: undefined };
  return patch;
}

/** بدء الجلسة: وصل (إن كان مجدولًا) + `startedAt`. يُرجع null إن لم يصلح الموعد للبدء */
export function startPatch(a: Pick<Appointment, "status" | "startedAt" | "visitDone">, now: number): Partial<Appointment> | null {
  if (a.visitDone || (a.status !== "scheduled" && a.status !== "arrived")) return null;
  return { status: "arrived", startedAt: a.startedAt ?? now, endedAt: undefined };
}
