/**
 * ب2: يختم ما يُسجَّل أثناء زيارة جارية بمعرّفها (`sessionId`)، فتجده بطاقة «ما حدث اليوم» بربط دقيق.
 * يقرأ المخزن مباشرة (getState) لأنه يُستدعى من أحداث الحفظ لا من render. بلا زيارة جارية ← كائن فارغ، فلا يتغيّر شيء.
 */
import { openVisitOf } from "@/lib/visit/visitLink";
import { useClinic } from "@/store/clinic/useClinic";

/** `{ sessionId }` للزيارة الجارية لهذا المريض، أو `{}` */
export function visitStamp(patientId: string, date?: string): { sessionId?: string } {
  const v = openVisitOf(patientId, useClinic.getState().appointments);
  // سجل بتاريخ غير تاريخ الزيارة (وصفة بأثر رجعي) لا يُختم بها
  return v && (!date || date === v.date) ? { sessionId: v.visitId } : {};
}

/** للصور: معرّف الزيارة والموعد معًا */
export function visitStampWithAppt(patientId: string): { sessionId?: string; apptId?: string } {
  const v = openVisitOf(patientId, useClinic.getState().appointments);
  return v ? { sessionId: v.visitId, apptId: v.apptId } : {};
}
