/** مرافق الطفل (د2): دوال نقية. ولي الأمر يستقبل الرسائل والاتصال ويوقّع الموافقة حين يكون المريض طفلًا. */
import type { Patient } from "@/types";

type G = Pick<Patient, "phone" | "birthYear" | "guardianName" | "guardianPhone" | "guardianRelation" | "name">;

/** نفس عتبة كشف نمط الأطفال في patientType (أقل من 13 سنة) */
export const CHILD_MAX_AGE = 13;

export const RELATIONS = ["أب", "أم", "جد", "جدة", "أخ", "أخت", "عم", "خال"] as const;

export function isChild(p: Pick<Patient, "birthYear">, nowYear = new Date().getFullYear()): boolean {
  return !!p.birthYear && nowYear - p.birthYear < CHILD_MAX_AGE;
}

const clean = (v: string | undefined): string | undefined => v?.trim() || undefined;

/** هل تُوجَّه الرسائل والاتصال إلى ولي الأمر؟ رقمه موجود، والمريض طفل أو بلا رقم خاص */
export function toGuardian(p: Pick<Patient, "phone" | "birthYear" | "guardianPhone">, nowYear?: number): boolean {
  if (!clean(p.guardianPhone)) return false;
  return isChild(p, nowYear) || !clean(p.phone);
}

/** الرقم الذي يُراسَل ويُتصل به: رقم ولي الأمر عند الاقتضاء وإلا رقم المريض */
export function waPhone(p: Pick<Patient, "phone" | "birthYear" | "guardianPhone"> | undefined | null, nowYear?: number): string | undefined {
  if (!p) return undefined;
  return toGuardian(p, nowYear) ? clean(p.guardianPhone) : clean(p.phone);
}

/** الاسم في التحية: «ولي أمر X» حين تذهب الرسالة لولي الأمر، وإلا اسم المريض */
export function waName(p: Pick<Patient, "name" | "phone" | "birthYear" | "guardianPhone"> | undefined | null, nowYear?: number): string {
  if (!p) return "";
  return toGuardian(p, nowYear) ? `ولي أمر ${p.name}` : p.name;
}

/** سطر المرافق أعلى الملف: «المرافق: أب — أحمد • 09...»؛ فارغ إن لم يُسجَّل */
export function guardianLine(p: G): string {
  const n = clean(p.guardianName);
  const ph = clean(p.guardianPhone);
  if (!n && !ph) return "";
  const rel = clean(p.guardianRelation);
  const who = [rel, n].filter(Boolean).join(" — ");
  return `المرافق: ${[who, ph].filter(Boolean).join(" • ")}`;
}

/** اسم الموقّع على الموافقة: ولي الأمر للطفل إن سُجّل اسمه، وإلا المريض */
export function consentSigner(p: Pick<Patient, "name" | "birthYear" | "guardianName" | "guardianRelation">, nowYear?: number): { name: string; isGuardian: boolean; label: string } {
  const g = clean(p.guardianName);
  if (g && isChild(p, nowYear)) {
    const rel = clean(p.guardianRelation);
    return { name: g, isGuardian: true, label: `ولي الأمر${rel ? ` (${rel} الطفل)` : ""}` };
  }
  return { name: p.name, isGuardian: false, label: "المريض" };
}
