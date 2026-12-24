import type { Appointment } from "@/types";

/** الموعد القادم لمريض: من اليوم فصاعدًا، «مجدول» أو «وصل» ولم تُسجَّل زيارته. تعريف واحد لكل الملف */
export function nextApptOf(appts: Appointment[], patientId: string, today: string): Appointment | undefined {
  return appts
    .filter((a) => a.patientId === patientId && a.date >= today && (a.status === "scheduled" || a.status === "arrived") && !a.visitDone)
    .sort((a, b) => (a.date + a.startTime < b.date + b.startTime ? -1 : 1))[0];
}
