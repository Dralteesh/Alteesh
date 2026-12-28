// شريط إجراءات ملف المريض (D13): موعد، وصفة، دفعة، صورة، مستند. نقي بلا React.
export type PatientActionId = "appointment" | "rx" | "payment" | "photo" | "docs";
export type PatientAction = { id: PatientActionId; label: string; /** يُفتح بضغطة واحدة: مسار، أو تبديل تبويب، أو نافذة */ kind: "route" | "tab" | "sheet"; route?: string };
type Can = (perm: string, write?: boolean) => boolean;

/** الإجراءات المتاحة لدور ما، بالترتيب. كل واحد بضغطة واحدة من ملف المريض */
export function patientActions(can: Can): PatientAction[] {
  const out: PatientAction[] = [];
  if (can("clinic_appointments", true)) out.push({ id: "appointment", label: "موعد", kind: "route", route: "/clinic/appointment-form" });
  if (can("clinic_prescriptions", true)) out.push({ id: "rx", label: "وصفة", kind: "route", route: "/clinic/prescription-form" });
  if (can("clinic_payments", true)) out.push({ id: "payment", label: "دفعة", kind: "sheet" });
  if (can("clinic_dental_exams", true)) out.push({ id: "photo", label: "صورة", kind: "tab" });
  if (can("clinic_patients")) out.push({ id: "docs", label: "مستند", kind: "route", route: "/clinic/patient-docs" });
  return out;
}
