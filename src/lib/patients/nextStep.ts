/**
 * «الخطوة التالية» لمريض واحد: دالة نقية (بلا React ولا مخازن) تختار أهم إجراء واحد يلزم الآن ليظهر بزر واحد أعلى ملف المريض.
 * الترتيب بالأهم: عمل مخبر وصل ← مخبر متأخر ← بنود خطة بلا موعد ← زيارة تقويم مستحقة ← جلسة عصب غير مكتملة ← لا موعد قادم.
 * لا تنشئ شيئًا: الزر يفتح نموذج الموعد معبّأً أو يفتح الشاشة المناسبة، والطبيب يؤكد.
 */
import { lastOrthoVisit, needsFittingBooking, orthoNextVisit, overdueLabOrders, endoProgress, endoStalled, type PatientTypeKey } from "@/lib/patients/patientType";
import type { Appointment, ClinicSession, TreatmentPlan } from "@/types";
import { labFitParams } from "@/lib/treatment/labLink";
import type { LabOrder, OrthoCase } from "@/types/extras";

export type NextStepAction =
  | { kind: "book"; procedure?: string; date?: string; teeth?: string; planItemIds?: string }
  | { kind: "plan" }
  | { kind: "route"; pathname: string };

export type NextStep = { id: string; label: string; hint: string; icon: string; action: NextStepAction };

export type NextStepInput = {
  patientId: string;
  types: PatientTypeKey[];
  sessions: ClinicSession[];
  appointments: Appointment[];
  labOrders: LabOrder[];
  orthoCase?: OrthoCase;
  /** عدد بنود الخطة غير المنفّذة */
  openPlanItems: number;
  /** بنود الخطة غير المنفّذة المرتبطة بموعد مجدول قادم (لا تُقترح من جديد) */
  openPlanItemsScheduled?: number;
  /** ز3: خطط المريض، ليحمل «احجز التركيب» السنّ وبند الخطة من طلب المخبر (اختياري) */
  plans?: TreatmentPlan[];
  today: string;
};

const ENDO_APPT = /عصب|لبي|endo/i;

export function nextStep(i: NextStepInput): NextStep | null {
  const mine = i.appointments.filter((a) => a.patientId === i.patientId);
  const upcoming = mine.filter((a) => a.status === "scheduled" && a.date >= i.today);
  const labs = i.labOrders.filter((l) => l.patientId === i.patientId);

  // ز3: زيارة جارية (وصل وبدأ ولم ينتهِ): أنهِها أولًا، فكل ما سُجّل فيها مربوط بها
  const open = mine.find((a) => a.status === "arrived" && !!a.startedAt && !a.visitDone);
  if (open) return { id: "visit-open", label: "أنهِ الزيارة الجارية", hint: `«${open.procedure}» على الكرسي الآن`, icon: "play-circle-outline", action: { kind: "route", pathname: "/clinic/today" } };

  const fit = labs.find((o) => needsFittingBooking(o, i.appointments, i.today));
  if (fit) return { id: "lab-fit", label: "احجز موعد التركيب", hint: `وصل «${fit.work}»`, icon: "calendar-outline", action: { kind: "book", procedure: "تاج / جسر", ...(i.plans ? labFitParams(fit, i.plans) : {}) } };

  const late = overdueLabOrders(labs, i.patientId, i.today)[0];
  if (late) return { id: "lab-late", label: "تابع المخبر", hint: `«${late.order.work}» متأخر ${late.daysLate} يوم`, icon: "construct-outline", action: { kind: "route", pathname: "/clinic/lab" } };

  const unbooked = i.openPlanItems - (i.openPlanItemsScheduled ?? 0);
  if (unbooked > 0 && upcoming.length === 0) return { id: "plan", label: "احجز لبنود الخطة", hint: `${unbooked} بند بلا موعد`, icon: "calendar-outline", action: { kind: "plan" } };

  if (i.types.includes("ortho")) {
    const last = lastOrthoVisit(i.orthoCase, i.sessions, i.patientId);
    const hasOrthoAppt = upcoming.some((a) => /تقويم|ortho/i.test(a.procedure));
    if (last && !hasOrthoAppt) {
      const n = orthoNextVisit(last);
      return { id: "ortho", label: "احجز زيارة التقويم", hint: n.date < i.today ? "تأخرت الزيارة الدورية" : "حان موعد الزيارة الدورية", icon: "calendar-outline", action: { kind: "book", procedure: "تقويم - مراجعة", date: n.date < i.today ? undefined : n.date } };
    }
  }

  if (i.types.includes("endo")) {
    const e = endoProgress(i.sessions, i.patientId);
    if (e.count > 0 && !e.finalDone && !upcoming.some((a) => ENDO_APPT.test(a.procedure))) {
      const stalled = endoStalled(i.sessions, i.appointments, i.patientId, i.today);
      return { id: "endo", label: "احجز جلسة العصب", hint: stalled ? `مضى ${stalled.days} يومًا على آخر جلسة عصب` : `${e.count} جلسة، الحشو النهائي لم يُسجَّل`, icon: "calendar-outline", action: { kind: "book", procedure: "معالجة لبية" } };
    }
  }

  if (upcoming.length === 0) return { id: "none", label: "احجز موعدًا", hint: "لا موعد قادم لهذا المريض", icon: "calendar-outline", action: { kind: "book" } };
  return null;
}
