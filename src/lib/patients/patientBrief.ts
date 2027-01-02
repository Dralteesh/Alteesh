import { ALERT_META, patientFlags } from "@/lib/patients/alerts";
import type { ClinicSession, Patient, TreatmentPlan } from "@/types";

/** موجز ما قبل الدخول على المريض: تحذيرات، آخر إجراء، المتبقي من الخطة (بلا مال) */
export function patientBrief(patient: Patient, sessions: ClinicSession[], plans: TreatmentPlan[]) {
  const last = sessions
    .filter((s) => s.patientId === patient.id)
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))[0];
  return {
    flags: patientFlags(patient).map((f) => ALERT_META[f].label),
    note: patient.medicalAlerts?.trim() || "",
    last,
    remaining: plans
      .filter((p) => p.patientId === patient.id)
      .flatMap((p) => p.items)
      .filter((i) => !i.done)
      .map((i) => {
        const teeth = i.teeth?.length ? i.teeth.join("، ") : i.tooth;
        return teeth ? `${i.procedure} (${teeth})` : i.procedure;
      }),
  };
}
