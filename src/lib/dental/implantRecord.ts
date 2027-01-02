/**
 * البند 7 (implant1): الخط الزمني لمراحل الزرع (ج1) وسجل الزرعات (ج2). دوال نقية بلا React ولا مخازن.
 * لا بيانات جديدة في الملف: كله يُحسب من مواعيد المريض (`extra.implant`: المرحلة، النظام، القياس، رقم الدفعة Lot).
 */
import { addDays } from "@/lib/common/dates";
import { IMPLANT_STAGES } from "@/lib/patients/typeVisit";
import { implantTag } from "@/lib/patients/patientType";
import type { Appointment } from "@/types";

/** مدة الالتحام المعتادة قبل كشف الاندماج (بالأيام) وأيام كل مرحلة بعد سابقتها */
export const OSSEO_DAYS = 90;
export const STAGE_GAP: Record<string, number> = { "كشف اندماج": OSSEO_DAYS, "طبعة": 7, "تركيب دعامة": 14, "تركيب تاج": 14, "متابعة": 30 };

export type StepState = "done" | "booked" | "next" | "later";
export type TimelineStep = { stage: string; state: StepState; date: string; /** التاريخ متوقع لا فعلي */ expected: boolean; overdue: boolean };
export type Timeline = { surgery: string; steps: TimelineStep[]; waiting?: { daysLeft: number; until: string } };

const isAuto = (a: Appointment) => (a.notes ?? "").includes("[auto:implant:");

/** مرحلة الزرع للموعد (من الإعدادات أو من اسم الإجراء)؛ مواعيد المتابعة التلقائية لا تُحسب مراحل */
export function implantStageOf(a: Appointment): string | undefined {
  if (isAuto(a)) return undefined;
  const s = a.extra?.implant?.stage;
  if (s && IMPLANT_STAGES.includes(s)) return s;
  if (!/زرع|implant/i.test(a.procedure)) return undefined;
  return IMPLANT_STAGES.find((x) => a.procedure.includes(x));
}

const diffDays = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);

/** آخر جراحة منتهية من المواعيد (تاريخها)، وإلا `fallback` (من الجلسات) */
export function implantSurgeryDate(appts: Appointment[], patientId: string, fallback?: string): string | undefined {
  const d = appts
    .filter((a) => a.patientId === patientId && a.status === "done" && implantStageOf(a) === "جراحة")
    .map((a) => a.date)
    .sort();
  return d[d.length - 1] ?? fallback;
}

/** الخط الزمني للزرع بعد آخر جراحة؛ undefined إن لم توجد جراحة */
export function implantTimeline(appts: Appointment[], patientId: string, today: string, fallbackSurgery?: string): Timeline | undefined {
  const surgery = implantSurgeryDate(appts, patientId, fallbackSurgery);
  if (!surgery) return undefined;
  const mine = appts.filter((a) => a.patientId === patientId && a.date >= surgery);
  const steps: TimelineStep[] = [{ stage: "جراحة", state: "done", date: surgery, expected: false, overdue: false }];
  let prev = surgery;
  let nextMarked = false;
  for (const stage of IMPLANT_STAGES.slice(1)) {
    const hit = mine.filter((a) => implantStageOf(a) === stage);
    const done = hit.filter((a) => a.status === "done").map((a) => a.date).sort().pop();
    const booked = hit.filter((a) => (a.status === "scheduled" || a.status === "arrived") && a.date >= today).map((a) => a.date).sort()[0];
    let step: TimelineStep;
    if (done) step = { stage, state: "done", date: done, expected: false, overdue: false };
    else if (booked) step = { stage, state: "booked", date: booked, expected: false, overdue: false };
    else {
      const date = addDays(prev, STAGE_GAP[stage]);
      const isNext = !nextMarked;
      step = { stage, state: isNext ? "next" : "later", date, expected: true, overdue: isNext && date < today };
    }
    if (step.state === "next") nextMarked = true;
    if (step.state === "booked") nextMarked = true;
    steps.push(step);
    prev = step.date;
  }
  const first = steps[1];
  let waiting: Timeline["waiting"];
  if (first.state !== "done") {
    const daysLeft = diffDays(addDays(surgery, OSSEO_DAYS), today);
    waiting = { daysLeft, until: addDays(surgery, OSSEO_DAYS) };
  }
  return { surgery, steps, waiting };
}

export type ImplantRecord = { date: string; teeth: string[]; system?: string; size?: string; lot?: string };

/** سجل الزرعات: كل جراحة زرع منتهية بسنّها ونظامها وقياسها ورقم الدفعة (الأحدث أولًا) */
export function implantRecords(appts: Appointment[], patientId: string): ImplantRecord[] {
  return appts
    .filter((a) => a.patientId === patientId && a.status === "done" && implantStageOf(a) === "جراحة")
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => ({ date: a.date, teeth: a.teeth ?? [], system: a.extra?.implant?.system, size: a.extra?.implant?.size, lot: a.extra?.implant?.lot }));
}

/** سطر الزرعة: «سن 36 • نظام • 4.1×10 • Lot ABC» */
export function recordLine(r: ImplantRecord): string {
  return [r.teeth.length ? `سن ${r.teeth.join("، ")}` : "", r.system, r.size, r.lot ? `Lot ${r.lot}` : ""].filter(Boolean).join(" • ");
}
