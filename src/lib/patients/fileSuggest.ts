/**
 * أي ملفات تظهر في «أقسام المريض» (بدل عرضها لكل المرضى): ما له بيانات، أو ما يناسب إجراءاته:
 * تقويم ← نوع تقويم • مخبر/تعويضات ← نوع تيجان أو زرع • لثة ← إجراء لثوي في جلساته أو مواعيده.
 */
import type { PatientTypeKey } from "@/lib/patients/patientType";

export type FileSuggest = { ortho: boolean; perio: boolean; lab: boolean };

// «تنظيف» وحدها لا تكفي: «تنظيف الأقنية» عصب، وتنظيف التسوس حشوة
const PERIO = /لثة|لثوي|لثو|تقليح|تجريف|جير|قلح|جيب|جيوب|perio|scaling|gingiv/i;

export function suggestFiles(types: PatientTypeKey[], procedures: string[]): FileSuggest {
  return {
    ortho: types.includes("ortho"),
    lab: types.includes("crowns") || types.includes("implant"),
    perio: procedures.some((p) => PERIO.test(p)),
  };
}

/** ما يظهر فعلًا: له بيانات محفوظة أو مقترح من إجراءاته */
export function visibleFiles(s: FileSuggest, has: FileSuggest): FileSuggest {
  return { ortho: s.ortho || has.ortho, perio: s.perio || has.perio, lab: s.lab || has.lab };
}
