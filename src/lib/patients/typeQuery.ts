/**
 * بحث «نوع + يوم» (اقتراح أ8): مثل «تقويم غدًا» أو «أحمد زرع» أو «أطفال اليوم».
 * دوال نقية (بلا React ولا مخازن). تقرأ كلمة النوع وكلمة اليوم (اختيارية) من الاستعلام،
 * والباقي يُعدّ اسم مريض. لا تحلّ محل البحث العادي: تُضيف قسم «مواعيد» فقط حين يوجد نوع في الاستعلام.
 */
import { addDays } from "@/lib/common/dates";
import { visitTypes } from "@/lib/schedule/dayPrep";
import { PATIENT_TYPES, type PatientTypeKey } from "@/lib/patients/patientType";
import { patientMatches } from "@/lib/patients/patientSearch";
import { normAr } from "@/lib/smartParse/text";
import type { Appointment, Patient } from "@/types";

/** كلمات كل نوع بعد التطبيع (الهمزات والتاء المربوطة) وبعد حذف «ال» */
const TYPE_WORDS: Record<PatientTypeKey, string[]> = {
  ortho: ["تقويم", "براكيت", "اسلاك", "ortho"],
  crowns: ["تاج", "تيجان", "تلبيس", "تلبيسه", "جسر", "crown"],
  implant: ["زرع", "زرعه", "غرسه", "زراعه", "implant"],
  endo: ["عصب", "لبيه", "rct", "endo"],
  pedo: ["اطفال", "طفل", "pedo"],
};

const DAY_LABEL = { "-1": "أمس", "0": "اليوم", "1": "غدًا", "2": "بعد غد" } as const;

export type TypeQuery = { types: PatientTypeKey[]; date?: string; dateLabel?: string; rest: string };

const stripAl = (t: string) => (t.length > 3 && t.startsWith("ال") ? t.slice(2) : t);

/** يقرأ النوع واليوم من الاستعلام؛ null إن لم تُذكر كلمة نوع (فالبحث العادي يكفي) */
export function parseTypeQuery(query: string, today: string): TypeQuery | null {
  const tokens = normAr(query).split(" ").filter(Boolean);
  const used = new Set<number>();
  const types = new Set<PatientTypeKey>();
  let offset: -1 | 0 | 1 | 2 | undefined;

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    if (raw === "بعد" && /^(غد|غدا|بكره|بكرا)$/.test(tokens[i + 1] ?? "")) {
      offset = 2;
      used.add(i);
      used.add(i + 1);
      i++;
      continue;
    }
    if (raw === "اليوم" || raw === "هاليوم") {
      offset = 0;
      used.add(i);
    } else if (/^(غد|غدا|بكره|بكرا)$/.test(raw)) {
      offset = 1;
      used.add(i);
    } else if (/^(امس|البارحه)$/.test(raw)) {
      offset = -1;
      used.add(i);
    } else {
      const t = stripAl(raw);
      for (const k of Object.keys(TYPE_WORDS) as PatientTypeKey[]) {
        if (TYPE_WORDS[k].includes(t)) {
          types.add(k);
          used.add(i);
        }
      }
    }
  }

  if (!types.size) return null;
  const rest = tokens.filter((_, i) => !used.has(i)).join(" ");
  return {
    types: (Object.keys(PATIENT_TYPES) as PatientTypeKey[]).filter((k) => types.has(k)),
    date: offset === undefined ? undefined : addDays(today, offset),
    dateLabel: offset === undefined ? undefined : DAY_LABEL[String(offset) as keyof typeof DAY_LABEL],
    rest,
  };
}

/** نص قصير لشارة النتيجة: «تقويم • غدًا» */
export const typeQueryShort = (q: TypeQuery): string => `${q.types.map((k) => PATIENT_TYPES[k].label).join(" / ")}${q.dateLabel ? ` • ${q.dateLabel}` : ""}`;

/** عنوان القسم: «مواعيد تقويم • غدًا» */
export function typeQueryTitle(q: TypeQuery): string {
  return `مواعيد ${q.types.map((k) => PATIENT_TYPES[k].label).join(" / ")}${q.dateLabel ? ` • ${q.dateLabel}` : ""}`;
}

/**
 * المواعيد المطابقة: غير الملغاة والمؤجلة، من نوع مطلوب (حسب الإجراء وحقول الموعد وعمر الطفل)،
 * في اليوم المذكور، أو (بلا يوم) المفتوحة من اليوم فصاعدًا. الباقي من الاستعلام يُطابق اسم المريض.
 */
export function appointmentsByType(q: TypeQuery, appts: Appointment[], patients: Map<string, Pick<Patient, "name" | "phone" | "fileNumber" | "tags" | "birthYear">>, today: string, nowYear?: number): Appointment[] {
  return appts
    .filter((a) => {
      if (a.status === "cancelled" || a.status === "postponed") return false;
      if (q.date ? a.date !== q.date : a.date < today || (a.status !== "scheduled" && a.status !== "arrived")) return false;
      const p = patients.get(a.patientId);
      if (!visitTypes(a, p, nowYear).some((k) => q.types.includes(k))) return false;
      return !q.rest || (!!p && patientMatches(p, q.rest));
    })
    .sort((x, y) => (x.date === y.date ? (x.startTime < y.startTime ? -1 : 1) : x.date < y.date ? -1 : 1));
}
