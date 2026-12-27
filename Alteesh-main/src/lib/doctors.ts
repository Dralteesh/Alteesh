// الطبيب المسؤول عن حالة المريض (مرحلة 1). منطق نقي بلا React ولا مخازن، قابل للاختبار.
// المصدر: أعضاء العيادة بدور «طبيب» أو «مالك» (clinic_members). المريض يحفظ doctorId ونسخة اسمه.
import type { Patient } from "@/types";

type MemberLike = { uid: string; role: string; name: string; email: string | null };
export type DoctorOpt = { uid: string; name: string };

/** القيمة الخاصة لفلتر «بلا طبيب» */
export const NO_DOCTOR = "none";
/** all = الكل، none = بلا طبيب، وإلا معرّف الطبيب */
export type DoctorFilter = "all" | typeof NO_DOCTOR | (string & {});

/** اسم العرض: الاسم، ثم ما قبل @ في البريد، ثم «طبيب» */
export function doctorLabel(m: Pick<MemberLike, "name" | "email">): string {
  const n = m.name.trim();
  if (n) return n;
  const mail = (m.email ?? "").split("@")[0].trim();
  return mail || "طبيب";
}

/** من يصلح طبيبًا مسؤولًا: الطبيب والمالك (المالك قد يعالج بنفسه) */
export function doctorOptions(members: MemberLike[]): DoctorOpt[] {
  return members.filter((m) => m.role === "doctor" || m.role === "owner").map((m) => ({ uid: m.uid, name: doctorLabel(m) }));
}

/** اسم الطبيب المسؤول للمريض: الاسم الحالي من الأعضاء إن وُجد، وإلا النسخة المحفوظة */
export function patientDoctorName(p: Pick<Patient, "doctorId" | "doctorName">, opts: DoctorOpt[]): string | undefined {
  if (!p.doctorId) return undefined;
  return opts.find((o) => o.uid === p.doctorId)?.name ?? p.doctorName ?? undefined;
}

export function matchesDoctor(p: Pick<Patient, "doctorId">, f: DoctorFilter): boolean {
  if (f === "all") return true;
  if (f === NO_DOCTOR) return !p.doctorId;
  return p.doctorId === f;
}
